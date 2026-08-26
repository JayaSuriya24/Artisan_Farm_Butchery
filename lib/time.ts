/**
 * IST, and nothing but IST.
 *
 * India has never observed daylight saving time and IST has been a fixed UTC+05:30
 * since 1945. That single fact is why this module hardcodes an offset instead of
 * pulling in a tz database: the one place in this codebase where a time bug is
 * expensive is also the one place where the rule never changes. The assumption is
 * asserted by a test rather than left implicit.
 *
 * Every instant stored anywhere is UTC. IST exists only here and at the display edge.
 */

export const IST_OFFSET_MINUTES = 330;
const MS_PER_MINUTE = 60_000;
const MS_PER_DAY = 86_400_000;

/** Calendar date and wall-clock time as read on a clock in Chennai. */
export type IstParts = {
  year: number;
  month: number; // 1-12
  day: number; // 1-31
  hour: number; // 0-23
  minute: number;
  weekday: number; // 0 = Sunday
};

/** A calendar date in IST, with no time component. */
export type IstDate = { year: number; month: number; day: number };

export const SUNDAY = 0;
export const WEDNESDAY = 3;
export const SATURDAY = 6;

/** What a clock in Chennai reads at this UTC instant. */
export function istPartsOf(utc: Date): IstParts {
  const shifted = new Date(utc.getTime() + IST_OFFSET_MINUTES * MS_PER_MINUTE);
  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth() + 1,
    day: shifted.getUTCDate(),
    hour: shifted.getUTCHours(),
    minute: shifted.getUTCMinutes(),
    weekday: shifted.getUTCDay(),
  };
}

/** The UTC instant at which a Chennai clock reads this wall-clock time. */
export function utcFromIst(date: IstDate, hour: number, minute: number): Date {
  const asIfUtc = Date.UTC(date.year, date.month - 1, date.day, hour, minute, 0, 0);
  return new Date(asIfUtc - IST_OFFSET_MINUTES * MS_PER_MINUTE);
}

/** The IST calendar date containing this instant. */
export function istDateOf(utc: Date): IstDate {
  const { year, month, day } = istPartsOf(utc);
  return { year, month, day };
}

/**
 * Midnight UTC on an IST calendar date, for Postgres `date` columns, which store a
 * calendar date with no zone. Never use this as an instant.
 */
export function istDateAsUtcMidnight(date: IstDate): Date {
  return new Date(Date.UTC(date.year, date.month - 1, date.day));
}

export function addIstDays(date: IstDate, days: number): IstDate {
  const shifted = new Date(Date.UTC(date.year, date.month - 1, date.day) + days * MS_PER_DAY);
  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth() + 1,
    day: shifted.getUTCDate(),
  };
}

export function istWeekdayOf(date: IstDate): number {
  return new Date(Date.UTC(date.year, date.month - 1, date.day)).getUTCDay();
}

/** Difference in whole IST calendar days, b - a. */
export function istDaysBetween(a: IstDate, b: IstDate): number {
  const from = Date.UTC(a.year, a.month - 1, a.day);
  const to = Date.UTC(b.year, b.month - 1, b.day);
  return Math.round((to - from) / MS_PER_DAY);
}

export function istDateKey(date: IstDate): string {
  const mm = String(date.month).padStart(2, "0");
  const dd = String(date.day).padStart(2, "0");
  return `${date.year}-${mm}-${dd}`;
}

const IST_DISPLAY_TZ = "Asia/Kolkata";

/** "Thu, 27 Aug" — for slot labels. Formatting only; never feed this back into logic. */
export function formatIstDate(utc: Date): string {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: IST_DISPLAY_TZ,
    weekday: "short",
    day: "numeric",
    month: "short",
  }).format(utc);
}

/** "6:00 am" — for slot windows. */
export function formatIstTime(utc: Date): string {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: IST_DISPLAY_TZ,
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  })
    .format(utc)
    .replace(/\s/g, " ");
}
