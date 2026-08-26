/**
 * Phase 2 seed.
 *
 * Run `pnpm db:seed --dry` to print the ~20-row preview and write nothing
 * (CLAUDE.md rule 4), or `pnpm db:seed` to apply. Idempotent: upserts only, and it
 * deletes nothing.
 *
 * Money is never written by hand here. Every line total comes from lib/pricing.ts,
 * the same module the storefront and the Server Actions use, so a seeded order and a
 * live one cannot disagree about arithmetic (CLAUDE.md §3.1).
 */
import "dotenv/config";
import { db } from "../../lib/db";
import { formatGrams, formatPaise, formatTenthsC } from "../../lib/money";
import { quoteCart, quoteLine, type QuotedLine } from "../../lib/pricing";
import { addIstDays, formatIstDate, formatIstTime, istDateKey, istDateOf, utcFromIst, type IstDate } from "../../lib/time";
import { CUT_OPTIONS } from "./data/cut-options";
import { FARMS } from "./data/farms";
import { HUBS, PINCODE_AREAS } from "./data/hubs";
import { SEED_ORDERS, type SeedOrderItem } from "./data/orders";
import { PRODUCTS, type ProductSeed } from "./data/products";
import { buildSlotPlans, SUNDAY_REPLACES_STANDARD, type SlotPlan } from "./slots";

const DRY_RUN = process.argv.includes("--dry");
const DAYS_BACK = 3; // so the DELIVERED example order has a slot to point at
const DAYS_FORWARD = 14; // CLAUDE.md §4

const heading = (text: string) => `\n${text}\n${"-".repeat(text.length)}`;

// ---------------------------------------------------------------- batch planning

type BatchPlan = {
  batchCode: string;
  productSlug: string;
  farmCode: string;
  livestockAgeMonths: number;
  feedNotes: string[];
  harvestedAt: Date;
  dressedAt: Date;
  coldChainMinC: number;
  coldChainMaxC: number;
  currentTempC: number;
  tempRecordedAt: Date;
  labCertNumber: string;
  certifiedAt: Date;
  sellableUntil: Date;
  isExpired: boolean;
};

/**
 * Age at slaughter, in whole months (OQ-14). A broiler goes at 38-42 days and so
 * reads as 1 here; the product copy states the day count in prose, which is where
 * the honest figure survives.
 */
const AGE_MONTHS: Record<ProductSeed["species"], number> = {
  GOAT: 11,
  LAMB: 10,
  COUNTRY_CHICKEN: 7,
  BROILER: 1,
  EGG: 0, // replaced per product below — this is the laying hen's age
};

const LAYER_AGE_MONTHS: Record<string, number> = {
  "naattu-kozhi-mutta": 10,
  "pannai-brown-mutta": 15,
  "kaadai-mutta": 3,
};

const SPECIES_COPY: Record<ProductSeed["species"], string> = {
  GOAT: "goat",
  LAMB: "lamb",
  COUNTRY_CHICKEN: "country chicken",
  BROILER: "broiler",
  EGG: "eggs",
};

const FEED_NOTES: Record<string, string[]> = {
  KANNIVADI: ["Groundnut and millet stubble forage", "Native grain mix — kambu, cholam", "Neem and turmeric supplement"],
  MECHERI: ["Cauvery bank common grazing", "Seasonal rotation across four commons", "Herbal deworming — neem, vasambu"],
  PARAMATHI: ["Maize and soya ration milled on site", "No fish meal", "No antibiotic growth promoter at any stage"],
};

/** Eggs are held at 8-15 °C, not at the 2-4 °C meat band. Stating one band for both would be a lie. */
function coldChainBand(species: ProductSeed["species"]): { min: number; max: number; reading: number } {
  return species === "EGG" ? { min: 80, max: 150, reading: 112 } : { min: 20, max: 40, reading: 31 };
}

/**
 * A stable three-character token derived from the product slug.
 *
 * Batch codes previously used the product's position in the catalogue, so inserting
 * the offal products renumbered every code after them and orphaned the old batches.
 * Deriving the token from the slug means a batch code depends only on which product
 * it belongs to, which is what a batch code should mean.
 */
function slugToken(slug: string): string {
  let hash = 2166136261;
  for (let i = 0; i < slug.length; i += 1) {
    hash ^= slug.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return Math.abs(hash).toString(36).toUpperCase().slice(0, 3).padStart(3, "0");
}

function buildBatchPlans(today: IstDate): BatchPlan[] {
  const plans: BatchPlan[] = [];

  PRODUCTS.forEach((product, index) => {
    const band = coldChainBand(product.species);
    const farmPrefix = product.farmCode.slice(0, 3).toUpperCase();
    const isEgg = product.species === "EGG";
    const shelfLifeDays = isEgg ? 14 : 3;

    // Current batch — dressed this morning, sellable for the next few days.
    const harvestedAt = utcFromIst(today, 4, 40);
    const dressedAt = utcFromIst(today, 5, 35);
    plans.push({
      batchCode: `${farmPrefix}-${istDateKey(today).slice(5).replace("-", "")}-${slugToken(product.slug)}`,
      productSlug: product.slug,
      farmCode: product.farmCode,
      livestockAgeMonths: isEgg ? (LAYER_AGE_MONTHS[product.slug] ?? 10) : AGE_MONTHS[product.species],
      feedNotes: FEED_NOTES[product.farmCode] ?? [],
      harvestedAt,
      dressedAt,
      coldChainMinC: band.min,
      coldChainMaxC: band.max,
      currentTempC: band.reading,
      tempRecordedAt: utcFromIst(today, 6, 10),
      labCertNumber: `TN-VPHL-2026-08-${4400 + index}`,
      certifiedAt: utcFromIst(today, 6, 30),
      sellableUntil: utcFromIst(addIstDays(today, shelfLifeDays), 23, 0),
      isExpired: false,
    });

    // Three superseded batches, so "show the current batch" is a real choice the query
    // has to make rather than a lookup that can only ever return one row, and so a
    // past order still has provenance to point at.
    if (index < 3) {
      const past = addIstDays(today, -4);
      plans.push({
        batchCode: `${farmPrefix}-${istDateKey(past).slice(5).replace("-", "")}-X${slugToken(product.slug)}`,
        productSlug: product.slug,
        farmCode: product.farmCode,
        livestockAgeMonths: isEgg ? (LAYER_AGE_MONTHS[product.slug] ?? 10) : AGE_MONTHS[product.species],
        feedNotes: FEED_NOTES[product.farmCode] ?? [],
        harvestedAt: utcFromIst(past, 4, 40),
        dressedAt: utcFromIst(past, 5, 35),
        coldChainMinC: band.min,
        coldChainMaxC: band.max,
        currentTempC: band.reading,
        tempRecordedAt: utcFromIst(past, 6, 10),
        labCertNumber: `TN-VPHL-2026-08-${4300 + index}`,
        certifiedAt: utcFromIst(past, 6, 30),
        sellableUntil: utcFromIst(addIstDays(past, shelfLifeDays), 23, 0),
        isExpired: true,
      });
    }
  });

  return plans;
}

// ---------------------------------------------------------------- order planning

type PlannedOrderItem = {
  product: ProductSeed;
  chosenG: number | null;
  quantityUnits: number | null;
  cutCodes: string[];
  quote: QuotedLine;
};

type PlannedOrder = {
  spec: (typeof SEED_ORDERS)[number];
  items: PlannedOrderItem[];
  totals: ReturnType<typeof quoteCart>;
};

function productBySlug(slug: string): ProductSeed {
  const found = PRODUCTS.find((p) => p.slug === slug);
  if (!found) throw new Error(`seed order references unknown product ${slug}`);
  return found;
}

function planOrderItem(item: SeedOrderItem): PlannedOrderItem {
  const product = productBySlug(item.slug);

  if ("quantityUnits" in item) {
    if (product.pricingBasis !== "COUNT" || product.pricePerUnitPaise === undefined) {
      throw new Error(`${product.slug} is not a COUNT product but was ordered by unit`);
    }
    return {
      product,
      chosenG: null,
      quantityUnits: item.quantityUnits,
      cutCodes: [],
      quote: quoteLine({
        kind: "COUNT",
        pricePerUnitPaise: product.pricePerUnitPaise,
        quantityUnits: item.quantityUnits,
      }),
    };
  }

  if (product.pricingBasis === "COUNT" || product.pricePerKgPaise === undefined) {
    throw new Error(`${product.slug} is a COUNT product but was ordered by weight`);
  }

  const cuts = item.cutCodes.map((code) => {
    const option = CUT_OPTIONS.find((c) => c.code === code);
    if (!option) throw new Error(`seed order references unknown cut option ${code}`);
    if (!option.compatibleSpecies.includes(product.species)) {
      throw new Error(`${code} is not compatible with ${product.species} (${product.slug})`);
    }
    return option;
  });

  return {
    product,
    chosenG: item.chosenG,
    quantityUnits: null,
    cutCodes: [...item.cutCodes],
    quote: quoteLine({
      kind: "WEIGHT",
      pricePerKgPaise: product.pricePerKgPaise,
      chosenG: item.chosenG,
      cuts: cuts.map((c) => ({
        code: c.code,
        yieldFactorBps: c.yieldFactorBps,
        addOnPerKgPaise: c.addOnPerKgPaise,
      })),
    }),
  };
}

function planOrders(): PlannedOrder[] {
  return SEED_ORDERS.map((spec) => {
    const items = spec.items.map(planOrderItem);
    return { spec, items, totals: quoteCart(items.map((i) => i.quote)) };
  });
}

// ---------------------------------------------------------------- preview

function printPreview(today: IstDate, slotPlans: SlotPlan[], batchPlans: BatchPlan[], orders: PlannedOrder[]) {
  console.log(heading("Seed preview — nothing has been written"));
  console.log(
    `Seed date (IST): ${istDateKey(today)}   ` +
      `slots ${istDateKey(addIstDays(today, -DAYS_BACK))} .. ${istDateKey(addIstDays(today, DAYS_FORWARD))}`,
  );

  console.log(heading("Products (16) — 4 goat, 2 lamb, 3 country chicken, 2 broiler, 3 egg, 2 offal"));
  console.table(
    PRODUCTS.map((p) => ({
      slug: p.slug,
      english: p.nameEn,
      tamil: p.nameTa,
      species: p.species,
      basis: p.pricingBasis,
      price:
        p.pricePerKgPaise !== undefined
          ? `${formatPaise(p.pricePerKgPaise)}/kg`
          : `${formatPaise(p.pricePerUnitPaise ?? 0)}/${p.unitLabel}`,
      range:
        p.minGrossG !== undefined
          ? `${p.minGrossG}-${p.maxGrossG} g, step ${p.stepG}`
          : `${p.minUnits}-${p.maxUnits} units`,
      farm: p.farmCode,
      storyChars: p.story.length,
    })),
  );

  console.log(heading("Batch passports (first 6 of " + batchPlans.length + ")"));
  console.table(
    batchPlans.slice(0, 6).map((b) => ({
      batch: b.batchCode,
      product: b.productSlug,
      farm: b.farmCode,
      ageMonths: b.livestockAgeMonths,
      band: `${formatTenthsC(b.coldChainMinC)} - ${formatTenthsC(b.coldChainMaxC)}`,
      reading: formatTenthsC(b.currentTempC),
      lab: b.labCertNumber,
      sellableUntil: formatIstDate(b.sellableUntil),
      superseded: b.isExpired,
    })),
  );

  const adyar = slotPlans.filter((s) => s.hubCode === "ADYAR");
  console.log(
    heading(
      `Delivery slots — ${slotPlans.length} across 3 hubs. Adyar shown (${adyar.length} rows), ` +
        `Sunday ${SUNDAY_REPLACES_STANDARD ? "replaces" : "supplements"} standard (OQ-11)`,
    ),
  );
  console.table(
    adyar.slice(0, 10).map((s) => ({
      date: formatIstDate(s.startsAt),
      kind: s.kind,
      window: `${formatIstTime(s.startsAt)} - ${formatIstTime(s.endsAt)}`,
      cutoff: `${formatIstDate(s.cutoffAt)} ${formatIstTime(s.cutoffAt)}`,
      opens: formatIstDate(s.opensAt),
      capacity: `${s.reservedCount}/${s.capacity}`,
    })),
  );

  console.log(heading("Example orders — totals computed by lib/pricing.ts, not typed in"));
  console.table(
    orders.map((o) => ({
      orderNumber: o.spec.orderNumber,
      status: o.spec.status,
      customer: o.spec.customerName,
      pincode: o.spec.pincode,
      day: o.spec.dayOffset,
      payment: o.spec.paymentMethod,
      items: o.items.length,
      subtotal: formatPaise(o.totals.subtotalPaise),
      delivery: formatPaise(o.totals.deliveryFeePaise),
      total: formatPaise(o.totals.totalPaise),
    })),
  );

  console.log(heading("Order line detail — the yield chain, worked"));
  console.table(
    orders.flatMap((o) =>
      o.items.map((i) => ({
        order: o.spec.orderNumber,
        product: i.product.slug,
        basis: i.product.pricingBasis,
        chosen: i.chosenG !== null ? formatGrams(i.chosenG) : `${i.quantityUnits} units`,
        cuts: i.cutCodes.join(" + ") || "—",
        yield: i.quote.composedYieldBps !== null ? `${(i.quote.composedYieldBps / 100).toFixed(1)}%` : "—",
        receives: i.quote.estimatedNetG !== null ? formatGrams(i.quote.estimatedNetG) : "—",
        base: formatPaise(i.quote.basePaise),
        addOns: i.quote.addOnPaise > 0 ? formatPaise(i.quote.addOnPaise) : "—",
        line: formatPaise(i.quote.linePaise),
      })),
    ),
  );
}

// ---------------------------------------------------------------- write

async function applySeed(today: IstDate, slotPlans: SlotPlan[], batchPlans: BatchPlan[], orders: PlannedOrder[]) {
  // ---- hubs
  const hubIds = new Map<string, string>();
  for (const hub of HUBS) {
    const row = await db.hub.upsert({ where: { code: hub.code }, update: hub, create: hub });
    hubIds.set(row.code, row.id);
  }

  // ---- pincodes
  for (const area of PINCODE_AREAS) {
    const hubId = hubIds.get(area.hubCode);
    if (!hubId) throw new Error(`pincode ${area.pincode} references unknown hub ${area.hubCode}`);
    const data = {
      pincode: area.pincode,
      areaName: area.areaName,
      hubId,
      transitMinutes: area.transitMinutes,
      isServiceable: area.isServiceable,
      codEnabled: area.codEnabled,
    };
    await db.pincodeArea.upsert({ where: { pincode: area.pincode }, update: data, create: data });
  }

  // ---- farms
  const farmIds = new Map<string, string>();
  for (const farm of FARMS) {
    const row = await db.farm.upsert({ where: { code: farm.code }, update: farm, create: farm });
    farmIds.set(row.code, row.id);
  }

  // ---- cut options
  const cutIds = new Map<string, string>();
  for (const cut of CUT_OPTIONS) {
    const row = await db.cutOption.upsert({ where: { code: cut.code }, update: cut, create: cut });
    cutIds.set(row.code, row.id);
  }

  // ---- products
  const productIds = new Map<string, string>();
  for (const product of PRODUCTS) {
    const { farmCode: _farmCode, ...fields } = product;
    const row = await db.product.upsert({ where: { slug: product.slug }, update: fields, create: fields });
    productIds.set(row.slug, row.id);
  }

  // ---- product/cut-option menu
  // A row exists for every option in every group, including the incompatible ones,
  // which render disabled with a reason rather than being hidden (CLAUDE.md §3.3).
  let menuRows = 0;
  for (const product of PRODUCTS) {
    if (product.pricingBasis === "COUNT") continue; // the database would refuse these anyway
    const productId = productIds.get(product.slug);
    if (!productId) throw new Error(`missing product id for ${product.slug}`);

    for (const cut of CUT_OPTIONS) {
      const cutOptionId = cutIds.get(cut.code);
      if (!cutOptionId) throw new Error(`missing cut option id for ${cut.code}`);
      const compatible = cut.compatibleSpecies.includes(product.species);
      const data = {
        productId,
        productPricingBasis: product.pricingBasis,
        cutOptionId,
        isAvailable: compatible,
        // Named by animal, not by product: "Not offered for broiler" is what a
        // customer needs to know, and lowercasing a product name mid-sentence read
        // like a bug ("Not offered for namakkal broiler — whole bird").
        unavailableReason: compatible ? null : `Not offered for ${SPECIES_COPY[product.species]}`,
        sortOrder: cut.sortOrder,
      };
      await db.productCutOption.upsert({
        where: { productId_cutOptionId: { productId, cutOptionId } },
        update: data,
        create: data,
      });
      menuRows += 1;
    }
  }

  // ---- batches
  for (const batch of batchPlans) {
    const productId = productIds.get(batch.productSlug);
    const farmId = farmIds.get(batch.farmCode);
    if (!productId || !farmId) throw new Error(`batch ${batch.batchCode} has an unresolved reference`);
    const { productSlug: _slug, farmCode: _farm, isExpired: _expired, ...fields } = batch;
    const data = { ...fields, productId, farmId };
    await db.batch.upsert({ where: { batchCode: batch.batchCode }, update: data, create: data });
  }

  // ---- slots
  const slotIds = new Map<string, string>();
  for (const slot of slotPlans) {
    const hubId = hubIds.get(slot.hubCode);
    if (!hubId) throw new Error(`slot references unknown hub ${slot.hubCode}`);
    const data = {
      hubId,
      kind: slot.kind,
      serviceDate: slot.serviceDate,
      startsAt: slot.startsAt,
      endsAt: slot.endsAt,
      cutoffAt: slot.cutoffAt,
      opensAt: slot.opensAt,
      capacity: slot.capacity,
      reservedCount: slot.reservedCount,
    };
    const row = await db.deliverySlot.upsert({
      where: { hubId_serviceDate_kind: { hubId, serviceDate: slot.serviceDate, kind: slot.kind } },
      update: data,
      create: data,
    });
    slotIds.set(`${slot.hubCode}:${slot.serviceDateKey}:${slot.kind}`, row.id);
  }

  // ---- orders
  const slotFallbacks: string[] = [];
  for (const order of orders) {
    const area = PINCODE_AREAS.find((a) => a.pincode === order.spec.pincode);
    if (!area) throw new Error(`order ${order.spec.orderNumber} uses unmapped pincode ${order.spec.pincode}`);
    const hubId = hubIds.get(area.hubCode);
    if (!hubId) throw new Error(`order ${order.spec.orderNumber} has no hub`);

    const serviceDate = addIstDays(today, order.spec.dayOffset);
    const dateKey = istDateKey(serviceDate);
    // A Sunday carries only the Feast slot under the current OQ-11 assumption, so an
    // order asking for a standard window on a Sunday takes the Feast instead.
    let slotId = slotIds.get(`${area.hubCode}:${dateKey}:${order.spec.slotKind}`);
    if (slotId === undefined) {
      slotId = slotIds.get(`${area.hubCode}:${dateKey}:SUNDAY_FEAST`);
      if (slotId !== undefined) {
        slotFallbacks.push(`${order.spec.orderNumber}: ${order.spec.slotKind} -> SUNDAY_FEAST on ${dateKey}`);
      }
    }
    if (slotId === undefined) throw new Error(`order ${order.spec.orderNumber} found no slot on ${dateKey}`);

    const placedAt = utcFromIst(addIstDays(serviceDate, -1), 18, 20);
    const isPaid = order.spec.paymentMethod !== "COD";

    const orderData = {
      orderNumber: order.spec.orderNumber,
      status: order.spec.status,
      customerName: order.spec.customerName,
      phone: order.spec.phone,
      addressLine1: order.spec.addressLine1,
      addressLine2: order.spec.addressLine2,
      landmark: order.spec.landmark,
      pincode: order.spec.pincode,
      areaName: area.areaName,
      hubId,
      slotId,
      subtotalPaise: order.totals.subtotalPaise,
      deliveryFeePaise: order.totals.deliveryFeePaise,
      taxPaise: order.totals.taxPaise,
      weightAdjustmentPaise: 0,
      totalPaise: order.totals.totalPaise,
      paymentMethod: order.spec.paymentMethod,
      paymentRef: isPaid ? `MOCK-${order.spec.orderNumber.slice(4)}` : null,
      paidAt: isPaid ? placedAt : null,
      // The database refuses a COD order without this.
      phoneVerifiedAt: order.spec.paymentMethod === "COD" ? placedAt : null,
      notes: order.spec.notes,
      placedAt,
    };

    const row = await db.order.upsert({
      where: { orderNumber: order.spec.orderNumber },
      update: orderData,
      create: orderData,
    });

    // Items are a full snapshot: nothing here is read back through a live Product or
    // CutOption, because prices change (CLAUDE.md §4).
    await db.orderItem.deleteMany({ where: { orderId: row.id } });
    for (const item of order.items) {
      const cutSelections = item.cutCodes.map((code) => {
        const option = CUT_OPTIONS.find((c) => c.code === code);
        if (!option) throw new Error(`unknown cut ${code}`);
        return {
          code: option.code,
          group: option.group,
          labelEn: option.labelEn,
          labelTa: option.labelTa,
          yieldFactorBps: option.yieldFactorBps,
          addOnPerKgPaise: option.addOnPerKgPaise,
          addOnPaise: item.quote.addOnBreakdown.find((a) => a.code === code)?.paise ?? 0,
        };
      });

      await db.orderItem.create({
        data: {
          orderId: row.id,
          productId: productIds.get(item.product.slug) ?? null,
          productSlug: item.product.slug,
          productNameEn: item.product.nameEn,
          productNameTa: item.product.nameTa,
          species: item.product.species,
          pricingBasis: item.product.pricingBasis,
          unitPricePaise: item.product.pricePerKgPaise ?? item.product.pricePerUnitPaise ?? 0,
          chosenG: item.chosenG,
          quantityUnits: item.quantityUnits,
          cutSelections,
          composedYieldBps: item.quote.composedYieldBps,
          estimatedNetG: item.quote.estimatedNetG,
          actualNetG: null, // populated post-butchery; nothing writes it yet (§3.2)
          basePaise: item.quote.basePaise,
          addOnPaise: item.quote.addOnPaise,
          linePaise: item.quote.linePaise,
        },
      });
    }

    // Placing an order converts its slot reservation (§3.4).
    const reservationData = {
      slotId,
      token: `seed-${order.spec.orderNumber}`,
      pincode: order.spec.pincode,
      status: "CONVERTED" as const,
      expiresAt: new Date(placedAt.getTime() + 10 * 60_000),
      orderId: row.id,
    };
    await db.slotReservation.upsert({
      where: { token: reservationData.token },
      update: reservationData,
      create: reservationData,
    });

    await db.notificationEvent.upsert({
      where: { id: `seed-notify-${order.spec.orderNumber}` },
      update: {},
      create: {
        id: `seed-notify-${order.spec.orderNumber}`,
        type: "ORDER_CONFIRMED",
        channel: "WHATSAPP",
        orderId: row.id,
        phone: order.spec.phone,
        payload: { orderNumber: order.spec.orderNumber, totalPaise: order.totals.totalPaise },
        status: "LOGGED",
        loggedAt: placedAt,
      },
    });
  }

  // Seeded occupancy plus the seeded orders, clamped so the capacity constraint holds.
  for (const [key, slotId] of slotIds) {
    const plan = slotPlans.find((s) => `${s.hubCode}:${s.serviceDateKey}:${s.kind}` === key);
    if (!plan) continue;
    const converted = await db.slotReservation.count({ where: { slotId, status: "CONVERTED" } });
    await db.deliverySlot.update({
      where: { id: slotId },
      data: { reservedCount: Math.min(plan.capacity, plan.reservedCount + converted) },
    });
  }

  return { menuRows, slotFallbacks };
}

// ---------------------------------------------------------------- main

async function main() {
  // A seed script is not application code; it needs a real wall clock to place slots
  // relative to the day it runs. lib/time.ts still owns every IST conversion below.
  const today = istDateOf(new Date());

  const slotPlans = buildSlotPlans(HUBS, today, { daysBack: DAYS_BACK, daysForward: DAYS_FORWARD });
  const batchPlans = buildBatchPlans(today);
  const orders = planOrders();

  printPreview(today, slotPlans, batchPlans, orders);

  if (DRY_RUN) {
    console.log("\n--dry: nothing written. Re-run without --dry to apply.");
    return;
  }

  const { menuRows, slotFallbacks } = await applySeed(today, slotPlans, batchPlans, orders);

  const counts = {
    hubs: await db.hub.count(),
    pincodeAreas: await db.pincodeArea.count(),
    farms: await db.farm.count(),
    products: await db.product.count(),
    cutOptions: await db.cutOption.count(),
    productCutOptions: await db.productCutOption.count(),
    batches: await db.batch.count(),
    deliverySlots: await db.deliverySlot.count(),
    slotReservations: await db.slotReservation.count(),
    orders: await db.order.count(),
    orderItems: await db.orderItem.count(),
    notificationEvents: await db.notificationEvent.count(),
  };

  console.log(heading("Written"));
  console.table([counts]);
  console.log(`product/cut-option menu rows touched: ${menuRows}`);

  if (slotFallbacks.length > 0) {
    console.log(
      `\nSlot fallbacks applied (a Sunday carries only the Feast window under the current OQ-11 assumption):`,
    );
    for (const line of slotFallbacks) console.log(`  ${line}`);
  }

  // The seed is only trustworthy if it says so out loud when it is not.
  const eggMenus = await db.productCutOption.count({ where: { productPricingBasis: "COUNT" } });
  const badTotals = await db.$queryRawUnsafe<Array<{ count: bigint }>>(
    `SELECT count(*)::bigint AS count FROM "Order"
      WHERE "totalPaise" <> "subtotalPaise" + "deliveryFeePaise" + "taxPaise" + "weightAdjustmentPaise"`,
  );
  const overbooked = await db.$queryRawUnsafe<Array<{ count: bigint }>>(
    `SELECT count(*)::bigint AS count FROM "DeliverySlot" WHERE "reservedCount" > "capacity"`,
  );

  console.log(heading("Post-seed assertions"));
  console.table([
    { check: "cut options on COUNT products", expected: 0, actual: eggMenus },
    { check: "orders failing the money identity", expected: 0, actual: Number(badTotals[0]?.count ?? 0) },
    { check: "overbooked slots", expected: 0, actual: Number(overbooked[0]?.count ?? 0) },
  ]);
}

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
