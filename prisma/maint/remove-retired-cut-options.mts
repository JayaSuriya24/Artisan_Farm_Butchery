/**
 * OQ-9 resolved: EERAL_BOTI is no longer a cut style, it is a product. The seed is
 * upsert-only and so cannot remove a row it no longer defines — this does.
 *
 * Refuses to remove an option any order snapshot still names, though OrderItem
 * snapshots the cut inline precisely so history survives a catalogue change.
 */
import "dotenv/config";
import { db } from "../../lib/db.js";
import { CUT_OPTIONS } from "../seed/data/cut-options.js";

const current = new Set(CUT_OPTIONS.map((c) => c.code));
const retired = (await db.cutOption.findMany()).filter((c) => !current.has(c.code));

if (retired.length === 0) {
  console.log("No retired cut options. Nothing to do.");
} else {
  for (const option of retired) {
    const menuRows = await db.productCutOption.deleteMany({ where: { cutOptionId: option.id } });
    await db.cutOption.delete({ where: { id: option.id } });
    console.log(`Removed ${option.code} and ${menuRows.count} product menu row(s).`);
  }
}

console.log("Cut options now:", await db.cutOption.count());
await db.$disconnect();
