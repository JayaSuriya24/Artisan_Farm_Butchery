import type { ReactNode } from "react";

/**
 * Every price, weight, temperature and batch code goes through here.
 *
 * Tabular figures are not a nicety: the net-weight readout updates on every cut
 * change, and proportional digits would make the number jump sideways as it counts.
 */
export function Tabular({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <span className={`tabular ${className}`}>{children}</span>;
}
