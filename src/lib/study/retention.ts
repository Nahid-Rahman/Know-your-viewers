import "server-only";
import { randomUUID } from "node:crypto";
import { prisma } from "@/lib/prisma";
import type { Prisma } from "@/generated/prisma/client";
import { audit, assertExperimentAccess, type Actor } from "./access";
import { approvedRetention, type PolicyRecord } from "./policy";
import { foldAndDeleteEvents, foldVisits } from "./aggregates";

const DAY = 24 * 60 * 60 * 1000;
/** Rate-limit windows are at most 1 hour; rows older than this are never read again. */
const RATE_LIMIT_KEEP_MS = DAY;

type Db = Prisma.TransactionClient | typeof prisma;

/**
 * Support requests that PROVABLY belong to one campaign and are past the
 * cutoff. A request belongs to a campaign only when its response code matches
 * a submission of that campaign (response codes are globally unique). Requests
 * with no code, or a code that matches no submission, are "unassigned" and are
 * never selected by a campaign-scoped run — fail closed. The same function
 * feeds the preview and the execution, so the dry-run count is the set purged.
 */
export async function campaignSupportPurgeCandidates(db: Db, experimentId: string, cutoff: Date) {
  const candidates = await db.supportRequest.findMany({
    where: { createdAt: { lt: cutoff }, purgedAt: null },
    select: { id: true, responseCode: true },
  });
  const codes = [...new Set(candidates.map((c) => c.responseCode).filter((c): c is string => Boolean(c)))];
  const owners = codes.length
    ? await db.submission.findMany({ where: { responseCode: { in: codes } }, select: { responseCode: true, experimentId: true } })
    : [];
  const ownerByCode = new Map(owners.map((o) => [o.responseCode, o.experimentId]));
  const ids: string[] = [];
  let unassigned = 0;
  for (const c of candidates) {
    const owner = c.responseCode ? ownerByCode.get(c.responseCode) : undefined;
    if (!owner) unassigned++;
    else if (owner === experimentId) ids.push(c.id);
  }
  return { ids, unassigned };
}

/**
 * Retention clean-up driven only by APPROVED retention periods — no period is
 * assumed. Categories without an approved number of days are skipped and
 * reported as undecided. Always preview (dryRun) before executing. Backups
 * taken earlier are NOT affected; see README "Backups and retention".
 * Everything is scoped to `experimentId`; access is re-checked server-side.
 */
export async function retentionRun(actor: Actor, experimentId: string, opts: { dryRun: boolean; now?: Date }) {
  await assertExperimentAccess(actor, experimentId, "contact");
  const now = opts.now ?? new Date();
  const records: PolicyRecord[] = (await prisma.studyPolicyDecision.findMany({ where: { experimentId } })).map((r) => ({
    key: r.key,
    status: r.status,
    value: r.value,
  }));
  const days = approvedRetention(records);
  const cutoff = (d: number | null | undefined) => (d ? new Date(now.getTime() - d * DAY) : null);

  const contactCutoff = cutoff(days?.contactDays);
  const optionalCutoff = cutoff(days?.optionalFieldDays);
  const eventCutoff = cutoff(days?.eventDays);
  const supportCutoff = cutoff(days?.supportDays);

  // Phones of winners whose payout is still pending are held back and listed.
  const unpaidWinnerSubs = new Set(
    (
      await prisma.drawWinner.findMany({
        where: { draw: { experimentId, status: "FINALIZED" }, payoutStatus: "PENDING" },
        select: { submissionId: true },
      })
    ).map((w) => w.submissionId),
  );

  const phoneTargets = contactCutoff
    ? await prisma.submissionContact.findMany({
        where: { encryptedPhone: { not: null }, submission: { experimentId, submittedAt: { lt: contactCutoff } } },
        select: { submissionId: true },
      })
    : [];
  const phoneIds = phoneTargets.map((t) => t.submissionId).filter((id) => !unpaidWinnerSubs.has(id));
  const optionalWhere = optionalCutoff
    ? {
        submission: { experimentId, submittedAt: { lt: optionalCutoff } },
        OR: [{ encryptedEmail: { not: null } }, { encryptedIgn: { not: null } }, { encryptedSocial: { not: null } }, { encryptedDiscord: { not: null } }, { encryptedFacebook: { not: null } }],
      }
    : null;
  const pollWhere = optionalCutoff
    ? { experimentId, submittedAt: { lt: optionalCutoff }, favoriteGame: { not: null } }
    : null;
  // Website data (M7) works per whole visit: a visit is past the event period
  // once its LAST activity is. Its events are deleted (counted first in the
  // anonymous per-session counters). A visit without any submission is then
  // deleted too, with its spin; a submitter's visit row stays (the submission
  // needs it) but its browser cookie hash is replaced, unlinking the cookie.
  const oldVisitWhere = eventCutoff ? { experimentId, lastSeenAt: { lt: eventCutoff } } : null;
  const eventWhere = oldVisitWhere ? { visit: oldVisitWhere } : null;
  const nonSubmitterVisitWhere = oldVisitWhere ? { ...oldVisitWhere, submissions: { none: {} } } : null;
  const rateLimitWhere = { windowStart: { lt: new Date(now.getTime() - RATE_LIMIT_KEEP_MS) } };
  const support = supportCutoff ? await campaignSupportPurgeCandidates(prisma, experimentId, supportCutoff) : { ids: [], unassigned: 0 };

  const plan = {
    decided: days !== null,
    periods: days,
    phonesToRemove: phoneIds.length,
    phonesHeldForUnpaidWinners: phoneTargets.length - phoneIds.length,
    optionalFieldRowsToClear: optionalWhere ? await prisma.submissionContact.count({ where: optionalWhere }) : 0,
    // The confirmation-page poll answer follows the optional-field retention period.
    pollAnswersToClear: pollWhere ? await prisma.submission.count({ where: pollWhere }) : 0,
    eventsToDelete: eventWhere ? await prisma.studyEvent.count({ where: eventWhere }) : 0,
    // Visits of people who never submitted, with their spins (counted first).
    nonSubmitterVisitsToDelete: nonSubmitterVisitWhere ? await prisma.visit.count({ where: nonSubmitterVisitWhere }) : 0,
    spinsToDelete: nonSubmitterVisitWhere ? await prisma.spinOutcome.count({ where: { visit: nonSubmitterVisitWhere } }) : 0,
    // Browser visitors left with no visit and no submission after the run.
    browserVisitorsToDelete: oldVisitWhere ? (await orphanedVisitors(prisma, experimentId, eventCutoff!)).length : 0,
    // Submitters' browsers whose cookie hash is replaced (cookie no longer links).
    browserCookiesToUnlink: oldVisitWhere ? (await submitterVisitorsToUnlink(prisma, experimentId, eventCutoff!)).length : 0,
    // Not campaign data: every expired rate-limit window, whatever the decisions.
    rateLimitRowsToDelete: await prisma.rateLimitBucket.count({ where: rateLimitWhere }),
    // Only requests whose response code links them to this campaign.
    supportRequestsToPurge: support.ids.length,
    // Past the cutoff but not linked to any campaign: never purged by a campaign run.
    supportRequestsUnassignedSkipped: support.unassigned,
    undecided: [
      !days?.contactDays && "contact (phone)",
      !days?.optionalFieldDays && "optional fields",
      !days?.eventDays && "website events",
      !days?.supportDays && "support requests",
    ].filter(Boolean) as string[],
  };
  if (opts.dryRun) return plan;

  await prisma.$transaction(async (tx) => {
    if (phoneIds.length) {
      await tx.submissionContact.updateMany({
        where: { submissionId: { in: phoneIds } },
        data: { encryptedName: null, encryptedPhone: null, phonePurgedAt: now },
      });
    }
    if (optionalWhere) {
      await tx.submissionContact.updateMany({
        where: optionalWhere,
        data: { encryptedEmail: null, encryptedIgn: null, encryptedSocial: null, encryptedDiscord: null, encryptedFacebook: null, optionalPurgedAt: now },
      });
    }
    if (pollWhere) await tx.submission.updateMany({ where: pollWhere, data: { favoriteGame: null, favoriteGameAt: null } });
    if (eventWhere && nonSubmitterVisitWhere) {
      // Same selection as the preview, re-read inside the transaction.
      const doomedVisits = await tx.visit.findMany({ where: nonSubmitterVisitWhere, select: { id: true, streamSessionId: true, startedAt: true } });
      const visitorsToUnlink = await submitterVisitorsToUnlink(tx, experimentId, eventCutoff!);
      await foldAndDeleteEvents(tx, eventWhere);
      await foldVisits(tx, doomedVisits);
      for (let i = 0; i < doomedVisits.length; i += 500) {
        const ids = doomedVisits.slice(i, i + 500).map((v) => v.id);
        await tx.spinOutcome.deleteMany({ where: { visitId: { in: ids } } });
        await tx.visit.deleteMany({ where: { id: { in: ids } } });
      }
      const orphans = await orphanedVisitors(tx, experimentId, eventCutoff!);
      for (let i = 0; i < orphans.length; i += 500) {
        await tx.browserVisitor.deleteMany({ where: { id: { in: orphans.slice(i, i + 500) }, visits: { none: {} }, submissions: { none: {} } } });
      }
      for (const id of visitorsToUnlink) {
        await tx.browserVisitor.update({ where: { id }, data: { tokenHash: `unlinked:${randomUUID()}` } });
      }
    }
    await tx.rateLimitBucket.deleteMany({ where: rateLimitWhere });
    if (supportCutoff) {
      // Re-select inside the transaction with the same scoped rule.
      const { ids } = await campaignSupportPurgeCandidates(tx, experimentId, supportCutoff);
      if (ids.length) {
        await tx.supportRequest.updateMany({
          where: { id: { in: ids }, purgedAt: null },
          data: { emailOrPhone: null, message: null, streamNickname: null, encryptedContact: null, encryptedMessage: null, encryptedNickname: null, purgedAt: now },
        });
      }
    }
    await audit(tx, { actorId: actor.id, action: "RETENTION_EXECUTED", entityType: "Experiment", entityId: experimentId, experimentId, detail: plan });
  }, { timeout: 120_000, maxWait: 10_000 });
  return plan;
}

/**
 * Browser visitors this campaign's run may delete: every visit they have is a
 * non-submitter visit of this campaign past the cutoff (so none remains after
 * the run) and they have no submission anywhere. Visitors also seen in another
 * campaign, or recently, are left alone.
 */
async function orphanedVisitors(db: Db, experimentId: string, cutoff: Date): Promise<string[]> {
  const rows = await db.browserVisitor.findMany({
    where: {
      lastSeenAt: { lt: cutoff },
      submissions: { none: {} },
      visits: { some: { experimentId }, every: { experimentId, lastSeenAt: { lt: cutoff } } },
    },
    select: { id: true },
  });
  // Also the visitors whose visits are already gone from an earlier run.
  const bare = await db.browserVisitor.findMany({
    where: { lastSeenAt: { lt: cutoff }, submissions: { none: {} }, visits: { none: {} } },
    select: { id: true },
  });
  return [...rows, ...bare].map((r) => r.id);
}

/**
 * Submitters' browsers whose cookie link is cut: all their submissions are in
 * this campaign and their last activity is past the cutoff. The row stays
 * (the submission and visit need it); only the cookie hash is replaced.
 */
async function submitterVisitorsToUnlink(db: Db, experimentId: string, cutoff: Date): Promise<string[]> {
  const rows = await db.browserVisitor.findMany({
    where: {
      lastSeenAt: { lt: cutoff },
      NOT: { tokenHash: { startsWith: "unlinked:" } },
      submissions: { some: { experimentId }, every: { experimentId } },
      visits: { every: { experimentId } },
    },
    select: { id: true },
  });
  return rows.map((r) => r.id);
}
