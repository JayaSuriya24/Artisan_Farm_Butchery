/**
 * The single source of truth for money (CLAUDE.md §3.1).
 *
 * Imported by both the client preview and the Server Action, so the number the
 * customer sees and the number the server writes come from the same expression.
 * Pricing logic in a component is a bug.
 *
 * Everything here is integer paise in and integer paise out. No floats survive a
 * function boundary; the only division is inside a Math.round.
 */
import { BPS_ONE, composeYieldBps, netGrams } from "./yield.js";

const GRAMS_PER_KG = 1000;

/** OQ-16, still open: assumed flat fee, waived above a threshold. Config, not magic. */
export const DELIVERY_FEE_PAISE = 4_900;
export const FREE_DELIVERY_THRESHOLD_PAISE = 150_000;

/** OQ-6 resolved: fresh meat treated as GST-exempt. Kept as a constant, not a literal 0
 *  scattered through the code, so reversing the position is a one-line change. */
export const TAX_RATE_BPS = 0;

/** The parts of a cut option that affect money or weight. */
export type PricedCutOption = {
  code: string;
  yieldFactorBps: number;
  addOnPerKgPaise: number;
};

export type WeightLineInput = {
  kind: "WEIGHT";
  pricePerKgPaise: number;
  /** The weight the customer chose. Billed weight and yield-chain input alike (OQ-7). */
  chosenG: number;
  cuts: readonly PricedCutOption[];
};

export type CountLineInput = {
  kind: "COUNT";
  pricePerUnitPaise: number;
  quantityUnits: number;
};

export type LineInput = WeightLineInput | CountLineInput;

export type QuotedLine = {
  basePaise: number;
  addOnPaise: number;
  linePaise: number;
  /** Null for COUNT products, which have no yield chain. */
  composedYieldBps: number | null;
  estimatedNetG: number | null;
  addOnBreakdown: ReadonlyArray<{ code: string; paise: number }>;
};

function paiseForWeight(perKgPaise: number, grams: number): number {
  return Math.round((perKgPaise * grams) / GRAMS_PER_KG);
}

export function quoteLine(input: LineInput): QuotedLine {
  if (input.kind === "COUNT") {
    if (!Number.isInteger(input.quantityUnits) || input.quantityUnits <= 0) {
      throw new Error(`quoteLine: quantityUnits must be a positive integer`);
    }
    const linePaise = input.pricePerUnitPaise * input.quantityUnits;
    return {
      basePaise: linePaise,
      addOnPaise: 0,
      linePaise,
      composedYieldBps: null,
      estimatedNetG: null,
      addOnBreakdown: [],
    };
  }

  const { pricePerKgPaise, chosenG, cuts } = input;
  if (!Number.isInteger(chosenG) || chosenG <= 0) {
    throw new Error(`quoteLine: chosenG must be a positive integer, got ${chosenG}`);
  }

  const basePaise = paiseForWeight(pricePerKgPaise, chosenG);

  // OQ-8 resolved: add-ons are charged on the CHOSEN weight, the same basis as the
  // base price. Charging them on the delivered weight would shrink the deboning fee
  // exactly as the deboning gets harder.
  const addOnBreakdown = cuts
    .filter((cut) => cut.addOnPerKgPaise > 0)
    .map((cut) => ({ code: cut.code, paise: paiseForWeight(cut.addOnPerKgPaise, chosenG) }));
  const addOnPaise = addOnBreakdown.reduce((sum, add) => sum + add.paise, 0);

  const composedYieldBps = composeYieldBps(cuts.map((cut) => cut.yieldFactorBps));

  return {
    basePaise,
    addOnPaise,
    linePaise: basePaise + addOnPaise,
    composedYieldBps,
    estimatedNetG: netGrams(chosenG, composedYieldBps),
    addOnBreakdown,
  };
}

export type CartTotals = {
  subtotalPaise: number;
  deliveryFeePaise: number;
  taxPaise: number;
  totalPaise: number;
};

export function quoteCart(lines: readonly QuotedLine[]): CartTotals {
  const subtotalPaise = lines.reduce((sum, line) => sum + line.linePaise, 0);
  const deliveryFeePaise =
    subtotalPaise === 0 || subtotalPaise >= FREE_DELIVERY_THRESHOLD_PAISE ? 0 : DELIVERY_FEE_PAISE;
  const taxPaise = Math.round((subtotalPaise * TAX_RATE_BPS) / BPS_ONE);
  return {
    subtotalPaise,
    deliveryFeePaise,
    taxPaise,
    totalPaise: subtotalPaise + deliveryFeePaise + taxPaise,
  };
}

/**
 * The server's verdict on a total the client quoted. §3.1: a client price is a display
 * artifact. When they disagree the action fails and hands back the corrected figure.
 */
export type QuoteCheck =
  | { ok: true }
  | { ok: false; quotedPaise: number; correctPaise: number };

export function checkQuotedTotal(clientTotalPaise: number, server: CartTotals): QuoteCheck {
  return clientTotalPaise === server.totalPaise
    ? { ok: true }
    : { ok: false, quotedPaise: clientTotalPaise, correctPaise: server.totalPaise };
}
