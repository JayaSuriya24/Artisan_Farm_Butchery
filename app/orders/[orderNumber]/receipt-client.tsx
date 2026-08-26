"use client";

import { OrderReceipt } from "@/components/butchery/order-receipt";
import type { OrderView } from "@/lib/queries/order";

/** The receipt is a Server Component; this is the thin client wrapper the lookup
 *  form needs once it has an order in hand. */
export function OrderReceiptClient({ order }: { order: OrderView }) {
  return <OrderReceipt order={order} />;
}
