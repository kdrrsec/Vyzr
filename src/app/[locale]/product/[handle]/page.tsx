import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ProductConfigurator } from "@/components/product/ProductConfigurator";
import { DEMO_PRODUCT, getDemoProductByHandle } from "@/lib/demoProduct";
import { DEFAULT_HANDLE } from "@/lib/routes";
import { getShopifyConfig } from "@/lib/shopify/config";
import { getProductByHandle } from "@/lib/shopify/storefront";
import { vyzrSuppliesDiscountCode } from "@/lib/visorFulfillment";
import { notFound } from "next/navigation";

type Props = { params: Promise<{ locale: string; handle: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, handle } = await params;
  const t = await getTranslations({ locale, namespace: "Product" });
  const configured = Boolean(getShopifyConfig());
  let title = t("metaFallbackTitle");

  if (configured) {
    try {
      const p = await getProductByHandle(handle);
      if (p) title = p.title;
    } catch {
      /* ignore */
    }
  }

  return { title };
}

export default async function ProductPage({ params }: Props) {
  const { locale, handle } = await params;
  setRequestLocale(locale);
  const configured = Boolean(getShopifyConfig());

  let product = DEMO_PRODUCT;
  let shopifyUnavailable = false;

  if (configured) {
    let p: Awaited<ReturnType<typeof getProductByHandle>>;
    try {
      p = await getProductByHandle(handle);
    } catch (err) {
      // Keep the page usable as a preview, but the demo variants can't be added to a real Shopify cart.
      console.error(`[product/${handle}] Shopify product request failed:`, err instanceof Error ? err.message : err);
      p = DEMO_PRODUCT;
      shopifyUnavailable = true;
    }
    if (!p) {
      // The custom visor page must not 404 when its Shopify product is missing; show the preview, ordering off.
      if (handle !== DEFAULT_HANDLE) notFound();
      console.error(`[product/${handle}] No Shopify product with this handle (custom visor). Set NEXT_PUBLIC_DEFAULT_PRODUCT_HANDLE to the right handle.`);
      p = DEMO_PRODUCT;
      shopifyUnavailable = true;
    }
    product = p;
  } else {
    const demo = getDemoProductByHandle(handle);
    if (!demo) notFound();
    product = demo;
  }

  return (
    <ProductConfigurator
      product={product}
      orderingUnavailable={shopifyUnavailable}
      engravingDiscountEnabled={Boolean(vyzrSuppliesDiscountCode())}
    />
  );
}
