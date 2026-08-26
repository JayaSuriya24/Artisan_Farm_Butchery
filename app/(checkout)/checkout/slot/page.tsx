import type { Metadata } from "next";
import { Steps } from "@/app/(checkout)/checkout/steps";
import { CheckoutSlotStep } from "./picker";

export const metadata: Metadata = { title: "Delivery window" };

export default function SlotPage() {
  return (
    <>
      <Steps current={2} />
      <h1 className="display text-3xl text-ivory">When should we arrive?</h1>
      <p className="mt-2 text-ivory/72">
        We deliver in the morning only, so the cold chain is never longer than it has to be. Choosing a window holds it
        for ten minutes.
      </p>
      <div className="mt-8">
        <CheckoutSlotStep />
      </div>
    </>
  );
}
