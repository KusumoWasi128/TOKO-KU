import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, Edit3, PackageCheck, X } from 'lucide-react';
import { Product } from '../types';
import { formatRupiah, LOW_STOCK_THRESHOLD } from '../utils/format';

interface RestockModalProps {
  isOpen: boolean;
  products: Product[];
  onQuickRestock: (productId: string, delta: number) => void;
  onEditProduct: (product: Product) => void;
  onFilterInList: () => void;
  onClose: () => void;
}

export function RestockModal({
  isOpen,
  products,
  onQuickRestock,
  onEditProduct,
  onFilterInList,
  onClose,
}: RestockModalProps) {
  const [trackedIds, setTrackedIds] = useState<string[]>([]);

  useEffect(() => {
    if (isOpen) {
      const initialIds = products
        .filter((p) => p.stock <= LOW_STOCK_THRESHOLD)
        .map((p) => p.id);
      setTrackedIds(initialIds);
    }
    // Intentionally capture only when modal opens
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  const restockItems = useMemo(() => {
    const idSet = new Set(trackedIds);
    return products
      .filter((p) => idSet.has(p.id) || p.stock <= LOW_STOCK_THRESHOLD)
      .sort((a, b) => {
        const aIsLow = a.stock <= LOW_STOCK_THRESHOLD ? 0 : 1;
        const bIsLow = b.stock <= LOW_STOCK_THRESHOLD ? 0 : 1;
        if (aIsLow !== bIsLow) return aIsLow - bIsLow;
        if (a.stock !== b.stock) return a.stock - b.stock;
        return a.name.localeCompare(b.name, 'id');
      });
  }, [products, trackedIds]);

  const remainingLowCount = useMemo(
    () => products.filter((p) => p.stock <= LOW_STOCK_THRESHOLD).length,
    [products]
  );

  const outOfStockCount = useMemo(
    () => products.filter((p) => p.stock === 0).length,
    [products]
  );

  const lowOnlyCount = remainingLowCount - outOfStockCount;

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 dark:bg-black/75 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="restock-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full sm:max-w-xl bg-white dark:bg-stone-900 rounded-t-3xl sm:rounded-3xl shadow-2xl border border-stone-200 dark:border-stone-800 overflow-hidden flex flex-col max-h-[88vh]">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 px-5 py-4 border-b border-stone-100 dark:border-stone-800 shrink-0">
          <div className="flex items-start gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-red-50 dark:bg-red-950/50 text-red-700 dark:text-red-400 flex items-center justify-center shrink-0 mt-0.5">
              {remainingLowCount > 0 ? (
                <AlertTriangle className="w-5 h-5" />
              ) : (
                <PackageCheck className="w-5 h-5 text-emerald-700 dark:text-emerald-400" />
              )}
            </div>
            <div className="min-w-0">
              <h2 id="restock-modal-title" className="text-lg font-extrabold text-stone-900 dark:text-stone-100">
                Barang Harus Di-Restock
              </h2>
              <p className="text-xs text-stone-600 dark:text-stone-400 mt-0.5 tabular-nums">
                {remainingLowCount > 0 ? (
                  <>
                    {outOfStockCount > 0 && (
                      <span className="font-semibold text-red-700 dark:text-red-400">
                        {outOfStockCount} habis
                      </span>
                    )}
                    {outOfStockCount > 0 && lowOnlyCount > 0 && <span aria-hidden="true"> · </span>}
                    {lowOnlyCount > 0 && (
                      <span className="font-semibold text-red-700 dark:text-red-400">
                        {lowOnlyCount} stok sedikit (≤ {LOW_STOCK_THRESHOLD})
                      </span>
                    )}
                  </>
                ) : (
                  <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                    Semua stok barang di daftar ini sudah aman!
                  </span>
                )}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-stone-500 dark:text-stone-400 hover:bg-stone-100 dark:hover:bg-stone-800 shrink-0"
            aria-label="Tutup daftar restock"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Restock List */}
        <div className="overflow-y-auto flex-1">
          {restockItems.length === 0 ? (
            <div className="p-8 text-center space-y-2">
              <div className="w-12 h-12 rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-400 flex items-center justify-center mx-auto">
                <PackageCheck className="w-6 h-6" />
              </div>
              <p className="text-base font-bold text-stone-900 dark:text-stone-100">Semua stok aman</p>
              <p className="text-sm text-stone-500 dark:text-stone-400">
                Tidak ada barang dengan stok {LOW_STOCK_THRESHOLD} ke bawah saat ini.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-stone-100 dark:divide-stone-800">
              {restockItems.map((product) => {
                const isOut = product.stock === 0;
                const isLow = product.stock <= LOW_STOCK_THRESHOLD;

                return (
                  <li
                    key={product.id}
                    className={`px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                      isLow
                        ? 'bg-red-50/35 dark:bg-red-950/20'
                        : 'bg-emerald-50/30 dark:bg-emerald-950/20'
                    }`}
                  >
                    <div className="min-w-0 flex items-start gap-3">
                      {product.imageDataUrl && (
                        <img
                          src={product.imageDataUrl}
                          alt={product.name}
                          referrerPolicy="no-referrer"
                          className="w-12 h-12 rounded-xl object-cover border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-800 shrink-0"
                        />
                      )}
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                          <h3 className="text-sm sm:text-base font-bold text-stone-900 dark:text-stone-100">
                            {product.name}
                          </h3>
                          <span className="text-xs font-semibold text-stone-600 dark:text-stone-400 tabular-nums">
                            {formatRupiah(product.price)}
                          </span>
                        </div>

                        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs sm:text-sm">
                          {isOut ? (
                            <span className="font-bold text-red-700 dark:text-red-400 tabular-nums">
                              Stok habis (0)
                            </span>
                          ) : isLow ? (
                            <span className="font-bold text-red-700 dark:text-red-400 tabular-nums">
                              Stok tinggal {product.stock}
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
                              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                              <span>Sudah aman · Stok {product.stock}</span>
                            </span>
                          )}

                          {product.costPrice !== undefined && (
                            <>
                              <span aria-hidden="true" className="text-stone-400 dark:text-stone-600">
                                ·
                              </span>
                              <span className="text-xs text-stone-500 dark:text-stone-400 tabular-nums">
                                Modal: {formatRupiah(product.costPrice)}
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => onQuickRestock(product.id, 1)}
                        className="min-h-[44px] min-w-[46px] px-2.5 rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-800 dark:text-stone-100 text-xs sm:text-sm font-bold hover:bg-stone-100 dark:hover:bg-stone-700 active:scale-[0.98] transition-all tabular-nums"
                        title="Tambah 1 stok"
                      >
                        +1
                      </button>
                      <button
                        type="button"
                        onClick={() => onQuickRestock(product.id, 5)}
                        className="min-h-[44px] min-w-[46px] px-2.5 rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-800 dark:text-stone-100 text-xs sm:text-sm font-bold hover:bg-stone-100 dark:hover:bg-stone-700 active:scale-[0.98] transition-all tabular-nums"
                        title="Tambah 5 stok"
                      >
                        +5
                      </button>
                      <button
                        type="button"
                        onClick={() => onQuickRestock(product.id, 10)}
                        className="min-h-[44px] min-w-[50px] px-2.5 rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300 text-xs sm:text-sm font-bold hover:bg-emerald-100 dark:hover:bg-emerald-900/60 active:scale-[0.98] transition-all tabular-nums"
                        title="Tambah 10 stok"
                      >
                        +10
                      </button>
                      <button
                        type="button"
                        onClick={() => onEditProduct(product)}
                        className="min-h-[44px] min-w-[44px] px-2.5 rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-700 dark:text-stone-200 text-xs font-semibold hover:bg-stone-100 dark:hover:bg-stone-700 inline-flex items-center justify-center"
                        aria-label={`Ubah stok ${product.name}`}
                        title="Ubah detail / jumlah stok"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-stone-100 dark:border-stone-800 bg-stone-50/70 dark:bg-stone-900/90 flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-2.5 shrink-0">
          {remainingLowCount > 0 ? (
            <button
              type="button"
              onClick={onFilterInList}
              className="min-h-[44px] px-4 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-800 dark:text-stone-100 text-sm font-semibold hover:bg-stone-50 dark:hover:bg-stone-700"
            >
              Lihat di Daftar Produk
            </button>
          ) : (
            <span className="text-xs text-stone-500 dark:text-stone-400">
              Stok langsung tersimpan otomatis.
            </span>
          )}
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-6 rounded-xl bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900 text-sm font-bold hover:bg-stone-800 dark:hover:bg-stone-200"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
}
