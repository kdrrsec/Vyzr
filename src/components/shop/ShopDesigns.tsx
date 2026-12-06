"use client";

import Image from "next/image";
import { useTranslations } from "next-intl";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Link } from "@/i18n/navigation";
import { formatMoney } from "@/lib/money";
import { PATHS } from "@/lib/routes";
import type { DesignProduct } from "@/lib/shopify/designCatalog";

type SortId = "featured" | "newest" | "priceLow" | "priceHigh" | "bestSelling";
type Filters = { collections: string[]; styles: string[]; prices: string[]; availability: string[] };
type Option = { value: string; label: string; count: number };
type PriceBucket = { id: string; label: string; min: number; max: number };

const EMPTY: Filters = { collections: [], styles: [], prices: [], availability: [] };
const SORTS: { id: SortId; key: string }[] = [
  { id: "featured", key: "sortFeatured" },
  { id: "newest", key: "sortNewest" },
  { id: "priceLow", key: "sortPriceLow" },
  { id: "priceHigh", key: "sortPriceHigh" },
  { id: "bestSelling", key: "sortBestSelling" },
];

const price = (p: DesignProduct) => Number.parseFloat(p.minPrice.amount);

/** Tags like `style:anime` are style filters; without any prefixed tags, plain tags are used as styles. */
function styleTags(products: DesignProduct[]): (p: DesignProduct) => string[] {
  const prefixed = products.some((p) => p.tags.some((t) => /^style[:_-]/i.test(t)));
  return (p) =>
    prefixed
      ? p.tags.filter((t) => /^style[:_-]/i.test(t)).map((t) => t.replace(/^style[:_-]\s*/i, ""))
      : p.tags;
}

function titleCase(s: string) {
  return s.replace(/(^|[\s-])\p{L}/gu, (m) => m.toUpperCase());
}

/** Three price bands from the actual price spread; none when every design costs the same. */
function priceBuckets(products: DesignProduct[], fmt: (n: number) => string, t: ReturnType<typeof useTranslations>): PriceBucket[] {
  const prices = products.map(price).filter((n) => !Number.isNaN(n));
  if (prices.length < 2) return [];
  const lo = Math.min(...prices);
  const hi = Math.max(...prices);
  if (hi - lo < 1) return [];
  const step = (hi - lo) / 3;
  const round = (n: number) => Math.ceil(n / 5) * 5;
  const a = round(lo + step);
  const b = Math.max(a + 5, round(lo + 2 * step));
  const buckets: PriceBucket[] = [
    { id: `0-${a}`, label: t("priceUnder", { price: fmt(a) }), min: 0, max: a },
    { id: `${a}-${b}`, label: t("priceBetween", { min: fmt(a), max: fmt(b) }), min: a, max: b },
    { id: `${b}-`, label: t("priceOver", { price: fmt(b) }), min: b, max: Number.POSITIVE_INFINITY },
  ];
  return buckets.filter((bk) => prices.some((n) => n >= bk.min && n < bk.max));
}

export function ShopDesigns({ products }: { products: DesignProduct[] }) {
  const t = useTranslations("ShopDesigns");
  const [filters, setFilters] = useState<Filters>(EMPTY);
  const [sort, setSort] = useState<SortId>("featured");
  const [drawerOpen, setDrawerOpen] = useState(false);

  const currency = products[0]?.minPrice.currencyCode ?? "EUR";
  const fmtWhole = (n: number) => formatMoney(String(n), currency);
  const stylesOf = useMemo(() => styleTags(products), [products]);

  const groups = useMemo(() => {
    const count = (values: string[][]) => {
      const m = new Map<string, number>();
      for (const vs of values) for (const v of new Set(vs)) m.set(v, (m.get(v) ?? 0) + 1);
      return m;
    };
    const collectionTitles = new Map(products.flatMap((p) => p.collections.map((c) => [c.handle, c.title] as const)));
    const collections: Option[] = [...count(products.map((p) => p.collections.map((c) => c.handle)))].map(([v, n]) => ({
      value: v,
      label: collectionTitles.get(v) ?? v,
      count: n,
    }));
    const styles: Option[] = [...count(products.map(stylesOf))].map(([v, n]) => ({ value: v.toLowerCase(), label: titleCase(v), count: n }));
    const buckets = priceBuckets(products, fmtWhole, t);
    const inStock = products.filter((p) => p.availableForSale).length;
    const availability: Option[] =
      inStock > 0 && inStock < products.length
        ? [
            { value: "in", label: t("inStock"), count: inStock },
            { value: "out", label: t("soldOut"), count: products.length - inStock },
          ]
        : [];
    return {
      collections: collections.sort((a, b) => a.label.localeCompare(b.label)),
      styles: styles.sort((a, b) => a.label.localeCompare(b.label)),
      prices: buckets.map((b) => ({ value: b.id, label: b.label, count: products.filter((p) => price(p) >= b.min && price(p) < b.max).length })),
      buckets,
      availability,
    };
    // fmtWhole only depends on currency, which is derived from products.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [products, stylesOf, t]);

  const visible = useMemo(() => {
    const list = products.filter((p) => {
      if (filters.collections.length && !p.collections.some((c) => filters.collections.includes(c.handle))) return false;
      if (filters.styles.length && !stylesOf(p).some((s) => filters.styles.includes(s.toLowerCase()))) return false;
      if (filters.prices.length) {
        const n = price(p);
        if (!groups.buckets.some((b) => filters.prices.includes(b.id) && n >= b.min && n < b.max)) return false;
      }
      if (filters.availability.length) {
        const state = p.availableForSale ? "in" : "out";
        if (!filters.availability.includes(state)) return false;
      }
      return true;
    });
    const sorted = [...list];
    if (sort === "newest") sorted.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    else if (sort === "priceLow") sorted.sort((a, b) => price(a) - price(b));
    else if (sort === "priceHigh") sorted.sort((a, b) => price(b) - price(a));
    else if (sort === "bestSelling") sorted.sort((a, b) => a.bestSellingRank - b.bestSellingRank);
    else sorted.sort((a, b) => a.featuredRank - b.featuredRank);
    return sorted;
  }, [products, filters, sort, groups.buckets, stylesOf]);

  const toggle = (key: keyof Filters, value: string) =>
    setFilters((f) => ({ ...f, [key]: f[key].includes(value) ? f[key].filter((v) => v !== value) : [...f[key], value] }));

  const active = (Object.keys(filters) as (keyof Filters)[]).flatMap((key) =>
    filters[key].map((value) => {
      const pool = key === "collections" ? groups.collections : key === "styles" ? groups.styles : key === "prices" ? groups.prices : groups.availability;
      return { key, value, label: pool.find((o) => o.value === value)?.label ?? value };
    })
  );

  useEffect(() => {
    document.body.style.overflow = drawerOpen ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [drawerOpen]);

  const sections: { key: keyof Filters; title: string; options: Option[] }[] = [
    { key: "collections", title: t("filterCollection"), options: groups.collections },
    { key: "styles", title: t("filterStyle"), options: groups.styles },
    { key: "prices", title: t("filterPrice"), options: groups.prices },
    { key: "availability", title: t("filterAvailability"), options: groups.availability },
  ];
  const hasFilters = sections.some((s) => s.options.length > 0);

  const filterPanel = (
    <div>
      {sections
        .filter((s) => s.options.length > 0)
        .map((s) => (
          <details key={s.key} open className="group border-b border-black/10 dark:border-white/10">
            <summary className="flex min-h-[3rem] cursor-pointer list-none items-center justify-between text-xs font-semibold uppercase tracking-[0.16em] text-foreground outline-none focus-visible:ring-2 focus-visible:ring-accent [&::-webkit-details-marker]:hidden">
              {s.title}
              <PlusMinus />
            </summary>
            <ul className="space-y-1 pb-4">
              {s.options.map((o) => (
                <li key={o.value}>
                  <label className="flex min-h-[2.25rem] cursor-pointer items-center gap-3 text-sm text-foreground/80 hover:text-foreground">
                    <input
                      type="checkbox"
                      checked={filters[s.key].includes(o.value)}
                      onChange={() => toggle(s.key, o.value)}
                      className="h-4 w-4 shrink-0 accent-accent"
                    />
                    <span className="flex-1">{o.label}</span>
                    <span className="text-xs tabular-nums text-muted">{o.count}</span>
                  </label>
                </li>
              ))}
            </ul>
          </details>
        ))}
      {active.length ? (
        <button
          type="button"
          onClick={() => setFilters(EMPTY)}
          className="mt-4 text-xs font-medium text-muted underline underline-offset-4 hover:text-accent"
        >
          {t("clearAll")}
        </button>
      ) : null}
    </div>
  );

  if (!products.length) {
    return (
      <div className="py-20">
        <p className="text-lg text-foreground">{t("emptyTitle")}</p>
        <Link href={PATHS.customVisor} className="mt-4 inline-block text-sm font-medium text-accent hover:text-foreground">
          {t("emptyCta")}
        </Link>
      </div>
    );
  }

  return (
    <div className="lg:grid lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-10 xl:gap-14">
      {hasFilters ? (
        <aside className="hidden lg:block" aria-label={t("filters")}>
          <div className="sticky top-24 border-t border-black/10 dark:border-white/10">{filterPanel}</div>
        </aside>
      ) : (
        <div className="hidden lg:block" />
      )}

      <div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-3 border-y border-black/10 py-3 dark:border-white/10">
          {hasFilters ? (
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="inline-flex h-9 items-center gap-2 rounded-full border border-black/15 px-4 text-xs font-semibold uppercase tracking-[0.14em] text-foreground lg:hidden dark:border-white/15"
            >
              {t("filters")}
              {active.length ? <span className="text-accent">{active.length}</span> : null}
            </button>
          ) : null}
          <p className="text-sm text-muted" aria-live="polite">
            {t("count", { count: visible.length })}
          </p>
          {active.length ? (
            <ul className="hidden flex-wrap gap-2 sm:flex">
              {active.map((a) => (
                <li key={`${a.key}-${a.value}`}>
                  <button
                    type="button"
                    onClick={() => toggle(a.key, a.value)}
                    aria-label={t("removeFilter", { name: a.label })}
                    className="inline-flex h-7 items-center gap-1.5 rounded-full bg-black/[0.05] px-3 text-xs text-foreground hover:bg-black/10 dark:bg-white/10"
                  >
                    {a.label}
                    <span aria-hidden className="text-muted">×</span>
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
          <label className="ml-auto flex items-center gap-2 text-xs text-muted">
            <span className="hidden sm:inline">{t("sortLabel")}</span>
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value as SortId)}
              aria-label={t("sortLabel")}
              className="h-9 cursor-pointer rounded-full border border-black/15 bg-transparent px-3 text-xs text-foreground focus:border-accent focus:outline-none dark:border-white/15"
            >
              {SORTS.map((s) => (
                <option key={s.id} value={s.id}>
                  {t(s.key)}
                </option>
              ))}
            </select>
          </label>
        </div>

        {visible.length ? (
          <ul className="mt-8 grid grid-cols-2 gap-x-4 gap-y-10 sm:gap-x-6 lg:grid-cols-3 2xl:grid-cols-4">
            {visible.map((p, i) => (
              <li key={p.id}>
                <DesignCard product={p} priority={i < 3} />
              </li>
            ))}
          </ul>
        ) : (
          <div className="py-16">
            <p className="text-sm text-muted">{t("noFilterResults")}</p>
            <button type="button" onClick={() => setFilters(EMPTY)} className="mt-3 text-sm font-medium text-accent">
              {t("clearAll")}
            </button>
          </div>
        )}
      </div>

      {drawerOpen ? (
        <Drawer title={t("filters")} closeLabel={t("close")} onClose={() => setDrawerOpen(false)}>
          <div className="flex-1 overflow-y-auto px-5">{filterPanel}</div>
          <div className="border-t border-black/10 p-4 dark:border-white/10">
            <button type="button" onClick={() => setDrawerOpen(false)} className="btn-accent w-full py-3.5 text-sm font-semibold normal-case tracking-wide">
              {t("showResults", { count: visible.length })}
            </button>
          </div>
        </Drawer>
      ) : null}
    </div>
  );
}

function DesignCard({ product: p, priority }: { product: DesignProduct; priority: boolean }) {
  const t = useTranslations("ShopDesigns");
  const [primary, secondary] = p.images;
  const samePrice = p.minPrice.amount === p.maxPrice.amount;
  const priceLabel = samePrice
    ? formatMoney(p.minPrice.amount, p.minPrice.currencyCode)
    : t("priceFrom", { price: formatMoney(p.minPrice.amount, p.minPrice.currencyCode) });

  return (
    <Link href={PATHS.product(p.handle)} className="group block outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-4 focus-visible:ring-offset-background">
      <div className="relative aspect-[4/5] overflow-hidden bg-black/[0.04] dark:bg-white/[0.04]">
        {primary ? (
          <>
            <Image
              src={primary.url}
              alt={primary.altText || p.title}
              fill
              priority={priority}
              sizes="(min-width: 1536px) 22vw, (min-width: 1024px) 28vw, 50vw"
              className={`object-cover transition duration-500 ease-out group-hover:scale-[1.03] ${secondary ? "group-hover:opacity-0" : ""}`}
            />
            {secondary ? (
              <Image
                src={secondary.url}
                alt=""
                fill
                sizes="(min-width: 1536px) 22vw, (min-width: 1024px) 28vw, 50vw"
                className="object-cover opacity-0 transition duration-500 ease-out group-hover:scale-[1.03] group-hover:opacity-100"
              />
            ) : null}
          </>
        ) : (
          <span className="absolute inset-0 flex items-center justify-center text-xs text-muted">{t("noImage")}</span>
        )}
        {p.has360 ? (
          <span className="absolute left-3 top-3 bg-background/90 px-2 py-1 font-mono text-[10px] uppercase tracking-[0.18em] text-foreground">{t("badge360")}</span>
        ) : null}
        {!p.availableForSale ? (
          <span className="absolute bottom-3 left-3 bg-background/90 px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-foreground">
            {t("soldOut")}
          </span>
        ) : null}
      </div>
      <div className="mt-3 flex flex-col gap-0.5 sm:flex-row sm:items-baseline sm:justify-between sm:gap-3">
        <h2 className="text-sm font-medium text-foreground transition-colors group-hover:text-accent">{p.title}</h2>
        <p className="text-sm tabular-nums text-muted sm:shrink-0">{priceLabel}</p>
      </div>
    </Link>
  );
}

function PlusMinus() {
  return (
    <span className="relative h-3 w-3 shrink-0 text-muted" aria-hidden>
      <span className="absolute left-0 top-1/2 h-px w-full -translate-y-1/2 bg-current" />
      <span className="absolute left-1/2 top-0 h-full w-px -translate-x-1/2 bg-current transition-transform duration-200 group-open:scale-y-0" />
    </span>
  );
}

function Drawer({ title, closeLabel, onClose, children }: { title: string; closeLabel: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-[60] lg:hidden" role="dialog" aria-modal="true" aria-label={title}>
      <button type="button" aria-label={closeLabel} onClick={onClose} className="absolute inset-0 bg-black/40" />
      <div className="absolute inset-y-0 left-0 flex w-[min(22rem,88vw)] flex-col bg-background shadow-xl">
        <div className="flex h-14 items-center justify-between border-b border-black/10 px-5 dark:border-white/10">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-foreground">{title}</p>
          <button type="button" onClick={onClose} className="-mr-2 p-2 text-sm text-muted hover:text-foreground">
            {closeLabel}
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
