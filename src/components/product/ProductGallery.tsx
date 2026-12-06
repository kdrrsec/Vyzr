"use client";

import Image from "next/image";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { ProductSpinViewer } from "@/components/product/ProductSpinViewer";
import type { ShopifyProduct } from "@/lib/shopify/types";

type Media = { kind: "spin" } | { kind: "image"; url: string; alt: string };

/** Shopify product media: an optional 360° sequence first, then every product image, with thumbnails. */
export function ProductGallery({ product }: { product: ShopifyProduct }) {
  const t = useTranslations("ShopDesigns");
  const images = product.images.length ? product.images : product.featuredImage ? [product.featuredImage] : [];
  const media: Media[] = [
    ...(product.spinFrames && product.spinFrames.length >= 2 ? [{ kind: "spin" } as const] : []),
    ...images.map((img) => ({ kind: "image" as const, url: img.url, alt: img.altText?.trim() || product.title })),
  ];
  const [index, setIndex] = useState(0);
  const current = media[index];

  return (
    <div>
      <div className="relative aspect-[4/5] overflow-hidden bg-black/[0.04] dark:bg-white/[0.04]">
        {!current ? (
          <span className="absolute inset-0 flex items-center justify-center text-xs text-muted">{t("noImage")}</span>
        ) : current.kind === "spin" ? (
          <ProductSpinViewer frames={product.spinFrames!} alt={product.title} />
        ) : (
          <Image src={current.url} alt={current.alt} fill priority sizes="(min-width: 1024px) 50vw, 100vw" className="object-cover" />
        )}
      </div>
      {media.length > 1 ? (
        <ul className="mt-3 grid grid-cols-5 gap-2" aria-label={product.title}>
          {media.map((m, i) => (
            <li key={m.kind === "spin" ? "spin" : m.url}>
              <button
                type="button"
                onClick={() => setIndex(i)}
                aria-current={i === index}
                aria-label={m.kind === "spin" ? t("badge360") : `${product.title} ${i + 1}`}
                className={`relative block aspect-square w-full overflow-hidden bg-black/[0.04] outline-none ring-offset-2 ring-offset-background focus-visible:ring-2 focus-visible:ring-accent dark:bg-white/[0.04] ${
                  i === index ? "ring-1 ring-foreground" : "opacity-70 hover:opacity-100"
                }`}
              >
                {m.kind === "spin" ? (
                  <span className="absolute inset-0 flex items-center justify-center font-mono text-[10px] uppercase tracking-[0.18em] text-foreground">
                    {t("badge360")}
                  </span>
                ) : (
                  <Image src={m.url} alt="" fill sizes="10vw" className="object-cover" />
                )}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
