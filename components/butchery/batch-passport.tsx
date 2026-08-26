import { ColdChainStrip } from "@/components/butchery/cold-chain-strip";
import { Tabular } from "@/components/ui/tabular";
import { formatIstDate, formatIstTime } from "@/lib/time";
import type { BatchPassportData } from "@/lib/queries/product";

/**
 * The signature element: a butcher's tag on kraft paper, slightly rotated, with a
 * stamped lab-clearance seal.
 *
 * This is the one place the design is allowed to be expressive. It is also the only
 * place --color-stamp-gold may appear, and one of two where --color-cold-blue may.
 *
 * If a product has no current batch this fails loudly in development and degrades to
 * "batch data pending" in production. It never renders a fabricated field —
 * a passport that invents its own provenance is worse than no passport.
 */

/** Age reads in months (OQ-14). A broiler therefore says "1 month"; its product copy
 *  states 38–42 days in prose, which is where the finer figure survives. */
function ageLabel(months: number): string {
  return months === 1 ? "1 month" : `${months} months`;
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-b border-[color:var(--color-kraft-shade)] py-2 last:border-b-0">
      <dt className="shrink-0 text-[11px] font-medium uppercase tracking-[0.08em] text-[color:var(--ink-on-kraft-quiet)]">
        {label}
      </dt>
      <dd className="text-right text-[13px] text-[color:var(--ink-on-kraft)]">{children}</dd>
    </div>
  );
}

export function BatchPassport({ batch }: { batch: BatchPassportData | null }) {
  if (batch === null) {
    if (process.env.NODE_ENV !== "production") {
      throw new Error(
        "BatchPassport rendered with no batch. Every active product needs a current batch — " +
          "run `pnpm db:seed`. In production this degrades to a pending notice rather than throwing.",
      );
    }
    return (
      <div className="rounded-[2px] border border-steel-line bg-steel p-6">
        <p className="text-sm text-ivory/72">Batch data pending for this product.</p>
      </div>
    );
  }

  return (
    <figure className="relative py-3">
      {/* Kraft, rotated a degree and a half. Paper has no border radius. */}
      <div className="-rotate-[1.2deg] bg-kraft px-6 pb-6 pt-5 text-[color:var(--ink-on-kraft)] shadow-[0_12px_28px_-14px_rgba(0,0,0,0.85)]">
        <div className="flex items-start justify-between gap-4 border-b-2 border-[color:var(--color-kraft-ink)] pb-3">
          <div>
            <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-[color:var(--ink-on-kraft-quiet)]">
              Batch passport
            </p>
            <p className="mt-0.5 text-xl leading-none sm:text-2xl">
              <Tabular>{batch.batchCode}</Tabular>
            </p>
          </div>

          {/* The lab-clearance stamp. Gold is decorative here by design — the
              certificate number below carries the meaning, so the seal never has to. */}
          <div
            className="mt-0.5 shrink-0 -rotate-[8deg] border-2 border-stamp-gold px-2 py-1 text-center"
            aria-hidden
          >
            <p className="text-[9px] font-semibold uppercase leading-tight tracking-[0.1em] text-stamp-gold">
              No antibiotic
              <br />
              residue
            </p>
          </div>
        </div>

        <dl className="mt-3">
          <Row label="Farm">
            {batch.farmName}
            <span className="block text-[color:var(--ink-on-kraft-quiet)]">
              {batch.village}, {batch.district}
            </span>
          </Row>
          <Row label="Age at dressing">
            <Tabular>{ageLabel(batch.livestockAgeMonths)}</Tabular>
          </Row>
          <Row label="Feed">
            <ul className="space-y-0.5">
              {batch.feedNotes.map((note) => (
                <li key={note}>{note}</li>
              ))}
            </ul>
          </Row>
          <Row label="Dressed">
            <Tabular>
              {formatIstDate(batch.dressedAt)}, {formatIstTime(batch.dressedAt)}
            </Tabular>
          </Row>
          <Row label="Lab clearance">
            <Tabular>{batch.labCertNumber}</Tabular>
            <span className="block text-[color:var(--ink-on-kraft-quiet)]">
              {batch.antibioticResidue === "NONE_DETECTED" ? "None detected" : batch.antibioticResidue}, certified{" "}
              <Tabular>{formatIstDate(batch.certifiedAt)}</Tabular>
            </span>
          </Row>
          <Row label="Sell by">
            <Tabular>{formatIstDate(batch.sellableUntil)}</Tabular>
          </Row>
        </dl>

        <div className="mt-4 border-t border-[color:var(--color-kraft-shade)] pt-3">
          <ColdChainStrip
            minC={batch.coldChainMinC}
            maxC={batch.coldChainMaxC}
            currentC={batch.currentTempC}
            recordedAt={batch.tempRecordedAt}
          />
        </div>
      </div>

      <figcaption className="sr-only">
        Batch passport for {batch.batchCode}, from {batch.farmName} in {batch.village}, {batch.district}.
      </figcaption>
    </figure>
  );
}
