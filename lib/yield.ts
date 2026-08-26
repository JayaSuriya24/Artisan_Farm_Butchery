/**
 * The yield chain (CLAUDE.md §3.2).
 *
 * Cut options carry a yield in basis points and compose multiplicatively:
 *   netG = chosenG x (style/10000) x (trim/10000) x (bone/10000)
 *
 * OQ-7 resolved: the chosen weight is the input to this chain and the weight billed,
 * for GROSS and NET alike. Only the label differs — "uncleaned" for poultry,
 * "dressed" for mutton. One formula, one code path.
 */

export const BPS_ONE = 10_000;

/** Guards against a silently absurd composition and against float drift piling up. */
const MAX_FACTORS = 6;

export function assertBps(bps: number, label = "yield"): number {
  if (!Number.isInteger(bps) || bps <= 0 || bps > BPS_ONE) {
    throw new Error(`${label} must be an integer in 1..${BPS_ONE} basis points, got ${bps}`);
  }
  return bps;
}

/**
 * Compose yields multiplicatively, rounding exactly once at the end.
 *
 * Rounding per-step would let a three-option selection drift by several grams, which
 * the customer can see on the readout. Composing in one expression keeps the error
 * below half a basis point.
 */
export function composeYieldBps(factors: readonly number[]): number {
  if (factors.length === 0) return BPS_ONE;
  if (factors.length > MAX_FACTORS) {
    throw new Error(`composeYieldBps: at most ${MAX_FACTORS} factors, got ${factors.length}`);
  }
  let product = 1;
  for (const factor of factors) {
    assertBps(factor, "cut option yield");
    product *= factor / BPS_ONE;
  }
  const composed = Math.round(product * BPS_ONE);
  // A composition of valid yields can round to 0 only if the inputs were absurd.
  return composed < 1 ? 1 : composed;
}

/** Grams the customer receives, given the grams they chose and paid for. */
export function netGrams(chosenG: number, composedBps: number): number {
  if (!Number.isInteger(chosenG) || chosenG <= 0) {
    throw new Error(`netGrams: chosenG must be a positive integer, got ${chosenG}`);
  }
  assertBps(composedBps, "composed yield");
  return Math.round((chosenG * composedBps) / BPS_ONE);
}

/**
 * Whether an actual dressed weight is inside the tolerance quoted at order time.
 * CLAUDE.md §3.2 sets that at ±5%; OQ-2 is open on whether an overage may be charged
 * or only refunded, so this reports the variance and does not decide the money.
 */
export const WEIGHT_TOLERANCE_BPS = 500;

export type WeightVariance = {
  deltaG: number;
  deltaBps: number;
  withinTolerance: boolean;
};

export function weightVariance(estimatedNetG: number, actualNetG: number): WeightVariance {
  if (estimatedNetG <= 0) throw new Error(`weightVariance: estimatedNetG must be positive`);
  const deltaG = actualNetG - estimatedNetG;
  const deltaBps = Math.round((deltaG * BPS_ONE) / estimatedNetG);
  return {
    deltaG,
    deltaBps,
    withinTolerance: Math.abs(deltaBps) <= WEIGHT_TOLERANCE_BPS,
  };
}
