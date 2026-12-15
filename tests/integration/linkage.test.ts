import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { submitEntryForVisit } from "@/lib/study/submissions";
import { recordPermission, type PermissionTypeValue } from "@/lib/study/submission-admin";
import { buildStudyExport } from "@/lib/study/exports";
import { closeSessionEntries } from "@/lib/study/sessions";
import { drawPreflight } from "@/lib/study/draw";
import { key, makeActiveStudy, newVisit, resetDb, validEntry } from "../support/fixtures";

beforeEach(resetDb);

async function submit(phone: string, extra: Record<string, unknown> = {}) {
  const v = await newVisit();
  const r = await submitEntryForVisit({ visitorId: v.visitorId, visitId: v.visit.id, idempotencyKey: key(), values: validEntry(phone, extra) });
  if (!r.ok) throw new Error(r.error);
  return prisma.submission.findUniqueOrThrow({ where: { id: r.submissionId } });
}

type Actor = Awaited<ReturnType<typeof makeActiveStudy>>["owner"];

async function grant(actor: Actor, submissionId: string, types: PermissionTypeValue[], status: "GRANTED" | "DECLINED" = "GRANTED") {
  for (const type of types) await recordPermission(actor, submissionId, { type, status, noticeVersion: "v1", method: "PHONE_CALL" });
}

async function interview(submissionId: string, interviewerId: string, summary: string) {
  return prisma.submissionInterview.create({
    data: { submissionId, interviewerId, status: "COMPLETED", durationMinutes: 12, scriptVersion: "i1", summary, themes: ["trust"] },
  });
}

function parse(csv: string) {
  const [head, ...lines] = csv.trim().split(/\r?\n/);
  const cols = head.split(",");
  return lines.map((l) => Object.fromEntries(l.split(",").map((v, i) => [cols[i], v])));
}

describe("linkage consent (website data ↔ interview answers)", () => {
  it("links only with all three permissions; every other granted interview is exported without any submission reference", async () => {
    const s = await makeActiveStudy();
    const full = await submit("01713000001"); // website + answers + linkage
    const noLink = await submit("01713000002"); // website + answers, linkage declined
    const answersOnly = await submit("01713000003"); // answers only, website declined
    const noAnswers = await submit("01713000004"); // website + linkage, answers declined
    const subs = [full, noLink, answersOnly, noAnswers];
    await prisma.submission.updateMany({ where: { id: { in: subs.map((x) => x.id) } }, data: { isTest: false } });

    await grant(s.owner, full.id, ["WEBSITE_DATA_USE", "INTERVIEW_ANSWERS_USE", "LINKAGE"]);
    await grant(s.owner, noLink.id, ["WEBSITE_DATA_USE", "INTERVIEW_ANSWERS_USE"]);
    await grant(s.owner, noLink.id, ["LINKAGE"], "DECLINED");
    await grant(s.owner, answersOnly.id, ["INTERVIEW_ANSWERS_USE"]);
    await grant(s.owner, answersOnly.id, ["WEBSITE_DATA_USE"], "DECLINED");
    await grant(s.owner, noAnswers.id, ["WEBSITE_DATA_USE", "LINKAGE"]);
    await grant(s.owner, noAnswers.id, ["INTERVIEW_ANSWERS_USE"], "DECLINED");
    for (const [x, sum] of [[full, "full"], [noLink, "nolink"], [answersOnly, "answersonly"], [noAnswers, "noanswers"]] as const) {
      await interview(x.id, s.owner.id, `summary-${sum}`);
    }

    const { csv } = await buildStudyExport(s.owner, "research-interviews", s.experiment.id);
    const rows = parse(csv);
    expect(rows).toHaveLength(3); // declined interview answers never exported
    expect(csv).not.toContain("summary-noanswers");

    const bySummary = Object.fromEntries(rows.map((r) => [r.summary, r]));
    expect(bySummary["summary-full"]).toMatchObject({ study_id: full.id, linked: "true" });
    expect(bySummary["summary-nolink"]).toMatchObject({ study_id: "", linked: "false" });
    expect(bySummary["summary-answersonly"]).toMatchObject({ study_id: "", linked: "false" });
    // No identifier of an unlinked person appears anywhere in the file.
    for (const x of [noLink, answersOnly, noAnswers]) {
      expect(csv).not.toContain(x.id);
      expect(csv).not.toContain(x.responseCode);
    }
    // Linked rows come first; unlinked rows are not in entry order.
    expect(rows[0].summary).toBe("summary-full");
  });

  it("withdrawing linkage, purging website data or excluding the entry removes the link but keeps granted answers", async () => {
    const s = await makeActiveStudy();
    const a = await submit("01713000011");
    await prisma.submission.update({ where: { id: a.id }, data: { isTest: false } });
    await grant(s.owner, a.id, ["WEBSITE_DATA_USE", "INTERVIEW_ANSWERS_USE", "LINKAGE"]);
    await interview(a.id, s.owner.id, "summary-a");
    let rows = parse((await buildStudyExport(s.owner, "research-interviews", s.experiment.id)).csv);
    expect(rows[0]).toMatchObject({ study_id: a.id, linked: "true" });

    await recordPermission(s.owner, a.id, { type: "LINKAGE", status: "WITHDRAWN", noticeVersion: "v1", method: "PHONE_CALL" });
    rows = parse((await buildStudyExport(s.owner, "research-interviews", s.experiment.id)).csv);
    expect(rows[0]).toMatchObject({ study_id: "", linked: "false", summary: "summary-a" });

    await grant(s.owner, a.id, ["LINKAGE"]);
    await prisma.submission.update({ where: { id: a.id }, data: { researchDataPurgedAt: new Date() } });
    rows = parse((await buildStudyExport(s.owner, "research-interviews", s.experiment.id)).csv);
    expect(rows[0]).toMatchObject({ study_id: "", linked: "false" });

    await prisma.submission.update({ where: { id: a.id }, data: { researchExcluded: true } });
    expect(parse((await buildStudyExport(s.owner, "research-interviews", s.experiment.id)).csv)).toHaveLength(0);
  });

  it("test and under-18 entries are never in the interview export; the follow-up export shows the linkage decision", async () => {
    const s = await makeActiveStudy();
    const testEntry = await submit("01713000021");
    const minor = await submit("01713000022", { ageGroup: "BELOW_18" });
    await prisma.submission.update({ where: { id: minor.id }, data: { isTest: false } });
    for (const x of [testEntry, minor]) {
      await grant(s.owner, x.id, ["WEBSITE_DATA_USE", "INTERVIEW_ANSWERS_USE", "LINKAGE"]);
      await interview(x.id, s.owner.id, "summary-x");
    }
    expect(parse((await buildStudyExport(s.owner, "research-interviews", s.experiment.id, true)).csv)).toHaveLength(0);

    const follow = await buildStudyExport(s.owner, "operational-followup", s.experiment.id, true);
    const lines = follow.csv.trim().split(/\r?\n/);
    expect(lines[0].endsWith("data_linkage")).toBe(true);
    // interview_proceed, website_data_use, interview_answers_use, data_linkage
    expect(lines.find((l) => l.startsWith(testEntry.responseCode))).toMatch(/,PENDING,GRANTED,GRANTED,GRANTED$/);
  });
});

describe("withdrawing interview-answer use deletes interview notes", () => {
  const withdraw = (type: PermissionTypeValue, confirmNotesDeletion?: boolean) => ({
    type, status: "WITHDRAWN" as const, noticeVersion: "v1", method: "PHONE_CALL" as const, confirmNotesDeletion,
  });

  it("needs explicit confirmation, deletes only the content, keeps the interview record and audits without content", async () => {
    const s = await makeActiveStudy();
    const a = await submit("01713000031");
    await grant(s.owner, a.id, ["WEBSITE_DATA_USE", "INTERVIEW_ANSWERS_USE", "LINKAGE"]);
    const iv = await interview(a.id, s.owner.id, "secret-summary-text");
    await prisma.submissionInterview.update({ where: { id: iv.id }, data: { notes: "secret-note-text" } });

    await expect(recordPermission(s.owner, a.id, withdraw("INTERVIEW_ANSWERS_USE"))).rejects.toThrow(/permanently deletes/);
    expect(await prisma.dataUsePermission.count({ where: { submissionId: a.id, status: "WITHDRAWN" } })).toBe(0);
    expect((await prisma.submissionInterview.findUniqueOrThrow({ where: { id: iv.id } })).summary).toBe("secret-summary-text");

    await recordPermission(s.owner, a.id, withdraw("INTERVIEW_ANSWERS_USE", true));
    const after = await prisma.submissionInterview.findUniqueOrThrow({ where: { id: iv.id } });
    expect(after).toMatchObject({ summary: null, themes: [], notes: null, status: "COMPLETED", durationMinutes: 12, scriptVersion: "i1" });

    const log = await prisma.auditLog.findFirstOrThrow({ where: { action: "INTERVIEW_NOTES_DELETED" } });
    expect(log.detail).toMatchObject({ interviewsCleared: 1 });
    const allLogs = JSON.stringify(await prisma.auditLog.findMany());
    expect(allLogs).not.toContain("secret-summary-text");
    expect(allLogs).not.toContain("secret-note-text");

    await prisma.submission.update({ where: { id: a.id }, data: { isTest: false } });
    expect(parse((await buildStudyExport(s.owner, "research-interviews", s.experiment.id)).csv)).toHaveLength(0);
  });

  it("withdrawing website-data use or linkage keeps the notes while interview-answer use stays granted", async () => {
    const s = await makeActiveStudy();
    const a = await submit("01713000041");
    await grant(s.owner, a.id, ["WEBSITE_DATA_USE", "INTERVIEW_ANSWERS_USE", "LINKAGE"]);
    const iv = await interview(a.id, s.owner.id, "kept-summary");
    await recordPermission(s.owner, a.id, withdraw("WEBSITE_DATA_USE"));
    await recordPermission(s.owner, a.id, withdraw("LINKAGE"));
    expect((await prisma.submissionInterview.findUniqueOrThrow({ where: { id: iv.id } })).summary).toBe("kept-summary");
    expect(await prisma.auditLog.count({ where: { action: "INTERVIEW_NOTES_DELETED" } })).toBe(0);
    // Still exported, but unlinked.
    await prisma.submission.update({ where: { id: a.id }, data: { isTest: false } });
    const rows = parse((await buildStudyExport(s.owner, "research-interviews", s.experiment.id)).csv);
    expect(rows[0]).toMatchObject({ study_id: "", linked: "false", summary: "kept-summary" });
  });

  it("never changes reward eligibility", async () => {
    const s = await makeActiveStudy();
    const a = await submit("01713000051");
    await grant(s.owner, a.id, ["INTERVIEW_ANSWERS_USE"]);
    await interview(a.id, s.owner.id, "x");
    await recordPermission(s.owner, a.id, withdraw("INTERVIEW_ANSWERS_USE", true));
    const row = await prisma.submission.findUniqueOrThrow({ where: { id: a.id } });
    expect(row).toMatchObject({ status: "CANONICAL", drawExcluded: false });
    await closeSessionEntries(s.owner, s.session.id, null);
    expect((await drawPreflight(s.owner, s.experiment.id, true)).eligibleCount).toBe(1);
  });
});
