-- Anonymous per-session counters, kept when individual rows are deleted
-- (decline purge, M3; retention run, M7). Additive only: a new empty table,
-- no existing row changes.
-- Rollback: DROP TABLE "session_aggregate_counts";

CREATE TABLE "session_aggregate_counts" (
    "id" TEXT NOT NULL,
    "streamSessionId" TEXT NOT NULL,
    "metric" TEXT NOT NULL,
    "count" INTEGER NOT NULL DEFAULT 0,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "session_aggregate_counts_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "session_aggregate_counts_streamSessionId_metric_key" ON "session_aggregate_counts"("streamSessionId", "metric");

ALTER TABLE "session_aggregate_counts" ADD CONSTRAINT "session_aggregate_counts_streamSessionId_fkey" FOREIGN KEY ("streamSessionId") REFERENCES "stream_sessions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Same protection as the other study tables: no anon/authenticated access.
ALTER TABLE "session_aggregate_counts" ENABLE ROW LEVEL SECURITY;
