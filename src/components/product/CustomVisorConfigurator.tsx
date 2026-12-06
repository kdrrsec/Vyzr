"use client";

import dynamic from "next/dynamic";
import type { ReactNode } from "react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { HelmetPicker } from "@/components/product/HelmetPicker";
import type { PackageOffer } from "@/components/product/ProductConfigurator";
import { OrderPriceBreakdown } from "@/components/product/OrderPriceBreakdown";
import { VisorFulfillmentPicker } from "@/components/product/VisorFulfillmentPicker";
import { formatMoney } from "@/lib/money";
import { getVisorById } from "@/lib/visorCatalog";
import type { CustomizerSetupId, SingleSide } from "@/lib/customizerSetup";
import { slotsForSetup } from "@/lib/customizerSetup";
import type { VisorFulfillmentId } from "@/lib/visorFulfillment";
import { useCustomizerStore } from "@/store/useCustomizerStore";

const HelmetViewer = dynamic(() => import("@/components/viewer/HelmetEditor").then((m) => m.HelmetViewer), { ssr: false });
const DesignControls = dynamic(() => import("@/components/viewer/HelmetEditor").then((m) => m.DesignControls), { ssr: false });

const SETUPS: CustomizerSetupId[] = ["single", "double", "full"];
const STEPS = ["fulfillment", "package", "helmet", "artwork", "review"] as const;
type StepId = (typeof STEPS)[number];

type EngravingPrice = {
  base: string;
  discounted: string;
  currency: string;
  showDiscount: boolean;
};

type Props = {
  title: string;
  /** Lowest orderable Shopify variant price, or null when Shopify prices aren't available. */
  startingPrice: string | null;
  packageOffers: Partial<Record<CustomizerSetupId, PackageOffer>>;
  discountEnabled: boolean;
  engravingPrice: EngravingPrice | null;
  fulfillment: VisorFulfillmentId | null;
  onFulfillmentChange: (value: VisorFulfillmentId) => void;
  selectedVisorId: string | null;
  onSelectedVisorIdChange: (id: string | null) => void;
  designUploadConfigured: boolean;
  hasCalendly: boolean;
  calendlySlot?: ReactNode;
  ipConfirmed: boolean;
  onIpConfirmedChange: (value: boolean) => void;
  visorTermsConfirmed: boolean;
  onVisorTermsConfirmedChange: (value: boolean) => void;
  checkoutReady: boolean;
  orderingUnavailable?: boolean;
  checkoutSlot: ReactNode | null;
};

/** Guided, step-by-step configurator for custom_upload products, next to the sticky 3D viewer. */
export function CustomVisorConfigurator({
  title,
  startingPrice,
  packageOffers,
  discountEnabled,
  engravingPrice,
  fulfillment,
  onFulfillmentChange,
  selectedVisorId,
  onSelectedVisorIdChange,
  designUploadConfigured,
  hasCalendly,
  calendlySlot,
  ipConfirmed,
  onIpConfirmedChange,
  visorTermsConfirmed,
  onVisorTermsConfirmedChange,
  checkoutReady,
  orderingUnavailable = false,
  checkoutSlot,
}: Props) {
  const t = useTranslations("Configurator");
  const tc = useTranslations("Customizer");
  const tp = useTranslations("Product");

  const setup = useCustomizerStore((s) => s.setup);
  const singleSide = useCustomizerStore((s) => s.singleSide);
  const uploads = useCustomizerStore((s) => s.uploads);
  const setSetup = useCustomizerStore((s) => s.setSetup);
  const setSingleSide = useCustomizerStore((s) => s.setSingleSide);
  const setActiveSlot = useCustomizerStore((s) => s.setActiveSlot);

  const [sideChosen, setSideChosen] = useState(false);
  const [active, setActive] = useState<StepId>("fulfillment");
  const [advanceRequest, setAdvanceRequest] = useState(0);
  const userMoved = useRef(false);
  const stepRefs = useRef<Partial<Record<StepId, HTMLElement | null>>>({});
  const viewerRef = useRef<HTMLDivElement>(null);

  const selectedVisor = useMemo(() => getVisorById(selectedVisorId), [selectedVisorId]);
  const isSupply = fulfillment === "vyzr_supplies_visor";
  const slots = useMemo(() => (setup ? slotsForSetup(setup, singleSide) : []), [setup, singleSide]);
  const uploadedCount = slots.filter((s) => Boolean(uploads[s])).length;

  const complete: Record<Exclude<StepId, "review">, boolean> = {
    fulfillment: fulfillment !== null,
    package: setup !== null && (setup !== "single" || sideChosen),
    helmet: selectedVisor !== null,
    artwork: slots.length > 0 && uploadedCount === slots.length,
  };
  const firstIncomplete: StepId =
    (STEPS.find((s) => s !== "review" && !complete[s]) as StepId | undefined) ?? "review";

  const requestAdvance = () => {
    userMoved.current = true;
    setAdvanceRequest((n) => n + 1);
  };

  useEffect(() => {
    if (advanceRequest) setActive(firstIncomplete);
    // Runs once per request, after the selection has propagated into props/store.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [advanceRequest]);

  // A step can never open before an earlier required step is complete.
  useEffect(() => {
    if (STEPS.indexOf(active) > STEPS.indexOf(firstIncomplete)) setActive(firstIncomplete);
  }, [active, firstIncomplete]);

  useEffect(() => {
    document.documentElement.dataset.stickyBar = "";
    return () => {
      delete document.documentElement.dataset.stickyBar;
    };
  }, []);

  // On mobile the viewer is pinned during the artwork step, so steps must scroll in below it.
  const pinViewer = active === "artwork";
  const scrollOffset = () => {
    const viewer = viewerRef.current;
    if (pinViewer && viewer && window.innerWidth < 1024) return viewer.getBoundingClientRect().bottom + 12;
    return 96;
  };

  const scrollToStep = (step: StepId, onlyIfNeeded: boolean) => {
    const el = stepRefs.current[step];
    if (!el) return;
    const top = el.getBoundingClientRect().top;
    const offset = scrollOffset();
    if (onlyIfNeeded && top >= offset - 24 && top <= window.innerHeight * 0.65) return;
    window.scrollTo({ top: top + window.scrollY - offset, behavior: "smooth" });
  };

  useEffect(() => {
    if (!userMoved.current) return;
    // Wait a frame so the pinned/compact viewer has its final size before measuring.
    const id = requestAnimationFrame(() => scrollToStep(active, true));
    return () => cancelAnimationFrame(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active]);

  const editStep = (step: StepId) => {
    userMoved.current = true;
    setActive(step);
  };

  const engravingAmount = engravingPrice
    ? engravingPrice.showDiscount
      ? engravingPrice.discounted
      : engravingPrice.base
    : null;
  const totalLabel =
    setup && engravingPrice && engravingAmount
      ? formatMoney(engravingAmount, engravingPrice.currency)
      : startingPrice
        ? tp("priceFrom", { price: startingPrice })
        : "";

  const summaries: Record<Exclude<StepId, "review">, string> = {
    fulfillment: fulfillment ? tp(`fulfillment_${fulfillment}_title`) : "",
    package: setup
      ? `${tc(`setupName_${setup}`)}${setup === "single" ? ` · ${tc(singleSide === "left" ? "singleSideLeft" : "singleSideRight")}` : ""}`
      : "",
    helmet: selectedVisor ? `${selectedVisor.brand} ${selectedVisor.helmet}` : "",
    artwork: t("zonesAdded", { done: uploadedCount, total: slots.length }),
  };

  const activeIndex = STEPS.indexOf(active);
  const completedCount = (Object.values(complete) as boolean[]).filter(Boolean).length;

  const stepBody: Record<StepId, ReactNode> = {
    fulfillment: (
      <VisorFulfillmentPicker
        bare
        showDiscount={discountEnabled}
        value={fulfillment}
        onChange={(id) => {
          onFulfillmentChange(id);
          requestAdvance();
        }}
      />
    ),
    package: (
      <div>
        <div role="radiogroup" aria-label={t("step_package")} className="grid gap-x-3 gap-y-5 pt-2 sm:grid-cols-3">
          {SETUPS.map((id) => {
            const selected = setup === id;
            const offer = packageOffers[id];
            const unavailable = !offer?.available;
            return (
              <button
                key={id}
                type="button"
                role="radio"
                aria-checked={selected}
                disabled={unavailable}
                onClick={() => {
                  setSetup(id);
                  if (id !== "single" || sideChosen) requestAdvance();
                }}
                className={`relative flex flex-col rounded-xl border px-4 py-4 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${
                  selected
                    ? "border-accent bg-accent/[0.06]"
                    : "border-black/12 hover:border-black/30 dark:border-white/12 dark:hover:border-white/30"
                }`}
              >
                {id === "double" ? (
                  <span className="absolute -top-2.5 left-4 rounded-full bg-foreground px-2 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-background">
                    {tc("badgePopular")}
                  </span>
                ) : null}
                <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted">{tc(`setupName_${id}`)}</span>
                <span className="mt-2 text-xl font-semibold tabular-nums text-foreground">
                  {offer ? formatMoney(offer.amount, offer.currency) : "–"}
                </span>
                {unavailable ? (
                  <span className="mt-1 text-[10px] font-semibold uppercase tracking-wider text-accent">{tp("packageUnavailable")}</span>
                ) : null}
                <span className="mt-1 text-xs text-muted">{tc(`setupDesc_${id}`)}</span>
              </button>
            );
          })}
        </div>
        {setup === "single" ? (
          <div className="mt-5">
            <p className="mb-2 text-xs text-muted">{t("sideTitle")}</p>
            <div role="radiogroup" aria-label={t("sideTitle")} className="grid grid-cols-2 gap-2 sm:max-w-xs">
              {(["left", "right"] as SingleSide[]).map((side) => {
                const selected = sideChosen && singleSide === side;
                return (
                  <button
                    key={side}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => {
                      setSingleSide(side);
                      setActiveSlot(side);
                      setSideChosen(true);
                      requestAdvance();
                    }}
                    className={`h-11 rounded-full border text-sm font-medium transition-colors ${
                      selected
                        ? "border-accent bg-accent/[0.06] text-foreground"
                        : "border-black/12 text-muted hover:text-foreground dark:border-white/12"
                    }`}
                  >
                    {tc(side === "left" ? "singleSideLeft" : "singleSideRight")}
                  </button>
                );
              })}
            </div>
          </div>
        ) : null}
      </div>
    ),
    helmet: (
      <HelmetPicker
        value={selectedVisorId}
        onChange={(id) => {
          onSelectedVisorIdChange(id);
          if (id) requestAdvance();
        }}
      />
    ),
    artwork: (
      <div>
        {!designUploadConfigured ? (
          <p className="mb-4 text-xs text-accent" role="note">
            {tp("uploadNotConfigured")}
          </p>
        ) : null}
        <DesignControls disabled={!designUploadConfigured} />
        <div className="mt-6 flex items-center justify-between gap-4">
          <p className="text-xs text-muted" aria-live="polite">
            {t("zonesAdded", { done: uploadedCount, total: slots.length })}
          </p>
          <button
            type="button"
            disabled={!complete.artwork}
            onClick={requestAdvance}
            className="btn-accent inline-flex px-6 py-3 text-sm font-semibold normal-case tracking-wide disabled:cursor-not-allowed disabled:opacity-40"
          >
            {t("reviewCta")}
          </button>
        </div>
      </div>
    ),
    review: (
      <div className="space-y-6">
        {engravingPrice ? (
          <OrderPriceBreakdown
            engravingBase={engravingPrice.base}
            engravingDiscounted={engravingPrice.discounted}
            currency={engravingPrice.currency}
            showEngravingDiscount={engravingPrice.showDiscount}
            visorSeparate={isSupply}
          />
        ) : null}

        {fulfillment ? (
          <div className="space-y-1 text-xs text-muted">
            <p>{t(fulfillment === "dropoff_visor" && hasCalendly ? "ship_dropoff_visor_calendly" : `ship_${fulfillment}`)}</p>
            {!isSupply ? <p>{t("onlyVisor")}</p> : null}
          </div>
        ) : null}

        {calendlySlot}

        <div className="space-y-3">
          {isSupply ? (
            <Confirm checked={visorTermsConfirmed} onChange={onVisorTermsConfirmedChange} label={t("visorTerms")} />
          ) : null}
          <Confirm checked={ipConfirmed} onChange={onIpConfirmedChange} label={t("ipDeclaration")} />
        </div>

        {orderingUnavailable ? (
          <p className="text-xs text-accent" role="alert">
            {tp("orderingUnavailable")}
          </p>
        ) : null}
        <div className="hidden lg:block">
          {checkoutSlot}
          {!orderingUnavailable && !checkoutReady && (!ipConfirmed || (isSupply && !visorTermsConfirmed)) ? (
            <p className="mt-3 text-xs text-muted">{t("confirmRequired")}</p>
          ) : null}
        </div>
        <p className="text-xs text-muted">{tc("notePreview")}</p>
      </div>
    ),
  };

  return (
    <div className="mx-auto max-w-6xl px-4 pb-28 pt-6 md:px-6 md:pt-10 lg:pb-14">
      <div className="lg:grid lg:grid-cols-[55fr_45fr] lg:items-start lg:gap-12">
        <div
          ref={viewerRef}
          className={`lg:sticky lg:top-24 ${pinViewer ? "max-lg:sticky max-lg:top-[52px] max-lg:z-30 max-lg:-mx-4 max-lg:bg-background max-lg:px-4 max-lg:pb-2" : ""}`}
        >
          <HelmetViewer disabled={!designUploadConfigured} compact={pinViewer} />
          <p className={`mt-1 text-xs text-muted ${pinViewer ? "max-lg:hidden" : ""}`}>{tc("modelCredit")}</p>
        </div>

        <div className="mt-8 lg:mt-0">
          <header>
            <h1 className="text-3xl font-semibold tracking-tightest text-foreground md:text-4xl">{title}</h1>
            <p className="mt-2 text-2xl font-light tabular-nums text-foreground">{totalLabel}</p>
          </header>

          <div className="mt-6" aria-label={t("progress", { current: activeIndex + 1, total: STEPS.length })}>
            <div className="flex gap-1" aria-hidden>
              {STEPS.map((step, i) => (
                <span
                  key={step}
                  className={`h-0.5 flex-1 rounded-full transition-colors ${
                    i < completedCount || (step === "review" && active === "review")
                      ? "bg-accent"
                      : "bg-black/10 dark:bg-white/10"
                  }`}
                />
              ))}
            </div>
            <p className="mt-2 font-mono text-[10px] uppercase tracking-[0.2em] text-muted">
              {t("progress", { current: activeIndex + 1, total: STEPS.length })}
            </p>
          </div>

          <ol className="mt-4">
            {STEPS.map((step, i) => {
              const isActive = step === active;
              const isDone = step !== "review" && complete[step];
              if (!isActive && !isDone) return null;
              const headingId = `step-${step}`;
              return (
                <li
                  key={step}
                  ref={(el) => {
                    stepRefs.current[step] = el;
                  }}
                  aria-labelledby={headingId}
                  className="border-b border-black/10 dark:border-white/10"
                >
                  <div className="flex min-h-[3.5rem] items-center gap-3 py-3">
                    <span
                      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full font-mono text-[10px] ${
                        isActive ? "bg-foreground text-background" : "border border-black/15 text-muted dark:border-white/15"
                      }`}
                      aria-hidden
                    >
                      {isDone && !isActive ? "✓" : i + 1}
                    </span>
                    <h2 id={headingId} className="text-sm font-semibold text-foreground">
                      {t(`step_${step}`)}
                    </h2>
                    {!isActive && step !== "review" ? (
                      <>
                        <span className="min-w-0 flex-1 truncate text-right text-sm text-muted">{summaries[step]}</span>
                        <button
                          type="button"
                          onClick={() => editStep(step)}
                          aria-label={`${t("edit")}: ${t(`step_${step}`)}`}
                          className="shrink-0 px-1 py-2 text-xs font-medium text-foreground underline underline-offset-4 hover:text-accent"
                        >
                          {t("edit")}
                        </button>
                      </>
                    ) : null}
                  </div>
                  {isActive ? <div className="pb-8 pt-1">{stepBody[step]}</div> : null}
                </li>
              );
            })}
          </ol>
        </div>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-black/10 bg-background/95 px-4 py-3 backdrop-blur-sm dark:border-white/10 lg:hidden">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4">
          <p className="text-lg font-semibold tabular-nums text-foreground">{totalLabel}</p>
          <div className="max-w-[65%] flex-1">
            {active === "review" ? (
              checkoutSlot
            ) : active === "artwork" && complete.artwork ? (
              <button
                type="button"
                onClick={requestAdvance}
                className="btn-accent w-full px-5 py-3.5 text-sm font-semibold normal-case tracking-wide"
              >
                {t("reviewCta")}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => scrollToStep(active, false)}
                className="w-full rounded-full border border-black/15 px-5 py-3.5 text-sm font-semibold text-foreground dark:border-white/15"
              >
                {t("next", { step: t(`step_${active}`) })}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function Confirm({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <label className="flex cursor-pointer items-start gap-3 text-xs leading-relaxed text-foreground">
      <input
        type="checkbox"
        required
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="mt-0.5 h-4 w-4 shrink-0 accent-accent"
      />
      <span>{label}</span>
    </label>
  );
}
