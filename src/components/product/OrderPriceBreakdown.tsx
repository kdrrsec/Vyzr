"use client";

import { useTranslations } from "next-intl";
import { formatMoney } from "@/lib/money";
import { VYZR_SUPPLIES_ENGRAVING_DISCOUNT_PERCENT } from "@/lib/visorFulfillment";

type Props = {
  engravingBase: string;
  engravingDiscounted: string;
  currency: string;
  showEngravingDiscount: boolean;
  /** VYZR sources the visor: its cost isn't part of this order total. */
  visorSeparate?: boolean;
};

/** Engraving price from the Shopify variant, with the fulfillment discount when one is applied at checkout. */
export function OrderPriceBreakdown({
  engravingBase,
  engravingDiscounted,
  currency,
  showEngravingDiscount,
  visorSeparate = false,
}: Props) {
  const t = useTranslations("Product");
  const total = showEngravingDiscount ? engravingDiscounted : engravingBase;

  return (
    <div className="space-y-2 rounded-xl border border-black/10 px-4 py-4 text-sm dark:border-white/10">
      {showEngravingDiscount ? (
        <div className="flex justify-between gap-4 text-muted">
          <span>
            {t("priceLineEngraving")}
            <span className="ml-2 text-[10px] uppercase tracking-wider text-accent">
              {t("engravingDiscountBadge", { percent: VYZR_SUPPLIES_ENGRAVING_DISCOUNT_PERCENT })}
            </span>
          </span>
          <span className="shrink-0 text-foreground/40 line-through">{formatMoney(engravingBase, currency)}</span>
        </div>
      ) : null}
      <div className="flex justify-between gap-4 font-medium text-foreground">
        <span>{t("priceLineTotal")}</span>
        <span className="shrink-0 text-lg tabular-nums">{formatMoney(total, currency)}</span>
      </div>
      {visorSeparate ? <p className="text-xs text-muted">{t("visorPricedSeparately")}</p> : null}
    </div>
  );
}
