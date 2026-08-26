/**
 * Payment provider boundary (CLAUDE.md §2).
 *
 * No real gateway, no keys of any kind. This is the seam Razorpay drops into later,
 * so the shape is what a real gateway needs rather than what the mock finds easy.
 *
 * `reauthorize` exists because of OQ-2: weight adjustments run in BOTH directions, so
 * a heavy cut can be charged after dispatch — and the original authorisation covers
 * the quoted amount only. A provider that cannot raise an authorisation cannot
 * support the policy the business chose, and discovering that at integration time
 * would be expensive.
 */

import { systemClock, type Clock } from "../clock";

export type PaymentMethod = "UPI" | "CARD" | "NETBANKING" | "COD";

export type AuthorizeInput = {
  orderNumber: string;
  amountPaise: number;
  method: PaymentMethod;
  customerPhone: string;
};

export type PaymentOutcome =
  | { ok: true; reference: string; capturedAt: Date | null }
  | { ok: false; code: "DECLINED" | "TIMEOUT" | "UNSUPPORTED"; message: string };

export type ReauthorizeInput = {
  reference: string;
  /** The new total, not the difference. A gateway raises an authorisation to a figure. */
  amountPaise: number;
  reason: "WEIGHT_ADJUSTMENT";
};

export type RefundInput = {
  reference: string;
  amountPaise: number;
  reason: "WEIGHT_ADJUSTMENT" | "CANCELLED";
};

export interface PaymentProvider {
  readonly name: string;
  /** Whether this method settles now or at the door. */
  isDeferred(method: PaymentMethod): boolean;
  authorize(input: AuthorizeInput): Promise<PaymentOutcome>;
  /** Raise an existing authorisation. Required by the OQ-2 overage policy. */
  reauthorize(input: ReauthorizeInput): Promise<PaymentOutcome>;
  refund(input: RefundInput): Promise<PaymentOutcome>;
}

/**
 * The development stand-in. Deterministic: it derives its reference from the order
 * number rather than from a clock or a random source, so a replayed request produces
 * the same reference instead of a second phantom payment.
 */
export class MockPaymentProvider implements PaymentProvider {
  readonly name = "mock";

  /** Injected so capture timestamps can be frozen in a test, same as everywhere else. */
  constructor(private readonly clock: Clock = systemClock) {}

  isDeferred(method: PaymentMethod): boolean {
    return method === "COD";
  }

  async authorize(input: AuthorizeInput): Promise<PaymentOutcome> {
    if (input.amountPaise <= 0) {
      return { ok: false, code: "DECLINED", message: "Nothing to charge." };
    }
    // Cash settles at the door, so there is nothing to capture now.
    if (this.isDeferred(input.method)) {
      return { ok: true, reference: `COD-${input.orderNumber.slice(4)}`, capturedAt: null };
    }
    console.info(`[payment:mock] authorised ${input.amountPaise} paise for ${input.orderNumber} via ${input.method}`);
    return { ok: true, reference: `MOCK-${input.method}-${input.orderNumber.slice(4)}`, capturedAt: this.clock.now() };
  }

  async reauthorize(input: ReauthorizeInput): Promise<PaymentOutcome> {
    if (input.reference.startsWith("COD-")) {
      // A rider cannot renegotiate at the door. See the COD rule in CLAUDE.md §3.2.
      return { ok: false, code: "UNSUPPORTED", message: "Cash orders cannot be re-authorised after dispatch." };
    }
    console.info(`[payment:mock] re-authorised ${input.reference} to ${input.amountPaise} paise (${input.reason})`);
    return { ok: true, reference: input.reference, capturedAt: this.clock.now() };
  }

  async refund(input: RefundInput): Promise<PaymentOutcome> {
    console.info(`[payment:mock] refunded ${input.amountPaise} paise against ${input.reference} (${input.reason})`);
    return { ok: true, reference: input.reference, capturedAt: this.clock.now() };
  }
}

export const paymentProvider: PaymentProvider = new MockPaymentProvider();
