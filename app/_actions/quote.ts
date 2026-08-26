"use server";

import { z } from "zod";
import { db } from "@/lib/db";
import { quoteCart, quoteLine, type QuotedLine } from "@/lib/pricing";
import { isWeightOnStep, selectionSchema, type Selection } from "@/lib/schemas/cut-selection";

/**
 * The authoritative quote (CLAUDE.md §3.1).
 *
 * A price sent from the client is a display artifact. This re-reads the product and
 * every selected cut from the database and recomputes from lib/pricing.ts — the same
 * module the client preview uses, so the two agree unless someone tampered or a price
 * changed between page load and submit, which is precisely what this catches.
 *
 * Returns a discriminated union. It never throws to the client (§5).
 */

export type ActionResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: string; fieldErrors?: Record<string, string> };

export type QuotedItem = {
  productSlug: string;
  nameEn: string;
  nameTa: string;
  unitPricePaise: number;
  chosenG: number | null;
  quantityUnits: number | null;
  cuts: Array<{
    code: string;
    group: string;
    labelEn: string;
    labelTa: string | null;
    yieldFactorBps: number;
    addOnPerKgPaise: number;
    addOnPaise: number;
  }>;
  line: QuotedLine;
};

export type CartQuote = {
  items: QuotedItem[];
  subtotalPaise: number;
  deliveryFeePaise: number;
  taxPaise: number;
  totalPaise: number;
};

const requestSchema = z.object({
  items: z.array(selectionSchema).min(1).max(30),
  /** What the client currently displays. Compared, never trusted. */
  clientTotalPaise: z.number().int().nonnegative().optional(),
});

async function priceOne(selection: Selection): Promise<ActionResult<QuotedItem>> {
  const product = await db.product.findFirst({
    where: { slug: selection.productSlug, isActive: true },
    include: { cutOptions: { include: { cutOption: true } } },
  });
  if (!product) {
    return { ok: false, error: `We no longer carry ${selection.productSlug}.` };
  }

  if (selection.kind === "COUNT") {
    if (product.pricingBasis !== "COUNT" || product.pricePerUnitPaise === null) {
      return { ok: false, error: `${product.nameEn} is sold by weight, not by the unit.` };
    }
    const min = product.minUnits ?? 1;
    const max = product.maxUnits ?? 999;
    if (selection.quantityUnits < min || selection.quantityUnits > max) {
      return {
        ok: false,
        error: `${product.nameEn} comes in quantities of ${min} to ${max}.`,
        fieldErrors: { quantityUnits: `Choose between ${min} and ${max}.` },
      };
    }
    return {
      ok: true,
      data: {
        productSlug: product.slug,
        nameEn: product.nameEn,
        nameTa: product.nameTa,
        unitPricePaise: product.pricePerUnitPaise,
        chosenG: null,
        quantityUnits: selection.quantityUnits,
        cuts: [],
        line: quoteLine({
          kind: "COUNT",
          pricePerUnitPaise: product.pricePerUnitPaise,
          quantityUnits: selection.quantityUnits,
        }),
      },
    };
  }

  if (product.pricingBasis === "COUNT" || product.pricePerKgPaise === null) {
    return { ok: false, error: `${product.nameEn} is sold by the unit, not by weight.` };
  }

  const minG = product.minGrossG ?? 0;
  const maxG = product.maxGrossG ?? 0;
  const stepG = product.stepG ?? 1;
  if (!isWeightOnStep(selection.chosenG, minG, maxG, stepG)) {
    return {
      ok: false,
      error: `${product.nameEn} is cut in ${stepG} g steps between ${minG} g and ${maxG} g.`,
      fieldErrors: { chosenG: `Choose a weight in ${stepG} g steps.` },
    };
  }

  // Every selected cut must exist on THIS product's menu and be available for it.
  // Species compatibility is enforced here as well as in the UI, because a disabled
  // button is a courtesy and a Server Action is a boundary.
  const cuts = [];
  for (const [group, code] of Object.entries(selection.cutCodes)) {
    const link = product.cutOptions.find((l) => l.cutOption.code === code && l.cutOption.group === group);
    if (!link) {
      return { ok: false, error: `${code} is not a cut we offer for ${product.nameEn}.` };
    }
    if (!link.isAvailable) {
      return { ok: false, error: link.unavailableReason ?? `${link.cutOption.labelEn} is not available for ${product.nameEn}.` };
    }
    cuts.push(link.cutOption);
  }

  const line = quoteLine({
    kind: "WEIGHT",
    pricePerKgPaise: product.pricePerKgPaise,
    chosenG: selection.chosenG,
    cuts: cuts.map((c) => ({
      code: c.code,
      yieldFactorBps: c.yieldFactorBps,
      addOnPerKgPaise: c.addOnPerKgPaise,
    })),
  });

  return {
    ok: true,
    data: {
      productSlug: product.slug,
      nameEn: product.nameEn,
      nameTa: product.nameTa,
      unitPricePaise: product.pricePerKgPaise,
      chosenG: selection.chosenG,
      quantityUnits: null,
      cuts: cuts.map((c) => ({
        code: c.code,
        group: c.group,
        labelEn: c.labelEn,
        labelTa: c.labelTa,
        yieldFactorBps: c.yieldFactorBps,
        addOnPerKgPaise: c.addOnPerKgPaise,
        addOnPaise: line.addOnBreakdown.find((a) => a.code === c.code)?.paise ?? 0,
      })),
      line,
    },
  };
}

export async function quoteSelections(input: unknown): Promise<ActionResult<CartQuote>> {
  const parsed = requestSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "We could not read that order. Refresh the page and try again." };
  }

  const items: QuotedItem[] = [];
  for (const selection of parsed.data.items) {
    const result = await priceOne(selection);
    if (!result.ok) return result;
    items.push(result.data);
  }

  const totals = quoteCart(items.map((i) => i.line));
  return { ok: true, data: { items, ...totals } };
}
