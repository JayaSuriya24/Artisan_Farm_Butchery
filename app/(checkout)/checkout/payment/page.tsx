import type { Metadata } from "next";
import { Steps } from "@/app/(checkout)/checkout/steps";
import { PaymentForm } from "./form";

export const metadata: Metadata = { title: "Payment" };

export default function PaymentPage() {
  return (
    <>
      <Steps current={3} />
      <h1 className="display text-3xl text-ivory">Confirm and pay</h1>
      <div className="mt-8">
        <PaymentForm />
      </div>
    </>
  );
}
