import { describe, expect, it } from "vitest";
import { generateOrderNumber, isOrderNumber } from "../lib/order-number.js";

describe("order numbers", () => {
  it("matches the AFB-XXXX-NNNN shape", () => {
    for (let i = 0; i < 200; i += 1) {
      expect(isOrderNumber(generateOrderNumber())).toBe(true);
    }
  });

  it("omits characters that get misheard down a phone line", () => {
    const banned = /[ILOU01]/;
    for (let i = 0; i < 500; i += 1) {
      const block = generateOrderNumber().split("-")[1] ?? "";
      expect(block).not.toMatch(banned);
    }
  });

  it("is deterministic under an injected source of randomness", () => {
    const fixed = () => 0;
    expect(generateOrderNumber(fixed)).toBe("AFB-2222-0000");
  });

  it("does not look sequential across successive calls", () => {
    const numbers = Array.from({ length: 50 }, () => generateOrderNumber());
    expect(new Set(numbers).size).toBeGreaterThan(45);
  });

  it("rejects malformed numbers", () => {
    expect(isOrderNumber("AFB-7K3M-2291")).toBe(true);
    expect(isOrderNumber("afb-7k3m-2291")).toBe(true); // case-insensitive lookup
    expect(isOrderNumber("AFB-7K3M-229")).toBe(false);
    expect(isOrderNumber("XYZ-7K3M-2291")).toBe(false);
    expect(isOrderNumber("AFB-7K3I-2291")).toBe(false); // I is not in the alphabet
    expect(isOrderNumber("")).toBe(false);
  });
});
