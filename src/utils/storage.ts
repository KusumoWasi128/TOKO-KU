import { createSampleData } from '../data/sampleData';
import { StoreBackupFile, StoreState } from '../types';
import {
  isDefaultCategory,
  normalizeCategoryName,
  resolveProductCategory,
} from './categories';

const STORAGE_KEY = 'tokoku_store_v1';
const SEEDED_KEY = 'tokoku_seeded_v1';
const SAMPLE_RESTORED_KEY = 'tokoku_sample_restored_v2';

export const EMPTY_STORE: StoreState = {
  storeName: 'Toko Ku',
  customCategories: [],
  products: [],
  customers: [],
  transactions: [],
  kasbonPayments: [],
};

function sanitizeCustomCategories(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const result: string[] = [];
  for (const item of raw) {
    if (typeof item !== 'string') continue;
    const cleaned = normalizeCategoryName(item);
    if (!cleaned || isDefaultCategory(cleaned)) continue;
    const lower = cleaned.toLowerCase();
    if (seen.has(lower)) continue;
    seen.add(lower);
    result.push(cleaned);
  }
  return result;
}

function isValidStoreShape(raw: unknown): raw is StoreState {
  if (!raw || typeof raw !== 'object') return false;
  const obj = raw as Record<string, unknown>;
  return (
    Array.isArray(obj.products) &&
    Array.isArray(obj.customers) &&
    Array.isArray(obj.transactions) &&
    Array.isArray(obj.kasbonPayments)
  );
}

function hasAnyStoreData(state: StoreState): boolean {
  return (
    state.products.length > 0 ||
    state.customers.length > 0 ||
    state.transactions.length > 0 ||
    state.kasbonPayments.length > 0
  );
}

export function loadInitialStore(): StoreState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    let parsed: StoreState | null = null;
    if (raw) {
      const candidate = JSON.parse(raw);
      if (isValidStoreShape(candidate)) {
        parsed = candidate;
      }
    }

    const alreadySeeded = localStorage.getItem(SEEDED_KEY);
    const alreadyRestored = localStorage.getItem(SAMPLE_RESTORED_KEY);

    if (parsed && (hasAnyStoreData(parsed) || (alreadySeeded && alreadyRestored))) {
      return {
        ...parsed,
        customCategories: sanitizeCustomCategories(parsed.customCategories),
        products: parsed.products.map((p) => ({
          ...p,
          category: resolveProductCategory(p),
        })),
      };
    }

    if (!alreadySeeded || !alreadyRestored) {
      const sample = createSampleData();
      if (parsed?.storeName?.trim()) {
        sample.storeName = parsed.storeName.trim();
      }
      if (parsed?.qrisImageDataUrl) {
        sample.qrisImageDataUrl = parsed.qrisImageDataUrl;
      }
      localStorage.setItem(STORAGE_KEY, JSON.stringify(sample));
      localStorage.setItem(SEEDED_KEY, '1');
      localStorage.setItem(SAMPLE_RESTORED_KEY, '1');
      return sample;
    }
  } catch {
    // Ignore storage read errors and fall back safely
  }
  return EMPTY_STORE;
}

export function saveStore(state: StoreState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    localStorage.setItem(SEEDED_KEY, '1');
  } catch {
    // Ignore quota errors silently
  }
}

export function clearStoreStorage(): StoreState {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(EMPTY_STORE));
    localStorage.setItem(SEEDED_KEY, '1');
    localStorage.setItem(SAMPLE_RESTORED_KEY, '1');
  } catch {
    // Ignore storage errors
  }
  return EMPTY_STORE;
}

export function createBackupPayload(state: StoreState): StoreBackupFile {
  return {
    version: 1,
    appName: 'Toko Ku',
    exportedAt: new Date().toISOString(),
    storeName: state.storeName?.trim() || 'Toko Ku',
    qrisImageDataUrl: state.qrisImageDataUrl,
    customCategories: sanitizeCustomCategories(state.customCategories),
    products: state.products,
    customers: state.customers,
    transactions: state.transactions,
    kasbonPayments: state.kasbonPayments,
  };
}

export function parseBackupFile(text: string): StoreState {
  const parsed = JSON.parse(text);
  if (!isValidStoreShape(parsed)) {
    throw new Error('Format file backup tidak cocok dengan Toko Ku.');
  }
  return {
    storeName:
      typeof parsed.storeName === 'string' && parsed.storeName.trim()
        ? parsed.storeName.trim()
        : 'Toko Ku',
    qrisImageDataUrl:
      typeof parsed.qrisImageDataUrl === 'string' &&
      parsed.qrisImageDataUrl.startsWith('data:image/')
        ? parsed.qrisImageDataUrl
        : undefined,
    customCategories: sanitizeCustomCategories(parsed.customCategories),
    products: parsed.products.map((p) => ({
      ...p,
      category: resolveProductCategory(p),
    })),
    customers: parsed.customers,
    transactions: parsed.transactions,
    kasbonPayments: parsed.kasbonPayments,
  };
}
