import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Camera, Check, ImagePlus, Package, Plus, ScanBarcode, Trash2, X } from 'lucide-react';
import { Product } from '../types';
import {
  inferProductCategory,
  normalizeCategoryName,
  PRODUCT_CATEGORIES,
  resolveCanonicalCategory,
  resolveProductCategory,
} from '../utils/categories';
import { parseDigits } from '../utils/format';
import { compressProductImage } from '../utils/imageCompress';
import { BarcodeScannerModal } from './BarcodeScannerModal';

interface ProductFormModalProps {
  isOpen: boolean;
  initialProduct?: Product | null;
  initialBarcode?: string;
  availableCategories?: string[];
  onClose: () => void;
  onSave: (data: {
    name: string;
    category: string;
    price: number;
    costPrice?: number;
    stock: number;
    barcode?: string;
    imageDataUrl?: string;
  }) => void;
}

export function ProductFormModal({
  isOpen,
  initialProduct,
  initialBarcode,
  availableCategories,
  onClose,
  onSave,
}: ProductFormModalProps) {
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const galleryInputRef = useRef<HTMLInputElement | null>(null);

  const [name, setName] = useState('');
  const [category, setCategory] = useState<string>('Sembako');
  const [categoryTouched, setCategoryTouched] = useState(false);
  const [customInputOpen, setCustomInputOpen] = useState(false);
  const [customCategoryInput, setCustomCategoryInput] = useState('');
  const [sessionCategories, setSessionCategories] = useState<string[]>([]);
  const [costPriceDigits, setCostPriceDigits] = useState('');
  const [priceDigits, setPriceDigits] = useState('');
  const [stockDigits, setStockDigits] = useState('');
  const [barcode, setBarcode] = useState('');
  const [imageDataUrl, setImageDataUrl] = useState('');
  const [compressingPhoto, setCompressingPhoto] = useState(false);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen) {
      setName(initialProduct?.name ?? '');
      setCategory(
        initialProduct ? resolveProductCategory(initialProduct) : 'Sembako'
      );
      setCategoryTouched(Boolean(initialProduct));
      setCustomInputOpen(false);
      setCustomCategoryInput('');
      setSessionCategories([]);
      setCostPriceDigits(
        initialProduct?.costPrice !== undefined ? String(initialProduct.costPrice) : ''
      );
      setPriceDigits(initialProduct ? String(initialProduct.price) : '');
      setStockDigits(initialProduct ? String(initialProduct.stock) : '10');
      setBarcode(initialProduct?.barcode ?? initialBarcode ?? '');
      setImageDataUrl(initialProduct?.imageDataUrl ?? '');
      setCompressingPhoto(false);
      setScannerOpen(false);
      setError('');
    }
  }, [isOpen, initialProduct, initialBarcode]);

  const categoryOptions = useMemo(() => {
    const base =
      availableCategories && availableCategories.length > 0
        ? availableCategories
        : [...PRODUCT_CATEGORIES];
    const withoutLainnya = base.filter((c) => c.toLowerCase() !== 'lainnya');
    const seenLower = new Set(withoutLainnya.map((c) => c.toLowerCase()));
    seenLower.add('lainnya');

    const extra: string[] = [];
    for (const candidate of [
      ...sessionCategories,
      initialProduct?.category,
      category,
    ]) {
      if (!candidate) continue;
      const cleaned = normalizeCategoryName(candidate);
      if (!cleaned) continue;
      const lower = cleaned.toLowerCase();
      if (!seenLower.has(lower)) {
        seenLower.add(lower);
        extra.push(cleaned);
      }
    }

    return [...withoutLainnya, ...extra, 'Lainnya'];
  }, [availableCategories, sessionCategories, initialProduct, category]);

  if (!isOpen) return null;

  const costPriceNum = parseDigits(costPriceDigits);
  const hasCostPrice = costPriceDigits.trim().length > 0;
  const priceNum = parseDigits(priceDigits);
  const stockNum = parseDigits(stockDigits);
  const profitPerUnit = hasCostPrice && priceNum > 0 ? priceNum - costPriceNum : null;

  async function handleImagePicked(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setCompressingPhoto(true);
    setError('');
    try {
      const compressed = await compressProductImage(file);
      setImageDataUrl(compressed);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Foto gagal diproses.');
    } finally {
      setCompressingPhoto(false);
    }
  }

  function applyCustomCategory() {
    const cleaned = normalizeCategoryName(customCategoryInput);
    if (!cleaned) {
      setError('Nama kategori baru belum diisi.');
      return;
    }
    const resolved = resolveCanonicalCategory(cleaned, categoryOptions);
    setSessionCategories((prev) =>
      prev.some((c) => c.toLowerCase() === resolved.toLowerCase())
        ? prev
        : [...prev, resolved]
    );
    setCategory(resolved);
    setCategoryTouched(true);
    setCustomCategoryInput('');
    setCustomInputOpen(false);
    setError('');
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setError('Nama produk wajib diisi ya.');
      return;
    }
    if (priceNum <= 0) {
      setError('Harga jual harus lebih dari Rp 0.');
      return;
    }

    let finalCategory = category;
    if (customInputOpen && normalizeCategoryName(customCategoryInput)) {
      finalCategory = resolveCanonicalCategory(
        customCategoryInput,
        categoryOptions
      );
    }

    onSave({
      name: trimmed,
      category: finalCategory,
      price: priceNum,
      costPrice: hasCostPrice ? costPriceNum : undefined,
      stock: stockNum,
      barcode: barcode.trim() || undefined,
      imageDataUrl: imageDataUrl || undefined,
    });
  }

  return (
    <>
      <div
        className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 dark:bg-black/70 backdrop-blur-xs p-0 sm:p-4"
        role="dialog"
        aria-modal="true"
        aria-labelledby="product-modal-title"
      >
        <div className="w-full sm:max-w-md max-h-[92vh] flex flex-col bg-white dark:bg-stone-900 rounded-t-3xl sm:rounded-2xl shadow-xl border border-stone-200 dark:border-stone-800 overflow-hidden">
          <div className="sm:hidden w-10 h-1.5 bg-stone-300 dark:bg-stone-700 rounded-full mx-auto mt-3 shrink-0" />
          <div className="flex items-center justify-between px-5 py-4 border-b border-stone-100 dark:border-stone-800 shrink-0">
            <h2 id="product-modal-title" className="text-lg font-bold text-stone-900 dark:text-stone-100">
              {initialProduct ? 'Ubah Produk' : 'Tambah Produk Baru'}
            </h2>
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-stone-500 dark:text-stone-400 hover:bg-stone-100 dark:hover:bg-stone-800 hover:text-stone-800 dark:hover:text-stone-200 transition-colors"
              aria-label="Tutup"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="p-5 space-y-4 overflow-y-auto">
            {/* FOTO PRODUK (OPSIONAL) */}
            <div>
              <span className="block text-sm font-semibold text-stone-800 dark:text-stone-200 mb-1.5">
                Foto produk <span className="font-normal text-stone-500 dark:text-stone-400">(opsional)</span>
              </span>

              <input
                ref={cameraInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                onChange={handleImagePicked}
                className="hidden"
              />
              <input
                ref={galleryInputRef}
                type="file"
                accept="image/*"
                onChange={handleImagePicked}
                className="hidden"
              />

              <div className="flex items-center gap-3.5">
                <div className="w-20 h-20 rounded-2xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 flex items-center justify-center overflow-hidden shrink-0">
                  {imageDataUrl ? (
                    <img
                      src={imageDataUrl}
                      alt={name || 'Foto produk'}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <Package className="w-7 h-7 text-stone-400 dark:text-stone-500" />
                  )}
                </div>

                <div className="flex-1 space-y-2">
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={compressingPhoto}
                      onClick={() => cameraInputRef.current?.click()}
                      className="min-h-[40px] px-3 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-800 dark:text-stone-100 text-xs font-semibold hover:bg-stone-50 dark:hover:bg-stone-700 inline-flex items-center gap-1.5 disabled:opacity-60"
                    >
                      <Camera className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
                      <span>{compressingPhoto ? 'Memproses...' : 'Kamera'}</span>
                    </button>
                    <button
                      type="button"
                      disabled={compressingPhoto}
                      onClick={() => galleryInputRef.current?.click()}
                      className="min-h-[40px] px-3 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-800 dark:text-stone-100 text-xs font-semibold hover:bg-stone-50 dark:hover:bg-stone-700 inline-flex items-center gap-1.5 disabled:opacity-60"
                    >
                      <ImagePlus className="w-4 h-4 text-stone-600 dark:text-stone-400" />
                      <span>Galeri</span>
                    </button>
                    {imageDataUrl && (
                      <button
                        type="button"
                        onClick={() => setImageDataUrl('')}
                        className="min-h-[40px] px-2.5 rounded-xl border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/50 text-red-700 dark:text-red-300 text-xs font-semibold hover:bg-red-100 dark:hover:bg-red-900/60 inline-flex items-center gap-1"
                        aria-label="Hapus foto produk"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Hapus</span>
                      </button>
                    )}
                  </div>
                  <p className="text-[11px] text-stone-500 dark:text-stone-400">
                    Foto otomatis dikecilkan agar hemat memori HP &amp; bisa dipakai offline.
                  </p>
                </div>
              </div>
            </div>

            <div>
              <label
                htmlFor="prod-barcode"
                className="block text-sm font-semibold text-stone-800 dark:text-stone-200 mb-1.5"
              >
                Kode barcode <span className="font-normal text-stone-500 dark:text-stone-400">(opsional)</span>
              </label>
              <div className="flex gap-2">
                <input
                  id="prod-barcode"
                  type="text"
                  inputMode="numeric"
                  value={barcode}
                  onChange={(e) => setBarcode(e.target.value)}
                  placeholder="Scan atau ketik kode..."
                  className="flex-1 min-h-[48px] px-4 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-base text-stone-900 dark:text-stone-100 placeholder:text-stone-400 dark:placeholder:text-stone-500 tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:border-emerald-600"
                />
                <button
                  type="button"
                  onClick={() => setScannerOpen(true)}
                  className="min-h-[48px] px-4 rounded-xl border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 text-stone-800 dark:text-stone-100 font-semibold text-sm hover:bg-stone-100 dark:hover:bg-stone-700 inline-flex items-center gap-2 shrink-0"
                >
                  <ScanBarcode className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
                  <span>Scan</span>
                </button>
              </div>
            </div>

            <div>
              <label
                htmlFor="prod-name"
                className="block text-sm font-semibold text-stone-800 dark:text-stone-200 mb-1.5"
              >
                Nama barang <span className="text-red-600 dark:text-red-400">*</span>
              </label>
              <input
                id="prod-name"
                type="text"
                autoFocus={!initialBarcode}
                value={name}
                onChange={(e) => {
                  const val = e.target.value;
                  setName(val);
                  if (!categoryTouched && val.trim()) {
                    setCategory(inferProductCategory(val));
                  }
                  setError('');
                }}
                placeholder="Contoh: Beras 5 kg, Telur 1 kg"
                className="w-full min-h-[48px] px-4 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-base text-stone-900 dark:text-stone-100 placeholder:text-stone-400 dark:placeholder:text-stone-500 focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:border-emerald-600"
              />
            </div>

            <div>
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <span className="block text-sm font-semibold text-stone-800 dark:text-stone-200">
                  Kategori barang
                </span>
                <span className="text-[11px] text-stone-500 dark:text-stone-400">
                  Pilih atau isi sendiri
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {categoryOptions.map((cat) => {
                  const active =
                    !customInputOpen &&
                    category.toLowerCase() === cat.toLowerCase();
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => {
                        setCategory(cat);
                        setCategoryTouched(true);
                        setCustomInputOpen(false);
                        setError('');
                      }}
                      className={`min-h-[38px] px-3 rounded-xl border text-xs font-semibold transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-emerald-700 text-white border-emerald-700'
                          : 'bg-stone-50 dark:bg-stone-800 text-stone-700 dark:text-stone-300 border-stone-200 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-700'
                      }`}
                    >
                      {cat}
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => {
                    setCustomInputOpen((prev) => !prev);
                    setError('');
                  }}
                  className={`min-h-[38px] px-3 rounded-xl border text-xs font-semibold transition-colors whitespace-nowrap inline-flex items-center gap-1 ${
                    customInputOpen
                      ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300 border-emerald-600 dark:border-emerald-500'
                      : 'border-dashed border-stone-300 dark:border-stone-600 bg-white dark:bg-stone-900 text-stone-700 dark:text-stone-300 hover:bg-stone-50 dark:hover:bg-stone-800'
                  }`}
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Isi Sendiri</span>
                </button>
              </div>

              {customInputOpen && (
                <div className="mt-2.5 p-3 rounded-xl bg-stone-50 dark:bg-stone-800/70 border border-stone-200 dark:border-stone-700 space-y-2">
                  <label
                    htmlFor="prod-custom-category"
                    className="block text-xs font-semibold text-stone-700 dark:text-stone-300"
                  >
                    Tulis nama kategori baru
                  </label>
                  <div className="flex gap-2">
                    <input
                      id="prod-custom-category"
                      type="text"
                      autoFocus
                      maxLength={32}
                      value={customCategoryInput}
                      onChange={(e) => {
                        setCustomCategoryInput(e.target.value);
                        setError('');
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          applyCustomCategory();
                        }
                      }}
                      placeholder="Misal: Alat Tulis, Obat, Pulsa..."
                      className="flex-1 min-h-[42px] px-3.5 rounded-xl border border-stone-300 dark:border-stone-600 bg-white dark:bg-stone-900 text-sm text-stone-900 dark:text-stone-100 placeholder:text-stone-400 dark:placeholder:text-stone-500 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                    />
                    <button
                      type="button"
                      onClick={applyCustomCategory}
                      className="min-h-[42px] px-3.5 rounded-xl bg-emerald-700 text-white text-xs font-bold hover:bg-emerald-800 inline-flex items-center gap-1 shrink-0"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>Pakai</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setCustomInputOpen(false);
                        setCustomCategoryInput('');
                        setError('');
                      }}
                      className="min-h-[42px] px-3 rounded-xl border border-stone-300 dark:border-stone-600 bg-white dark:bg-stone-900 text-stone-600 dark:text-stone-300 text-xs font-semibold hover:bg-stone-100 dark:hover:bg-stone-800 shrink-0"
                    >
                      Batal
                    </button>
                  </div>
                  <p className="text-[11px] text-stone-500 dark:text-stone-400">
                    Kategori ini langsung tersimpan jadi pilihan saat Tambah Produk Baru berikutnya.
                  </p>
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="prod-cost-price"
                  className="block text-sm font-semibold text-stone-800 dark:text-stone-200 mb-1.5"
                >
                  Harga modal <span className="font-normal text-stone-500 dark:text-stone-400 text-xs">(opsional)</span>
                </label>
                <div className="relative">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-semibold text-stone-500 dark:text-stone-400">
                    Rp
                  </span>
                  <input
                    id="prod-cost-price"
                    type="text"
                    inputMode="numeric"
                    value={costPriceDigits ? new Intl.NumberFormat('id-ID').format(costPriceNum) : ''}
                    onChange={(e) => {
                      setCostPriceDigits(e.target.value.replace(/\D/g, ''));
                      setError('');
                    }}
                    placeholder="0"
                    className="w-full min-h-[48px] pl-10 pr-3 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-base font-bold text-stone-900 dark:text-stone-100 tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:border-emerald-600"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="prod-price"
                  className="block text-sm font-semibold text-stone-800 dark:text-stone-200 mb-1.5"
                >
                  Harga jual <span className="text-red-600 dark:text-red-400">*</span>
                </label>
                <div className="relative">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-semibold text-stone-500 dark:text-stone-400">
                    Rp
                  </span>
                  <input
                    id="prod-price"
                    type="text"
                    inputMode="numeric"
                    value={priceDigits ? new Intl.NumberFormat('id-ID').format(priceNum) : ''}
                    onChange={(e) => {
                      setPriceDigits(e.target.value.replace(/\D/g, ''));
                      setError('');
                    }}
                    placeholder="0"
                    className="w-full min-h-[48px] pl-10 pr-3 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-base font-bold text-stone-900 dark:text-stone-100 tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:border-emerald-600"
                  />
                </div>
              </div>
            </div>

            {profitPerUnit !== null && (
              <p
                className={`text-xs font-semibold tabular-nums ${
                  profitPerUnit >= 0
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : 'text-red-600 dark:text-red-400'
                }`}
              >
                {profitPerUnit >= 0
                  ? `Selisih untung: Rp ${new Intl.NumberFormat('id-ID').format(profitPerUnit)} / barang`
                  : `Harga jual lebih rendah Rp ${new Intl.NumberFormat('id-ID').format(Math.abs(profitPerUnit))} dari modal`}
              </p>
            )}

            <div>
              <label
                htmlFor="prod-stock"
                className="block text-sm font-semibold text-stone-800 dark:text-stone-200 mb-1.5"
              >
                Stok sekarang
              </label>
              <input
                id="prod-stock"
                type="text"
                inputMode="numeric"
                value={stockDigits}
                onChange={(e) => setStockDigits(e.target.value.replace(/\D/g, ''))}
                placeholder="0"
                className="w-full min-h-[48px] px-4 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-base font-bold text-stone-900 dark:text-stone-100 tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:border-emerald-600"
              />
            </div>

            {error && <p className="text-sm font-semibold text-red-600 dark:text-red-400">{error}</p>}

            <div className="pt-2 flex flex-col-reverse sm:flex-row gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="w-full sm:w-auto min-h-[48px] px-5 rounded-xl border border-stone-300 dark:border-stone-700 text-stone-700 dark:text-stone-200 font-semibold text-base hover:bg-stone-50 dark:hover:bg-stone-800 transition-colors"
              >
                Batal
              </button>
              <button
                type="submit"
                className="w-full sm:flex-1 min-h-[48px] px-5 rounded-xl bg-emerald-700 text-white font-semibold text-base hover:bg-emerald-800 active:scale-[0.99] transition-all"
              >
                {initialProduct ? 'Simpan Perubahan' : 'Simpan Produk'}
              </button>
            </div>
          </form>
        </div>
      </div>

      <BarcodeScannerModal
        isOpen={scannerOpen}
        title="Scan Barcode Barang"
        subtitle="Kode barcode otomatis masuk ke data produk."
        onClose={() => setScannerOpen(false)}
        onDetected={(code) => {
          setBarcode(code);
          setScannerOpen(false);
        }}
      />
    </>
  );
}
