import "server-only";
import { prisma } from "@/lib/prisma";
import type { Prisma } from "@/generated/prisma/client";
import { analyticsPhase } from "./session-state";

/**
 * Anonymous per-session counters (M3 / M7). Before individual rows are
 * deleted (a decline purge, or the retention run), their contribution to the
 * aggregate statistics is added here, so the dashboard, funnel and aggregate
 * export give the same totals before and after the deletion. Only counts are
 * stored: never a visit, visitor or submission id.
 *
 * Metrics:
 *   visits                 visit rows deleted
 *   phase_visits:<PHASE>   the same, by stream phase at visit start
 *   stage:<EventType>      distinct visits that reached the type and no longer
 *                          have any event of that type
 *   events:<EventType>     event rows deleted
 *   reason:<code>          validation-failure reasons in deleted events
 */

type Tx = Prisma.TransactionClient;
type Counts = Map<string, Map<string, number>>; // sessionId -> metric -> n

function add(counts: Counts, sessionId: string, metric: string, n = 1) {
  if (!n) return;
  const m = counts.get(sessionId) ?? new Map<string, number>();
  m.set(metric, (m.get(metric) ?? 0) + n);
  counts.set(sessionId, m);
}

/** One statement for all counters: the DB can be far from the server, so round trips are kept low. */
async function writeCounts(tx: Tx, counts: Counts) {
  const rows: [string, string, number][] = [];
  for (const [sid, metrics] of counts) for (const [metric, n] of metrics) rows.push([sid, metric, n]);
  if (!rows.length) return;
  await tx.$executeRaw`
    INSERT INTO session_aggregate_counts (id, "streamSessionId", metric, count, "updatedAt")
    SELECT gen_random_uuid()::text, r.sid, r.metric, r.n, now()
    FROM unnest(${rows.map((r) => r[0])}::text[], ${rows.map((r) => r[1])}::text[], ${rows.map((r) => r[2])}::int[]) AS r(sid, metric, n)
    ON CONFLICT ("streamSessionId", metric)
    DO UPDATE SET count = session_aggregate_counts.count + EXCLUDED.count, "updatedAt" = now()`;
}

function reasonsOf(detail: unknown): string[] {
  const r = (detail as { reasons?: unknown } | null)?.reasons;
  return typeof r === "string" ? r.split(",").filter(Boolean) : [];
}

/**
 * Deletes the events matched by `where`, first adding them to the session
 * counters. A visit counts once for a stage, when its last event of that type
 * is removed, so `stage:` stays a distinct-visit count. Returns the number of
 * events deleted.
 */
export async function foldAndDeleteEvents(tx: Tx, where: Prisma.StudyEventWhereInput): Promise<number> {
  const visitIds = (await tx.studyEvent.groupBy({ by: ["visitId"], where })).map((r) => r.visitId);
  const counts: Counts = new Map();
  let deleted = 0;
  // Batches keep every query well under the bind-parameter limit.
  for (let i = 0; i < visitIds.length; i += VISIT_BATCH) {
    const batchWhere: Prisma.StudyEventWhereInput = { AND: [where, { visitId: { in: visitIds.slice(i, i + VISIT_BATCH) } }] };
    const doomed = await tx.studyEvent.findMany({ where: batchWhere, select: { visitId: true, streamSessionId: true, type: true, detail: true } });
    deleted += (await tx.studyEvent.deleteMany({ where: batchWhere })).count;
    // What the visits still have after the deletion decides the stage counts.
    const remaining = await tx.studyEvent.groupBy({ by: ["visitId", "type"], where: { visitId: { in: visitIds.slice(i, i + VISIT_BATCH) } } });
    const stillThere = new Set(remaining.map((r) => `${r.visitId}|${r.type}`));
    const staged = new Set<string>();
    for (const e of doomed) {
      add(counts, e.streamSessionId, `events:${e.type}`);
      for (const r of e.type === "SUBMISSION_VALIDATION_FAILED" ? reasonsOf(e.detail) : []) add(counts, e.streamSessionId, `reason:${r}`);
      const vt = `${e.visitId}|${e.type}`;
      if (!stillThere.has(vt) && !staged.has(vt)) {
        staged.add(vt);
        add(counts, e.streamSessionId, `stage:${e.type}`);
      }
    }
  }
  await writeCounts(tx, counts);
  return deleted;
}

const VISIT_BATCH = 500;

/**
 * Adds visit rows that are about to be deleted to the session counters (total
 * and by stream phase). Their events must be folded separately, before.
 */
export async function foldVisits(tx: Tx, visits: { streamSessionId: string; startedAt: Date }[]) {
  if (!visits.length) return;
  const sessions = new Map(
    (
      await tx.streamSession.findMany({
        where: { id: { in: [...new Set(visits.map((v) => v.streamSessionId))] } },
        select: { id: true, actualStartAt: true, actualEndAt: true },
      })
    ).map((s) => [s.id, s]),
  );
  const counts: Counts = new Map();
  for (const v of visits) {
    const s = sessions.get(v.streamSessionId);
    add(counts, v.streamSessionId, "visits");
    add(counts, v.streamSessionId, `phase_visits:${s ? analyticsPhase(s, v.startedAt) : "UNKNOWN"}`);
  }
  await writeCounts(tx, counts);
}

/** The counters of one session as a metric -> count map. */
export async function sessionCounters(sessionId: string, db: Tx | typeof prisma = prisma): Promise<Map<string, number>> {
  const rows = await db.sessionAggregateCount.findMany({ where: { streamSessionId: sessionId }, select: { metric: true, count: true } });
  return new Map(rows.map((r) => [r.metric, r.count]));
}

/** Entries of one prefix ("events:", "stage:", "reason:", "phase_visits:") without the prefix. */
export function countersWithPrefix(c: Map<string, number>, prefix: string): Map<string, number> {
  const out = new Map<string, number>();
  for (const [k, n] of c) if (k.startsWith(prefix)) out.set(k.slice(prefix.length), n);
  return out;
}
