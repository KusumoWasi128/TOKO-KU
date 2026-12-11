import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Cookie,
  CreditCard,
  CupSoda,
  Home,
  ImagePlus,
  Maximize2,
  Minus,
  Package,
  Plus,
  Printer,
  QrCode,
  ScanBarcode,
  Search,
  ShoppingBag,
  ShoppingCart,
  Sparkles,
  Tag,
  Trash2,
  UserPlus,
  Wallet,
  Wheat,
} from 'lucide-react';
import { CartItem, Customer, KasbonPayment, PaymentMethod, Product, Transaction } from '../types';
import {
  getActiveCategoryCounts,
  getAvailableCategories,
  resolveProductCategory,
} from '../utils/categories';
import { formatRupiah, LOW_STOCK_THRESHOLD, parseDigits } from '../utils/format';
import { compressQrisImage } from '../utils/imageCompress';
import { computeCustomerSummaries } from '../utils/kasbon';
import { BarcodeScannerModal } from './BarcodeScannerModal';
import { CustomerFormModal } from './CustomerFormModal';
import { ProductFormModal } from './ProductFormModal';
import { QrisPreviewModal } from './QrisPreviewModal';
import { PrintableReceipt } from './ReceiptPrintModal';

interface KasirViewProps {
  storeName: string;
  qrisImageDataUrl?: string;
  products: Product[];
  customCategories?: string[];
  customers: Customer[];
  transactions: Transaction[];
  kasbonPayments: KasbonPayment[];
  onCompleteSale: (payload: {
    items: CartItem[];
    total: number;
    paymentMethod: PaymentMethod;
    cashReceived?: number;
    change?: number;
    customerId?: string;
    customerName?: string;
  }) => void;
  onAddCustomer: (data: { nickname: string; whatsapp?: string; creditLimit?: number }) => Customer;
  onAddProduct: (data: {
    name: string;
    category?: string;
    price: number;
    costPrice?: number;
    stock: number;
    barcode?: string;
    imageDataUrl?: string;
  }) => Product;
  onUpdateQrisImage: (dataUrl?: string) => void;
  onPrintReceipt: (receipt: PrintableReceipt) => void;
  onGoToProducts: () => void;
  onGoToKasbon: () => void;
  onLoadSample: () => void;
}

function getCategoryVisual(category: string) {
  switch (category) {
    case 'Sembako':
      return {
        Icon: Wheat,
        boxClass: 'bg-amber-50/90 dark:bg-amber-950/35 text-amber-700 dark:text-amber-300',
      };
    case 'Minuman':
      return {
        Icon: CupSoda,
        boxClass: 'bg-sky-50/90 dark:bg-sky-950/35 text-sky-700 dark:text-sky-300',
      };
    case 'Jajanan & Rokok':
      return {
        Icon: Cookie,
        boxClass: 'bg-orange-50/90 dark:bg-orange-950/35 text-orange-700 dark:text-orange-300',
      };
    case 'Kebutuhan Rumah':
      return {
        Icon: Home,
        boxClass: 'bg-teal-50/90 dark:bg-teal-950/35 text-teal-700 dark:text-teal-300',
      };
    case 'Lainnya':
      return {
        Icon: Package,
        boxClass: 'bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-300',
      };
    default:
      return {
        Icon: Tag,
        boxClass: 'bg-emerald-50/80 dark:bg-emerald-950/35 text-emerald-700 dark:text-emerald-300',
      };
  }
}

export function KasirView({
  storeName,
  qrisImageDataUrl,
  products,
  customCategories = [],
  customers,
  transactions,
  kasbonPayments,
  onCompleteSale,
  onAddCustomer,
  onAddProduct,
  onUpdateQrisImage,
  onPrintReceipt,
  onGoToProducts,
  onGoToKasbon,
  onLoadSample,
}: KasirViewProps) {
  const qrisFileInputRef = useRef<HTMLInputElement | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('Semua');
  const [mobilePane, setMobilePane] = useState<'catalog' | 'cart'>('catalog');
  const [cart, setCart] = useState<CartItem[]>([]);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('tunai');
  const [cashDigits, setCashDigits] = useState('');
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>('');
  const [customerSearch, setCustomerSearch] = useState('');
  const [customerModalOpen, setCustomerModalOpen] = useState(false);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [unknownBarcode, setUnknownBarcode] = useState<string | null>(null);
  const [productModalOpen, setProductModalOpen] = useState(false);
  const [qrisPreviewOpen, setQrisPreviewOpen] = useState(false);
  const [uploadingQris, setUploadingQris] = useState(false);

  // Peringatan batas kasbon sebelum simpan
  const [limitWarningConfirmed, setLimitWarningConfirmed] = useState(false);

  // Feedback / Toast
  const [notice, setNotice] = useState<string | null>(null);
  const [lastReceipt, setLastReceipt] = useState<{
    dateISO: string;
    items: CartItem[];
    total: number;
    method: PaymentMethod;
    cashReceived?: number;
    change?: number;
    customerName?: string;
    itemCount: number;
  } | null>(null);

  const customerSummaries = useMemo(
    () => computeCustomerSummaries(customers, transactions, kasbonPayments),
    [customers, transactions, kasbonPayments]
  );

  const allCategories = useMemo(
    () => getAvailableCategories(products, customCategories),
    [products, customCategories]
  );

  const categoryTabs = useMemo(
    () => getActiveCategoryCounts(products, customCategories),
    [products, customCategories]
  );

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products
      .filter((p) => {
        if (
          selectedCategory !== 'Semua' &&
          resolveProductCategory(p).toLowerCase() !== selectedCategory.toLowerCase()
        ) {
          return false;
        }
        if (!q) return true;
        const nameMatch = p.name.toLowerCase().includes(q);
        const barcodeMatch = p.barcode ? p.barcode.toLowerCase().includes(q) : false;
        return nameMatch || barcodeMatch;
      })
      .sort((a, b) => a.name.localeCompare(b.name, 'id'));
  }, [products, searchQuery, selectedCategory]);

  const filteredCustomers = useMemo(() => {
    const q = customerSearch.trim().toLowerCase();
    return customerSummaries
      .filter((s) => !q || s.customer.nickname.toLowerCase().includes(q))
      .sort((a, b) => a.customer.nickname.localeCompare(b.customer.nickname, 'id'));
  }, [customerSummaries, customerSearch]);

  const selectedCustomerSummary = useMemo(
    () => customerSummaries.find((s) => s.customer.id === selectedCustomerId) ?? null,
    [customerSummaries, selectedCustomerId]
  );

  const cartTotal = useMemo(
    () => cart.reduce((sum, item) => sum + item.price * item.qty, 0),
    [cart]
  );

  const cartItemCount = useMemo(
    () => cart.reduce((sum, item) => sum + item.qty, 0),
    [cart]
  );

  const cashReceivedNum = parseDigits(cashDigits);
  const cashChange = cashReceivedNum - cartTotal;

  const projectedKasbon = selectedCustomerSummary
    ? selectedCustomerSummary.unpaidTotal + cartTotal
    : cartTotal;

  const willExceedLimit =
    paymentMethod === 'kasbon' &&
    selectedCustomerSummary !== null &&
    typeof selectedCustomerSummary.customer.creditLimit === 'number' &&
    selectedCustomerSummary.customer.creditLimit > 0 &&
    projectedKasbon > selectedCustomerSummary.customer.creditLimit;

  function showNotice(msg: string) {
    setNotice(msg);
    setTimeout(() => {
      setNotice((prev) => (prev === msg ? null : prev));
    }, 2600);
  }

  async function handleQrisPicked(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadingQris(true);
    try {
      const compressed = await compressQrisImage(file);
      onUpdateQrisImage(compressed);
      showNotice('Gambar QRIS toko tersimpan dan siap discan pembeli.');
    } catch (err) {
      showNotice(err instanceof Error ? err.message : 'Foto QRIS gagal diproses.');
    } finally {
      setUploadingQris(false);
    }
  }

  function addToCart(product: Product) {
    setLastReceipt(null);
    setLimitWarningConfirmed(false);

    if (product.stock <= 0) {
      showNotice(`Stok ${product.name} lagi habis. Tambah stok dulu di menu Produk ya.`);
      return;
    }

    const existing = cart.find((c) => c.productId === product.id);
    if (existing) {
      if (existing.qty >= product.stock) {
        showNotice(`Stok ${product.name} cuma tinggal ${product.stock}.`);
        return;
      }
      setCart((prev) =>
        prev.map((item) =>
          item.productId === product.id
            ? { ...item, qty: item.qty + 1, costPrice: product.costPrice }
            : item
        )
      );
    } else {
      setCart((prev) => [
        ...prev,
        {
          productId: product.id,
          name: product.name,
          price: product.price,
          costPrice: product.costPrice,
          qty: 1,
        },
      ]);
    }
  }

  function handleBarcodeDetected(code: string) {
    setScannerOpen(false);
    const cleaned = code.trim().toLowerCase();
    const match = products.find(
      (p) => p.barcode && p.barcode.trim().toLowerCase() === cleaned
    );
    if (match) {
      setUnknownBarcode(null);
      addToCart(match);
      if (match.stock > 0) {
        showNotice(`Ditambahkan ke keranjang: ${match.name}`);
      }
    } else {
      setUnknownBarcode(code.trim());
    }
  }

  function updateCartQty(productId: string, delta: number) {
    setLimitWarningConfirmed(false);
    const product = products.find((p) => p.id === productId);
    const maxStock = product ? product.stock : 9999;

    setCart((prev) =>
      prev
        .map((item) => {
          if (item.productId !== productId) return item;
          const nextQty = item.qty + delta;
          if (nextQty <= 0) return null;
          if (nextQty > maxStock) {
            showNotice(`Stok ${item.name} cuma tinggal ${maxStock}.`);
            return item;
          }
          return { ...item, qty: nextQty };
        })
        .filter((x): x is CartItem => x !== null)
    );
  }

  function removeCartItem(productId: string) {
    setLimitWarningConfirmed(false);
    setCart((prev) => prev.filter((item) => item.productId !== productId));
  }

  function handleCheckout() {
    if (cart.length === 0) return;

    if (paymentMethod === 'tunai') {
      if (cashReceivedNum < cartTotal) {
        showNotice('Uang yang diterima masih kurang dari total belanja.');
        return;
      }
      onCompleteSale({
        items: cart,
        total: cartTotal,
        paymentMethod: 'tunai',
        cashReceived: cashReceivedNum,
        change: cashChange,
      });
      setLastReceipt({
        dateISO: new Date().toISOString(),
        items: [...cart],
        total: cartTotal,
        method: 'tunai',
        cashReceived: cashReceivedNum,
        change: cashChange,
        itemCount: cartItemCount,
      });
    } else if (paymentMethod === 'qris') {
      onCompleteSale({
        items: cart,
        total: cartTotal,
        paymentMethod: 'qris',
      });
      setLastReceipt({
        dateISO: new Date().toISOString(),
        items: [...cart],
        total: cartTotal,
        method: 'qris',
        itemCount: cartItemCount,
      });
    } else {
      if (!selectedCustomerSummary) {
        showNotice('Pilih dulu nama pelanggan untuk kasbon ya.');
        return;
      }
      if (willExceedLimit && !limitWarningConfirmed) {
        setLimitWarningConfirmed(true);
        return;
      }
      onCompleteSale({
        items: cart,
        total: cartTotal,
        paymentMethod: 'kasbon',
        customerId: selectedCustomerSummary.customer.id,
        customerName: selectedCustomerSummary.customer.nickname,
      });
      setLastReceipt({
        dateISO: new Date().toISOString(),
        items: [...cart],
        total: cartTotal,
        method: 'kasbon',
        customerName: selectedCustomerSummary.customer.nickname,
        itemCount: cartItemCount,
      });
    }

    setCart([]);
    setCashDigits('');
    setLimitWarningConfirmed(false);
    setMobilePane('catalog');
  }

  const canSubmit =
    cart.length > 0 &&
    (paymentMethod === 'qris' ||
      (paymentMethod === 'tunai' && cashReceivedNum >= cartTotal) ||
      (paymentMethod === 'kasbon' && selectedCustomerSummary !== null));

  return (
    <div className="space-y-4">
      {/* KONFIRMASI TRANSAKSI BARU TERSIMPAN */}
      {lastReceipt && (
        <div className="bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="w-6 h-6 text-emerald-700 dark:text-emerald-400 shrink-0 mt-0.5" />
            <div>
              <h2 className="text-base font-bold text-emerald-950 dark:text-emerald-100">
                {lastReceipt.method === 'kasbon'
                  ? `Kasbon atas nama ${lastReceipt.customerName} sudah dicatat!`
                  : lastReceipt.method === 'qris'
                    ? 'Pembayaran QRIS berhasil dicatat!'
                    : 'Pembayaran tunai berhasil dicatat!'}
              </h2>
              <p className="text-sm text-emerald-900 dark:text-emerald-200 mt-0.5 tabular-nums">
                {lastReceipt.itemCount} barang · Total {formatRupiah(lastReceipt.total)}
                {lastReceipt.method === 'tunai' &&
                  typeof lastReceipt.change === 'number' &&
                  ` · Kembalian: ${formatRupiah(lastReceipt.change)}`}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() =>
                onPrintReceipt({
                  kind: 'sale',
                  dateISO: lastReceipt.dateISO,
                  items: lastReceipt.items,
                  total: lastReceipt.total,
                  paymentMethod: lastReceipt.method,
                  cashReceived: lastReceipt.cashReceived,
                  change: lastReceipt.change,
                  customerName: lastReceipt.customerName,
                })
              }
              className="min-h-[44px] px-4 rounded-xl bg-white dark:bg-stone-900 border border-emerald-300 dark:border-emerald-700 text-emerald-900 dark:text-emerald-200 font-semibold text-sm hover:bg-emerald-100/50 dark:hover:bg-stone-800 inline-flex items-center gap-2"
            >
              <Printer className="w-4 h-4" />
              <span>Print Bukti</span>
            </button>
            {lastReceipt.method === 'kasbon' && (
              <button
                type="button"
                onClick={onGoToKasbon}
                className="min-h-[44px] px-4 rounded-xl bg-white dark:bg-stone-900 border border-emerald-300 dark:border-emerald-700 text-emerald-900 dark:text-emerald-200 font-semibold text-sm hover:bg-emerald-100/50 dark:hover:bg-stone-800"
              >
                Lihat Halaman Kasbon
              </button>
            )}
            <button
              type="button"
              onClick={() => setLastReceipt(null)}
              className="min-h-[44px] px-4 rounded-xl bg-emerald-700 text-white font-semibold text-sm hover:bg-emerald-800"
            >
              Oke, Lanjut
            </button>
          </div>
        </div>
      )}

      {/* NOTIFIKASI RINGAN */}
      {notice && (
        <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800 text-amber-950 dark:text-amber-100 text-sm font-semibold flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-amber-700 dark:text-amber-400 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {/* MOBILE PANE SWITCHER (Pilih Barang vs Keranjang & Bayar) */}
      <div className="lg:hidden grid grid-cols-2 gap-1.5 p-1 bg-stone-200/70 dark:bg-stone-800 rounded-xl">
        <button
          type="button"
          onClick={() => setMobilePane('catalog')}
          className={`min-h-[46px] px-3 rounded-lg text-sm font-bold transition-colors flex items-center justify-center gap-2 ${
            mobilePane === 'catalog'
              ? 'bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 shadow-xs'
              : 'text-stone-600 dark:text-stone-400'
          }`}
        >
          <ShoppingBag className="w-4 h-4" />
          <span>Pilih Barang</span>
        </button>
        <button
          type="button"
          onClick={() => setMobilePane('cart')}
          className={`min-h-[46px] px-3 rounded-lg text-sm font-bold transition-colors flex items-center justify-center gap-2 tabular-nums ${
            mobilePane === 'cart'
              ? 'bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 shadow-xs'
              : cartItemCount > 0
                ? 'bg-emerald-700 text-white'
                : 'text-stone-600 dark:text-stone-400'
          }`}
        >
          <ShoppingCart className="w-4 h-4" />
          <span>
            Keranjang ({cartItemCount})
            {cartTotal > 0 ? ` · ${formatRupiah(cartTotal)}` : ''}
          </span>
        </button>
      </div>

      {products.length === 0 ? (
        <div className="bg-white dark:bg-stone-900 rounded-2xl border border-stone-200 dark:border-stone-800 p-8 text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-300 flex items-center justify-center mx-auto">
            <ShoppingBag className="w-6 h-6" />
          </div>
          <div className="max-w-md mx-auto space-y-1.5">
            <h2 className="text-lg font-bold text-stone-900 dark:text-stone-100">
              Belum ada produk untuk dijual
            </h2>
            <p className="text-sm text-stone-600 dark:text-stone-400">
              Tambahkan barang dagangan dulu di menu Produk, atau isi contoh data untuk mencoba
              kasir.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row justify-center gap-2.5 pt-2">
            <button
              type="button"
              onClick={onGoToProducts}
              className="min-h-[48px] px-5 rounded-xl bg-emerald-700 text-white font-semibold text-sm hover:bg-emerald-800 inline-flex items-center justify-center gap-2"
            >
              <Plus className="w-4 h-4" />
              <span>Tambah Produk</span>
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
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* KOLOM KIRI: KATALOG BARANG */}
          <div
            className={`lg:col-span-7 space-y-3 ${
              mobilePane === 'catalog' ? 'block' : 'hidden lg:block'
            }`}
          >
            {/* Pencarian & Scan Barcode */}
            <div className="flex gap-2">
              <div className="flex-1 bg-white dark:bg-stone-900 rounded-2xl border border-stone-200/90 dark:border-stone-800 p-3 flex items-center gap-2.5">
                <Search className="w-5 h-5 text-stone-400 dark:text-stone-500 shrink-0 ml-1" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setUnknownBarcode(null);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && searchQuery.trim()) {
                      const exact = products.find(
                        (p) =>
                          p.barcode &&
                          p.barcode.trim().toLowerCase() === searchQuery.trim().toLowerCase()
                      );
                      if (exact) {
                        e.preventDefault();
                        addToCart(exact);
                        setSearchQuery('');
                        if (exact.stock > 0) {
                          showNotice(`Ditambahkan ke keranjang: ${exact.name}`);
                        }
                      }
                    }
                  }}
                  placeholder="Cari nama barang atau scan barcode..."
                  className="w-full min-h-[40px] bg-transparent text-base text-stone-900 dark:text-stone-100 placeholder:text-stone-400 dark:placeholder:text-stone-500 focus:outline-none"
                />
              </div>

              <button
                type="button"
                onClick={() => setScannerOpen(true)}
                className="min-h-[56px] px-4 rounded-2xl bg-white dark:bg-stone-900 border border-stone-200/90 dark:border-stone-800 text-stone-800 dark:text-stone-100 font-bold text-sm hover:bg-stone-50 dark:hover:bg-stone-800 active:scale-[0.98] transition-all inline-flex items-center gap-2 shrink-0"
                aria-label="Scan barcode barang"
              >
                <ScanBarcode className="w-5 h-5 text-emerald-700 dark:text-emerald-400" />
                <span className="hidden sm:inline">Scan</span>
              </button>
            </div>

            {/* TAB KATEGORI CEPAT */}
            {categoryTabs.length > 0 && (
              <div
                role="tablist"
                aria-label="Filter kategori barang"
                className="flex items-center gap-1.5 overflow-x-auto pb-1"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={selectedCategory === 'Semua'}
                  onClick={() => setSelectedCategory('Semua')}
                  className={`min-h-[40px] px-3.5 rounded-xl border text-xs sm:text-sm font-bold transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                    selectedCategory === 'Semua'
                      ? 'bg-emerald-700 text-white border-emerald-700 shadow-xs'
                      : 'bg-white dark:bg-stone-900 text-stone-700 dark:text-stone-300 border-stone-200 dark:border-stone-800 hover:bg-stone-50 dark:hover:bg-stone-800'
                  }`}
                >
                  Semua ({products.length})
                </button>
                {categoryTabs.map((tab) => {
                  const active = selectedCategory === tab.name;
                  return (
                    <button
                      key={tab.name}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setSelectedCategory(tab.name)}
                      className={`min-h-[40px] px-3.5 rounded-xl border text-xs sm:text-sm font-bold transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                        active
                          ? 'bg-emerald-700 text-white border-emerald-700 shadow-xs'
                          : 'bg-white dark:bg-stone-900 text-stone-700 dark:text-stone-300 border-stone-200 dark:border-stone-800 hover:bg-stone-50 dark:hover:bg-stone-800'
                      }`}
                    >
                      {tab.name} ({tab.count})
                    </button>
                  );
                })}
              </div>
            )}

            {unknownBarcode && (
              <div className="p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <p className="text-sm text-amber-950 dark:text-amber-200">
                  Barcode <strong className="tabular-nums">{unknownBarcode}</strong> belum ada di
                  daftar produk.
                </p>
                <button
                  type="button"
                  onClick={() => setProductModalOpen(true)}
                  className="min-h-[42px] px-4 rounded-xl bg-emerald-700 text-white text-sm font-semibold hover:bg-emerald-800 inline-flex items-center justify-center gap-1.5 shrink-0"
                >
                  <Plus className="w-4 h-4" />
                  <span>Tambah Produk Baru</span>
                </button>
              </div>
            )}

            {filteredProducts.length === 0 ? (
              <div className="bg-white dark:bg-stone-900 rounded-2xl border border-stone-200 dark:border-stone-800 p-8 text-center text-sm text-stone-500 dark:text-stone-400">
                {searchQuery
                  ? `Barang "${searchQuery}" tidak ketemu${selectedCategory !== 'Semua' ? ` di kategori ${selectedCategory}` : ''}.`
                  : `Belum ada barang di kategori ${selectedCategory}.`}
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {filteredProducts.map((product) => {
                  const inCart = cart.find((c) => c.productId === product.id);
                  const isOut = product.stock <= 0;
                  const isLow = product.stock > 0 && product.stock <= LOW_STOCK_THRESHOLD;
                  const category = resolveProductCategory(product);
                  const { Icon: CategoryIcon, boxClass } = getCategoryVisual(category);

                  return (
                    <button
                      key={product.id}
                      type="button"
                      onClick={() => addToCart(product)}
                      className={`relative p-3 rounded-2xl border text-left flex flex-col justify-between transition-all active:scale-[0.98] ${
                        isOut
                          ? 'bg-stone-100/80 dark:bg-stone-900/60 border-stone-200 dark:border-stone-800 opacity-75'
                          : inCart
                            ? 'bg-emerald-50/70 dark:bg-emerald-950/40 border-emerald-600 dark:border-emerald-500 ring-1 ring-emerald-600 dark:ring-emerald-500'
                            : 'bg-white dark:bg-stone-900 border-stone-200/90 dark:border-stone-800 hover:border-stone-300 dark:hover:border-stone-700 hover:bg-stone-50/40 dark:hover:bg-stone-800/50'
                      }`}
                    >
                      <div className="space-y-2.5 w-full">
                        {/* Area Foto / Ilustrasi Kategori yang lega */}
                        <div
                          className={`relative w-full h-28 sm:h-32 rounded-xl overflow-hidden border border-stone-200/70 dark:border-stone-700/70 flex items-center justify-center ${
                            product.imageDataUrl ? 'bg-stone-100 dark:bg-stone-800' : boxClass
                          }`}
                        >
                          {product.imageDataUrl ? (
                            <img
                              src={product.imageDataUrl}
                              alt={product.name}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <CategoryIcon className="w-9 h-9 opacity-85" strokeWidth={1.75} />
                          )}

                          {inCart && (
                            <span className="absolute top-2 right-2 min-w-[28px] h-6 px-1.5 rounded-lg bg-emerald-700 text-white text-xs font-extrabold flex items-center justify-center tabular-nums shadow-xs">
                              {inCart.qty}x
                            </span>
                          )}
                        </div>

                        <div>
                          <p className="text-[11px] font-medium text-stone-500 dark:text-stone-400 truncate">
                            {category}
                          </p>
                          <h3 className="text-sm sm:text-base font-bold text-stone-900 dark:text-stone-100 leading-snug line-clamp-2 mt-0.5">
                            {product.name}
                          </h3>
                        </div>
                      </div>

                      <div className="pt-2.5 space-y-0.5 w-full">
                        <p className="text-base sm:text-lg font-extrabold text-stone-900 dark:text-stone-100 tabular-nums">
                          {formatRupiah(product.price)}
                        </p>
                        <p
                          className={`text-xs font-semibold tabular-nums ${
                            isOut || isLow
                              ? 'text-red-700 dark:text-red-400'
                              : 'text-stone-500 dark:text-stone-400'
                          }`}
                        >
                          {isOut
                            ? 'Stok habis'
                            : isLow
                              ? `Stok tinggal ${product.stock}`
                              : `Stok: ${product.stock}`}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            {/* Tombol ringkas ke keranjang di bawah grid pada HP */}
            {cartItemCount > 0 && (
              <div className="lg:hidden pt-1">
                <button
                  type="button"
                  onClick={() => setMobilePane('cart')}
                  className="w-full min-h-[54px] px-5 rounded-2xl bg-emerald-700 text-white font-bold text-base flex items-center justify-between shadow-sm active:scale-[0.99] transition-transform"
                >
                  <span>Lanjut Bayar ({cartItemCount} barang)</span>
                  <span className="tabular-nums">{formatRupiah(cartTotal)}</span>
                </button>
              </div>
            )}
          </div>

          {/* KOLOM KANAN: KERANJANG & CARA BAYAR */}
          <div
            className={`lg:col-span-5 bg-white dark:bg-stone-900 rounded-2xl border border-stone-200/90 dark:border-stone-800 overflow-hidden lg:sticky lg:top-20 ${
              mobilePane === 'cart' ? 'block' : 'hidden lg:block'
            }`}
          >
            <div className="px-5 py-4 border-b border-stone-100 dark:border-stone-800 flex items-center justify-between">
              <h2 className="text-lg font-bold text-stone-900 dark:text-stone-100">
                Keranjang ({cartItemCount})
              </h2>
              {cart.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setCart([]);
                    setCashDigits('');
                    setLimitWarningConfirmed(false);
                  }}
                  className="text-xs font-semibold text-red-600 dark:text-red-400 hover:text-red-800 dark:hover:text-red-300 px-2 py-1"
                >
                  Kosongkan
                </button>
              )}
            </div>

            {cart.length === 0 ? (
              <div className="p-8 text-center space-y-2">
                <ShoppingCart className="w-8 h-8 text-stone-300 dark:text-stone-600 mx-auto" />
                <p className="text-sm font-semibold text-stone-700 dark:text-stone-300">
                  Keranjang masih kosong
                </p>
                <p className="text-xs text-stone-500 dark:text-stone-400">
                  Ketuk barang di sebelah kiri untuk memasukkannya ke keranjang.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-stone-100 dark:divide-stone-800">
                {/* DAFTAR ITEM KERANJANG */}
                <ul className="divide-y divide-stone-100 dark:divide-stone-800 max-h-[280px] overflow-y-auto px-5">
                  {cart.map((item) => (
                    <li key={item.productId} className="py-3.5 flex items-center justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-bold text-stone-900 dark:text-stone-100 truncate">
                          {item.name}
                        </p>
                        <p className="text-xs text-stone-500 dark:text-stone-400 tabular-nums">
                          {formatRupiah(item.price)} x {item.qty} ={' '}
                          <strong className="text-stone-800 dark:text-stone-200">
                            {formatRupiah(item.price * item.qty)}
                          </strong>
                        </p>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => updateCartQty(item.productId, -1)}
                          className="min-h-[44px] min-w-[44px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 text-stone-800 dark:text-stone-100 flex items-center justify-center hover:bg-stone-100 dark:hover:bg-stone-700"
                          aria-label={`Kurangi ${item.name}`}
                        >
                          <Minus className="w-4 h-4" />
                        </button>
                        <span className="w-8 text-center text-sm font-extrabold text-stone-900 dark:text-stone-100 tabular-nums">
                          {item.qty}
                        </span>
                        <button
                          type="button"
                          onClick={() => updateCartQty(item.productId, 1)}
                          className="min-h-[44px] min-w-[44px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 text-stone-800 dark:text-stone-100 flex items-center justify-center hover:bg-stone-100 dark:hover:bg-stone-700"
                          aria-label={`Tambah ${item.name}`}
                        >
                          <Plus className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => removeCartItem(item.productId)}
                          className="min-h-[44px] min-w-[40px] rounded-xl text-stone-400 dark:text-stone-500 hover:text-red-600 dark:hover:text-red-400 flex items-center justify-center"
                          aria-label={`Hapus ${item.name}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>

                {/* TOTAL & CARA BAYAR */}
                <div className="p-5 space-y-4">
                  <div className="flex items-baseline justify-between">
                    <span className="text-sm font-semibold text-stone-600 dark:text-stone-400">
                      Total Belanja
                    </span>
                    <span className="text-2xl sm:text-3xl font-extrabold text-stone-900 dark:text-stone-100 tabular-nums">
                      {formatRupiah(cartTotal)}
                    </span>
                  </div>

                  {/* Pilih cara bayar */}
                  <div>
                    <span className="block text-xs font-semibold text-stone-600 dark:text-stone-400 mb-2">
                      Pilih cara bayar
                    </span>
                    <div className="grid grid-cols-3 gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setPaymentMethod('tunai');
                          setLimitWarningConfirmed(false);
                        }}
                        className={`min-h-[52px] px-2 rounded-xl border font-bold text-sm flex flex-col items-center justify-center gap-1 transition-all ${
                          paymentMethod === 'tunai'
                            ? 'bg-emerald-700 text-white border-emerald-700'
                            : 'bg-white dark:bg-stone-800 text-stone-700 dark:text-stone-200 border-stone-300 dark:border-stone-700 hover:bg-stone-50 dark:hover:bg-stone-700'
                        }`}
                      >
                        <BanknoteIcon />
                        <span>Tunai</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setPaymentMethod('qris');
                          setLimitWarningConfirmed(false);
                        }}
                        className={`min-h-[52px] px-2 rounded-xl border font-bold text-sm flex flex-col items-center justify-center gap-1 transition-all ${
                          paymentMethod === 'qris'
                            ? 'bg-emerald-700 text-white border-emerald-700'
                            : 'bg-white dark:bg-stone-800 text-stone-700 dark:text-stone-200 border-stone-300 dark:border-stone-700 hover:bg-stone-50 dark:hover:bg-stone-700'
                        }`}
                      >
                        <QrCode className="w-4 h-4" />
                        <span>QRIS</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setPaymentMethod('kasbon');
                          setLimitWarningConfirmed(false);
                        }}
                        className={`min-h-[52px] px-2 rounded-xl border font-bold text-sm flex flex-col items-center justify-center gap-1 transition-all ${
                          paymentMethod === 'kasbon'
                            ? 'bg-amber-600 text-white border-amber-600'
                            : 'bg-white dark:bg-stone-800 text-stone-700 dark:text-stone-200 border-stone-300 dark:border-stone-700 hover:bg-stone-50 dark:hover:bg-stone-700'
                        }`}
                      >
                        <Wallet className="w-4 h-4" />
                        <span>Kasbon</span>
                      </button>
                    </div>
                  </div>

                  {/* DETAIL TUNAI */}
                  {paymentMethod === 'tunai' && (
                    <div className="space-y-3 pt-1">
                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={() => setCashDigits(String(cartTotal))}
                          className={`min-h-[40px] px-3 rounded-xl border text-xs font-bold transition-colors ${
                            cashReceivedNum === cartTotal
                              ? 'bg-emerald-700 text-white border-emerald-700'
                              : 'bg-stone-50 dark:bg-stone-800 text-stone-800 dark:text-stone-200 border-stone-200 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-700'
                          }`}
                        >
                          Uang Pas
                        </button>
                        {[10000, 20000, 50000, 100000].map((nominal) => (
                          <button
                            key={nominal}
                            type="button"
                            onClick={() => setCashDigits(String(nominal))}
                            className={`min-h-[40px] px-3 rounded-xl border text-xs font-bold tabular-nums transition-colors ${
                              cashReceivedNum === nominal
                                ? 'bg-emerald-700 text-white border-emerald-700'
                                : 'bg-stone-50 dark:bg-stone-800 text-stone-800 dark:text-stone-200 border-stone-200 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-700'
                            }`}
                          >
                            {formatRupiah(nominal)}
                          </button>
                        ))}
                      </div>

                      <div>
                        <label
                          htmlFor="cash-received"
                          className="block text-xs font-semibold text-stone-600 dark:text-stone-400 mb-1.5"
                        >
                          Uang diterima
                        </label>
                        <div className="relative">
                          <span className="absolute left-4 top-1/2 -translate-y-1/2 text-sm font-bold text-stone-500 dark:text-stone-400">
                            Rp
                          </span>
                          <input
                            id="cash-received"
                            type="text"
                            inputMode="numeric"
                            value={
                              cashDigits
                                ? new Intl.NumberFormat('id-ID').format(cashReceivedNum)
                                : ''
                            }
                            onChange={(e) => setCashDigits(e.target.value.replace(/\D/g, ''))}
                            placeholder="Isi jumlah uang..."
                            className="w-full min-h-[48px] pl-11 pr-4 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-lg font-extrabold text-stone-900 dark:text-stone-100 placeholder:text-stone-400 dark:placeholder:text-stone-500 tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-600"
                          />
                        </div>
                      </div>

                      {cashDigits !== '' && (
                        <div
                          className={`p-3 rounded-xl border flex items-center justify-between ${
                            cashChange >= 0
                              ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200'
                              : 'bg-red-50 dark:bg-red-950/50 border-red-200 dark:border-red-900 text-red-800 dark:text-red-300'
                          }`}
                        >
                          <span className="text-sm font-semibold">
                            {cashChange >= 0 ? 'Kembalian' : 'Uang kurang'}
                          </span>
                          <span className="text-lg font-extrabold tabular-nums">
                            {formatRupiah(Math.abs(cashChange))}
                          </span>
                        </div>
                      )}
                    </div>
                  )}

                  {/* DETAIL QRIS */}
                  {paymentMethod === 'qris' && (
                    <div className="p-3.5 rounded-2xl bg-stone-50 dark:bg-stone-800/70 border border-stone-200 dark:border-stone-700 space-y-3">
                      <input
                        ref={qrisFileInputRef}
                        type="file"
                        accept="image/*"
                        onChange={handleQrisPicked}
                        className="hidden"
                      />

                      {qrisImageDataUrl ? (
                        <>
                          <div className="flex items-center justify-between gap-2">
                            <div>
                              <p className="text-xs font-bold text-stone-900 dark:text-stone-100">
                                Tunjukkan ke pembeli untuk scan QRIS
                              </p>
                              <p className="text-[11px] text-stone-500 dark:text-stone-400 tabular-nums">
                                Nominal bayar:{' '}
                                <strong className="text-emerald-800 dark:text-emerald-400">
                                  {formatRupiah(cartTotal)}
                                </strong>
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => setQrisPreviewOpen(true)}
                              className="min-h-[38px] px-3 rounded-xl bg-white dark:bg-stone-900 border border-stone-300 dark:border-stone-700 text-stone-800 dark:text-stone-100 text-xs font-bold hover:bg-stone-100 dark:hover:bg-stone-800 inline-flex items-center gap-1.5 shrink-0"
                            >
                              <Maximize2 className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
                              <span>Perbesar</span>
                            </button>
                          </div>

                          <button
                            type="button"
                            onClick={() => setQrisPreviewOpen(true)}
                            className="w-full rounded-xl border border-stone-200 dark:border-stone-700 bg-white p-2 flex items-center justify-center hover:border-emerald-500 transition-colors"
                            aria-label="Perbesar gambar QRIS toko"
                          >
                            <img
                              src={qrisImageDataUrl}
                              alt={`QRIS ${storeName}`}
                              referrerPolicy="no-referrer"
                              className="max-h-52 w-auto mx-auto rounded-lg object-contain"
                            />
                          </button>

                          <div className="flex items-center justify-between gap-2 text-[11px] text-stone-500 dark:text-stone-400">
                            <span>Pastikan pembayaran berhasil sebelum simpan.</span>
                            <button
                              type="button"
                              disabled={uploadingQris}
                              onClick={() => qrisFileInputRef.current?.click()}
                              className="font-semibold text-emerald-700 dark:text-emerald-400 hover:text-emerald-800 dark:hover:text-emerald-300 shrink-0"
                            >
                              {uploadingQris ? 'Memproses...' : 'Ganti QRIS'}
                            </button>
                          </div>
                        </>
                      ) : (
                        <div className="space-y-2.5">
                          <p className="text-xs sm:text-sm text-stone-700 dark:text-stone-300">
                            Pembayaran <strong>QRIS</strong> dicatat ke rekap hari ini. Unggah foto
                            QRIS toko Anda sekali agar otomatis muncul di sini saat pembeli bayar.
                          </p>
                          <button
                            type="button"
                            disabled={uploadingQris}
                            onClick={() => qrisFileInputRef.current?.click()}
                            className="w-full min-h-[42px] px-3.5 rounded-xl border border-stone-300 dark:border-stone-600 bg-white dark:bg-stone-900 text-stone-800 dark:text-stone-100 text-xs font-bold hover:bg-stone-100 dark:hover:bg-stone-800 inline-flex items-center justify-center gap-2 disabled:opacity-60"
                          >
                            <ImagePlus className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
                            <span>
                              {uploadingQris ? 'Memproses...' : 'Unggah Foto QRIS Toko'}
                            </span>
                          </button>
                        </div>
                      )}
                    </div>
                  )}

                  {/* DETAIL KASBON */}
                  {paymentMethod === 'kasbon' && (
                    <div className="space-y-3 pt-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-stone-600 dark:text-stone-400">
                          Pilih pelanggan kasbon
                        </span>
                        <button
                          type="button"
                          onClick={() => setCustomerModalOpen(true)}
                          className="min-h-[38px] px-3 rounded-lg bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 dark:hover:bg-stone-700 text-stone-800 dark:text-stone-100 text-xs font-bold inline-flex items-center gap-1.5"
                        >
                          <UserPlus className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
                          <span>Pelanggan Baru</span>
                        </button>
                      </div>

                      {customers.length > 4 && (
                        <input
                          type="search"
                          value={customerSearch}
                          onChange={(e) => setCustomerSearch(e.target.value)}
                          placeholder="Cari nama pelanggan..."
                          className="w-full min-h-[42px] px-3.5 rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 text-sm text-stone-900 dark:text-stone-100 placeholder:text-stone-400 dark:placeholder:text-stone-500 focus:bg-white dark:focus:bg-stone-800 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                        />
                      )}

                      {filteredCustomers.length === 0 ? (
                        <div className="p-4 rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800/60 text-center space-y-2">
                          <p className="text-xs text-stone-600 dark:text-stone-400">
                            {customers.length === 0
                              ? 'Belum ada daftar pelanggan.'
                              : `Nama "${customerSearch}" belum ada.`}
                          </p>
                          <button
                            type="button"
                            onClick={() => setCustomerModalOpen(true)}
                            className="min-h-[42px] px-4 rounded-xl bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5"
                          >
                            <UserPlus className="w-4 h-4" />
                            <span>Tambah Pelanggan Baru</span>
                          </button>
                        </div>
                      ) : (
                        <div className="max-h-[180px] overflow-y-auto divide-y divide-stone-100 dark:divide-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl">
                          {filteredCustomers.map((s) => {
                            const active = selectedCustomerId === s.customer.id;
                            return (
                              <button
                                key={s.customer.id}
                                type="button"
                                onClick={() => {
                                  setSelectedCustomerId(s.customer.id);
                                  setLimitWarningConfirmed(false);
                                }}
                                className={`w-full min-h-[48px] px-3.5 py-2.5 flex items-center justify-between text-left transition-colors ${
                                  active
                                    ? 'bg-amber-50 dark:bg-amber-950/40'
                                    : 'hover:bg-stone-50 dark:hover:bg-stone-800/70'
                                }`}
                              >
                                <span
                                  className={`text-sm font-bold ${
                                    active
                                      ? 'text-amber-950 dark:text-amber-200'
                                      : 'text-stone-800 dark:text-stone-200'
                                  }`}
                                >
                                  {s.customer.nickname}
                                </span>
                                <span className="text-xs text-stone-500 dark:text-stone-400 tabular-nums">
                                  {s.unpaidTotal > 0
                                    ? `Kasbon: ${formatRupiah(s.unpaidTotal)}`
                                    : 'Belum ada kasbon'}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      )}

                      {selectedCustomerSummary && (
                        <div className="p-3 rounded-xl bg-stone-50 dark:bg-stone-800/70 border border-stone-200 dark:border-stone-700 text-xs text-stone-700 dark:text-stone-300 space-y-1">
                          <div className="flex justify-between">
                            <span>Kasbon {selectedCustomerSummary.customer.nickname} sekarang:</span>
                            <strong className="tabular-nums">
                              {formatRupiah(selectedCustomerSummary.unpaidTotal)}
                            </strong>
                          </div>
                          <div className="flex justify-between text-sm text-stone-900 dark:text-stone-100 font-bold">
                            <span>Total kasbon nanti:</span>
                            <span className="tabular-nums text-red-700 dark:text-red-400">
                              {formatRupiah(projectedKasbon)}
                            </span>
                          </div>
                        </div>
                      )}

                      {/* PERINGATAN BATAS KASBON */}
                      {willExceedLimit && selectedCustomerSummary?.customer.creditLimit && (
                        <div className="p-3.5 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 space-y-2">
                          <div className="flex items-start gap-2 text-red-900 dark:text-red-200 text-xs sm:text-sm">
                            <AlertTriangle className="w-5 h-5 text-red-700 dark:text-red-400 shrink-0 mt-0.5" />
                            <div>
                              <p className="font-bold">Peringatan: Melewati Batas Kasbon!</p>
                              <p className="mt-0.5">
                                Total kasbon{' '}
                                <strong>{selectedCustomerSummary.customer.nickname}</strong> akan
                                menjadi{' '}
                                <strong className="tabular-nums">
                                  {formatRupiah(projectedKasbon)}
                                </strong>{' '}
                                (batasnya{' '}
                                <strong className="tabular-nums">
                                  {formatRupiah(selectedCustomerSummary.customer.creditLimit)}
                                </strong>
                                ).
                              </p>
                            </div>
                          </div>
                          {limitWarningConfirmed && (
                            <p className="text-xs font-bold text-red-800 dark:text-red-300 pl-7">
                              Ketuk tombol di bawah sekali lagi kalau yakin tetap catat sebagai
                              kasbon.
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  {/* TOMBOL SIMPAN TRANSAKSI */}
                  <button
                    type="button"
                    disabled={!canSubmit}
                    onClick={handleCheckout}
                    className={`w-full min-h-[54px] px-5 rounded-xl font-bold text-base transition-all ${
                      !canSubmit
                        ? 'bg-stone-200 dark:bg-stone-800 text-stone-500 dark:text-stone-500 cursor-not-allowed'
                        : paymentMethod === 'kasbon'
                          ? willExceedLimit && limitWarningConfirmed
                            ? 'bg-red-700 text-white hover:bg-red-800 active:scale-[0.99]'
                            : 'bg-amber-600 text-white hover:bg-amber-700 active:scale-[0.99]'
                          : 'bg-emerald-700 text-white hover:bg-emerald-800 active:scale-[0.99]'
                    }`}
                  >
                    {paymentMethod === 'kasbon'
                      ? willExceedLimit
                        ? limitWarningConfirmed
                          ? 'Tetap Simpan Kasbon'
                          : 'Simpan Sebagai Kasbon (Cek Batas)'
                        : 'Catat Kasbon'
                      : paymentMethod === 'qris'
                        ? 'Catat Bayar QRIS'
                        : 'Simpan Pembayaran Tunai'}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      <CustomerFormModal
        isOpen={customerModalOpen}
        onClose={() => setCustomerModalOpen(false)}
        onSave={(data) => {
          const created = onAddCustomer(data);
          setSelectedCustomerId(created.id);
          setCustomerModalOpen(false);
          setLimitWarningConfirmed(false);
        }}
      />

      <BarcodeScannerModal
        isOpen={scannerOpen}
        title="Scan Barcode di Kasir"
        subtitle="Barang otomatis masuk ke keranjang belanja."
        onClose={() => setScannerOpen(false)}
        onDetected={handleBarcodeDetected}
      />

      <ProductFormModal
        isOpen={productModalOpen}
        initialBarcode={unknownBarcode ?? undefined}
        availableCategories={allCategories}
        onClose={() => {
          setProductModalOpen(false);
          setUnknownBarcode(null);
        }}
        onSave={(data) => {
          const created = onAddProduct(data);
          setProductModalOpen(false);
          setUnknownBarcode(null);
          if (created.stock > 0) {
            addToCart(created);
            showNotice(`Produk "${created.name}" disimpan & masuk keranjang!`);
          }
        }}
      />

      <QrisPreviewModal
        isOpen={qrisPreviewOpen}
        storeName={storeName}
        qrisImageDataUrl={qrisImageDataUrl}
        amount={cartTotal}
        onClose={() => setQrisPreviewOpen(false)}
      />
    </div>
  );
}

function BanknoteIcon() {
  return <CreditCard className="w-4 h-4" />;
}
