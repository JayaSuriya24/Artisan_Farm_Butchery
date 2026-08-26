import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BatchPassport } from "@/components/butchery/batch-passport";
import { BuyPanel } from "@/components/butchery/buy-panel";
import { PincodeGate } from "@/components/butchery/pincode-gate";
import { Tag } from "@/components/ui/tag";
import { Tamil } from "@/components/ui/tamil";
import { systemClock } from "@/lib/clock";
import { getProductBySlug } from "@/lib/queries/product";

/**
 * The product page. A Server Component: it reads the database, and hands the one
 * interactive leaf — the buy panel — exactly the data that panel needs.
 *
 * On desktop the batch passport sits above the fold beside the buying controls
 * (CLAUDE.md §7), because provenance is the argument for the price, and burying it
 * below the story would make it a footnote.
 */

const SPECIES_LABELS: Record<string, string> = {
  GOAT: "Goat",
  LAMB: "Lamb",
  COUNTRY_CHICKEN: "Country chicken",
  BROILER: "Broiler",
  EGG: "Eggs",
};

const BASIS_EXPLAINERS: Record<string, string> = {
  GROSS:
    "Sold on uncleaned weight, which is how live-weight poultry is priced across Tamil Nadu. " +
    "You choose the weight you pay for; the dressed weight you receive is shown beside it before you order.",
  NET:
    "Sold on dressed weight — the carcass as it arrives from the farm, before your cut is made. " +
    "You choose the weight you pay for; what reaches you after cutting is shown beside it.",
  COUNT: "Sold by the unit. No cut selection applies.",
};

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const product = await getProductBySlug(slug, systemClock.now());
  if (!product) return { title: "Product not found" };
  return { title: product.nameEn, description: product.shortDescription };
}

export default async function ProductPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const product = await getProductBySlug(slug, systemClock.now());
  if (!product) notFound();

  return (
    <article className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:py-14">
      <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_400px] lg:gap-14">
        {/* ---------------------------------------------------- left column */}
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <Tag>{SPECIES_LABELS[product.species] ?? product.species}</Tag>
            <Tag>{product.pricingBasis === "COUNT" ? "By the unit" : `By ${product.pricingBasis === "GROSS" ? "uncleaned" : "dressed"} weight`}</Tag>
          </div>

          <h1 className="display mt-4 text-4xl leading-[1.1] text-ivory sm:text-5xl">{product.nameEn}</h1>
          <Tamil className="mt-2 block text-2xl text-ivory/72">{product.nameTa}</Tamil>

          <p className="mt-5 max-w-prose text-lg leading-relaxed text-ivory/72">{product.shortDescription}</p>

          <div className="mt-8 max-w-md">
            <BatchPassport batch={product.batch} />
          </div>

          <section className="mt-12 max-w-prose">
            <h2 className="display text-xl text-ivory">About this cut</h2>
            <p className="mt-3 leading-relaxed text-ivory/72">{product.story}</p>
          </section>

          {product.farmStory !== "" && (
            <section className="mt-10 max-w-prose">
              <h2 className="display text-xl text-ivory">
                {product.batch === null ? "The farm" : `${product.batch.farmName}`}
              </h2>
              {product.batch !== null && (
                <p className="mt-1 text-sm text-ivory/46">
                  {product.batch.village}, {product.batch.district} district
                </p>
              )}
              <p className="mt-3 leading-relaxed text-ivory/72">{product.farmStory}</p>
            </section>
          )}

          <section className="mt-10 max-w-prose border-t border-steel-line pt-6">
            <h2 className="text-xs font-medium uppercase tracking-[0.08em] text-ivory/46">What you are buying</h2>
            <p className="mt-2 leading-relaxed text-ivory/72">{BASIS_EXPLAINERS[product.pricingBasis]}</p>
          </section>
        </div>

        {/* ---------------------------------------------------- right column */}
        <aside className="space-y-4">
          {/* The gate sits with the buying controls because that is what it gates.
              It never blocks the page above it. */}
          <PincodeGate />

          <div className="rounded-[4px] border border-steel-line bg-steel/40 p-5 sm:p-6">
            <BuyPanel product={product} />
          </div>
        </aside>
      </div>
    </article>
  );
}
