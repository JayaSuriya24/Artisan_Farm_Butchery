/**
 * Slot generation (CLAUDE.md §3.4).
 *
 * OQ-11 is still open and this file encodes my stated assumption: a Sunday carries
 * ONLY the Sunday Morning Feast, not the Feast plus the two standard windows. Two
 * different cutoffs (20:00 Saturday and 21:00 Saturday) for the same Sunday morning
 * would be a support burden, and the Feast reads like a distinct occasion. Flip
 * SUNDAY_REPLACES_STANDARD to false if the answer is the other way.
 */
import {
  addIstDays,
  istDateAsUtcMidnight,
  istDateKey,
  istWeekdayOf,
  SUNDAY,
  utcFromIst,
  type IstDate,
} from "../../lib/time.js";

export const SUNDAY_REPLACES_STANDARD = true;

type SlotKindCode = "STANDARD_EARLY" | "STANDARD_LATE" | "SUNDAY_FEAST";

export type SlotPlan = {
  hubCode: string;
  kind: SlotKindCode;
  serviceDate: Date;
  serviceDateKey: string;
  startsAt: Date;
  endsAt: Date;
  cutoffAt: Date;
  opensAt: Date;
  capacity: number;
  reservedCount: number;
};

type HubCapacity = { code: string; standardCapacity: number; sundayCapacity: number };

/**
 * Deterministic pseudo-random occupancy, so re-running the seed does not reshuffle
 * which slots look busy. Not security-relevant; it just has to be stable.
 */
function stableHash(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return Math.abs(hash);
}

function plannedOccupancy(key: string, capacity: number, isPast: boolean): number {
  const raw = stableHash(key) % 100;
  // One slot in twenty seeds full, so the picker has a real FULL state to render
  // rather than one that only appears under load.
  if (raw >= 95) return capacity;
  const fill = isPast ? 0.55 + (raw % 40) / 100 : (raw % 70) / 100;
  return Math.min(capacity, Math.round(capacity * fill));
}

export function buildSlotPlans(
  hubs: readonly HubCapacity[],
  today: IstDate,
  options: { daysBack: number; daysForward: number },
): SlotPlan[] {
  const plans: SlotPlan[] = [];

  for (let offset = -options.daysBack; offset <= options.daysForward; offset += 1) {
    const date = addIstDays(today, offset);
    const dateKey = istDateKey(date);
    const serviceDate = istDateAsUtcMidnight(date);
    const isSunday = istWeekdayOf(date) === SUNDAY;
    const isPast = offset < 0;

    for (const hub of hubs) {
      if (isSunday && SUNDAY_REPLACES_STANDARD) {
        // Sunday Morning Feast: 06:00-08:30 IST, cutoff 20:00 IST Saturday, booking
        // opens the preceding Wednesday.
        const previousDay = addIstDays(date, -1);
        const precedingWednesday = addIstDays(date, -4);
        plans.push({
          hubCode: hub.code,
          kind: "SUNDAY_FEAST",
          serviceDate,
          serviceDateKey: dateKey,
          startsAt: utcFromIst(date, 6, 0),
          endsAt: utcFromIst(date, 8, 30),
          cutoffAt: utcFromIst(previousDay, 20, 0),
          opensAt: utcFromIst(precedingWednesday, 0, 0),
          capacity: hub.sundayCapacity,
          reservedCount: plannedOccupancy(`${hub.code}:${dateKey}:FEAST`, hub.sundayCapacity, isPast),
        });
        continue;
      }

      // Standard windows: 06:00-07:30 and 07:30-09:00 IST, cutoff 21:00 IST the
      // previous evening.
      const previousDay = addIstDays(date, -1);
      const openDay = addIstDays(date, -7);
      const cutoffAt = utcFromIst(previousDay, 21, 0);
      const opensAt = utcFromIst(openDay, 0, 0);

      plans.push({
        hubCode: hub.code,
        kind: "STANDARD_EARLY",
        serviceDate,
        serviceDateKey: dateKey,
        startsAt: utcFromIst(date, 6, 0),
        endsAt: utcFromIst(date, 7, 30),
        cutoffAt,
        opensAt,
        capacity: hub.standardCapacity,
        reservedCount: plannedOccupancy(`${hub.code}:${dateKey}:EARLY`, hub.standardCapacity, isPast),
      });

      plans.push({
        hubCode: hub.code,
        kind: "STANDARD_LATE",
        serviceDate,
        serviceDateKey: dateKey,
        startsAt: utcFromIst(date, 7, 30),
        endsAt: utcFromIst(date, 9, 0),
        cutoffAt,
        opensAt,
        capacity: hub.standardCapacity,
        reservedCount: plannedOccupancy(`${hub.code}:${dateKey}:LATE`, hub.standardCapacity, isPast),
      });
    }
  }

  return plans;
}
