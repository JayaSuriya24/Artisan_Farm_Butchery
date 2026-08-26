-- OQ-14 decided: store livestock age in months, as CLAUDE.md §4 specifies.
--
-- Written by hand rather than generated, because Prisma would have dropped the
-- column and recreated it, discarding the seeded ages. A rename plus a conversion
-- keeps every existing batch's provenance intact.
--
-- Postgres rewrites the batch_age_positive CHECK to follow the rename, so the
-- constraint continues to apply without being redefined here.

ALTER TABLE "Batch" RENAME COLUMN "livestockAgeDays" TO "livestockAgeMonths";

-- Convert days to whole months, never rounding an animal down to zero. A 40-day
-- broiler becomes 1, which is the fidelity loss this decision accepts.
UPDATE "Batch" SET "livestockAgeMonths" = GREATEST(1, ROUND("livestockAgeMonths" / 30.0)::int);
