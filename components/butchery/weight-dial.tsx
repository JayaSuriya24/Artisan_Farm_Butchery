"use client";

import { Tabular } from "@/components/ui/tabular";
import { formatGrams } from "@/lib/money";

/**
 * Weight selection. A range input plus explicit step buttons, because a slider alone
 * is miserable on a phone and unusable with a keyboard at 50 g precision.
 *
 * The input is the accessible control and carries the real value; the buttons are
 * conveniences beside it.
 */
export function WeightDial({
  value,
  minG,
  maxG,
  stepG,
  basisLabel,
  onChange,
}: {
  value: number;
  minG: number;
  maxG: number;
  stepG: number;
  basisLabel: string;
  onChange: (grams: number) => void;
}) {
  const clamp = (grams: number) => Math.min(maxG, Math.max(minG, grams));

  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor="weight-dial" className="text-xs font-medium uppercase tracking-[0.08em] text-ivory/58">
          Weight
        </label>
        <span className="text-xs text-ivory/58">{basisLabel}</span>
      </div>

      <div className="mt-2 flex items-stretch gap-2">
        <button
          type="button"
          onClick={() => onChange(clamp(value - stepG))}
          disabled={value <= minG}
          aria-label={`Decrease by ${stepG} grams`}
          className="h-12 w-12 shrink-0 rounded-[2px] border border-control-line text-lg text-ivory transition-colors duration-150 hover:border-ivory/70 disabled:cursor-not-allowed disabled:text-ivory/25 disabled:hover:border-control-line"
        >
          −
        </button>

        <output
          htmlFor="weight-dial"
          className="flex flex-1 items-center justify-center rounded-[2px] border border-control-line bg-steel"
        >
          <Tabular className="text-2xl font-medium text-ivory">{formatGrams(value)}</Tabular>
        </output>

        <button
          type="button"
          onClick={() => onChange(clamp(value + stepG))}
          disabled={value >= maxG}
          aria-label={`Increase by ${stepG} grams`}
          className="h-12 w-12 shrink-0 rounded-[2px] border border-control-line text-lg text-ivory transition-colors duration-150 hover:border-ivory/70 disabled:cursor-not-allowed disabled:text-ivory/25 disabled:hover:border-control-line"
        >
          +
        </button>
      </div>

      <input
        id="weight-dial"
        type="range"
        min={minG}
        max={maxG}
        step={stepG}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        aria-valuetext={formatGrams(value)}
        className="mt-3 h-1 w-full cursor-pointer appearance-none rounded-[1px] bg-steel-line accent-[color:var(--color-burgundy)]"
      />

      <div className="mt-1 flex justify-between text-[11px] text-ivory/58">
        <Tabular>{formatGrams(minG)}</Tabular>
        <Tabular>{formatGrams(maxG)}</Tabular>
      </div>
    </div>
  );
}
