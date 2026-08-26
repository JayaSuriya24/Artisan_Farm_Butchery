import type { Metadata } from "next";
import { Steps } from "@/app/(checkout)/checkout/steps";
import { DetailsForm } from "./form";

export const metadata: Metadata = { title: "Delivery details" };

export default function DetailsPage() {
  return (
    <>
      <Steps current={1} />
      <h1 className="display text-3xl text-ivory">Where are we delivering?</h1>
      <p className="mt-2 text-ivory/72">No account needed. Your order number and this phone number are how you find it again.</p>
      <div className="mt-8">
        <DetailsForm />
      </div>
    </>
  );
}
