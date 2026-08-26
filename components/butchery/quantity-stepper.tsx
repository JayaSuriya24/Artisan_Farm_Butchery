"use client";

import { Tabular } from "@/components/ui/tabular";

/**
 * COUNT products only — eggs. There is no cut builder here and no yield chain,
 * because the schema makes a cut option on a COUNT product unrepresentable, not
 * merely hidden (CLAUDE.md §3.2).
 */
export function QuantityStepper({
  value,
  min,
  max,
  unitLabel,
  onChange,
}: {
  value: number;
  min: number;
  max: number;
  unitLabel: string;
  onChange: (units: number) => void;
}) {
  const step = min >= 12 ? 6 : 6;
  const clamp = (units: number) => Math.min(max, Math.max(min, units));

  return (
    <div>
      <label htmlFor="quantity-stepper" className="text-xs font-medium uppercase tracking-[0.08em] text-ivory/58">
        Quantity
      </label>

      <div className="mt-2 flex items-stretch gap-2">
        <button
          type="button"
          onClick={() => onChange(clamp(value - step))}
          disabled={value <= min}
          aria-label={`Remove ${step} ${unitLabel}s`}
          className="h-12 w-12 shrink-0 rounded-[2px] border border-control-line text-lg text-ivory transition-colors duration-150 hover:border-ivory/70 disabled:cursor-not-allowed disabled:text-ivory/25 disabled:hover:border-control-line"
        >
          −
        </button>

        <div className="flex flex-1 items-center justify-center rounded-[2px] border border-control-line bg-steel">
          <Tabular className="text-2xl font-medium text-ivory">{value}</Tabular>
          <span className="ml-2 text-sm text-ivory/72">
            {unitLabel}
            {value === 1 ? "" : "s"}
          </span>
        </div>

        <button
          type="button"
          onClick={() => onChange(clamp(value + step))}
          disabled={value >= max}
          aria-label={`Add ${step} ${unitLabel}s`}
          className="h-12 w-12 shrink-0 rounded-[2px] border border-control-line text-lg text-ivory transition-colors duration-150 hover:border-ivory/70 disabled:cursor-not-allowed disabled:text-ivory/25 disabled:hover:border-control-line"
        >
          +
        </button>
      </div>

      <input
        id="quantity-stepper"
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        aria-valuetext={`${value} ${unitLabel}s`}
        className="mt-3 h-1 w-full cursor-pointer appearance-none rounded-[1px] bg-steel-line accent-[color:var(--color-burgundy)]"
      />
    </div>
  );
}
