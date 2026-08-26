import Link from "next/link";
import { Tabular } from "@/components/ui/tabular";
import { Tamil } from "@/components/ui/tamil";
import { formatPaise } from "@/lib/money";
import { SPECIES_LABELS, type CatalogCard } from "@/lib/queries/catalog";

/** A Server Component. Nothing on a catalogue card is interactive but the link. */
export function ProductCard({ product }: { product: CatalogCard }) {
  const price =
    product.pricingBasis === "COUNT"
      ? `${formatPaise(product.pricePerUnitPaise ?? 0)} / ${product.unitLabel ?? "unit"}`
      : `${formatPaise(product.pricePerKgPaise ?? 0)} / kg`;

  const basis =
    product.pricingBasis === "COUNT"
      ? "by the unit"
      : product.pricingBasis === "GROSS"
        ? "on uncleaned weight"
        : "on dressed weight";

  return (
    <article className="group relative flex flex-col rounded-[4px] border border-steel-line bg-steel/40 p-5 transition-colors duration-150 hover:border-ivory/30">
      <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-ivory/58">
        {SPECIES_LABELS[product.species]}
      </p>

      <h2 className="display mt-2 text-xl leading-snug text-ivory">
        <Link href={`/products/${product.slug}`} className="after:absolute after:inset-0">
          {product.nameEn}
        </Link>
      </h2>
      <Tamil className="mt-0.5 block text-ivory/72">{product.nameTa}</Tamil>

      <p className="mt-3 flex-1 text-sm leading-relaxed text-ivory/72">{product.shortDescription}</p>

      {product.farmName !== null && (
        <p className="mt-4 text-xs text-ivory/58">
          {product.farmName}, {product.village}
        </p>
      )}

      <div className="mt-3 flex items-baseline justify-between gap-3 border-t border-steel-line pt-3">
        <Tabular className="text-base text-ivory">{price}</Tabular>
        <span className="text-xs text-ivory/58">{basis}</span>
      </div>

      {!product.hasCurrentBatch && (
        <p className="mt-2 text-xs text-ivory/58">Between batches — no current lot.</p>
      )}
    </article>
  );
}
