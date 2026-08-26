// CLAUDE.md §6: --cold-blue and --stamp-gold are semantic, not decorative.
// That rule is only real if it is mechanical, so this fails the build when either
// token escapes the two components allowed to use it.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const ROOTS = ["app", "components", "stores"];
const ALLOWED = new Map([
  ["cold-blue", ["components/butchery/cold-chain-strip.tsx", "components/butchery/batch-passport.tsx", "app/globals.css"]],
  ["stamp-gold", ["components/butchery/batch-passport.tsx", "app/globals.css"]],
]);

function walk(dir, out = []) {
  let entries;
  try { entries = readdirSync(dir); } catch { return out; }
  for (const e of entries) {
    const p = join(dir, e);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (/\.(tsx?|css)$/.test(e)) out.push(p);
  }
  return out;
}

/**
 * .ta sets font-size: 1.12em and is declared after Tailwind's utilities, so a text-*
 * class on the same element is silently discarded — the Tamil renders at the wrong
 * size and nothing warns you. Size the parent instead and let .ta scale from it.
 */
const TAMIL_SIZE_CLASH = /className="[^"]*\bta\b[^"]*"/g;
const SIZE_UTILITY = /\b(sm:|md:|lg:|xl:)?text-(xs|sm|base|lg|xl|2xl|3xl|4xl|5xl|6xl|7xl|\[[^\]]*rem\])\b/;

const violations = [];
for (const root of ROOTS) {
  for (const file of walk(root)) {
    const rel = relative(process.cwd(), file);
    const text = readFileSync(file, "utf8");
    for (const [token, allowed] of ALLOWED) {
      if (text.includes(token) && !allowed.includes(rel)) {
        violations.push(`${rel}: uses --${token}, which is reserved for ${allowed.join(", ")}`);
      }
    }

    for (const match of text.match(TAMIL_SIZE_CLASH) ?? []) {
      // The .ta class must be a whole class, not a fragment of another one.
      const classes = match.slice('className="'.length, -1).split(/\s+/);
      if (!classes.includes("ta")) continue;
      if (SIZE_UTILITY.test(match)) {
        violations.push(
          `${rel}: a text size sits on the same element as .ta — .ta overrides it. ` +
            `Put the size on the parent instead. (${match.slice(0, 90)})`,
        );
      }
    }
  }
}

if (violations.length) {
  console.error("Design rule violations:\n" + violations.map((v) => "  " + v).join("\n"));
  process.exit(1);
}
console.log("lint:tokens clean — semantic colours held, and no Tamil node fights its own size.");
