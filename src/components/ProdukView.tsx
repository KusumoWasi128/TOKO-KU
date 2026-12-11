import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ChevronRight,
  Edit3,
  Package,
  Plus,
  ScanBarcode,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { Product } from '../types';
import {
  getActiveCategoryCounts,
  getAvailableCategories,
  resolveProductCategory,
} from '../utils/categories';
import { formatRupiah, LOW_STOCK_THRESHOLD } from '../utils/format';
import { BarcodeScannerModal } from './BarcodeScannerModal';
import { ProductFormModal } from './ProductFormModal';
import { RestockModal } from './RestockModal';

interface ProdukViewProps {
  products: Product[];
  customCategories?: string[];
  onAddProduct: (data: {
    name: string;
    category?: string;
    price: number;
    costPrice?: number;
    stock: number;
    barcode?: string;
    imageDataUrl?: string;
  }) => void;
  onUpdateProduct: (
    productId: string,
    data: {
      name: string;
      category?: string;
      price: number;
      costPrice?: number;
      stock: number;
      barcode?: string;
      imageDataUrl?: string;
    }
  ) => void;
  onQuickRestock: (productId: string, delta: number) => void;
  onDeleteProduct: (productId: string) => void;
  onLoadSample: () => void;
}

export function ProdukView({
  products,
  customCategories = [],
  onAddProduct,
  onUpdateProduct,
  onQuickRestock,
  onDeleteProduct,
  onLoadSample,
}: ProdukViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [filterMode, setFilterMode] = useState<'all' | 'low'>('all');
  const [selectedCategory, setSelectedCategory] = useState<string>('Semua');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [prefillBarcode, setPrefillBarcode] = useState<string | undefined>(undefined);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [unmatchedBarcode, setUnmatchedBarcode] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [restockModalOpen, setRestockModalOpen] = useState(false);
  const listSectionRef = useRef<HTMLDivElement | null>(null);

  const { lowStockCount, outOfStockCount, lowOnlyCount } = useMemo(() => {
    let out = 0;
    let lowOnly = 0;
    for (const p of products) {
      if (p.stock === 0) out += 1;
      else if (p.stock <= LOW_STOCK_THRESHOLD) lowOnly += 1;
    }
    return {
      lowStockCount: out + lowOnly,
      outOfStockCount: out,
      lowOnlyCount: lowOnly,
    };
  }, [products]);

  const allCategories = useMemo(
    () => getAvailableCategories(products, customCategories),
    [products, customCategories]
  );

  const availableCategories = useMemo(
    () => getActiveCategoryCounts(products, customCategories),
    [products, customCategories]
  );

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products
      .filter((p) => {
        if (filterMode === 'low' && p.stock > LOW_STOCK_THRESHOLD) return false;
        if (
          selectedCategory !== 'Semua' &&
          resolveProductCategory(p).toLowerCase() !== selectedCategory.toLowerCase()
        ) {
          return false;
        }
        if (q) {
          const nameMatch = p.name.toLowerCase().includes(q);
          const barcodeMatch = p.barcode ? p.barcode.toLowerCase().includes(q) : false;
          if (!nameMatch && !barcodeMatch) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (filterMode === 'low' && a.stock !== b.stock) {
          return a.stock - b.stock;
        }
        return a.name.localeCompare(b.name, 'id');
      });
  }, [products, searchQuery, filterMode, selectedCategory]);

  function handleOpenRestockShortcut() {
    setRestockModalOpen(true);
  }

  function handleFilterRestockInList() {
    setRestockModalOpen(false);
    setSearchQuery('');
    setSelectedCategory('Semua');
    setUnmatchedBarcode(null);
    setFilterMode('low');
    requestAnimationFrame(() => {
      listSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  }

  function handleBarcodeScanned(code: string) {
    setScannerOpen(false);
    const match = products.find(
      (p) => p.barcode && p.barcode.trim().toLowerCase() === code.trim().toLowerCase()
    );
    if (match) {
      setUnmatchedBarcode(null);
      setFilterMode('all');
      setSelectedCategory('Semua');
      setSearchQuery(code);
    } else {
      setUnmatchedBarcode(code);
    }
  }

  return (
    <div className="space-y-5">
      {/* HEADER PRODUK */}
      <section className="bg-white dark:bg-stone-900 rounded-2xl border border-stone-200/90 dark:border-stone-800 p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-stone-900 dark:text-stone-100">
            Daftar Produk Toko
          </h1>
          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm text-stone-500 dark:text-stone-400">
            <button
              type="button"
              onClick={() => {
                setFilterMode('all');
                setSelectedCategory('Semua');
                setUnmatchedBarcode(null);
              }}
              className={`min-h-[44px] -my-2 inline-flex items-center tabular-nums font-semibold transition-colors cursor-pointer ${
                filterMode === 'all'
                  ? 'text-stone-700 dark:text-stone-200'
                  : 'text-stone-600 dark:text-stone-300 hover:text-stone-900 dark:hover:text-white underline decoration-stone-300 dark:decoration-stone-600 underline-offset-4'
              }`}
              title="Tampilkan semua produk"
            >
              {products.length} barang
            </button>
            {lowStockCount > 0 ? (
              <>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={handleOpenRestockShortcut}
                  className={`min-h-[44px] -my-2 px-2 -mx-2 rounded-lg inline-flex items-center gap-1 font-semibold text-red-700 dark:text-red-400 hover:text-red-800 dark:hover:text-red-300 hover:bg-red-50/80 dark:hover:bg-red-950/40 active:bg-red-100/80 transition-colors tabular-nums cursor-pointer text-left ${
                    filterMode === 'low'
                      ? 'underline decoration-red-600 dark:decoration-red-400 decoration-2 underline-offset-4'
                      : 'underline decoration-red-300 dark:decoration-red-800 hover:decoration-red-600 underline-offset-4'
                  }`}
                  title="Klik untuk melihat barang yang harus di-restock"
                >
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{lowStockCount} barang stok sedikit / habis</span>
                  <ChevronRight className="w-4 h-4 shrink-0" />
                </button>
              </>
            ) : (
              products.length > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-stone-500 dark:text-stone-400">Semua stok aman</span>
                </>
              )
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            setEditingProduct(null);
            setModalOpen(true);
          }}
          className="min-h-[48px] px-5 rounded-xl bg-emerald-700 text-white font-semibold text-base hover:bg-emerald-800 active:scale-[0.99] transition-all inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
        >
          <Plus className="w-5 h-5" />
          <span>Tambah Produk</span>
        </button>
      </section>

      {products.length === 0 ? (
        <div className="bg-white dark:bg-stone-900 rounded-2xl border border-stone-200 dark:border-stone-800 p-8 text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-300 flex items-center justify-center mx-auto">
            <Package className="w-6 h-6" />
          </div>
          <div className="max-w-md mx-auto space-y-1.5">
            <h2 className="text-lg font-bold text-stone-900 dark:text-stone-100">
              Belum ada barang di daftar
            </h2>
            <p className="text-sm text-stone-600 dark:text-stone-400">
              Tambahkan barang dagangan warung satu per satu, atau isi contoh data dulu untuk
              mencoba.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row justify-center gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => {
                setEditingProduct(null);
                setModalOpen(true);
              }}
              className="min-h-[48px] px-5 rounded-xl bg-emerald-700 text-white font-semibold text-sm hover:bg-emerald-800 inline-flex items-center justify-center gap-2"
            >
              <Plus className="w-4 h-4" />
              <span>Tambah Produk Pertama</span>
            </button>
            <button
              type="button"
              onClick={onLoadSample}
              className="min-h-[48px] px-5 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-800 dark:text-stone-100 font-semibold text-sm hover:bg-stone-50 dark:hover:bg-stone-700 inline-flex items-center justify-center gap-2"
            >
              <Sparkles className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
              <span>Isi contoh data</span>
            </button>
          </div>
        </div>
      ) : (
        <div
          ref={listSectionRef}
          className="bg-white dark:bg-stone-900 rounded-2xl border border-stone-200/90 dark:border-stone-800 overflow-hidden scroll-mt-4"
        >
          {/* Search & Filter */}
          <div className="p-4 border-b border-stone-100 dark:border-stone-800 space-y-3">
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="flex flex-1 gap-2">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-stone-400 dark:text-stone-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => {
                      setSearchQuery(e.target.value);
                      setUnmatchedBarcode(null);
                    }}
                    placeholder="Cari nama barang atau kode barcode..."
                    className="w-full min-h-[44px] pl-10 pr-4 rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50/70 dark:bg-stone-800 text-sm text-stone-900 dark:text-stone-100 placeholder:text-stone-400 dark:placeholder:text-stone-500 focus:bg-white dark:focus:bg-stone-800 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setScannerOpen(true)}
                  className="min-h-[44px] px-3.5 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-800 dark:text-stone-100 text-sm font-semibold hover:bg-stone-50 dark:hover:bg-stone-700 inline-flex items-center gap-1.5 shrink-0"
                  aria-label="Scan barcode untuk cari atau tambah produk"
                >
                  <ScanBarcode className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
                  <span>Scan</span>
                </button>
              </div>

              <div className="grid grid-cols-2 gap-1 p-1 bg-stone-100 dark:bg-stone-800 rounded-xl shrink-0">
                <button
                  type="button"
                  onClick={() => setFilterMode('all')}
                  className={`min-h-[40px] px-3.5 rounded-lg text-sm font-semibold transition-colors whitespace-nowrap ${
                    filterMode === 'all'
                      ? 'bg-white dark:bg-stone-700 text-stone-900 dark:text-stone-100 shadow-xs'
                      : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-200'
                  }`}
                >
                  Semua ({products.length})
                </button>
                <button
                  type="button"
                  onClick={() => setFilterMode('low')}
                  className={`min-h-[40px] px-3.5 rounded-lg text-sm font-semibold transition-colors whitespace-nowrap ${
                    filterMode === 'low'
                      ? 'bg-white dark:bg-stone-700 text-red-700 dark:text-red-400 shadow-xs'
                      : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-200'
                  }`}
                >
                  Stok Sedikit ({lowStockCount})
                </button>
              </div>
            </div>

            {availableCategories.length > 1 && (
              <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                <button
                  type="button"
                  onClick={() => setSelectedCategory('Semua')}
                  className={`min-h-[38px] px-3 rounded-xl border text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    selectedCategory === 'Semua'
                      ? 'bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900 border-stone-900 dark:border-stone-100'
                      : 'bg-white dark:bg-stone-800 text-stone-700 dark:text-stone-300 border-stone-200 dark:border-stone-700 hover:bg-stone-50 dark:hover:bg-stone-700'
                  }`}
                >
                  Semua Kategori
                </button>
                {availableCategories.map((cat) => {
                  const active = selectedCategory === cat.name;
                  return (
                    <button
                      key={cat.name}
                      type="button"
                      onClick={() => setSelectedCategory(cat.name)}
                      className={`min-h-[38px] px-3 rounded-xl border text-xs font-semibold transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                        active
                          ? 'bg-emerald-700 text-white border-emerald-700'
                          : 'bg-white dark:bg-stone-800 text-stone-700 dark:text-stone-300 border-stone-200 dark:border-stone-700 hover:bg-stone-50 dark:hover:bg-stone-700'
                      }`}
                    >
                      {cat.name} ({cat.count})
                    </button>
                  );
                })}
              </div>
            )}

            {unmatchedBarcode && (
              <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <p className="text-sm text-amber-950 dark:text-amber-200">
                  Barcode <strong className="tabular-nums">{unmatchedBarcode}</strong> belum ada di
                  daftar produk.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setEditingProduct(null);
                    setPrefillBarcode(unmatchedBarcode);
                    setUnmatchedBarcode(null);
                    setModalOpen(true);
                  }}
                  className="min-h-[42px] px-4 rounded-xl bg-emerald-700 text-white text-sm font-semibold hover:bg-emerald-800 inline-flex items-center justify-center gap-1.5 shrink-0"
                >
                  <Plus className="w-4 h-4" />
                  <span>Tambah Produk Ini</span>
                </button>
              </div>
            )}

            {filterMode === 'low' && lowStockCount > 0 && (
              <div className="pt-2 border-t border-stone-100 dark:border-stone-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm">
                <p className="text-red-800 dark:text-red-300 font-medium tabular-nums">
                  <strong>Perlu restock:</strong>{' '}
                  {outOfStockCount > 0 && <span>{outOfStockCount} habis</span>}
                  {outOfStockCount > 0 && lowOnlyCount > 0 && <span aria-hidden="true"> · </span>}
                  {lowOnlyCount > 0 && (
                    <span>{lowOnlyCount} stok sedikit (≤ {LOW_STOCK_THRESHOLD})</span>
                  )}
                  <span className="text-stone-600 dark:text-stone-400 font-normal">
                    {' '}— gunakan +1 / +5 untuk tambah stok cepat.
                  </span>
                </p>
                <button
                  type="button"
                  onClick={() => setFilterMode('all')}
                  className="min-h-[44px] -my-2 px-2 -mx-2 text-sm font-semibold text-stone-700 dark:text-stone-300 hover:text-stone-900 dark:hover:text-white underline decoration-stone-300 dark:decoration-stone-600 underline-offset-4 self-start sm:self-auto shrink-0 cursor-pointer"
                >
                  Tampilkan semua
                </button>
              </div>
            )}
          </div>

          {filteredProducts.length === 0 ? (
            <div className="p-8 text-center text-sm text-stone-500 dark:text-stone-400">
              {searchQuery
                ? `Barang "${searchQuery}" tidak ditemukan.`
                : selectedCategory !== 'Semua'
                  ? `Belum ada barang di kategori ${selectedCategory}.`
                  : 'Semua barang stoknya masih aman!'}
            </div>
          ) : (
            <ul className="divide-y divide-stone-100 dark:divide-stone-800">
              {filteredProducts.map((product) => {
                const isLow = product.stock <= LOW_STOCK_THRESHOLD;
                const isOut = product.stock === 0;
                const isConfirmingDelete = confirmDeleteId === product.id;
                const categoryLabel = resolveProductCategory(product);

                return (
                  <li
                    key={product.id}
                    className={`p-4 flex flex-col md:flex-row md:items-center justify-between gap-3 transition-colors ${
                      isLow
                        ? 'bg-red-50/40 dark:bg-red-950/20'
                        : 'hover:bg-stone-50/60 dark:hover:bg-stone-800/40'
                    }`}
                  >
                    <div className="min-w-0 flex-1 flex items-start gap-3.5">
                      {product.imageDataUrl && (
                        <img
                          src={product.imageDataUrl}
                          alt={product.name}
                          referrerPolicy="no-referrer"
                          className="w-14 h-14 rounded-xl object-cover border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-800 shrink-0"
                        />
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
                          <h3 className="text-base font-bold text-stone-900 dark:text-stone-100">
                            {product.name}
                          </h3>
                          <span className="text-base font-extrabold text-emerald-800 dark:text-emerald-400 tabular-nums">
                            {formatRupiah(product.price)}
                          </span>
                        </div>

                        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm">
                          <span className="text-xs font-medium text-stone-500 dark:text-stone-400">
                            {categoryLabel}
                          </span>
                          <span aria-hidden="true" className="text-stone-400 dark:text-stone-600">
                            ·
                          </span>
                          {isOut ? (
                            <span className="inline-flex items-center gap-1.5 font-bold text-red-700 dark:text-red-400">
                              <AlertTriangle className="w-4 h-4 shrink-0" />
                              <span>Stok habis (0)</span>
                            </span>
                          ) : isLow ? (
                            <span className="inline-flex items-center gap-1.5 font-bold text-red-700 dark:text-red-400 tabular-nums">
                              <AlertTriangle className="w-4 h-4 shrink-0" />
                              <span>Stok tinggal {product.stock}</span>
                            </span>
                          ) : (
                            <span className="text-stone-600 dark:text-stone-400 tabular-nums">
                              Stok:{' '}
                              <strong className="text-stone-800 dark:text-stone-200">
                                {product.stock}
                              </strong>
                            </span>
                          )}
                          {product.costPrice !== undefined && (
                            <>
                              <span aria-hidden="true" className="text-stone-400 dark:text-stone-600">
                                ·
                              </span>
                              <span className="text-xs text-stone-600 dark:text-stone-400 tabular-nums">
                                Modal:{' '}
                                <strong className="text-stone-800 dark:text-stone-200">
                                  {formatRupiah(product.costPrice)}
                                </strong>
                              </span>
                            </>
                          )}
                          {product.barcode && (
                            <>
                              <span aria-hidden="true" className="text-stone-400 dark:text-stone-600">
                                ·
                              </span>
                              <span className="text-xs text-stone-500 dark:text-stone-400 tabular-nums">
                                Barcode: {product.barcode}
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    {isConfirmingDelete ? (
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-xs font-semibold text-red-800 dark:text-red-300 mr-1">
                          Hapus barang ini?
                        </span>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="min-h-[44px] px-3.5 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-700 dark:text-stone-200 text-sm font-semibold"
                        >
                          Batal
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onDeleteProduct(product.id);
                            setConfirmDeleteId(null);
                          }}
                          className="min-h-[44px] px-3.5 rounded-xl bg-red-700 text-white text-sm font-semibold hover:bg-red-800"
                        >
                          Ya, Hapus
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => onQuickRestock(product.id, 1)}
                          className="min-h-[44px] min-w-[52px] px-3 rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-800 dark:text-stone-100 text-sm font-bold hover:bg-stone-100 dark:hover:bg-stone-700 active:scale-[0.98] transition-all tabular-nums"
                          title="Tambah 1 stok"
                        >
                          +1
                        </button>
                        <button
                          type="button"
                          onClick={() => onQuickRestock(product.id, 5)}
                          className="min-h-[44px] min-w-[52px] px-3 rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-800 dark:text-stone-100 text-sm font-bold hover:bg-stone-100 dark:hover:bg-stone-700 active:scale-[0.98] transition-all tabular-nums"
                          title="Tambah 5 stok"
                        >
                          +5
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingProduct(product);
                            setModalOpen(true);
                          }}
                          className="min-h-[44px] min-w-[44px] px-3 rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-700 dark:text-stone-200 text-sm font-semibold hover:bg-stone-100 dark:hover:bg-stone-700 inline-flex items-center justify-center gap-1.5"
                          aria-label={`Ubah ${product.name}`}
                        >
                          <Edit3 className="w-4 h-4" />
                          <span className="hidden sm:inline">Ubah</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(product.id)}
                          className="min-h-[44px] min-w-[44px] rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-800 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 hover:border-red-200 dark:hover:border-red-900 inline-flex items-center justify-center transition-colors"
                          aria-label={`Hapus ${product.name}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}

      <ProductFormModal
        isOpen={modalOpen}
        initialProduct={editingProduct}
        initialBarcode={prefillBarcode}
        availableCategories={allCategories}
        onClose={() => {
          setModalOpen(false);
          setEditingProduct(null);
          setPrefillBarcode(undefined);
        }}
        onSave={(data) => {
          if (editingProduct) {
            onUpdateProduct(editingProduct.id, data);
          } else {
            onAddProduct(data);
          }
          setModalOpen(false);
          setEditingProduct(null);
          setPrefillBarcode(undefined);
        }}
      />

      <BarcodeScannerModal
        isOpen={scannerOpen}
        title="Scan Barcode Produk"
        subtitle="Scan untuk mencari barang atau menambah produk baru."
        onClose={() => setScannerOpen(false)}
        onDetected={handleBarcodeScanned}
      />

      <RestockModal
        isOpen={restockModalOpen}
        products={products}
        onQuickRestock={onQuickRestock}
        onEditProduct={(product) => {
          setRestockModalOpen(false);
          setEditingProduct(product);
          setModalOpen(true);
        }}
        onFilterInList={handleFilterRestockInList}
        onClose={() => setRestockModalOpen(false)}
      />
    </div>
  );
}
