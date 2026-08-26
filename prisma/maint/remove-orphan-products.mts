/**
 * One-off: the phase 1 probe script seeded its own sample product, which survived
 * into the phase 2 catalogue as an extra row. Removes anything not in
 * prisma/seed/data/products.ts, along with its cut-option menu rows and batches.
 *
 * Approved for deletion by the user. It refuses to touch a product that any order
 * references, because an OrderItem's provenance must outlive a catalogue tidy-up.
 */
import "dotenv/config";
import { db } from "../../lib/db.js";
import { PRODUCTS } from "../seed/data/products.js";

const seeded = new Set(PRODUCTS.map((p) => p.slug));
const all = await db.product.findMany({ include: { _count: { select: { cutOptions: true, batches: true } } } });
const orphans = all.filter((p) => !seeded.has(p.slug));

if (orphans.length === 0) {
  console.log("No orphan products. Nothing to do.");
} else {
  console.table(
    orphans.map((p) => ({
      slug: p.slug,
      name: p.nameEn,
      cutOptionRows: p._count.cutOptions,
      batchRows: p._count.batches,
    })),
  );

  for (const product of orphans) {
    const referencingItems = await db.orderItem.count({ where: { productId: product.id } });
    if (referencingItems > 0) {
      console.warn(`SKIPPED ${product.slug}: ${referencingItems} order item(s) reference it.`);
      continue;
    }
    await db.productCutOption.deleteMany({ where: { productId: product.id } });
    await db.batch.deleteMany({ where: { productId: product.id } });
    await db.product.delete({ where: { id: product.id } });
    console.log(`Deleted ${product.slug} and its dependent rows.`);
  }
}

console.log("Products now:", await db.product.count());
await db.$disconnect();
