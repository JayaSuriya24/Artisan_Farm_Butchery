import "server-only";
import { db } from "@/lib/db";
import type { PricingBasis, Species } from "@/lib/generated/prisma/enums";

/**
 * Catalogue reads. Filtering happens in the database rather than in the page, so a
 * filtered view is one query and stays correct as the range grows.
 */

export type CatalogCard = {
  slug: string;
  nameEn: string;
  nameTa: string;
  species: Species;
  pricingBasis: PricingBasis;
  pricePerKgPaise: number | null;
  pricePerUnitPaise: number | null;
  unitLabel: string | null;
  shortDescription: string;
  farmName: string | null;
  village: string | null;
  /** Null when no sellable batch exists — the card says so rather than implying stock. */
  hasCurrentBatch: boolean;
};

export type CatalogFilters = {
  species: Species[];
  styleCode: string | null;
};

export const SPECIES_ORDER: Species[] = ["GOAT", "LAMB", "COUNTRY_CHICKEN", "BROILER", "EGG"];

export const SPECIES_LABELS: Record<Species, string> = {
  GOAT: "Goat",
  LAMB: "Lamb",
  COUNTRY_CHICKEN: "Country chicken",
  BROILER: "Broiler",
  EGG: "Eggs",
};

export async function getCatalog(filters: CatalogFilters, now: Date): Promise<CatalogCard[]> {
  const products = await db.product.findMany({
    where: {
      isActive: true,
      ...(filters.species.length > 0 ? { species: { in: filters.species } } : {}),
      // Filtering by culinary style means "products this cut can be made from", which
      // is exactly the ProductCutOption menu — and it excludes eggs for free, since a
      // COUNT product cannot have a row in that table at all.
      ...(filters.styleCode !== null
        ? { cutOptions: { some: { isAvailable: true, cutOption: { code: filters.styleCode } } } }
        : {}),
    },
    orderBy: { sortOrder: "asc" },
    include: {
      batches: {
        where: { sellableUntil: { gt: now } },
        orderBy: { dressedAt: "desc" },
        take: 1,
        include: { farm: { select: { name: true, village: true } } },
      },
    },
  });

  return products.map((product) => {
    const batch = product.batches[0];
    return {
      slug: product.slug,
      nameEn: product.nameEn,
      nameTa: product.nameTa,
      species: product.species,
      pricingBasis: product.pricingBasis,
      pricePerKgPaise: product.pricePerKgPaise,
      pricePerUnitPaise: product.pricePerUnitPaise,
      unitLabel: product.unitLabel,
      shortDescription: product.shortDescription,
      farmName: batch?.farm.name ?? null,
      village: batch?.farm.village ?? null,
      hasCurrentBatch: batch !== undefined,
    };
  });
}

export type StyleFilterOption = { code: string; labelEn: string; labelTa: string | null };

/** The culinary styles, for the filter row. Trim and bone are not browse axes. */
export async function getCulinaryStyles(): Promise<StyleFilterOption[]> {
  const options = await db.cutOption.findMany({
    where: { group: "CULINARY_STYLE" },
    orderBy: { sortOrder: "asc" },
    select: { code: true, labelEn: true, labelTa: true },
  });
  return options;
}
