"use client";

import { useTranslations } from "next-intl";
import type { VisorFulfillmentId } from "@/lib/visorFulfillment";
import {
  fulfillmentHasEngravingDiscount,
  VYZR_SUPPLIES_ENGRAVING_DISCOUNT_PERCENT,
} from "@/lib/visorFulfillment";

type Props = {
  value: VisorFulfillmentId | null;
  onChange: (value: VisorFulfillmentId) => void;
  /** Without the section label and divider, for use inside a configurator step. */
  bare?: boolean;
  /** Only when the engraving discount is actually applied at checkout. */
  showDiscount?: boolean;
};

export const FULFILLMENT_OPTIONS: VisorFulfillmentId[] = [
  "own_visor",
  "vyzr_supplies_visor",
  "dropoff_visor",
];

export function VisorFulfillmentPicker({ value, onChange, bare = false, showDiscount = false }: Props) {
  const t = useTranslations("Product");

  const options = (
    <div role="radiogroup" aria-label={t("fulfillmentLabel")} className="grid gap-2">
      {FULFILLMENT_OPTIONS.map((id) => {
        const active = value === id;
        return (
          <button
            key={id}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(id)}
            className={`flex min-h-[4rem] items-center gap-4 rounded-xl border px-4 py-3 text-left transition-colors ${
              active
                ? "border-accent bg-accent/[0.06]"
                : "border-black/12 hover:border-black/30 dark:border-white/12 dark:hover:border-white/30"
            }`}
          >
            <span
              className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                active ? "border-accent bg-accent" : "border-black/25 dark:border-white/25"
              }`}
              aria-hidden
            >
              {active ? <span className="h-1.5 w-1.5 rounded-full bg-white" /> : null}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-medium text-foreground">{t(`fulfillment_${id}_title`)}</span>
              <span className="mt-0.5 block text-xs text-muted">{t(`fulfillment_${id}_body`)}</span>
            </span>
            {showDiscount && fulfillmentHasEngravingDiscount(id) ? (
              <span className="shrink-0 font-mono text-[10px] uppercase tracking-wider text-accent">
                {t("fulfillmentDiscount", { percent: VYZR_SUPPLIES_ENGRAVING_DISCOUNT_PERCENT })}
              </span>
            ) : null}
          </button>
        );
      })}
    </div>
  );

  if (bare) return options;

  return (
    <div className="border-t border-black/10 pt-8 dark:border-white/10">
      <p className="mb-4 text-xs font-semibold uppercase tracking-[0.2em] text-foreground">{t("fulfillmentLabel")}</p>
      {options}
    </div>
  );
}
