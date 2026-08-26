/**
 * Prepares the isolated test database before the DB suite runs.
 *
 * CLAUDE.md §4 forbids developing on SQLite: the concurrency guarantee under test is
 * a Postgres row-lock behaviour, and a SQLite stand-in would pass while proving
 * nothing. So the DB tests need a real server; if TEST_DATABASE_URL is absent they
 * skip loudly rather than silently.
 */
import { execFileSync } from "node:child_process";
import "dotenv/config";

export async function setup() {
  const url = process.env.TEST_DATABASE_URL;
  if (!url) {
    console.warn("TEST_DATABASE_URL is not set — database tests will skip.");
    return;
  }

  try {
    execFileSync("pnpm", ["exec", "prisma", "migrate", "deploy"], {
      env: { ...process.env, DATABASE_URL: url },
      stdio: "pipe",
    });
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    throw new Error(`Could not migrate the test database. Is \`pnpm db:up\` running?\n${detail}`);
  }
}
