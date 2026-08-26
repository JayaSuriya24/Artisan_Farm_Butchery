"use client";

import { useId } from "react";
import { Tamil } from "@/components/ui/tamil";
import { Tabular } from "@/components/ui/tabular";
import { formatBps, formatPaise } from "@/lib/money";
import type { CutOptionView } from "@/lib/queries/product";
import type { CutGroupCode } from "@/lib/schemas/cut-selection";

/**
 * The cut selector — the primary interaction on this site, not an afterthought.
 *
 * Each group is a proper ARIA radiogroup with roving tabindex, so a keyboard user
 * arrows between options within a group and tabs between groups, which is what a
 * radiogroup is for.
 *
 * Incompatible options are DISABLED with a stated reason, never hidden (§3.3). A
 * customer who wonders why their bird has no extra marrow deserves an answer, not an
 * absence.
 */

const GROUP_TITLES: Record<CutGroupCode, string> = {
  CULINARY_STYLE: "Culinary cut",
  FAT_TRIM: "Fat trim",
  BONE_RATIO: "Bone",
};

const GROUP_HINTS: Record<CutGroupCode, string> = {
  CULINARY_STYLE: "How the butcher breaks it down. This is where the yield moves most.",
  FAT_TRIM: "How much fat stays on.",
  BONE_RATIO: "Bone in, bone out, or extra marrow.",
};

function OptionCard({
  option,
  selected,
  onSelect,
  tabIndex,
  registerRef,
  onKeyDown,
}: {
  option: CutOptionView;
  selected: boolean;
  onSelect: () => void;
  tabIndex: number;
  registerRef: (node: HTMLButtonElement | null) => void;
  onKeyDown: (event: React.KeyboardEvent) => void;
}) {
  const reasonId = useId();
  const disabled = !option.isAvailable;

  return (
    <button
      ref={registerRef}
      type="button"
      role="radio"
      aria-checked={selected}
      aria-disabled={disabled || undefined}
      aria-describedby={disabled ? reasonId : undefined}
      tabIndex={tabIndex}
      onClick={disabled ? undefined : onSelect}
      onKeyDown={onKeyDown}
      title={disabled ? (option.unavailableReason ?? "Not available for this product") : undefined}
      className={`group relative w-full rounded-[2px] border p-3 text-left transition-colors duration-150 ${
        disabled
          ? "cursor-not-allowed border-steel-line/50 bg-transparent opacity-45"
          : selected
            ? "border-burgundy-line bg-burgundy-quiet"
            : "border-control-line bg-steel hover:border-ivory/70"
      }`}
    >
      <span className="flex items-baseline justify-between gap-2">
        <span className="text-sm font-medium text-ivory">{option.labelEn}</span>
        {option.addOnPerKgPaise > 0 && (
          <Tabular className="shrink-0 text-xs text-ivory/72">+{formatPaise(option.addOnPerKgPaise)}/kg</Tabular>
        )}
      </span>

      <Tamil className="mt-0.5 block text-ivory/72">{option.labelTa}</Tamil>

      {option.notes !== null && <span className="mt-1 block text-xs leading-snug text-ivory/58">{option.notes}</span>}

      <span className="mt-2 flex items-center gap-2 text-[11px] uppercase tracking-[0.08em] text-ivory/58">
        <Tabular>{formatBps(option.yieldFactorBps)} yield</Tabular>
      </span>

      {disabled && (
        <span id={reasonId} className="mt-1 block text-[11px] leading-snug text-ivory/72">
          {option.unavailableReason ?? "Not available for this product"}
        </span>
      )}
    </button>
  );
}

export function CutGroupPicker({
  group,
  options,
  selectedCode,
  onSelect,
}: {
  group: CutGroupCode;
  options: CutOptionView[];
  selectedCode: string | null;
  onSelect: (code: string) => void;
}) {
  const labelId = useId();
  const refs = new Map<string, HTMLButtonElement | null>();
  const selectable = options.filter((o) => o.isAvailable);

  // Arrow keys move between options inside a group, skipping the disabled ones —
  // the standard radiogroup contract, which a div full of buttons would not give.
  const handleKey = (event: React.KeyboardEvent, code: string) => {
    const keys = ["ArrowRight", "ArrowDown", "ArrowLeft", "ArrowUp", " ", "Enter"];
    if (!keys.includes(event.key)) return;
    event.preventDefault();

    if (event.key === " " || event.key === "Enter") {
      const option = options.find((o) => o.code === code);
      if (option?.isAvailable) onSelect(code);
      return;
    }

    const forward = event.key === "ArrowRight" || event.key === "ArrowDown";
    const index = selectable.findIndex((o) => o.code === code);
    const from = index === -1 ? 0 : index;
    const next = selectable[(from + (forward ? 1 : selectable.length - 1)) % selectable.length];
    if (!next) return;
    onSelect(next.code);
    refs.get(next.code)?.focus();
  };

  // With nothing selected yet, exactly one option must be tab-reachable.
  const rovingCode = selectedCode ?? selectable[0]?.code ?? null;

  return (
    <fieldset className="border-0 p-0">
      <legend id={labelId} className="mb-1 flex w-full items-baseline justify-between gap-3 p-0">
        <span className="text-xs font-medium uppercase tracking-[0.08em] text-ivory/58">{GROUP_TITLES[group]}</span>
      </legend>
      <p className="mb-2 text-xs text-ivory/58">{GROUP_HINTS[group]}</p>

      <div role="radiogroup" aria-labelledby={labelId} className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {options.map((option) => (
          <OptionCard
            key={option.code}
            option={option}
            selected={selectedCode === option.code}
            onSelect={() => onSelect(option.code)}
            tabIndex={option.code === rovingCode ? 0 : -1}
            registerRef={(node) => refs.set(option.code, node)}
            onKeyDown={(event) => handleKey(event, option.code)}
          />
        ))}
      </div>
    </fieldset>
  );
}
