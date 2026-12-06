"use client";

import { useTranslations } from "next-intl";
import { useCallback, useEffect, useMemo, useState } from "react";
import { CalendlyInlineWidget } from "@/components/product/CalendlyInlineWidget";
import { CheckoutButton } from "@/components/product/CheckoutButton";
import { CustomVisorConfigurator } from "@/components/product/CustomVisorConfigurator";
import { HelmetPicker } from "@/components/product/HelmetPicker";
import { OrderPriceBreakdown } from "@/components/product/OrderPriceBreakdown";
import { ProductDescription } from "@/components/product/ProductDescription";
import { ProductGallery } from "@/components/product/ProductGallery";
import { ProductInfoAccordions } from "@/components/product/ProductInfoAccordions";
import { VisorFulfillmentPicker } from "@/components/product/VisorFulfillmentPicker";
import { buildCustomUploadLineAttributes } from "@/lib/designUpload/lineAttributes";
import { uploadDesignsForCart } from "@/lib/designUpload/client";
import { formatMoney } from "@/lib/money";
import { slotsForSetup, type CustomizerSetupId } from "@/lib/customizerSetup";
import { findVariantForCustomizerSetup } from "@/lib/pickVariantForCustomizerSetup";
import type { ShopifyProduct } from "@/lib/shopify/types";
import { getVisorById } from "@/lib/visorCatalog";
import {
  buildFulfillmentLineAttributes,
  discountedEngravingAmount,
  fulfillmentHasEngravingDiscount,
  type VisorFulfillmentId,
} from "@/lib/visorFulfillment";
import { useCustomizerStore } from "@/store/useCustomizerStore";

type Props = {
  product: ShopifyProduct;
  designUploadConfigured?: boolean;
  /** Shopify couldn't be reached, so the product shown is a preview whose variants can't be ordered. */
  orderingUnavailable?: boolean;
  /** A Shopify discount code exists for the sourcing/drop-off engraving discount, so it is really applied at checkout. */
  engravingDiscountEnabled?: boolean;
};

const SETUP_IDS: CustomizerSetupId[] = ["single", "double", "full"];

export type PackageOffer = { variantId: string; amount: string; currency: string; available: boolean };

export function ProductConfigurator({
  product,
  designUploadConfigured = true,
  orderingUnavailable = false,
  engravingDiscountEnabled = false,
}: Props) {
  const t = useTranslations("Product");
  const tc = useTranslations("Customizer");
  const tcfg = useTranslations("Configurator");
  const reset = useCustomizerStore((s) => s.reset);
  const setup = useCustomizerStore((s) => s.setup);
  const singleSide = useCustomizerStore((s) => s.singleSide);
  const uploads = useCustomizerStore((s) => s.uploads);
  const transforms = useCustomizerStore((s) => s.transforms);

  const isStandard = product.visor.mode === "standard";
  const isCustomUpload = product.visor.mode === "custom_upload";

  // Nothing is preselected: each choice reveals the next step.
  const [fulfillmentChoice, setFulfillmentChoice] = useState<VisorFulfillmentId | null>(null);
  const [selectedVariantId, setSelectedVariantId] = useState<string | null>(null);
  const fulfillment: VisorFulfillmentId = fulfillmentChoice ?? "own_visor";
  const [selectedVisorId, setSelectedVisorId] = useState<string | null>(null);
  const [calendlyBooked, setCalendlyBooked] = useState(false);
  const [ipConfirmed, setIpConfirmed] = useState(false);
  const [visorTermsConfirmed, setVisorTermsConfirmed] = useState(false);

  const calendlyUrl = process.env.NEXT_PUBLIC_CALENDLY_DROPOFF_URL ?? null;

  useEffect(() => {
    setSelectedVisorId(null);
    setFulfillmentChoice(null);
    setSelectedVariantId(null);
    setCalendlyBooked(false);
    setIpConfirmed(false);
    setVisorTermsConfirmed(false);
  }, [product.id, isCustomUpload]);

  // The helmet stays selected: the catalog is the same for every fulfillment method.
  const onFulfillmentChange = (next: VisorFulfillmentId) => {
    if (next !== fulfillmentChoice) {
      setCalendlyBooked(false);
      setVisorTermsConfirmed(false);
    }
    setFulfillmentChoice(next);
  };

  const onSelectedVisorIdChange = (id: string | null) => {
    if (id !== selectedVisorId) setVisorTermsConfirmed(false);
    setSelectedVisorId(id);
  };

  // The rights declaration covers the artwork as uploaded; new artwork needs a fresh confirmation.
  useEffect(() => {
    setIpConfirmed(false);
  }, [uploads.left, uploads.right, uploads.top]);

  const selectedVisor = useMemo(
    () => getVisorById(selectedVisorId),
    [selectedVisorId]
  );

  const isDropoff = fulfillment === "dropoff_visor";
  // The discount is only shown when the checkout really applies it (see cart action).
  const discountApplies = engravingDiscountEnabled && fulfillmentHasEngravingDiscount(fulfillment);
  const applyVyzrSuppliesDiscount = discountApplies;

  // Shopify is the only source of package prices; a preview product (Shopify unreachable) shows none.
  const packageOffers = useMemo(() => {
    const offers: Partial<Record<CustomizerSetupId, PackageOffer>> = {};
    if (!isCustomUpload || orderingUnavailable) return offers;
    for (const id of SETUP_IDS) {
      const v = findVariantForCustomizerSetup(product.variants, id);
      if (v) offers[id] = { variantId: v.id, amount: v.price.amount, currency: v.price.currencyCode, available: v.availableForSale };
    }
    return offers;
  }, [isCustomUpload, orderingUnavailable, product.variants]);

  const variant = useMemo(() => {
    if (isCustomUpload) {
      return setup ? findVariantForCustomizerSetup(product.variants, setup) : null;
    }
    if (product.variants.length === 1) return product.variants[0];
    return product.variants.find((v) => v.id === selectedVariantId) ?? null;
  }, [product, isCustomUpload, setup, selectedVariantId]);

  // Ready-made designs: a package choice only when Shopify has more than one variant.
  const hasPackageChoice = !isCustomUpload && product.variants.length > 1;

  useEffect(() => {
    reset();
  }, [product.id, reset]);

  const customUploadReady = useMemo(() => {
    if (!isCustomUpload) return true;
    if (!setup) return false;
    return slotsForSetup(setup, singleSide).every((slot) => {
      const u = uploads[slot];
      return typeof u === "string" && u.trim().length > 0;
    });
  }, [isCustomUpload, setup, singleSide, uploads.left, uploads.right, uploads.top]);

  const fulfillmentLabels = useMemo(
    () => ({
      attrFulfillment: t("attrFulfillment"),
      attrFulfillmentOwn: t("attrFulfillmentOwn"),
      attrFulfillmentVyzr: t("attrFulfillmentVyzr"),
      attrFulfillmentDropoff: t("attrFulfillmentDropoff"),
      attrDropoffBooking: t("attrDropoffBooking"),
      attrHelmet: t("attrHelmet"),
      attrVisorModel: t("attrVisorModel"),
      attrVisorPrice: t("attrVisorPrice"),
    }),
    [t]
  );

  const fulfillmentReady = useMemo(() => Boolean(selectedVisor), [selectedVisor]);
  const visorTermsReady = fulfillment !== "vyzr_supplies_visor" || visorTermsConfirmed;
  const confirmationAttributes = useMemo(() => {
    const confirmed = t("attrConfirmedByCustomer");
    const attrs: { key: string; value: string }[] = [];
    if (fulfillment === "vyzr_supplies_visor" && visorTermsConfirmed) {
      attrs.push({ key: t("attrWrongVisorPolicy"), value: confirmed });
    }
    if (isCustomUpload && ipConfirmed) {
      attrs.push({ key: t("attrIpDeclaration"), value: confirmed });
    }
    return attrs;
  }, [t, fulfillment, visorTermsConfirmed, isCustomUpload, ipConfirmed]);

  const extraCartLines = useMemo(() => {
    if (fulfillment !== "vyzr_supplies_visor" || !selectedVisor?.shopifyVariantId) {
      return undefined;
    }
    return [{ merchandiseId: selectedVisor.shopifyVariantId, quantity: 1 }];
  }, [fulfillment, selectedVisor]);

  const lineAttributes = useMemo(() => {
    if (!isStandard) return undefined;
    return [
      ...buildFulfillmentLineAttributes(fulfillment, {
        selectedVisor,
        labels: fulfillmentLabels,
      }),
      ...confirmationAttributes,
    ];
  }, [isStandard, fulfillment, selectedVisor, fulfillmentLabels, confirmationAttributes]);

  const resolveCustomLineAttributes = useCallback(async () => {
    if (!isCustomUpload || !setup) return undefined;
    const urls = await uploadDesignsForCart(setup, uploads, singleSide);
    const uploadAttrs = buildCustomUploadLineAttributes(
      setup,
      urls,
      {
        setupKey: t("attrSetup"),
        setupSummary: variant
          ? `${tc(`setupName_${setup}`)} · ${formatMoney(variant.price.amount, variant.price.currencyCode)}`
          : tc(`setupName_${setup}`),
        slotLeft: tc("cartSlot_left"),
        slotRight: tc("cartSlot_right"),
        slotTop: tc("cartSlot_top"),
      },
      singleSide
    );
    const fulfillmentAttrs = buildFulfillmentLineAttributes(fulfillment, {
      selectedVisor,
      labels: fulfillmentLabels,
    });
    return [...fulfillmentAttrs, ...uploadAttrs, ...confirmationAttributes, { key: "_vyzr_layout", value: JSON.stringify({ version: 1, model: "arai-rx7gp", zones: Object.fromEntries(slotsForSetup(setup, singleSide).map(slot => [slot, transforms[slot]])) }) }];
  }, [
    isCustomUpload,
    setup,
    singleSide,
    uploads,
    transforms,
    fulfillment,
    selectedVisor,
    fulfillmentLabels,
    confirmationAttributes,
    variant,
    t,
    tc,
  ]);

  const engravingPrice = useMemo(() => {
    if (!variant) return null;
    const base = variant.price.amount;
    const discounted = discountApplies ? discountedEngravingAmount(base, fulfillment) : base;
    const currency = variant.price.currencyCode;
    const showDiscount = discountApplies && discounted !== base;
    return {
      base,
      discounted,
      currency,
      showDiscount,
    };
  }, [variant, fulfillment, discountApplies]);

  // Lowest price among packages that can be ordered right now (else among all matched packages).
  const startingPrice = useMemo(() => {
    const offers = Object.values(packageOffers);
    const pool = offers.some((o) => o.available) ? offers.filter((o) => o.available) : offers;
    if (!pool.length) return null;
    const lowest = pool.reduce((a, b) => (Number.parseFloat(b.amount) < Number.parseFloat(a.amount) ? b : a));
    return formatMoney(lowest.amount, lowest.currency);
  }, [packageOffers]);

  const price = useMemo(() => {
    if (isCustomUpload) {
      if (setup && engravingPrice) {
        if (engravingPrice.showDiscount) {
          return formatMoney(engravingPrice.discounted, engravingPrice.currency);
        }
        return formatMoney(engravingPrice.base, engravingPrice.currency);
      }
      const priced = product.variants.filter((v) => {
        const n = Number.parseFloat(v.price.amount);
        return !Number.isNaN(n) && n >= 0;
      });
      if (priced.length) {
        const code = priced[0].price.currencyCode;
        if (priced.every((v) => v.price.currencyCode === code)) {
          const nums = priced.map((v) => Number.parseFloat(v.price.amount));
          const min = Math.min(...nums);
          const max = Math.max(...nums);
          if (min === max) {
            return formatMoney(String(min), code);
          }
          return `${formatMoney(String(min), code)} – ${formatMoney(String(max), code)}`;
        }
      }
      return formatMoney(
        product.priceRange.minVariantPrice.amount,
        product.priceRange.minVariantPrice.currencyCode
      );
    }
    if (engravingPrice) {
      if (engravingPrice.showDiscount) {
        return formatMoney(engravingPrice.discounted, engravingPrice.currency);
      }
      return formatMoney(engravingPrice.base, engravingPrice.currency);
    }
    return formatMoney(
      product.priceRange.minVariantPrice.amount,
      product.priceRange.minVariantPrice.currencyCode
    );
  }, [
    isCustomUpload,
    product.variants,
    product.priceRange.minVariantPrice.amount,
    product.priceRange.minVariantPrice.currencyCode,
    setup,
    engravingPrice,
  ]);

  const calendlySlot =
    isDropoff && selectedVisorId && calendlyUrl ? (
      <div>
        <p className="text-sm font-medium text-foreground">{t("calendlyStepTitle")}</p>
        <p className="mt-1 text-xs text-muted">{t("calendlyStepHint")}</p>
        {calendlyBooked ? (
          <p className="mt-4 text-sm text-foreground">
            <span className="mr-2 text-accent" aria-hidden>✓</span>
            {t("calendlyBooked")}
          </p>
        ) : (
          <div className="mt-5">
            <CalendlyInlineWidget
              url={calendlyUrl}
              onEventScheduled={() => setCalendlyBooked(true)}
            />
          </div>
        )}
      </div>
    ) : null;

  const checkoutDisabledForCalendly = isDropoff && !!calendlyUrl && !calendlyBooked;

  if (isCustomUpload) {
    // Each package must map to its own orderable Shopify variant; otherwise the order would carry the wrong price.
    const setupVariantMissing = Boolean(setup) && (!variant || !variant.availableForSale);
    if (setup && !variant) {
      console.warn(`[product/${product.handle}] No Shopify variant matches setup "${setup}"; checkout disabled.`);
    }
    const checkoutReady =
      !orderingUnavailable &&
      !setupVariantMissing &&
      fulfillmentChoice !== null &&
      customUploadReady &&
      fulfillmentReady &&
      designUploadConfigured &&
      !checkoutDisabledForCalendly &&
      ipConfirmed &&
      visorTermsReady;
    return (
      <div>
        <CustomVisorConfigurator
          title={product.title}
          startingPrice={startingPrice}
          packageOffers={packageOffers}
          discountEnabled={engravingDiscountEnabled}
          engravingPrice={orderingUnavailable ? null : engravingPrice}
          fulfillment={fulfillmentChoice}
          onFulfillmentChange={onFulfillmentChange}
          selectedVisorId={selectedVisorId}
          onSelectedVisorIdChange={onSelectedVisorIdChange}
          designUploadConfigured={designUploadConfigured}
          hasCalendly={Boolean(calendlyUrl)}
          calendlySlot={calendlySlot}
          ipConfirmed={ipConfirmed}
          onIpConfirmedChange={setIpConfirmed}
          visorTermsConfirmed={visorTermsConfirmed}
          onVisorTermsConfirmedChange={setVisorTermsConfirmed}
          checkoutReady={checkoutReady}
          orderingUnavailable={orderingUnavailable || setupVariantMissing}
          checkoutSlot={
            variant ? (
              <CheckoutButton
                variantId={variant.id}
                resolveLineAttributes={resolveCustomLineAttributes}
                extraCartLines={extraCartLines}
                applyVyzrSuppliesDiscount={applyVyzrSuppliesDiscount}
                isDropoff={isDropoff}
                disabled={!checkoutReady}
                sentenceCase
              >
                {tc("addToCartLong")}
              </CheckoutButton>
            ) : null
          }
        />
        <ProductInfoAccordions />
      </div>
    );
  }

  const designStartingPrice = (() => {
    const pool = product.variants.some((v) => v.availableForSale)
      ? product.variants.filter((v) => v.availableForSale)
      : product.variants;
    if (!pool.length) return null;
    const lowest = pool.reduce((a, b) => (Number.parseFloat(b.price.amount) < Number.parseFloat(a.price.amount) ? b : a));
    return formatMoney(lowest.price.amount, lowest.price.currencyCode);
  })();
  const packageDone = !hasPackageChoice || Boolean(variant);
  const designCheckoutReady =
    !orderingUnavailable &&
    Boolean(variant?.availableForSale) &&
    fulfillmentChoice !== null &&
    fulfillmentReady &&
    !checkoutDisabledForCalendly &&
    visorTermsReady;
  const stepTitle = "mb-4 text-xs font-semibold uppercase tracking-[0.2em] text-foreground";

  return (
    <div>
      <section className="mx-auto max-w-6xl px-4 pb-14 pt-6 md:px-6 md:pt-10">
        <div className="grid gap-10 lg:grid-cols-[55fr_45fr] lg:items-start lg:gap-12">
          <div className="lg:sticky lg:top-24">
            <ProductGallery product={product} />
          </div>

          <div>
            <h1 className="text-3xl font-semibold tracking-tightest text-foreground md:text-4xl">{product.title}</h1>
            <div className="mt-2">
              {orderingUnavailable ? null : engravingPrice && (fulfillment === "vyzr_supplies_visor" || engravingPrice.showDiscount) ? (
                <OrderPriceBreakdown
                  engravingBase={engravingPrice.base}
                  engravingDiscounted={engravingPrice.discounted}
                  currency={engravingPrice.currency}
                  showEngravingDiscount={engravingPrice.showDiscount}
                  visorSeparate={fulfillment === "vyzr_supplies_visor"}
                />
              ) : (
                <p className="text-2xl font-light tabular-nums text-foreground">
                  {engravingPrice ? price : designStartingPrice ? t("priceFrom", { price: designStartingPrice }) : ""}
                </p>
              )}
            </div>

            {product.description?.trim() ? (
              <div className="mt-6 text-sm text-muted">
                <ProductDescription html={product.description} />
              </div>
            ) : null}

            <div className="mt-8 space-y-8">
              {hasPackageChoice ? (
                <div className="border-t border-black/10 pt-8 dark:border-white/10">
                  <p className={stepTitle}>{tcfg("step_package")}</p>
                  <div role="radiogroup" aria-label={tcfg("step_package")} className="grid gap-2 sm:grid-cols-2">
                    {product.variants.map((v) => {
                      const selected = variant?.id === v.id;
                      return (
                        <button
                          key={v.id}
                          type="button"
                          role="radio"
                          aria-checked={selected}
                          disabled={!v.availableForSale}
                          onClick={() => setSelectedVariantId(v.id)}
                          className={`flex min-h-[3.5rem] items-center justify-between gap-3 rounded-xl border px-4 py-3 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${
                            selected
                              ? "border-accent bg-accent/[0.06]"
                              : "border-black/12 hover:border-black/30 dark:border-white/12 dark:hover:border-white/30"
                          }`}
                        >
                          <span className="text-sm font-medium text-foreground">{v.title}</span>
                          <span className="shrink-0 text-sm tabular-nums text-muted">
                            {v.availableForSale ? formatMoney(v.price.amount, v.price.currencyCode) : t("packageUnavailable")}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : null}

              {packageDone ? (
                <div className="border-t border-black/10 pt-8 dark:border-white/10">
                  <p className={stepTitle}>{t("fulfillmentLabel")}</p>
                  <VisorFulfillmentPicker bare value={fulfillmentChoice} onChange={onFulfillmentChange} showDiscount={engravingDiscountEnabled} />
                </div>
              ) : null}

              {packageDone && fulfillmentChoice ? (
                <div className="border-t border-black/10 pt-8 dark:border-white/10">
                  <p className={stepTitle}>{t("visorSelectLabel")}</p>
                  <HelmetPicker value={selectedVisorId} onChange={onSelectedVisorIdChange} />
                  {fulfillment === "vyzr_supplies_visor" && selectedVisor ? (
                    <label className="mt-5 flex cursor-pointer items-start gap-3 text-xs leading-relaxed text-foreground">
                      <input
                        type="checkbox"
                        required
                        checked={visorTermsConfirmed}
                        onChange={(e) => setVisorTermsConfirmed(e.target.checked)}
                        className="mt-0.5 h-4 w-4 shrink-0 accent-accent"
                      />
                      <span>{tcfg("visorTerms")}</span>
                    </label>
                  ) : null}
                </div>
              ) : null}

              {packageDone && fulfillmentChoice && selectedVisor ? calendlySlot : null}
            </div>

            <div className="mt-10">
              {variant || hasPackageChoice ? (
                <CheckoutButton
                  variantId={variant?.id ?? ""}
                  lineAttributes={lineAttributes}
                  extraCartLines={extraCartLines}
                  applyVyzrSuppliesDiscount={applyVyzrSuppliesDiscount}
                  isDropoff={isDropoff}
                  disabled={!designCheckoutReady}
                />
              ) : (
                <p className="text-sm text-accent">{t("unavailable")}</p>
              )}
              {orderingUnavailable ? (
                <p className="mt-3 text-xs text-accent" role="alert">{t("orderingUnavailable")}</p>
              ) : fulfillmentChoice && !fulfillmentReady ? (
                <p className="mt-3 text-xs text-muted">{t("visorSelectRequired")}</p>
              ) : fulfillmentReady && checkoutDisabledForCalendly ? (
                <p className="mt-3 text-xs text-muted">{t("calendlyRequired")}</p>
              ) : null}
            </div>
          </div>
        </div>
      </section>

      <ProductInfoAccordions kind="design" />
    </div>
  );
}
