import { describe, expect, it } from "vitest";
import { fixedClock } from "../lib/clock.js";
import {
  countdownParts,
  cutoffFor,
  formatSlotLabel,
  formatSlotWindow,
  groupSlotsByServiceDate,
  isBookable,
  nextCutoff,
  opensAtFor,
  remainingCapacity,
  slotAvailability,
  slotKindsForDate,
  SUNDAY_REPLACES_STANDARD,
  unavailableMessage,
  windowFor,
  type SlotKind,
  type SlotLike,
} from "../lib/slots.js";
import { istWeekdayOf, SUNDAY, utcFromIst } from "../lib/time.js";

const THU = { year: 2026, month: 8, day: 27 }; // a Thursday
const SUN = { year: 2026, month: 8, day: 30 }; // a Sunday

const slot = (over: Partial<SlotLike> = {}): SlotLike => ({
  id: "slot-1",
  kind: "STANDARD_EARLY",
  startsAt: utcFromIst(THU, 6, 0),
  endsAt: utcFromIst(THU, 7, 30),
  cutoffAt: cutoffFor("STANDARD_EARLY", THU),
  opensAt: opensAtFor("STANDARD_EARLY", THU),
  capacity: 40,
  reservedCount: 0,
  isActive: true,
  ...over,
});

describe("window rules", () => {
  it("puts the early window at 06:00-07:30 IST", () => {
    const { startsAt, endsAt } = windowFor("STANDARD_EARLY", THU);
    expect(startsAt.toISOString()).toBe("2026-08-27T00:30:00.000Z");
    expect(endsAt.toISOString()).toBe("2026-08-27T02:00:00.000Z");
  });

  it("puts the late window at 07:30-09:00 IST", () => {
    const { startsAt, endsAt } = windowFor("STANDARD_LATE", THU);
    expect(startsAt.toISOString()).toBe("2026-08-27T02:00:00.000Z");
    expect(endsAt.toISOString()).toBe("2026-08-27T03:30:00.000Z");
  });

  it("puts the Sunday Feast at 06:00-08:30 IST", () => {
    const { startsAt, endsAt } = windowFor("SUNDAY_FEAST", SUN);
    expect(startsAt.toISOString()).toBe("2026-08-30T00:30:00.000Z");
    expect(endsAt.toISOString()).toBe("2026-08-30T03:00:00.000Z");
  });

  it("leaves no gap between the two standard windows", () => {
    expect(windowFor("STANDARD_EARLY", THU).endsAt.getTime()).toBe(windowFor("STANDARD_LATE", THU).startsAt.getTime());
  });
});

describe("cutoffs", () => {
  it("closes standard slots at 21:00 IST the previous evening", () => {
    expect(cutoffFor("STANDARD_EARLY", THU).toISOString()).toBe("2026-08-26T15:30:00.000Z");
    expect(cutoffFor("STANDARD_LATE", THU).toISOString()).toBe("2026-08-26T15:30:00.000Z");
  });

  it("closes the Sunday Feast at 20:00 IST on Saturday", () => {
    const cutoff = cutoffFor("SUNDAY_FEAST", SUN);
    expect(cutoff.toISOString()).toBe("2026-08-29T14:30:00.000Z");
    expect(istWeekdayOf({ year: 2026, month: 8, day: 29 })).toBe(6);
  });

  it("opens the Sunday Feast on the preceding Wednesday", () => {
    const opens = opensAtFor("SUNDAY_FEAST", SUN);
    expect(opens.toISOString()).toBe("2026-08-25T18:30:00.000Z"); // Wed 26 Aug 00:00 IST
    expect(istWeekdayOf({ year: 2026, month: 8, day: 26 })).toBe(3);
  });

  it("always opens before it closes", () => {
    for (const kind of ["STANDARD_EARLY", "STANDARD_LATE", "SUNDAY_FEAST"] as SlotKind[]) {
      const date = kind === "SUNDAY_FEAST" ? SUN : THU;
      expect(opensAtFor(kind, date).getTime()).toBeLessThan(cutoffFor(kind, date).getTime());
      expect(cutoffFor(kind, date).getTime()).toBeLessThan(windowFor(kind, date).startsAt.getTime());
    }
  });
});

describe("which windows run on a day — OQ-11", () => {
  it("runs two standard windows on a weekday", () => {
    expect(slotKindsForDate(THU)).toEqual(["STANDARD_EARLY", "STANDARD_LATE"]);
  });

  it("runs only the Feast on a Sunday, under the current assumption", () => {
    expect(SUNDAY_REPLACES_STANDARD).toBe(true);
    expect(istWeekdayOf(SUN)).toBe(SUNDAY);
    expect(slotKindsForDate(SUN)).toEqual(["SUNDAY_FEAST"]);
  });

  it("never offers two different cutoffs for the same morning", () => {
    const kinds = slotKindsForDate(SUN);
    const cutoffs = new Set(kinds.map((k) => cutoffFor(k, SUN).getTime()));
    expect(cutoffs.size).toBe(1);
  });
});

describe("availability", () => {
  const beforeOpen = fixedClock("2026-08-19T00:00:00Z");
  const openAndEarly = fixedClock("2026-08-26T09:00:00Z");
  const atCutoff = fixedClock("2026-08-26T15:30:00.000Z");
  const afterCutoff = fixedClock("2026-08-26T16:00:00Z");

  it("accepts a slot that is open, uncut-off and has room", () => {
    const result = slotAvailability(slot(), openAndEarly);
    expect(result).toEqual({ ok: true, remaining: 40 });
  });

  it("rejects a slot that has not opened for booking", () => {
    const result = slotAvailability(slot(), beforeOpen);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.reason.code).toBe("NOT_YET_OPEN");
  });

  it("treats the cutoff as exclusive — at 21:00:00.000 IST the slot is already closed", () => {
    const result = slotAvailability(slot(), atCutoff);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.reason.code).toBe("PAST_CUTOFF");
  });

  it("still accepts an order one millisecond before the cutoff", () => {
    expect(isBookable(slot(), fixedClock("2026-08-26T15:29:59.999Z"))).toBe(true);
  });

  it("rejects a full slot", () => {
    const result = slotAvailability(slot({ reservedCount: 40 }), openAndEarly);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.reason.code).toBe("FULL");
  });

  it("rejects an inactive slot before anything else", () => {
    const result = slotAvailability(slot({ isActive: false, reservedCount: 40 }), afterCutoff);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.reason.code).toBe("INACTIVE");
  });

  it("reports PAST_CUTOFF ahead of FULL, because waiting for space will not help", () => {
    const result = slotAvailability(slot({ reservedCount: 40 }), afterCutoff);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.reason.code).toBe("PAST_CUTOFF");
  });

  it("counts remaining capacity without going negative", () => {
    expect(remainingCapacity({ capacity: 40, reservedCount: 12 })).toBe(28);
    expect(remainingCapacity({ capacity: 40, reservedCount: 40 })).toBe(0);
    expect(remainingCapacity({ capacity: 40, reservedCount: 41 })).toBe(0);
  });
});

describe("copy for unavailable slots", () => {
  it("says when orders closed, not just that they did", () => {
    const message = unavailableMessage({ code: "PAST_CUTOFF", cutoffAt: cutoffFor("STANDARD_EARLY", THU) });
    expect(message).toContain("26 Aug");
    expect(message).toMatch(/9:00/);
  });

  it("says when a slot opens", () => {
    expect(unavailableMessage({ code: "NOT_YET_OPEN", opensAt: opensAtFor("SUNDAY_FEAST", SUN) })).toContain("26 Aug");
  });

  it("points somewhere useful when a slot is full", () => {
    expect(unavailableMessage({ code: "FULL" })).toContain("another window");
  });

  it("uses no exclamation marks anywhere", () => {
    const messages = [
      unavailableMessage({ code: "FULL" }),
      unavailableMessage({ code: "INACTIVE" }),
      unavailableMessage({ code: "PAST_CUTOFF", cutoffAt: new Date() }),
      unavailableMessage({ code: "NOT_YET_OPEN", opensAt: new Date() }),
    ];
    for (const message of messages) expect(message).not.toContain("!");
  });
});

describe("nextCutoff", () => {
  const clock = fixedClock("2026-08-26T09:00:00Z");

  it("finds the soonest cutoff among bookable slots", () => {
    const early = slot({ id: "early" });
    const later = slot({
      id: "later",
      cutoffAt: cutoffFor("STANDARD_EARLY", { year: 2026, month: 8, day: 28 }),
      opensAt: opensAtFor("STANDARD_EARLY", { year: 2026, month: 8, day: 28 }),
    });
    const result = nextCutoff([later, early], clock);
    expect(result?.slot.id).toBe("early");
    expect(result?.msRemaining).toBe(early.cutoffAt.getTime() - clock.now().getTime());
  });

  it("ignores slots that are full or already closed", () => {
    const full = slot({ id: "full", reservedCount: 40 });
    const usable = slot({
      id: "usable",
      cutoffAt: cutoffFor("STANDARD_EARLY", { year: 2026, month: 8, day: 28 }),
      opensAt: opensAtFor("STANDARD_EARLY", { year: 2026, month: 8, day: 28 }),
    });
    expect(nextCutoff([full, usable], clock)?.slot.id).toBe("usable");
  });

  it("returns null when nothing is bookable", () => {
    expect(nextCutoff([slot({ reservedCount: 40 })], clock)).toBeNull();
    expect(nextCutoff([], clock)).toBeNull();
  });
});

describe("countdownParts", () => {
  it("breaks a duration into hours, minutes and seconds", () => {
    expect(countdownParts(3 * 3600_000 + 25 * 60_000 + 9_000)).toEqual({
      hours: 3,
      minutes: 25,
      seconds: 9,
      expired: false,
    });
  });

  it("marks zero and negative durations expired", () => {
    expect(countdownParts(0).expired).toBe(true);
    expect(countdownParts(-1).expired).toBe(true);
  });

  it("does not roll hours over at 24", () => {
    expect(countdownParts(30 * 3600_000).hours).toBe(30);
  });
});

describe("labels and grouping", () => {
  it("renders a window in IST", () => {
    expect(formatSlotWindow(slot())).toMatch(/6:00.*–.*7:30/);
  });

  it("renders a full label with the service date", () => {
    expect(formatSlotLabel(slot())).toContain("27 Aug");
  });

  it("groups slots by the IST date they serve", () => {
    const grouped = groupSlotsByServiceDate([
      slot({ id: "a", startsAt: utcFromIst(THU, 6, 0) }),
      slot({ id: "b", startsAt: utcFromIst(THU, 7, 30) }),
      slot({ id: "c", startsAt: utcFromIst(SUN, 6, 0) }),
    ]);
    expect(grouped).toHaveLength(2);
    expect(grouped[0]?.slots).toHaveLength(2);
    expect(grouped[1]?.date).toEqual(SUN);
  });

  it("groups by IST date, not by UTC date", () => {
    // 00:30 IST on the 27th is 19:00 UTC on the 26th.
    const grouped = groupSlotsByServiceDate([
      slot({ id: "a", startsAt: new Date("2026-08-26T19:00:00Z") }),
      slot({ id: "b", startsAt: utcFromIst(THU, 6, 0) }),
    ]);
    expect(grouped).toHaveLength(1);
    expect(grouped[0]?.date).toEqual(THU);
  });
});
