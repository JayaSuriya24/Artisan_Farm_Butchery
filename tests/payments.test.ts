import { describe, expect, it } from "vitest";
import { fixedClock } from "../lib/clock";
import { MockPaymentProvider, paymentProvider } from "../lib/payments/provider";

const AT = "2026-08-26T09:00:00.000Z";
const provider = new MockPaymentProvider(fixedClock(AT));

const base = { orderNumber: "AFB-7K3M-2291", amountPaise: 113_500, customerPhone: "+919000001142" } as const;

describe("authorize", () => {
  it("settles a prepaid method now and stamps the capture time from the injected clock", async () => {
    const result = await provider.authorize({ ...base, method: "UPI" });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.reference).toBe("MOCK-UPI-7K3M-2291");
      expect(result.capturedAt?.toISOString()).toBe(AT);
    }
  });

  it("issues a distinct reference per method", async () => {
    const refs = await Promise.all(
      (["UPI", "CARD", "NETBANKING"] as const).map(async (method) => {
        const r = await provider.authorize({ ...base, method });
        return r.ok ? r.reference : "";
      }),
    );
    expect(new Set(refs).size).toBe(3);
  });

  it("captures nothing for cash, because cash settles at the door", async () => {
    const result = await provider.authorize({ ...base, method: "COD" });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.reference).toBe("COD-7K3M-2291");
      expect(result.capturedAt).toBeNull();
    }
  });

  it("is deterministic — a replayed request yields the same reference, not a second payment", async () => {
    const a = await provider.authorize({ ...base, method: "CARD" });
    const b = await provider.authorize({ ...base, method: "CARD" });
    expect(a.ok && b.ok && a.reference === b.reference).toBe(true);
  });

  it("declines a zero or negative amount", async () => {
    for (const amountPaise of [0, -1, -113_500]) {
      const result = await provider.authorize({ ...base, amountPaise, method: "UPI" });
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.code).toBe("DECLINED");
    }
  });

  it("knows which methods are deferred", () => {
    expect(provider.isDeferred("COD")).toBe(true);
    for (const method of ["UPI", "CARD", "NETBANKING"] as const) {
      expect(provider.isDeferred(method)).toBe(false);
    }
  });
});

describe("reauthorize — the OQ-2 overage path", () => {
  it("raises a card authorisation to the new total", async () => {
    const result = await provider.reauthorize({
      reference: "MOCK-CARD-7K3M-2291",
      amountPaise: 121_000,
      reason: "WEIGHT_ADJUSTMENT",
    });
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.capturedAt?.toISOString()).toBe(AT);
  });

  it("refuses to re-authorise cash, because a rider cannot renegotiate at the door", async () => {
    const result = await provider.reauthorize({
      reference: "COD-7K3M-2291",
      amountPaise: 121_000,
      reason: "WEIGHT_ADJUSTMENT",
    });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.code).toBe("UNSUPPORTED");
      expect(result.message).toMatch(/cash/i);
    }
  });
});

describe("refund", () => {
  it("refunds against a reference for either reason", async () => {
    for (const reason of ["WEIGHT_ADJUSTMENT", "CANCELLED"] as const) {
      const result = await provider.refund({ reference: "MOCK-UPI-7K3M-2291", amountPaise: 6_400, reason });
      expect(result.ok).toBe(true);
    }
  });

  it("refunds a cash order — the direction that COD can support", async () => {
    const result = await provider.refund({ reference: "COD-7K3M-2291", amountPaise: 6_400, reason: "WEIGHT_ADJUSTMENT" });
    expect(result.ok).toBe(true);
  });
});

describe("the exported singleton", () => {
  it("is the mock, and says so", () => {
    expect(paymentProvider.name).toBe("mock");
  });

  it("exposes the full interface a real gateway will need", () => {
    for (const method of ["authorize", "reauthorize", "refund", "isDeferred"] as const) {
      expect(typeof paymentProvider[method]).toBe("function");
    }
  });
});
