import React, { useMemo, useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  ChevronRight,
  CreditCard,
  FileDown,
  QrCode,
  ShoppingBag,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { KasbonPayment, Product, Transaction } from '../types';
import {
  formatDateHeading,
  formatDateShort,
  formatMonthHeading,
  formatRupiah,
  formatTimeShort,
  getLocalDateKey,
  getLocalMonthKey,
} from '../utils/format';
import {
  downloadMonthlyRekapPdf,
  downloadRekapPdf,
  MonthlyDailyBreakdownRow,
  RekapActivityRow,
  TopSellingProductRow,
} from '../utils/pdfRekap';

interface RekapViewProps {
  storeName: string;
  products: Product[];
  transactions: Transaction[];
  kasbonPayments: KasbonPayment[];
  onOpenDataModal: () => void;
}

type RekapMode = 'daily' | 'monthly';

export function RekapView({
  storeName,
  products,
  transactions,
  kasbonPayments,
  onOpenDataModal,
}: RekapViewProps) {
  const todayKey = getLocalDateKey(new Date());
  const currentMonthKey = getLocalMonthKey(new Date());

  const [rekapMode, setRekapMode] = useState<RekapMode>('daily');
  const [selectedDateKey, setSelectedDateKey] = useState(todayKey);
  const [selectedMonthKey, setSelectedMonthKey] = useState(currentMonthKey);
  const [showAllTopProducts, setShowAllTopProducts] = useState(false);

  const productCostMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const p of products) {
      if (typeof p.costPrice === 'number') {
        map.set(p.id, p.costPrice);
      }
    }
    return map;
  }, [products]);

  const dayStats = useMemo(() => {
    const dayTx = transactions.filter(
      (tx) => getLocalDateKey(tx.dateISO) === selectedDateKey
    );
    const dayPayments = kasbonPayments.filter(
      (p) => getLocalDateKey(p.dateISO) === selectedDateKey
    );

    const tunaiTotal = dayTx
      .filter((t) => t.paymentMethod === 'tunai')
      .reduce((s, t) => s + t.total, 0);
    const qrisTotal = dayTx
      .filter((t) => t.paymentMethod === 'qris')
      .reduce((s, t) => s + t.total, 0);
    const kasbonBaruTotal = dayTx
      .filter((t) => t.paymentMethod === 'kasbon')
      .reduce((s, t) => s + t.total, 0);

    const kasbonDibayarTotal = dayPayments.reduce((s, p) => s + p.amount, 0);
    const kasbonDibayarTunai = dayPayments
      .filter((p) => p.method === 'tunai')
      .reduce((s, p) => s + p.amount, 0);
    const kasbonDibayarQris = dayPayments
      .filter((p) => p.method === 'qris')
      .reduce((s, p) => s + p.amount, 0);

    const totalUangMasuk = tunaiTotal + qrisTotal + kasbonDibayarTotal;

    let totalModal = 0;
    let totalKeuntungan = 0;
    let hasMissingCost = false;

    const txRows: RekapActivityRow[] = dayTx.map((tx) => {
      let modalTotal = 0;
      let txMissingCost = false;

      for (const item of tx.items) {
        const resolvedCost =
          typeof item.costPrice === 'number'
            ? item.costPrice
            : productCostMap.get(item.productId);
        if (typeof resolvedCost === 'number') {
          modalTotal += resolvedCost * item.qty;
        } else {
          txMissingCost = true;
        }
      }

      if (txMissingCost) hasMissingCost = true;
      const profitTotal = tx.total - modalTotal;
      totalModal += modalTotal;
      totalKeuntungan += profitTotal;

      return {
        kind: 'tx' as const,
        dateISO: tx.dateISO,
        tx,
        modalTotal,
        profitTotal,
        hasMissingCost: txMissingCost,
      };
    });

    const activities: RekapActivityRow[] = [
      ...txRows,
      ...dayPayments.map((payment) => ({
        kind: 'pay' as const,
        dateISO: payment.dateISO,
        payment,
      })),
    ].sort((a, b) => new Date(b.dateISO).getTime() - new Date(a.dateISO).getTime());

    return {
      txCount: dayTx.length,
      tunaiTotal,
      qrisTotal,
      kasbonBaruTotal,
      kasbonDibayarTotal,
      kasbonDibayarTunai,
      kasbonDibayarQris,
      totalUangMasuk,
      totalModal,
      totalKeuntungan,
      hasMissingCost,
      activities,
    };
  }, [productCostMap, transactions, kasbonPayments, selectedDateKey]);

  const monthStats = useMemo(() => {
    const monthTx = transactions.filter(
      (tx) => getLocalMonthKey(tx.dateISO) === selectedMonthKey
    );
    const monthPayments = kasbonPayments.filter(
      (p) => getLocalMonthKey(p.dateISO) === selectedMonthKey
    );

    const tunaiTotal = monthTx
      .filter((t) => t.paymentMethod === 'tunai')
      .reduce((s, t) => s + t.total, 0);
    const qrisTotal = monthTx
      .filter((t) => t.paymentMethod === 'qris')
      .reduce((s, t) => s + t.total, 0);
    const kasbonBaruTotal = monthTx
      .filter((t) => t.paymentMethod === 'kasbon')
      .reduce((s, t) => s + t.total, 0);

    const totalOmzet = tunaiTotal + qrisTotal + kasbonBaruTotal;

    const kasbonDibayarTotal = monthPayments.reduce((s, p) => s + p.amount, 0);
    const kasbonDibayarTunai = monthPayments
      .filter((p) => p.method === 'tunai')
      .reduce((s, p) => s + p.amount, 0);
    const kasbonDibayarQris = monthPayments
      .filter((p) => p.method === 'qris')
      .reduce((s, p) => s + p.amount, 0);

    const totalUangMasuk = tunaiTotal + qrisTotal + kasbonDibayarTotal;

    let totalModal = 0;
    let totalKeuntungan = 0;
    let hasMissingCost = false;

    const productAgg = new Map<string, TopSellingProductRow>();
    const dayAgg = new Map<string, MonthlyDailyBreakdownRow>();

    const getOrInitDay = (dateKey: string): MonthlyDailyBreakdownRow => {
      const existing = dayAgg.get(dateKey);
      if (existing) return existing;
      const created: MonthlyDailyBreakdownRow = {
        dateKey,
        txCount: 0,
        paymentCount: 0,
        omzetTotal: 0,
        modalTotal: 0,
        profitTotal: 0,
        uangMasukTotal: 0,
      };
      dayAgg.set(dateKey, created);
      return created;
    };

    for (const tx of monthTx) {
      let txModal = 0;
      let txMissingCost = false;

      for (const item of tx.items) {
        const resolvedCost =
          typeof item.costPrice === 'number'
            ? item.costPrice
            : productCostMap.get(item.productId);
        const itemRevenue = item.price * item.qty;
        const itemModal = typeof resolvedCost === 'number' ? resolvedCost * item.qty : 0;
        const itemMissing = typeof resolvedCost !== 'number';

        if (itemMissing) {
          txMissingCost = true;
        }
        txModal += itemModal;

        const key = item.productId || item.name.trim().toLowerCase();
        const existingProd = productAgg.get(key);
        if (existingProd) {
          existingProd.totalQty += item.qty;
          existingProd.totalRevenue += itemRevenue;
          existingProd.totalModal += itemModal;
          existingProd.totalProfit += itemRevenue - itemModal;
          if (itemMissing) existingProd.hasMissingCost = true;
        } else {
          productAgg.set(key, {
            key,
            name: item.name,
            totalQty: item.qty,
            totalRevenue: itemRevenue,
            totalModal: itemModal,
            totalProfit: itemRevenue - itemModal,
            hasMissingCost: itemMissing,
          });
        }
      }

      if (txMissingCost) hasMissingCost = true;
      const txProfit = tx.total - txModal;
      totalModal += txModal;
      totalKeuntungan += txProfit;

      const dKey = getLocalDateKey(tx.dateISO);
      const dayRow = getOrInitDay(dKey);
      dayRow.txCount += 1;
      dayRow.omzetTotal += tx.total;
      dayRow.modalTotal += txModal;
      dayRow.profitTotal += txProfit;
      if (tx.paymentMethod === 'tunai' || tx.paymentMethod === 'qris') {
        dayRow.uangMasukTotal += tx.total;
      }
    }

    for (const p of monthPayments) {
      const dKey = getLocalDateKey(p.dateISO);
      const dayRow = getOrInitDay(dKey);
      dayRow.paymentCount += 1;
      dayRow.uangMasukTotal += p.amount;
    }

    const topProducts = Array.from(productAgg.values()).sort((a, b) => {
      if (b.totalQty !== a.totalQty) return b.totalQty - a.totalQty;
      return b.totalRevenue - a.totalRevenue;
    });

    const dailyBreakdown = Array.from(dayAgg.values()).sort((a, b) =>
      b.dateKey.localeCompare(a.dateKey)
    );

    return {
      txCount: monthTx.length,
      activeDaysCount: dailyBreakdown.length,
      totalOmzet,
      tunaiTotal,
      qrisTotal,
      kasbonBaruTotal,
      kasbonDibayarTotal,
      kasbonDibayarTunai,
      kasbonDibayarQris,
      totalUangMasuk,
      totalModal,
      totalKeuntungan,
      hasMissingCost,
      topProducts,
      dailyBreakdown,
    };
  }, [productCostMap, transactions, kasbonPayments, selectedMonthKey]);

  const visibleTopProducts = showAllTopProducts
    ? monthStats.topProducts
    : monthStats.topProducts.slice(0, 10);

  return (
    <div className="space-y-5">
      {/* HEADER REKAP + PILIHAN HARIAN / BULANAN */}
      <section className="bg-white dark:bg-stone-900 rounded-2xl border border-stone-200/90 dark:border-stone-800 p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="text-sm font-medium text-stone-500 dark:text-stone-400">
              {rekapMode === 'daily' ? 'Rekap Harian Toko' : 'Rekap Bulanan Toko'}
            </p>
            <h1 className="text-2xl font-extrabold text-stone-900 dark:text-stone-100 mt-0.5 capitalize">
              {rekapMode === 'daily'
                ? formatDateHeading(selectedDateKey)
                : formatMonthHeading(selectedMonthKey)}
            </h1>
          </div>

          {/* Segmented Tab Harian / Bulanan */}
          <div className="grid grid-cols-2 gap-1 p-1 bg-stone-100 dark:bg-stone-800 rounded-xl w-full sm:w-auto sm:min-w-[230px]">
            <button
              type="button"
              onClick={() => setRekapMode('daily')}
              className={`min-h-[42px] px-4 rounded-lg text-sm font-semibold transition-colors whitespace-nowrap ${
                rekapMode === 'daily'
                  ? 'bg-white dark:bg-stone-700 text-stone-900 dark:text-stone-100 shadow-xs'
                  : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-200'
              }`}
            >
              Harian
            </button>
            <button
              type="button"
              onClick={() => setRekapMode('monthly')}
              className={`min-h-[42px] px-4 rounded-lg text-sm font-semibold transition-colors whitespace-nowrap ${
                rekapMode === 'monthly'
                  ? 'bg-white dark:bg-stone-700 text-stone-900 dark:text-stone-100 shadow-xs'
                  : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-200'
              }`}
            >
              Bulanan
            </button>
          </div>
        </div>

        {/* Filter Tanggal / Bulan & Tombol Unduh PDF */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-stone-100 dark:border-stone-800">
          {rekapMode === 'daily' ? (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <label className="min-h-[44px] px-3.5 rounded-xl border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 flex items-center gap-2 text-sm font-semibold text-stone-700 dark:text-stone-200 cursor-pointer">
                  <Calendar className="w-4 h-4 text-stone-500 dark:text-stone-400 shrink-0" />
                  <input
                    type="date"
                    value={selectedDateKey}
                    onChange={(e) => {
                      if (e.target.value) setSelectedDateKey(e.target.value);
                    }}
                    className="bg-transparent text-sm font-semibold text-stone-800 dark:text-stone-100 focus:outline-none tabular-nums dark:[color-scheme:dark]"
                    aria-label="Pilih tanggal rekap"
                  />
                </label>
                {selectedDateKey !== todayKey && (
                  <button
                    type="button"
                    onClick={() => setSelectedDateKey(todayKey)}
                    className="min-h-[44px] px-4 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-800 dark:text-stone-100 text-sm font-semibold hover:bg-stone-50 dark:hover:bg-stone-700"
                  >
                    Kembali ke Hari Ini
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={() =>
                  downloadRekapPdf({
                    storeName,
                    dateKey: selectedDateKey,
                    ...dayStats,
                  })
                }
                className="min-h-[44px] px-4 rounded-xl bg-emerald-700 text-white text-sm font-semibold hover:bg-emerald-800 active:scale-[0.99] transition-all inline-flex items-center gap-2 whitespace-nowrap"
              >
                <FileDown className="w-4 h-4 shrink-0" />
                <span>Unduh PDF Harian</span>
              </button>
            </>
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <label className="min-h-[44px] px-3.5 rounded-xl border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 flex items-center gap-2 text-sm font-semibold text-stone-700 dark:text-stone-200 cursor-pointer">
                  <Calendar className="w-4 h-4 text-stone-500 dark:text-stone-400 shrink-0" />
                  <input
                    type="month"
                    value={selectedMonthKey}
                    onChange={(e) => {
                      if (e.target.value) {
                        setSelectedMonthKey(e.target.value);
                        setShowAllTopProducts(false);
                      }
                    }}
                    className="bg-transparent text-sm font-semibold text-stone-800 dark:text-stone-100 focus:outline-none tabular-nums dark:[color-scheme:dark]"
                    aria-label="Pilih bulan rekap"
                  />
                </label>
                {selectedMonthKey !== currentMonthKey && (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedMonthKey(currentMonthKey);
                      setShowAllTopProducts(false);
                    }}
                    className="min-h-[44px] px-4 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-800 dark:text-stone-100 text-sm font-semibold hover:bg-stone-50 dark:hover:bg-stone-700"
                  >
                    Kembali ke Bulan Ini
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={() =>
                  downloadMonthlyRekapPdf({
                    storeName,
                    monthKey: selectedMonthKey,
                    ...monthStats,
                  })
                }
                className="min-h-[44px] px-4 rounded-xl bg-emerald-700 text-white text-sm font-semibold hover:bg-emerald-800 active:scale-[0.99] transition-all inline-flex items-center gap-2 whitespace-nowrap"
              >
                <FileDown className="w-4 h-4 shrink-0" />
                <span>Unduh PDF Bulanan</span>
              </button>
            </>
          )}
        </div>
      </section>

      {rekapMode === 'daily' ? (
        <>
          {/* RINGKASAN ANGKA HARI INI */}
          <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            <div className="bg-white dark:bg-stone-900 rounded-2xl border border-stone-200/90 dark:border-stone-800 p-4 sm:p-5">
              <p className="text-xs sm:text-sm font-medium text-stone-500 dark:text-stone-400">
                Jumlah Transaksi
              </p>
              <p className="text-2xl sm:text-3xl font-extrabold text-stone-900 dark:text-stone-100 tabular-nums mt-1">
                {dayStats.txCount} transaksi
              </p>
              <p className="text-xs text-stone-500 dark:text-stone-400 mt-1">
                Total catatan belanja
              </p>
            </div>

            <div className="bg-white dark:bg-stone-900 rounded-2xl border border-stone-200/90 dark:border-stone-800 p-4 sm:p-5">
              <p className="text-xs sm:text-sm font-medium text-stone-500 dark:text-stone-400">
                Penjualan Tunai
              </p>
              <p className="text-2xl sm:text-3xl font-extrabold text-emerald-800 dark:text-emerald-400 tabular-nums mt-1">
                {formatRupiah(dayStats.tunaiTotal)}
              </p>
              <p className="text-xs text-stone-500 dark:text-stone-400 mt-1">
                Uang cash dari belanja
              </p>
            </div>

            <div className="bg-white dark:bg-stone-900 rounded-2xl border border-stone-200/90 dark:border-stone-800 p-4 sm:p-5">
              <p className="text-xs sm:text-sm font-medium text-stone-500 dark:text-stone-400">
                Penjualan QRIS
              </p>
              <p className="text-2xl sm:text-3xl font-extrabold text-stone-900 dark:text-stone-100 tabular-nums mt-1">
                {formatRupiah(dayStats.qrisTotal)}
              </p>
              <p className="text-xs text-stone-500 dark:text-stone-400 mt-1">
                Belanja lewat QRIS
              </p>
            </div>

            <div className="bg-white dark:bg-stone-900 rounded-2xl border border-stone-200/90 dark:border-stone-800 p-4 sm:p-5">
              <p className="text-xs sm:text-sm font-medium text-stone-500 dark:text-stone-400">
                Kasbon Baru
              </p>
              <p className="text-2xl sm:text-3xl font-extrabold text-red-700 dark:text-red-400 tabular-nums mt-1">
                {formatRupiah(dayStats.kasbonBaruTotal)}
              </p>
              <p className="text-xs text-stone-500 dark:text-stone-400 mt-1">
                Belanja yang dicatat kasbon
              </p>
            </div>

            <div className="bg-white dark:bg-stone-900 rounded-2xl border border-stone-200/90 dark:border-stone-800 p-4 sm:p-5">
              <p className="text-xs sm:text-sm font-medium text-stone-500 dark:text-stone-400">
                Kasbon Dibayar
              </p>
              <p className="text-2xl sm:text-3xl font-extrabold text-emerald-700 dark:text-emerald-400 tabular-nums mt-1">
                {formatRupiah(dayStats.kasbonDibayarTotal)}
              </p>
              <p className="text-xs text-stone-500 dark:text-stone-400 mt-1 tabular-nums">
                {dayStats.kasbonDibayarTotal > 0
                  ? `Tunai ${formatRupiah(dayStats.kasbonDibayarTunai)} · QRIS ${formatRupiah(
                      dayStats.kasbonDibayarQris
                    )}`
                  : 'Cicilan / pelunasan hari ini'}
              </p>
            </div>

            <div className="bg-white dark:bg-stone-900 rounded-2xl border border-stone-200/90 dark:border-stone-800 p-4 sm:p-5">
              <p className="text-xs sm:text-sm font-medium text-stone-500 dark:text-stone-400">
                Total Harga Modal
              </p>
              <p className="text-2xl sm:text-3xl font-extrabold text-stone-900 dark:text-stone-100 tabular-nums mt-1">
                {formatRupiah(dayStats.totalModal)}
              </p>
              <p className="text-xs text-stone-500 dark:text-stone-400 mt-1">
                Modal barang yang terjual
              </p>
            </div>

            <div className="bg-emerald-50/70 dark:bg-emerald-950/40 rounded-2xl border border-emerald-200 dark:border-emerald-800 p-4 sm:p-5">
              <p className="text-xs sm:text-sm font-medium text-emerald-900 dark:text-emerald-300">
                Keuntungan Transaksi
              </p>
              <p
                className={`text-2xl sm:text-3xl font-extrabold tabular-nums mt-1 ${
                  dayStats.totalKeuntungan >= 0
                    ? 'text-emerald-800 dark:text-emerald-300'
                    : 'text-red-700 dark:text-red-400'
                }`}
              >
                {formatRupiah(dayStats.totalKeuntungan)}
              </p>
              <p className="text-xs text-emerald-800/80 dark:text-emerald-400/80 mt-1">
                {dayStats.hasMissingCost
                  ? 'Total jual - modal (ada barang tanpa modal)'
                  : 'Total jual - harga modal'}
              </p>
            </div>

            <div className="bg-emerald-700 text-white rounded-2xl p-4 sm:p-5">
              <p className="text-xs sm:text-sm font-medium text-emerald-100">Uang Masuk Hari Ini</p>
              <p className="text-2xl sm:text-3xl font-extrabold tabular-nums mt-1">
                {formatRupiah(dayStats.totalUangMasuk)}
              </p>
              <p className="text-xs text-emerald-100/90 mt-1">
                Tunai + QRIS + bayar kasbon
              </p>
            </div>
          </section>

          {/* RINCIAN CATATAN HARI INI */}
          <section className="bg-white dark:bg-stone-900 rounded-2xl border border-stone-200/90 dark:border-stone-800 overflow-hidden">
            <div className="px-5 py-4 border-b border-stone-100 dark:border-stone-800 flex items-center justify-between gap-2">
              <h2 className="text-base font-bold text-stone-900 dark:text-stone-100">
                Catatan Hari Ini ({dayStats.activities.length})
              </h2>
              <button
                type="button"
                onClick={onOpenDataModal}
                className="text-sm font-semibold text-emerald-700 dark:text-emerald-400 hover:text-emerald-800 dark:hover:text-emerald-300 px-2 py-1"
              >
                Backup / Pulihkan Data
              </button>
            </div>

            {dayStats.activities.length === 0 ? (
              <div className="p-8 text-center text-sm text-stone-500 dark:text-stone-400">
                Belum ada transaksi atau pembayaran kasbon pada tanggal ini.
              </div>
            ) : (
              <ul className="divide-y divide-stone-100 dark:divide-stone-800">
                {dayStats.activities.map((row) => {
                  if (row.kind === 'pay') {
                    return (
                      <li
                        key={row.payment.id}
                        className="px-5 py-4 flex items-center justify-between gap-3"
                      >
                        <div className="flex items-start gap-3">
                          <div className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0 mt-0.5">
                            <CheckCircle2 className="w-4 h-4" />
                          </div>
                          <div>
                            <p className="text-sm font-bold text-stone-900 dark:text-stone-100">
                              {row.payment.customerName} bayar kasbon
                            </p>
                            <p className="text-xs text-stone-500 dark:text-stone-400">
                              Jam {formatTimeShort(row.payment.dateISO)} ·{' '}
                              {row.payment.method === 'qris' ? 'QRIS' : 'Tunai'}
                              {row.payment.note ? ` · ${row.payment.note}` : ''}
                            </p>
                          </div>
                        </div>
                        <span className="text-base font-extrabold text-emerald-700 dark:text-emerald-400 tabular-nums shrink-0">
                          + {formatRupiah(row.payment.amount)}
                        </span>
                      </li>
                    );
                  }

                  const tx = row.tx;
                  return (
                    <li key={tx.id} className="px-5 py-4 space-y-2">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-3">
                          <div
                            className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${
                              tx.paymentMethod === 'kasbon'
                                ? 'bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300'
                                : 'bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300'
                            }`}
                          >
                            {tx.paymentMethod === 'kasbon' ? (
                              <Wallet className="w-4 h-4" />
                            ) : tx.paymentMethod === 'qris' ? (
                              <QrCode className="w-4 h-4" />
                            ) : (
                              <CreditCard className="w-4 h-4" />
                            )}
                          </div>
                          <div>
                            <p className="text-sm font-bold text-stone-900 dark:text-stone-100">
                              {tx.paymentMethod === 'kasbon'
                                ? `Kasbon · ${tx.customerName || 'Pelanggan'}`
                                : tx.paymentMethod === 'qris'
                                  ? 'Belanja QRIS'
                                  : 'Belanja Tunai'}
                            </p>
                            <p className="text-xs text-stone-500 dark:text-stone-400">
                              Jam {formatTimeShort(tx.dateISO)} · {tx.items.length} jenis barang
                            </p>
                          </div>
                        </div>

                        <span
                          className={`text-base font-extrabold tabular-nums shrink-0 ${
                            tx.paymentMethod === 'kasbon'
                              ? 'text-red-700 dark:text-red-400'
                              : 'text-stone-900 dark:text-stone-100'
                          }`}
                        >
                          {formatRupiah(tx.total)}
                        </span>
                      </div>

                      <div className="pl-12 text-xs text-stone-600 dark:text-stone-400 flex flex-wrap gap-x-2 gap-y-1">
                        {tx.items.map((item, idx) => (
                          <span key={`${tx.id}_${idx}`} className="inline-flex items-center gap-1">
                            <ShoppingBag className="w-3 h-3 text-stone-400 dark:text-stone-500" />
                            <span>
                              {item.qty}x {item.name}
                            </span>
                          </span>
                        ))}
                      </div>

                      <div className="pl-12 pt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs tabular-nums">
                        <span className="text-stone-600 dark:text-stone-400">
                          Harga Modal:{' '}
                          <strong className="text-stone-800 dark:text-stone-200">
                            {formatRupiah(row.modalTotal)}
                          </strong>
                        </span>
                        <span aria-hidden="true" className="text-stone-300 dark:text-stone-700">
                          ·
                        </span>
                        <span
                          className={`font-bold ${
                            row.profitTotal >= 0
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-red-700 dark:text-red-400'
                          }`}
                        >
                          Keuntungan: {formatRupiah(row.profitTotal)}
                        </span>
                        {row.hasMissingCost && (
                          <span className="text-[11px] text-amber-700 dark:text-amber-400">
                            (sebagian produk belum diisi modal)
                          </span>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </>
      ) : (
        <>
          {/* RINGKASAN 1 BULAN PENUH */}
          <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            <div className="bg-white dark:bg-stone-900 rounded-2xl border border-stone-200/90 dark:border-stone-800 p-4 sm:p-5">
              <p className="text-xs sm:text-sm font-medium text-stone-500 dark:text-stone-400">
                Total Omzet Penjualan
              </p>
              <p className="text-2xl sm:text-3xl font-extrabold text-stone-900 dark:text-stone-100 tabular-nums mt-1">
                {formatRupiah(monthStats.totalOmzet)}
              </p>
              <p className="text-xs text-stone-500 dark:text-stone-400 mt-1 tabular-nums">
                {monthStats.txCount} transaksi · {monthStats.activeDaysCount} hari aktif
              </p>
            </div>

            <div className="bg-white dark:bg-stone-900 rounded-2xl border border-stone-200/90 dark:border-stone-800 p-4 sm:p-5">
              <p className="text-xs sm:text-sm font-medium text-stone-500 dark:text-stone-400">
                Total Harga Modal
              </p>
              <p className="text-2xl sm:text-3xl font-extrabold text-stone-900 dark:text-stone-100 tabular-nums mt-1">
                {formatRupiah(monthStats.totalModal)}
              </p>
              <p className="text-xs text-stone-500 dark:text-stone-400 mt-1">
                Modal barang terjual bulan ini
              </p>
            </div>

            <div className="bg-emerald-50/70 dark:bg-emerald-950/40 rounded-2xl border border-emerald-200 dark:border-emerald-800 p-4 sm:p-5">
              <p className="text-xs sm:text-sm font-medium text-emerald-900 dark:text-emerald-300">
                Keuntungan Bulan Ini
              </p>
              <p
                className={`text-2xl sm:text-3xl font-extrabold tabular-nums mt-1 ${
                  monthStats.totalKeuntungan >= 0
                    ? 'text-emerald-800 dark:text-emerald-300'
                    : 'text-red-700 dark:text-red-400'
                }`}
              >
                {formatRupiah(monthStats.totalKeuntungan)}
              </p>
              <p className="text-xs text-emerald-800/80 dark:text-emerald-400/80 mt-1">
                {monthStats.hasMissingCost
                  ? 'Omzet - modal (ada barang tanpa modal)'
                  : 'Total omzet - harga modal'}
              </p>
            </div>

            <div className="bg-emerald-700 text-white rounded-2xl p-4 sm:p-5">
              <p className="text-xs sm:text-sm font-medium text-emerald-100">Uang Masuk Bulan Ini</p>
              <p className="text-2xl sm:text-3xl font-extrabold tabular-nums mt-1">
                {formatRupiah(monthStats.totalUangMasuk)}
              </p>
              <p className="text-xs text-emerald-100/90 mt-1">
                Tunai + QRIS + bayar kasbon
              </p>
            </div>

            <div className="bg-white dark:bg-stone-900 rounded-2xl border border-stone-200/90 dark:border-stone-800 p-4 sm:p-5">
              <p className="text-xs sm:text-sm font-medium text-stone-500 dark:text-stone-400">
                Penjualan Tunai
              </p>
              <p className="text-2xl sm:text-3xl font-extrabold text-emerald-800 dark:text-emerald-400 tabular-nums mt-1">
                {formatRupiah(monthStats.tunaiTotal)}
              </p>
              <p className="text-xs text-stone-500 dark:text-stone-400 mt-1">
                Uang cash dari belanja
              </p>
            </div>

            <div className="bg-white dark:bg-stone-900 rounded-2xl border border-stone-200/90 dark:border-stone-800 p-4 sm:p-5">
              <p className="text-xs sm:text-sm font-medium text-stone-500 dark:text-stone-400">
                Penjualan QRIS
              </p>
              <p className="text-2xl sm:text-3xl font-extrabold text-stone-900 dark:text-stone-100 tabular-nums mt-1">
                {formatRupiah(monthStats.qrisTotal)}
              </p>
              <p className="text-xs text-stone-500 dark:text-stone-400 mt-1">Belanja lewat QRIS</p>
            </div>

            <div className="bg-white dark:bg-stone-900 rounded-2xl border border-stone-200/90 dark:border-stone-800 p-4 sm:p-5">
              <p className="text-xs sm:text-sm font-medium text-stone-500 dark:text-stone-400">
                Kasbon Baru
              </p>
              <p className="text-2xl sm:text-3xl font-extrabold text-red-700 dark:text-red-400 tabular-nums mt-1">
                {formatRupiah(monthStats.kasbonBaruTotal)}
              </p>
              <p className="text-xs text-stone-500 dark:text-stone-400 mt-1">
                Belanja dicatat kasbon
              </p>
            </div>

            <div className="bg-white dark:bg-stone-900 rounded-2xl border border-stone-200/90 dark:border-stone-800 p-4 sm:p-5">
              <p className="text-xs sm:text-sm font-medium text-stone-500 dark:text-stone-400">
                Kasbon Dibayar
              </p>
              <p className="text-2xl sm:text-3xl font-extrabold text-emerald-700 dark:text-emerald-400 tabular-nums mt-1">
                {formatRupiah(monthStats.kasbonDibayarTotal)}
              </p>
              <p className="text-xs text-stone-500 dark:text-stone-400 mt-1 tabular-nums">
                {monthStats.kasbonDibayarTotal > 0
                  ? `Tunai ${formatRupiah(monthStats.kasbonDibayarTunai)} · QRIS ${formatRupiah(
                      monthStats.kasbonDibayarQris
                    )}`
                  : 'Cicilan / pelunasan bulan ini'}
              </p>
            </div>
          </section>

          {/* DAFTAR BARANG PALING LARIS */}
          <section className="bg-white dark:bg-stone-900 rounded-2xl border border-stone-200/90 dark:border-stone-800 overflow-hidden">
            <div className="px-5 py-4 border-b border-stone-100 dark:border-stone-800 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
                <h2 className="text-base font-bold text-stone-900 dark:text-stone-100">
                  Barang Paling Laris ({monthStats.topProducts.length} jenis)
                </h2>
              </div>
              <span className="text-xs text-stone-500 dark:text-stone-400">Urut jumlah terjual</span>
            </div>

            {monthStats.topProducts.length === 0 ? (
              <div className="p-8 text-center text-sm text-stone-500 dark:text-stone-400">
                Belum ada barang terjual pada bulan ini.
              </div>
            ) : (
              <>
                <ul className="divide-y divide-stone-100 dark:divide-stone-800">
                  {visibleTopProducts.map((item, idx) => (
                    <li
                      key={item.key}
                      className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className={`w-8 h-8 rounded-lg flex items-center justify-center text-xs font-extrabold tabular-nums shrink-0 ${
                            idx < 3
                              ? 'bg-emerald-700 text-white'
                              : 'bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300'
                          }`}
                        >
                          {idx + 1}
                        </span>
                        <div className="min-w-0">
                          <p className="text-sm sm:text-base font-bold text-stone-900 dark:text-stone-100 truncate">
                            {item.name}
                          </p>
                          <p className="text-xs text-stone-500 dark:text-stone-400 tabular-nums">
                            Omzet: {formatRupiah(item.totalRevenue)} · Modal:{' '}
                            {formatRupiah(item.totalModal)}
                            {item.hasMissingCost ? ' (belum ada modal)' : ''}
                          </p>
                        </div>
                      </div>

                      <div className="pl-11 sm:pl-0 flex sm:flex-col items-baseline sm:items-end justify-between gap-2 shrink-0 tabular-nums">
                        <span className="text-sm sm:text-base font-extrabold text-stone-900 dark:text-stone-100">
                          {item.totalQty} terjual
                        </span>
                        <span
                          className={`text-xs font-bold ${
                            item.totalProfit >= 0
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-red-700 dark:text-red-400'
                          }`}
                        >
                          Untung: {formatRupiah(item.totalProfit)}
                        </span>
                      </div>
                    </li>
                  ))}
                </ul>

                {monthStats.topProducts.length > 10 && (
                  <div className="px-5 py-3 border-t border-stone-100 dark:border-stone-800 text-center">
                    <button
                      type="button"
                      onClick={() => setShowAllTopProducts((v) => !v)}
                      className="min-h-[40px] px-4 rounded-xl text-sm font-semibold text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 transition-colors"
                    >
                      {showAllTopProducts
                        ? 'Tampilkan 10 teratas saja'
                        : `Lihat semua (${monthStats.topProducts.length} barang)`}
                    </button>
                  </div>
                )}
              </>
            )}
          </section>

          {/* RINGKASAN HARIAN DALAM BULAN INI */}
          <section className="bg-white dark:bg-stone-900 rounded-2xl border border-stone-200/90 dark:border-stone-800 overflow-hidden">
            <div className="px-5 py-4 border-b border-stone-100 dark:border-stone-800 flex items-center justify-between gap-2">
              <h2 className="text-base font-bold text-stone-900 dark:text-stone-100">
                Ringkasan Per Hari ({monthStats.dailyBreakdown.length} hari)
              </h2>
              <button
                type="button"
                onClick={onOpenDataModal}
                className="text-sm font-semibold text-emerald-700 dark:text-emerald-400 hover:text-emerald-800 dark:hover:text-emerald-300 px-2 py-1"
              >
                Backup / Pulihkan Data
              </button>
            </div>

            {monthStats.dailyBreakdown.length === 0 ? (
              <div className="p-8 text-center text-sm text-stone-500 dark:text-stone-400">
                Belum ada transaksi atau pembayaran kasbon pada bulan ini.
              </div>
            ) : (
              <ul className="divide-y divide-stone-100 dark:divide-stone-800">
                {monthStats.dailyBreakdown.map((day) => (
                  <li key={day.dateKey}>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedDateKey(day.dateKey);
                        setRekapMode('daily');
                      }}
                      className="w-full px-5 py-4 flex items-center justify-between gap-3 text-left hover:bg-stone-50 dark:hover:bg-stone-800/50 transition-colors"
                    >
                      <div className="min-w-0">
                        <p className="text-sm sm:text-base font-bold text-stone-900 dark:text-stone-100">
                          {formatDateShort(day.dateKey)}
                        </p>
                        <p className="text-xs text-stone-500 dark:text-stone-400 tabular-nums mt-0.5">
                          {day.txCount} transaksi
                          {day.paymentCount > 0 ? ` · ${day.paymentCount} bayar kasbon` : ''}
                          {' · '}Modal: {formatRupiah(day.modalTotal)}
                        </p>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <div className="text-right tabular-nums">
                          <p className="text-sm sm:text-base font-extrabold text-stone-900 dark:text-stone-100">
                            {formatRupiah(day.omzetTotal)}
                          </p>
                          <p
                            className={`text-xs font-bold ${
                              day.profitTotal >= 0
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : 'text-red-700 dark:text-red-400'
                            }`}
                          >
                            Untung: {formatRupiah(day.profitTotal)}
                          </p>
                        </div>
                        <ChevronRight className="w-4 h-4 text-stone-400 dark:text-stone-500" />
                      </div>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </div>
  );
}
