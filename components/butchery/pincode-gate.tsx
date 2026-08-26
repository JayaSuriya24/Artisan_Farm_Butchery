"use client";

import { useEffect, useId, useState, useTransition } from "react";
import { joinWaitlist, resolvePincode, type PincodeResult } from "@/app/_actions/pincode";
import { Button } from "@/components/ui/button";
import { FieldError, Input, Label } from "@/components/ui/field";
import { Tabular } from "@/components/ui/tabular";
import { pincodeSchema } from "@/lib/schemas/pincode";
import { useLocationStore } from "@/stores/location";

/**
 * The pincode gate.
 *
 * It gates ADDING TO THE CART, not browsing (CLAUDE.md §3.5). Nothing here blocks a
 * page, hides a product or interrupts a first paint. Someone outside the coverage
 * area gets the whole site and an honest sentence about delivery.
 */
export function PincodeGate({ compact = false }: { compact?: boolean }) {
  // The compact variant is a status chip, not a second copy of the form. It appears
  // in the header only once a location is set; before that the header stays quiet and
  // the real gate lives where it matters — beside the catalogue and beside the
  // Add to cart button.
  const inputId = useId();
  const errorId = useId();
  const { result, hydrated, setResult, clear } = useLocationStore();

  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    if (result !== null) setValue(result.pincode);
  }, [result]);

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    // Same schema the Server Action parses with — one definition, two consumers.
    const parsed = pincodeSchema.safeParse(value);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Enter a six-digit pincode.");
      return;
    }
    setError(null);
    startTransition(async () => {
      const response = await resolvePincode({ pincode: parsed.data });
      if (!response.ok) {
        setError(response.error);
        return;
      }
      setResult(response.data);
    });
  };

  // Before persisted state has been read, render exactly what a first-time visitor
  // sees — the form. That is what the server rendered too, so hydration matches; a
  // blank placeholder here would have left the gate missing from the server HTML and
  // then popped it in. A stored pincode appears a moment later, which is an update
  // rather than a correction.
  const settled = hydrated ? result : null;

  if (settled !== null && !compact) {
    return <ResolvedPanel result={settled} onChange={clear} />;
  }

  if (compact && settled === null) return null;

  if (settled !== null && compact) {
    return (
      <button
        type="button"
        onClick={clear}
        className="flex items-center gap-2 rounded-[2px] border border-control-line px-3 py-1.5 text-xs text-ivory/72 transition-colors duration-150 hover:border-ivory/70 hover:text-ivory"
      >
        <span
          className={`h-1.5 w-1.5 rounded-full ${settled.status === "SERVICEABLE" ? "bg-ivory/60" : "bg-danger"}`}
          aria-hidden
        />
        <Tabular>{settled.pincode}</Tabular>
        <span className="text-ivory/58">change</span>
      </button>
    );
  }

  return (
    <form onSubmit={submit} noValidate className={compact ? "flex items-start gap-2" : ""}>
      {!compact && <Label htmlFor={inputId}>Delivery pincode</Label>}
      <div className={compact ? "flex items-start gap-2" : "mt-2 flex items-start gap-2"}>
        <Input
          id={inputId}
          name="pincode"
          inputMode="numeric"
          autoComplete="postal-code"
          maxLength={6}
          placeholder="600020"
          value={value}
          invalid={error !== null}
          aria-describedby={error !== null ? errorId : undefined}
          onChange={(event) => {
            setValue(event.target.value.replace(/\D/g, "").slice(0, 6));
            if (error !== null) setError(null);
          }}
          className={compact ? "h-9 w-28 text-sm" : "max-w-40"}
        />
        <Button type="submit" size={compact ? "md" : "md"} disabled={pending} className={compact ? "h-9" : ""}>
          {pending ? "Checking" : "Check"}
        </Button>
      </div>
      <FieldError id={errorId}>{error}</FieldError>
      {!compact && (
        <p className="mt-2 text-sm text-ivory/58">
          Browse everything either way. We only need this before you add to the cart.
        </p>
      )}
    </form>
  );
}

function ResolvedPanel({ result, onChange }: { result: PincodeResult; onChange: () => void }) {
  if (result.status === "SERVICEABLE") {
    return (
      <div className="rounded-[2px] border border-steel-line bg-steel p-4">
        <div className="flex items-baseline justify-between gap-3">
          <p className="text-sm text-ivory">
            We deliver to <span className="font-medium">{result.areaName}</span>{" "}
            <Tabular className="text-ivory/72">{result.pincode}</Tabular>
          </p>
          <button
            type="button"
            onClick={onChange}
            className="shrink-0 text-xs text-ivory/58 underline underline-offset-4 transition-colors duration-150 hover:text-ivory"
          >
            Change
          </button>
        </div>

        <dl className="mt-3 space-y-1.5 text-sm">
          <div className="flex justify-between gap-4">
            <dt className="text-ivory/58">From</dt>
            <dd className="text-ivory/72">{result.hubName}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-ivory/58">Transit</dt>
            <dd className="text-ivory/72">
              <Tabular>{result.transitMinutes} min</Tabular> from the hub
            </dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-ivory/58">Next window</dt>
            <dd className="text-right text-ivory/72">
              {result.nextSlot === null ? (
                "No window open right now"
              ) : (
                <>
                  {result.nextSlot.label}
                  <span className="block text-xs text-ivory/58">Order by {result.nextSlot.cutoffLabel}</span>
                </>
              )}
            </dd>
          </div>
          {!result.codEnabled && (
            <div className="flex justify-between gap-4">
              <dt className="text-ivory/58">Payment</dt>
              <dd className="text-ivory/72">Prepaid only in this area</dd>
            </div>
          )}
        </dl>
      </div>
    );
  }

  return <NotServiceable result={result} onChange={onChange} />;
}

function NotServiceable({ result, onChange }: { result: PincodeResult & { status: "NOT_SERVICEABLE" }; onChange: () => void }) {
  const phoneId = useId();
  const errorId = useId();
  const [phone, setPhone] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [joined, setJoined] = useState(false);
  const [pending, startTransition] = useTransition();

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    startTransition(async () => {
      const response = await joinWaitlist({ pincode: result.pincode, phone });
      if (!response.ok) {
        setError(response.fieldErrors?.phone ?? response.error);
        return;
      }
      setError(null);
      setJoined(true);
    });
  };

  return (
    <div className="rounded-[2px] border border-steel-line bg-steel p-4">
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-sm text-ivory">
          {result.areaName !== null ? (
            <>
              We know <span className="font-medium">{result.areaName}</span>, but we do not deliver there yet.
            </>
          ) : (
            <>
              We do not deliver to <Tabular>{result.pincode}</Tabular> yet.
            </>
          )}
        </p>
        <button
          type="button"
          onClick={onChange}
          className="shrink-0 text-xs text-ivory/58 underline underline-offset-4 transition-colors duration-150 hover:text-ivory"
        >
          Change
        </button>
      </div>

      <p className="mt-2 text-sm text-ivory/58">
        Every product and every farm is still yours to read. Only delivery is limited, and only for now.
      </p>

      {joined ? (
        <p className="mt-3 text-sm text-ivory/72" role="status">
          We will message you when we reach <Tabular>{result.pincode}</Tabular>.
        </p>
      ) : (
        <form onSubmit={submit} noValidate className="mt-4">
          <Label htmlFor={phoneId}>Tell me when you get here</Label>
          <div className="mt-2 flex items-start gap-2">
            <Input
              id={phoneId}
              name="phone"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              placeholder="90000 01234"
              value={phone}
              invalid={error !== null}
              aria-describedby={error !== null ? errorId : undefined}
              onChange={(event) => {
                setPhone(event.target.value);
                if (error !== null) setError(null);
              }}
              className="max-w-44"
            />
            <Button type="submit" variant="secondary" disabled={pending}>
              {pending ? "Saving" : "Notify me"}
            </Button>
          </div>
          <FieldError id={errorId}>{error}</FieldError>
        </form>
      )}
    </div>
  );
}
