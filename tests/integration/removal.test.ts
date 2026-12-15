import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { submitEntryForVisit } from "@/lib/study/submissions";
import { closeSessionEntries } from "@/lib/study/sessions";
import { runDraw, updatePayout } from "@/lib/study/draw";
import { recordPermission, removeIdentifiableData } from "@/lib/study/submission-admin";
import { buildStudyExport } from "@/lib/study/exports";
import { encryptContact } from "@/lib/crypto";
import { key, makeActiveStudy, makeResearcher, newVisit, resetDb, validEntry } from "../support/fixtures";

beforeEach(resetDb);

async function submit(phone: string, extra: Record<string, unknown> = {}) {
  const v = await newVisit();
  const r = await submitEntryForVisit({ visitorId: v.visitorId, visitId: v.visit.id, idempotencyKey: key(), values: validEntry(phone, extra) });
  if (!r.ok) throw new Error(r.error);
  return prisma.submission.findUniqueOrThrow({ where: { id: r.submissionId } });
}

const NOTE = "Removal recorded for the test case";

async function addNotesAndSupport(submissionId: string, responseCode: string, researcherId: string) {
  await prisma.submissionFollowUp.create({ data: { submissionId, status: "UNREACHABLE", notes: "Called, mother answered" } });
  await prisma.submissionContactAttempt.create({ data: { submissionId, outcome: "NO_ANSWER", note: "no answer 7pm", researcherId } });
  await prisma.supportRequest.create({
    data: { issueType: "Reward verification", responseCode, encryptedContact: encryptContact("me@x.co"), encryptedMessage: encryptContact("hello") },
  });
}

describe("remove identifiable data", () => {
  it("under-18: previews without changing anything, needs the response code, then removes contact data only", async () => {
    const s = await makeActiveStudy();
    const minor = await submit("01712000001", { ageGroup: "BELOW_18", email: "kid@x.co", ign: "kid123", facebook: "fb.com/kid" });
    await addNotesAndSupport(minor.id, minor.responseCode, s.owner.id);
    const eventsBefore = await prisma.studyEvent.count({ where: { submissionId: minor.id } });

    const plan = await removeIdentifiableData(s.owner, minor.id, { reason: "UNDER_18", note: NOTE, dryRun: true });
    expect(plan.blockers).toEqual([]);
    expect(plan.fieldsWithData).toEqual(expect.arrayContaining(["name", "phone", "email", "ign", "facebook"]));
    expect(plan.notesToClear).toBe(2);
    expect(plan.supportRequestsToPurge).toBe(1);
    // Dry run changed nothing.
    expect((await prisma.submissionContact.findUniqueOrThrow({ where: { submissionId: minor.id } })).encryptedPhone).not.toBeNull();

    await expect(removeIdentifiableData(s.owner, minor.id, { reason: "UNDER_18", note: NOTE, dryRun: false, confirmCode: "WRONG" })).rejects.toThrow(
      /response code/,
    );
    await removeIdentifiableData(s.owner, minor.id, { reason: "UNDER_18", note: NOTE, dryRun: false, confirmCode: minor.responseCode.toLowerCase() });

    const c = await prisma.submissionContact.findUniqueOrThrow({ where: { submissionId: minor.id } });
    expect(c).toMatchObject({
      encryptedName: null,
      encryptedPhone: null,
      phoneTail: null,
      encryptedEmail: null,
      encryptedIgn: null,
      encryptedFacebook: null,
      encryptedDiscord: null,
      encryptedSocial: null,
    });
    expect(c.phonePurgedAt).not.toBeNull();
    expect(c.optionalPurgedAt).not.toBeNull();
    expect((await prisma.submissionFollowUp.findUniqueOrThrow({ where: { submissionId: minor.id } })).notes).toBeNull();
    expect((await prisma.submissionContactAttempt.findFirstOrThrow({ where: { submissionId: minor.id } })).note).toBeNull();
    const sr = await prisma.supportRequest.findFirstOrThrow({ where: { responseCode: minor.responseCode } });
    expect(sr).toMatchObject({ encryptedContact: null, encryptedMessage: null });
    expect(sr.purgedAt).not.toBeNull();

    // The entry row, its flags, phone hash and website events stay (aggregates and duplicate detection unchanged).
    const row = await prisma.submission.findUniqueOrThrow({ where: { id: minor.id } });
    expect(row).toMatchObject({ status: "CANONICAL", ageGroup: "BELOW_18", emailProvided: true, phoneHash: minor.phoneHash });
    expect(await prisma.studyEvent.count({ where: { submissionId: minor.id } })).toBe(eventsBefore);

    const log = await prisma.auditLog.findFirstOrThrow({ where: { action: "IDENTIFIABLE_DATA_REMOVED" } });
    expect(log.detail).toMatchObject({ reason: "UNDER_18", notesCleared: 2, supportRequestsPurged: 1 });
    const logText = JSON.stringify(log);
    for (const v of ["01712000001", "kid@x.co", "kid123", "mother answered", "Test Entrant"]) expect(logText).not.toContain(v);

    // Nothing is left: a second removal is refused.
    const again = await removeIdentifiableData(s.owner, minor.id, { reason: "UNDER_18", note: NOTE, dryRun: true });
    expect(again.blockers.join(" ")).toMatch(/No identifiable data/);
  });

  it("a confirmed minor who selected an adult age group needs an explicit confirmation and is excluded from the draw", async () => {
    const s = await makeActiveStudy();
    const sub = await submit("01712000002");
    const plan = await removeIdentifiableData(s.owner, sub.id, { reason: "UNDER_18", note: NOTE, dryRun: true });
    expect(plan.blockers.join(" ")).toMatch(/did not select/);
    await removeIdentifiableData(s.owner, sub.id, { reason: "UNDER_18", note: NOTE, confirmedMinor: true, dryRun: false, confirmCode: sub.responseCode });
    const row = await prisma.submission.findUniqueOrThrow({ where: { id: sub.id } });
    expect(row.drawExcluded).toBe(true);
    expect(await prisma.auditLog.count({ where: { action: "DRAW_EXCLUDED", entityId: sub.id } })).toBe(1);
  });

  it("unreachable: only after the follow-up is marked unreachable and the draw is finalized, never for an unpaid winner", async () => {
    const s = await makeActiveStudy();
    const a = await submit("01712000003");
    const b = await submit("01712000004");
    await prisma.submissionFollowUp.create({ data: { submissionId: a.id, status: "ATTEMPTING" } });
    let plan = await removeIdentifiableData(s.owner, a.id, { reason: "UNREACHABLE", note: NOTE, dryRun: true });
    expect(plan.blockers.join(" ")).toMatch(/not “Unreachable”/);
    expect(plan.blockers.join(" ")).toMatch(/prize claim/);

    await prisma.submissionFollowUp.update({ where: { submissionId: a.id }, data: { status: "UNREACHABLE" } });
    await prisma.submissionFollowUp.create({ data: { submissionId: b.id, status: "UNREACHABLE" } });
    await closeSessionEntries(s.owner, s.session.id, null);
    const draw = await runDraw(s.owner, s.experiment.id, true, 1, 100);
    const [w] = await prisma.drawWinner.findMany({ where: { drawId: draw.id } });
    const winner = w.submissionId === a.id ? a : b;
    const loser = w.submissionId === a.id ? b : a;

    plan = await removeIdentifiableData(s.owner, winner.id, { reason: "UNREACHABLE", note: NOTE, dryRun: true });
    expect(plan.blockers.join(" ")).toMatch(/prize claim/);
    await expect(
      removeIdentifiableData(s.owner, winner.id, { reason: "UNREACHABLE", note: NOTE, dryRun: false, confirmCode: winner.responseCode }),
    ).rejects.toThrow(/prize claim/);

    plan = await removeIdentifiableData(s.owner, loser.id, { reason: "UNREACHABLE", note: NOTE, dryRun: true });
    expect(plan.blockers).toEqual([]);
    await removeIdentifiableData(s.owner, loser.id, { reason: "UNREACHABLE", note: NOTE, dryRun: false, confirmCode: loser.responseCode });

    // A winner whose payout was closed as unreachable may then be removed.
    await updatePayout(s.owner, w.id, { payoutStatus: "UNREACHABLE" });
    plan = await removeIdentifiableData(s.owner, winner.id, { reason: "UNREACHABLE", note: NOTE, dryRun: true });
    expect(plan.blockers).toEqual([]);
  });

  it("declined: needs a recorded decline or withdrawal, keeps the reward route open until the draw, and stays out of research exports", async () => {
    const s = await makeActiveStudy();
    const sub = await submit("01712000005");
    let plan = await removeIdentifiableData(s.owner, sub.id, { reason: "DECLINED", note: NOTE, dryRun: true });
    expect(plan.blockers.join(" ")).toMatch(/not recorded as declined/);
    await recordPermission(s.owner, sub.id, { type: "WEBSITE_DATA_USE", status: "DECLINED", noticeVersion: "v1", method: "PHONE_CALL" });
    plan = await removeIdentifiableData(s.owner, sub.id, { reason: "DECLINED", note: NOTE, dryRun: true });
    expect(plan.blockers.join(" ")).toMatch(/prize claim/);

    const other = await submit("01712000015");
    await recordPermission(s.owner, other.id, { type: "WEBSITE_DATA_USE", status: "GRANTED", noticeVersion: "v1", method: "PHONE_CALL" });
    await recordPermission(s.owner, other.id, { type: "WEBSITE_DATA_USE", status: "WITHDRAWN", noticeVersion: "v1", method: "PHONE_CALL" });
    await closeSessionEntries(s.owner, s.session.id, null);
    const draw = await runDraw(s.owner, s.experiment.id, true, 1, 100);
    const [w] = await prisma.drawWinner.findMany({ where: { drawId: draw.id } });
    const loser = w.submissionId === sub.id ? other : sub;
    await removeIdentifiableData(s.owner, loser.id, { reason: "DECLINED", note: NOTE, dryRun: false, confirmCode: loser.responseCode });
    expect((await prisma.submissionContact.findUniqueOrThrow({ where: { submissionId: loser.id } })).encryptedPhone).toBeNull();

    // Declined entries never appear in the individual-level research export.
    await prisma.submission.updateMany({ where: { id: { in: [sub.id, other.id] } }, data: { isTest: false } });
    const { csv } = await buildStudyExport(s.owner, "research-submissions", s.experiment.id);
    expect(csv).not.toContain(sub.id);
    expect(csv).not.toContain(other.id);
  });

  it("needs contact access and a written note", async () => {
    const s = await makeActiveStudy();
    const sub = await submit("01712000006", { ageGroup: "BELOW_18" });
    const outsider = await makeResearcher();
    await expect(removeIdentifiableData(outsider, sub.id, { reason: "UNDER_18", note: NOTE, dryRun: true })).rejects.toThrow(/not permitted/);
    const viewer = await makeResearcher();
    await prisma.experimentCollaborator.create({ data: { experimentId: s.experiment.id, userId: viewer.id, role: "VIEWER" } });
    await expect(removeIdentifiableData(viewer, sub.id, { reason: "UNDER_18", note: NOTE, dryRun: true })).rejects.toThrow(/not permitted/);
    const plan = await removeIdentifiableData(s.owner, sub.id, { reason: "UNDER_18", note: "short", dryRun: true });
    expect(plan.blockers.join(" ")).toMatch(/at least 10 characters/);
  });
});
