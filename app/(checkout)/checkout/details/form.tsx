"use client";

import { useEffect, useId, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { FieldError, Hint, Input, Label } from "@/components/ui/field";
import { saveCheckoutDraft, useCheckoutDraft } from "@/lib/checkout-draft";
import { contactSchema } from "@/lib/schemas/checkout";
import { useCartStore } from "@/stores/cart";
import { useLocationStore } from "@/stores/location";

/** Step one. Validated with the same schema the Server Action parses (§5). */
export function DetailsForm() {
  const router = useRouter();
  const draft = useCheckoutDraft();
  const lines = useCartStore((state) => state.lines);
  const cartHydrated = useCartStore((state) => state.hydrated);
  const location = useLocationStore((state) => state.result);

  const [values, setValues] = useState({
    customerName: "",
    phone: "",
    addressLine1: "",
    addressLine2: "",
    landmark: "",
    pincode: "",
    notes: "",
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const ids = {
    name: useId(),
    phone: useId(),
    line1: useId(),
    line2: useId(),
    landmark: useId(),
    pincode: useId(),
    notes: useId(),
  };

  // Prefill from the draft, then from the pincode the customer already gave us. No
  // point asking twice for something they typed into the gate.
  useEffect(() => {
    if (draft === null) return;
    setValues((current) => ({
      ...current,
      ...draft,
      pincode: draft.pincode ?? (location?.status === "SERVICEABLE" ? location.pincode : ""),
    }));
  }, [draft, location]);

  useEffect(() => {
    if (cartHydrated && lines.length === 0) router.replace("/shop");
  }, [cartHydrated, lines.length, router]);

  const set = (key: keyof typeof values) => (event: React.ChangeEvent<HTMLInputElement>) => {
    setValues((current) => ({ ...current, [key]: event.target.value }));
    setErrors((current) => {
      if (!(key in current)) return current;
      const next = { ...current };
      delete next[key];
      return next;
    });
  };

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const parsed = contactSchema.safeParse(values);
    if (!parsed.success) {
      const next: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0];
        if (typeof key === "string") next[key] = issue.message;
      }
      setErrors(next);
      return;
    }
    saveCheckoutDraft(parsed.data);
    router.push("/checkout/slot");
  };

  return (
    <form onSubmit={submit} noValidate className="space-y-5">
      <div>
        <Label htmlFor={ids.name}>Name for the delivery</Label>
        <div className="mt-2">
          <Input
            id={ids.name}
            value={values.customerName}
            onChange={set("customerName")}
            invalid={"customerName" in errors}
            autoComplete="name"
          />
        </div>
        <FieldError>{errors.customerName}</FieldError>
      </div>

      <div>
        <Label htmlFor={ids.phone}>Mobile number</Label>
        <div className="mt-2">
          <Input
            id={ids.phone}
            type="tel"
            inputMode="tel"
            value={values.phone}
            onChange={set("phone")}
            invalid={"phone" in errors}
            autoComplete="tel"
            placeholder="90000 01234"
          />
        </div>
        <FieldError>{errors.phone}</FieldError>
        <Hint>We use this to find your order later, and to message you on the morning.</Hint>
      </div>

      <div>
        <Label htmlFor={ids.line1}>Door number and street</Label>
        <div className="mt-2">
          <Input
            id={ids.line1}
            value={values.addressLine1}
            onChange={set("addressLine1")}
            invalid={"addressLine1" in errors}
            autoComplete="address-line1"
          />
        </div>
        <FieldError>{errors.addressLine1}</FieldError>
      </div>

      <div>
        <Label htmlFor={ids.line2}>Apartment or building</Label>
        <div className="mt-2">
          <Input id={ids.line2} value={values.addressLine2} onChange={set("addressLine2")} autoComplete="address-line2" />
        </div>
      </div>

      <div>
        <Label htmlFor={ids.landmark}>Landmark</Label>
        <div className="mt-2">
          <Input id={ids.landmark} value={values.landmark} onChange={set("landmark")} />
        </div>
        <Hint>Riders arrive before six. Anything that helps in the dark is worth writing.</Hint>
      </div>

      <div>
        <Label htmlFor={ids.pincode}>Pincode</Label>
        <div className="mt-2">
          <Input
            id={ids.pincode}
            inputMode="numeric"
            maxLength={6}
            value={values.pincode}
            onChange={set("pincode")}
            invalid={"pincode" in errors}
            autoComplete="postal-code"
            className="max-w-40"
          />
        </div>
        <FieldError>{errors.pincode}</FieldError>
      </div>

      <div>
        <Label htmlFor={ids.notes}>Anything the butchery should know</Label>
        <div className="mt-2">
          <Input id={ids.notes} value={values.notes} onChange={set("notes")} />
        </div>
      </div>

      <Button type="submit" size="lg">
        Choose a delivery window
      </Button>
    </form>
  );
}
