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
  }
}

if (violations.length) {
  console.error("Semantic colour violations:\n" + violations.map((v) => "  " + v).join("\n"));
  process.exit(1);
}
console.log("lint:tokens clean — cold-blue and stamp-gold stayed semantic.");
