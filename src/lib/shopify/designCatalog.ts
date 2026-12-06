import { DEFAULT_HANDLE } from "@/lib/routes";
import { getShopifyConfig } from "@/lib/shopify/config";
import { shopifyFetchInit } from "@/lib/shopify/fetch";
import { parseProductSpinFrames } from "@/lib/shopify/spinFrames";

/** Shopify collection holding the ready-made engraving designs shown on /shop. */
export const DESIGNS_COLLECTION_HANDLE =
  process.env.NEXT_PUBLIC_SHOPIFY_VISORS_COLLECTION_HANDLE?.trim() || "ready-made-designs";

/** Never listed as designs: the custom-upload product and the old €100 test product. */
export const EXCLUDED_DESIGN_HANDLES = new Set([DEFAULT_HANDLE, "your-own-designed-visor", "custom-visor"]);

export type DesignImage = { url: string; altText: string | null; width: number | null; height: number | null };

export type DesignProduct = {
  id: string;
  title: string;
  handle: string;
  tags: string[];
  productType: string;
  createdAt: string;
  availableForSale: boolean;
  minPrice: { amount: string; currencyCode: string };
  maxPrice: { amount: string; currencyCode: string };
  images: DesignImage[];
  collections: { handle: string; title: string }[];
  /** Has a working 360° image sequence on its product page. */
  has360: boolean;
  /** Position in Shopify's own order (collection order = "Featured"). */
  featuredRank: number;
  bestSellingRank: number;
};

export type DesignCatalog = {
  products: DesignProduct[];
  /** Whether the dedicated designs collection exists (otherwise all products are used). */
  fromCollection: boolean;
};

const PRODUCT_FIELDS = `
  id
  title
  handle
  tags
  productType
  createdAt
  availableForSale
  priceRange {
    minVariantPrice { amount currencyCode }
    maxVariantPrice { amount currencyCode }
  }
  images(first: 3) { nodes { url altText width height } }
  collections(first: 10) { nodes { handle title } }
  spin: metafield(namespace: "custom", key: "product_spin_frames") { value }
`;

const COLLECTION_QUERY = `
  query DesignCollection($handle: String!, $first: Int!) {
    collection(handle: $handle) {
      featured: products(first: $first, sortKey: COLLECTION_DEFAULT) { nodes { ${PRODUCT_FIELDS} } }
      best: products(first: $first, sortKey: BEST_SELLING) { nodes { id } }
    }
  }
`;

const ALL_PRODUCTS_QUERY = `
  query AllDesignProducts($first: Int!) {
    featured: products(first: $first) { nodes { ${PRODUCT_FIELDS} } }
    best: products(first: $first, sortKey: BEST_SELLING) { nodes { id } }
  }
`;

type RawProduct = {
  id: string;
  title: string;
  handle: string;
  tags: string[];
  productType: string;
  createdAt: string;
  availableForSale: boolean;
  priceRange: {
    minVariantPrice: { amount: string; currencyCode: string };
    maxVariantPrice: { amount: string; currencyCode: string };
  };
  images: { nodes: DesignImage[] };
  collections: { nodes: { handle: string; title: string }[] };
  spin: { value: string } | null;
};

type Listing = { featured: { nodes: RawProduct[] }; best: { nodes: { id: string }[] } };

async function request<T>(query: string, variables: Record<string, unknown>): Promise<T> {
  const config = getShopifyConfig();
  if (!config) throw new Error("Shopify is not configured.");
  const res = await fetch(config.endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Shopify-Storefront-Access-Token": config.storefrontAccessToken,
    },
    body: JSON.stringify({ query, variables }),
    // New and changed designs show up within a minute, no redeploy needed.
    next: { revalidate: 60 },
    ...shopifyFetchInit(),
  });
  if (!res.ok) throw new Error(`Shopify Storefront HTTP ${res.status} (${config.storeDomain})`);
  const json = (await res.json()) as { data?: T; errors?: { message: string }[] };
  if (json.errors?.length) throw new Error(json.errors.map((e) => e.message).join("; "));
  if (!json.data) throw new Error("Empty Shopify response");
  return json.data;
}

function has360(spin: RawProduct["spin"]): boolean {
  return Boolean(spin?.value && parseProductSpinFrames([{ key: "product_spin_frames", value: spin.value }]));
}

/** Ready-made designs from Shopify: the dedicated collection if it exists, else every product. */
export async function getDesignCatalog(first = 100): Promise<DesignCatalog> {
  let listing: Listing | null = null;
  let fromCollection = false;

  const col = await request<{ collection: Listing | null }>(COLLECTION_QUERY, {
    handle: DESIGNS_COLLECTION_HANDLE,
    first,
  });
  if (col.collection) {
    listing = col.collection;
    fromCollection = true;
  } else {
    listing = await request<Listing>(ALL_PRODUCTS_QUERY, { first });
  }

  const bestRank = new Map(listing.best.nodes.map((p, i) => [p.id, i]));
  const products = listing.featured.nodes
    .filter((p) => !EXCLUDED_DESIGN_HANDLES.has(p.handle))
    .map(
      (p, i): DesignProduct => ({
        id: p.id,
        title: p.title,
        handle: p.handle,
        tags: p.tags,
        productType: p.productType,
        createdAt: p.createdAt,
        availableForSale: p.availableForSale,
        minPrice: p.priceRange.minVariantPrice,
        maxPrice: p.priceRange.maxVariantPrice,
        images: p.images.nodes,
        collections: p.collections.nodes.filter((c) => c.handle !== DESIGNS_COLLECTION_HANDLE),
        has360: has360(p.spin),
        featuredRank: i,
        bestSellingRank: bestRank.get(p.id) ?? Number.MAX_SAFE_INTEGER,
      })
    );

  return { products, fromCollection };
}
