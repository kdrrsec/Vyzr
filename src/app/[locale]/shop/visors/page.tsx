import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ShopDesigns } from "@/components/shop/ShopDesigns";
import { getDesignCatalog, type DesignProduct } from "@/lib/shopify/designCatalog";
import { getShopifyConfig } from "@/lib/shopify/config";

type Props = { params: Promise<{ locale: string }> };

export const revalidate = 60;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "ShopDesigns" });
  return {
    title: t("metaTitle"),
    description: t("metaDescription"),
  };
}

export default async function ShopDesignsPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("ShopDesigns");

  let products: DesignProduct[] = [];
  if (getShopifyConfig()) {
    try {
      products = (await getDesignCatalog()).products;
    } catch (err) {
      console.error("[shop] Shopify design catalog request failed:", err instanceof Error ? err.message : err);
    }
  }

  return (
    <div className="mx-auto max-w-[90rem] px-4 pb-20 pt-10 md:px-8 md:pt-14 xl:px-12">
      <header className="mb-8 md:mb-10">
        <h1 className="text-3xl font-semibold tracking-tightest text-foreground md:text-4xl">{t("heading")}</h1>
        <p className="mt-2 text-sm text-muted md:text-base">{t("subtitle")}</p>
      </header>
      <ShopDesigns products={products} />
    </div>
  );
}
