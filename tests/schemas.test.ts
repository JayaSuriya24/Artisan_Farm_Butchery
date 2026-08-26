import { describe, expect, it } from "vitest";
import { cartLineSchema, cartSchema } from "../lib/schemas/cart";
import { contactSchema, orderLookupSchema, placeOrderSchema } from "../lib/schemas/checkout";
import { isWeightOnStep, selectionSchema } from "../lib/schemas/cut-selection";
import { phoneSchema, pincodeSchema, waitlistSchema } from "../lib/schemas/pincode";

describe("pincodeSchema", () => {
  it("accepts a six-digit Indian pincode", () => {
    for (const value of ["600020", "600100", "603103", "110001"]) {
      expect(pincodeSchema.safeParse(value).success).toBe(true);
    }
  });

  it("trims surrounding whitespace", () => {
    expect(pincodeSchema.parse("  600020  ")).toBe("600020");
  });

  it("rejects anything that is not six digits starting 1-9", () => {
    const bad = ["", "6000", "6000201", "060002", "abcdef", "6000a0", "600 020", "-600020", "600020.0"];
    for (const value of bad) {
      expect(pincodeSchema.safeParse(value).success, `expected ${JSON.stringify(value)} to be rejected`).toBe(false);
    }
  });
});

describe("phoneSchema", () => {
  it("canonicalises to +91 and ten digits", () => {
    expect(phoneSchema.parse("9000001142")).toBe("+919000001142");
    expect(phoneSchema.parse("+919000001142")).toBe("+919000001142");
  });

  it("strips the spaces and dashes people actually type", () => {
    expect(phoneSchema.parse("90000 01142")).toBe("+919000001142");
    expect(phoneSchema.parse("90000-01142")).toBe("+919000001142");
    expect(phoneSchema.parse("+91 90000 01142")).toBe("+919000001142");
  });

  it("rejects numbers that are not Indian mobiles", () => {
    const bad = ["", "900000114", "90000011421", "5000001142", "0000001142", "+1 415 555 0100", "abcdefghij"];
    for (const value of bad) {
      expect(phoneSchema.safeParse(value).success, `expected ${JSON.stringify(value)} to be rejected`).toBe(false);
    }
  });

  it("accepts every valid Indian mobile prefix", () => {
    for (const first of ["6", "7", "8", "9"]) {
      expect(phoneSchema.safeParse(`${first}000001142`).success).toBe(true);
    }
  });
});

describe("waitlistSchema", () => {
  it("requires both a pincode and a phone", () => {
    expect(waitlistSchema.safeParse({ pincode: "641001", phone: "9000001142" }).success).toBe(true);
    expect(waitlistSchema.safeParse({ pincode: "641001" }).success).toBe(false);
    expect(waitlistSchema.safeParse({ phone: "9000001142" }).success).toBe(false);
  });
});

describe("selectionSchema", () => {
  const weight = {
    kind: "WEIGHT",
    productSlug: "salem-black-mutton-leg",
    chosenG: 750,
    cutCodes: { CULINARY_STYLE: "CHUKKA", FAT_TRIM: "LEAN", BONE_RATIO: "BONELESS" },
  };

  it("accepts a complete weight selection", () => {
    expect(selectionSchema.safeParse(weight).success).toBe(true);
  });

  it("requires all three cut groups — a partial selection is not a selection", () => {
    for (const missing of ["CULINARY_STYLE", "FAT_TRIM", "BONE_RATIO"]) {
      const cutCodes = { ...weight.cutCodes } as Record<string, string>;
      delete cutCodes[missing];
      expect(selectionSchema.safeParse({ ...weight, cutCodes }).success, `missing ${missing}`).toBe(false);
    }
  });

  it("rejects a fractional, zero or negative weight", () => {
    for (const chosenG of [0, -750, 750.5]) {
      expect(selectionSchema.safeParse({ ...weight, chosenG }).success).toBe(false);
    }
  });

  it("accepts a count selection and rejects a fractional quantity", () => {
    expect(selectionSchema.safeParse({ kind: "COUNT", productSlug: "kaadai-mutta", quantityUnits: 12 }).success).toBe(true);
    expect(selectionSchema.safeParse({ kind: "COUNT", productSlug: "kaadai-mutta", quantityUnits: 1.5 }).success).toBe(false);
    expect(selectionSchema.safeParse({ kind: "COUNT", productSlug: "kaadai-mutta", quantityUnits: 0 }).success).toBe(false);
  });

  it("rejects a count selection carrying cut codes, and a weight selection carrying a quantity", () => {
    // The discriminant decides the shape; a hybrid is not a thing the cart can hold.
    expect(selectionSchema.safeParse({ kind: "COUNT", productSlug: "kaadai-mutta", chosenG: 500 }).success).toBe(false);
    expect(selectionSchema.safeParse({ kind: "WEIGHT", productSlug: "x", quantityUnits: 12 }).success).toBe(false);
  });

  it("rejects an unknown kind", () => {
    expect(selectionSchema.safeParse({ kind: "VOLUME", productSlug: "x" }).success).toBe(false);
  });
});

describe("isWeightOnStep", () => {
  it("accepts the boundaries and every valid step between them", () => {
    expect(isWeightOnStep(500, 500, 3000, 250)).toBe(true);
    expect(isWeightOnStep(3000, 500, 3000, 250)).toBe(true);
    expect(isWeightOnStep(1750, 500, 3000, 250)).toBe(true);
  });

  it("rejects a weight between steps", () => {
    expect(isWeightOnStep(733, 500, 3000, 250)).toBe(false);
    expect(isWeightOnStep(1751, 500, 3000, 250)).toBe(false);
  });

  it("rejects a weight outside the range", () => {
    expect(isWeightOnStep(250, 500, 3000, 250)).toBe(false);
    expect(isWeightOnStep(3250, 500, 3000, 250)).toBe(false);
  });
});

describe("cart schemas", () => {
  const line = {
    lineId: "line-1",
    selection: { kind: "COUNT", productSlug: "kaadai-mutta", quantityUnits: 12 },
  };

  it("accepts a well-formed line", () => {
    expect(cartLineSchema.safeParse(line).success).toBe(true);
  });

  it("requires a line id, so two identical products stay distinguishable", () => {
    expect(cartLineSchema.safeParse({ selection: line.selection }).success).toBe(false);
    expect(cartLineSchema.safeParse({ ...line, lineId: "" }).success).toBe(false);
  });

  it("caps the cart at thirty lines", () => {
    const many = (n: number) => ({ lines: Array.from({ length: n }, (_, i) => ({ ...line, lineId: `line-${i}` })) });
    expect(cartSchema.safeParse(many(30)).success).toBe(true);
    expect(cartSchema.safeParse(many(31)).success).toBe(false);
  });
});

describe("contactSchema", () => {
  const valid = {
    customerName: "Meenakshi Sundaram",
    phone: "9000001142",
    addressLine1: "12, Kasturba Nagar 3rd Cross Street",
    addressLine2: "",
    landmark: "",
    pincode: "600020",
    notes: "",
  };

  it("accepts a complete contact and canonicalises the phone", () => {
    const parsed = contactSchema.parse(valid);
    expect(parsed.phone).toBe("+919000001142");
  });

  it("treats the optional fields as genuinely optional", () => {
    const { addressLine2: _a, landmark: _l, notes: _n, ...minimal } = valid;
    expect(contactSchema.safeParse(minimal).success).toBe(true);
  });

  it("rejects a one-character name and a stub address", () => {
    expect(contactSchema.safeParse({ ...valid, customerName: "M" }).success).toBe(false);
    expect(contactSchema.safeParse({ ...valid, addressLine1: "12" }).success).toBe(false);
  });

  it("caps the free-text fields rather than accepting an essay", () => {
    expect(contactSchema.safeParse({ ...valid, customerName: "x".repeat(81) }).success).toBe(false);
    expect(contactSchema.safeParse({ ...valid, addressLine1: "x".repeat(161) }).success).toBe(false);
    expect(contactSchema.safeParse({ ...valid, notes: "x".repeat(301) }).success).toBe(false);
  });

  it("trims, so a trailing space does not become part of an address", () => {
    expect(contactSchema.parse({ ...valid, customerName: "  Aarthi  " }).customerName).toBe("Aarthi");
  });
});

describe("placeOrderSchema", () => {
  const base = {
    contact: {
      customerName: "Priya Venkatesan",
      phone: "9000001409",
      addressLine1: "23, Bishop Wallers Avenue East",
      pincode: "600004",
    },
    lines: [{ lineId: "line-1", selection: { kind: "COUNT", productSlug: "kaadai-mutta", quantityUnits: 12 } }],
    reservationToken: "tok-1",
    paymentMethod: "UPI",
    clientTotalPaise: 21_600,
    acceptsWeightVariance: true,
  };

  it("accepts a prepaid order with no OTP", () => {
    expect(placeOrderSchema.safeParse(base).success).toBe(true);
  });

  it("requires an OTP for cash on delivery, and only for cash", () => {
    expect(placeOrderSchema.safeParse({ ...base, paymentMethod: "COD" }).success).toBe(false);
    expect(placeOrderSchema.safeParse({ ...base, paymentMethod: "COD", otpCode: "123456" }).success).toBe(true);
    expect(placeOrderSchema.safeParse({ ...base, paymentMethod: "COD", otpCode: "" }).success).toBe(false);
  });

  it("puts the OTP error on the OTP field, so the form can point at it", () => {
    const result = placeOrderSchema.safeParse({ ...base, paymentMethod: "COD" });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues.some((i) => i.path.includes("otpCode"))).toBe(true);
    }
  });

  it("will not accept an order without the weight-variance acknowledgement", () => {
    expect(placeOrderSchema.safeParse({ ...base, acceptsWeightVariance: false }).success).toBe(false);
    const { acceptsWeightVariance: _a, ...without } = base;
    expect(placeOrderSchema.safeParse(without).success).toBe(false);
  });

  it("rejects an empty cart", () => {
    expect(placeOrderSchema.safeParse({ ...base, lines: [] }).success).toBe(false);
  });

  it("rejects a missing reservation token", () => {
    expect(placeOrderSchema.safeParse({ ...base, reservationToken: "" }).success).toBe(false);
  });

  it("rejects an unknown payment method and a negative total", () => {
    expect(placeOrderSchema.safeParse({ ...base, paymentMethod: "BITCOIN" }).success).toBe(false);
    expect(placeOrderSchema.safeParse({ ...base, clientTotalPaise: -1 }).success).toBe(false);
    expect(placeOrderSchema.safeParse({ ...base, clientTotalPaise: 12.5 }).success).toBe(false);
  });
});

describe("orderLookupSchema", () => {
  it("needs both halves of the guest check", () => {
    expect(orderLookupSchema.safeParse({ orderNumber: "AFB-7K3M-2291", phone: "9000001142" }).success).toBe(true);
    expect(orderLookupSchema.safeParse({ orderNumber: "AFB-7K3M-2291" }).success).toBe(false);
    expect(orderLookupSchema.safeParse({ phone: "9000001142" }).success).toBe(false);
    expect(orderLookupSchema.safeParse({ orderNumber: "", phone: "9000001142" }).success).toBe(false);
  });
});
