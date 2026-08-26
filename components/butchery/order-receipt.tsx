import { Tabular } from "@/components/ui/tabular";
import { Tamil } from "@/components/ui/tamil";
import { formatGrams, formatPaise, formatPaiseSigned } from "@/lib/money";
import type { OrderView } from "@/lib/queries/order";
import { formatIstDate, formatIstTime } from "@/lib/time";
import { WEIGHT_TOLERANCE_BPS } from "@/lib/yield";

const STATUS_COPY: Record<string, string> = {
  PENDING_PAYMENT: "Waiting for payment",
  CONFIRMED: "Confirmed. The butchery has your order.",
  IN_BUTCHERY: "Being cut this morning",
  OUT_FOR_DELIVERY: "With the rider",
  DELIVERED: "Delivered",
  CANCELLED: "Cancelled",
};

const PAYMENT_COPY: Record<string, string> = {
  UPI: "UPI",
  CARD: "Card",
  NETBANKING: "Net banking",
  COD: "Cash on delivery",
};

/**
 * The receipt, on kraft — the same paper the batch passport uses, because a receipt
 * and a tag are the two things a butcher hands you.
 */
export function OrderReceipt({ order }: { order: OrderView }) {
  return (
    <div className="bg-kraft p-6 text-[color:var(--ink-on-kraft)] sm:p-8">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b-2 border-[color:var(--color-kraft-ink)] pb-4">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-[color:var(--ink-on-kraft-quiet)]">
            Order
          </p>
          <p className="mt-0.5 text-2xl leading-none">
            <Tabular>{order.orderNumber}</Tabular>
          </p>
        </div>
        <div className="text-right">
          <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-[color:var(--ink-on-kraft-quiet)]">
            Placed
          </p>
          <p className="mt-0.5 text-sm">
            <Tabular>
              {formatIstDate(order.placedAt)}, {formatIstTime(order.placedAt)}
            </Tabular>
          </p>
        </div>
      </div>

      <p className="mt-4 text-sm font-medium">{STATUS_COPY[order.status] ?? order.status}</p>

      <div className="mt-5 grid gap-5 sm:grid-cols-2">
        <div>
          <h2 className="text-[11px] font-medium uppercase tracking-[0.08em] text-[color:var(--ink-on-kraft-quiet)]">
            Delivery window
          </h2>
          <p className="mt-1 text-sm">
            <Tabular>{formatIstDate(order.slotStartsAt)}</Tabular>
            <br />
            <Tabular>
              {formatIstTime(order.slotStartsAt)} – {formatIstTime(order.slotEndsAt)}
            </Tabular>
          </p>
          <p className="mt-1 text-sm text-[color:var(--ink-on-kraft-quiet)]">From {order.hubName}</p>
        </div>

        <div>
          <h2 className="text-[11px] font-medium uppercase tracking-[0.08em] text-[color:var(--ink-on-kraft-quiet)]">
            Delivering to
          </h2>
          <p className="mt-1 text-sm">
            {order.customerName}
            <br />
            {order.addressLine1}
            {order.addressLine2 !== null && (
              <>
                <br />
                {order.addressLine2}
              </>
            )}
            {order.landmark !== null && (
              <>
                <br />
                <span className="text-[color:var(--ink-on-kraft-quiet)]">{order.landmark}</span>
              </>
            )}
            <br />
            {order.areaName} <Tabular>{order.pincode}</Tabular>
          </p>
        </div>
      </div>

      <h2 className="mt-6 border-t border-[color:var(--color-kraft-shade)] pt-4 text-[11px] font-medium uppercase tracking-[0.08em] text-[color:var(--ink-on-kraft-quiet)]">
        What we are cutting
      </h2>

      <ul className="mt-2 divide-y divide-[color:var(--color-kraft-shade)]">
        {order.items.map((item) => (
          <li key={item.id} className="py-3">
            <div className="flex items-baseline justify-between gap-4">
              <div className="min-w-0">
                <p className="text-sm font-medium">{item.nameEn}</p>
                <Tamil className="block text-[color:var(--ink-on-kraft-quiet)]">{item.nameTa}</Tamil>
              </div>
              <Tabular className="shrink-0 text-sm font-medium">{formatPaise(item.linePaise)}</Tabular>
            </div>

            {item.cuts.length > 0 && (
              <p className="mt-1 text-xs text-[color:var(--ink-on-kraft-quiet)]">
                {item.cuts.map((cut) => cut.labelEn).join(" · ")}
              </p>
            )}

            <dl className="mt-2 space-y-0.5 text-xs text-[color:var(--ink-on-kraft-quiet)]">
              {item.chosenG !== null && item.estimatedNetG !== null ? (
                <>
                  <div className="flex justify-between gap-4">
                    <dt>You paid for</dt>
                    <dd>
                      <Tabular>{formatGrams(item.chosenG)}</Tabular> at{" "}
                      <Tabular>{formatPaise(item.unitPricePaise)}</Tabular>/kg
                    </dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt>{item.actualNetG === null ? "You receive approx." : "You received"}</dt>
                    <dd>
                      <Tabular>{formatGrams(item.actualNetG ?? item.estimatedNetG)}</Tabular>
                    </dd>
                  </div>
                </>
              ) : (
                <div className="flex justify-between gap-4">
                  <dt>Quantity</dt>
                  <dd>
                    <Tabular>{item.quantityUnits}</Tabular> at{" "}
                    <Tabular>{formatPaise(item.unitPricePaise)}</Tabular> each
                  </dd>
                </div>
              )}
              {item.addOnPaise > 0 && (
                <div className="flex justify-between gap-4">
                  <dt>Including add-ons</dt>
                  <dd>
                    <Tabular>{formatPaise(item.addOnPaise)}</Tabular>
                  </dd>
                </div>
              )}
            </dl>
          </li>
        ))}
      </ul>

      <dl className="mt-4 space-y-1 border-t-2 border-[color:var(--color-kraft-ink)] pt-4 text-sm">
        <div className="flex justify-between gap-4">
          <dt className="text-[color:var(--ink-on-kraft-quiet)]">Subtotal</dt>
          <dd>
            <Tabular>{formatPaise(order.subtotalPaise)}</Tabular>
          </dd>
        </div>
        <div className="flex justify-between gap-4">
          <dt className="text-[color:var(--ink-on-kraft-quiet)]">Delivery</dt>
          <dd>{order.deliveryFeePaise === 0 ? "Included" : <Tabular>{formatPaise(order.deliveryFeePaise)}</Tabular>}</dd>
        </div>

        {/* Built and displayed now even though nothing populates actualNetG yet (§3.2). */}
        {order.weightAdjustmentPaise !== 0 && (
          <div className="flex justify-between gap-4">
            <dt className="text-[color:var(--ink-on-kraft-quiet)]">
              Weight adjustment
              <span className="block text-xs">Beyond the ±{WEIGHT_TOLERANCE_BPS / 100}% we quote to</span>
            </dt>
            <dd>
              <Tabular>{formatPaiseSigned(order.weightAdjustmentPaise)}</Tabular>
            </dd>
          </div>
        )}

        <div className="flex justify-between gap-4 border-t border-[color:var(--color-kraft-shade)] pt-2 text-base font-medium">
          <dt>Total</dt>
          <dd>
            <Tabular>{formatPaise(order.totalPaise)}</Tabular>
          </dd>
        </div>
        <div className="flex justify-between gap-4 text-xs text-[color:var(--ink-on-kraft-quiet)]">
          <dt>Paid by</dt>
          <dd>
            {PAYMENT_COPY[order.paymentMethod] ?? order.paymentMethod}
            {order.paymentRef !== null && (
              <>
                {" · "}
                <Tabular>{order.paymentRef}</Tabular>
              </>
            )}
          </dd>
        </div>
      </dl>

      {order.notes !== null && (
        <p className="mt-4 border-t border-[color:var(--color-kraft-shade)] pt-3 text-xs text-[color:var(--ink-on-kraft-quiet)]">
          Your note: {order.notes}
        </p>
      )}
    </div>
  );
}
