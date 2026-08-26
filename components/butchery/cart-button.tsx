"use client";

import { Tabular } from "@/components/ui/tabular";
import { useCartCount, useCartStore } from "@/stores/cart";

export function CartButton() {
  const count = useCartCount();
  const setOpen = useCartStore((state) => state.setOpen);

  return (
    <button
      type="button"
      onClick={() => setOpen(true)}
      className="flex items-center gap-2 rounded-[2px] border border-control-line px-3 py-1.5 text-sm text-ivory/72 transition-colors duration-150 hover:border-ivory/70 hover:text-ivory"
    >
      Cart
      {count > 0 && (
        <Tabular className="rounded-[2px] bg-burgundy px-1.5 text-xs text-ivory">{count}</Tabular>
      )}
      <span className="sr-only">{count === 1 ? "1 item" : `${count} items`}</span>
    </button>
  );
}
