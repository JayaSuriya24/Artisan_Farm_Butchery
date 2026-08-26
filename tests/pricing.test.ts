import { describe, expect, it } from "vitest";
import { formatGrams, formatPaise, formatPaiseSigned, formatTenthsC } from "../lib/money.js";
import {
  checkQuotedTotal,
  DELIVERY_FEE_PAISE,
  FREE_DELIVERY_THRESHOLD_PAISE,
  quoteCart,
  quoteLine,
  TAX_RATE_BPS,
  type QuotedLine,
} from "../lib/pricing.js";
import { CUT_OPTIONS } from "../prisma/seed/data/cut-options.js";

const cut = (code: string) => {
  const found = CUT_OPTIONS.find((c) => c.code === code);
  if (!found) throw new Error(`no cut option ${code}`);
  return { code: found.code, yieldFactorBps: found.yieldFactorBps, addOnPerKgPaise: found.addOnPerKgPaise };
};

const isInteger = (line: QuotedLine) => {
  expect(Number.isInteger(line.basePaise)).toBe(true);
  expect(Number.isInteger(line.addOnPaise)).toBe(true);
  expect(Number.isInteger(line.linePaise)).toBe(true);
  if (line.estimatedNetG !== null) expect(Number.isInteger(line.estimatedNetG)).toBe(true);
};

describe("weight lines", () => {
  it("bills the chosen weight at the per-kilo price", () => {
    // Salem Black curry share, ₹920/kg, 1 kg.
    const line = quoteLine({
      kind: "WEIGHT",
      pricePerKgPaise: 92_000,
      chosenG: 1000,
      cuts: [cut("KUZHAMBU"), cut("BALANCED"), cut("STANDARD")],
    });
    expect(line.basePaise).toBe(92_000);
    expect(line.addOnPaise).toBe(0);
    expect(line.linePaise).toBe(92_000);
    expect(line.composedYieldBps).toBe(8200);
    expect(line.estimatedNetG).toBe(820);
    isInteger(line);
  });

  it("prices a part-kilo weight proportionally", () => {
    const line = quoteLine({
      kind: "WEIGHT",
      pricePerKgPaise: 47_000,
      chosenG: 1500,
      cuts: [cut("BIRYANI"), cut("BALANCED"), cut("STANDARD")],
    });
    expect(line.basePaise).toBe(70_500);
    expect(line.estimatedNetG).toBe(1170);
  });

  it("rounds to whole paise rather than carrying a fraction", () => {
    // 1801 paise/kg x 5 g = 9.005 paise.
    const line = quoteLine({ kind: "WEIGHT", pricePerKgPaise: 1801, chosenG: 5, cuts: [] });
    expect(line.basePaise).toBe(9);
    isInteger(line);
  });

  it("rejects a non-positive or fractional weight", () => {
    expect(() => quoteLine({ kind: "WEIGHT", pricePerKgPaise: 92_000, chosenG: 0, cuts: [] })).toThrow();
    expect(() => quoteLine({ kind: "WEIGHT", pricePerKgPaise: 92_000, chosenG: 750.5, cuts: [] })).toThrow();
  });
});

describe("add-ons — OQ-8: charged on the chosen weight, not the delivered weight", () => {
  it("charges boneless on the full 750 g the customer selected", () => {
    // Salem Black leg, ₹1,040/kg, 750 g, chukka + lean + boneless.
    const line = quoteLine({
      kind: "WEIGHT",
      pricePerKgPaise: 104_000,
      chosenG: 750,
      cuts: [cut("CHUKKA"), cut("LEAN"), cut("BONELESS")],
    });

    expect(line.basePaise).toBe(78_000); // ₹780
    expect(line.addOnPaise).toBe(9_000); // ₹120/kg x 0.75 kg = ₹90
    expect(line.linePaise).toBe(87_000);
    expect(line.estimatedNetG).toBe(238);

    // The rejected reading would have charged on the 238 g delivered, about ₹28.56.
    const onDeliveredWeight = Math.round((12_000 * 238) / 1000);
    expect(line.addOnPaise).not.toBe(onDeliveredWeight);
    expect(line.addOnPaise).toBeGreaterThan(onDeliveredWeight);
  });

  it("charges extra marrow on the chosen weight too", () => {
    const line = quoteLine({
      kind: "WEIGHT",
      pricePerKgPaise: 88_000,
      chosenG: 1250,
      cuts: [cut("NENJU_ELUMBU"), cut("RICH"), cut("EXTRA_MARROW")],
    });
    expect(line.basePaise).toBe(110_000);
    expect(line.addOnPaise).toBe(5_000); // ₹40/kg x 1.25 kg
    expect(line.linePaise).toBe(115_000);
  });

  it("itemises each add-on so the cart can show them separately", () => {
    const line = quoteLine({
      kind: "WEIGHT",
      pricePerKgPaise: 92_000,
      chosenG: 1000,
      cuts: [cut("KUZHAMBU"), cut("BALANCED"), cut("BONELESS")],
    });
    expect(line.addOnBreakdown).toEqual([{ code: "BONELESS", paise: 12_000 }]);
  });

  it("lists nothing when no option carries a surcharge", () => {
    const line = quoteLine({
      kind: "WEIGHT",
      pricePerKgPaise: 92_000,
      chosenG: 1000,
      cuts: [cut("KUZHAMBU"), cut("LEAN"), cut("STANDARD")],
    });
    expect(line.addOnBreakdown).toEqual([]);
    expect(line.addOnPaise).toBe(0);
  });
});

describe("OQ-7 — one formula for GROSS and NET alike", () => {
  it("gives identical arithmetic for the same price, weight and cuts on either basis", () => {
    const cuts = [cut("KUZHAMBU"), cut("BALANCED"), cut("STANDARD")];
    const gross = quoteLine({ kind: "WEIGHT", pricePerKgPaise: 50_000, chosenG: 1000, cuts });
    const net = quoteLine({ kind: "WEIGHT", pricePerKgPaise: 50_000, chosenG: 1000, cuts });
    expect(net).toEqual(gross);
    // The chosen weight is billed; the yield reduces only what is delivered.
    expect(gross.basePaise).toBe(50_000);
    expect(gross.estimatedNetG).toBe(820);
  });
});

describe("count lines", () => {
  it("multiplies the unit price by the quantity", () => {
    const line = quoteLine({ kind: "COUNT", pricePerUnitPaise: 1_800, quantityUnits: 12 });
    expect(line.linePaise).toBe(21_600);
    expect(line.basePaise).toBe(21_600);
    expect(line.addOnPaise).toBe(0);
  });

  it("has no yield chain at all", () => {
    const line = quoteLine({ kind: "COUNT", pricePerUnitPaise: 900, quantityUnits: 30 });
    expect(line.composedYieldBps).toBeNull();
    expect(line.estimatedNetG).toBeNull();
  });

  it("rejects a non-positive or fractional quantity", () => {
    expect(() => quoteLine({ kind: "COUNT", pricePerUnitPaise: 900, quantityUnits: 0 })).toThrow();
    expect(() => quoteLine({ kind: "COUNT", pricePerUnitPaise: 900, quantityUnits: 2.5 })).toThrow();
  });
});

describe("cart totals", () => {
  const line = (paise: number): QuotedLine => ({
    basePaise: paise,
    addOnPaise: 0,
    linePaise: paise,
    composedYieldBps: null,
    estimatedNetG: null,
    addOnBreakdown: [],
  });

  it("charges no delivery on an empty cart", () => {
    expect(quoteCart([])).toEqual({ subtotalPaise: 0, deliveryFeePaise: 0, taxPaise: 0, totalPaise: 0 });
  });

  it("charges the flat fee below the threshold", () => {
    const totals = quoteCart([line(FREE_DELIVERY_THRESHOLD_PAISE - 1)]);
    expect(totals.deliveryFeePaise).toBe(DELIVERY_FEE_PAISE);
  });

  it("waives it exactly at the threshold", () => {
    expect(quoteCart([line(FREE_DELIVERY_THRESHOLD_PAISE)]).deliveryFeePaise).toBe(0);
  });

  it("waives it above the threshold", () => {
    expect(quoteCart([line(FREE_DELIVERY_THRESHOLD_PAISE + 1)]).deliveryFeePaise).toBe(0);
  });

  it("adds no tax, per OQ-6", () => {
    expect(TAX_RATE_BPS).toBe(0);
    expect(quoteCart([line(100_000)]).taxPaise).toBe(0);
  });

  it("holds the identity the database also enforces", () => {
    for (const subtotal of [0, 1, 4_999, 100_000, 149_999, 150_000, 500_000]) {
      const totals = quoteCart(subtotal === 0 ? [] : [line(subtotal)]);
      expect(totals.totalPaise).toBe(totals.subtotalPaise + totals.deliveryFeePaise + totals.taxPaise);
    }
  });

  it("sums several lines", () => {
    const totals = quoteCart([line(92_000), line(21_600)]);
    expect(totals.subtotalPaise).toBe(113_600);
    expect(totals.totalPaise).toBe(113_600 + DELIVERY_FEE_PAISE);
  });
});

describe("checkQuotedTotal — the client price is a display artifact", () => {
  const server = quoteCart([
    {
      basePaise: 92_000,
      addOnPaise: 0,
      linePaise: 92_000,
      composedYieldBps: 8200,
      estimatedNetG: 820,
      addOnBreakdown: [],
    },
  ]);

  it("accepts a matching total", () => {
    expect(checkQuotedTotal(server.totalPaise, server)).toEqual({ ok: true });
  });

  it("rejects a stale total and hands back the correct one", () => {
    const result = checkQuotedTotal(90_000, server);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.quotedPaise).toBe(90_000);
      expect(result.correctPaise).toBe(server.totalPaise);
    }
  });

  it("rejects a total that is too high as firmly as one that is too low", () => {
    expect(checkQuotedTotal(server.totalPaise + 1, server).ok).toBe(false);
  });
});

describe("formatting, at the display edge only", () => {
  it("renders whole rupees without decimals", () => {
    expect(formatPaise(124_000)).toBe("₹1,240");
  });

  it("renders paise when there are any", () => {
    expect(formatPaise(124_050)).toBe("₹1,240.50");
  });

  it("groups in the Indian style above a lakh", () => {
    expect(formatPaise(12_400_000)).toBe("₹1,24,000");
  });

  it("refuses a fractional paise value rather than rounding it silently", () => {
    expect(() => formatPaise(1240.5)).toThrow();
  });

  it("signs a weight adjustment in both directions", () => {
    expect(formatPaiseSigned(0)).toBe("₹0");
    expect(formatPaiseSigned(4_500)).toBe("+₹45");
    expect(formatPaiseSigned(-4_500)).toBe("−₹45");
  });

  it("switches from grams to kilograms at a kilo", () => {
    expect(formatGrams(999)).toBe("999 g");
    expect(formatGrams(1000)).toBe("1 kg");
    expect(formatGrams(1170)).toBe("1.17 kg");
  });

  it("renders tenths of a degree", () => {
    expect(formatTenthsC(31)).toBe("3.1 °C");
    expect(formatTenthsC(150)).toBe("15.0 °C");
  });
});
