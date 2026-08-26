/**
 * Money is integer paise everywhere else in this codebase. This module is the only
 * place it becomes a string, and it is the display edge (CLAUDE.md §3.1).
 */

const WHOLE = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

const FRACTIONAL = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** 124_000 -> "₹1,240"; 124_050 -> "₹1,240.50". */
export function formatPaise(paise: number): string {
  if (!Number.isInteger(paise)) {
    throw new Error(`formatPaise expects integer paise, got ${paise}`);
  }
  const rupees = paise / 100;
  return paise % 100 === 0 ? WHOLE.format(rupees) : FRACTIONAL.format(rupees);
}

/** "₹470/kg" — for per-kilo prices. */
export function formatPaisePerKg(paise: number): string {
  return `${formatPaise(paise)}/kg`;
}

/** Signed, for the post-butchery weight adjustment line. */
export function formatPaiseSigned(paise: number): string {
  if (paise === 0) return formatPaise(0);
  return `${paise > 0 ? "+" : "−"}${formatPaise(Math.abs(paise))}`;
}

const GRAMS = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });

/**
 * 1240 -> "1.24 kg"; 820 -> "820 g"; 1005 -> "1,005 g".
 *
 * Kilograms only when the value divides evenly into two decimal places. An earlier
 * version rendered 1005 g as "1.00 kg" — visually identical to a flat kilo, with five
 * grams rounded out of sight. Net weights come off the yield chain as arbitrary grams
 * and land on the "you receive approx." line, so that was a number the customer could
 * be shown and not be told. Grams are the unit of truth here; kilograms are a
 * convenience, and only when they cost nothing.
 */
export function formatGrams(grams: number): string {
  if (!Number.isInteger(grams)) throw new Error(`formatGrams expects integer grams, got ${grams}`);
  if (grams < 1000 || grams % 10 !== 0) return `${GRAMS.format(grams)} g`;
  const kg = grams / 1000;
  return `${kg.toFixed(kg % 1 === 0 ? 0 : 2)} kg`;
}

/** 3100 basis points -> "31%". */
export function formatBps(bps: number): string {
  return `${Math.round(bps / 100)}%`;
}

/** Tenths of a degree Celsius -> "3.1 °C". */
export function formatTenthsC(tenths: number): string {
  return `${(tenths / 10).toFixed(1)} °C`;
}
