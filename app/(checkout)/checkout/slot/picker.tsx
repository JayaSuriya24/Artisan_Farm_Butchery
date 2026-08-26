"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { SlotPicker } from "@/components/butchery/slot-picker";
import { Button } from "@/components/ui/button";
import { useCheckoutDraft } from "@/lib/checkout-draft";
import { useCartStore } from "@/stores/cart";

/** Step two. The same SlotPicker the drawer uses — one component, one set of rules. */
export function CheckoutSlotStep() {
  const router = useRouter();
  const draft = useCheckoutDraft();
  const { lines, hydrated, reservation } = useCartStore();

  useEffect(() => {
    if (!hydrated || draft === null) return;
    if (lines.length === 0) router.replace("/shop");
    else if (draft.pincode === undefined) router.replace("/checkout/details");
  }, [hydrated, draft, lines.length, router]);

  if (draft === null || draft.pincode === undefined) {
    return <p className="text-ivory/72">Loading your details.</p>;
  }

  return (
    <>
      <SlotPicker pincode={draft.pincode} />
      <div className="mt-8 border-t border-steel-line pt-6">
        <Button size="lg" disabled={reservation === null} onClick={() => router.push("/checkout/payment")}>
          {reservation === null ? "Choose a window to continue" : "Continue to payment"}
        </Button>
      </div>
    </>
  );
}
