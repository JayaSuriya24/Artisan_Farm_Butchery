import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { OrderReceipt } from "@/components/butchery/order-receipt";
import { getOrder } from "@/lib/queries/order";
import { isOrderNumber } from "@/lib/order-number";
import { OrderLookup } from "./lookup";

type Params = Promise<{ orderNumber: string }>;
type Search = Promise<Record<string, string | string[] | undefined>>;

export const metadata: Metadata = { title: "Your order", robots: { index: false, follow: false } };

/**
 * The confirmation page, and the same page later.
 *
 * Straight after checkout (?placed=1) the receipt is shown directly. Arriving cold,
 * the phone number gates it — an order number is printed on a box and is not a secret.
 */
export default async function OrderPage({ params, searchParams }: { params: Params; searchParams: Search }) {
  const { orderNumber } = await params;
  const search = await searchParams;
  if (!isOrderNumber(orderNumber)) notFound();

  const justPlaced = search.placed === "1";
  const order = justPlaced ? await getOrder(orderNumber) : null;
  if (justPlaced && order === null) notFound();

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6 lg:py-14">
      {order !== null ? (
        <>
          <h1 className="display text-3xl text-ivory sm:text-4xl">That is with the butchery.</h1>
          <p className="mt-3 max-w-prose text-ivory/72">
            We have sent a message to {order.phone}. Keep the order number — with your mobile number it is how you find
            this page again.
          </p>
          <div className="mt-8">
            <OrderReceipt order={order} />
          </div>
        </>
      ) : (
        <>
          <h1 className="display text-3xl text-ivory sm:text-4xl">Find your order</h1>
          <div className="mt-8">
            <OrderLookup orderNumber={orderNumber.toUpperCase()} />
          </div>
        </>
      )}

      <p className="mt-8">
        <Link href="/shop" className="text-sm text-ivory/72 underline underline-offset-4 hover:text-ivory">
          Back to the range
        </Link>
      </p>
    </div>
  );
}
