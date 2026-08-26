import { describe, expect, it } from "vitest";
import {
  addIstDays,
  formatIstDate,
  formatIstTime,
  IST_OFFSET_MINUTES,
  istDateAsUtcMidnight,
  istDateKey,
  istDateOf,
  istDaysBetween,
  istPartsOf,
  istWeekdayOf,
  SUNDAY,
  utcFromIst,
} from "../lib/time.js";

describe("the assumption this module rests on", () => {
  it("treats IST as a fixed UTC+05:30", () => {
    expect(IST_OFFSET_MINUTES).toBe(330);
  });

  it("applies the same offset in January and in July, because India has no DST", () => {
    const january = utcFromIst({ year: 2026, month: 1, day: 15 }, 6, 0);
    const july = utcFromIst({ year: 2026, month: 7, day: 15 }, 6, 0);
    expect(january.toISOString()).toBe("2026-01-15T00:30:00.000Z");
    expect(july.toISOString()).toBe("2026-07-15T00:30:00.000Z");
  });
});

describe("utcFromIst", () => {
  it("maps 06:00 IST to 00:30 UTC the same day", () => {
    expect(utcFromIst({ year: 2026, month: 8, day: 27 }, 6, 0).toISOString()).toBe("2026-08-27T00:30:00.000Z");
  });

  it("maps a 21:00 IST cutoff back to the previous UTC afternoon", () => {
    expect(utcFromIst({ year: 2026, month: 8, day: 26 }, 21, 0).toISOString()).toBe("2026-08-26T15:30:00.000Z");
  });

  it("maps IST midnight to 18:30 UTC the previous day", () => {
    expect(utcFromIst({ year: 2026, month: 8, day: 27 }, 0, 0).toISOString()).toBe("2026-08-26T18:30:00.000Z");
  });
});

describe("istPartsOf", () => {
  it("rolls the IST date forward across the 18:30 UTC boundary", () => {
    expect(istPartsOf(new Date("2026-08-26T18:29:00Z"))).toMatchObject({ day: 26, hour: 23, minute: 59 });
    expect(istPartsOf(new Date("2026-08-26T18:30:00Z"))).toMatchObject({ day: 27, hour: 0, minute: 0 });
  });

  it("round-trips with utcFromIst", () => {
    const instants = [
      "2026-01-01T00:00:00Z",
      "2026-08-26T18:30:00Z",
      "2026-12-31T23:59:00Z",
      "2027-02-28T12:00:00Z",
    ];
    for (const iso of instants) {
      const utc = new Date(iso);
      const parts = istPartsOf(utc);
      const rebuilt = utcFromIst(parts, parts.hour, parts.minute);
      expect(rebuilt.toISOString()).toBe(utc.toISOString());
    }
  });

  it("reports the IST weekday, not the UTC one", () => {
    // 22:00 UTC Saturday is already Sunday morning in Chennai.
    const utc = new Date("2026-08-22T22:00:00Z");
    expect(utc.getUTCDay()).toBe(6);
    expect(istPartsOf(utc).weekday).toBe(SUNDAY);
  });
});

describe("calendar arithmetic", () => {
  it("crosses a month boundary", () => {
    expect(addIstDays({ year: 2026, month: 8, day: 31 }, 1)).toEqual({ year: 2026, month: 9, day: 1 });
  });

  it("crosses a year boundary in both directions", () => {
    expect(addIstDays({ year: 2026, month: 12, day: 31 }, 1)).toEqual({ year: 2027, month: 1, day: 1 });
    expect(addIstDays({ year: 2027, month: 1, day: 1 }, -1)).toEqual({ year: 2026, month: 12, day: 31 });
  });

  it("handles a leap day", () => {
    expect(addIstDays({ year: 2028, month: 2, day: 28 }, 1)).toEqual({ year: 2028, month: 2, day: 29 });
    expect(addIstDays({ year: 2028, month: 2, day: 29 }, 1)).toEqual({ year: 2028, month: 3, day: 1 });
  });

  it("counts whole days between dates", () => {
    expect(istDaysBetween({ year: 2026, month: 8, day: 26 }, { year: 2026, month: 9, day: 2 })).toBe(7);
    expect(istDaysBetween({ year: 2026, month: 9, day: 2 }, { year: 2026, month: 8, day: 26 })).toBe(-7);
  });

  it("identifies Sundays", () => {
    expect(istWeekdayOf({ year: 2026, month: 8, day: 23 })).toBe(SUNDAY);
    expect(istWeekdayOf({ year: 2026, month: 8, day: 24 })).not.toBe(SUNDAY);
  });

  it("finds the preceding Wednesday four days before a Sunday", () => {
    const sunday = { year: 2026, month: 8, day: 30 };
    expect(istWeekdayOf(sunday)).toBe(SUNDAY);
    expect(istWeekdayOf(addIstDays(sunday, -4))).toBe(3);
  });

  it("zero-pads the date key", () => {
    expect(istDateKey({ year: 2026, month: 1, day: 5 })).toBe("2026-01-05");
  });

  it("puts a Postgres date column at UTC midnight, not at the IST instant", () => {
    expect(istDateAsUtcMidnight({ year: 2026, month: 8, day: 27 }).toISOString()).toBe("2026-08-27T00:00:00.000Z");
  });

  it("derives the IST calendar date of an instant", () => {
    expect(istDateOf(new Date("2026-08-26T19:00:00Z"))).toEqual({ year: 2026, month: 8, day: 27 });
  });
});

describe("display formatting", () => {
  it("formats in IST regardless of the process timezone", () => {
    const sixAmIst = new Date("2026-08-27T00:30:00Z");
    expect(formatIstTime(sixAmIst)).toMatch(/6:00/);
    expect(formatIstDate(sixAmIst)).toContain("27 Aug");
  });

  it("labels the late window's boundaries", () => {
    expect(formatIstTime(new Date("2026-08-27T02:00:00Z"))).toMatch(/7:30/);
    expect(formatIstTime(new Date("2026-08-27T03:30:00Z"))).toMatch(/9:00/);
  });
});
