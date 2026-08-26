/**
 * Four example orders, one per interesting status.
 *
 * CLAUDE.md §2: no real customer PII. Every name below is fictional and every number
 * is in the +91 90000 0xxxx block reserved by the brief for exactly this.
 *
 * Money is not written here. Line totals come from lib/pricing.ts at seed time, the
 * same module the storefront and the Server Action use, so a seeded order and a live
 * one cannot disagree about arithmetic.
 */

export type SeedOrderItem =
  | { slug: string; chosenG: number; cutCodes: [string, string, string] }
  | { slug: string; quantityUnits: number };

export type SeedOrder = {
  orderNumber: string;
  status: "PENDING_PAYMENT" | "CONFIRMED" | "IN_BUTCHERY" | "OUT_FOR_DELIVERY" | "DELIVERED" | "CANCELLED";
  customerName: string;
  phone: string;
  addressLine1: string;
  addressLine2: string | null;
  landmark: string | null;
  pincode: string;
  /** IST days from the seed date. Negative is a delivered order in the past. */
  dayOffset: number;
  slotKind: "STANDARD_EARLY" | "STANDARD_LATE" | "SUNDAY_FEAST";
  paymentMethod: "UPI" | "CARD" | "NETBANKING" | "COD";
  notes: string | null;
  items: SeedOrderItem[];
};

export const SEED_ORDERS: readonly SeedOrder[] = [
  {
    orderNumber: "AFB-7K3M-2291",
    status: "DELIVERED",
    customerName: "Meenakshi Sundaram",
    phone: "+919000001142",
    addressLine1: "12, Kasturba Nagar 3rd Cross Street",
    addressLine2: "Flat 2B, Anandam Apartments",
    landmark: "Opposite the Adyar signal",
    pincode: "600020",
    dayOffset: -2,
    slotKind: "STANDARD_EARLY",
    paymentMethod: "UPI",
    notes: null,
    items: [
      { slug: "salem-black-mutton-curry-share", chosenG: 1000, cutCodes: ["KUZHAMBU", "BALANCED", "STANDARD"] },
      { slug: "naattu-kozhi-mutta", quantityUnits: 12 },
    ],
  },
  {
    orderNumber: "AFB-4XQ9-1730",
    status: "OUT_FOR_DELIVERY",
    customerName: "Karthikeyan Balu",
    phone: "+919000001287",
    addressLine1: "44, 5th Avenue, Ashok Nagar Extension",
    addressLine2: null,
    landmark: "Behind the water tank",
    pincode: "600040",
    dayOffset: 0,
    slotKind: "STANDARD_LATE",
    paymentMethod: "CARD",
    notes: "Please call on arrival, the gate is locked until 7.",
    items: [
      { slug: "naattukozhi-country-hen", chosenG: 1500, cutCodes: ["BIRYANI", "BALANCED", "STANDARD"] },
      { slug: "salem-black-mutton-leg", chosenG: 750, cutCodes: ["CHUKKA", "LEAN", "BONELESS"] },
    ],
  },
  {
    orderNumber: "AFB-M2VH-8604",
    status: "IN_BUTCHERY",
    customerName: "Aarthi Rajendran",
    phone: "+919000001355",
    addressLine1: "7/3, Thoraipakkam Main Road",
    addressLine2: "Sea Breeze Residency, Block C",
    landmark: null,
    pincode: "600097",
    dayOffset: 1,
    slotKind: "STANDARD_EARLY",
    paymentMethod: "NETBANKING",
    notes: null,
    items: [
      { slug: "salem-black-mutton-ribs", chosenG: 1250, cutCodes: ["NENJU_ELUMBU", "RICH", "EXTRA_MARROW"] },
      { slug: "namakkal-broiler-whole", chosenG: 1200, cutCodes: ["KUZHAMBU", "BALANCED", "STANDARD"] },
      { slug: "kaadai-mutta", quantityUnits: 24 },
    ],
  },
  {
    orderNumber: "AFB-9TB5-3418",
    status: "CONFIRMED",
    customerName: "Priya Venkatesan",
    phone: "+919000001409",
    addressLine1: "23, Bishop Wallers Avenue East",
    addressLine2: null,
    landmark: "Next to the Mylapore post office",
    pincode: "600004",
    dayOffset: 2,
    slotKind: "STANDARD_LATE",
    // COD, so phoneVerifiedAt must be set — the database refuses the row otherwise.
    paymentMethod: "COD",
    notes: null,
    items: [
      { slug: "mecheri-lamb-chops", chosenG: 1000, cutCodes: ["BIRYANI", "RICH", "STANDARD"] },
      { slug: "pannai-brown-mutta", quantityUnits: 30 },
    ],
  },
];
