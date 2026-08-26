import "server-only";
import { db } from "@/lib/db";
import type { CutGroup, PricingBasis, Species } from "@/lib/generated/prisma/enums";

/**
 * Read models for the storefront.
 *
 * These shapes are deliberately narrower than the Prisma rows: a client component
 * receiving a product must not also receive every column we happen to store. Dates
 * cross the boundary as Date objects, which Next serialises for us.
 */

export type BatchPassportData = {
  batchCode: string;
  farmName: string;
  village: string;
  district: string;
  livestockAgeMonths: number;
  feedNotes: string[];
  dressedAt: Date;
  coldChainMinC: number;
  coldChainMaxC: number;
  currentTempC: number | null;
  tempRecordedAt: Date | null;
  labCertNumber: string;
  antibioticResidue: string;
  certifiedAt: Date;
  sellableUntil: Date;
};

export type CutOptionView = {
  id: string;
  code: string;
  group: CutGroup;
  labelEn: string;
  labelTa: string | null;
  notes: string | null;
  yieldFactorBps: number;
  addOnPerKgPaise: number;
  isDefault: boolean;
  isAvailable: boolean;
  unavailableReason: string | null;
};

export type ProductDetail = {
  id: string;
  slug: string;
  nameEn: string;
  nameTa: string;
  species: Species;
  pricingBasis: PricingBasis;
  pricePerKgPaise: number | null;
  pricePerUnitPaise: number | null;
  unitLabel: string | null;
  minGrossG: number | null;
  maxGrossG: number | null;
  stepG: number | null;
  minUnits: number | null;
  maxUnits: number | null;
  shortDescription: string;
  story: string;
  farmStory: string;
  cutOptions: CutOptionView[];
  batch: BatchPassportData | null;
};

/**
 * The batch shown on a product page is the one still sellable, most recently dressed.
 * Superseded batches stay queryable so a past order keeps its provenance.
 */
function currentBatchOf(
  batches: Array<{
    batchCode: string;
    livestockAgeMonths: number;
    feedNotes: string[];
    dressedAt: Date;
    coldChainMinC: number;
    coldChainMaxC: number;
    currentTempC: number | null;
    tempRecordedAt: Date | null;
    labCertNumber: string;
    antibioticResidue: string;
    certifiedAt: Date;
    sellableUntil: Date;
    farm: { name: string; village: string; district: string; story: string };
  }>,
  now: Date,
): BatchPassportData | null {
  const sellable = batches
    .filter((b) => b.sellableUntil.getTime() > now.getTime())
    .sort((a, b) => b.dressedAt.getTime() - a.dressedAt.getTime());
  const chosen = sellable[0];
  if (!chosen) return null;

  return {
    batchCode: chosen.batchCode,
    farmName: chosen.farm.name,
    village: chosen.farm.village,
    district: chosen.farm.district,
    livestockAgeMonths: chosen.livestockAgeMonths,
    feedNotes: chosen.feedNotes,
    dressedAt: chosen.dressedAt,
    coldChainMinC: chosen.coldChainMinC,
    coldChainMaxC: chosen.coldChainMaxC,
    currentTempC: chosen.currentTempC,
    tempRecordedAt: chosen.tempRecordedAt,
    labCertNumber: chosen.labCertNumber,
    antibioticResidue: chosen.antibioticResidue,
    certifiedAt: chosen.certifiedAt,
    sellableUntil: chosen.sellableUntil,
  };
}

export async function getProductBySlug(slug: string, now: Date): Promise<ProductDetail | null> {
  const product = await db.product.findFirst({
    where: { slug, isActive: true },
    include: {
      batches: { include: { farm: true }, orderBy: { dressedAt: "desc" }, take: 10 },
      cutOptions: { include: { cutOption: true }, orderBy: { sortOrder: "asc" } },
    },
  });
  if (!product) return null;

  const batch = currentBatchOf(product.batches, now);
  const farmStory = product.batches[0]?.farm.story ?? "";

  return {
    id: product.id,
    slug: product.slug,
    nameEn: product.nameEn,
    nameTa: product.nameTa,
    species: product.species,
    pricingBasis: product.pricingBasis,
    pricePerKgPaise: product.pricePerKgPaise,
    pricePerUnitPaise: product.pricePerUnitPaise,
    unitLabel: product.unitLabel,
    minGrossG: product.minGrossG,
    maxGrossG: product.maxGrossG,
    stepG: product.stepG,
    minUnits: product.minUnits,
    maxUnits: product.maxUnits,
    shortDescription: product.shortDescription,
    story: product.story,
    farmStory,
    // Incompatible options are DISABLED, never hidden (CLAUDE.md §3.3), so they cross
    // the boundary carrying the reason the UI puts on hover and focus.
    cutOptions: product.cutOptions.map((link) => ({
      id: link.cutOption.id,
      code: link.cutOption.code,
      group: link.cutOption.group,
      labelEn: link.cutOption.labelEn,
      labelTa: link.cutOption.labelTa,
      notes: link.cutOption.notes,
      yieldFactorBps: link.cutOption.yieldFactorBps,
      addOnPerKgPaise: link.cutOption.addOnPerKgPaise,
      isDefault: link.cutOption.isDefault,
      isAvailable: link.isAvailable,
      unavailableReason: link.unavailableReason,
    })),
    batch,
  };
}

export async function getProductSlugs(): Promise<string[]> {
  const rows = await db.product.findMany({ where: { isActive: true }, select: { slug: true } });
  return rows.map((r) => r.slug);
}
