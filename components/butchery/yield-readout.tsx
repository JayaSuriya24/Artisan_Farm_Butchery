"use client";

import { useEffect, useRef, useState } from "react";
import { Tabular } from "@/components/ui/tabular";
import { formatBps, formatGrams } from "@/lib/money";

/**
 * "You pay for 1000 g uncleaned. You receive approx. 720 g cleaned, cut and packed."
 *
 * Both numbers, always, labelled without euphemism (CLAUDE.md §3.2). Showing only the
 * delivered weight would flatter us; showing only the billed weight would mislead.
 *
 * This is the one orchestrated motion moment on the site: the net weight counts to
 * its new value rather than snapping. Under prefers-reduced-motion it snaps, because
 * shortening the animation is not the same as not animating.
 */
function useCountTo(target: number, durationMs = 260): number {
  const [display, setDisplay] = useState(target);
  const fromRef = useRef(target);
  const frameRef = useRef<number | null>(null);

  useEffect(() => {
    const reduced =
      typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (reduced) {
      fromRef.current = target;
      setDisplay(target);
      return;
    }

    const from = fromRef.current;
    if (from === target) return;

    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / durationMs);
      // Same ease-out the rest of the site uses.
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplay(Math.round(from + (target - from) * eased));
      if (t < 1) {
        frameRef.current = requestAnimationFrame(tick);
      } else {
        fromRef.current = target;
      }
    };

    frameRef.current = requestAnimationFrame(tick);
    return () => {
      if (frameRef.current !== null) cancelAnimationFrame(frameRef.current);
      fromRef.current = target;
    };
  }, [target, durationMs]);

  return display;
}

export function YieldReadout({
  chosenG,
  estimatedNetG,
  composedYieldBps,
  billedLabel,
}: {
  chosenG: number;
  estimatedNetG: number;
  composedYieldBps: number;
  /** "uncleaned" for GROSS products, "dressed" for NET. Same formula, honest label. */
  billedLabel: string;
}) {
  const counted = useCountTo(estimatedNetG);

  return (
    <div className="rounded-[2px] border border-steel-line bg-steel p-4">
      {/* One live region for the whole readout: screen readers should hear the
          consequence once, not three separate number changes. */}
      <div aria-live="polite" aria-atomic="true">
        <p className="text-sm text-ivory/72">
          You pay for{" "}
          <Tabular className="font-medium text-ivory">{formatGrams(chosenG)}</Tabular> {billedLabel}.
        </p>
        <p className="mt-1 text-sm text-ivory/72">
          You receive approx.{" "}
          <Tabular className="text-lg font-medium text-ivory">{formatGrams(counted)}</Tabular> cleaned, cut and packed.
        </p>
      </div>

      <p className="mt-3 border-t border-steel-line pt-3 text-xs text-ivory/58">
        <Tabular>{formatBps(composedYieldBps)}</Tabular> of the weight you buy reaches your kitchen. The rest is bone,
        fat and trim removed to your specification.
      </p>
    </div>
  );
}
