"use client";

import { create } from "zustand";
import type { CutGroupCode } from "@/lib/schemas/cut-selection";

/**
 * Ephemeral, per-PDP (CLAUDE.md §5). Not persisted: a half-configured cut is not
 * worth restoring three days later, and the batch behind it will have changed.
 *
 * Every field starts null and stays null until the customer touches it. The panel
 * derives its opening position from the product's own data instead, which means the
 * server and the client's first render agree — the alternative, seeding defaults in
 * an effect, left the yield readout absent from the server HTML and shifted the
 * layout on hydration.
 *
 * Holds selection codes and grams only, never a price. Money comes from
 * lib/pricing.ts (§3.1).
 */
export type CutBuilderState = {
  /** Which product these selections belong to. A different slug means start fresh. */
  productSlug: string | null;
  chosenG: number | null;
  quantityUnits: number | null;
  cutCodes: Record<CutGroupCode, string | null>;
  setChosenG: (productSlug: string, grams: number) => void;
  setQuantityUnits: (productSlug: string, units: number) => void;
  selectCut: (productSlug: string, group: CutGroupCode, code: string) => void;
};

const EMPTY_CUTS: Record<CutGroupCode, string | null> = {
  CULINARY_STYLE: null,
  FAT_TRIM: null,
  BONE_RATIO: null,
};

/** Switching products discards the previous product's selections rather than
 *  carrying a mutton cut onto a page of eggs. */
function rebase(state: CutBuilderState, productSlug: string) {
  return state.productSlug === productSlug
    ? state
    : { productSlug, chosenG: null, quantityUnits: null, cutCodes: EMPTY_CUTS };
}

export const useCutBuilderStore = create<CutBuilderState>((set) => ({
  productSlug: null,
  chosenG: null,
  quantityUnits: null,
  cutCodes: EMPTY_CUTS,
  setChosenG: (productSlug, grams) => set((state) => ({ ...rebase(state, productSlug), chosenG: grams })),
  setQuantityUnits: (productSlug, units) =>
    set((state) => ({ ...rebase(state, productSlug), quantityUnits: units })),
  selectCut: (productSlug, group, code) =>
    set((state) => {
      const base = rebase(state, productSlug);
      return { ...base, cutCodes: { ...base.cutCodes, [group]: code } };
    }),
}));
