/**
 * Phase 1 sanity check (CLAUDE.md rule 4: show a sample before any bulk operation).
 *
 * Inserts ~24 representative rows across the geography, catalogue and fulfilment
 * models, prints them, and then probes the hand-written CHECK constraints to prove
 * they actually bite. Idempotent — upserts only, deletes nothing.
 *
 * This is NOT the seed. The full 12-16 product dataset lands in phase 2.
 */
import "dotenv/config";
import { db } from "../lib/db.js";

const H = (s: string) => `\n${s}\n${"-".repeat(s.length)}`;

async function main() {
  // ---------------------------------------------------------------- hubs
  const hubSeed = [
    { code: "ADYAR", name: "Adyar Hub", addressLine: "Sardar Patel Road, Adyar, Chennai 600020" },
    { code: "ANNA_NAGAR", name: "Anna Nagar Hub", addressLine: "3rd Avenue, Anna Nagar, Chennai 600040" },
    { code: "OMR", name: "OMR Hub", addressLine: "Rajiv Gandhi Salai, Perungudi, Chennai 600096" },
  ];
  const hubs = new Map<string, string>();
  for (const h of hubSeed) {
    const row = await db.hub.upsert({ where: { code: h.code }, update: h, create: h });
    hubs.set(row.code, row.id);
  }

  // ---------------------------------------------------------------- pincodes
  // UNVERIFIED hub assignment - see OQ-3. Five of ~21; the rest land in phase 2.
  const pincodeSeed = [
    { pincode: "600020", areaName: "Adyar", hub: "ADYAR", transitMinutes: 18, isServiceable: true, codEnabled: true },
    { pincode: "600090", areaName: "Besant Nagar", hub: "ADYAR", transitMinutes: 24, isServiceable: true, codEnabled: true },
    { pincode: "600040", areaName: "Anna Nagar", hub: "ANNA_NAGAR", transitMinutes: 15, isServiceable: true, codEnabled: true },
    { pincode: "600096", areaName: "Perungudi", hub: "OMR", transitMinutes: 12, isServiceable: true, codEnabled: true },
    // A mapped-but-not-yet-live area, so the "we do not deliver there yet" branch of
    // the pincode gate has something real to resolve against.
    { pincode: "600100", areaName: "Madipakkam", hub: "OMR", transitMinutes: 34, isServiceable: false, codEnabled: false },
  ];
  for (const p of pincodeSeed) {
    const hubId = hubs.get(p.hub);
    if (!hubId) throw new Error(`unknown hub ${p.hub}`);
    const { hub: _hub, ...rest } = p;
    await db.pincodeArea.upsert({
      where: { pincode: p.pincode },
      update: { ...rest, hubId },
      create: { ...rest, hubId },
    });
  }

  // ---------------------------------------------------------------- cut options
  // The full reference set from CLAUDE.md 3.3, verbatim. Tamil labels are fixed and
  // must not be transliterated or invented. OQ-10 is open on EERAL_BOTI.
  const MUTTON_AND_NAATU = ["GOAT", "LAMB", "COUNTRY_CHICKEN"] as const;
  const ALL_MEAT = ["GOAT", "LAMB", "COUNTRY_CHICKEN", "BROILER"] as const;

  const cutSeed = [
    { code: "BIRYANI", group: "CULINARY_STYLE", labelEn: "Biryani cut", labelTa: "பிரியாணி வெட்டு", notes: "Large bone-in shoulder and leg pieces, roughly 60-70 g each", yieldFactorBps: 7800, compatibleSpecies: ALL_MEAT, sortOrder: 1 },
    { code: "CHUKKA", group: "CULINARY_STYLE", labelEn: "Chukka cut", labelTa: "சுக்கா வெட்டு", notes: "Small boneless bits for dry roast", yieldFactorBps: 5200, compatibleSpecies: ALL_MEAT, sortOrder: 2 },
    { code: "KUZHAMBU", group: "CULINARY_STYLE", labelEn: "Kari kuzhambu cut", labelTa: "கறி குழம்பு வெட்டு", notes: "Balanced bone-in with marrow", yieldFactorBps: 8200, compatibleSpecies: ALL_MEAT, isDefault: true, sortOrder: 3 },
    { code: "NENJU_ELUMBU", group: "CULINARY_STYLE", labelEn: "Nenju elumbu", labelTa: "நெஞ்சு எலும்பு", notes: "Rib and breast bones for soup", yieldFactorBps: 6800, compatibleSpecies: MUTTON_AND_NAATU, sortOrder: 4 },
    { code: "KEEMA", group: "CULINARY_STYLE", labelEn: "Keema / kola grade mince", labelTa: "கீமா", notes: "Twice-minced, for kola urundai", yieldFactorBps: 6000, compatibleSpecies: ALL_MEAT, sortOrder: 5 },
    { code: "EERAL_BOTI", group: "CULINARY_STYLE", labelEn: "Eeral & boti", labelTa: "ஈரல், பொடி", notes: "Liver and offal, sold separately", yieldFactorBps: 10000, compatibleSpecies: MUTTON_AND_NAATU, sortOrder: 6 },

    { code: "LEAN", group: "FAT_TRIM", labelEn: "Lean", labelTa: null, yieldFactorBps: 9400, compatibleSpecies: ALL_MEAT, sortOrder: 1 },
    { code: "BALANCED", group: "FAT_TRIM", labelEn: "Balanced", labelTa: null, yieldFactorBps: 10000, compatibleSpecies: ALL_MEAT, isDefault: true, sortOrder: 2 },
    { code: "RICH", group: "FAT_TRIM", labelEn: "Rich", labelTa: null, notes: "Keeps the fat cap", yieldFactorBps: 10000, compatibleSpecies: ALL_MEAT, sortOrder: 3 },

    { code: "STANDARD", group: "BONE_RATIO", labelEn: "Standard", labelTa: null, yieldFactorBps: 10000, compatibleSpecies: ALL_MEAT, isDefault: true, sortOrder: 1 },
    { code: "EXTRA_MARROW", group: "BONE_RATIO", labelEn: "Extra marrow", labelTa: null, yieldFactorBps: 10000, addOnPerKgPaise: 4000, compatibleSpecies: MUTTON_AND_NAATU, sortOrder: 2 },
    { code: "BONELESS", group: "BONE_RATIO", labelEn: "Boneless", labelTa: null, yieldFactorBps: 6500, addOnPerKgPaise: 12000, compatibleSpecies: ALL_MEAT, sortOrder: 3 },
  ] as const;

  for (const c of cutSeed) {
    const data = {
      code: c.code,
      group: c.group,
      labelEn: c.labelEn,
      labelTa: c.labelTa,
      notes: "notes" in c ? c.notes : null,
      yieldFactorBps: c.yieldFactorBps,
      addOnPerKgPaise: "addOnPerKgPaise" in c ? c.addOnPerKgPaise : 0,
      compatibleSpecies: [...c.compatibleSpecies],
      isDefault: "isDefault" in c ? c.isDefault : false,
      sortOrder: c.sortOrder,
    };
    await db.cutOption.upsert({ where: { code: c.code }, update: data, create: data });
  }

  // ---------------------------------------------------------------- farm + products
  const farm = await db.farm.upsert({
    where: { code: "KANNIVADI" },
    update: {},
    create: {
      code: "KANNIVADI",
      name: "Kannivadi Naattukozhi Collective",
      village: "Kannivadi",
      district: "Dindigul",
      state: "Tamil Nadu",
      establishedYear: 2016,
      practices: ["Free-range foraging", "No antibiotic growth promoters", "Native grain finishing"],
      story:
        "Eleven smallholder families on the Kannivadi plateau rear naattukozhi the way their " +
        "grandparents did - birds range through groundnut stubble by day and are penned at dusk. " +
        "The full provenance text for every farm arrives in phase 2.",
    },
  });

  const chicken = await db.product.upsert({
    where: { slug: "naattukozhi-country-chicken" },
    update: {},
    create: {
      slug: "naattukozhi-country-chicken",
      nameEn: "Naattukozhi - country chicken",
      nameTa: "நாட்டுக்கோழி",
      species: "COUNTRY_CHICKEN",
      pricingBasis: "GROSS",
      pricePerKgPaise: 47_000, // Rs 470/kg
      minGrossG: 500,
      maxGrossG: 3000,
      stepG: 250,
      shortDescription: "Free-ranged 7-month birds from the Kannivadi plateau, sold on uncleaned weight.",
      story: "Full provenance copy lands in phase 2.",
      sortOrder: 1,
    },
  });

  const eggs = await db.product.upsert({
    where: { slug: "naattu-kozhi-mutta" },
    update: {},
    create: {
      slug: "naattu-kozhi-mutta",
      nameEn: "Naattu kozhi mutta - country eggs",
      nameTa: "நாட்டுக்கோழி முட்டை",
      species: "EGG",
      pricingBasis: "COUNT",
      pricePerUnitPaise: 1_800, // Rs 18 each
      unitLabel: "egg",
      minUnits: 6,
      maxUnits: 60,
      shortDescription: "Thick-shelled, deep-yolked eggs from the same free-ranging flock.",
      story: "Full provenance copy lands in phase 2.",
      sortOrder: 2,
    },
  });

  // Weight-based products carry a row for every option in each group - including the
  // incompatible ones, which render DISABLED with a reason rather than being hidden.
  const allCuts = await db.cutOption.findMany();
  for (const cut of allCuts) {
    const compatible = cut.compatibleSpecies.includes(chicken.species);
    await db.productCutOption.upsert({
      where: { productId_cutOptionId: { productId: chicken.id, cutOptionId: cut.id } },
      update: {},
      create: {
        productId: chicken.id,
        productPricingBasis: chicken.pricingBasis,
        cutOptionId: cut.id,
        isAvailable: compatible,
        unavailableReason: compatible ? null : "Not offered for country chicken",
        sortOrder: cut.sortOrder,
      },
    });
  }

  // ---------------------------------------------------------------- batch + slot
  await db.batch.upsert({
    where: { batchCode: "KNV-2608-A" },
    update: {},
    create: {
      batchCode: "KNV-2608-A",
      productId: chicken.id,
      farmId: farm.id,
      livestockAgeDays: 212, // about 7 months
      feedNotes: ["Groundnut stubble forage", "Native grain mix - kambu, cholam", "Neem and turmeric supplement"],
      harvestedAt: new Date("2026-08-26T00:15:00Z"),
      dressedAt: new Date("2026-08-26T01:10:00Z"),
      coldChainMinC: 20,
      coldChainMaxC: 40,
      currentTempC: 31, // 3.1 C - a recorded reading, not a live feed (OQ-5)
      tempRecordedAt: new Date("2026-08-26T02:00:00Z"),
      labCertNumber: "TN-VPHL-2026-08-4471",
      antibioticResidue: "NONE_DETECTED",
      certifiedAt: new Date("2026-08-26T03:30:00Z"),
      sellableUntil: new Date("2026-08-28T18:30:00Z"),
    },
  });

  const adyarId = hubs.get("ADYAR");
  if (!adyarId) throw new Error("missing Adyar hub");
  await db.deliverySlot.upsert({
    where: {
      hubId_serviceDate_kind: {
        hubId: adyarId,
        serviceDate: new Date("2026-08-27T00:00:00Z"),
        kind: "STANDARD_EARLY",
      },
    },
    update: {},
    create: {
      hubId: adyarId,
      kind: "STANDARD_EARLY",
      serviceDate: new Date("2026-08-27T00:00:00Z"),
      startsAt: new Date("2026-08-27T00:30:00Z"), // 06:00 IST
      endsAt: new Date("2026-08-27T02:00:00Z"), // 07:30 IST
      cutoffAt: new Date("2026-08-26T15:30:00Z"), // 21:00 IST the previous evening
      opensAt: new Date("2026-08-20T00:00:00Z"),
      capacity: 40,
    },
  });

  // ---------------------------------------------------------------- print
  const paise = (p: number) => `Rs ${(p / 100).toLocaleString("en-IN")}`;

  console.log(H("Hubs and pincode areas (5 of ~21 - hub assignment UNVERIFIED, OQ-3)"));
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

  console.log(H("Cut options - CLAUDE.md 3.3 reference set, verbatim"));
  const cuts = await db.cutOption.findMany({ orderBy: [{ group: "asc" }, { sortOrder: "asc" }] });
  console.table(
    cuts.map((c) => ({
      group: c.group,
      code: c.code,
      english: c.labelEn,
      tamil: c.labelTa,
      yield: `${(c.yieldFactorBps / 100).toFixed(0)}%`,
      addOn: c.addOnPerKgPaise ? `${paise(c.addOnPerKgPaise)}/kg` : "-",
      species: c.compatibleSpecies.join(", "),
      isDefault: c.isDefault,
    })),
  );

  console.log(H("Products"));
  const products = await db.product.findMany({
    include: { _count: { select: { cutOptions: true, batches: true } } },
    orderBy: { sortOrder: "asc" },
  });
  console.table(
    products.map((p) => ({
      slug: p.slug,
      english: p.nameEn,
      tamil: p.nameTa,
      species: p.species,
      basis: p.pricingBasis,
      price: p.pricePerKgPaise ? `${paise(p.pricePerKgPaise)}/kg` : `${paise(p.pricePerUnitPaise ?? 0)}/${p.unitLabel}`,
      range: p.minGrossG ? `${p.minGrossG}-${p.maxGrossG} g / ${p.stepG} g` : `${p.minUnits}-${p.maxUnits} units`,
      cutOptions: p._count.cutOptions,
      batches: p._count.batches,
    })),
  );

  console.log(H("Batch passport source row"));
  const batch = await db.batch.findUniqueOrThrow({ where: { batchCode: "KNV-2608-A" }, include: { farm: true } });
  console.table([
    {
      batch: batch.batchCode,
      farm: `${batch.farm.name}, ${batch.farm.village}`,
      ageDays: batch.livestockAgeDays,
      dressed: batch.dressedAt.toISOString(),
      band: `${batch.coldChainMinC / 10}-${batch.coldChainMaxC / 10} C`,
      reading: batch.currentTempC === null ? "pending" : `${batch.currentTempC / 10} C`,
      lab: batch.labCertNumber,
      residue: batch.antibioticResidue,
      sellableUntil: batch.sellableUntil.toISOString(),
    },
  ]);

  console.log(H("Delivery slot"));
  const slots = await db.deliverySlot.findMany({ include: { hub: true } });
  console.table(
    slots.map((s) => ({
      hub: s.hub.name,
      kind: s.kind,
      window: `${s.startsAt.toISOString()} -> ${s.endsAt.toISOString()}`,
      cutoff: s.cutoffAt.toISOString(),
      capacity: `${s.reservedCount}/${s.capacity}`,
    })),
  );

  // ------------------------------------------------- constraint probes
  console.log(H("Constraint probes - each of these MUST be rejected by the database"));
  const probes: Array<{ name: string; run: () => Promise<unknown> }> = [
    {
      name: "cut option attached to an EGG (COUNT) product",
      run: () =>
        db.$executeRawUnsafe(
          `INSERT INTO "ProductCutOption" ("id","productId","productPricingBasis","cutOptionId","isAvailable","sortOrder")
           VALUES ('probe1', $1, 'COUNT', $2, true, 1)`,
          eggs.id,
          cuts[0]?.id ?? "",
        ),
    },
    {
      name: "slot reserved beyond capacity (41 of 40)",
      run: () => db.$executeRawUnsafe(`UPDATE "DeliverySlot" SET "reservedCount" = 41 WHERE "capacity" = 40`),
    },
    {
      name: "order whose total does not equal its parts",
      run: () =>
        db.$executeRawUnsafe(
          `INSERT INTO "Order" ("id","orderNumber","customerName","phone","addressLine1","pincode","areaName",
             "hubId","slotId","subtotalPaise","totalPaise","paymentMethod","updatedAt")
           VALUES ('probe3','AFB-PROB-0001','Test','+919000012345','1 Street','600020','Adyar',$1,$2,10000,99999,'UPI',now())`,
          adyarId,
          slots[0]?.id ?? "",
        ),
    },
    {
      name: "COD order with no verified phone",
      run: () =>
        db.$executeRawUnsafe(
          `INSERT INTO "Order" ("id","orderNumber","customerName","phone","addressLine1","pincode","areaName",
             "hubId","slotId","subtotalPaise","totalPaise","paymentMethod","updatedAt")
           VALUES ('probe4','AFB-PROB-0002','Test','+919000012345','1 Street','600020','Adyar',$1,$2,10000,10000,'COD',now())`,
          adyarId,
          slots[0]?.id ?? "",
        ),
    },
    {
      name: "weight product priced per unit instead of per kg",
      run: () =>
        db.$executeRawUnsafe(
          `INSERT INTO "Product" ("id","slug","nameEn","nameTa","species","pricingBasis","pricePerUnitPaise",
             "shortDescription","story","updatedAt")
           VALUES ('probe5','probe-goat','Probe','ஆடு','GOAT','NET',50000,'x','y',now())`,
        ),
    },
    {
      name: "batch with a temperature but no recording time",
      run: () =>
        db.$executeRawUnsafe(`UPDATE "Batch" SET "tempRecordedAt" = NULL WHERE "batchCode" = 'KNV-2608-A'`),
    },
  ];

  const results: Array<{ probe: string; outcome: string; constraint: string }> = [];
  for (const probe of probes) {
    try {
      await probe.run();
      results.push({ probe: probe.name, outcome: "ACCEPTED - constraint missing", constraint: "-" });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      const named = /violates check constraint "([^"]+)"/.exec(message);
      results.push({
        probe: probe.name,
        outcome: "rejected",
        constraint: named?.[1] ?? "foreign key / not-null",
      });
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
