import { formatTenthsC } from "@/lib/money";

/**
 * The cold-chain band, with the recorded reading plotted inside it.
 *
 * This file and batch-passport.tsx are the ONLY two allowed to use --color-cold-blue
 * (scripts/lint-tokens.mjs enforces it). Blue on this site means a temperature and
 * nothing else, which is what makes the cold chain read as data rather than styling.
 *
 * OQ-5: the reading is a per-batch recorded value, not a live feed. When a batch
 * carries no reading the strip shows the band and says "reading pending" — it never
 * invents a number.
 */
export function ColdChainStrip({
  minC,
  maxC,
  currentC,
  recordedAt,
}: {
  minC: number;
  maxC: number;
  currentC: number | null;
  recordedAt: Date | null;
}) {
  // A little air either side of the band, so a reading sitting at the edge is still
  // visibly inside it rather than clipped to the rail's end.
  const padding = Math.max(10, Math.round((maxC - minC) * 0.35));
  const scaleMin = minC - padding;
  const scaleMax = maxC + padding;
  const position = (value: number) => ((value - scaleMin) / (scaleMax - scaleMin)) * 100;

  const bandLeft = position(minC);
  const bandWidth = position(maxC) - bandLeft;
  const inBand = currentC !== null && currentC >= minC && currentC <= maxC;

  return (
    <div>
      <div className="flex items-baseline justify-between gap-4">
        <span className="text-[11px] font-medium uppercase tracking-[0.08em] text-[color:var(--ink-on-kraft-quiet)]">
          Cold chain
        </span>
        <span className="tabular text-[13px] text-[color:var(--ink-on-kraft-quiet)]">
          {formatTenthsC(minC)} – {formatTenthsC(maxC)}
        </span>
      </div>

      <div className="relative mt-2 h-7">
        {/* The rail is the whole plausible range; the band is where this batch is held. */}
        <div className="absolute inset-x-0 top-3 h-[3px] rounded-[1px] bg-[color:var(--color-kraft-shade)]" />
        <div
          className="absolute top-3 h-[3px] rounded-[1px] bg-cold-blue-ink/35"
          style={{ left: `${bandLeft}%`, width: `${bandWidth}%` }}
        />
        {currentC !== null && (
          <span
            className="absolute top-1 h-[19px] w-[3px] -translate-x-1/2 rounded-[1px] bg-cold-blue-ink"
            style={{ left: `${position(currentC)}%` }}
            aria-hidden
          />
        )}
      </div>

      {currentC === null ? (
        <p className="text-[13px] text-[color:var(--ink-on-kraft-quiet)]">Reading pending</p>
      ) : (
        <p className="text-[13px] text-[color:var(--ink-on-kraft-quiet)]">
          <span className="tabular font-medium text-cold-blue-ink">{formatTenthsC(currentC)}</span>
          {inBand ? " — inside the band" : " — outside the band"}
          {recordedAt !== null && (
            <>
              {", recorded "}
              <span className="tabular">
                {new Intl.DateTimeFormat("en-IN", {
                  timeZone: "Asia/Kolkata",
                  day: "numeric",
                  month: "short",
                  hour: "numeric",
                  minute: "2-digit",
                  hour12: true,
                }).format(recordedAt)}
              </span>
            </>
          )}
        </p>
      )}
    </div>
  );
}
