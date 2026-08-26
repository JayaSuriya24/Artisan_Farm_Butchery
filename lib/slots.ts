/**
 * The slot engine (CLAUDE.md §3.4).
 *
 * This module owns the window, cutoff and opening rules. prisma/seed/slots.ts
 * imports them rather than restating them, so a seeded slot and a runtime-evaluated
 * slot cannot disagree about when a cutoff is.
 *
 * Everything here is pure and takes an injected Clock. A slot past its cutoff is not
 * merely styled as unavailable — `slotAvailability` is what the Server Action calls
 * before it writes anything.
 */
import type { Clock } from "./clock";
import {
  addIstDays,
  formatIstDate,
  formatIstTime,
  istDateOf,
  istWeekdayOf,
  SUNDAY,
  utcFromIst,
  type IstDate,
} from "./time";

export type SlotKind = "STANDARD_EARLY" | "STANDARD_LATE" | "SUNDAY_FEAST";

/**
 * OQ-11, unanswered: does a Sunday carry only the Feast, or the Feast plus the two
 * standard windows? Assumed the former — two different cutoffs (20:00 and 21:00
 * Saturday) for the same Sunday morning is a support burden, and the Feast reads like
 * a distinct occasion with its own capacity. This constant is the whole switch.
 */
export const SUNDAY_REPLACES_STANDARD = true;

/**
 * How long a held slot stays held (CLAUDE.md §3.4).
 *
 * Lives here rather than in lib/reservations.ts so the slot picker can read it
 * without importing that module — reservations.ts uses node:crypto, and pulling it
 * into a client bundle fails the build. The rule is a slot rule; the transaction that
 * enforces it is a database concern.
 */
export const RESERVATION_TTL_MS = 10 * 60_000;

type WindowRule = {
  startHour: number;
  startMinute: number;
  endHour: number;
  endMinute: number;
  /** IST days before the service date on which the cutoff falls. */
  cutoffDaysBefore: number;
  cutoffHour: number;
  cutoffMinute: number;
  /** IST days before the service date on which booking opens. */
  opensDaysBefore: number;
};

export const SLOT_RULES: Readonly<Record<SlotKind, WindowRule>> = {
  // Next-day 06:00-07:30 IST, cutoff 21:00 IST the previous evening.
  STANDARD_EARLY: {
    startHour: 6,
    startMinute: 0,
    endHour: 7,
    endMinute: 30,
    cutoffDaysBefore: 1,
    cutoffHour: 21,
    cutoffMinute: 0,
    opensDaysBefore: 7,
  },
  // Next-day 07:30-09:00 IST, same cutoff.
  STANDARD_LATE: {
    startHour: 7,
    startMinute: 30,
    endHour: 9,
    endMinute: 0,
    cutoffDaysBefore: 1,
    cutoffHour: 21,
    cutoffMinute: 0,
    opensDaysBefore: 7,
  },
  // Sunday 06:00-08:30 IST, cutoff 20:00 IST Saturday, opens the preceding Wednesday.
  SUNDAY_FEAST: {
    startHour: 6,
    startMinute: 0,
    endHour: 8,
    endMinute: 30,
    cutoffDaysBefore: 1,
    cutoffHour: 20,
    cutoffMinute: 0,
    opensDaysBefore: 4,
  },
};

export const SLOT_LABELS: Readonly<Record<SlotKind, string>> = {
  STANDARD_EARLY: "Early morning",
  STANDARD_LATE: "Mid morning",
  SUNDAY_FEAST: "Sunday Morning Feast",
};

/** Which windows a hub runs on a given IST date. */
export function slotKindsForDate(date: IstDate): SlotKind[] {
  const isSunday = istWeekdayOf(date) === SUNDAY;
  if (isSunday && SUNDAY_REPLACES_STANDARD) return ["SUNDAY_FEAST"];
  if (isSunday) return ["SUNDAY_FEAST", "STANDARD_EARLY", "STANDARD_LATE"];
  return ["STANDARD_EARLY", "STANDARD_LATE"];
}

export function windowFor(kind: SlotKind, date: IstDate): { startsAt: Date; endsAt: Date } {
  const rule = SLOT_RULES[kind];
  return {
    startsAt: utcFromIst(date, rule.startHour, rule.startMinute),
    endsAt: utcFromIst(date, rule.endHour, rule.endMinute),
  };
}

export function cutoffFor(kind: SlotKind, date: IstDate): Date {
  const rule = SLOT_RULES[kind];
  return utcFromIst(addIstDays(date, -rule.cutoffDaysBefore), rule.cutoffHour, rule.cutoffMinute);
}

export function opensAtFor(kind: SlotKind, date: IstDate): Date {
  const rule = SLOT_RULES[kind];
  return utcFromIst(addIstDays(date, -rule.opensDaysBefore), 0, 0);
}

// ---------------------------------------------------------------- availability

/** The fields the engine needs. Deliberately structural, so tests need no database. */
export type SlotLike = {
  id: string;
  kind: SlotKind;
  startsAt: Date;
  endsAt: Date;
  cutoffAt: Date;
  opensAt: Date;
  capacity: number;
  reservedCount: number;
  isActive: boolean;
};

export type UnavailableReason =
  | { code: "INACTIVE" }
  | { code: "NOT_YET_OPEN"; opensAt: Date }
  | { code: "PAST_CUTOFF"; cutoffAt: Date }
  | { code: "FULL" };

export type Availability = { ok: true; remaining: number } | { ok: false; reason: UnavailableReason };

export function remainingCapacity(slot: Pick<SlotLike, "capacity" | "reservedCount">): number {
  return Math.max(0, slot.capacity - slot.reservedCount);
}

/**
 * The cutoff is exclusive: at exactly 21:00:00.000 IST the slot is already closed.
 * A customer who taps at the stroke of the cutoff gets the honest answer rather than
 * a race against the server's clock.
 *
 * Precedence matters. A slot that is both past its cutoff and full reports PAST_CUTOFF,
 * because "we stopped taking orders for tomorrow" is the true and more useful thing to
 * say — telling someone a closed slot is full invites them to wait for space.
 */
export function slotAvailability(slot: SlotLike, clock: Clock): Availability {
  const now = clock.now().getTime();

  if (!slot.isActive) return { ok: false, reason: { code: "INACTIVE" } };
  if (now < slot.opensAt.getTime()) {
    return { ok: false, reason: { code: "NOT_YET_OPEN", opensAt: slot.opensAt } };
  }
  if (now >= slot.cutoffAt.getTime()) {
    return { ok: false, reason: { code: "PAST_CUTOFF", cutoffAt: slot.cutoffAt } };
  }
  const remaining = remainingCapacity(slot);
  if (remaining <= 0) return { ok: false, reason: { code: "FULL" } };

  return { ok: true, remaining };
}

export function isBookable(slot: SlotLike, clock: Clock): boolean {
  return slotAvailability(slot, clock).ok;
}

/** Plain, specific copy for a slot a customer cannot pick (CLAUDE.md §6). */
export function unavailableMessage(reason: UnavailableReason): string {
  switch (reason.code) {
    case "INACTIVE":
      return "This window is not running.";
    case "NOT_YET_OPEN":
      return `Opens ${formatIstDate(reason.opensAt)}.`;
    case "PAST_CUTOFF":
      return `Orders closed ${formatIstDate(reason.cutoffAt)} at ${formatIstTime(reason.cutoffAt)}.`;
    case "FULL":
      return "Fully booked. Try another window.";
  }
}

// ---------------------------------------------------------------- countdown

export type NextCutoff = { slot: SlotLike; cutoffAt: Date; msRemaining: number };

/**
 * The soonest cutoff still ahead of us among slots a customer could actually book.
 * Drives the live countdown; returns null when nothing is bookable.
 */
export function nextCutoff(slots: readonly SlotLike[], clock: Clock): NextCutoff | null {
  const now = clock.now().getTime();
  let best: NextCutoff | null = null;

  for (const slot of slots) {
    if (!slotAvailability(slot, clock).ok) continue;
    const cutoff = slot.cutoffAt.getTime();
    if (cutoff <= now) continue;
    if (best === null || cutoff < best.cutoffAt.getTime()) {
      best = { slot, cutoffAt: slot.cutoffAt, msRemaining: cutoff - now };
    }
  }

  return best;
}

export type Countdown = { hours: number; minutes: number; seconds: number; expired: boolean };

export function countdownParts(msRemaining: number): Countdown {
  if (msRemaining <= 0) return { hours: 0, minutes: 0, seconds: 0, expired: true };
  const totalSeconds = Math.floor(msRemaining / 1000);
  return {
    hours: Math.floor(totalSeconds / 3600),
    minutes: Math.floor((totalSeconds % 3600) / 60),
    seconds: totalSeconds % 60,
    expired: false,
  };
}

// ---------------------------------------------------------------- labels

/** "6:00 am – 7:30 am" */
export function formatSlotWindow(slot: Pick<SlotLike, "startsAt" | "endsAt">): string {
  return `${formatIstTime(slot.startsAt)} – ${formatIstTime(slot.endsAt)}`;
}

/** "Thu, 27 Aug · 6:00 am – 7:30 am" */
export function formatSlotLabel(slot: Pick<SlotLike, "startsAt" | "endsAt">): string {
  return `${formatIstDate(slot.startsAt)} · ${formatSlotWindow(slot)}`;
}

/** Groups slots by the IST calendar date they serve, for the picker's day columns. */
export function groupSlotsByServiceDate<T extends Pick<SlotLike, "startsAt">>(
  slots: readonly T[],
): Array<{ date: IstDate; slots: T[] }> {
  const byKey = new Map<string, { date: IstDate; slots: T[] }>();
  for (const slot of slots) {
    const date = istDateOf(slot.startsAt);
    const key = `${date.year}-${date.month}-${date.day}`;
    const existing = byKey.get(key);
    if (existing) existing.slots.push(slot);
    else byKey.set(key, { date, slots: [slot] });
  }
  return [...byKey.values()];
}
