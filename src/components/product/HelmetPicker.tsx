"use client";

import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { Link } from "@/i18n/navigation";
import { formatMoney } from "@/lib/money";
import { PATHS } from "@/lib/routes";
import { getVisorById, visorsByBrand } from "@/lib/visorCatalog";

type Props = {
  value: string | null;
  onChange: (id: string | null) => void;
  /** Show the visor price per model (when VYZR sources the visor). */
  showPrices?: boolean;
};

const selectClass =
  "h-12 w-full cursor-pointer appearance-none rounded-xl border border-black/12 bg-transparent bg-[length:10px] bg-[right_1rem_center] bg-no-repeat px-4 pr-10 text-sm text-foreground transition-colors focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent disabled:cursor-not-allowed disabled:opacity-40 dark:border-white/12";

const chevron = {
  backgroundImage:
    "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 10 6'%3E%3Cpath d='M1 1l4 4 4-4' fill='none' stroke='%23888' stroke-width='1.5'/%3E%3C/svg%3E\")",
};

export function HelmetPicker({ value, onChange, showPrices = false }: Props) {
  const t = useTranslations("Configurator");
  const groups = useMemo(() => visorsByBrand(), []);
  const selected = getVisorById(value);
  const [brand, setBrand] = useState<string>(selected?.brand ?? "");
  const models = groups.find((g) => g.brand === brand)?.items ?? [];

  return (
    <div className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block">
          <span className="mb-1.5 block text-xs text-muted">{t("brand")}</span>
          <select
            value={brand}
            onChange={(e) => {
              setBrand(e.target.value);
              if (selected && selected.brand !== e.target.value) onChange(null);
            }}
            className={selectClass}
            style={chevron}
          >
            <option value="" disabled>
              {t("brandPlaceholder")}
            </option>
            {groups.map((g) => (
              <option key={g.brand} value={g.brand}>
                {g.brand}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="mb-1.5 block text-xs text-muted">{t("model")}</span>
          <select
            value={selected && selected.brand === brand ? selected.id : ""}
            onChange={(e) => onChange(e.target.value || null)}
            disabled={!brand}
            className={selectClass}
            style={chevron}
          >
            <option value="" disabled>
              {t("modelPlaceholder")}
            </option>
            {models.map((m) => (
              <option key={m.id} value={m.id}>
                {m.helmet}
                {showPrices ? ` · ${formatMoney(String(m.priceEUR), "EUR")}` : ""}
              </option>
            ))}
          </select>
        </label>
      </div>
      {selected ? (
        <p className="text-xs text-muted">{t("visorType", { finish: selected.finish })}</p>
      ) : null}
      <p className="text-xs text-muted">
        {t.rich("helmetMissing", {
          link: (chunks) => (
            <Link href={PATHS.contact} className="text-foreground underline underline-offset-2 hover:text-accent">
              {chunks}
            </Link>
          ),
        })}
      </p>
    </div>
  );
}
