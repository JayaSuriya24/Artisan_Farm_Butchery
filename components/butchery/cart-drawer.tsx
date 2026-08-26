"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { quoteSelections, type CartQuote } from "@/app/_actions/quote";
import { SlotPicker } from "@/components/butchery/slot-picker";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabular } from "@/components/ui/tabular";
import { Tamil } from "@/components/ui/tamil";
import { formatGrams, formatPaise } from "@/lib/money";
import { useCartStore } from "@/stores/cart";
import { useLocationStore } from "@/stores/location";

/**
 * The cart drawer.
 *
 * It cannot compute its own prices. The store holds selection codes and grams only
 * (§5) and pricing may not live in a component (§3.1), so every figure here comes
 * from the quote Server Action. That buys an unavoidable loading state and, in
 * exchange, a cart total that cannot drift from what checkout will charge.
 */
export function CartDrawer() {
  const { lines, open, setOpen, remove, hydrated, reservation } = useCartStore();
  const location = useLocationStore((state) => state.result);
  const panelRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  const [quote, setQuote] = useState<CartQuote | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  // Re-quote whenever the drawer opens or the lines change. The server is asked every
  // time rather than cached, because a price that changed between visits should be
  // visible here and not first appear at checkout.
  useEffect(() => {
    if (!open || lines.length === 0) {
      setQuote(null);
      return;
    }
    startTransition(async () => {
      const response = await quoteSelections({ items: lines.map((line) => line.selection) });
      if (!response.ok) {
        setError(response.error);
        setQuote(null);
        return;
      }
      setError(null);
      setQuote(response.data);
    });
  }, [open, lines]);

  useEffect(() => {
    if (!open) return;
    closeRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, setOpen]);

  if (!hydrated || !open) return null;

  const serviceablePincode = location?.status === "SERVICEABLE" ? location.pincode : null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <button
        type="button"
        aria-label="Close cart"
        onClick={() => setOpen(false)}
        className="absolute inset-0 bg-slate-black/70"
      />

      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label="Your cart"
        className="relative flex h-full w-full max-w-md flex-col border-l border-steel-line bg-slate-black"
      >
        <header className="flex items-center justify-between gap-4 border-b border-steel-line px-5 py-4">
          <h2 className="display text-xl text-ivory">Your cart</h2>
          <button
            ref={closeRef}
            type="button"
            onClick={() => setOpen(false)}
            className="rounded-[2px] px-2 py-1 text-sm text-ivory/72 transition-colors duration-150 hover:text-ivory"
          >
            Close
          </button>
        </header>

        <div className="flex-1 overflow-y-auto px-5 py-5">
          {lines.length === 0 ? (
            <div>
              <p className="text-ivory">Nothing in the cart yet.</p>
              <p className="mt-2 text-sm text-ivory/72">
                Pick an animal, choose how you want it cut, and it lands here with both weights shown.
              </p>
              <Link
                href="/shop"
                onClick={() => setOpen(false)}
                className="mt-4 inline-block text-sm text-ivory underline underline-offset-4"
              >
                Browse the range
              </Link>
            </div>
          ) : (
            <>
              {error !== null && (
                <p role="alert" className="mb-4 text-sm text-danger">
                  {error}
                </p>
              )}

              <ul className="space-y-5">
                {lines.map((line, index) => {
                  const item = quote?.items[index];
                  return (
                    <li key={line.lineId} className="border-b border-steel-line pb-5 last:border-b-0">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          {item === undefined ? (
                            <Skeleton className="h-5 w-40" />
                          ) : (
                            <>
                              <p className="text-sm font-medium text-ivory">{item.nameEn}</p>
                              <Tamil className="block text-ivory/72">{item.nameTa}</Tamil>
                            </>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => remove(line.lineId)}
                          className="shrink-0 text-xs text-ivory/46 underline underline-offset-4 transition-colors duration-150 hover:text-ivory"
                        >
                          Remove
                        </button>
                      </div>

                      {/* Cut selections in full, both weights, add-ons itemised (§7). */}
                      {item !== undefined && item.cuts.length > 0 && (
                        <ul className="mt-2 space-y-0.5">
                          {item.cuts.map((cut) => (
                            <li key={cut.code} className="text-xs text-ivory/72">
                              {cut.labelEn}
                              <Tamil className="ml-1.5 text-ivory/46">{cut.labelTa}</Tamil>
                            </li>
                          ))}
                        </ul>
                      )}

                      <div className="mt-3 space-y-1 text-sm">
                        {item === undefined ? (
                          <Skeleton className="h-4 w-full" />
                        ) : item.line.estimatedNetG !== null && item.chosenG !== null ? (
                          <>
                            <div className="flex justify-between gap-3 text-ivory/72">
                              <span>You pay for</span>
                              <Tabular>{formatGrams(item.chosenG)}</Tabular>
                            </div>
                            <div className="flex justify-between gap-3 text-ivory/72">
                              <span>You receive approx.</span>
                              <Tabular>{formatGrams(item.line.estimatedNetG)}</Tabular>
                            </div>
                          </>
                        ) : (
                          <div className="flex justify-between gap-3 text-ivory/72">
                            <span>Quantity</span>
                            <Tabular>{item.quantityUnits} units</Tabular>
                          </div>
                        )}
                      </div>

                      {item !== undefined && (
                        <dl className="mt-2 space-y-1 border-t border-steel-line pt-2 text-sm">
                          <div className="flex justify-between gap-3 text-ivory/46">
                            <dt>Cut</dt>
                            <dd>
                              <Tabular>{formatPaise(item.line.basePaise)}</Tabular>
                            </dd>
                          </div>
                          {item.line.addOnBreakdown.map((addOn) => (
                            <div key={addOn.code} className="flex justify-between gap-3 text-ivory/46">
                              <dt>{item.cuts.find((c) => c.code === addOn.code)?.labelEn ?? addOn.code}</dt>
                              <dd>
                                <Tabular>+{formatPaise(addOn.paise)}</Tabular>
                              </dd>
                            </div>
                          ))}
                          <div className="flex justify-between gap-3 pt-1 text-ivory">
                            <dt>Line</dt>
                            <dd>
                              <Tabular className="font-medium">{formatPaise(item.line.linePaise)}</Tabular>
                            </dd>
                          </div>
                        </dl>
                      )}
                    </li>
                  );
                })}
              </ul>

              {serviceablePincode !== null && (
                <section className="mt-6 border-t border-steel-line pt-5">
                  <h3 className="display text-lg text-ivory">Choose your window</h3>
                  <div className="mt-3">
                    <SlotPicker pincode={serviceablePincode} />
                  </div>
                </section>
              )}
            </>
          )}
        </div>

        {lines.length > 0 && (
          <footer className="border-t border-steel-line px-5 py-4">
            <dl className="space-y-1 text-sm" aria-live="polite" aria-atomic="true">
              <div className="flex justify-between gap-3 text-ivory/72">
                <dt>Subtotal</dt>
                <dd>{quote === null ? <Skeleton className="h-4 w-16" /> : <Tabular>{formatPaise(quote.subtotalPaise)}</Tabular>}</dd>
              </div>
              <div className="flex justify-between gap-3 text-ivory/72">
                <dt>Delivery</dt>
                <dd>
                  {quote === null ? (
                    <Skeleton className="h-4 w-12" />
                  ) : quote.deliveryFeePaise === 0 ? (
                    "Included"
                  ) : (
                    <Tabular>{formatPaise(quote.deliveryFeePaise)}</Tabular>
                  )}
                </dd>
              </div>
              <div className="flex justify-between gap-3 border-t border-steel-line pt-2 text-ivory">
                <dt className="font-medium">Total</dt>
                <dd>
                  {quote === null ? (
                    <Skeleton className="h-5 w-20" />
                  ) : (
                    <Tabular className="text-lg font-medium">{formatPaise(quote.totalPaise)}</Tabular>
                  )}
                </dd>
              </div>
            </dl>

            <Button size="lg" className="mt-4 w-full" disabled={quote === null || pending || reservation === null}>
              {reservation === null ? "Choose a delivery window" : "Continue to checkout"}
            </Button>
            <p className="mt-2 text-center text-xs text-ivory/46">
              Prices are recalculated by the butchery, not by your browser.
            </p>
          </footer>
        )}
      </div>
    </div>
  );
}
