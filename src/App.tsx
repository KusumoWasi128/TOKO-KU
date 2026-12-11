import { useEffect, useState } from 'react';
import {
  BarChart3,
  Database,
  Home,
  Package,
  ShoppingCart,
  Wallet,
  WifiOff,
} from 'lucide-react';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { useTheme } from './hooks/useTheme';
import { DataModal } from './components/DataModal';
import { HomeView, LOGO_SRC } from './components/HomeView';
import { KasbonView } from './components/KasbonView';
import { KasirView } from './components/KasirView';
import { ProdukView } from './components/ProdukView';
import {
  PrintableReceipt,
  ReceiptContent,
  ReceiptPrintModal,
} from './components/ReceiptPrintModal';
import { RekapView } from './components/RekapView';
import { createSampleData } from './data/sampleData';
import {
  AppTab,
  CartItem,
  Customer,
  KasbonPayment,
  PaymentMethod,
  Product,
  StoreState,
  Transaction,
} from './types';
import {
  getAvailableCategories,
  isDefaultCategory,
  normalizeCategoryName,
  resolveCanonicalCategory,
  resolveProductCategory,
} from './utils/categories';
import { generateId } from './utils/format';
import {
  clearStoreStorage,
  loadInitialStore,
  saveStore,
} from './utils/storage';

const NAV_ITEMS: { id: AppTab; label: string; icon: typeof Wallet }[] = [
  { id: 'kasbon', label: 'Kasbon', icon: Wallet },
  { id: 'kasir', label: 'Kasir', icon: ShoppingCart },
  { id: 'home', label: 'Home', icon: Home },
  { id: 'produk', label: 'Produk', icon: Package },
  { id: 'rekap', label: 'Rekap', icon: BarChart3 },
];

export default function App() {
  const [store, setStore] = useState<StoreState>(() => loadInitialStore());
  const [activeTab, setActiveTab] = useState<AppTab>('home');
  const [dataModalOpen, setDataModalOpen] = useState(false);
  const [headerLogoError, setHeaderLogoError] = useState(false);
  const [printableReceipt, setPrintableReceipt] = useState<PrintableReceipt | null>(null);
  const isOnline = useOnlineStatus();
  const { preference: themePreference, setPreference: setThemePreference } = useTheme();

  useEffect(() => {
    saveStore(store);
  }, [store]);

  const displayStoreName = store.storeName?.trim() || 'Toko Ku';

  const isStoreEmpty =
    store.products.length === 0 &&
    store.customers.length === 0 &&
    store.transactions.length === 0 &&
    store.kasbonPayments.length === 0;

  function handleUpdateStoreName(name: string) {
    setStore((prev) => ({
      ...prev,
      storeName: name.trim() || 'Toko Ku',
    }));
  }

  function handleUpdateQrisImage(dataUrl?: string) {
    setStore((prev) => ({
      ...prev,
      qrisImageDataUrl: dataUrl,
    }));
  }

  function handleAddCustomer(data: {
    nickname: string;
    whatsapp?: string;
    creditLimit?: number;
  }): Customer {
    const newCustomer: Customer = {
      id: generateId('cust'),
      nickname: data.nickname,
      whatsapp: data.whatsapp,
      creditLimit: data.creditLimit,
      createdAt: new Date().toISOString(),
    };
    setStore((prev) => ({
      ...prev,
      customers: [...prev.customers, newCustomer],
    }));
    return newCustomer;
  }

  function handleUpdateCustomer(
    customerId: string,
    data: { nickname: string; whatsapp?: string; creditLimit?: number }
  ) {
    setStore((prev) => ({
      ...prev,
      customers: prev.customers.map((c) =>
        c.id === customerId
          ? {
              ...c,
              nickname: data.nickname,
              whatsapp: data.whatsapp,
              creditLimit: data.creditLimit,
            }
          : c
      ),
      transactions: prev.transactions.map((tx) =>
        tx.customerId === customerId ? { ...tx, customerName: data.nickname } : tx
      ),
      kasbonPayments: prev.kasbonPayments.map((p) =>
        p.customerId === customerId ? { ...p, customerName: data.nickname } : p
      ),
    }));
  }

  function handleRecordPayment(data: {
    customerId: string;
    amount: number;
    method: 'tunai' | 'qris';
    note?: string;
  }) {
    const customer = store.customers.find((c) => c.id === data.customerId);
    if (!customer) return;

    const payment: KasbonPayment = {
      id: generateId('pay'),
      customerId: customer.id,
      customerName: customer.nickname,
      amount: data.amount,
      method: data.method,
      note: data.note,
      dateISO: new Date().toISOString(),
    };

    setStore((prev) => ({
      ...prev,
      kasbonPayments: [payment, ...prev.kasbonPayments],
    }));
  }

  function registerCustomCategory(
    existingCustom: string[] = [],
    categoryName: string | undefined
  ): string[] {
    if (!categoryName) return existingCustom;
    const cleaned = normalizeCategoryName(categoryName);
    if (!cleaned || isDefaultCategory(cleaned)) return existingCustom;
    const exists = existingCustom.some(
      (c) => c.toLowerCase() === cleaned.toLowerCase()
    );
    return exists ? existingCustom : [...existingCustom, cleaned];
  }

  function handleAddProduct(data: {
    name: string;
    category?: string;
    price: number;
    costPrice?: number;
    stock: number;
    barcode?: string;
    imageDataUrl?: string;
  }): Product {
    const existingAll = getAvailableCategories(
      store.products,
      store.customCategories
    );
    const resolvedCategory = data.category
      ? resolveCanonicalCategory(data.category, existingAll)
      : resolveProductCategory({ name: data.name });

    const newProduct: Product = {
      id: generateId('prod'),
      name: data.name,
      category: resolvedCategory,
      price: data.price,
      costPrice: data.costPrice,
      stock: Math.max(0, data.stock),
      barcode: data.barcode,
      imageDataUrl: data.imageDataUrl,
    };
    setStore((prev) => ({
      ...prev,
      customCategories: registerCustomCategory(
        prev.customCategories,
        resolvedCategory
      ),
      products: [...prev.products, newProduct],
    }));
    return newProduct;
  }

  function handleUpdateProduct(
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
  ) {
    setStore((prev) => {
      const existingAll = getAvailableCategories(
        prev.products,
        prev.customCategories
      );
      const resolvedCategory = data.category
        ? resolveCanonicalCategory(data.category, existingAll)
        : resolveProductCategory({ name: data.name });

      return {
        ...prev,
        customCategories: registerCustomCategory(
          prev.customCategories,
          resolvedCategory
        ),
        products: prev.products.map((p) =>
          p.id === productId
            ? {
                ...p,
                name: data.name,
                category: resolvedCategory,
                price: data.price,
                costPrice: data.costPrice,
                stock: Math.max(0, data.stock),
                barcode: data.barcode,
                imageDataUrl: data.imageDataUrl,
              }
            : p
        ),
      };
    });
  }

  function handleQuickRestock(productId: string, delta: number) {
    setStore((prev) => ({
      ...prev,
      products: prev.products.map((p) =>
        p.id === productId ? { ...p, stock: Math.max(0, p.stock + delta) } : p
      ),
    }));
  }

  function handleDeleteProduct(productId: string) {
    setStore((prev) => ({
      ...prev,
      products: prev.products.filter((p) => p.id !== productId),
    }));
  }

  function handleCompleteSale(payload: {
    items: CartItem[];
    total: number;
    paymentMethod: PaymentMethod;
    cashReceived?: number;
    change?: number;
    customerId?: string;
    customerName?: string;
  }) {
    const newTransaction: Transaction = {
      id: generateId('tx'),
      dateISO: new Date().toISOString(),
      items: payload.items,
      total: payload.total,
      paymentMethod: payload.paymentMethod,
      cashReceived: payload.cashReceived,
      change: payload.change,
      customerId: payload.customerId,
      customerName: payload.customerName,
    };

    const qtyByProductId = new Map<string, number>();
    for (const item of payload.items) {
      qtyByProductId.set(
        item.productId,
        (qtyByProductId.get(item.productId) ?? 0) + item.qty
      );
    }

    setStore((prev) => ({
      ...prev,
      products: prev.products.map((p) => {
        const sold = qtyByProductId.get(p.id);
        if (!sold) return p;
        return { ...p, stock: Math.max(0, p.stock - sold) };
      }),
      transactions: [newTransaction, ...prev.transactions],
    }));
  }

  function handleLoadSample() {
    setStore(createSampleData());
  }

  function handleClearAll() {
    setStore(clearStoreStorage());
  }

  return (
    <>
      <div className="no-print min-h-screen bg-[#F6F7F6] dark:bg-stone-950 text-stone-900 dark:text-stone-100 pb-20 md:pb-10 transition-colors">
        {/* TOP BAR (Compact 48px on mobile, 3-zone contract on desktop) */}
      <header className="sticky top-0 z-30 h-12 md:h-16 bg-white/95 dark:bg-stone-900/95 backdrop-blur-md border-b border-stone-200/80 dark:border-stone-800">
        <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => setActiveTab('home')}
            className="shrink-0 rounded-xl overflow-hidden bg-[#48164B] flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
            aria-label="Toko Ku Home"
          >
            {!headerLogoError ? (
              <img
                src={LOGO_SRC}
                alt="Toko Ku"
                referrerPolicy="no-referrer"
                onError={() => setHeaderLogoError(true)}
                className="h-9 w-24 md:h-11 md:w-28 object-cover object-center"
              />
            ) : (
              <span className="px-3 py-1.5 text-base font-extrabold tracking-tight text-white whitespace-nowrap">
                Toko Ku
              </span>
            )}
          </button>

          <nav
            aria-label="Menu utama"
            className="hidden md:flex items-center gap-6 text-sm font-semibold text-stone-600 dark:text-stone-400"
          >
            {NAV_ITEMS.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`py-1.5 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                    isActive
                      ? 'border-emerald-700 dark:border-emerald-400 text-emerald-800 dark:text-emerald-300'
                      : 'border-transparent hover:text-stone-900 dark:hover:text-stone-100'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => setDataModalOpen(true)}
              className="min-h-[38px] md:min-h-[42px] px-3.5 md:px-4 rounded-xl bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900 text-xs sm:text-sm font-semibold hover:bg-stone-800 dark:hover:bg-stone-200 transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0"
            >
              <Database className="w-4 h-4 shrink-0" />
              <span>Backup &amp; Data</span>
            </button>
          </div>
        </div>
      </header>

      {/* MAIN CONTENT */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-4 sm:py-6">
        {!isOnline && (
          <div className="mb-4 px-4 py-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800 text-amber-950 dark:text-amber-100 text-xs sm:text-sm font-semibold flex items-center gap-2">
            <WifiOff className="w-4 h-4 text-amber-700 dark:text-amber-400 shrink-0" />
            <span>
              Mode Offline — Aplikasi &amp; catatan tetap berjalan normal di HP ini.
            </span>
          </div>
        )}
        {activeTab === 'home' && (
          <HomeView
            storeName={displayStoreName}
            customers={store.customers}
            transactions={store.transactions}
            kasbonPayments={store.kasbonPayments}
            isStoreEmpty={isStoreEmpty}
            themePreference={themePreference}
            onChangeTheme={setThemePreference}
            onUpdateStoreName={handleUpdateStoreName}
            onGoToKasir={() => setActiveTab('kasir')}
            onGoToKasbon={() => setActiveTab('kasbon')}
            onLoadSample={handleLoadSample}
          />
        )}

        {activeTab === 'kasbon' && (
          <KasbonView
            storeName={displayStoreName}
            qrisImageDataUrl={store.qrisImageDataUrl}
            customers={store.customers}
            transactions={store.transactions}
            kasbonPayments={store.kasbonPayments}
            isStoreEmpty={isStoreEmpty}
            onAddCustomer={handleAddCustomer}
            onUpdateCustomer={handleUpdateCustomer}
            onRecordPayment={handleRecordPayment}
            onPrintReceipt={setPrintableReceipt}
            onGoToKasir={() => setActiveTab('kasir')}
            onLoadSample={handleLoadSample}
          />
        )}

        {activeTab === 'kasir' && (
          <KasirView
            storeName={displayStoreName}
            qrisImageDataUrl={store.qrisImageDataUrl}
            products={store.products}
            customCategories={store.customCategories}
            customers={store.customers}
            transactions={store.transactions}
            kasbonPayments={store.kasbonPayments}
            onCompleteSale={handleCompleteSale}
            onAddCustomer={handleAddCustomer}
            onAddProduct={handleAddProduct}
            onUpdateQrisImage={handleUpdateQrisImage}
            onPrintReceipt={setPrintableReceipt}
            onGoToProducts={() => setActiveTab('produk')}
            onGoToKasbon={() => setActiveTab('kasbon')}
            onLoadSample={handleLoadSample}
          />
        )}

        {activeTab === 'produk' && (
          <ProdukView
            products={store.products}
            customCategories={store.customCategories}
            onAddProduct={handleAddProduct}
            onUpdateProduct={handleUpdateProduct}
            onQuickRestock={handleQuickRestock}
            onDeleteProduct={handleDeleteProduct}
            onLoadSample={handleLoadSample}
          />
        )}

        {activeTab === 'rekap' && (
          <RekapView
            storeName={displayStoreName}
            products={store.products}
            transactions={store.transactions}
            kasbonPayments={store.kasbonPayments}
            onOpenDataModal={() => setDataModalOpen(true)}
          />
        )}
      </main>

      {/* MOBILE BOTTOM TAB BAR (h-14 = 56px, compact thumb zone) */}
      <nav
        aria-label="Navigasi bawah"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-14 bg-white/95 dark:bg-stone-900/95 backdrop-blur-md border-t border-stone-200 dark:border-stone-800 grid grid-cols-5 items-center"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`h-full flex flex-col items-center justify-center gap-0.5 transition-colors ${
                isActive
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : 'text-stone-500 dark:text-stone-400 hover:text-stone-800 dark:hover:text-stone-200'
              }`}
            >
              <Icon className="w-5 h-5" strokeWidth={isActive ? 2.4 : 2} />
              <span className="text-[11px] font-bold tracking-tight whitespace-nowrap">
                {item.label}
              </span>
            </button>
          );
        })}
      </nav>

      {/* DATA & BACKUP MODAL */}
      <DataModal
        isOpen={dataModalOpen}
        storeName={displayStoreName}
        qrisImageDataUrl={store.qrisImageDataUrl}
        store={store}
        themePreference={themePreference}
        onChangeTheme={setThemePreference}
        onClose={() => setDataModalOpen(false)}
        onUpdateStoreName={handleUpdateStoreName}
        onUpdateQrisImage={handleUpdateQrisImage}
        onRestore={(restored) => setStore(restored)}
        onLoadSample={handleLoadSample}
        onClearAll={handleClearAll}
      />
      </div>

      {/* PRATINJAU & PRINT BUKTI PEMBAYARAN */}
      <ReceiptPrintModal
        receipt={printableReceipt}
        storeName={displayStoreName}
        onClose={() => setPrintableReceipt(null)}
      />

      {/* LEMBAR KHUSUS PRINT */}
      <div className="hidden print-only-sheet">
        {printableReceipt && (
          <ReceiptContent receipt={printableReceipt} storeName={displayStoreName} />
        )}
      </div>
    </>
  );
}
