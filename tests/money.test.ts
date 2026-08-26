import { describe, expect, it } from "vitest";
import { formatBps, formatGrams, formatPaise, formatPaisePerKg, formatPaiseSigned, formatTenthsC } from "../lib/money";

describe("formatPaise", () => {
  it("drops the decimals on whole rupees", () => {
    expect(formatPaise(0)).toBe("₹0");
    expect(formatPaise(100)).toBe("₹1");
    expect(formatPaise(92_000)).toBe("₹920");
    expect(formatPaise(124_000)).toBe("₹1,240");
  });

  it("keeps them when there are paise", () => {
    expect(formatPaise(1)).toBe("₹0.01");
    expect(formatPaise(99)).toBe("₹0.99");
    expect(formatPaise(124_050)).toBe("₹1,240.50");
  });

  it("groups in lakhs and crores, not thousands", () => {
    expect(formatPaise(12_400_000)).toBe("₹1,24,000");
    expect(formatPaise(1_000_000_000)).toBe("₹1,00,00,000");
  });

  it("formats a negative amount", () => {
    expect(formatPaise(-6_400)).toBe("-₹64");
  });

  it("refuses a fractional paise value rather than rounding it out of sight", () => {
    expect(() => formatPaise(1240.5)).toThrow(/integer paise/);
    expect(() => formatPaise(Number.NaN)).toThrow(/integer paise/);
    expect(() => formatPaise(Number.POSITIVE_INFINITY)).toThrow(/integer paise/);
  });
});

describe("formatPaisePerKg", () => {
  it("appends the unit", () => {
    expect(formatPaisePerKg(92_000)).toBe("₹920/kg");
    expect(formatPaisePerKg(104_050)).toBe("₹1,040.50/kg");
  });
});

describe("formatPaiseSigned — the weight adjustment line", () => {
  it("shows zero unsigned", () => {
    expect(formatPaiseSigned(0)).toBe("₹0");
  });

  it("signs a charge and a refund distinctly, with a real minus sign", () => {
    expect(formatPaiseSigned(7_400)).toBe("+₹74");
    expect(formatPaiseSigned(-6_400)).toBe("−₹64");
    // U+2212, not a hyphen — it lines up with the digits in a tabular column.
    expect(formatPaiseSigned(-6_400).charCodeAt(0)).toBe(0x2212);
  });
});

describe("formatGrams", () => {
  it("stays in grams below a kilo", () => {
    expect(formatGrams(1)).toBe("1 g");
    expect(formatGrams(238)).toBe("238 g");
    expect(formatGrams(999)).toBe("999 g");
  });

  it("switches at exactly one kilo and drops a trailing .00", () => {
    expect(formatGrams(1000)).toBe("1 kg");
    expect(formatGrams(2000)).toBe("2 kg");
  });

  it("shows two decimals for a part kilo that divides evenly", () => {
    expect(formatGrams(1170)).toBe("1.17 kg");
    expect(formatGrams(1250)).toBe("1.25 kg");
    expect(formatGrams(1010)).toBe("1.01 kg");
  });

  it("stays in grams rather than rounding a gram out of sight", () => {
    // 1005 g rendered as "1.00 kg" would read as a flat kilo and lose five grams.
    expect(formatGrams(1005)).toBe("1,005 g");
    expect(formatGrams(1234)).toBe("1,234 g");
    expect(formatGrams(2003)).toBe("2,003 g");
  });

  it("never renders a kilogram figure that has been rounded", () => {
    for (let g = 1000; g <= 3000; g += 1) {
      const out = formatGrams(g);
      if (out.endsWith(" kg")) {
        const kg = Number.parseFloat(out.replace(" kg", ""));
        expect(Math.round(kg * 1000), `${g} g rendered as ${out}`).toBe(g);
      }
    }
  });

  it("refuses fractional grams", () => {
    expect(() => formatGrams(750.5)).toThrow(/integer grams/);
  });
});

describe("formatBps", () => {
  it("renders basis points as a whole percentage", () => {
    expect(formatBps(10_000)).toBe("100%");
    expect(formatBps(8200)).toBe("82%");
    expect(formatBps(3177)).toBe("32%");
    expect(formatBps(0)).toBe("0%");
  });
});

describe("formatTenthsC", () => {
  it("always shows one decimal, so 4 °C and 4.0 °C do not look like different precisions", () => {
    expect(formatTenthsC(31)).toBe("3.1 °C");
    expect(formatTenthsC(40)).toBe("4.0 °C");
    expect(formatTenthsC(150)).toBe("15.0 °C");
    expect(formatTenthsC(0)).toBe("0.0 °C");
  });

  it("handles a sub-zero reading", () => {
    expect(formatTenthsC(-18)).toBe("-1.8 °C");
  });
});
