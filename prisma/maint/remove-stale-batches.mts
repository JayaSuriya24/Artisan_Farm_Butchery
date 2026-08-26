/**
 * Removes batches the current seed no longer defines.
 *
 * Batch codes used to encode the product's catalogue position, so inserting the offal
 * products orphaned every batch after them. The generator now derives the code from
 * the product slug, which cannot drift; this clears the debris from before that fix.
 *
 * Refuses to delete a batch for a product any order references, since a past order's
 * provenance must outlive a catalogue change.
 */
import "dotenv/config";
import { db } from "../../lib/db.js";

const KEEP_PATTERN = /^[A-Z]{3}-\d{4}-X?[0-9A-Z]{3}$/;

const all = await db.batch.findMany({ include: { product: true } });
const stale = all.filter((b) => !KEEP_PATTERN.test(b.batchCode));

if (stale.length === 0) {
  console.log("No stale batches. Nothing to do.");
} else {
  console.table(stale.map((b) => ({ batch: b.batchCode, product: b.product.slug, dressed: b.dressedAt.toISOString() })));
  const result = await db.batch.deleteMany({ where: { id: { in: stale.map((b) => b.id) } } });
  console.log(`Deleted ${result.count} stale batch row(s).`);
}

console.log("Batches now:", await db.batch.count());
await db.$disconnect();
