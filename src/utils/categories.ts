import { Product } from '../types';

export const PRODUCT_CATEGORIES = [
  'Sembako',
  'Minuman',
  'Jajanan & Rokok',
  'Kebutuhan Rumah',
  'Lainnya',
] as const;

export type ProductCategory = (typeof PRODUCT_CATEGORIES)[number];

const CORE_CATEGORIES = PRODUCT_CATEGORIES.filter((c) => c !== 'Lainnya');

export function normalizeCategoryName(value: string): string {
  return value.trim().replace(/\s+/g, ' ');
}

export function isDefaultCategory(value: unknown): value is ProductCategory {
  return (
    typeof value === 'string' &&
    (PRODUCT_CATEGORIES as readonly string[]).includes(value)
  );
}

export function inferProductCategory(name: string): ProductCategory {
  const n = name.toLowerCase();

  if (
    /beras|minyak|gula|telur|terigu|tepung|kecap|garam|bumbu|saus|mentega|margarin|santan|bawang|cabai/.test(
      n
    )
  ) {
    return 'Sembako';
  }

  if (
    /air mineral|galon|kopi|teh|susu|sirup|soda|es |jus|minum|aqua|le minerale|energen/.test(
      n
    )
  ) {
    return 'Minuman';
  }

  if (
    /indomie|mie|roti|biskuit|snack|kerupuk|kripik|coklat|permen|wafer|rokok|surya|sampoerna|gudang garam|djarum|korek|jajan/.test(
      n
    )
  ) {
    return 'Jajanan & Rokok';
  }

  if (
    /gas|elpiji|lpg|sabun|detergen|deterjen|sampo|shampoo|pasta gigi|odol|sikat|tisu|pembersih|pewangi|pel|obat nyamuk|lilin/.test(
      n
    )
  ) {
    return 'Kebutuhan Rumah';
  }

  return 'Lainnya';
}

export function resolveProductCategory(product: {
  name: string;
  category?: string;
}): string {
  if (typeof product.category === 'string') {
    const cleaned = normalizeCategoryName(product.category);
    if (cleaned) {
      const presetMatch = PRODUCT_CATEGORIES.find(
        (preset) => preset.toLowerCase() === cleaned.toLowerCase()
      );
      return presetMatch ?? cleaned;
    }
  }
  return inferProductCategory(product.name);
}

/**
 * Resolves a category string against existing canonical names (case-insensitively)
 * so "alat tulis" and "Alat Tulis" don't create duplicate buttons.
 */
export function resolveCanonicalCategory(
  rawCategory: string,
  existingCategories: string[]
): string {
  const cleaned = normalizeCategoryName(rawCategory);
  if (!cleaned) return 'Lainnya';

  const presetMatch = PRODUCT_CATEGORIES.find(
    (preset) => preset.toLowerCase() === cleaned.toLowerCase()
  );
  if (presetMatch) return presetMatch;

  const existingMatch = existingCategories.find(
    (cat) => cat.toLowerCase() === cleaned.toLowerCase()
  );
  return existingMatch ?? cleaned;
}

/**
 * Returns all selectable categories: core presets, owner custom categories
 * (preserved + extracted from products), and "Lainnya" at the end.
 */
export function getAvailableCategories(
  products: Product[],
  customCategories: string[] = []
): string[] {
  const seenLower = new Set<string>(
    PRODUCT_CATEGORIES.map((c) => c.toLowerCase())
  );
  const customOrdered: string[] = [];

  const registerCustom = (raw: string | undefined) => {
    if (!raw) return;
    const cleaned = normalizeCategoryName(raw);
    if (!cleaned) return;
    const lower = cleaned.toLowerCase();
    if (seenLower.has(lower)) return;
    seenLower.add(lower);
    customOrdered.push(cleaned);
  };

  for (const cat of customCategories) {
    registerCustom(cat);
  }
  for (const p of products) {
    registerCustom(p.category);
  }

  return [...CORE_CATEGORIES, ...customOrdered, 'Lainnya'];
}

/**
 * Returns categories that currently have at least 1 product, ordered cleanly.
 */
export function getActiveCategoryCounts(
  products: Product[],
  customCategories: string[] = []
): { name: string; count: number }[] {
  const allCategories = getAvailableCategories(products, customCategories);
  const countsByLower = new Map<string, number>();

  for (const p of products) {
    const resolved = resolveProductCategory(p).toLowerCase();
    countsByLower.set(resolved, (countsByLower.get(resolved) ?? 0) + 1);
  }

  return allCategories
    .map((name) => ({
      name,
      count: countsByLower.get(name.toLowerCase()) ?? 0,
    }))
    .filter((item) => item.count > 0);
}
