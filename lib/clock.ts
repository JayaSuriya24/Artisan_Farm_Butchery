/**
 * CLAUDE.md §3.4: `new Date()` must not appear in a component or a Server Action.
 * Everything that needs the current instant takes one of these, so tests can freeze
 * time instead of racing it. The ESLint config enforces the ban; this is the escape.
 */
export type Clock = { now: () => Date };

export const systemClock: Clock = { now: () => new Date() };

/** A clock frozen at a fixed instant. */
export const fixedClock = (instant: Date | string): Clock => {
  const at = typeof instant === "string" ? new Date(instant) : instant;
  if (Number.isNaN(at.getTime())) throw new Error(`fixedClock: invalid instant ${String(instant)}`);
  return { now: () => new Date(at.getTime()) };
};
