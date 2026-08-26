"use client";

import { useEffect, useState } from "react";
import { Tabular } from "@/components/ui/tabular";
import { countdownParts } from "@/lib/slots";

/**
 * Live countdown to the next cutoff.
 *
 * The remaining milliseconds are computed on the server and handed here, so the
 * deadline is anchored to the server's clock in IST, not to whatever the customer's
 * device thinks the time is. This only ticks it down.
 */
export function CutoffCountdown({ startMs, label }: { startMs: number; label: string | null }) {
  const [remaining, setRemaining] = useState(startMs);

  useEffect(() => {
    setRemaining(startMs);
    const started = performance.now();
    const id = setInterval(() => setRemaining(startMs - (performance.now() - started)), 1000);
    return () => clearInterval(id);
  }, [startMs]);

  const parts = countdownParts(remaining);
  if (parts.expired) {
    return <p className="text-sm text-danger">Orders for the next window have just closed. Refresh to see what is open.</p>;
  }

  const pad = (n: number) => String(n).padStart(2, "0");

  return (
    <p className="text-sm text-ivory/72">
      Next cutoff in{" "}
      <Tabular className="font-medium text-ivory" aria-hidden>
        {parts.hours}:{pad(parts.minutes)}:{pad(parts.seconds)}
      </Tabular>
      {/* The ticking digits are noise to a screen reader; the sentence is not. */}
      <span className="sr-only">
        {parts.hours} hours and {parts.minutes} minutes
      </span>
      {label !== null && <span className="text-ivory/46"> · {label}</span>}
    </p>
  );
}
