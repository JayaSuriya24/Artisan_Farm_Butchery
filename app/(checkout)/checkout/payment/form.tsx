"use client";

import { useEffect, useId, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { placeOrder, requestOtp } from "@/app/_actions/checkout";
import { quoteSelections, type CartQuote } from "@/app/_actions/quote";
import { Button } from "@/components/ui/button";
import { FieldError, Hint, Input, Label } from "@/components/ui/field";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabular } from "@/components/ui/tabular";
import { clearCheckoutDraft, useCheckoutDraft } from "@/lib/checkout-draft";
import { formatPaise } from "@/lib/money";
import { WEIGHT_TOLERANCE_BPS } from "@/lib/yield";
import { useCartStore } from "@/stores/cart";

const METHODS = [
  { code: "UPI", label: "UPI", note: "Pay now from any UPI app" },
  { code: "CARD", label: "Card", note: "Debit or credit" },
  { code: "NETBANKING", label: "Net banking", note: "Pay now from your bank" },
  { code: "COD", label: "Cash on delivery", note: "Pay the rider. Needs a verified number." },
] as const;

type MethodCode = (typeof METHODS)[number]["code"];

/**
 * Step three.
 *
 * The consent copy below is not decoration. OQ-2 settled that a heavy cut can be
 * charged after dispatch, and charging a card for an amount the customer never agreed
 * to is a consent problem. So the tolerance is stated, in numbers, and has to be
 * acknowledged before the button works.
 */
export function PaymentForm() {
  const router = useRouter();
  const draft = useCheckoutDraft();
  const { lines, hydrated, reservation, clear } = useCartStore();

  const [quote, setQuote] = useState<CartQuote | null>(null);
  const [method, setMethod] = useState<MethodCode>("UPI");
  const [otpCode, setOtpCode] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [accepts, setAccepts] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [pending, startTransition] = useTransition();

  const otpId = useId();
  const consentId = useId();

  useEffect(() => {
    if (!hydrated || draft === null) return;
    if (lines.length === 0) router.replace("/shop");
    else if (draft.pincode === undefined) router.replace("/checkout/details");
    else if (reservation === null) router.replace("/checkout/slot");
  }, [hydrated, draft, lines.length, reservation, router]);

  useEffect(() => {
    if (lines.length === 0) return;
    startTransition(async () => {
      const response = await quoteSelections({ items: lines.map((line) => line.selection) });
      if (response.ok) setQuote(response.data);
      else setError(response.error);
    });
  }, [lines]);

  const sendOtp = () => {
    if (draft?.phone === undefined) return;
    startTransition(async () => {
      const response = await requestOtp({ phone: draft.phone });
      if (!response.ok) setError(response.error);
      else setOtpSent(true);
    });
  };

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (draft === null || quote === null || reservation === null) return;

    startTransition(async () => {
      const response = await placeOrder({
        contact: draft,
        lines,
        reservationToken: reservation.token,
        paymentMethod: method,
        clientTotalPaise: quote.totalPaise,
        otpCode: method === "COD" ? otpCode : undefined,
        acceptsWeightVariance: accepts,
      });

      if (!response.ok) {
        setError(response.error);
        setFieldErrors(response.fieldErrors ?? {});
        // §3.1: on a mismatch the server hands back the corrected quote, and the page
        // shows that figure rather than the one the customer was looking at.
        if ("correctedQuote" in response && response.correctedQuote !== undefined) {
          setQuote(response.correctedQuote);
        }
        return;
      }

      clear();
      clearCheckoutDraft();
      router.push(`/orders/${response.data.orderNumber}?placed=1`);
    });
  };

  if (draft === null || !hydrated) return <Skeleton className="h-64 w-full" />;

  const tolerancePercent = WEIGHT_TOLERANCE_BPS / 100;

  return (
    <form onSubmit={submit} noValidate className="space-y-8">
      <section>
        <h2 className="text-xs font-medium uppercase tracking-[0.08em] text-ivory/58">Order total</h2>
        <dl className="mt-3 space-y-1.5 text-sm" aria-live="polite">
          <div className="flex justify-between gap-4 text-ivory/72">
            <dt>Subtotal</dt>
            <dd>{quote === null ? <Skeleton className="h-4 w-16" /> : <Tabular>{formatPaise(quote.subtotalPaise)}</Tabular>}</dd>
          </div>
          <div className="flex justify-between gap-4 text-ivory/72">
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
          <div className="flex justify-between gap-4 border-t border-steel-line pt-2 text-ivory">
            <dt className="font-medium">Total</dt>
            <dd>{quote === null ? <Skeleton className="h-5 w-20" /> : <Tabular className="text-lg font-medium">{formatPaise(quote.totalPaise)}</Tabular>}</dd>
          </div>
        </dl>
      </section>

      <fieldset className="border-0 p-0">
        <legend className="text-xs font-medium uppercase tracking-[0.08em] text-ivory/58">How would you like to pay?</legend>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          {METHODS.map((option) => (
            <label
              key={option.code}
              className={`cursor-pointer rounded-[2px] border p-3 transition-colors duration-150 ${
                method === option.code ? "border-burgundy-line bg-burgundy-quiet" : "border-control-line bg-steel hover:border-ivory/70"
              }`}
            >
              <span className="flex items-center gap-2">
                <input
                  type="radio"
                  name="paymentMethod"
                  value={option.code}
                  checked={method === option.code}
                  onChange={() => setMethod(option.code)}
                  className="accent-[color:var(--color-burgundy)]"
                />
                <span className="text-sm font-medium text-ivory">{option.label}</span>
              </span>
              <span className="mt-1 block pl-6 text-xs text-ivory/58">{option.note}</span>
            </label>
          ))}
        </div>
      </fieldset>

      {method === "COD" && (
        <section className="rounded-[2px] border border-steel-line bg-steel p-4">
          <Label htmlFor={otpId}>Verify your number</Label>
          <p className="mt-1 text-sm text-ivory/58">
            Cash orders need a verified mobile number before the butchery starts cutting.
          </p>
          <div className="mt-3 flex items-start gap-2">
            <Input
              id={otpId}
              inputMode="numeric"
              maxLength={6}
              placeholder="123456"
              value={otpCode}
              onChange={(event) => setOtpCode(event.target.value.replace(/\D/g, "").slice(0, 6))}
              invalid={"otpCode" in fieldErrors}
              className="max-w-32"
            />
            <Button type="button" variant="secondary" onClick={sendOtp} disabled={pending}>
              {otpSent ? "Send again" : "Send code"}
            </Button>
          </div>
          <FieldError>{fieldErrors.otpCode}</FieldError>
          {otpSent && <Hint>Sent. In development the code is always 123456 — see the README.</Hint>}
        </section>
      )}

      {/* OQ-2: adjustments run both ways, so this is consent, not small print. */}
      <section className="rounded-[2px] border border-steel-line bg-steel p-4">
        <label htmlFor={consentId} className="flex cursor-pointer items-start gap-3">
          <input
            id={consentId}
            type="checkbox"
            checked={accepts}
            onChange={(event) => setAccepts(event.target.checked)}
            className="mt-1 accent-[color:var(--color-burgundy)]"
          />
          <span className="text-sm leading-relaxed text-ivory/72">
            I understand that meat is cut by hand and the final weight can differ from the estimate. Beyond{" "}
            <Tabular className="text-ivory">±{tolerancePercent}%</Tabular>, the butchery refunds a shortfall or charges
            the difference on a heavier cut, and the adjustment is itemised on my order.
          </span>
        </label>
        <FieldError>{fieldErrors.acceptsWeightVariance}</FieldError>
      </section>

      {error !== null && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}

      <div>
        <Button type="submit" size="lg" disabled={pending || quote === null || !accepts}>
          {pending ? "Placing your order" : `Place order${quote === null ? "" : ` · ${formatPaise(quote.totalPaise)}`}`}
        </Button>
        <p className="mt-2 text-xs text-ivory/58">
          No card is charged in this build. Payment is mocked behind a provider interface.
        </p>
      </div>
    </form>
  );
}
