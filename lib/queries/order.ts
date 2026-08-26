import "server-only";
import { z } from "zod";
import { db } from "@/lib/db";
import type { PricingBasis, Species } from "@/lib/generated/prisma/enums";

/**
 * Order reads.
 *
 * Nothing here joins to a live Product or CutOption. Every displayed value is the
 * snapshot taken when the order was placed (CLAUDE.md §4), so a price change next
 * week cannot rewrite what someone paid last week.
 */

/** The snapshot shape stored in OrderItem.cutSelections, validated on read so the
 *  Json column stays typed without an `any` escaping into the app. */
const cutSnapshotSchema = z.array(
  z.object({
    code: z.string(),
    group: z.string(),
    labelEn: z.string(),
    labelTa: z.string().nullable(),
    yieldFactorBps: z.number(),
    addOnPerKgPaise: z.number(),
    addOnPaise: z.number(),
  }),
);

export type CutSnapshot = z.infer<typeof cutSnapshotSchema>;

export type OrderItemView = {
  id: string;
  productSlug: string;
  nameEn: string;
  nameTa: string;
  species: Species;
  pricingBasis: PricingBasis;
  unitPricePaise: number;
  chosenG: number | null;
  quantityUnits: number | null;
  cuts: CutSnapshot;
  composedYieldBps: number | null;
  estimatedNetG: number | null;
  actualNetG: number | null;
  basePaise: number;
  addOnPaise: number;
  linePaise: number;
};

export type OrderView = {
  orderNumber: string;
  status: string;
  placedAt: Date;
  customerName: string;
  phone: string;
  addressLine1: string;
  addressLine2: string | null;
  landmark: string | null;
  pincode: string;
  areaName: string;
  hubName: string;
  slotStartsAt: Date;
  slotEndsAt: Date;
  subtotalPaise: number;
  deliveryFeePaise: number;
  taxPaise: number;
  weightAdjustmentPaise: number;
  totalPaise: number;
  paymentMethod: string;
  paymentRef: string | null;
  notes: string | null;
  items: OrderItemView[];
};

export async function getOrder(orderNumber: string): Promise<OrderView | null> {
  const order = await db.order.findUnique({
    where: { orderNumber: orderNumber.toUpperCase() },
    include: { items: true, hub: true, slot: true },
  });
  if (!order) return null;

  return {
    orderNumber: order.orderNumber,
    status: order.status,
    placedAt: order.placedAt,
    customerName: order.customerName,
    phone: order.phone,
    addressLine1: order.addressLine1,
    addressLine2: order.addressLine2,
    landmark: order.landmark,
    pincode: order.pincode,
    areaName: order.areaName,
    hubName: order.hub.name,
    slotStartsAt: order.slot.startsAt,
    slotEndsAt: order.slot.endsAt,
    subtotalPaise: order.subtotalPaise,
    deliveryFeePaise: order.deliveryFeePaise,
    taxPaise: order.taxPaise,
    weightAdjustmentPaise: order.weightAdjustmentPaise,
    totalPaise: order.totalPaise,
    paymentMethod: order.paymentMethod,
    paymentRef: order.paymentRef,
    notes: order.notes,
    items: order.items.map((item) => {
      const cuts = cutSnapshotSchema.safeParse(item.cutSelections);
      return {
        id: item.id,
        productSlug: item.productSlug,
        nameEn: item.productNameEn,
        nameTa: item.productNameTa,
        species: item.species,
        pricingBasis: item.pricingBasis,
        unitPricePaise: item.unitPricePaise,
        chosenG: item.chosenG,
        quantityUnits: item.quantityUnits,
        // A snapshot that fails to parse is a bug, not a reason to hide the order.
        cuts: cuts.success ? cuts.data : [],
        composedYieldBps: item.composedYieldBps,
        estimatedNetG: item.estimatedNetG,
        actualNetG: item.actualNetG,
        basePaise: item.basePaise,
        addOnPaise: item.addOnPaise,
        linePaise: item.linePaise,
      };
    }),
  };
}

/** Last four digits are enough to gate a guest order without asking for an account. */
export function phoneMatches(stored: string, supplied: string): boolean {
  const digits = (value: string) => value.replace(/\D/g, "").slice(-10);
  return digits(stored) === digits(supplied) && digits(supplied).length === 10;
}
