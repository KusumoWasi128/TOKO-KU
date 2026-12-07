import React, { useMemo, useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  CreditCard,
  FileDown,
  QrCode,
  ShoppingBag,
  Wallet,
} from 'lucide-react';
import { KasbonPayment, Product, Transaction } from '../types';
import {
  formatDateHeading,
  formatRupiah,
  formatTimeShort,
  getLocalDateKey,
} from '../utils/format';
import { downloadRekapPdf, RekapActivityRow } from '../utils/pdfRekap';

interface RekapViewProps {
  storeName: string;
  products: Product[];
  transactions: Transaction[];
  kasbonPayments: KasbonPayment[];
  onOpenDataModal: () => void;
}

export function RekapView({
  storeName,
  products,
  transactions,
  kasbonPayments,
  onOpenDataModal,
}: RekapViewProps) {
  const todayKey = getLocalDateKey(new Date());
  const [selectedDateKey, setSelectedDateKey] = useState(todayKey);

  const dayStats = useMemo(() => {
    const productCostMap = new Map<string, number>();
    for (const p of products) {
      if (typeof p.costPrice === 'number') {
        productCostMap.set(p.id, p.costPrice);
      }
    }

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
  }, [products, transactions, kasbonPayments, selectedDateKey]);

  return (
    <div className="space-y-5">
      {/* HEADER REKAP HARIAN */}
      <section className="bg-white rounded-2xl border border-stone-200/90 p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-stone-500">Rekap Harian Toko</p>
          <h1 className="text-2xl font-extrabold text-stone-900 mt-0.5">
            {formatDateHeading(selectedDateKey)}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {selectedDateKey !== todayKey && (
            <button
              type="button"
              onClick={() => setSelectedDateKey(todayKey)}
              className="min-h-[44px] px-4 rounded-xl border border-stone-300 bg-white text-stone-800 text-sm font-semibold hover:bg-stone-50"
            >
              Kembali ke Hari Ini
            </button>
          )}
          <label className="min-h-[44px] px-3.5 rounded-xl border border-stone-300 bg-stone-50 flex items-center gap-2 text-sm font-semibold text-stone-700 cursor-pointer">
            <Calendar className="w-4 h-4 text-stone-500 shrink-0" />
            <input
              type="date"
              value={selectedDateKey}
              onChange={(e) => {
                if (e.target.value) setSelectedDateKey(e.target.value);
              }}
              className="bg-transparent text-sm font-semibold text-stone-800 focus:outline-none tabular-nums"
              aria-label="Pilih tanggal rekap"
            />
          </label>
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
            <span>Unduh PDF</span>
          </button>
        </div>
      </section>

      {/* RINGKASAN ANGKA HARI INI */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white rounded-2xl border border-stone-200/90 p-4 sm:p-5">
          <p className="text-xs sm:text-sm font-medium text-stone-500">Jumlah Transaksi</p>
          <p className="text-2xl sm:text-3xl font-extrabold text-stone-900 tabular-nums mt-1">
            {dayStats.txCount} transaksi
          </p>
          <p className="text-xs text-stone-500 mt-1">Total catatan belanja</p>
        </div>

        <div className="bg-white rounded-2xl border border-stone-200/90 p-4 sm:p-5">
          <p className="text-xs sm:text-sm font-medium text-stone-500">Penjualan Tunai</p>
          <p className="text-2xl sm:text-3xl font-extrabold text-emerald-800 tabular-nums mt-1">
            {formatRupiah(dayStats.tunaiTotal)}
          </p>
          <p className="text-xs text-stone-500 mt-1">Uang cash dari belanja</p>
        </div>

        <div className="bg-white rounded-2xl border border-stone-200/90 p-4 sm:p-5">
          <p className="text-xs sm:text-sm font-medium text-stone-500">Penjualan QRIS</p>
          <p className="text-2xl sm:text-3xl font-extrabold text-stone-900 tabular-nums mt-1">
            {formatRupiah(dayStats.qrisTotal)}
          </p>
          <p className="text-xs text-stone-500 mt-1">Belanja lewat QRIS</p>
        </div>

        <div className="bg-white rounded-2xl border border-stone-200/90 p-4 sm:p-5">
          <p className="text-xs sm:text-sm font-medium text-stone-500">Kasbon Baru</p>
          <p className="text-2xl sm:text-3xl font-extrabold text-red-700 tabular-nums mt-1">
            {formatRupiah(dayStats.kasbonBaruTotal)}
          </p>
          <p className="text-xs text-stone-500 mt-1">Belanja yang dicatat kasbon</p>
        </div>

        <div className="bg-white rounded-2xl border border-stone-200/90 p-4 sm:p-5">
          <p className="text-xs sm:text-sm font-medium text-stone-500">Kasbon Dibayar</p>
          <p className="text-2xl sm:text-3xl font-extrabold text-emerald-700 tabular-nums mt-1">
            {formatRupiah(dayStats.kasbonDibayarTotal)}
          </p>
          <p className="text-xs text-stone-500 mt-1 tabular-nums">
            {dayStats.kasbonDibayarTotal > 0
              ? `Tunai ${formatRupiah(dayStats.kasbonDibayarTunai)} · QRIS ${formatRupiah(
                  dayStats.kasbonDibayarQris
                )}`
              : 'Cicilan / pelunasan hari ini'}
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-stone-200/90 p-4 sm:p-5">
          <p className="text-xs sm:text-sm font-medium text-stone-500">Total Harga Modal</p>
          <p className="text-2xl sm:text-3xl font-extrabold text-stone-900 tabular-nums mt-1">
            {formatRupiah(dayStats.totalModal)}
          </p>
          <p className="text-xs text-stone-500 mt-1">Modal barang yang terjual</p>
        </div>

        <div className="bg-emerald-50/70 rounded-2xl border border-emerald-200 p-4 sm:p-5">
          <p className="text-xs sm:text-sm font-medium text-emerald-900">Keuntungan Transaksi</p>
          <p
            className={`text-2xl sm:text-3xl font-extrabold tabular-nums mt-1 ${
              dayStats.totalKeuntungan >= 0 ? 'text-emerald-800' : 'text-red-700'
            }`}
          >
            {formatRupiah(dayStats.totalKeuntungan)}
          </p>
          <p className="text-xs text-emerald-800/80 mt-1">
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
      <section className="bg-white rounded-2xl border border-stone-200/90 overflow-hidden">
        <div className="px-5 py-4 border-b border-stone-100 flex items-center justify-between gap-2">
          <h2 className="text-base font-bold text-stone-900">
            Catatan Hari Ini ({dayStats.activities.length})
          </h2>
          <button
            type="button"
            onClick={onOpenDataModal}
            className="text-sm font-semibold text-emerald-700 hover:text-emerald-800 px-2 py-1"
          >
            Backup / Pulihkan Data
          </button>
        </div>

        {dayStats.activities.length === 0 ? (
          <div className="p-8 text-center text-sm text-stone-500">
            Belum ada transaksi atau pembayaran kasbon pada tanggal ini.
          </div>
        ) : (
          <ul className="divide-y divide-stone-100">
            {dayStats.activities.map((row) => {
              if (row.kind === 'pay') {
                return (
                  <li
                    key={row.payment.id}
                    className="px-5 py-4 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-start gap-3">
                      <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0 mt-0.5">
                        <CheckCircle2 className="w-4 h-4" />
                      </div>
                      <div>
                        <p className="text-sm font-bold text-stone-900">
                          {row.payment.customerName} bayar kasbon
                        </p>
                        <p className="text-xs text-stone-500">
                          Jam {formatTimeShort(row.payment.dateISO)} ·{' '}
                          {row.payment.method === 'qris' ? 'QRIS' : 'Tunai'}
                          {row.payment.note ? ` · ${row.payment.note}` : ''}
                        </p>
                      </div>
                    </div>
                    <span className="text-base font-extrabold text-emerald-700 tabular-nums shrink-0">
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
                            ? 'bg-amber-50 text-amber-800'
                            : 'bg-stone-100 text-stone-700'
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
                        <p className="text-sm font-bold text-stone-900">
                          {tx.paymentMethod === 'kasbon'
                            ? `Kasbon · ${tx.customerName || 'Pelanggan'}`
                            : tx.paymentMethod === 'qris'
                              ? 'Belanja QRIS'
                              : 'Belanja Tunai'}
                        </p>
                        <p className="text-xs text-stone-500">
                          Jam {formatTimeShort(tx.dateISO)} · {tx.items.length} jenis barang
                        </p>
                      </div>
                    </div>

                    <span
                      className={`text-base font-extrabold tabular-nums shrink-0 ${
                        tx.paymentMethod === 'kasbon' ? 'text-red-700' : 'text-stone-900'
                      }`}
                    >
                      {formatRupiah(tx.total)}
                    </span>
                  </div>

                  <div className="pl-12 text-xs text-stone-600 flex flex-wrap gap-x-2 gap-y-1">
                    {tx.items.map((item, idx) => (
                      <span key={`${tx.id}_${idx}`} className="inline-flex items-center gap-1">
                        <ShoppingBag className="w-3 h-3 text-stone-400" />
                        <span>
                          {item.qty}x {item.name}
                        </span>
                      </span>
                    ))}
                  </div>

                  <div className="pl-12 pt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs tabular-nums">
                    <span className="text-stone-600">
                      Harga Modal:{' '}
                      <strong className="text-stone-800">
                        {formatRupiah(row.modalTotal)}
                      </strong>
                    </span>
                    <span aria-hidden="true" className="text-stone-300">
                      ·
                    </span>
                    <span
                      className={`font-bold ${
                        row.profitTotal >= 0 ? 'text-emerald-700' : 'text-red-700'
                      }`}
                    >
                      Keuntungan: {formatRupiah(row.profitTotal)}
                    </span>
                    {row.hasMissingCost && (
                      <span className="text-[11px] text-amber-700">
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
    </div>
  );
}
