"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { CartLine } from "@/lib/schemas/cart";
import type { Selection } from "@/lib/schemas/cut-selection";

/**
 * The cart (CLAUDE.md §5).
 *
 * Stores selection IDs and grams only — never a price. That is not a storage
 * optimisation: a persisted price would be a number the customer can edit, and it
 * would go stale the moment the catalogue changed. Every figure the drawer shows
 * comes from the quote Server Action, which is also what checkout writes from, so
 * the two cannot disagree.
 *
 * The visible cost is that the drawer has a loading state. That is the honest trade.
 */
type CartState = {
  lines: CartLine[];
  open: boolean;
  hydrated: boolean;
  /** The slot currently held for this cart, with the reservation token to release. */
  reservation: { slotId: string; token: string; expiresAt: string } | null;

  add: (selection: Selection) => void;
  remove: (lineId: string) => void;
  clear: () => void;
  setOpen: (open: boolean) => void;
  setReservation: (reservation: CartState["reservation"]) => void;
  markHydrated: () => void;
};

/** Two lines are the same line when the same product is cut the same way at the same weight. */
function sameSelection(a: Selection, b: Selection): boolean {
  if (a.kind !== b.kind || a.productSlug !== b.productSlug) return false;
  if (a.kind === "COUNT" || b.kind === "COUNT") return true;
  return (
    a.chosenG === b.chosenG &&
    a.cutCodes.CULINARY_STYLE === b.cutCodes.CULINARY_STYLE &&
    a.cutCodes.FAT_TRIM === b.cutCodes.FAT_TRIM &&
    a.cutCodes.BONE_RATIO === b.cutCodes.BONE_RATIO
  );
}

function nextLineId(lines: CartLine[]): string {
  // Derived from the existing lines rather than from a clock or a random source,
  // because both are banned in components and would break hydration anyway.
  const highest = lines.reduce((max, line) => {
    const n = Number.parseInt(line.lineId.replace("line-", ""), 10);
    return Number.isFinite(n) && n > max ? n : max;
  }, 0);
  return `line-${highest + 1}`;
}

export const useCartStore = create<CartState>()(
  persist(
    (set) => ({
      lines: [],
      open: false,
      hydrated: false,
      reservation: null,

      add: (selection) =>
        set((state) => {
          const existing = state.lines.find((line) => sameSelection(line.selection, selection));
          if (existing) {
            // Same product, same cut, same weight: add the quantities rather than
            // stacking two identical rows the customer then has to reconcile.
            const merged = state.lines.map((line) => {
              if (line.lineId !== existing.lineId) return line;
              if (line.selection.kind === "COUNT" && selection.kind === "COUNT") {
                return {
                  ...line,
                  selection: {
                    ...line.selection,
                    quantityUnits: line.selection.quantityUnits + selection.quantityUnits,
                  },
                };
              }
              return line;
            });
            return { lines: merged, open: true };
          }
          return { lines: [...state.lines, { lineId: nextLineId(state.lines), selection }], open: true };
        }),

      remove: (lineId) => set((state) => ({ lines: state.lines.filter((line) => line.lineId !== lineId) })),
      clear: () => set({ lines: [], reservation: null }),
      setOpen: (open) => set({ open }),
      setReservation: (reservation) => set({ reservation }),
      markHydrated: () => set({ hydrated: true }),
    }),
    {
      name: "afb-cart",
      // `open` and `hydrated` are runtime state. Restoring an open drawer across a
      // reload would be a surprise, not a convenience.
      partialize: (state) => ({ lines: state.lines, reservation: state.reservation }),
      onRehydrateStorage: () => (state) => state?.markHydrated(),
    },
  ),
);

export function useCartCount(): number {
  return useCartStore((state) => (state.hydrated ? state.lines.length : 0));
}
