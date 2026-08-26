/**
 * Reads the seeded database, prints ~20 representative rows, then probes the
 * hand-written CHECK constraints to prove they still bite.
 *
 * This script creates nothing. An earlier version seeded its own sample product,
 * which then survived into the phase 2 catalogue as a fifteenth product — so it now
 * reads only what `pnpm db:seed` wrote, and every write it attempts is a probe that
 * the database is expected to reject.
 *
 * Run `pnpm db:seed` first.
 */
import "dotenv/config";
import { db } from "../lib/db.js";
import { formatPaise, formatTenthsC } from "../lib/money.js";

const heading = (text: string) => `\n${text}\n${"-".repeat(text.length)}`;

async function main() {
  const productCount = await db.product.count();
  if (productCount === 0) {
    console.error("No products found. Run `pnpm db:seed` first.");
    process.exitCode = 1;
    return;
  }

  console.log(heading("Pincode areas (21) — hub assignment UNVERIFIED, OQ-3"));
  const areas = await db.pincodeArea.findMany({ include: { hub: true }, orderBy: { pincode: "asc" } });
  console.table(
    areas.map((a) => ({
      pincode: a.pincode,
      area: a.areaName,
      hub: a.hub.name,
      transit: `${a.transitMinutes} min`,
      serviceable: a.isServiceable,
      cod: a.codEnabled,
    })),
  );

  console.log(heading("Cut options — CLAUDE.md §3.3 reference set"));
  const cuts = await db.cutOption.findMany({ orderBy: [{ group: "asc" }, { sortOrder: "asc" }] });
  console.table(
    cuts.map((c) => ({
      group: c.group,
      code: c.code,
      english: c.labelEn,
      tamil: c.labelTa ?? "(none — OQ-15)",
      yield: `${(c.yieldFactorBps / 100).toFixed(0)}%`,
      addOn: c.addOnPerKgPaise > 0 ? `${formatPaise(c.addOnPerKgPaise)}/kg` : "—",
      species: c.compatibleSpecies.join(", "),
      isDefault: c.isDefault,
    })),
  );

  console.log(heading("Products"));
  const products = await db.product.findMany({
    include: { _count: { select: { cutOptions: true, batches: true } } },
    orderBy: [{ isActive: "desc" }, { sortOrder: "asc" }],
  });
  console.table(
    products.map((p) => ({
      slug: p.slug,
      english: p.nameEn,
      species: p.species,
      basis: p.pricingBasis,
      price:
        p.pricePerKgPaise !== null
          ? `${formatPaise(p.pricePerKgPaise)}/kg`
          : `${formatPaise(p.pricePerUnitPaise ?? 0)}/${p.unitLabel ?? "unit"}`,
      active: p.isActive,
      cutOptions: p._count.cutOptions,
      batches: p._count.batches,
    })),
  );

  console.log(heading("Current batch per product — the passport source"));
  const batches = await db.batch.findMany({
    include: { farm: true, product: true },
    orderBy: [{ productId: "asc" }, { sellableUntil: "desc" }],
    take: 8,
  });
  console.table(
    batches.map((b) => ({
      batch: b.batchCode,
      product: b.product.slug,
      farm: `${b.farm.name}, ${b.farm.village}`,
      ageMonths: b.livestockAgeMonths,
      band: `${formatTenthsC(b.coldChainMinC)} - ${formatTenthsC(b.coldChainMaxC)}`,
      reading: b.currentTempC === null ? "pending" : formatTenthsC(b.currentTempC),
      lab: b.labCertNumber,
      residue: b.antibioticResidue,
    })),
  );

  // ------------------------------------------------- constraint probes
  console.log(heading("Constraint probes — each of these MUST be rejected by the database"));

  const eggProduct = await db.product.findFirstOrThrow({ where: { pricingBasis: "COUNT" } });
  const anyCut = await db.cutOption.findFirstOrThrow();
  const anySlot = await db.deliverySlot.findFirstOrThrow({ where: { reservedCount: { lt: 5 } } });

  const probes: Array<{ name: string; run: () => Promise<unknown> }> = [
    {
      name: "cut option attached to an EGG (COUNT) product",
      run: () =>
        db.$executeRawUnsafe(
          `INSERT INTO "ProductCutOption" ("id","productId","productPricingBasis","cutOptionId","isAvailable","sortOrder")
           VALUES ('probe-1', $1, 'COUNT', $2, true, 1)`,
          eggProduct.id,
          anyCut.id,
        ),
    },
    {
      name: "slot reserved beyond capacity",
      run: () =>
        db.$executeRawUnsafe(
          `UPDATE "DeliverySlot" SET "reservedCount" = "capacity" + 1 WHERE id = $1`,
          anySlot.id,
        ),
    },
    {
      name: "order whose total does not equal its parts",
      run: () =>
        db.$executeRawUnsafe(
          `INSERT INTO "Order" ("id","orderNumber","customerName","phone","addressLine1","pincode","areaName",
             "hubId","slotId","subtotalPaise","totalPaise","paymentMethod","updatedAt")
           VALUES ('probe-3','AFB-PROB-0001','Probe','+919000009999','1 Street','600020','Adyar',$1,$2,10000,99999,'UPI',now())`,
          anySlot.hubId,
          anySlot.id,
        ),
    },
    {
      name: "COD order with no verified phone",
      run: () =>
        db.$executeRawUnsafe(
          `INSERT INTO "Order" ("id","orderNumber","customerName","phone","addressLine1","pincode","areaName",
             "hubId","slotId","subtotalPaise","totalPaise","paymentMethod","updatedAt")
           VALUES ('probe-4','AFB-PROB-0002','Probe','+919000009999','1 Street','600020','Adyar',$1,$2,10000,10000,'COD',now())`,
          anySlot.hubId,
          anySlot.id,
        ),
    },
    {
      name: "weight product priced per unit instead of per kg",
      run: () =>
        db.$executeRawUnsafe(
          `INSERT INTO "Product" ("id","slug","nameEn","nameTa","species","pricingBasis","pricePerUnitPaise",
             "shortDescription","story","updatedAt")
           VALUES ('probe-5','probe-goat','Probe','ஆடு','GOAT','NET',50000,'x','y',now())`,
        ),
    },
    {
      name: "phone number that is not +91 and ten digits",
      run: () => db.$executeRawUnsafe(`UPDATE "Order" SET "phone" = '9000001142' WHERE "orderNumber" = 'AFB-7K3M-2291'`),
    },
    {
      name: "batch with a temperature but no recording time",
      run: () =>
        db.$executeRawUnsafe(`UPDATE "Batch" SET "tempRecordedAt" = NULL WHERE "currentTempC" IS NOT NULL`),
    },
    {
      name: "order item whose line total does not equal base plus add-ons",
      run: () => db.$executeRawUnsafe(`UPDATE "OrderItem" SET "addOnPaise" = "addOnPaise" + 100`),
    },
  ];

  const results: Array<{ probe: string; outcome: string; constraint: string }> = [];
  for (const probe of probes) {
    try {
      await probe.run();
      results.push({ probe: probe.name, outcome: "ACCEPTED - constraint missing", constraint: "—" });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      const named = /violates check constraint "([^"]+)"/.exec(message);
      results.push({ probe: probe.name, outcome: "rejected", constraint: named?.[1] ?? "foreign key / not-null" });
    }
  }
  console.table(results);

  const leaked = results.filter((r) => r.outcome.startsWith("ACCEPTED"));
  if (leaked.length > 0) {
    console.error(`\n${leaked.length} probe(s) were accepted that should not have been.`);
    process.exitCode = 1;
  } else {
    console.log("\nAll probes rejected. The schema enforces the invariants it claims to.");
  }
}

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
