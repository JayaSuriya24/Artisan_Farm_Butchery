/**
 * One-off: the phase 1 probe script seeded its own sample product, which then
 * survived into the phase 2 catalogue as an extra row. This deactivates anything not
 * in prisma/seed/data/products.ts. It deletes nothing — removal is the user's call.
 */
import "dotenv/config";
import { db } from "../../lib/db.js";
import { PRODUCTS } from "../seed/data/products.js";

const seeded = new Set(PRODUCTS.map((p) => p.slug));
const all = await db.product.findMany({ include: { _count: { select: { cutOptions: true, batches: true } } } });
const orphans = all.filter((p) => !seeded.has(p.slug));

console.log("Orphan products left behind by the phase 1 probe script:");
console.table(
  orphans.map((p) => ({
    slug: p.slug,
    name: p.nameEn,
    wasActive: p.isActive,
    cutOptionRows: p._count.cutOptions,
    batchRows: p._count.batches,
  })),
);

for (const p of orphans) {
  await db.product.update({ where: { id: p.id }, data: { isActive: false } });
}

console.log("Deactivated (isActive = false). NOT deleted — removal is your call.");
console.log("Active products now:", await db.product.count({ where: { isActive: true } }));
await db.$disconnect();
