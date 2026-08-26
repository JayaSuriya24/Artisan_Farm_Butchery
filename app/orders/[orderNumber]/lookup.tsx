"use client";

import { useId, useState, useTransition } from "react";
import { lookupOrder } from "@/app/_actions/orders";
import { OrderReceiptClient } from "./receipt-client";
import { Button } from "@/components/ui/button";
import { FieldError, Input, Label } from "@/components/ui/field";
import type { OrderView } from "@/lib/queries/order";
import { Tabular } from "@/components/ui/tabular";

/**
 * Reaching an order later needs the phone number as a check (§7). Straight after
 * checkout the confirmation is shown without this, because the customer just typed
 * everything in — asking again on the same page would be theatre.
 */
export function OrderLookup({ orderNumber }: { orderNumber: string }) {
  const phoneId = useId();
  const [phone, setPhone] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [order, setOrder] = useState<OrderView | null>(null);
  const [pending, startTransition] = useTransition();

  if (order !== null) return <OrderReceiptClient order={order} />;

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        startTransition(async () => {
          const response = await lookupOrder({ orderNumber, phone });
          if (!response.ok) {
            setError(response.error);
            return;
          }
          setError(null);
          setOrder(response.data);
        });
      }}
      noValidate
      className="max-w-md"
    >
      <p className="text-ivory/72">
        Order <Tabular className="text-ivory">{orderNumber}</Tabular>. Enter the mobile number on the order to see it.
      </p>
      <div className="mt-5">
        <Label htmlFor={phoneId}>Mobile number</Label>
        <div className="mt-2 flex items-start gap-2">
          <Input
            id={phoneId}
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            placeholder="90000 01234"
            value={phone}
            invalid={error !== null}
            onChange={(event) => {
              setPhone(event.target.value);
              if (error !== null) setError(null);
            }}
            className="max-w-44"
          />
          <Button type="submit" disabled={pending}>
            {pending ? "Checking" : "Show order"}
          </Button>
        </div>
        <FieldError>{error}</FieldError>
      </div>
    </form>
  );
}
