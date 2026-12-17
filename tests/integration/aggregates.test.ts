import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { recordStudyEvent } from "@/lib/study/events";
import { spinForVisit, submitEntryForVisit } from "@/lib/study/submissions";
import { purgeResearchData, recordPermission } from "@/lib/study/submission-admin";
import { retentionRun } from "@/lib/study/retention";
import { attemptOutcomes, phaseSplit, sessionFunnel } from "@/lib/study/stats";
import { buildStudyExport } from "@/lib/study/exports";
import { closeSessionEntries } from "@/lib/study/sessions";
import { key, makeActiveStudy, newVisit, resetDb, validEntry } from "../support/fixtures";

beforeEach(resetDb);

/** A visit that lands, sees the reward, spins, fails validation once, then submits. */
async function submitterVisit(phone: string) {
  const v = await newVisit();
  await recordStudyEvent(prisma, v.visit, { type: "LANDING_VIEWED" });
  await recordStudyEvent(prisma, v.visit, { type: "REWARD_SECTION_VIEWED" });
  await spinForVisit(v.visitorId, v.visit.id);
  await recordStudyEvent(prisma, v.visit, { type: "FORM_OPENED" });
  await recordStudyEvent(prisma, v.visit, { type: "SUBMISSION_VALIDATION_FAILED", detail: { reasons: "phone,name" } });
  const r = await submitEntryForVisit({ visitorId: v.visitorId, visitId: v.visit.id, idempotencyKey: key(), values: validEntry(phone) });
  if (!r.ok) throw new Error(r.error);
  return { ...v, submissionId: r.submissionId };
}

/** A visit that lands and spins but never submits. */
async function browsingVisit() {
  const v = await newVisit();
  await recordStudyEvent(prisma, v.visit, { type: "LANDING_VIEWED" });
  await recordStudyEvent(prisma, v.visit, { type: "REWARD_SECTION_VIEWED" });
  await spinForVisit(v.visitorId, v.visit.id);
  await recordStudyEvent(prisma, v.visit, { type: "SUBMISSION_VALIDATION_FAILED", detail: { reasons: "phone" } });
  return v;
}

async function snapshot(sessionId: string) {
  const [f, a, p] = await Promise.all([sessionFunnel(sessionId), attemptOutcomes(sessionId), phaseSplit(sessionId)]);
  return {
    visits: f.visits,
    stages: f.stages.map((s) => [s.type, s.visits]),
    eventTotals: f.eventTotals,
    attempts: a,
    phaseVisits: p.visits,
  };
}

const DAYS_AGO = (n: number) => new Date(Date.now() - n * 86400_000);

async function ageEverything(days: number) {
  const at = DAYS_AGO(days);
  await prisma.visit.updateMany({ data: { startedAt: at, lastSeenAt: at } });
  await prisma.browserVisitor.updateMany({ data: { lastSeenAt: at } });
  await prisma.studyEvent.updateMany({ data: { occurredAt: at } });
}

describe("M3: a decline purge keeps the aggregates consistent", () => {
  it("funnel, attempt outcomes and the aggregate export are unchanged after the purge", async () => {
    const s = await makeActiveStudy();
    const kept = await submitterVisit("01700000101");
    const declined = await submitterVisit("01700000102");
    await browsingVisit();
    const before = await snapshot(s.session.id);
    const exportBefore = (await buildStudyExport(s.owner, "aggregate-funnel", s.experiment.id, true)).csv;

    await recordPermission(s.owner, declined.submissionId, { type: "WEBSITE_DATA_USE", status: "DECLINED", noticeVersion: "v1", method: "PHONE_CALL" });
    const plan = await purgeResearchData(s.owner, declined.submissionId, { dryRun: false });
    expect(plan.eventsToDelete).toBeGreaterThan(0);
    expect(await prisma.studyEvent.count({ where: { visitId: declined.visit.id } })).toBe(0);
    expect(await prisma.studyEvent.count({ where: { visitId: kept.visit.id } })).toBeGreaterThan(0);

    expect(await snapshot(s.session.id)).toEqual(before);
    const exportAfter = (await buildStudyExport(s.owner, "aggregate-funnel", s.experiment.id, true)).csv;
    const funnelRows = (csv: string) => csv.split("\n").filter((l) => /,visits_|_events,|_visits,|validation_reason_/.test(l)).sort();
    expect(funnelRows(exportAfter)).toEqual(funnelRows(exportBefore));

    // The counters hold no identifier of the decliner.
    const counters = await prisma.sessionAggregateCount.findMany();
    expect(counters.length).toBeGreaterThan(0);
    const dump = JSON.stringify(counters);
    for (const id of [declined.visit.id, declined.visitorId, declined.submissionId]) expect(dump).not.toContain(id);
  });

  it("a second purge on the same visit does not count the visit twice", async () => {
    const s = await makeActiveStudy();
    const a = await submitterVisit("01700000103");
    // Same browser, same visit, a second entry with another phone.
    const r = await submitEntryForVisit({ visitorId: a.visitorId, visitId: a.visit.id, idempotencyKey: key(), values: validEntry("01700000104") });
    if (!r.ok) throw new Error(r.error);
    const before = await snapshot(s.session.id);
    for (const id of [a.submissionId, r.submissionId]) {
      await recordPermission(s.owner, id, { type: "WEBSITE_DATA_USE", status: "DECLINED", noticeVersion: "v1", method: "PHONE_CALL" });
      await purgeResearchData(s.owner, id, { dryRun: false });
    }
    expect(await prisma.studyEvent.count({ where: { visitId: a.visit.id } })).toBe(0);
    expect(await snapshot(s.session.id)).toEqual(before);
  });
});

describe("M7: retention covers visits, spins, browser visitors and rate-limit rows", () => {
  async function approveEventDays(experimentId: string, eventDays: number) {
    await prisma.studyPolicyDecision.create({ data: { experimentId, key: "RETENTION", status: "APPROVED", value: { eventDays } } });
  }

  it("deletes non-submitter visits with their spins and browsers, unlinks submitters' cookies, keeps the totals", async () => {
    const s = await makeActiveStudy();
    const sub = await submitterVisit("01700000201");
    const browse = await browsingVisit();
    await ageEverything(40);
    await prisma.rateLimitBucket.createMany({
      data: [
        { key: "old", windowStart: DAYS_AGO(2), count: 3 },
        { key: "fresh", windowStart: new Date(), count: 1 },
      ],
    });
    await approveEventDays(s.experiment.id, 30);
    const before = await snapshot(s.session.id);
    const tokenBefore = (await prisma.browserVisitor.findUniqueOrThrow({ where: { id: sub.visitorId } })).tokenHash;

    const preview = await retentionRun(s.owner, s.experiment.id, { dryRun: true });
    expect(preview).toMatchObject({
      nonSubmitterVisitsToDelete: 1,
      spinsToDelete: 1,
      browserVisitorsToDelete: 1,
      browserCookiesToUnlink: 1,
      rateLimitRowsToDelete: 1,
    });
    expect(await prisma.visit.count()).toBe(2); // dry run changes nothing

    const done = await retentionRun(s.owner, s.experiment.id, { dryRun: false });
    expect(done).toMatchObject(preview);

    expect(await prisma.visit.findUnique({ where: { id: browse.visit.id } })).toBeNull();
    expect(await prisma.spinOutcome.count({ where: { visitId: browse.visit.id } })).toBe(0);
    expect(await prisma.browserVisitor.findUnique({ where: { id: browse.visitorId } })).toBeNull();
    expect(await prisma.studyEvent.count()).toBe(0);

    // The submitter's rows stay; only the cookie link is cut.
    expect(await prisma.visit.findUnique({ where: { id: sub.visit.id } })).not.toBeNull();
    expect(await prisma.submission.findUnique({ where: { id: sub.submissionId } })).not.toBeNull();
    const tokenAfter = (await prisma.browserVisitor.findUniqueOrThrow({ where: { id: sub.visitorId } })).tokenHash;
    expect(tokenAfter).not.toBe(tokenBefore);
    expect(tokenAfter.startsWith("unlinked:")).toBe(true);

    expect((await prisma.rateLimitBucket.findMany()).map((r) => r.key)).toEqual(["fresh"]);

    // Totals before and after the deletion are the same.
    expect(await snapshot(s.session.id)).toEqual(before);
    expect((await sessionFunnel(s.session.id)).removedVisitsCounted).toBe(1);

    // A second run finds nothing more and changes no total.
    const again = await retentionRun(s.owner, s.experiment.id, { dryRun: false });
    expect(again).toMatchObject({ nonSubmitterVisitsToDelete: 0, browserVisitorsToDelete: 0, browserCookiesToUnlink: 0, eventsToDelete: 0 });
    expect(await snapshot(s.session.id)).toEqual(before);
  });

  it("leaves recent visits and their browsers alone, and does nothing for visits without an approved period", async () => {
    const s = await makeActiveStudy();
    const old = await browsingVisit();
    await ageEverything(40);
    const recent = await browsingVisit();

    // No approved event period: nothing website-related is touched.
    const undecided = await retentionRun(s.owner, s.experiment.id, { dryRun: true });
    expect(undecided).toMatchObject({ nonSubmitterVisitsToDelete: 0, browserVisitorsToDelete: 0, eventsToDelete: 0 });

    await approveEventDays(s.experiment.id, 30);
    await retentionRun(s.owner, s.experiment.id, { dryRun: false });
    expect(await prisma.visit.findUnique({ where: { id: old.visit.id } })).toBeNull();
    expect(await prisma.visit.findUnique({ where: { id: recent.visit.id } })).not.toBeNull();
    expect(await prisma.browserVisitor.findUnique({ where: { id: recent.visitorId } })).not.toBeNull();
    expect(await prisma.studyEvent.count({ where: { visitId: recent.visit.id } })).toBeGreaterThan(0);
  });

  it("does not touch a browser that also has visits in another campaign", async () => {
    const a = await makeActiveStudy();
    const v = await browsingVisit();
    await ageEverything(40);
    // The same browser (same cookie) visits a second campaign later.
    await closeSessionEntries(a.owner, a.session.id, null);
    const b = await makeActiveStudy();
    const again = await newVisit(v.token);
    expect(again.visitorId).toBe(v.visitorId);
    await approveEventDays(a.experiment.id, 30);
    const done = await retentionRun(a.owner, a.experiment.id, { dryRun: false });
    expect(done.nonSubmitterVisitsToDelete).toBe(1);
    expect(done.browserVisitorsToDelete).toBe(0);
    expect(await prisma.browserVisitor.findUnique({ where: { id: v.visitorId } })).not.toBeNull();
    expect(await prisma.visit.count({ where: { experimentId: b.experiment.id } })).toBe(1);
  });
});
