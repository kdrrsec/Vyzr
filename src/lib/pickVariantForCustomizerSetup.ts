import type { CustomizerSetupId } from "@/lib/customizerSetup";
import type { ProductVariant } from "@/lib/shopify/types";

const SKU_MARKERS: Record<CustomizerSetupId, string[]> = {
  single: ["SINGLE", "1SIDE", "ONE-SIDE"],
  double: ["DOUBLE", "2SIDE", "TWO-SIDE"],
  full: ["FULL", "3SIDE", "TRIPLE"],
};

const TITLE_OR_OPTION_KEYWORDS: Record<CustomizerSetupId, string[]> = {
  single: ["single", "een kant", "één kant", "one side", "1-side", "één"],
  double: ["double", "dubbel", "twee", "two side", "2-side"],
  full: ["full", "volledig", "complete", "triple"],
};

function matchSetupInPool(
  pool: ProductVariant[],
  setup: CustomizerSetupId
): ProductVariant | null {
  const skuUpper = (sku: string | null | undefined) => (sku ?? "").toUpperCase();
  for (const marker of SKU_MARKERS[setup]) {
    const hit = pool.find((v) => skuUpper(v.sku).includes(marker));
    if (hit) return hit;
  }

  const keywords = TITLE_OR_OPTION_KEYWORDS[setup];
  const textMatches = (text: string) => {
    const t = text.trim().toLowerCase();
    return keywords.some((k) => t.includes(k));
  };

  for (const v of pool) {
    for (const opt of v.selectedOptions ?? []) {
      if (textMatches(opt.value) || textMatches(`${opt.name} ${opt.value}`)) {
        return v;
      }
    }
  }

  for (const v of pool) {
    if (textMatches(v.title)) return v;
  }

  return null;
}

/**
 * The Shopify variant for a visor customizer setup, matched by SKU markers, then option
 * values, then variant title. Shopify is the source of truth for price and availability:
 * there is deliberately no fallback to another variant or to a hardcoded price, so a missing
 * variant blocks checkout instead of selling the package at the wrong price.
 */
export function findVariantForCustomizerSetup(
  variants: ProductVariant[],
  setup: CustomizerSetupId
): ProductVariant | null {
  return (
    matchSetupInPool(variants.filter((v) => v.availableForSale), setup) ??
    matchSetupInPool(variants, setup)
  );
}
