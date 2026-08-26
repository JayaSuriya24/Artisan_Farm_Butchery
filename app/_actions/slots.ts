"use server";

import { z } from "zod";
import type { ActionResult } from "@/app/_actions/quote";
import { systemClock } from "@/lib/clock";
import { db } from "@/lib/db";
import { releaseReservation, reserveSlot } from "@/lib/reservations";
import { pincodeSchema } from "@/lib/schemas/pincode";
import {
  formatSlotWindow,
  remainingCapacity,
  slotAvailability,
  SLOT_LABELS,
  unavailableMessage,
  type SlotKind,
  type SlotLike,
} from "@/lib/slots";
import { formatIstDate, istDateKey, istDateOf } from "@/lib/time";

/**
 * Slot listing and reservation (CLAUDE.md §3.4).
 *
 * A slot past its cutoff is not merely styled as unavailable — reserveSlot rejects it
 * server-side, and the concurrency test proves the capacity check is the database's
 * decision rather than this process's.
 */

export type SlotView = {
  id: string;
  kind: SlotKind;
  kindLabel: string;
  window: string;
  startsAt: string;
  cutoffAt: string;
  remaining: number;
  capacity: number;
  bookable: boolean;
  reason: string | null;
};

export type SlotDay = { dateKey: string; dateLabel: string; slots: SlotView[] };

export type SlotBoard = {
  hubName: string;
  days: SlotDay[];
  /** Milliseconds to the soonest cutoff still open, for the live countdown. */
  nextCutoffMs: number | null;
  nextCutoffLabel: string | null;
};

const listSchema = z.object({ pincode: pincodeSchema });

export async function listSlots(input: unknown): Promise<ActionResult<SlotBoard>> {
  const parsed = listSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Enter a six-digit pincode." };

  const area = await db.pincodeArea.findUnique({
    where: { pincode: parsed.data.pincode },
    include: { hub: true },
  });
  if (!area || !area.isServiceable) {
    return { ok: false, error: "We do not deliver to that pincode yet." };
  }

  const now = systemClock.now();
  const rows = await db.deliverySlot.findMany({
    where: { hubId: area.hubId, isActive: true, startsAt: { gt: now } },
    orderBy: { startsAt: "asc" },
    take: 30,
  });

  const days = new Map<string, SlotDay>();
  let soonestCutoff: Date | null = null;

  for (const row of rows) {
    const availability = slotAvailability(row as SlotLike, systemClock);
    const bookable = availability.ok;
    if (bookable && (soonestCutoff === null || row.cutoffAt < soonestCutoff)) {
      soonestCutoff = row.cutoffAt;
    }

    const date = istDateOf(row.startsAt);
    const key = istDateKey(date);
    const view: SlotView = {
      id: row.id,
      kind: row.kind,
      kindLabel: SLOT_LABELS[row.kind],
      window: formatSlotWindow(row),
      startsAt: row.startsAt.toISOString(),
      cutoffAt: row.cutoffAt.toISOString(),
      remaining: remainingCapacity(row),
      capacity: row.capacity,
      bookable,
      reason: availability.ok ? null : unavailableMessage(availability.reason),
    };

    const day = days.get(key);
    if (day) day.slots.push(view);
    else days.set(key, { dateKey: key, dateLabel: formatIstDate(row.startsAt), slots: [view] });
  }

  return {
    ok: true,
    data: {
      hubName: area.hub.name,
      days: [...days.values()],
      nextCutoffMs: soonestCutoff === null ? null : soonestCutoff.getTime() - now.getTime(),
      nextCutoffLabel: soonestCutoff === null ? null : `${formatIstDate(soonestCutoff)}`,
    },
  };
}

const holdSchema = z.object({
  slotId: z.string().min(1),
  pincode: pincodeSchema,
  /** Released before the new hold is taken, so switching slots does not leak a seat. */
  previousToken: z.string().nullable().optional(),
});

export type SlotHold = { slotId: string; token: string; expiresAt: string };

export async function holdSlot(input: unknown): Promise<ActionResult<SlotHold>> {
  const parsed = holdSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "We could not read that request. Refresh and try again." };

  if (parsed.data.previousToken) {
    await releaseReservation(db, parsed.data.previousToken, systemClock);
  }

  const outcome = await reserveSlot(
    db,
    { slotId: parsed.data.slotId, pincode: parsed.data.pincode },
    systemClock,
  );

  if (!outcome.ok) {
    // Plain, specific, and it says what to do next (§6).
    const messages: Record<typeof outcome.reason, string> = {
      NOT_FOUND: "That window is no longer listed. Refresh to see the current ones.",
      INACTIVE: "That window is not running. Choose another.",
      NOT_YET_OPEN: "That window has not opened for booking yet.",
      PAST_CUTOFF: "Orders for that window have closed. Choose a later one.",
      FULL: "That window filled up while you were choosing. Choose another.",
    };
    return { ok: false, error: messages[outcome.reason] };
  }

  return {
    ok: true,
    data: { slotId: outcome.slotId, token: outcome.token, expiresAt: outcome.expiresAt.toISOString() },
  };
}

export async function releaseSlot(token: string): Promise<ActionResult<{ released: boolean }>> {
  if (typeof token !== "string" || token.length === 0) {
    return { ok: false, error: "Nothing to release." };
  }
  const result = await releaseReservation(db, token, systemClock);
  return { ok: true, data: result };
}
