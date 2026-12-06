import { DEFAULT_HANDLE } from "@/lib/routes";
import type { ShopifyImage, VisorConfigMode, VisorProductConfig } from "./types";

/**
 * Product metafields (expose to Storefront API in Shopify Admin → Settings → Custom data → Products):
 * - `custom.visor_config_mode` or `custom.visor_modus` (single line): `standard` = ready-made design, `custom_upload` = upload configurator. Without it, only the custom visor handle is an upload product.
 * - `custom.visor_preview_texture_url` or `custom.preview_gravure_url` (URL, optional): 3D preview when mode is standard.
 *   If empty, `featuredImage.url` is used for standard products.
 * - `custom.product_spin_frames` (JSON array of image URL strings): drag-to-rotate turntable when ≥2 URLs (see `spinFrames.ts`).
 */
export function buildVisorProductConfig(
  metafieldNodes: Array<{ key: string; value: string } | null | undefined>,
  featuredImage: ShopifyImage,
  handle?: string
): VisorProductConfig {
  const byKey = new Map<string, string>();
  for (const m of metafieldNodes) {
    if (m?.key && typeof m.value === "string") byKey.set(m.key, m.value);
  }

  const rawMode =
    (byKey.get("visor_config_mode") ?? byKey.get("visor_modus"))?.trim().toLowerCase() ??
    "";
  // Without the metafield, only the custom visor product is an upload product; everything else is a ready-made design.
  const mode: VisorConfigMode =
    rawMode === "standard"
      ? "standard"
      : rawMode === "custom_upload" || rawMode === "custom"
        ? "custom_upload"
        : handle === undefined || handle === DEFAULT_HANDLE
          ? "custom_upload"
          : "standard";

  const metaPreview =
    byKey.get("visor_preview_texture_url")?.trim() ||
    byKey.get("preview_gravure_url")?.trim();
  const featuredUrl = featuredImage?.url?.trim() || null;

  const standardPreviewUrl =
    mode === "standard" ? metaPreview || featuredUrl || null : null;

  return { mode, standardPreviewUrl };
}
