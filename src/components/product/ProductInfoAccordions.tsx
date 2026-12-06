"use client";

import { useTranslations } from "next-intl";
import { Accordion, Paragraphs } from "@/components/ui/Accordion";

const ITEMS = [
  { id: "included", ns: "ProductInfo", title: "includedTitle", body: "includedBody" },
  { id: "how-it-works", ns: "ProductInfo", title: "howTitle", body: "howBody" },
  { id: "shipping", ns: "ProductInfo", title: "shippingTitle", body: "shippingBody" },
  { id: "artwork", ns: "ProductInfo", title: "artworkTitle", body: "artworkBody" },
  { id: "compatibility", ns: "ProductInfo", title: "compatTitle", body: "compatBody" },
  { id: "visibility", ns: "Faq", title: "q2", body: "a2" },
  { id: "returns", ns: "ProductInfo", title: "returnsTitle", body: "Faq.a8" },
  { id: "payment", ns: "Faq", title: "q7", body: "a7" },
] as const;

/** Secondary product information, collapsed below the configurator. Ready-made designs skip the artwork items. */
export function ProductInfoAccordions({ kind = "custom" }: { kind?: "custom" | "design" }) {
  const t = useTranslations();
  const items = ITEMS.filter((item) => kind === "custom" || item.id !== "artwork");

  return (
    <section className="mx-auto max-w-6xl px-4 pb-20 md:px-6">
      <div className="lg:grid lg:grid-cols-[55fr_45fr] lg:gap-12">
        <h2 className="mb-4 text-xs font-semibold uppercase tracking-[0.2em] text-foreground lg:mb-0 lg:pt-5">
          {t("ProductInfo.heading")}
        </h2>
        <Accordion
          items={items.map((item) => {
            const body = kind === "design" && item.id === "included" ? "designIncludedBody" : item.body;
            return {
              id: item.id,
              title: t(`${item.ns}.${item.title}`),
              content: <Paragraphs text={t(body.includes(".") ? body : `${item.ns}.${body}`)} />,
            };
          })}
        />
      </div>
    </section>
  );
}
