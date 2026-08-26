"use client";

import { useMemo } from "react";
import { CutGroupPicker } from "@/components/butchery/cut-builder";
import { QuantityStepper } from "@/components/butchery/quantity-stepper";
import { WeightDial } from "@/components/butchery/weight-dial";
import { YieldReadout } from "@/components/butchery/yield-readout";
import { Button } from "@/components/ui/button";
import { Tabular } from "@/components/ui/tabular";
import { Tamil } from "@/components/ui/tamil";
import { formatPaise, formatPaisePerKg } from "@/lib/money";
import { quoteLine } from "@/lib/pricing";
import type { ProductDetail } from "@/lib/queries/product";
import { CUT_GROUPS, type CutGroupCode } from "@/lib/schemas/cut-selection";
import { useCartStore } from "@/stores/cart";
import { useCutBuilderStore } from "@/stores/cut-builder";
import { useLocationStore } from "@/stores/location";

/**
 * The buying panel: the only client component on the product page.
 *
 * It computes its preview by calling lib/pricing.ts directly — the same pure module
 * the Server Action uses. That is what §3.1 asks for: one source of truth with two
 * consumers, not a component doing its own arithmetic. Everything the preview needs
 * (per-kg price, cut yields, add-ons) is public display data already on the page,
 * so this needs no round-trip and updates within a frame.
 *
 * The server still recomputes before anything is written. This is a preview.
 */
export function BuyPanel({ product }: { product: ProductDetail }) {
  const isCount = product.pricingBasis === "COUNT";
  const stored = useCutBuilderStore();
  const { setChosenG, setQuantityUnits, selectCut } = stored;
  const addToCart = useCartStore((state) => state.add);
  const location = useLocationStore((state) => state.result);
  const locationHydrated = useLocationStore((state) => state.hydrated);
  const touched = stored.productSlug === product.slug;

  // The opening position is derived from the product, not seeded into the store by an
  // effect. Server and client therefore render the same panel on first paint: fully
  // configured, both weights showing, no shift when JavaScript arrives.
  const defaults = useMemo(() => {
    const minG = product.minGrossG ?? 1000;
    const maxG = product.maxGrossG ?? 1000;
    const stepG = product.stepG ?? 100;

    const cutCodes: Record<CutGroupCode, string | null> = {
      CULINARY_STYLE: null,
      FAT_TRIM: null,
      BONE_RATIO: null,
    };
    for (const group of CUT_GROUPS) {
      const inGroup = product.cutOptions.filter((o) => o.group === group && o.isAvailable);
      cutCodes[group] = inGroup.find((o) => o.isDefault)?.code ?? inGroup[0]?.code ?? null;
    }

    return {
      // Midway through the range, snapped to a step the butchery can actually cut.
      chosenG: minG + Math.round((maxG - minG) / 2 / stepG) * stepG,
      quantityUnits: product.minUnits ?? 6,
      cutCodes,
    };
  }, [product]);

  const chosenG = (touched ? stored.chosenG : null) ?? defaults.chosenG;
  const quantityUnits = (touched ? stored.quantityUnits : null) ?? defaults.quantityUnits;
  // Pulled out as three primitives before the memo, so the dependency is a stable
  // string rather than an object literal rebuilt on every render.
  const styleCode = (touched ? stored.cutCodes.CULINARY_STYLE : null) ?? defaults.cutCodes.CULINARY_STYLE;
  const trimCode = (touched ? stored.cutCodes.FAT_TRIM : null) ?? defaults.cutCodes.FAT_TRIM;
  const boneCode = (touched ? stored.cutCodes.BONE_RATIO : null) ?? defaults.cutCodes.BONE_RATIO;

  const cutCodes: Record<CutGroupCode, string | null> = useMemo(
    () => ({ CULINARY_STYLE: styleCode, FAT_TRIM: trimCode, BONE_RATIO: boneCode }),
    [styleCode, trimCode, boneCode],
  );

  const selectedCuts = useMemo(
    () =>
      CUT_GROUPS.map((group) => product.cutOptions.find((o) => o.code === cutCodes[group] && o.group === group)).filter(
        (o): o is NonNullable<typeof o> => o !== undefined,
      ),
    [cutCodes, product.cutOptions],
  );

  const ready = isCount || selectedCuts.length === CUT_GROUPS.length;

  const line = useMemo(() => {
    if (isCount) {
      return quoteLine({
        kind: "COUNT",
        pricePerUnitPaise: product.pricePerUnitPaise ?? 0,
        quantityUnits: Math.max(1, quantityUnits),
      });
    }
    if (!ready) return null;
    return quoteLine({
      kind: "WEIGHT",
      pricePerKgPaise: product.pricePerKgPaise ?? 0,
      chosenG: Math.max(1, chosenG),
      cuts: selectedCuts.map((c) => ({
        code: c.code,
        yieldFactorBps: c.yieldFactorBps,
        addOnPerKgPaise: c.addOnPerKgPaise,
      })),
    });
  }, [isCount, ready, product, quantityUnits, chosenG, selectedCuts]);

  // "uncleaned" for poultry, "dressed" for mutton. One formula, honest label (OQ-7).
  const billedLabel = product.pricingBasis === "GROSS" ? "uncleaned" : "dressed";

  const serviceable = location?.status === "SERVICEABLE";
  const canAdd = ready && line !== null && serviceable;
  const gateMessage = !locationHydrated
    ? "Checking where you are."
    : location === null
      ? "Enter your pincode above to add this to the cart."
      : serviceable
        ? "Prices are confirmed by the butchery before payment."
        : "We do not deliver to your pincode yet. Everything here is still yours to read.";

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-medium uppercase tracking-[0.08em] text-ivory/58">
          {isCount ? "Price per unit" : "Price"}
        </p>
        <p className="mt-1">
          <Tabular className="text-3xl text-ivory">
            {isCount
              ? `${formatPaise(product.pricePerUnitPaise ?? 0)} / ${product.unitLabel ?? "unit"}`
              : formatPaisePerKg(product.pricePerKgPaise ?? 0)}
          </Tabular>
        </p>
        {!isCount && (
          <p className="mt-1 text-xs text-ivory/58">
            Charged on the {billedLabel} weight you choose below.
          </p>
        )}
      </div>

      {isCount ? (
        <QuantityStepper
          value={quantityUnits}
          min={product.minUnits ?? 6}
          max={product.maxUnits ?? 60}
          unitLabel={product.unitLabel ?? "unit"}
          onChange={(units) => setQuantityUnits(product.slug, units)}
        />
      ) : (
        <>
          <WeightDial
            value={chosenG}
            minG={product.minGrossG ?? 500}
            maxG={product.maxGrossG ?? 3000}
            stepG={product.stepG ?? 100}
            basisLabel={billedLabel}
            onChange={(grams) => setChosenG(product.slug, grams)}
          />

          <div className="space-y-5 border-t border-steel-line pt-5">
            <h2 className="display text-lg text-ivory">Choose your cut</h2>
            {CUT_GROUPS.map((group) => (
              <CutGroupPicker
                key={group}
                group={group}
                options={product.cutOptions.filter((o) => o.group === group)}
                selectedCode={cutCodes[group]}
                onSelect={(code) => selectCut(product.slug, group, code)}
              />
            ))}
          </div>

          {line !== null && line.composedYieldBps !== null && line.estimatedNetG !== null && (
            <YieldReadout
              chosenG={chosenG}
              estimatedNetG={line.estimatedNetG}
              composedYieldBps={line.composedYieldBps}
              billedLabel={billedLabel}
            />
          )}
        </>
      )}

      <div className="border-t border-steel-line pt-5">
        {line !== null && line.addOnBreakdown.length > 0 && (
          <dl className="mb-3 space-y-1 text-sm">
            <div className="flex justify-between gap-4 text-ivory/72">
              <dt>{isCount ? "Units" : "Cut"}</dt>
              <dd>
                <Tabular>{formatPaise(line.basePaise)}</Tabular>
              </dd>
            </div>
            {line.addOnBreakdown.map((addOn) => {
              const option = selectedCuts.find((c) => c.code === addOn.code);
              return (
                <div key={addOn.code} className="flex justify-between gap-4 text-ivory/72">
                  <dt>{option?.labelEn ?? addOn.code}</dt>
                  <dd>
                    <Tabular>+{formatPaise(addOn.paise)}</Tabular>
                  </dd>
                </div>
              );
            })}
          </dl>
        )}

        <div className="flex items-baseline justify-between gap-4" aria-live="polite" aria-atomic="true">
          <span className="text-sm text-ivory/72">Total</span>
          <Tabular className="text-2xl text-ivory">
            {line === null ? "—" : formatPaise(line.linePaise)}
          </Tabular>
        </div>

        {/* The pincode gate blocks THIS, not browsing (§3.5). Everything above is
            readable from anywhere in the country. */}
        <Button
          size="lg"
          className="mt-4 w-full"
          disabled={!canAdd}
          onClick={() => {
            if (!canAdd) return;
            addToCart(
              isCount
                ? { kind: "COUNT", productSlug: product.slug, quantityUnits }
                : {
                    kind: "WEIGHT",
                    productSlug: product.slug,
                    chosenG,
                    cutCodes: {
                      CULINARY_STYLE: styleCode ?? "",
                      FAT_TRIM: trimCode ?? "",
                      BONE_RATIO: boneCode ?? "",
                    },
                  },
            );
          }}
        >
          Add to cart
        </Button>
        <p className="mt-2 text-center text-xs text-ivory/58">{gateMessage}</p>
      </div>

      <p className="sr-only">
        {product.nameEn}. <Tamil>{product.nameTa}</Tamil>
      </p>
    </div>
  );
}
