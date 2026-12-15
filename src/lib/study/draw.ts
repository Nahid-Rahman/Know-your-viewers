import "server-only";
import { randomInt } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { Prisma } from "@/generated/prisma/client";
import { audit, assertExperimentAccess, type Actor } from "./access";
import {
  approvedRewardAmount,
  approvedUnder18RewardEligible,
  approvedWinnerCount,
  blockingPoliciesForLiveDraw,
  POLICY_DEFINITIONS,
  type PolicyRecord,
} from "./policy";
import { entryState } from "./session-state";
import { StudyRuleError } from "./sessions";

export const DRAW_METHOD =
  "Partial Fisher–Yates shuffle with Node.js crypto.randomInt over the eligible snapshot ordered by (submittedAt, id); winners drawn without replacement.";

/** Picks `count` distinct indexes from 0..n-1. `pick` is injectable for tests. */
export function selectWithoutReplacement(n: number, count: number, pick: (max: number) => number = randomInt): number[] {
  if (count > n) throw new StudyRuleError("Not enough eligible entries.");
  const idx = Array.from({ length: n }, (_, i) => i);
  for (let i = 0; i < count; i++) {
    const j = i + pick(n - i);
    [idx[i], idx[j]] = [idx[j], idx[i]];
  }
  return idx.slice(0, count);
}

async function policies(experimentId: string): Promise<PolicyRecord[]> {
  const rows = await prisma.studyPolicyDecision.findMany({ where: { experimentId } });
  return rows.map((r) => ({ key: r.key, status: r.status, value: r.value }));
}

/**
 * Canonical entries eligible for the draw. Never includes duplicates, test
 * entries in a live draw (or vice versa), entries an admin excluded from the
 * draw, or — by the project owner's decision — anyone who selected "Below 18"
 * (live AND test draws, regardless of the UNDER18_CONTACT_AND_REWARD record).
 * Research permission, interview participation and optional fields play no
 * part here, and every eligible entry has exactly one equal chance.
 */
export async function drawEligibleEntries(experimentId: string, isTest: boolean) {
  return prisma.submission.findMany({
    where: {
      experimentId,
      isTest,
      status: "CANONICAL",
      drawExcluded: false,
      ageGroup: { not: "BELOW_18" },
    },
    select: { id: true, responseCode: true, submittedAt: true },
    orderBy: [{ submittedAt: "asc" }, { id: "asc" }],
  });
}

export async function drawPreflight(actor: Actor, experimentId: string, isTest: boolean) {
  await assertExperimentAccess(actor, experimentId, "read");
  const records = await policies(experimentId);
  const problems: string[] = [];
  const warnings: string[] = [];
  let winnerCount: number | null = approvedWinnerCount(records);
  let amountBdt: number | null = approvedRewardAmount(records);
  // Owner decision: under-18 entrants are never selected. A policy record that
  // says otherwise is reported, not followed.
  if (approvedUnder18RewardEligible(records) === true) {
    warnings.push(
      "The recorded under-18 decision says under-18 entrants are reward-eligible, but the draw excludes them (project owner decision). Update the decision record and the public prize wording so they match.",
    );
  }

  if (!isTest) {
    for (const k of blockingPoliciesForLiveDraw(records)) problems.push(`Pending decision: ${POLICY_DEFINITIONS[k].title}.`);
    // An approved record from before the amount field existed: block rather than assume an amount.
    if (winnerCount !== null && amountBdt === null) problems.push("The reward amount per winner has not been decided.");
  } else {
    // Test draws use synthetic entries only; pending policies don't block them,
    // but the winner count and amount must still be typed in explicitly.
    winnerCount = null;
    amountBdt = null;
  }

  const sessions = await prisma.streamSession.findMany({
    where: { experimentId, sessionType: "STUDY", collectionMode: isTest ? "TEST" : "LIVE" },
  });
  const now = new Date();
  const open = sessions.filter((s) => entryState(s, now).accepting);
  if (open.length) problems.push("Entries are still open for at least one session — the draw happens after collection closes.");

  const existing = await prisma.rewardDraw.findFirst({ where: { experimentId, isTest, status: "FINALIZED" } });
  if (existing) problems.push("A finalized draw already exists. Void it with a recorded reason before drawing again.");

  const eligible = await drawEligibleEntries(experimentId, isTest);
  return { problems, warnings, winnerCount, amountBdt, under18Eligible: false as const, eligibleCount: eligible.length, existingDrawId: existing?.id ?? null };
}

export async function runDraw(actor: Actor, experimentId: string, isTest: boolean, requestedForTest?: number, amountForTest?: number) {
  await assertExperimentAccess(actor, experimentId, "contact");
  const pre = await drawPreflight(actor, experimentId, isTest);
  if (pre.problems.length) throw new StudyRuleError(pre.problems.join(" "));

  const requested = isTest ? requestedForTest : pre.winnerCount;
  if (!requested || !Number.isInteger(requested) || requested < 1) {
    throw new StudyRuleError(isTest ? "Enter how many winners to draw for this test." : "The winner count has not been decided.");
  }
  // The amount each winner receives — never the database default.
  const amount = isTest ? amountForTest : pre.amountBdt;
  if (!amount || !Number.isInteger(amount) || amount < 1) {
    throw new StudyRuleError(isTest ? "Enter the amount per winner for this test draw." : "The reward amount per winner has not been decided.");
  }
  const eligible = await drawEligibleEntries(experimentId, isTest);
  if (eligible.length < requested) {
    throw new StudyRuleError(
      `Only ${eligible.length} eligible entries for ${requested} winners. The count is not reduced automatically — resolve this with the research team first.`,
    );
  }

  const chosen = selectWithoutReplacement(eligible.length, requested);
  try {
    return await prisma.$transaction(async (tx) => {
      const draw = await tx.rewardDraw.create({
        data: {
          experimentId,
          isTest,
          finalizedKey: `${experimentId}:${isTest ? "test" : "live"}`,
          requestedWinnerCount: requested,
          eligibleCount: eligible.length,
          eligibleSnapshot: eligible.map((e) => ({ submissionId: e.id, responseCode: e.responseCode })) as Prisma.InputJsonValue,
          method: `${DRAW_METHOD} Under-18 entries excluded. BDT ${amount} per winner${isTest ? " (test draw)" : ""}.`,
          executedById: actor.id,
          winners: { create: chosen.map((i, rank) => ({ submissionId: eligible[i].id, rank: rank + 1, amountBdt: amount })) },
        },
      });
      await audit(tx, {
        actorId: actor.id,
        action: "DRAW_FINALIZED",
        entityType: "RewardDraw",
        entityId: draw.id,
        experimentId,
        detail: { isTest, requested, amountBdt: amount, eligibleCount: eligible.length },
      });
      return draw;
    });
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      throw new StudyRuleError("A finalized draw already exists — it was not run again.");
    }
    throw err;
  }
}

export async function voidDraw(actor: Actor, drawId: string, reason: string) {
  const draw = await prisma.rewardDraw.findUniqueOrThrow({ where: { id: drawId }, include: { winners: true } });
  await assertExperimentAccess(actor, draw.experimentId, "contact");
  if (draw.status !== "FINALIZED") throw new StudyRuleError("This draw is already voided.");
  if (!reason.trim()) throw new StudyRuleError("A reason is required to void a draw.");
  if (draw.winners.some((w) => w.payoutStatus === "PAID")) {
    throw new StudyRuleError("Payments were already recorded for this draw; it can't be voided.");
  }
  await prisma.$transaction(async (tx) => {
    await tx.rewardDraw.update({
      where: { id: drawId },
      data: { status: "VOIDED", finalizedKey: null, voidedAt: new Date(), voidReason: reason.trim() },
    });
    await audit(tx, { actorId: actor.id, action: "DRAW_VOIDED", entityType: "RewardDraw", entityId: drawId, experimentId: draw.experimentId, detail: { reason: reason.trim() } });
  });
}

export async function updatePayout(
  actor: Actor,
  winnerId: string,
  input: { payoutStatus: "PENDING" | "PAID" | "FAILED" | "UNREACHABLE"; paymentRef?: string | null },
) {
  const winner = await prisma.drawWinner.findUniqueOrThrow({ where: { id: winnerId }, include: { draw: true } });
  await assertExperimentAccess(actor, winner.draw.experimentId, "contact");
  if (winner.draw.status !== "FINALIZED") throw new StudyRuleError("This draw was voided.");
  const ref = input.paymentRef?.trim().slice(0, 60) || null;
  if (ref && /\b(pin|otp|password)\b/i.test(ref)) throw new StudyRuleError("Record only a transaction reference — never a PIN, OTP or password.");
  await prisma.$transaction(async (tx) => {
    await tx.drawWinner.update({
      where: { id: winnerId },
      data: {
        payoutStatus: input.payoutStatus,
        paymentRef: ref,
        paidAt: input.payoutStatus === "PAID" ? (winner.paidAt ?? new Date()) : null,
        updatedById: actor.id,
      },
    });
    await audit(tx, {
      actorId: actor.id,
      action: "PAYOUT_UPDATED",
      entityType: "DrawWinner",
      entityId: winnerId,
      experimentId: winner.draw.experimentId,
      detail: { payoutStatus: input.payoutStatus, previous: winner.payoutStatus },
    });
  });
}
