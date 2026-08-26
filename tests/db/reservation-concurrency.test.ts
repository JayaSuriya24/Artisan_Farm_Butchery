/**
 * CLAUDE.md §3.4: "Write a test that fires 50 concurrent reservations at a
 * 40-capacity slot and asserts exactly 40 succeed."
 *
 * This runs against a real Postgres, on an isolated database, because the guarantee
 * under test is a row-lock behaviour. An in-memory or SQLite stand-in would pass this
 * file while proving nothing about production.
 */
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { fixedClock } from "../../lib/clock.js";
import {
  convertReservation,
  expireReservations,
  releaseReservation,
  reserveSlot,
  RESERVATION_TTL_MS,
} from "../../lib/reservations.js";
import { cutoffFor, opensAtFor, windowFor } from "../../lib/slots.js";
import { istDateAsUtcMidnight } from "../../lib/time.js";
import { makeTestClient, TEST_DATABASE_URL } from "../setup/test-db.js";

const SERVICE_DATE = { year: 2026, month: 8, day: 27 }; // a Thursday
const CAPACITY = 40;
const ATTEMPTS = 50;

// 09:00 UTC on the 26th is well inside the booking window and before the 15:30 UTC cutoff.
const DURING_BOOKING = "2026-08-26T09:00:00Z";

const describeDb = TEST_DATABASE_URL ? describe : describe.skip;

describeDb("slot reservations under concurrency", () => {
  const db = makeTestClient();
  let hubId = "";
  let slotId = "";

  afterAll(async () => {
    await db.$disconnect();
  });

  beforeEach(async () => {
    // Isolated fixtures, torn down and rebuilt per test so occupancy never leaks
    // between cases. This is the test database, not the dev one.
    await resetFixtures(db);

    const hub = await db.hub.create({
      data: { code: "TEST_HUB", name: "Test Hub", addressLine: "1 Test Street", standardCapacity: CAPACITY },
    });
    hubId = hub.id;

    const window = windowFor("STANDARD_EARLY", SERVICE_DATE);
    const slot = await db.deliverySlot.create({
      data: {
        hubId,
        kind: "STANDARD_EARLY",
        serviceDate: istDateAsUtcMidnight(SERVICE_DATE),
        startsAt: window.startsAt,
        endsAt: window.endsAt,
        cutoffAt: cutoffFor("STANDARD_EARLY", SERVICE_DATE),
        opensAt: opensAtFor("STANDARD_EARLY", SERVICE_DATE),
        capacity: CAPACITY,
        reservedCount: 0,
      },
    });
    slotId = slot.id;
  });

  it("lets exactly 40 of 50 concurrent reservations through", async () => {
    const clock = fixedClock(DURING_BOOKING);

    const outcomes = await Promise.all(
      Array.from({ length: ATTEMPTS }, (_, i) =>
        reserveSlot(db, { slotId, pincode: "600020", token: `race-${i}` }, clock),
      ),
    );

    const succeeded = outcomes.filter((o) => o.ok);
    const failed = outcomes.filter((o) => !o.ok);

    expect(succeeded).toHaveLength(CAPACITY);
    expect(failed).toHaveLength(ATTEMPTS - CAPACITY);
    expect(failed.every((o) => !o.ok && o.reason === "FULL")).toBe(true);

    // The counter and the reservation rows must agree with each other, not just with
    // the expected number — a passing count with 41 rows would be the real bug.
    const slot = await db.deliverySlot.findUniqueOrThrow({ where: { id: slotId } });
    expect(slot.reservedCount).toBe(CAPACITY);

    const held = await db.slotReservation.count({ where: { slotId, status: "HELD" } });
    expect(held).toBe(CAPACITY);

    const tokens = new Set(succeeded.map((o) => (o.ok ? o.token : "")));
    expect(tokens.size).toBe(CAPACITY);
  });

  it("never oversells even when the batch is far larger than the capacity", async () => {
    const clock = fixedClock(DURING_BOOKING);
    const outcomes = await Promise.all(
      Array.from({ length: 200 }, (_, i) => reserveSlot(db, { slotId, pincode: "600020", token: `flood-${i}` }, clock)),
    );
    expect(outcomes.filter((o) => o.ok)).toHaveLength(CAPACITY);
    expect((await db.deliverySlot.findUniqueOrThrow({ where: { id: slotId } })).reservedCount).toBe(CAPACITY);
  });

  it("rejects a slot past its cutoff server-side, not merely in the UI", async () => {
    const afterCutoff = fixedClock("2026-08-26T16:00:00Z");
    const outcome = await reserveSlot(db, { slotId, pincode: "600020" }, afterCutoff);
    expect(outcome).toEqual({ ok: false, reason: "PAST_CUTOFF" });
    expect((await db.deliverySlot.findUniqueOrThrow({ where: { id: slotId } })).reservedCount).toBe(0);
  });

  it("rejects a slot that has not opened for booking", async () => {
    const beforeOpen = fixedClock("2026-08-19T00:00:00Z");
    const outcome = await reserveSlot(db, { slotId, pincode: "600020" }, beforeOpen);
    expect(outcome).toEqual({ ok: false, reason: "NOT_YET_OPEN" });
  });

  it("rejects an inactive slot", async () => {
    await db.deliverySlot.update({ where: { id: slotId }, data: { isActive: false } });
    const outcome = await reserveSlot(db, { slotId, pincode: "600020" }, fixedClock(DURING_BOOKING));
    expect(outcome).toEqual({ ok: false, reason: "INACTIVE" });
  });

  it("reports a missing slot rather than throwing", async () => {
    const outcome = await reserveSlot(db, { slotId: "does-not-exist", pincode: "600020" }, fixedClock(DURING_BOOKING));
    expect(outcome).toEqual({ ok: false, reason: "NOT_FOUND" });
  });
});

describeDb("reservation lifecycle", () => {
  const db = makeTestClient();
  let slotId = "";

  afterAll(async () => {
    await db.$disconnect();
  });

  beforeEach(async () => {
    await resetFixtures(db);

    const hub = await db.hub.create({
      data: { code: "TEST_HUB", name: "Test Hub", addressLine: "1 Test Street", standardCapacity: CAPACITY },
    });
    const window = windowFor("STANDARD_EARLY", SERVICE_DATE);
    const slot = await db.deliverySlot.create({
      data: {
        hubId: hub.id,
        kind: "STANDARD_EARLY",
        serviceDate: istDateAsUtcMidnight(SERVICE_DATE),
        startsAt: window.startsAt,
        endsAt: window.endsAt,
        cutoffAt: cutoffFor("STANDARD_EARLY", SERVICE_DATE),
        opensAt: opensAtFor("STANDARD_EARLY", SERVICE_DATE),
        capacity: CAPACITY,
        reservedCount: 0,
      },
    });
    slotId = slot.id;
  });

  it("holds a reservation for ten minutes", async () => {
    const clock = fixedClock(DURING_BOOKING);
    const outcome = await reserveSlot(db, { slotId, pincode: "600020" }, clock);
    expect(outcome.ok).toBe(true);
    if (outcome.ok) {
      expect(outcome.expiresAt.getTime() - clock.now().getTime()).toBe(RESERVATION_TTL_MS);
      expect(RESERVATION_TTL_MS).toBe(600_000);
    }
  });

  it("gives the seat back when a hold expires", async () => {
    const held = fixedClock(DURING_BOOKING);
    await Promise.all(
      Array.from({ length: CAPACITY }, (_, i) => reserveSlot(db, { slotId, pincode: "600020", token: `exp-${i}` }, held)),
    );
    expect((await db.deliverySlot.findUniqueOrThrow({ where: { id: slotId } })).reservedCount).toBe(CAPACITY);

    // A full slot refuses one more, as it should.
    expect(await reserveSlot(db, { slotId, pincode: "600020" }, held)).toMatchObject({ reason: "FULL" });

    const elevenMinutesLater = fixedClock(new Date(held.now().getTime() + 11 * 60_000));
    const swept = await expireReservations(db, elevenMinutesLater);
    expect(swept.expired).toBe(CAPACITY);
    expect((await db.deliverySlot.findUniqueOrThrow({ where: { id: slotId } })).reservedCount).toBe(0);

    // And the freed capacity is genuinely bookable again.
    expect((await reserveSlot(db, { slotId, pincode: "600020" }, elevenMinutesLater)).ok).toBe(true);
  });

  it("does not expire a hold that is still inside its window", async () => {
    const clock = fixedClock(DURING_BOOKING);
    await reserveSlot(db, { slotId, pincode: "600020", token: "fresh" }, clock);
    const swept = await expireReservations(db, fixedClock(new Date(clock.now().getTime() + 9 * 60_000)));
    expect(swept.expired).toBe(0);
    expect((await db.deliverySlot.findUniqueOrThrow({ where: { id: slotId } })).reservedCount).toBe(1);
  });

  it("releases a hold and returns the seat exactly once", async () => {
    const clock = fixedClock(DURING_BOOKING);
    await reserveSlot(db, { slotId, pincode: "600020", token: "rel" }, clock);

    expect(await releaseReservation(db, "rel", clock)).toEqual({ released: true });
    expect((await db.deliverySlot.findUniqueOrThrow({ where: { id: slotId } })).reservedCount).toBe(0);

    // A second release must not decrement again.
    expect(await releaseReservation(db, "rel", clock)).toEqual({ released: false });
    expect((await db.deliverySlot.findUniqueOrThrow({ where: { id: slotId } })).reservedCount).toBe(0);
  });

  it("converts a hold into an order without touching the capacity count", async () => {
    const clock = fixedClock(DURING_BOOKING);
    await reserveSlot(db, { slotId, pincode: "600020", token: "conv" }, clock);

    const order = await makeOrder(db, slotId);
    expect(await convertReservation(db, "conv", order.id, clock)).toEqual({ converted: true });

    const slot = await db.deliverySlot.findUniqueOrThrow({ where: { id: slotId } });
    expect(slot.reservedCount).toBe(1);

    const reservation = await db.slotReservation.findUniqueOrThrow({ where: { token: "conv" } });
    expect(reservation.status).toBe("CONVERTED");
    expect(reservation.orderId).toBe(order.id);
  });

  it("refuses to convert a hold that has already expired", async () => {
    const clock = fixedClock(DURING_BOOKING);
    await reserveSlot(db, { slotId, pincode: "600020", token: "stale" }, clock);
    const order = await makeOrder(db, slotId);

    const tooLate = fixedClock(new Date(clock.now().getTime() + 11 * 60_000));
    expect(await convertReservation(db, "stale", order.id, tooLate)).toEqual({ converted: false });
  });

  it("refuses to release a hold that was already converted", async () => {
    const clock = fixedClock(DURING_BOOKING);
    await reserveSlot(db, { slotId, pincode: "600020", token: "locked" }, clock);
    const order = await makeOrder(db, slotId);
    await convertReservation(db, "locked", order.id, clock);

    expect(await releaseReservation(db, "locked", clock)).toEqual({ released: false });
    expect((await db.deliverySlot.findUniqueOrThrow({ where: { id: slotId } })).reservedCount).toBe(1);
  });
});

/**
 * Tear down in dependency order. Orders hold a slot, so they must go before the slots
 * do — the FK is Restrict on purpose, and a test that worked around it by cascading
 * would be testing a schema we do not have.
 */
async function resetFixtures(db: ReturnType<typeof makeTestClient>) {
  await db.notificationEvent.deleteMany({});
  await db.slotReservation.deleteMany({});
  await db.orderItem.deleteMany({});
  await db.order.deleteMany({});
  await db.deliverySlot.deleteMany({});
  await db.pincodeArea.deleteMany({});
  await db.hub.deleteMany({});
}

async function makeOrder(db: ReturnType<typeof makeTestClient>, slotId: string) {
  const slot = await db.deliverySlot.findUniqueOrThrow({ where: { id: slotId } });
  return db.order.create({
    data: {
      orderNumber: `AFB-TEST-${String(Math.floor(Number(process.hrtime.bigint() % 10000n))).padStart(4, "0")}`,
      customerName: "Test Customer",
      phone: "+919000009999",
      addressLine1: "1 Test Street",
      pincode: "600020",
      areaName: "Adyar",
      hubId: slot.hubId,
      slotId,
      subtotalPaise: 100_000,
      deliveryFeePaise: 0,
      taxPaise: 0,
      totalPaise: 100_000,
      paymentMethod: "UPI",
    },
  });
}
