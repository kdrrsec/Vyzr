/**
 * Curated replacement visors for popular EU helmets.
 * Optional `shopifyVariantId`: when set, that variant is added as a second cart line at checkout.
 */
export type VisorCatalogEntry = {
  id: string;
  brand: string;
  helmet: string;
  finish: string;
  popular?: boolean;
  /** Shopify ProductVariant GID — add when you create matching variants in admin. */
  shopifyVariantId?: string;
};

export const VISOR_CATALOG: VisorCatalogEntry[] = [
  { id: "agv-k1-clear", brand: "AGV", helmet: "K1 / K1 S", finish: "Clear", popular: true },
  { id: "agv-k3-clear", brand: "AGV", helmet: "K3 / K3 SV", finish: "Clear", popular: true },
  { id: "agv-k5-clear", brand: "AGV", helmet: "K5 S", finish: "Clear", popular: true },
  { id: "shoei-nxr2-clear", brand: "Shoei", helmet: "NXR2 (RF-1400)", finish: "Clear", popular: true },
  { id: "shoei-gt-air2-clear", brand: "Shoei", helmet: "GT-Air II", finish: "Clear", popular: true },
  { id: "hjc-rpha11-clear", brand: "HJC", helmet: "RPHA 11", finish: "Clear", popular: true },
  { id: "hjc-rpha70-clear", brand: "HJC", helmet: "RPHA 70", finish: "Clear" },
  { id: "hjc-i10-clear", brand: "HJC", helmet: "i10", finish: "Clear", popular: true },
  { id: "scorpion-r1-clear", brand: "Scorpion", helmet: "EXO-R1 Air", finish: "Clear", popular: true },
  { id: "scorpion-520-clear", brand: "Scorpion", helmet: "EXO-520 EVO", finish: "Clear" },
  { id: "ls2-thunder-clear", brand: "LS2", helmet: "Thunder / Storm", finish: "Clear", popular: true },
  { id: "bell-qualifier-clear", brand: "Bell", helmet: "Qualifier DLX MIPS", finish: "Clear" },
  { id: "shark-spartan-clear", brand: "Shark", helmet: "Spartan / Spartan GT", finish: "Clear", popular: true },
  { id: "nolan-n87-clear", brand: "Nolan", helmet: "N87", finish: "Clear" },
  { id: "schuberth-c4-clear", brand: "Schuberth", helmet: "C4 / C4 Pro", finish: "Clear" },
];

export function getVisorById(id: string | null | undefined): VisorCatalogEntry | null {
  if (!id?.trim()) return null;
  return VISOR_CATALOG.find((v) => v.id === id) ?? null;
}

export function visorDisplayLabel(entry: VisorCatalogEntry): string {
  return `${entry.brand} ${entry.helmet} · ${entry.finish}`;
}

export function visorsByBrand(): { brand: string; items: VisorCatalogEntry[] }[] {
  const map = new Map<string, VisorCatalogEntry[]>();
  for (const v of VISOR_CATALOG) {
    const list = map.get(v.brand) ?? [];
    list.push(v);
    map.set(v.brand, list);
  }
  return [...map.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([brand, items]) => ({
      brand,
      items: [...items].sort((a, b) => a.helmet.localeCompare(b.helmet)),
    }));
}

export function popularVisors(): VisorCatalogEntry[] {
  return VISOR_CATALOG.filter((v) => v.popular);
}
