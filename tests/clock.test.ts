import { describe, expect, it } from "vitest";
import { fixedClock, systemClock } from "../lib/clock";

describe("systemClock", () => {
  it("returns a Date", () => {
    expect(systemClock.now()).toBeInstanceOf(Date);
  });

  it("advances", async () => {
    const first = systemClock.now().getTime();
    await new Promise((resolve) => setTimeout(resolve, 12));
    expect(systemClock.now().getTime()).toBeGreaterThan(first);
  });
});

describe("fixedClock", () => {
  it("does not move", () => {
    const clock = fixedClock("2026-08-26T09:00:00.000Z");
    expect(clock.now().toISOString()).toBe("2026-08-26T09:00:00.000Z");
    expect(clock.now().getTime()).toBe(clock.now().getTime());
  });

  it("accepts a Date as well as a string", () => {
    const instant = new Date("2026-01-01T00:00:00.000Z");
    expect(fixedClock(instant).now().toISOString()).toBe(instant.toISOString());
  });

  it("hands out a copy, so a caller mutating the result cannot move the clock", () => {
    const clock = fixedClock("2026-08-26T09:00:00.000Z");
    const first = clock.now();
    first.setFullYear(1999);
    expect(clock.now().toISOString()).toBe("2026-08-26T09:00:00.000Z");
  });

  it("rejects an unparseable instant loudly rather than freezing at Invalid Date", () => {
    expect(() => fixedClock("not a date")).toThrow(/invalid instant/i);
    expect(() => fixedClock(new Date("nonsense"))).toThrow(/invalid instant/i);
  });
});
