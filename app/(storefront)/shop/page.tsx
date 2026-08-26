import Link from "next/link";
import { db } from "@/lib/db";

/** Placeholder catalogue. The filterable version lands in phase 5. */
export default async function ShopPage() {
  const products = await db.product.findMany({
    where: { isActive: true },
    orderBy: { sortOrder: "asc" },
    select: { slug: true, nameEn: true },
  });

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
      <h1 className="display text-4xl text-ivory">The range</h1>
      <ul className="mt-8 space-y-2">
        {products.map((product) => (
          <li key={product.slug}>
            <Link
              href={`/products/${product.slug}`}
              className="text-ivory/72 underline underline-offset-4 transition-colors duration-150 hover:text-ivory"
            >
              {product.nameEn}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
