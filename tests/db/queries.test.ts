/**
 * Read-model tests against the seeded development database.
 *
 * Read-only by design: these assert what the storefront will actually render, so they
 * run against the same data `pnpm db:seed` produces rather than a fixture that could
 * drift from it. Nothing here writes.
 */
import { describe, expect, it } from "vitest";
import { getCatalog, getCulinaryStyles, SPECIES_ORDER } from "@/lib/queries/catalog";
import { getOrder, phoneMatches } from "@/lib/queries/order";
import { getProductBySlug } from "@/lib/queries/product";

const NOW = new Date("2026-08-26T09:00:00.000Z");
const ALL = { species: [], styleCode: null };

describe("getProductBySlug", () => {
  it("returns a weight product with its cut menu and current batch", async () => {
    const product = await getProductBySlug("salem-black-mutton-curry-share", NOW);
    expect(product).not.toBeNull();
    if (!product) return;

    expect(product.species).toBe("GOAT");
    expect(product.pricingBasis).toBe("NET");
    expect(product.pricePerKgPaise).toBeGreaterThan(0);
    expect(product.pricePerUnitPaise).toBeNull();
    // Every option in all three groups is present, so incompatible ones can be shown
    // disabled rather than hidden.
    expect(product.cutOptions).toHaveLength(11);
    expect(product.batch).not.toBeNull();
    expect(product.story.length).toBeGreaterThan(200);
  });

  it("returns an egg product with no cut options at all", async () => {
    const product = await getProductBySlug("kaadai-mutta", NOW);
    expect(product?.pricingBasis).toBe("COUNT");
    expect(product?.cutOptions).toHaveLength(0);
    expect(product?.pricePerKgPaise).toBeNull();
    expect(product?.pricePerUnitPaise).toBeGreaterThan(0);
  });

  it("returns null for an unknown slug rather than throwing", async () => {
    expect(await getProductBySlug("does-not-exist", NOW)).toBeNull();
  });

  it("picks the most recently dressed batch that is still sellable", async () => {
    const product = await getProductBySlug("salem-black-mutton-curry-share", NOW);
    expect(product?.batch?.sellableUntil.getTime()).toBeGreaterThan(NOW.getTime());
  });

  it("has no current batch once every lot has expired", async () => {
    const farFuture = new Date("2030-01-01T00:00:00.000Z");
    const product = await getProductBySlug("salem-black-mutton-curry-share", farFuture);
    // The product still resolves — the passport degrades, the page does not vanish.
    expect(product).not.toBeNull();
    expect(product?.batch).toBeNull();
  });

  it("marks options incompatible with the species, with a reason", async () => {
    const broiler = await getProductBySlug("namakkal-broiler-whole", NOW);
    const blocked = broiler?.cutOptions.filter((o) => !o.isAvailable) ?? [];
    expect(blocked.map((o) => o.code).sort()).toEqual(["EXTRA_MARROW", "NENJU_ELUMBU"]);
    for (const option of blocked) {
      expect(option.unavailableReason).toBeTruthy();
    }
  });

  it("leaves every option available on goat", async () => {
    const goat = await getProductBySlug("salem-black-mutton-curry-share", NOW);
    expect(goat?.cutOptions.every((o) => o.isAvailable)).toBe(true);
  });
});

describe("getCatalog", () => {
  it("returns the whole active range", async () => {
    const all = await getCatalog(ALL, NOW);
    expect(all).toHaveLength(16);
    expect(all.every((p) => p.shortDescription.length > 0)).toBe(true);
  });

  it("covers all five species", async () => {
    const all = await getCatalog(ALL, NOW);
    const seen = new Set(all.map((p) => p.species));
    for (const species of SPECIES_ORDER) expect(seen.has(species)).toBe(true);
  });

  it("filters by one species and by several", async () => {
    expect(await getCatalog({ species: ["GOAT"], styleCode: null }, NOW)).toHaveLength(5);
    expect(await getCatalog({ species: ["EGG"], styleCode: null }, NOW)).toHaveLength(3);
    expect(await getCatalog({ species: ["GOAT", "LAMB"], styleCode: null }, NOW)).toHaveLength(7);
  });

  it("filters by culinary style, and excludes broiler from a cut it cannot take", async () => {
    const chukka = await getCatalog({ species: [], styleCode: "CHUKKA" }, NOW);
    const nenju = await getCatalog({ species: [], styleCode: "NENJU_ELUMBU" }, NOW);
    expect(chukka).toHaveLength(13); // every weight product
    expect(nenju).toHaveLength(11); // minus the two broilers
    expect(nenju.some((p) => p.species === "BROILER")).toBe(false);
  });

  it("never returns an egg under a culinary style — the schema makes it impossible", async () => {
    for (const styleCode of ["BIRYANI", "CHUKKA", "KUZHAMBU", "NENJU_ELUMBU", "KEEMA"]) {
      const rows = await getCatalog({ species: [], styleCode }, NOW);
      expect(rows.some((p) => p.species === "EGG"), styleCode).toBe(false);
    }
  });

  it("returns nothing for a contradictory filter", async () => {
    expect(await getCatalog({ species: ["EGG"], styleCode: "CHUKKA" }, NOW)).toHaveLength(0);
  });

  it("ignores an unknown style rather than erroring", async () => {
    expect(await getCatalog({ species: [], styleCode: "NOT_A_CUT" }, NOW)).toHaveLength(0);
  });

  it("reports whether a card has a current batch", async () => {
    const now = await getCatalog(ALL, NOW);
    expect(now.every((p) => p.hasCurrentBatch)).toBe(true);
    const later = await getCatalog(ALL, new Date("2030-01-01T00:00:00.000Z"));
    expect(later.every((p) => !p.hasCurrentBatch)).toBe(true);
    expect(later).toHaveLength(16); // still browsable, just between batches
  });
});

describe("getCulinaryStyles", () => {
  it("returns the five styles, offal having become a product", async () => {
    const styles = await getCulinaryStyles();
    expect(styles.map((s) => s.code).sort()).toEqual(["BIRYANI", "CHUKKA", "KEEMA", "KUZHAMBU", "NENJU_ELUMBU"]);
    expect(styles.every((s) => s.labelTa !== null)).toBe(true);
  });
});

describe("getOrder", () => {
  it("returns a seeded order with its snapshot intact", async () => {
    const order = await getOrder("AFB-7K3M-2291");
    expect(order).not.toBeNull();
    if (!order) return;

    expect(order.items.length).toBeGreaterThan(0);
    expect(order.totalPaise).toBe(
      order.subtotalPaise + order.deliveryFeePaise + order.taxPaise + order.weightAdjustmentPaise,
    );
    expect(order.hubName.length).toBeGreaterThan(0);
    expect(order.slotStartsAt.getTime()).toBeLessThan(order.slotEndsAt.getTime());
  });

  it("carries the cut snapshot rather than a live join", async () => {
    const order = await getOrder("AFB-7K3M-2291");
    const weightItem = order?.items.find((i) => i.chosenG !== null);
    expect(weightItem?.cuts.length).toBe(3);
    for (const cut of weightItem?.cuts ?? []) {
      expect(cut.code).toBeTruthy();
      expect(cut.labelEn).toBeTruthy();
      expect(typeof cut.yieldFactorBps).toBe("number");
    }
  });

  it("is case-insensitive on the order number", async () => {
    expect(await getOrder("afb-7k3m-2291")).not.toBeNull();
  });

  it("returns null for an unknown order", async () => {
    expect(await getOrder("AFB-ZZZZ-0000")).toBeNull();
  });
});

describe("phoneMatches", () => {
  it("accepts the same number written either way", () => {
    expect(phoneMatches("+919000001142", "9000001142")).toBe(true);
    expect(phoneMatches("+919000001142", "+91 90000 01142")).toBe(true);
    expect(phoneMatches("+919000001142", "090000 01142")).toBe(true);
  });

  it("rejects a different number", () => {
    expect(phoneMatches("+919000001142", "9000009999")).toBe(false);
  });

  it("rejects a partial number, so the last four digits are not a key", () => {
    expect(phoneMatches("+919000001142", "1142")).toBe(false);
    expect(phoneMatches("+919000001142", "")).toBe(false);
  });
});
