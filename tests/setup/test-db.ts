import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../../lib/generated/prisma/client.js";

export const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;

/**
 * A client with a wide pool, so 50 concurrent reservations genuinely overlap inside
 * Postgres instead of queueing in the driver and serialising the thing under test.
 */
export function makeTestClient(): PrismaClient {
  if (!TEST_DATABASE_URL) throw new Error("TEST_DATABASE_URL is not set");
  return new PrismaClient({
    adapter: new PrismaPg({ connectionString: TEST_DATABASE_URL, max: 30 }),
    log: ["error"],
  });
}
