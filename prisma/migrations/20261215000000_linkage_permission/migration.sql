-- Separate permission to link a participant's website data with their
-- interview answers (study_id). Without it, interview answers are exported
-- unlinked. Additive only: existing permission rows are unchanged and
-- LINKAGE is PENDING for everyone until recorded.
-- Rollback: Postgres can't drop an enum value; leave it unused, or recreate
-- the type without it if no permission row uses 'LINKAGE'.
ALTER TYPE "PermissionType" ADD VALUE 'LINKAGE';
