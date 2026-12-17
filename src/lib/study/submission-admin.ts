import "server-only";
import { prisma } from "@/lib/prisma";
import { decryptContact } from "@/lib/crypto";
import { audit, getAccessibleSubmission, type Actor } from "./access";
import { StudyRuleError } from "./sessions";
import { evaluateResearchEligibility } from "./eligibility";
import { foldAndDeleteEvents } from "./aggregates";

export { PERMISSION_TYPES, currentPermissions, type PermissionStatusValue, type PermissionTypeValue } from "./permissions";
import { PERMISSION_TYPES, currentPermissions, type PermissionStatusValue, type PermissionTypeValue } from "./permissions";

/**
 * Appends one permission decision for ONE type. Never copies a single answer
 * into other types, and never overwrites history.
 */
export async function recordPermission(
  actor: Actor,
  submissionId: string,
  input: {
    type: PermissionTypeValue;
    status: PermissionStatusValue;
    noticeVersion: string;
    method: "PHONE_CALL" | "WHATSAPP" | "SMS" | "IN_PERSON" | "OTHER";
    note?: string | null;
    /** Required to withdraw interview-answer use: it permanently deletes the interview notes. */
    confirmNotesDeletion?: boolean;
  },
) {
  const submission = await getAccessibleSubmission(actor, submissionId, "write");
  // Only withdrawing interview-answer use deletes interview notes. Website-data
  // or linkage withdrawal leaves them (they stay usable under their own consent);
  // reward eligibility is never touched here.
  const deletesNotes = input.type === "INTERVIEW_ANSWERS_USE" && input.status === "WITHDRAWN";
  if (deletesNotes && input.confirmNotesDeletion !== true) {
    throw new StudyRuleError("Withdrawing interview-answer use permanently deletes this person's interview notes. Confirm to continue.");
  }
  if (!PERMISSION_TYPES.includes(input.type)) throw new StudyRuleError("Unknown permission type.");
  if (!input.noticeVersion.trim()) throw new StudyRuleError("Record which notice/script version was used.");
  if (input.status === "WITHDRAWN") {
    const rows = await prisma.dataUsePermission.findMany({ where: { submissionId, type: input.type } });
    if (currentPermissions(rows)[input.type] !== "GRANTED") {
      throw new StudyRuleError("Only a granted permission can be withdrawn.");
    }
  }
  await prisma.$transaction(async (tx) => {
    const row = await tx.dataUsePermission.create({
      data: {
        submissionId,
        type: input.type,
        status: input.status,
        noticeVersion: input.noticeVersion.trim().slice(0, 40),
        method: input.method,
        note: input.note?.trim().slice(0, 1000) || null,
        recordedById: actor.id,
      },
    });
    await audit(tx, {
      actorId: actor.id,
      action: "PERMISSION_RECORDED",
      entityType: "Submission",
      entityId: submissionId,
      experimentId: submission.experimentId,
      detail: { permissionId: row.id, type: input.type, status: input.status, noticeVersion: row.noticeVersion },
    });
    if (deletesNotes) {
      // Keep the interview record (that it took place, mode, duration, script
      // version) for participation counts; delete what the person said.
      const cleared = await tx.submissionInterview.updateMany({
        where: { submissionId },
        data: { summary: null, themes: [], notes: null },
      });
      await audit(tx, {
        actorId: actor.id,
        action: "INTERVIEW_NOTES_DELETED",
        entityType: "Submission",
        entityId: submissionId,
        experimentId: submission.experimentId,
        // Counts only — never the deleted content.
        detail: { permissionId: row.id, reason: "INTERVIEW_ANSWERS_USE withdrawn", interviewsCleared: cleared.count },
      });
    }
  });
}

/**
 * Owner decision: people who selected "Below 18" are never contacted — not for
 * research follow-up, interviews, or rewards. Enforced on the server for every
 * contact path (reveal, follow-up, attempts, interviews, contact exports).
 */
export const UNDER18_CONTACT_BLOCKED = "This entrant selected “Below 18”. Under-18 entrants are not contacted, so contact details and follow-up are unavailable.";
export function assertContactAllowed(s: { ageGroup: string }) {
  if (s.ageGroup === "BELOW_18") throw new StudyRuleError(UNDER18_CONTACT_BLOCKED);
}

/** Deliberate, audited reveal of contact values. Never used for list rendering. */
export async function revealSubmissionContact(actor: Actor, submissionId: string, purpose: string) {
  const submission = await getAccessibleSubmission(actor, submissionId, "contact");
  assertContactAllowed(submission);
  if (!purpose.trim()) throw new StudyRuleError("State why the contact details are needed.");
  const contact = await prisma.submissionContact.findUnique({ where: { submissionId } });
  if (!contact) throw new StudyRuleError("No contact details on file.");
  const dec = (v: string | null) => (v ? decryptContact(v) : null);
  const result = {
    name: dec(contact.encryptedName),
    phone: dec(contact.encryptedPhone),
    email: dec(contact.encryptedEmail),
    ign: dec(contact.encryptedIgn),
    discord: dec(contact.encryptedDiscord),
    facebook: dec(contact.encryptedFacebook),
  };
  await audit(prisma, {
    actorId: actor.id,
    action: "CONTACT_REVEALED",
    entityType: "Submission",
    entityId: submissionId,
    experimentId: submission.experimentId,
    detail: {
      purpose: purpose.trim().slice(0, 200),
      fields: Object.entries(result)
        .filter(([, v]) => v)
        .map(([k]) => k),
    },
  });
  return result;
}

async function assertNoFinalizedDraw(experimentId: string, isTest: boolean) {
  const draw = await prisma.rewardDraw.findFirst({ where: { experimentId, isTest, status: "FINALIZED" } });
  if (draw) throw new StudyRuleError("A draw has been finalized; its eligible population can't change. Void it first (with a reason) if a correction is required.");
}

export const EXCLUSION_CATEGORIES = ["INCOMPLETE", "TECHNICAL_ERROR", "TEST_ENTRY", "INVALID_SUBMISSION", "PARTICIPANT_WITHDREW", "OTHER"] as const;
export type ExclusionInput = { excluded: boolean; reason?: (typeof EXCLUSION_CATEGORIES)[number]; note?: string };

/**
 * Manual research exclusion (or its reversal). It can only ADD an exclusion:
 * reversing it never makes an entry eligible past a hard rule (under-18,
 * duplicate, TEST, missing permission, purged) — those come from recorded
 * facts and are re-derived by the evaluator. Every change is audited with the
 * prior and new classification, without contact values or the free-text note.
 */
async function applyResearchExclusion(
  tx: Parameters<Parameters<typeof prisma.$transaction>[0]>[0],
  actor: Actor,
  submissionId: string,
  input: ExclusionInput,
  bulk: boolean,
) {
  const s = await tx.submission.findUniqueOrThrow({
    where: { id: submissionId },
    include: { permissions: { select: { type: true, status: true, recordedAt: true } } },
  });
  const before = evaluateResearchEligibility(s);
  const note = input.excluded ? input.note?.trim().slice(0, 500) || null : null;
  await tx.submission.update({
    where: { id: submissionId },
    data: {
      researchExcluded: input.excluded,
      researchExclusionReason: input.excluded ? input.reason : null,
      researchExclusionNote: note,
    },
  });
  const after = evaluateResearchEligibility({ ...s, researchExcluded: input.excluded });
  await audit(tx, {
    actorId: actor.id,
    action: input.excluded ? "RESEARCH_EXCLUDED" : "RESEARCH_EXCLUSION_REMOVED",
    entityType: "Submission",
    entityId: submissionId,
    experimentId: s.experimentId,
    detail: {
      responseCode: s.responseCode,
      bulk,
      reason: input.reason ?? null,
      hasNote: Boolean(note),
      previous: { manual: s.researchExcluded, manualReason: s.researchExclusionReason, status: before.status, reasons: before.reasons },
      next: { manual: input.excluded, manualReason: input.excluded ? input.reason : null, status: after.status, reasons: after.reasons },
    },
  });
}

export async function setResearchExclusion(actor: Actor, submissionId: string, input: ExclusionInput) {
  await getAccessibleSubmission(actor, submissionId, "write");
  if (input.excluded && !input.reason) throw new StudyRuleError("Choose an exclusion reason.");
  if (input.reason && !EXCLUSION_CATEGORIES.includes(input.reason)) throw new StudyRuleError("Unknown exclusion reason.");
  await prisma.$transaction((tx) => applyResearchExclusion(tx, actor, submissionId, input, false));
}

/** Same rule for many entries at once; all-or-nothing, each audited separately. */
export async function bulkSetResearchExclusion(actor: Actor, submissionIds: string[], input: ExclusionInput) {
  const ids = [...new Set(submissionIds.filter((x) => typeof x === "string" && /^[0-9a-f-]{36}$/.test(x)))];
  if (!ids.length) throw new StudyRuleError("Select at least one submission.");
  if (ids.length > 200) throw new StudyRuleError("Select at most 200 submissions at a time.");
  if (input.excluded && !input.reason) throw new StudyRuleError("Choose an exclusion reason.");
  if (input.reason && !EXCLUSION_CATEGORIES.includes(input.reason)) throw new StudyRuleError("Unknown exclusion reason.");
  // Authorise every row before changing any.
  for (const id of ids) await getAccessibleSubmission(actor, id, "write");
  await prisma.$transaction(async (tx) => {
    for (const id of ids) await applyResearchExclusion(tx, actor, id, input, true);
  });
  return { updated: ids.length };
}

export async function setDrawExclusion(actor: Actor, submissionId: string, input: { excluded: boolean; note: string }) {
  const s = await getAccessibleSubmission(actor, submissionId, "contact");
  if (!input.note.trim()) throw new StudyRuleError("A note is required for draw-eligibility changes.");
  await assertNoFinalizedDraw(s.experimentId, s.isTest);
  await prisma.$transaction(async (tx) => {
    await tx.submission.update({
      where: { id: submissionId },
      data: { drawExcluded: input.excluded, drawExclusionNote: input.note.trim().slice(0, 500) },
    });
    await audit(tx, {
      actorId: actor.id,
      action: input.excluded ? "DRAW_EXCLUDED" : "DRAW_EXCLUSION_REMOVED",
      entityType: "Submission",
      entityId: submissionId,
      experimentId: s.experimentId,
      detail: { note: input.note.trim().slice(0, 200) },
    });
  });
}

/**
 * Explicit, audited correction: make a duplicate the canonical entry for its
 * phone (e.g. the original was a mistaken test). Never done automatically
 * when a canonical entry is excluded.
 */
export async function promoteDuplicate(actor: Actor, duplicateId: string, reason: string) {
  const dup = await getAccessibleSubmission(actor, duplicateId, "contact");
  if (dup.status !== "DUPLICATE" || !dup.canonicalId) throw new StudyRuleError("This submission is not a duplicate.");
  if (!reason.trim()) throw new StudyRuleError("A reason is required.");
  await assertNoFinalizedDraw(dup.experimentId, dup.isTest);
  const oldCanonicalId = dup.canonicalId;
  await prisma.$transaction(async (tx) => {
    await tx.campaignPhoneEntry.update({
      where: { experimentId_phoneHash: { experimentId: dup.experimentId, phoneHash: dup.phoneHash } },
      data: { canonicalSubmissionId: duplicateId },
    });
    await tx.submission.update({ where: { id: duplicateId }, data: { status: "CANONICAL", canonicalId: null } });
    await tx.submission.updateMany({
      where: { canonicalId: oldCanonicalId, id: { not: duplicateId } },
      data: { canonicalId: duplicateId },
    });
    await tx.submission.update({ where: { id: oldCanonicalId }, data: { status: "DUPLICATE", canonicalId: duplicateId } });
    await audit(tx, {
      actorId: actor.id,
      action: "CANONICAL_CORRECTED",
      entityType: "Submission",
      entityId: duplicateId,
      experimentId: dup.experimentId,
      detail: { previousCanonicalId: oldCanonicalId, reason: reason.trim().slice(0, 300) },
    });
  });
}

/**
 * After a recorded decline/withdrawal of website-data use: remove research
 * data (events tied to this submission, optional fields) while keeping what a
 * still-valid prize entitlement needs (the phone, until retention applies).
 * The reward entitlement itself is not touched.
 */
export async function purgeResearchData(actor: Actor, submissionId: string, opts: { dryRun: boolean }) {
  const s = await getAccessibleSubmission(actor, submissionId, "contact");
  const perms = currentPermissions(await prisma.dataUsePermission.findMany({ where: { submissionId } }));
  if (perms.WEBSITE_DATA_USE !== "DECLINED" && perms.WEBSITE_DATA_USE !== "WITHDRAWN") {
    throw new StudyRuleError("Research data is only removed after website-data use is recorded as declined or withdrawn.");
  }
  const otherLiveSubmissions = await prisma.submission.count({
    where: { visitId: s.visitId, id: { not: submissionId }, researchDataPurgedAt: null },
  });
  const eventWhere = otherLiveSubmissions
    ? { submissionId }
    : { visitId: s.visitId, OR: [{ submissionId: null }, { submissionId }] };
  // Under-18 entrants are never drawn or contacted, so nothing is kept for them.
  const prizeEntitled = s.status === "CANONICAL" && !s.drawExcluded && s.ageGroup !== "BELOW_18";
  const plan = {
    eventsToDelete: await prisma.studyEvent.count({ where: eventWhere }),
    optionalFieldsCleared: s.emailProvided || s.ignProvided || s.socialProvided || s.favoriteGame !== null,
    phoneKeptForPrize: prizeEntitled,
  };
  if (opts.dryRun) return plan;

  await prisma.$transaction(async (tx) => {
    // M3: the events first go into the anonymous per-session counters, so the
    // funnel and aggregate export keep counting this visit (F10 Option B).
    await foldAndDeleteEvents(tx, eventWhere);
    await tx.submissionContact.update({
      where: { submissionId },
      data: {
        encryptedEmail: null,
        encryptedIgn: null,
        encryptedSocial: null,
        encryptedDiscord: null,
        encryptedFacebook: null,
        optionalPurgedAt: new Date(),
        ...(prizeEntitled ? {} : { encryptedName: null, encryptedPhone: null, phonePurgedAt: new Date() }),
      },
    });
    await tx.submission.update({ where: { id: submissionId }, data: { researchDataPurgedAt: new Date(), favoriteGame: null, favoriteGameAt: null } });
    await audit(tx, {
      actorId: actor.id,
      action: "RESEARCH_DATA_PURGED",
      entityType: "Submission",
      entityId: submissionId,
      experimentId: s.experimentId,
      detail: plan,
    });
  }, { timeout: 30_000, maxWait: 10_000 });
  return plan;
}

// --- Remove identifiable data (M2) -------------------------------------------

export const REMOVAL_REASONS = ["UNDER_18", "UNREACHABLE", "DECLINED"] as const;
export type RemovalReason = (typeof REMOVAL_REASONS)[number];

const CONTACT_FIELDS = [
  ["encryptedName", "name"],
  ["encryptedPhone", "phone"],
  ["encryptedEmail", "email"],
  ["encryptedIgn", "ign"],
  ["encryptedSocial", "social (legacy)"],
  ["encryptedDiscord", "discord"],
  ["encryptedFacebook", "facebook"],
] as const;

export type RemovalPlan = {
  blockers: string[];
  fieldsWithData: string[];
  notesToClear: number;
  supportRequestsToPurge: number;
  /** A confirmed minor whose entry will also be excluded from the draw (F3a). */
  drawExclusionWillBeSet: boolean;
  /** A confirmed minor who is a winner of a finalized draw: void and redraw per procedure 6.2. */
  winnerNeedsVoid: boolean;
};

/**
 * Removes one submission's identifiable personal data for an approved reason
 * (under 18, unreachable, declined). Keeps the submission row, its Yes/No
 * flags, events, visits, spins and any draw record, so aggregate statistics
 * and the draw history are unchanged. Never destroys a pending prize claim.
 * Always preview with dryRun first; the real run needs the response code
 * typed back as confirmation.
 */
export async function removeIdentifiableData(
  actor: Actor,
  submissionId: string,
  input: { reason: RemovalReason; note: string; confirmedMinor?: boolean; confirmCode?: string; dryRun: boolean },
): Promise<RemovalPlan> {
  const s = await getAccessibleSubmission(actor, submissionId, "contact");
  if (!REMOVAL_REASONS.includes(input.reason)) throw new StudyRuleError("Unknown reason.");
  const note = input.note.trim();

  const [contact, followUp, attemptNotes, support, permissionRows, wins, finalizedDraw] = await Promise.all([
    prisma.submissionContact.findUnique({ where: { submissionId } }),
    prisma.submissionFollowUp.findUnique({ where: { submissionId } }),
    prisma.submissionContactAttempt.count({ where: { submissionId, note: { not: null } } }),
    prisma.supportRequest.count({ where: { responseCode: s.responseCode, purgedAt: null } }),
    prisma.dataUsePermission.findMany({ where: { submissionId } }),
    prisma.drawWinner.findMany({ where: { submissionId, draw: { status: "FINALIZED" } }, select: { payoutStatus: true } }),
    prisma.rewardDraw.findFirst({ where: { experimentId: s.experimentId, isTest: s.isTest, status: "FINALIZED" }, select: { id: true } }),
  ]);

  const fieldsWithData = CONTACT_FIELDS.filter(([col]) => contact?.[col]).map(([, label]) => label);
  const notesToClear = attemptNotes + (followUp?.notes ? 1 : 0);
  const drawEligible = s.status === "CANONICAL" && !s.drawExcluded && s.ageGroup !== "BELOW_18";
  // A prize claim is still open while the entry could win a draw that hasn't
  // happened, or has won one whose payout isn't closed.
  const openPrizeClaim =
    (drawEligible && !finalizedDraw) || wins.some((w) => w.payoutStatus === "PENDING" || w.payoutStatus === "PAID");

  const blockers: string[] = [];
  if (note.length < 10) blockers.push("Write a note of at least 10 characters explaining the removal (no personal details).");
  if (!fieldsWithData.length && !notesToClear && !support) blockers.push("No identifiable data is left on this entry.");
  let drawExclusionWillBeSet = false;
  let winnerNeedsVoid = false;
  if (input.reason === "UNDER_18") {
    if (s.ageGroup !== "BELOW_18" && !input.confirmedMinor) {
      blockers.push("This entry did not select “Below 18”. Tick “confirmed under 18” and say how it was confirmed in the note.");
    }
    if (s.ageGroup !== "BELOW_18" && input.confirmedMinor) {
      drawExclusionWillBeSet = !s.drawExcluded && !finalizedDraw;
      winnerNeedsVoid = wins.length > 0;
    }
  } else if (input.reason === "UNREACHABLE") {
    if (followUp?.status !== "UNREACHABLE") blockers.push("The follow-up status is not “Unreachable” (procedure: 3 attempts within 7 days).");
    if (openPrizeClaim) blockers.push("This entry may still have a prize claim (draw not finalized yet, or a winner whose payout isn't closed).");
  } else if (input.reason === "DECLINED") {
    const web = currentPermissions(permissionRows).WEBSITE_DATA_USE;
    if (web !== "DECLINED" && web !== "WITHDRAWN") blockers.push("Website-data use is not recorded as declined or withdrawn.");
    if (openPrizeClaim) blockers.push("This entry may still have a prize claim (draw not finalized yet, or a winner whose payout isn't closed).");
  }

  const plan: RemovalPlan = { blockers, fieldsWithData, notesToClear, supportRequestsToPurge: support, drawExclusionWillBeSet, winnerNeedsVoid };
  if (input.dryRun) return plan;
  if (blockers.length) throw new StudyRuleError(blockers.join(" "));
  if ((input.confirmCode ?? "").trim().toUpperCase() !== s.responseCode) {
    throw new StudyRuleError("Type the entry's response code exactly to confirm.");
  }

  const now = new Date();
  await prisma.$transaction(async (tx) => {
    if (contact) {
      await tx.submissionContact.update({
        where: { submissionId },
        data: {
          encryptedName: null,
          encryptedPhone: null,
          phoneTail: null,
          encryptedEmail: null,
          encryptedIgn: null,
          encryptedSocial: null,
          encryptedDiscord: null,
          encryptedFacebook: null,
          phonePurgedAt: contact.phonePurgedAt ?? now,
          optionalPurgedAt: contact.optionalPurgedAt ?? now,
        },
      });
    }
    await tx.submissionFollowUp.updateMany({ where: { submissionId }, data: { notes: null } });
    await tx.submissionContactAttempt.updateMany({ where: { submissionId }, data: { note: null } });
    const purged = await tx.supportRequest.updateMany({
      where: { responseCode: s.responseCode, purgedAt: null },
      data: { emailOrPhone: null, message: null, streamNickname: null, encryptedContact: null, encryptedMessage: null, encryptedNickname: null, purgedAt: now },
    });
    if (drawExclusionWillBeSet) {
      await tx.submission.update({
        where: { id: submissionId },
        data: { drawExcluded: true, drawExclusionNote: "Confirmed under 18 (identifiable data removed)." },
      });
      await audit(tx, {
        actorId: actor.id,
        action: "DRAW_EXCLUDED",
        entityType: "Submission",
        entityId: submissionId,
        experimentId: s.experimentId,
        detail: { note: "Confirmed under 18 (identifiable data removed)." },
      });
    }
    await audit(tx, {
      actorId: actor.id,
      action: "IDENTIFIABLE_DATA_REMOVED",
      entityType: "Submission",
      entityId: submissionId,
      experimentId: s.experimentId,
      // Field names and counts only — never values.
      detail: {
        reason: input.reason,
        note: note.slice(0, 500),
        confirmedMinor: Boolean(input.confirmedMinor && s.ageGroup !== "BELOW_18"),
        fieldsRemoved: fieldsWithData,
        notesCleared: notesToClear,
        supportRequestsPurged: purged.count,
        drawExcluded: drawExclusionWillBeSet,
        winnerNeedsVoid,
      },
    });
  });
  return plan;
}
