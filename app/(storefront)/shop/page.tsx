import type { Metadata, Route } from "next";
import Link from "next/link";
import { PincodeGate } from "@/components/butchery/pincode-gate";
import { ProductCard } from "@/components/butchery/product-card";
import { Tamil } from "@/components/ui/tamil";
import { systemClock } from "@/lib/clock";
import type { Species } from "@/lib/generated/prisma/enums";
import { getCatalog, getCulinaryStyles, SPECIES_LABELS, SPECIES_ORDER } from "@/lib/queries/catalog";

export const metadata: Metadata = {
  title: "The range",
  description: "Goat, lamb, country chicken, broiler and eggs from named Tamil Nadu farms.",
};

/**
 * The catalogue. A Server Component driven by searchParams, so a filtered view has a
 * URL that can be shared, bookmarked and reached with the back button — which a
 * client-side filter state would not give.
 */

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function readSpecies(raw: string | string[] | undefined): Species[] {
  const values = raw === undefined ? [] : Array.isArray(raw) ? raw : raw.split(",");
  return values.filter((v): v is Species => (SPECIES_ORDER as string[]).includes(v));
}

/**
 * Builds the URL for toggling one filter, preserving the others.
 *
 * typedRoutes cannot verify a string assembled at runtime, so the cast is where that
 * guarantee stops. It is narrow: every path this returns is /shop with a query string.
 */
function toggleHref(
  current: { species: Species[]; style: string | null },
  change: { species?: Species; style?: string },
): Route {
  const params = new URLSearchParams();

  const species = change.species
    ? current.species.includes(change.species)
      ? current.species.filter((s) => s !== change.species)
      : [...current.species, change.species]
    : current.species;
  if (species.length > 0) params.set("species", species.join(","));

  const style = change.style ? (current.style === change.style ? null : change.style) : current.style;
  if (style !== null) params.set("style", style);

  const query = params.toString();
  return (query === "" ? "/shop" : `/shop?${query}`) as Route;
}

function FilterChip({ href, active, children }: { href: Route; active: boolean; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      aria-pressed={active}
      className={`inline-flex items-center gap-1.5 rounded-[2px] border px-3 py-1.5 text-sm transition-colors duration-150 ${
        active
          ? "border-burgundy-line bg-burgundy-quiet text-ivory"
          : "border-control-line text-ivory/72 hover:border-ivory/70 hover:text-ivory"
      }`}
    >
      {children}
    </Link>
  );
}

export default async function ShopPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const species = readSpecies(params.species);
  const styleParam = typeof params.style === "string" ? params.style : null;

  const [styles, products] = await Promise.all([
    getCulinaryStyles(),
    getCatalog({ species, styleCode: styleParam }, systemClock.now()),
  ]);

  const style = styles.some((s) => s.code === styleParam) ? styleParam : null;
  const current = { species, style };
  const filtered = species.length > 0 || style !== null;

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:py-14">
      <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0">
          <h1 className="display text-4xl text-ivory sm:text-5xl">The range</h1>
          <p className="mt-3 max-w-prose text-ivory/72">
            Every product names its farm, its village and the batch it came from.
          </p>

          <section className="mt-8" aria-labelledby="filter-species">
            <h2 id="filter-species" className="text-xs font-medium uppercase tracking-[0.08em] text-ivory/58">
              Animal
            </h2>
            <div className="mt-2 flex flex-wrap gap-2">
              {SPECIES_ORDER.map((option) => (
                <FilterChip
                  key={option}
                  href={toggleHref(current, { species: option })}
                  active={species.includes(option)}
                >
                  {SPECIES_LABELS[option]}
                </FilterChip>
              ))}
            </div>
          </section>

          <section className="mt-6" aria-labelledby="filter-style">
            <h2 id="filter-style" className="text-xs font-medium uppercase tracking-[0.08em] text-ivory/58">
              Culinary cut
            </h2>
            <p className="mt-1 text-sm text-ivory/58">
              Shows what can be cut this way. Eggs never appear here.
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              {styles.map((option) => (
                <FilterChip key={option.code} href={toggleHref(current, { style: option.code })} active={style === option.code}>
                  {option.labelEn}
                  <Tamil className="text-ivory/72">{option.labelTa}</Tamil>
                </FilterChip>
              ))}
            </div>
          </section>

          <div className="mt-6 flex items-baseline gap-4 border-t border-steel-line pt-6">
            <p className="text-sm text-ivory/58" aria-live="polite">
              {products.length} {products.length === 1 ? "product" : "products"}
            </p>
            {filtered && (
              <Link
                href="/shop"
                className="text-sm text-ivory/72 underline underline-offset-4 transition-colors duration-150 hover:text-ivory"
              >
                Clear filters
              </Link>
            )}
          </div>

          {products.length === 0 ? (
            <div className="mt-8 rounded-[4px] border border-steel-line bg-steel/40 p-8">
              <p className="text-ivory">Nothing matches those filters.</p>
              <p className="mt-2 text-sm text-ivory/72">
                Try one animal at a time, or{" "}
                <Link href="/shop" className="underline underline-offset-4 hover:text-ivory">
                  clear the filters
                </Link>{" "}
                to see the whole range.
              </p>
            </div>
          ) : (
            <ul className="mt-8 grid gap-4 sm:grid-cols-2">
              {products.map((product) => (
                <li key={product.slug} className="flex">
                  <ProductCard product={product} />
                </li>
              ))}
            </ul>
          )}
        </div>

        <aside className="lg:sticky lg:top-8 lg:h-fit">
          <h2 className="text-xs font-medium uppercase tracking-[0.08em] text-ivory/58">Delivery</h2>
          <div className="mt-3">
            <PincodeGate />
          </div>
        </aside>
      </div>
    </div>
  );
}
