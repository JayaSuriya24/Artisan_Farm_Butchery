/**
 * Slot reservations (CLAUDE.md §3.4).
 *
 * The capacity decrement is a SINGLE SQL statement. A CTE claims the seat with a
 * conditional UPDATE and the same statement inserts the reservation, so there is no
 * window between "is there space" and "take it" for a competing request to slip
 * through. The `reservedCount < capacity` predicate is evaluated by Postgres under a
 * row lock, not by this process — which is the whole point of §3.4, and is what the
 * 50-against-40 concurrency test proves.
 *
 * The CHECK constraint on DeliverySlot is a backstop for code paths that forget.
 */
import { randomUUID } from "node:crypto";
import type { Clock } from "./clock";
import type { PrismaClient } from "./generated/prisma/client";

/**
 * Anything that can run raw SQL: the root client, or a transaction client. These
 * helpers use nothing else, and saying so lets convertReservation be called from
 * inside $transaction without a cast.
 */
type RawExecutor = Pick<PrismaClient, "$queryRawUnsafe">;
import { RESERVATION_TTL_MS, slotAvailability, type SlotLike } from "./slots";

export { RESERVATION_TTL_MS };

export type ReserveFailure = "NOT_FOUND" | "INACTIVE" | "NOT_YET_OPEN" | "PAST_CUTOFF" | "FULL";

export type ReserveOutcome =
  | { ok: true; token: string; slotId: string; expiresAt: Date }
  | { ok: false; reason: ReserveFailure };

type ClaimRow = { id: string };

/**
 * Take one seat in a slot, or fail.
 *
 * Time-based rules (active, open, past cutoff) are checked against the injected clock
 * first, because they cannot race — a cutoff does not move. Capacity is then settled
 * by the database.
 */
export async function reserveSlot(
  client: PrismaClient,
  input: { slotId: string; pincode: string; token?: string },
  clock: Clock,
): Promise<ReserveOutcome> {
  const slot = await client.deliverySlot.findUnique({ where: { id: input.slotId } });
  if (!slot) return { ok: false, reason: "NOT_FOUND" };

  const availability = slotAvailability(slot as SlotLike, clock);
  if (!availability.ok && availability.reason.code !== "FULL") {
    return { ok: false, reason: availability.reason.code };
  }

  const now = clock.now();
  const token = input.token ?? randomUUID();
  const expiresAt = new Date(now.getTime() + RESERVATION_TTL_MS);

  const claimed = await client.$queryRawUnsafe<ClaimRow[]>(
    `WITH claimed AS (
       UPDATE "DeliverySlot"
          SET "reservedCount" = "reservedCount" + 1
        WHERE id = $1
          AND "isActive" = true
          AND "reservedCount" < "capacity"
       RETURNING id
     )
     INSERT INTO "SlotReservation" ("id", "slotId", "token", "pincode", "status", "expiresAt", "createdAt", "updatedAt")
     SELECT $2, claimed.id, $3, $4, 'HELD', $5, $6, $6 FROM claimed
     RETURNING "id"`,
    input.slotId,
    randomUUID(),
    token,
    input.pincode,
    expiresAt,
    now,
  );

  if (claimed.length === 0) return { ok: false, reason: "FULL" };
  return { ok: true, token, slotId: input.slotId, expiresAt };
}

/**
 * Release a held reservation and give the seat back. Guarded on status = 'HELD', so a
 * double release cannot decrement twice.
 */
export async function releaseReservation(
  client: RawExecutor,
  token: string,
  clock: Clock,
): Promise<{ released: boolean }> {
  const rows = await client.$queryRawUnsafe<ClaimRow[]>(
    `WITH released AS (
       UPDATE "SlotReservation"
          SET "status" = 'RELEASED', "updatedAt" = $2
        WHERE "token" = $1 AND "status" = 'HELD'
       RETURNING "slotId"
     )
     UPDATE "DeliverySlot" s
        SET "reservedCount" = GREATEST(0, s."reservedCount" - 1)
       FROM released r
      WHERE s.id = r."slotId"
     RETURNING s.id`,
    token,
    clock.now(),
  );
  return { released: rows.length > 0 };
}

/**
 * Convert a held reservation into an order. The seat is already counted, so no
 * capacity arithmetic happens here — only the status and the link.
 */
export async function convertReservation(
  client: RawExecutor,
  token: string,
  orderId: string,
  clock: Clock,
): Promise<{ converted: boolean }> {
  const rows = await client.$queryRawUnsafe<ClaimRow[]>(
    `UPDATE "SlotReservation"
        SET "status" = 'CONVERTED', "orderId" = $2, "updatedAt" = $3
      WHERE "token" = $1 AND "status" = 'HELD' AND "expiresAt" > $3
     RETURNING "id"`,
    token,
    orderId,
    clock.now(),
  );
  return { converted: rows.length > 0 };
}

/**
 * Sweep expired holds and return their seats. Safe to run concurrently with itself:
 * the status guard means a reservation can only be counted out once.
 */
export async function expireReservations(
  client: RawExecutor,
  clock: Clock,
): Promise<{ expired: number; slotsAdjusted: number }> {
  const now = clock.now();
  const rows = await client.$queryRawUnsafe<Array<{ id: string; n: number }>>(
    `WITH expired AS (
       UPDATE "SlotReservation"
          SET "status" = 'EXPIRED', "updatedAt" = $1
        WHERE "status" = 'HELD' AND "expiresAt" <= $1
       RETURNING "slotId"
     ), counts AS (
       SELECT "slotId", count(*)::int AS n FROM expired GROUP BY "slotId"
     )
     UPDATE "DeliverySlot" s
        SET "reservedCount" = GREATEST(0, s."reservedCount" - c.n)
       FROM counts c
      WHERE s.id = c."slotId"
     RETURNING s.id, c.n`,
    now,
  );

  return {
    expired: rows.reduce((sum, row) => sum + row.n, 0),
    slotsAdjusted: rows.length,
  };
}
