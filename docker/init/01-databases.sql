-- Shadow database for `prisma migrate dev`, and an isolated database for the
-- Phase 3 slot-reservation concurrency test, which needs a real Postgres.
CREATE DATABASE afb_shadow OWNER afb;
CREATE DATABASE afb_test   OWNER afb;
