/**
 * Verifies the contrast claims in docs/DESIGN-TOKENS and the plan, rather than
 * restating them. WCAG 2.1 relative luminance, AA thresholds: 4.5 for body text,
 * 3.0 for large text (>=24px or >=18.66px bold) and for UI component boundaries.
 */
const T = {
  "slate-black": "#14161A",
  steel: "#2B3138",
  "steel-line": "#3D454E",
  kraft: "#EDE4D3",
  "kraft-shade": "#DDD1BA",
  "kraft-ink": "#3A3128",
  ivory: "#F7F4EE",
  burgundy: "#7A2231",
  "burgundy-hover": "#8E2A3B",
  "cold-blue": "#4E90AE",
  "cold-blue-ink": "#3A6C82",
  "stamp-gold": "#9D7D4D",
  danger: "#FA6B52",
  "control-line": "#727A83",
  "burgundy-line": "#D14A60",
};

/** The card panel ground: steel at 40% over slate-black. Option and slot cards sit
 *  against this, not against steel, so that is what their borders are checked on. */
const PANEL = "#1D2126";

const hexToRgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const channel = (v) => {
  const s = v / 255;
  return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
};
const luminance = (hex) => {
  const [r, g, b] = hexToRgb(hex).map(channel);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
/** Alpha-composite a foreground over a background, for the derived ink levels. */
const over = (hex, alpha, bgHex) => {
  const f = hexToRgb(hex);
  const b = hexToRgb(bgHex);
  const mix = f.map((c, i) => Math.round(c * alpha + b[i] * (1 - alpha)));
  return "#" + mix.map((c) => c.toString(16).padStart(2, "0")).join("");
};
const ratio = (a, b) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

const CHECKS = [
  ["ivory on slate-black", T.ivory, T["slate-black"], 4.5, "body text"],
  ["ivory on steel", T.ivory, T.steel, 4.5, "body text on cards"],
  ["ivory/72 on slate-black", over(T.ivory, 0.72, T["slate-black"]), T["slate-black"], 4.5, "secondary text"],
  ["ivory/72 on steel", over(T.ivory, 0.72, T.steel), T.steel, 4.5, "secondary on cards"],
  ["ivory/58 on slate-black", over(T.ivory, 0.58, T["slate-black"]), T["slate-black"], 4.5, "tertiary/meta text"],
  ["ivory/58 on steel", over(T.ivory, 0.58, T.steel), T.steel, 4.5, "tertiary on cards"],
  ["ivory/58 on panel", over(T.ivory, 0.58, PANEL), PANEL, 4.5, "tertiary on the buy panel"],
  ["ivory on burgundy", T.ivory, T.burgundy, 4.5, "primary CTA label"],
  ["ivory on burgundy-hover", T.ivory, T["burgundy-hover"], 4.5, "CTA hover label"],
  ["cold-blue on slate-black", T["cold-blue"], T["slate-black"], 4.5, "temperature values"],
  ["cold-blue-ink on kraft", T["cold-blue-ink"], T.kraft, 4.5, "temperature on the passport"],
  ["danger on slate-black", T.danger, T["slate-black"], 4.5, "error text"],
  ["danger on steel", T.danger, T.steel, 4.5, "error text on cards"],
  ["kraft-ink on kraft", T["kraft-ink"], T.kraft, 4.5, "receipt and passport body"],
  ["kraft-ink/72 on kraft", over(T["kraft-ink"], 0.72, T.kraft), T.kraft, 4.5, "passport labels"],
  ["control-line on steel", T["control-line"], T.steel, 3.0, "input and option borders"],
  ["control-line on slate-black", T["control-line"], T["slate-black"], 3.0, "input borders on the page"],
  ["control-line on panel", T["control-line"], PANEL, 3.0, "option cards in the buy panel"],
  ["burgundy-line on steel", T["burgundy-line"], T.steel, 3.0, "selected-state border"],
  ["burgundy-line on panel", T["burgundy-line"], PANEL, 3.0, "selected option in the panel"],
  ["stamp-gold on kraft", T["stamp-gold"], T.kraft, 3.0, "lab seal (aria-hidden, duplicated in text)"],
];

// --color-steel-line is deliberately not checked against 3:1. It draws dividers and
// section rules, which are decoration; WCAG 1.4.11 governs borders that identify a
// control, and those use --color-control-line instead.

let failures = 0;
const rows = CHECKS.map(([name, fg, bg, threshold, use]) => {
  const r = ratio(fg, bg);
  const pass = r >= threshold;
  if (!pass) failures += 1;
  return { pair: name, ratio: `${r.toFixed(2)}:1`, needs: `${threshold}:1`, verdict: pass ? "pass" : "FAIL", use };
});
console.table(rows);

if (failures > 0) {
  console.error(`\n${failures} contrast pair(s) below their threshold.`);
  process.exit(1);
}
console.log("\nAll token pairs meet their WCAG AA threshold.");
