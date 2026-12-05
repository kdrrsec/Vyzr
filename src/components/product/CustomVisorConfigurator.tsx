"use client";

import dynamic from "next/dynamic";
import type { ReactNode } from "react";
import { useMemo } from "react";
import { useTranslations } from "next-intl";
import { OrderPriceBreakdown } from "@/components/product/OrderPriceBreakdown";
import { VisorFulfillmentPicker } from "@/components/product/VisorFulfillmentPicker";
import { VisorSelectField } from "@/components/product/VisorSelectField";
import { getVisorById } from "@/lib/visorCatalog";
import type { CustomizerSetupId, SingleSide } from "@/lib/customizerSetup";
import { SETUP_PRICES_EUR } from "@/lib/customizerSetup";
import type { VisorFulfillmentId } from "@/lib/visorFulfillment";
import { useCustomizerStore } from "@/store/useCustomizerStore";

const HelmetViewer = dynamic(() => import("@/components/viewer/HelmetEditor").then(m => m.HelmetViewer), { ssr: false });
const DesignControls = dynamic(() => import("@/components/viewer/HelmetEditor").then(m => m.DesignControls), { ssr: false });

const SETUPS: CustomizerSetupId[] = ["single", "double", "full"];

type EngravingPrice = {
  base: string;
  discounted: string;
  currency: string;
  showDiscount: boolean;
};

type Props = {
  title: string;
  price: string;
  engravingPrice: EngravingPrice | null;
  fulfillment: VisorFulfillmentId;
  onFulfillmentChange: (value: VisorFulfillmentId) => void;
  selectedVisorId: string | null;
  onSelectedVisorIdChange: (id: string | null) => void;
  designUploadConfigured: boolean;
  calendlySlot?: ReactNode;
  checkoutSlot: ReactNode | null;
  bagHint: string;
  pricePickSetupHint: string;
};

/** Configurator-first product page for custom_upload products: the 3D viewer is the
 * hero, with setup, artwork, fulfillment and checkout combined in one flow next to it. */
export function CustomVisorConfigurator({
  title,
  price,
  engravingPrice,
  fulfillment,
  onFulfillmentChange,
  selectedVisorId,
  onSelectedVisorIdChange,
  designUploadConfigured,
  calendlySlot,
  checkoutSlot,
  bagHint,
  pricePickSetupHint,
}: Props) {
  const t = useTranslations("Customizer");
  const tp = useTranslations("Product");

  const setup = useCustomizerStore((s) => s.setup);
  const singleSide = useCustomizerStore((s) => s.singleSide);
  const setSetup = useCustomizerStore((s) => s.setSetup);
  const setSingleSide = useCustomizerStore((s) => s.setSingleSide);

  const selectedVisor = useMemo(() => getVisorById(selectedVisorId), [selectedVisorId]);
  const visorSelectMode = fulfillment === "vyzr_supplies_visor" ? "supply" : "own";
  const showBreakdown = Boolean(
    engravingPrice && (fulfillment === "vyzr_supplies_visor" || engravingPrice.showDiscount)
  );

  return (
    <div className="mx-auto max-w-6xl px-4 pb-24 pt-10 md:px-6 md:pb-10 lg:pb-14">
      <div className="lg:grid lg:grid-cols-[55fr_45fr] lg:items-start lg:gap-10">
        <div className="lg:sticky lg:top-24">
          <HelmetViewer disabled={!designUploadConfigured} />
          <p className="mt-2 text-xs text-muted">
            {t("modelCredit")}
          </p>
        </div>

        <div className="mt-10 space-y-10 lg:mt-0">
          <header>
            <h1 className="text-3xl font-semibold tracking-tightest text-foreground md:text-4xl">
              {title}
            </h1>
            <div className="mt-4">
              {showBreakdown && engravingPrice ? (
                <OrderPriceBreakdown
                  engravingBase={engravingPrice.base}
                  engravingDiscounted={engravingPrice.discounted}
                  currency={engravingPrice.currency}
                  showEngravingDiscount={engravingPrice.showDiscount}
                  visor={fulfillment === "vyzr_supplies_visor" ? selectedVisor : null}
                />
              ) : (
                <p className="text-2xl font-light text-foreground">{price}</p>
              )}
              {!setup ? (
                <p className="mt-2 max-w-md text-xs leading-relaxed text-muted">{pricePickSetupHint}</p>
              ) : null}
            </div>
          </header>

          <div>
            <h2 className="text-sm font-medium uppercase tracking-[0.2em] text-foreground">
              {t("step1Title")}
            </h2>
            <div className="mt-6 grid gap-x-4 gap-y-6 sm:grid-cols-3">
              {SETUPS.map((id) => {
                const active = setup === id;
                const popular = id === "double";
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setSetup(id)}
                    className={`group relative flex flex-col rounded-2xl border px-5 py-6 text-left transition-all duration-200 sm:min-h-[9.5rem] ${
                      active
                        ? "border-accent bg-accent/[0.08] shadow-[0_0_0_1px_rgba(224,30,30,0.35),0_4px_24px_-4px_rgba(224,30,30,0.15)]"
                        : "border-black/15 bg-black/[0.02] hover:border-black/25 hover:bg-black/[0.04] hover:shadow-[0_4px_20px_-4px_rgba(0,0,0,0.06)] cursor-pointer dark:border-white/15 dark:bg-white/[0.02] dark:hover:border-white/25 dark:hover:bg-white/[0.04]"
                    }`}
                  >
                    <span
                      className={`absolute right-3 top-3 flex h-4 w-4 items-center justify-center rounded-full border transition-all duration-200 ${
                        active
                          ? "border-accent bg-accent shadow-[0_0_8px_rgba(224,30,30,0.4)]"
                          : "border-black/20 group-hover:border-black/35 dark:border-white/20 dark:group-hover:border-white/35"
                      }`}
                    >
                      {active ? <span className="block h-1.5 w-1.5 rounded-full bg-white" /> : null}
                    </span>

                    {popular ? (
                      <span className="absolute -top-3 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full border border-accent/25 bg-white px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-foreground/90 shadow-[0_0_0_1px_rgba(224,30,30,0.08),0_0_12px_-2px_rgba(224,30,30,0.15)] backdrop-blur-[2px] dark:bg-black">
                        {t("badgePopular")}
                      </span>
                    ) : null}
                    <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted">
                      {t(`setupName_${id}`)}
                    </span>
                    <span
                      className={`mt-3 text-2xl font-semibold tabular-nums transition-colors ${active ? "text-foreground" : "text-foreground/70 group-hover:text-foreground"}`}
                    >
                      €{SETUP_PRICES_EUR[id]}
                    </span>
                    <span className="mt-2 text-xs leading-relaxed text-muted">{t(`setupDesc_${id}`)}</span>
                  </button>
                );
              })}
            </div>

            {setup === "single" ? (
              <div className="mt-5 grid grid-cols-2 gap-3 sm:max-w-xs">
                {(["left", "right"] as SingleSide[]).map((side) => {
                  const active = singleSide === side;
                  return (
                    <button
                      key={side}
                      type="button"
                      onClick={() => setSingleSide(side)}
                      className={`group relative flex items-center justify-center gap-2.5 rounded-xl border px-4 py-3.5 text-sm font-medium transition-all duration-200 ${
                        active
                          ? "border-accent bg-accent/[0.08] text-foreground shadow-[0_0_0_1px_rgba(224,30,30,0.35)]"
                          : "border-black/15 bg-black/[0.02] text-foreground/60 hover:border-black/25 hover:bg-black/[0.04] hover:text-foreground cursor-pointer dark:border-white/15 dark:bg-white/[0.02] dark:hover:border-white/25 dark:hover:bg-white/[0.04]"
                      }`}
                    >
                      <span
                        className={`flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-full border transition-all ${
                          active ? "border-accent bg-accent" : "border-black/25 group-hover:border-black/40 dark:border-white/25 dark:group-hover:border-white/40"
                        }`}
                      >
                        {active ? <span className="block h-1 w-1 rounded-full bg-white" /> : null}
                      </span>
                      {t(side === "left" ? "singleSideLeft" : "singleSideRight")}
                    </button>
                  );
                })}
              </div>
            ) : null}
          </div>

          <div>
            {!designUploadConfigured ? (
              <p
                className="mb-4 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs leading-relaxed text-amber-800 dark:text-amber-300"
                role="note"
              >
                {tp("uploadNotConfigured")}
              </p>
            ) : null}
            <DesignControls disabled={!designUploadConfigured} />
          </div>

          <VisorFulfillmentPicker value={fulfillment} onChange={onFulfillmentChange} />

          <div className="space-y-0">
            <VisorSelectField
              value={selectedVisorId}
              onChange={onSelectedVisorIdChange}
              mode={visorSelectMode}
              disclaimer={fulfillment === "vyzr_supplies_visor" ? tp("wrongVisorDisclaimer") : null}
            />
            {calendlySlot}
          </div>

          <div className="hidden lg:block">
            {checkoutSlot}
            <p className="mt-4 text-xs text-muted">{t("notePreview")}</p>
            <p className="mt-1 text-xs text-muted">{bagHint}</p>
          </div>
        </div>
      </div>

      {checkoutSlot ? (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-black/10 bg-background/95 px-4 py-3 backdrop-blur-sm lg:hidden dark:border-white/10">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-4">
            <p className="text-lg font-semibold text-foreground">{price}</p>
            <div className="max-w-[65%] flex-1">{checkoutSlot}</div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
