import type { ReactNode } from "react";

/**
 * A small, quiet label. Rectangular on purpose — nothing on this site is
 * pill-shaped, because a butcher's tag is a rectangle of card.
 */
export function Tag({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <span
      className={`inline-flex items-center rounded-[2px] border border-steel-line px-2 py-1 text-[11px] font-medium uppercase tracking-[0.08em] text-ivory/72 ${className}`}
    >
      {children}
    </span>
  );
}
