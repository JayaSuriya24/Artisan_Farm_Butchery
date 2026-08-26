"use server";

import { db } from "@/lib/db";
import { systemClock } from "@/lib/clock";
import { formatIstDate, formatIstTime } from "@/lib/time";
import { slotAvailability, type SlotLike } from "@/lib/slots";
import { pincodeLookupSchema, waitlistSchema } from "@/lib/schemas/pincode";
import type { ActionResult } from "@/app/_actions/quote";

/**
 * The pincode gate (CLAUDE.md §3.5).
 *
 * This blocks adding to the cart, never browsing. Someone in Coimbatore reads the
 * whole story and every product page and is told plainly that we do not deliver
 * there yet — blocking the front door on first paint is the fast-commerce pattern
 * the brief rejects.
 */

export type ServiceableArea = {
  status: "SERVICEABLE";
  pincode: string;
  areaName: string;
  hubName: string;
  transitMinutes: number;
  codEnabled: boolean;
  /** Null when every slot in the window is past its cutoff or full. */
  nextSlot: { label: string; cutoffLabel: string; remaining: number } | null;
};

export type UnservedArea = {
  status: "NOT_SERVICEABLE";
  pincode: string;
  /** Set when we know the area but do not deliver there yet, so the copy can say so. */
  areaName: string | null;
};

export type PincodeResult = ServiceableArea | UnservedArea;

export async function resolvePincode(input: unknown): Promise<ActionResult<PincodeResult>> {
  const parsed = pincodeLookupSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: "Enter a six-digit pincode.",
      fieldErrors: { pincode: parsed.error.issues[0]?.message ?? "Enter a six-digit pincode." },
    };
  }

  const { pincode } = parsed.data;
  const area = await db.pincodeArea.findUnique({ where: { pincode }, include: { hub: true } });

  if (!area || !area.isServiceable || !area.hub.isActive) {
    return {
      ok: true,
      data: { status: "NOT_SERVICEABLE", pincode, areaName: area?.areaName ?? null },
    };
  }

  const now = systemClock.now();
  const slots = await db.deliverySlot.findMany({
    where: { hubId: area.hubId, isActive: true, startsAt: { gt: now } },
    orderBy: { startsAt: "asc" },
    take: 12,
  });

  // The first slot a customer could actually take, not merely the next one on the
  // calendar — a full or past-cutoff slot is not an answer to "when can you deliver".
  let nextSlot: ServiceableArea["nextSlot"] = null;
  for (const slot of slots) {
    const availability = slotAvailability(slot as SlotLike, systemClock);
    if (availability.ok) {
      nextSlot = {
        label: `${formatIstDate(slot.startsAt)}, ${formatIstTime(slot.startsAt)} – ${formatIstTime(slot.endsAt)}`,
        cutoffLabel: `${formatIstDate(slot.cutoffAt)} at ${formatIstTime(slot.cutoffAt)}`,
        remaining: availability.remaining,
      };
      break;
    }
  }

  return {
    ok: true,
    data: {
      status: "SERVICEABLE",
      pincode,
      areaName: area.areaName,
      hubName: area.hub.name,
      transitMinutes: area.transitMinutes,
      codEnabled: area.codEnabled,
      nextSlot,
    },
  };
}

/**
 * Notify-me capture for areas we do not reach yet.
 *
 * CLAUDE.md §2 forbids a real SMS integration, so the intent is written to
 * NotificationEvent and logged. OQ-13: this reuses the existing table rather than
 * inventing a Waitlist model, since §5 forbids scope invention.
 */
export async function joinWaitlist(input: unknown): Promise<ActionResult<{ pincode: string }>> {
  const parsed = waitlistSchema.safeParse(input);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path[0];
      if (typeof key === "string") fieldErrors[key] = issue.message;
    }
    return { ok: false, error: "Check the details and try again.", fieldErrors };
  }

  const { pincode, phone } = parsed.data;

  const existing = await db.notificationEvent.findFirst({
    where: { type: "PINCODE_WAITLIST", pincode, phone },
  });
  if (existing) return { ok: true, data: { pincode } };

  await db.notificationEvent.create({
    data: {
      type: "PINCODE_WAITLIST",
      channel: "SMS",
      phone,
      pincode,
      payload: { pincode, source: "pincode-gate" },
      status: "LOGGED",
      loggedAt: systemClock.now(),
    },
  });

  console.info(`[notification] PINCODE_WAITLIST queued for ${phone} at ${pincode}`);
  return { ok: true, data: { pincode } };
}
