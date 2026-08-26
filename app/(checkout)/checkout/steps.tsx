import Link from "next/link";
import type { Route } from "next";

const STEPS: Array<{ href: Route; label: string }> = [
  { href: "/checkout/details", label: "Details" },
  { href: "/checkout/slot", label: "Window" },
  { href: "/checkout/payment", label: "Payment" },
];

/**
 * Three steps, three real routes. The back button therefore does what a back button
 * does, which §7 requires and a single-page wizard would not give.
 */
export function Steps({ current }: { current: 1 | 2 | 3 }) {
  return (
    <nav aria-label="Checkout progress" className="mb-8">
      <ol className="flex flex-wrap items-center gap-x-3 gap-y-2 text-sm">
        {STEPS.map((step, index) => {
          const position = index + 1;
          const done = position < current;
          const active = position === current;
          return (
            <li key={step.href} className="flex items-center gap-3">
              {done ? (
                <Link
                  href={step.href}
                  className="text-ivory/72 underline underline-offset-4 transition-colors duration-150 hover:text-ivory"
                >
                  {step.label}
                </Link>
              ) : (
                <span aria-current={active ? "step" : undefined} className={active ? "text-ivory" : "text-ivory/40"}>
                  {step.label}
                </span>
              )}
              {position < STEPS.length && <span aria-hidden className="text-ivory/25">/</span>}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
