/**
 * Slot generation for the seed.
 *
 * The window, cutoff and opening rules are NOT restated here — they come from
 * lib/slots.ts, which the runtime engine also uses. A seeded slot and a slot the
 * Server Action evaluates therefore cannot disagree about when a cutoff is.
 */
import {
  cutoffFor,
  opensAtFor,
  slotKindsForDate,
  SUNDAY_REPLACES_STANDARD,
  windowFor,
  type SlotKind,
} from "../../lib/slots.js";
import { addIstDays, istDateAsUtcMidnight, istDateKey, type IstDate } from "../../lib/time.js";

export { SUNDAY_REPLACES_STANDARD };

export type SlotPlan = {
  hubCode: string;
  kind: SlotKind;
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
 * which slots look busy. Not security-relevant; it only has to be stable.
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
  // rather than one that only ever appears under load.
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
    const isPast = offset < 0;

    for (const hub of hubs) {
      for (const kind of slotKindsForDate(date)) {
        const { startsAt, endsAt } = windowFor(kind, date);
        const capacity = kind === "SUNDAY_FEAST" ? hub.sundayCapacity : hub.standardCapacity;
        plans.push({
          hubCode: hub.code,
          kind,
          serviceDate,
          serviceDateKey: dateKey,
          startsAt,
          endsAt,
          cutoffAt: cutoffFor(kind, date),
          opensAt: opensAtFor(kind, date),
          capacity,
          reservedCount: plannedOccupancy(`${hub.code}:${dateKey}:${kind}`, capacity, isPast),
        });
      }
    }
  }

  return plans;
}
