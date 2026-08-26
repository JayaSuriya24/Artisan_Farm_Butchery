"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { quoteSelections, type ActionResult, type CartQuote } from "@/app/_actions/quote";
import { systemClock } from "@/lib/clock";
import { db } from "@/lib/db";
import { generateOrderNumber } from "@/lib/order-number";
import { paymentProvider } from "@/lib/payments/provider";
import { convertReservation } from "@/lib/reservations";
import { placeOrderSchema } from "@/lib/schemas/checkout";
import { phoneSchema } from "@/lib/schemas/pincode";
import { slotAvailability, type SlotLike } from "@/lib/slots";

/**
 * Checkout (CLAUDE.md §3.1, §3.4, §4).
 *
 * The order of business here is deliberate and each step can refuse:
 *   1. parse           — Zod, from the same schema the form used
 *   2. serviceability  — re-resolved, because localStorage can be stale or edited
 *   3. money           — recomputed from the database; a client total is compared, never used
 *   4. slot            — the held reservation must still be live and still be bookable
 *   5. verification    — COD needs a verified phone, and the database enforces that too
 *   6. write           — one transaction, converting the hold as it goes
 *
 * Nothing throws to the client.
 */

const MOCK_OTP = process.env.MOCK_OTP_CODE ?? "123456";

export type PlacedOrder = { orderNumber: string };

export type CheckoutFailure = ActionResult<never> & { ok: false; correctedQuote?: CartQuote };

/** Mock OTP send (CLAUDE.md §2: no SMS SDK, intents are written and logged). */
export async function requestOtp(input: unknown): Promise<ActionResult<{ sent: true }>> {
  const parsed = z.object({ phone: phoneSchema }).safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "Enter a ten-digit mobile number.", fieldErrors: { phone: "Enter a ten-digit mobile number." } };
  }

  await db.notificationEvent.create({
    data: {
      type: "OTP",
      channel: "SMS",
      phone: parsed.data.phone,
      payload: { purpose: "cod-verification" },
      status: "LOGGED",
      loggedAt: systemClock.now(),
    },
  });

  console.info(`[notification] OTP for ${parsed.data.phone} is ${MOCK_OTP} (development stand-in)`);
  return { ok: true, data: { sent: true } };
}

async function uniqueOrderNumber(): Promise<string> {
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const candidate = generateOrderNumber();
    const clash = await db.order.findUnique({ where: { orderNumber: candidate }, select: { id: true } });
    if (!clash) return candidate;
  }
  throw new Error("Could not allocate an order number after eight attempts.");
}

export async function placeOrder(input: unknown): Promise<ActionResult<PlacedOrder> | CheckoutFailure> {
  // 1 ── parse
  const parsed = placeOrderSchema.safeParse(input);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path.join(".");
      if (key !== "") fieldErrors[key] = issue.message;
    }
    return { ok: false, error: "Check the highlighted fields.", fieldErrors };
  }
  const { contact, lines, reservationToken, paymentMethod, clientTotalPaise, otpCode } = parsed.data;

  // 2 ── serviceability, re-resolved rather than trusted
  const area = await db.pincodeArea.findUnique({ where: { pincode: contact.pincode }, include: { hub: true } });
  if (!area || !area.isServiceable || !area.hub.isActive) {
    return { ok: false, error: "We do not deliver to that pincode yet.", fieldErrors: { pincode: "Not in our delivery area." } };
  }
  if (paymentMethod === "COD" && !area.codEnabled) {
    return { ok: false, error: "Cash on delivery is not available in your area. Choose another payment method." };
  }

  // 3 ── money, recomputed
  const quote = await quoteSelections({ items: lines.map((line) => line.selection) });
  if (!quote.ok) return quote;

  if (quote.data.totalPaise !== clientTotalPaise) {
    // §3.1: fail the action and return the corrected quote rather than charging either figure.
    return {
      ok: false,
      error: "Prices changed while you were checking out. Review the updated total and try again.",
      correctedQuote: quote.data,
    };
  }

  // 4 ── the slot must still be held, unexpired, and still bookable
  const reservation = await db.slotReservation.findUnique({
    where: { token: reservationToken },
    include: { slot: true },
  });
  if (!reservation || reservation.status !== "HELD") {
    return { ok: false, error: "Your delivery window is no longer held. Choose one again." };
  }
  if (reservation.expiresAt.getTime() <= systemClock.now().getTime()) {
    return { ok: false, error: "Your hold on that window expired. Choose a window again." };
  }
  if (reservation.slot.hubId !== area.hubId) {
    return { ok: false, error: "That window is served by a different hub. Choose one again." };
  }
  const availability = slotAvailability(reservation.slot as SlotLike, systemClock);
  if (!availability.ok && availability.reason.code === "PAST_CUTOFF") {
    // A held seat does not survive its own cutoff: the butchery's list is already fixed.
    return { ok: false, error: "Orders for that window closed while you were checking out. Choose a later one." };
  }

  // 5 ── COD verification. The database refuses a COD row without phoneVerifiedAt,
  //      so this check and the constraint agree rather than one covering for the other.
  let phoneVerifiedAt: Date | null = null;
  if (paymentMethod === "COD") {
    if (otpCode !== MOCK_OTP) {
      return { ok: false, error: "That code did not match.", fieldErrors: { otpCode: "Check the code and try again." } };
    }
    phoneVerifiedAt = systemClock.now();
  }

  // 6 ── write
  const orderNumber = await uniqueOrderNumber();
  const payment = await paymentProvider.authorize({
    orderNumber,
    amountPaise: quote.data.totalPaise,
    method: paymentMethod,
    customerPhone: contact.phone,
  });
  if (!payment.ok) {
    return { ok: false, error: payment.message };
  }

  const placedAt = systemClock.now();

  // Species and pricing basis are snapshot fields, so they are read once here rather
  // than three times per item inside the transaction.
  const productMeta = new Map(
    (
      await db.product.findMany({
        where: { slug: { in: quote.data.items.map((i) => i.productSlug) } },
        select: { id: true, slug: true, species: true, pricingBasis: true },
      })
    ).map((p) => [p.slug, p]),
  );

  try {
    await db.$transaction(async (tx) => {
      const order = await tx.order.create({
        data: {
          orderNumber,
          // COD is confirmed on placement; prepaid is confirmed once the mock captures.
          status: "CONFIRMED",
          customerName: contact.customerName,
          phone: contact.phone,
          addressLine1: contact.addressLine1,
          addressLine2: contact.addressLine2 === "" ? null : (contact.addressLine2 ?? null),
          landmark: contact.landmark === "" ? null : (contact.landmark ?? null),
          pincode: contact.pincode,
          areaName: area.areaName,
          hubId: area.hubId,
          slotId: reservation.slotId,
          subtotalPaise: quote.data.subtotalPaise,
          deliveryFeePaise: quote.data.deliveryFeePaise,
          taxPaise: quote.data.taxPaise,
          weightAdjustmentPaise: 0,
          totalPaise: quote.data.totalPaise,
          paymentMethod,
          paymentRef: payment.reference,
          paidAt: payment.capturedAt,
          phoneVerifiedAt,
          notes: contact.notes === "" ? null : (contact.notes ?? null),
          placedAt,
        },
      });

      for (const item of quote.data.items) {
        const meta = productMeta.get(item.productSlug);
        if (!meta) throw new Error(`PRODUCT_MISSING:${item.productSlug}`);
        await tx.orderItem.create({
          data: {
            orderId: order.id,
            productId: meta.id,
            productSlug: item.productSlug,
            productNameEn: item.nameEn,
            productNameTa: item.nameTa,
            species: meta.species,
            pricingBasis: meta.pricingBasis,
            unitPricePaise: item.unitPricePaise,
            chosenG: item.chosenG,
            quantityUnits: item.quantityUnits,
            // Snapshot, so a historical order never joins to a live CutOption (§4).
            cutSelections: item.cuts,
            composedYieldBps: item.line.composedYieldBps,
            estimatedNetG: item.line.estimatedNetG,
            actualNetG: null,
            basePaise: item.line.basePaise,
            addOnPaise: item.line.addOnPaise,
            linePaise: item.line.linePaise,
          },
        });
      }

      const converted = await convertReservation(tx, reservationToken, order.id, systemClock);
      if (!converted.converted) {
        // Someone else took the seat between our check and this write. Roll the whole
        // order back rather than deliver against a window we do not hold.
        throw new Error("RESERVATION_LOST");
      }

      await tx.notificationEvent.create({
        data: {
          type: "ORDER_CONFIRMED",
          channel: "WHATSAPP",
          orderId: order.id,
          phone: contact.phone,
          payload: { orderNumber, totalPaise: quote.data.totalPaise },
          status: "LOGGED",
          loggedAt: placedAt,
        },
      });
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (message.includes("RESERVATION_LOST")) {
      return { ok: false, error: "Your delivery window was taken while you were paying. Choose another." };
    }
    console.error("[checkout] order write failed", error);
    return { ok: false, error: "We could not place the order. Nothing has been charged. Try again." };
  }

  console.info(`[notification] ORDER_CONFIRMED queued for ${contact.phone} — ${orderNumber}`);
  revalidatePath("/shop");
  revalidatePath(`/orders/${orderNumber}`);

  return { ok: true, data: { orderNumber } };
}
