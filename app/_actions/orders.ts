"use server";

import type { ActionResult } from "@/app/_actions/quote";
import { getOrder, phoneMatches, type OrderView } from "@/lib/queries/order";
import { orderLookupSchema } from "@/lib/schemas/checkout";

/**
 * Order lookup for guests (CLAUDE.md §2: no accounts).
 *
 * The order number alone is not enough — it is printed on a box and readable by
 * anyone who sees it — so the phone number is the check. The failure message is the
 * same whether the number is wrong or the order does not exist, because a distinct
 * "no such order" would let someone enumerate order numbers.
 */
export async function lookupOrder(input: unknown): Promise<ActionResult<OrderView>> {
  const parsed = orderLookupSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "Check the order number and phone number, then try again." };
  }

  const order = await getOrder(parsed.data.orderNumber);
  if (!order || !phoneMatches(order.phone, parsed.data.phone)) {
    return { ok: false, error: "We could not find an order with those details." };
  }

  return { ok: true, data: order };
}
