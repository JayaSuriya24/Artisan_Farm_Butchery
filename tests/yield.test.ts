import { describe, expect, it } from "vitest";
import {
  assertBps,
  BPS_ONE,
  composeYieldBps,
  netGrams,
  weightVariance,
  WEIGHT_TOLERANCE_BPS,
} from "../lib/yield.js";
import { CUT_OPTIONS } from "../prisma/seed/data/cut-options.js";

const byCode = (code: string) => {
  const found = CUT_OPTIONS.find((c) => c.code === code);
  if (!found) throw new Error(`no cut option ${code}`);
  return found.yieldFactorBps;
};

describe("composeYieldBps", () => {
  it("returns unity for no factors", () => {
    expect(composeYieldBps([])).toBe(BPS_ONE);
  });

  it("passes a single factor through", () => {
    expect(composeYieldBps([8200])).toBe(8200);
  });

  it("leaves a kuzhambu selection at the style yield, since trim and bone are neutral", () => {
    expect(composeYieldBps([byCode("KUZHAMBU"), byCode("BALANCED"), byCode("STANDARD")])).toBe(8200);
  });

  it("compounds a boneless lean chukka down to 31.77%", () => {
    // 0.52 x 0.94 x 0.65 = 0.31772
    expect(composeYieldBps([byCode("CHUKKA"), byCode("LEAN"), byCode("BONELESS")])).toBe(3177);
  });

  it("matches a single rounding for every one of the 45 real selections", () => {
    const styles = CUT_OPTIONS.filter((c) => c.group === "CULINARY_STYLE");
    const trims = CUT_OPTIONS.filter((c) => c.group === "FAT_TRIM");
    const bones = CUT_OPTIONS.filter((c) => c.group === "BONE_RATIO");
    // Five culinary styles since OQ-9 moved offal out of the cut builder.
    expect(styles.length).toBe(5);
    expect(styles.length * trims.length * bones.length).toBe(45);

    for (const style of styles) {
      for (const trim of trims) {
        for (const bone of bones) {
          const expected = Math.round(
            (style.yieldFactorBps * trim.yieldFactorBps * bone.yieldFactorBps) / (BPS_ONE * BPS_ONE),
          );
          expect(composeYieldBps([style.yieldFactorBps, trim.yieldFactorBps, bone.yieldFactorBps])).toBe(expected);
        }
      }
    }
  });

  it("rejects a yield outside 1..10000", () => {
    expect(() => composeYieldBps([0])).toThrow();
    expect(() => composeYieldBps([10001])).toThrow();
    expect(() => composeYieldBps([-100])).toThrow();
    expect(() => composeYieldBps([82.5])).toThrow();
  });

  it("refuses an absurd number of factors", () => {
    expect(() => composeYieldBps(new Array(7).fill(10000))).toThrow(/at most 6/);
  });

  it("never composes to zero", () => {
    expect(composeYieldBps([1, 1, 1])).toBeGreaterThanOrEqual(1);
  });
});

describe("rounding once, at the end", () => {
  it("differs from rounding at each step on a real order, by a gram the customer can see", () => {
    // 500 g, biryani + lean + boneless.
    const factors = [byCode("BIRYANI"), byCode("LEAN"), byCode("BONELESS")];
    const chosenG = 500;

    const composed = netGrams(chosenG, composeYieldBps(factors));

    let sequential = chosenG;
    for (const factor of factors) sequential = Math.round((sequential * factor) / BPS_ONE);

    expect(composed).toBe(238);
    expect(sequential).toBe(239);
    expect(composed).not.toBe(sequential);
  });
});

describe("netGrams", () => {
  it("returns whole grams", () => {
    expect(netGrams(1000, 8200)).toBe(820);
    expect(netGrams(1500, 7800)).toBe(1170);
    expect(netGrams(1250, 6800)).toBe(850);
  });

  it("returns the input at a full yield", () => {
    expect(netGrams(1000, BPS_ONE)).toBe(1000);
  });

  it("rejects a non-positive or fractional weight", () => {
    expect(() => netGrams(0, 8200)).toThrow();
    expect(() => netGrams(-500, 8200)).toThrow();
    expect(() => netGrams(500.5, 8200)).toThrow();
  });
});

describe("weightVariance", () => {
  it("sets the tolerance at plus or minus five per cent", () => {
    expect(WEIGHT_TOLERANCE_BPS).toBe(500);
  });

  it("accepts a shortfall inside tolerance", () => {
    expect(weightVariance(1000, 960)).toMatchObject({ deltaG: -40, deltaBps: -400, withinTolerance: true });
  });

  it("accepts an overage inside tolerance", () => {
    expect(weightVariance(1000, 1040)).toMatchObject({ deltaG: 40, deltaBps: 400, withinTolerance: true });
  });

  it("treats exactly five per cent as inside tolerance", () => {
    expect(weightVariance(1000, 1050).withinTolerance).toBe(true);
    expect(weightVariance(1000, 950).withinTolerance).toBe(true);
  });

  it("flags anything beyond it, in either direction", () => {
    expect(weightVariance(1000, 1051).withinTolerance).toBe(false);
    expect(weightVariance(1000, 949).withinTolerance).toBe(false);
  });

  it("reports an exact match as zero variance", () => {
    expect(weightVariance(820, 820)).toMatchObject({ deltaG: 0, deltaBps: 0, withinTolerance: true });
  });
});

describe("assertBps", () => {
  it("returns the value when valid", () => {
    expect(assertBps(7800)).toBe(7800);
  });

  it("names the field it rejected", () => {
    expect(() => assertBps(0, "composed yield")).toThrow(/composed yield/);
  });
});
