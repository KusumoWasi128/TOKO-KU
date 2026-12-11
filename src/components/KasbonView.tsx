import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckCircle2,
  ChevronRight,
  Copy,
  Edit3,
  MessageCircle,
  Plus,
  Printer,
  QrCode,
  Search,
  ShoppingBag,
  Sparkles,
  UserPlus,
  Wallet,
} from 'lucide-react';
import { Customer, KasbonPayment, Transaction } from '../types';
import {
  buildBillingMessage,
  buildWhatsAppLink,
  formatDateFriendly,
  formatDateOnly,
  formatRupiah,
  parseDigits,
} from '../utils/format';
import { computeCustomerSummaries, CustomerKasbonSummary } from '../utils/kasbon';
import { CustomerFormModal } from './CustomerFormModal';
import { QrisPreviewModal } from './QrisPreviewModal';
import { PrintableReceipt } from './ReceiptPrintModal';

interface KasbonViewProps {
  storeName: string;
  qrisImageDataUrl?: string;
  customers: Customer[];
  transactions: Transaction[];
  kasbonPayments: KasbonPayment[];
  isStoreEmpty: boolean;
  onAddCustomer: (data: { nickname: string; whatsapp?: string; creditLimit?: number }) => Customer;
  onUpdateCustomer: (
    customerId: string,
    data: { nickname: string; whatsapp?: string; creditLimit?: number }
  ) => void;
  onRecordPayment: (data: {
    customerId: string;
    amount: number;
    method: 'tunai' | 'qris';
    note?: string;
  }) => void;
  onPrintReceipt: (receipt: PrintableReceipt) => void;
  onGoToKasir: () => void;
  onLoadSample: () => void;
}

type KasbonTab = 'unpaid' | 'paid';
type ActiveActionPanel = 'none' | 'pay' | 'message';

export function KasbonView({
  storeName,
  qrisImageDataUrl,
  customers,
  transactions,
  kasbonPayments,
  isStoreEmpty,
  onAddCustomer,
  onUpdateCustomer,
  onRecordPayment,
  onPrintReceipt,
  onGoToKasir,
  onLoadSample,
}: KasbonViewProps) {
  const [subTab, setSubTab] = useState<KasbonTab>('unpaid');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCustomerId, setSelectedCustomerId] = useState<string | null>(null);
  const [mobileDetailOpen, setMobileDetailOpen] = useState(false);

  // Modal tambah/ubah pelanggan
  const [customerModalOpen, setCustomerModalOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null);

  // Panel bayar atau pesan tagihan
  const [actionPanel, setActionPanel] = useState<ActiveActionPanel>('none');
  const [payAmountDigits, setPayAmountDigits] = useState('');
  const [payMethod, setPayMethod] = useState<'tunai' | 'qris'>('tunai');
  const [payNote, setPayNote] = useState('');
  const [payError, setPayError] = useState('');
  const [paySuccessText, setPaySuccessText] = useState('');
  const [lastPaymentReceipt, setLastPaymentReceipt] = useState<PrintableReceipt | null>(null);
  const [qrisPreviewOpen, setQrisPreviewOpen] = useState(false);

  // Pesan tagihan
  const [billingText, setBillingText] = useState('');
  const [copied, setCopied] = useState(false);

  const summaries = useMemo(
    () => computeCustomerSummaries(customers, transactions, kasbonPayments),
    [customers, transactions, kasbonPayments]
  );

  const unpaidCustomers = useMemo(() => {
    return summaries
      .filter((s) => s.unpaidTotal > 0)
      .sort((a, b) => b.unpaidTotal - a.unpaidTotal);
  }, [summaries]);

  const paidHistoryCustomers = useMemo(() => {
    return summaries
      .filter((s) => s.unpaidTotal === 0)
      .sort((a, b) => {
        const ta = a.lastActivityISO ? new Date(a.lastActivityISO).getTime() : 0;
        const tb = b.lastActivityISO ? new Date(b.lastActivityISO).getTime() : 0;
        return tb - ta;
      });
  }, [summaries]);

  const totalUnpaidAmount = useMemo(
    () => unpaidCustomers.reduce((sum, s) => sum + s.unpaidTotal, 0),
    [unpaidCustomers]
  );

  const visibleList = useMemo(() => {
    const base = subTab === 'unpaid' ? unpaidCustomers : paidHistoryCustomers;
    const q = searchQuery.trim().toLowerCase();
    if (!q) return base;
    return base.filter(
      (s) =>
        s.customer.nickname.toLowerCase().includes(q) ||
        (s.customer.whatsapp && s.customer.whatsapp.toLowerCase().includes(q))
    );
  }, [subTab, unpaidCustomers, paidHistoryCustomers, searchQuery]);

  const selectedSummary: CustomerKasbonSummary | null = useMemo(() => {
    if (selectedCustomerId) {
      const found = summaries.find((s) => s.customer.id === selectedCustomerId);
      if (found) return found;
    }
    return visibleList[0] ?? null;
  }, [selectedCustomerId, summaries, visibleList]);

  useEffect(() => {
    if (!selectedCustomerId && visibleList.length > 0) {
      setSelectedCustomerId(visibleList[0].customer.id);
    }
  }, [selectedCustomerId, visibleList]);

  function openCustomerDetail(id: string) {
    setSelectedCustomerId(id);
    setMobileDetailOpen(true);
    setActionPanel('none');
    setPaySuccessText('');
    setLastPaymentReceipt(null);
    setPayError('');
  }

  function openPayPanel(summary: CustomerKasbonSummary) {
    setActionPanel(actionPanel === 'pay' ? 'none' : 'pay');
    setPayAmountDigits(String(summary.unpaidTotal));
    setPayMethod('tunai');
    setPayNote('');
    setPayError('');
    setPaySuccessText('');
    setLastPaymentReceipt(null);
  }

  function openMessagePanel(summary: CustomerKasbonSummary) {
    setActionPanel(actionPanel === 'message' ? 'none' : 'message');
    setBillingText(buildBillingMessage(summary.customer.nickname, summary.unpaidTotal, storeName));
    setCopied(false);
    setPaySuccessText('');
    setLastPaymentReceipt(null);
  }

  function handleSavePayment(e: React.FormEvent, summary: CustomerKasbonSummary) {
    e.preventDefault();
    const amount = parseDigits(payAmountDigits);
    if (amount <= 0) {
      setPayError('Isi dulu jumlah uang yang dibayar ya.');
      return;
    }
    if (amount > summary.unpaidTotal) {
      setPayError(
        `Jumlah bayar tidak boleh lebih dari sisa kasbon (${formatRupiah(summary.unpaidTotal)}).`
      );
      return;
    }

    const willBePaidOff = amount === summary.unpaidTotal;
    const trimmedNote = payNote.trim() || undefined;
    const remainingAfter = Math.max(0, summary.unpaidTotal - amount);
    onRecordPayment({
      customerId: summary.customer.id,
      amount,
      method: payMethod,
      note: trimmedNote,
    });

    setActionPanel('none');
    setPayAmountDigits('');
    setPayNote('');
    setPayError('');
    setLastPaymentReceipt({
      kind: 'kasbon_payment',
      dateISO: new Date().toISOString(),
      customerName: summary.customer.nickname,
      amount,
      method: payMethod,
      note: trimmedNote,
      remainingAfter,
    });
    setPaySuccessText(
      willBePaidOff
        ? `Alhamdulillah, kasbon ${summary.customer.nickname} sebesar ${formatRupiah(amount)} sudah lunas dan pindah ke riwayat!`
        : `Pembayaran ${formatRupiah(amount)} dicatat. Sisa kasbon: ${formatRupiah(remainingAfter)}.`
    );
  }

  async function handleCopyMessage() {
    try {
      await navigator.clipboard.writeText(billingText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = billingText;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    }
  }

  // Timeline gabungan belanja kasbon + pembayaran untuk detail pelanggan
  const timelineItems = useMemo(() => {
    if (!selectedSummary) return [];
    type TimelineItem =
      | { kind: 'kasbon'; dateISO: string; tx: Transaction }
      | { kind: 'payment'; dateISO: string; payment: KasbonPayment };

    const items: TimelineItem[] = [
      ...selectedSummary.kasbonTransactions.map((tx) => ({
        kind: 'kasbon' as const,
        dateISO: tx.dateISO,
        tx,
      })),
      ...selectedSummary.payments.map((payment) => ({
        kind: 'payment' as const,
        dateISO: payment.dateISO,
        payment,
      })),
    ];

    return items.sort(
      (a, b) => new Date(b.dateISO).getTime() - new Date(a.dateISO).getTime()
    );
  }, [selectedSummary]);

  const payAmountNum = parseDigits(payAmountDigits);

  return (
    <div className="space-y-5">
      {/* HERO BANNER KASBON */}
      <section className="bg-white dark:bg-stone-900 rounded-2xl border border-stone-200/90 dark:border-stone-800 p-5 sm:p-6 shadow-xs">
        <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
          <div className="space-y-1.5">
            <p className="text-sm font-medium text-stone-600 dark:text-stone-400">
              Catatan Kasbon Warung
            </p>
            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold tracking-tight text-stone-900 dark:text-stone-100 tabular-nums [text-wrap:balance]">
              Belum dibayar:{' '}
              <span
                className={
                  totalUnpaidAmount > 0
                    ? 'text-red-700 dark:text-red-400'
                    : 'text-emerald-700 dark:text-emerald-400'
                }
              >
                {formatRupiah(totalUnpaidAmount)}
              </span>{' '}
              <span className="font-bold text-stone-700 dark:text-stone-300">
                dari {unpaidCustomers.length} orang
              </span>
            </h1>
            <p className="text-sm text-stone-500 dark:text-stone-400">
              {unpaidCustomers.length > 0
                ? 'Diurutkan dari kasbon paling besar. Ketuk nama untuk catat bayar atau kirim pengingat.'
                : 'Semua kasbon beres! Belum ada pelanggan yang punya tanggungan kasbon.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                setEditingCustomer(null);
                setCustomerModalOpen(true);
              }}
              className="min-h-[44px] px-4 py-2.5 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-800 dark:text-stone-100 font-semibold text-sm hover:bg-stone-50 dark:hover:bg-stone-700 transition-colors flex items-center gap-2 whitespace-nowrap"
            >
              <UserPlus className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
              <span>Tambah Pelanggan</span>
            </button>
            <button
              type="button"
              onClick={onGoToKasir}
              className="min-h-[44px] px-4 py-2.5 rounded-xl bg-emerald-700 text-white font-semibold text-sm hover:bg-emerald-800 active:scale-[0.99] transition-all flex items-center gap-2 whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>Catat Belanja</span>
            </button>
          </div>
        </div>
      </section>

      {/* EMPTY STATE JIKA DATA BENAR-BENAR KOSONG */}
      {isStoreEmpty && customers.length === 0 ? (
        <div className="bg-white dark:bg-stone-900 rounded-2xl border border-stone-200 dark:border-stone-800 p-8 text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-400 flex items-center justify-center mx-auto">
            <Wallet className="w-6 h-6" />
          </div>
          <div className="max-w-md mx-auto space-y-1.5">
            <h2 className="text-lg font-bold text-stone-900 dark:text-stone-100">
              Belum ada catatan warung
            </h2>
            <p className="text-sm text-stone-600 dark:text-stone-400">
              Mulai tambah produk &amp; pelanggan sendiri, atau isi contoh data dulu biar langsung
              bisa coba-coba aplikasi Toko Ku.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row justify-center gap-2.5 pt-2">
            <button
              type="button"
              onClick={onLoadSample}
              className="min-h-[48px] px-5 rounded-xl bg-emerald-700 text-white font-semibold text-sm hover:bg-emerald-800 transition-colors inline-flex items-center justify-center gap-2"
            >
              <Sparkles className="w-4 h-4" />
              <span>Isi contoh data warung</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setEditingCustomer(null);
                setCustomerModalOpen(true);
              }}
              className="min-h-[48px] px-5 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-800 dark:text-stone-100 font-semibold text-sm hover:bg-stone-50 dark:hover:bg-stone-700 transition-colors inline-flex items-center justify-center gap-2"
            >
              <UserPlus className="w-4 h-4" />
              <span>Tambah pelanggan pertama</span>
            </button>
          </div>
        </div>
      ) : (
        /* MASTER-DETAIL KASBON */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* KOLOM KIRI: DAFTAR PELANGGAN */}
          <div
            className={`lg:col-span-5 bg-white dark:bg-stone-900 rounded-2xl border border-stone-200/90 dark:border-stone-800 overflow-hidden ${
              mobileDetailOpen ? 'hidden lg:block' : 'block'
            }`}
          >
            {/* Segmented Tab & Search */}
            <div className="p-4 border-b border-stone-100 dark:border-stone-800 space-y-3">
              <div className="grid grid-cols-2 gap-1 p-1 bg-stone-100 dark:bg-stone-800 rounded-xl">
                <button
                  type="button"
                  onClick={() => {
                    setSubTab('unpaid');
                    setMobileDetailOpen(false);
                  }}
                  className={`min-h-[42px] px-3 rounded-lg text-sm font-semibold transition-colors whitespace-nowrap ${
                    subTab === 'unpaid'
                      ? 'bg-white dark:bg-stone-700 text-stone-900 dark:text-stone-100 shadow-xs'
                      : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-200'
                  }`}
                >
                  Belum Lunas ({unpaidCustomers.length})
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSubTab('paid');
                    setMobileDetailOpen(false);
                  }}
                  className={`min-h-[42px] px-3 rounded-lg text-sm font-semibold transition-colors whitespace-nowrap ${
                    subTab === 'paid'
                      ? 'bg-white dark:bg-stone-700 text-stone-900 dark:text-stone-100 shadow-xs'
                      : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-200'
                  }`}
                >
                  Riwayat Lunas ({paidHistoryCustomers.length})
                </button>
              </div>

              <div className="relative">
                <Search className="w-4 h-4 text-stone-400 dark:text-stone-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari nama pelanggan..."
                  className="w-full min-h-[44px] pl-10 pr-4 rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50/70 dark:bg-stone-800 text-sm text-stone-900 dark:text-stone-100 placeholder:text-stone-400 dark:placeholder:text-stone-500 focus:bg-white dark:focus:bg-stone-800 focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:border-emerald-600"
                />
              </div>
            </div>

            {/* LIST PELANGGAN */}
            {visibleList.length === 0 ? (
              <div className="p-8 text-center space-y-2">
                <p className="text-sm font-semibold text-stone-700 dark:text-stone-300">
                  {searchQuery
                    ? `Tidak ketemu nama "${searchQuery}"`
                    : subTab === 'unpaid'
                      ? 'Tidak ada kasbon yang belum dibayar'
                      : 'Belum ada riwayat lunas'}
                </p>
                <p className="text-xs text-stone-500 dark:text-stone-400">
                  {subTab === 'unpaid'
                    ? 'Kalau ada pelanggan belanja dan bayar pakai Kasbon, namanya otomatis muncul di sini.'
                    : 'Pelanggan yang kasbonnya sudah dibayar lunas akan pindah ke sini.'}
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-stone-100 dark:divide-stone-800">
                {visibleList.map((summary) => {
                  const isSelected = selectedSummary?.customer.id === summary.customer.id;
                  const initials = summary.customer.nickname
                    .trim()
                    .slice(0, 2)
                    .toUpperCase();

                  return (
                    <li key={summary.customer.id}>
                      <button
                        type="button"
                        onClick={() => openCustomerDetail(summary.customer.id)}
                        className={`w-full min-h-[72px] px-4 py-3.5 flex items-center gap-3.5 text-left transition-colors ${
                          isSelected
                            ? 'bg-emerald-50/70 dark:bg-emerald-950/35'
                            : 'hover:bg-stone-50 dark:hover:bg-stone-800/50 active:bg-stone-100 dark:active:bg-stone-800'
                        }`}
                      >
                        <div
                          className={`w-11 h-11 rounded-full flex items-center justify-center font-bold text-sm shrink-0 ${
                            summary.unpaidTotal > 0
                              ? summary.isOverLimit
                                ? 'bg-red-100 dark:bg-red-950/70 text-red-800 dark:text-red-300'
                                : 'bg-stone-100 dark:bg-stone-800 text-stone-800 dark:text-stone-200'
                              : 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300'
                          }`}
                        >
                          {initials}
                        </div>

                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-base text-stone-900 dark:text-stone-100 truncate">
                              {summary.customer.nickname}
                            </span>
                          </div>

                          <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-stone-500 dark:text-stone-400">
                            {summary.unpaidTotal > 0 ? (
                              <>
                                <span>
                                  Paling lama:{' '}
                                  {summary.oldestUnpaidDateISO
                                    ? formatDateOnly(summary.oldestUnpaidDateISO)
                                    : '-'}
                                </span>
                                {summary.isOverLimit && (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <span className="inline-flex items-center gap-1 font-semibold text-amber-800 dark:text-amber-300">
                                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                                      Lewat batas
                                    </span>
                                  </>
                                )}
                              </>
                            ) : (
                              <>
                                <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                                  Lunas
                                </span>
                                <span aria-hidden="true">·</span>
                                <span>
                                  {summary.lastActivityISO
                                    ? formatDateOnly(summary.lastActivityISO)
                                    : 'Belum ada transaksi'}
                                </span>
                              </>
                            )}
                          </div>
                        </div>

                        <div className="text-right shrink-0 flex items-center gap-1.5">
                          <div>
                            <div
                              className={`text-base font-extrabold tabular-nums ${
                                summary.unpaidTotal > 0
                                  ? 'text-red-700 dark:text-red-400'
                                  : 'text-emerald-700 dark:text-emerald-400'
                              }`}
                            >
                              {summary.unpaidTotal > 0
                                ? formatRupiah(summary.unpaidTotal)
                                : 'Rp 0'}
                            </div>
                            {summary.unpaidTotal > 0 && summary.totalPaid > 0 && (
                              <div className="text-[11px] text-stone-500 dark:text-stone-400 tabular-nums">
                                sudah cicil {formatRupiah(summary.totalPaid)}
                              </div>
                            )}
                          </div>
                          <ChevronRight className="w-4 h-4 text-stone-400 dark:text-stone-500" />
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          {/* KOLOM KANAN: DETAIL PELANGGAN */}
          <div
            className={`lg:col-span-7 ${
              mobileDetailOpen ? 'block' : 'hidden lg:block'
            }`}
          >
            {selectedSummary ? (
              <div className="bg-white dark:bg-stone-900 rounded-2xl border border-stone-200/90 dark:border-stone-800 overflow-hidden">
                {/* Mobile Back Bar */}
                <div className="lg:hidden px-4 py-3 border-b border-stone-100 dark:border-stone-800 flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => setMobileDetailOpen(false)}
                    className="min-h-[44px] px-2 -ml-2 inline-flex items-center gap-2 text-sm font-semibold text-stone-700 dark:text-stone-200 hover:text-stone-900 dark:hover:text-white"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    <span>Kembali ke daftar</span>
                  </button>
                </div>

                {/* Header Detail Pelanggan */}
                <div className="p-5 sm:p-6 border-b border-stone-100 dark:border-stone-800 space-y-5">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h2 className="text-2xl font-extrabold text-stone-900 dark:text-stone-100">
                        {selectedSummary.customer.nickname}
                      </h2>
                      <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm text-stone-500 dark:text-stone-400">
                        <span>
                          {selectedSummary.customer.whatsapp
                            ? `WA: ${selectedSummary.customer.whatsapp}`
                            : 'Nomor WhatsApp belum diisi'}
                        </span>
                        {selectedSummary.customer.creditLimit &&
                          selectedSummary.customer.creditLimit > 0 && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="tabular-nums">
                                Batas kasbon:{' '}
                                {formatRupiah(selectedSummary.customer.creditLimit)}
                              </span>
                            </>
                          )}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setEditingCustomer(selectedSummary.customer);
                        setCustomerModalOpen(true);
                      }}
                      className="min-h-[44px] px-3.5 rounded-xl border border-stone-200 dark:border-stone-700 text-stone-700 dark:text-stone-200 text-sm font-semibold hover:bg-stone-50 dark:hover:bg-stone-800 transition-colors inline-flex items-center gap-1.5 shrink-0"
                    >
                      <Edit3 className="w-4 h-4" />
                      <span>Ubah</span>
                    </button>
                  </div>

                  {/* Feedback sukses bayar */}
                  {paySuccessText && (
                    <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200 text-sm font-semibold flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-start gap-2.5">
                        <CheckCircle2 className="w-5 h-5 text-emerald-700 dark:text-emerald-400 shrink-0 mt-0.5" />
                        <span>{paySuccessText}</span>
                      </div>
                      {lastPaymentReceipt && (
                        <button
                          type="button"
                          onClick={() => onPrintReceipt(lastPaymentReceipt)}
                          className="min-h-[42px] px-3.5 rounded-xl bg-white dark:bg-stone-900 border border-emerald-300 dark:border-emerald-700 text-emerald-900 dark:text-emerald-200 font-semibold text-xs sm:text-sm hover:bg-emerald-100/50 dark:hover:bg-stone-800 inline-flex items-center justify-center gap-1.5 shrink-0"
                        >
                          <Printer className="w-4 h-4" />
                          <span>Print Bukti Bayar</span>
                        </button>
                      )}
                    </div>
                  )}

                  {/* Peringatan batas kasbon */}
                  {selectedSummary.isOverLimit && selectedSummary.customer.creditLimit && (
                    <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 text-amber-950 dark:text-amber-100 text-sm flex items-start gap-2.5">
                      <AlertTriangle className="w-5 h-5 text-amber-700 dark:text-amber-400 shrink-0 mt-0.5" />
                      <div>
                        <span className="font-bold">Melewati batas kasbon.</span> Total sekarang{' '}
                        <span className="font-semibold tabular-nums">
                          {formatRupiah(selectedSummary.unpaidTotal)}
                        </span>{' '}
                        dari batas{' '}
                        <span className="font-semibold tabular-nums">
                          {formatRupiah(selectedSummary.customer.creditLimit)}
                        </span>
                        .
                      </div>
                    </div>
                  )}

                  {/* Angka Total Belum Dibayar + Tombol Aksi */}
                  <div className="p-4 sm:p-5 rounded-2xl bg-stone-50 dark:bg-stone-800/70 border border-stone-200/80 dark:border-stone-700 space-y-4">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <div>
                        <p className="text-sm font-medium text-stone-600 dark:text-stone-400">
                          {selectedSummary.unpaidTotal > 0
                            ? 'Belum dibayar saat ini'
                            : 'Status kasbon'}
                        </p>
                        <p
                          className={`text-3xl sm:text-4xl font-extrabold tabular-nums mt-0.5 ${
                            selectedSummary.unpaidTotal > 0
                              ? 'text-red-700 dark:text-red-400'
                              : 'text-emerald-700 dark:text-emerald-400'
                          }`}
                        >
                          {selectedSummary.unpaidTotal > 0
                            ? formatRupiah(selectedSummary.unpaidTotal)
                            : 'Lunas'}
                        </p>
                      </div>

                      {selectedSummary.unpaidTotal > 0 && selectedSummary.oldestUnpaidDateISO && (
                        <p className="text-xs sm:text-sm text-stone-600 dark:text-stone-400">
                          Kasbon paling lama:{' '}
                          <strong className="text-stone-900 dark:text-stone-100">
                            {formatDateOnly(selectedSummary.oldestUnpaidDateISO)}
                          </strong>
                        </p>
                      )}
                    </div>

                    {selectedSummary.unpaidTotal > 0 && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <button
                          type="button"
                          onClick={() => openPayPanel(selectedSummary)}
                          className={`min-h-[50px] px-4 py-3 rounded-xl font-semibold text-base transition-all flex items-center justify-center gap-2 ${
                            actionPanel === 'pay'
                              ? 'bg-emerald-900 text-white'
                              : 'bg-emerald-700 text-white hover:bg-emerald-800 active:scale-[0.99]'
                          }`}
                        >
                          <Wallet className="w-5 h-5 shrink-0" />
                          <span>Bayar Kasbon</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => openMessagePanel(selectedSummary)}
                          className={`min-h-[50px] px-4 py-3 rounded-xl border font-semibold text-base transition-all flex items-center justify-center gap-2 ${
                            actionPanel === 'message'
                              ? 'bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900 border-stone-900 dark:border-stone-100'
                              : 'bg-white dark:bg-stone-900 text-stone-800 dark:text-stone-100 border-stone-300 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800 active:scale-[0.99]'
                          }`}
                        >
                          <MessageCircle className="w-5 h-5 shrink-0" />
                          <span>Buat Pesan Tagihan</span>
                        </button>
                      </div>
                    )}
                  </div>

                  {/* PANEL BAYAR KASBON */}
                  {actionPanel === 'pay' && selectedSummary.unpaidTotal > 0 && (
                    <form
                      onSubmit={(e) => handleSavePayment(e, selectedSummary)}
                      className="p-4 sm:p-5 rounded-2xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50/40 dark:bg-emerald-950/30 space-y-4"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-base font-bold text-stone-900 dark:text-stone-100">
                          Catat Pembayaran Kasbon
                        </h3>
                        <button
                          type="button"
                          onClick={() => setActionPanel('none')}
                          className="text-xs font-semibold text-stone-500 dark:text-stone-400 hover:text-stone-800 dark:hover:text-stone-200 px-2 py-1"
                        >
                          Tutup
                        </button>
                      </div>

                      {/* Tombol cepat nominal */}
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setPayAmountDigits(String(selectedSummary.unpaidTotal));
                            setPayError('');
                          }}
                          className={`min-h-[40px] px-3.5 rounded-xl text-sm font-semibold border transition-colors tabular-nums ${
                            payAmountNum === selectedSummary.unpaidTotal
                              ? 'bg-emerald-700 text-white border-emerald-700'
                              : 'bg-white dark:bg-stone-900 text-emerald-800 dark:text-emerald-300 border-emerald-300 dark:border-emerald-800 hover:bg-emerald-50 dark:hover:bg-stone-800'
                          }`}
                        >
                          Lunasi semua ({formatRupiah(selectedSummary.unpaidTotal)})
                        </button>
                        {[10000, 20000, 50000, 100000]
                          .filter((n) => n < selectedSummary.unpaidTotal)
                          .map((preset) => (
                            <button
                              key={preset}
                              type="button"
                              onClick={() => {
                                setPayAmountDigits(String(preset));
                                setPayError('');
                              }}
                              className={`min-h-[40px] px-3 rounded-xl text-sm font-semibold border transition-colors tabular-nums ${
                                payAmountNum === preset
                                  ? 'bg-emerald-700 text-white border-emerald-700'
                                  : 'bg-white dark:bg-stone-900 text-stone-700 dark:text-stone-200 border-stone-300 dark:border-stone-700 hover:bg-stone-50 dark:hover:bg-stone-800'
                              }`}
                            >
                              {formatRupiah(preset)}
                            </button>
                          ))}
                      </div>

                      <div>
                        <label
                          htmlFor="kasbon-pay-amount"
                          className="block text-sm font-semibold text-stone-800 dark:text-stone-200 mb-1.5"
                        >
                          Jumlah yang dibayar
                        </label>
                        <div className="relative">
                          <span className="absolute left-4 top-1/2 -translate-y-1/2 text-base font-bold text-stone-500 dark:text-stone-400">
                            Rp
                          </span>
                          <input
                            id="kasbon-pay-amount"
                            type="text"
                            inputMode="numeric"
                            value={
                              payAmountDigits
                                ? new Intl.NumberFormat('id-ID').format(payAmountNum)
                                : ''
                            }
                            onChange={(e) => {
                              setPayAmountDigits(e.target.value.replace(/\D/g, ''));
                              setPayError('');
                            }}
                            placeholder="0"
                            className="w-full min-h-[52px] pl-12 pr-4 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-xl font-extrabold text-stone-900 dark:text-stone-100 tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-600"
                          />
                        </div>
                        {payAmountNum > 0 && payAmountNum <= selectedSummary.unpaidTotal && (
                          <p className="mt-1.5 text-sm font-semibold text-emerald-800 dark:text-emerald-400 tabular-nums">
                            {payAmountNum === selectedSummary.unpaidTotal
                              ? 'Sesudah ini kasbonnya langsung LUNAS!'
                              : `Sisa kasbon nanti: ${formatRupiah(
                                  selectedSummary.unpaidTotal - payAmountNum
                                )}`}
                          </p>
                        )}
                        {payError && (
                          <p className="mt-1.5 text-sm font-semibold text-red-600 dark:text-red-400">
                            {payError}
                          </p>
                        )}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <span className="block text-xs font-semibold text-stone-600 dark:text-stone-400 mb-1.5">
                            Diterima lewat
                          </span>
                          <div className="grid grid-cols-2 gap-1 p-1 bg-stone-200/70 dark:bg-stone-800 rounded-xl">
                            <button
                              type="button"
                              onClick={() => setPayMethod('tunai')}
                              className={`min-h-[42px] rounded-lg text-sm font-semibold transition-colors ${
                                payMethod === 'tunai'
                                  ? 'bg-white dark:bg-stone-700 text-stone-900 dark:text-stone-100 shadow-xs'
                                  : 'text-stone-600 dark:text-stone-400'
                              }`}
                            >
                              Tunai
                            </button>
                            <button
                              type="button"
                              onClick={() => setPayMethod('qris')}
                              className={`min-h-[42px] rounded-lg text-sm font-semibold transition-colors ${
                                payMethod === 'qris'
                                  ? 'bg-white dark:bg-stone-700 text-stone-900 dark:text-stone-100 shadow-xs'
                                  : 'text-stone-600 dark:text-stone-400'
                              }`}
                            >
                              QRIS
                            </button>
                          </div>
                        </div>

                        <div>
                          <label
                            htmlFor="kasbon-pay-note"
                            className="block text-xs font-semibold text-stone-600 dark:text-stone-400 mb-1.5"
                          >
                            Catatan (opsional)
                          </label>
                          <input
                            id="kasbon-pay-note"
                            type="text"
                            value={payNote}
                            onChange={(e) => setPayNote(e.target.value)}
                            placeholder="Misal: Cicil dulu"
                            className="w-full min-h-[48px] px-3.5 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-sm text-stone-900 dark:text-stone-100 placeholder:text-stone-400 dark:placeholder:text-stone-500 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                          />
                        </div>
                      </div>

                      {payMethod === 'qris' && qrisImageDataUrl && (
                        <button
                          type="button"
                          onClick={() => setQrisPreviewOpen(true)}
                          className="w-full min-h-[44px] px-4 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 text-stone-800 dark:text-stone-100 text-sm font-semibold hover:bg-stone-50 dark:hover:bg-stone-800 inline-flex items-center justify-center gap-2"
                        >
                          <QrCode className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
                          <span>Tampilkan QRIS Toko</span>
                        </button>
                      )}

                      <button
                        type="submit"
                        className="w-full min-h-[50px] rounded-xl bg-emerald-700 text-white font-bold text-base hover:bg-emerald-800 active:scale-[0.99] transition-all"
                      >
                        Simpan Pembayaran
                      </button>
                    </form>
                  )}

                  {/* PANEL PESAN TAGIHAN */}
                  {actionPanel === 'message' && selectedSummary.unpaidTotal > 0 && (
                    <div className="p-4 sm:p-5 rounded-2xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800/70 space-y-3.5">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-base font-bold text-stone-900 dark:text-stone-100">
                          Pesan Tagihan Sopan
                        </h3>
                        <button
                          type="button"
                          onClick={() => setActionPanel('none')}
                          className="text-xs font-semibold text-stone-500 dark:text-stone-400 hover:text-stone-800 dark:hover:text-stone-200 px-2 py-1"
                        >
                          Tutup
                        </button>
                      </div>

                      <textarea
                        rows={4}
                        value={billingText}
                        onChange={(e) => setBillingText(e.target.value)}
                        className="w-full p-3.5 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 text-sm sm:text-base text-stone-800 dark:text-stone-100 leading-relaxed focus:outline-none focus:ring-2 focus:ring-emerald-600"
                      />

                      {!selectedSummary.customer.whatsapp && (
                        <p className="text-xs text-stone-600 dark:text-stone-400">
                          Nomor WhatsApp {selectedSummary.customer.nickname} belum diisi. Saat buka
                          WhatsApp nanti tinggal pilih kontaknya manual, atau isi nomor lewat tombol{' '}
                          <strong>Ubah</strong> di atas.
                        </p>
                      )}

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <button
                          type="button"
                          onClick={handleCopyMessage}
                          className="min-h-[48px] px-4 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 text-stone-800 dark:text-stone-100 font-semibold text-sm hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors flex items-center justify-center gap-2"
                        >
                          {copied ? (
                            <>
                              <Check className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
                              <span className="text-emerald-800 dark:text-emerald-300">
                                Pesan Tersalin!
                              </span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-4 h-4" />
                              <span>Salin Pesan</span>
                            </>
                          )}
                        </button>

                        <a
                          href={buildWhatsAppLink(selectedSummary.customer.whatsapp, billingText)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="min-h-[48px] px-4 rounded-xl bg-emerald-700 text-white font-semibold text-sm hover:bg-emerald-800 transition-colors flex items-center justify-center gap-2"
                        >
                          <MessageCircle className="w-4 h-4" />
                          <span>Buka di WhatsApp</span>
                        </a>
                      </div>
                    </div>
                  )}
                </div>

                {/* RIWAYAT BELANJA & PEMBAYARAN */}
                <div className="p-5 sm:p-6 space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-base font-bold text-stone-900 dark:text-stone-100">
                      Riwayat Belanja &amp; Pembayaran
                    </h3>
                    <span className="text-xs text-stone-500 dark:text-stone-400 tabular-nums">
                      {timelineItems.length} catatan
                    </span>
                  </div>

                  {timelineItems.length === 0 ? (
                    <p className="text-sm text-stone-500 dark:text-stone-400 py-6 text-center">
                      Belum ada riwayat belanja kasbon atau pembayaran untuk{' '}
                      {selectedSummary.customer.nickname}.
                    </p>
                  ) : (
                    <ul className="divide-y divide-stone-100 dark:divide-stone-800">
                      {timelineItems.map((item) => {
                        if (item.kind === 'kasbon') {
                          return (
                            <li key={item.tx.id} className="py-4 first:pt-1 last:pb-1 space-y-2">
                              <div className="flex items-start justify-between gap-3">
                                <div className="flex items-start gap-3">
                                  <div className="w-9 h-9 rounded-xl bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300 flex items-center justify-center shrink-0 mt-0.5">
                                    <ShoppingBag className="w-4 h-4" />
                                  </div>
                                  <div>
                                    <p className="text-sm font-bold text-stone-900 dark:text-stone-100">
                                      Belanja Kasbon
                                    </p>
                                    <p className="text-xs text-stone-500 dark:text-stone-400">
                                      {formatDateFriendly(item.tx.dateISO)}
                                    </p>
                                  </div>
                                </div>
                                <span className="text-base font-bold text-red-700 dark:text-red-400 tabular-nums shrink-0">
                                  + {formatRupiah(item.tx.total)}
                                </span>
                              </div>

                              <div className="pl-12 space-y-1">
                                {item.tx.items.map((line, idx) => (
                                  <div
                                    key={`${item.tx.id}_${idx}`}
                                    className="flex items-center justify-between text-xs sm:text-sm text-stone-600 dark:text-stone-400 gap-2"
                                  >
                                    <span className="truncate">
                                      {line.qty}x {line.name}
                                    </span>
                                    <span className="tabular-nums text-stone-700 dark:text-stone-300 shrink-0">
                                      {formatRupiah(line.price * line.qty)}
                                    </span>
                                  </div>
                                ))}
                                <div className="pt-1">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onPrintReceipt({
                                        kind: 'sale',
                                        dateISO: item.tx.dateISO,
                                        items: item.tx.items,
                                        total: item.tx.total,
                                        paymentMethod: 'kasbon',
                                        customerName: selectedSummary.customer.nickname,
                                      })
                                    }
                                    className="min-h-[36px] px-2.5 -ml-2.5 rounded-lg text-xs font-semibold text-stone-500 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-100 hover:bg-stone-100 dark:hover:bg-stone-800 inline-flex items-center gap-1.5 transition-colors"
                                  >
                                    <Printer className="w-3.5 h-3.5" />
                                    <span>Print catatan</span>
                                  </button>
                                </div>
                              </div>
                            </li>
                          );
                        }

                        return (
                          <li key={item.payment.id} className="py-4 first:pt-1 last:pb-1">
                            <div className="flex items-start justify-between gap-3">
                              <div className="flex items-start gap-3">
                                <div className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0 mt-0.5">
                                  <CheckCircle2 className="w-4 h-4" />
                                </div>
                                <div>
                                  <p className="text-sm font-bold text-emerald-900 dark:text-emerald-300">
                                    Bayar Kasbon ({item.payment.method === 'qris' ? 'QRIS' : 'Tunai'})
                                  </p>
                                  <p className="text-xs text-stone-500 dark:text-stone-400">
                                    {formatDateFriendly(item.payment.dateISO)}
                                    {item.payment.note ? ` · ${item.payment.note}` : ''}
                                  </p>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onPrintReceipt({
                                        kind: 'kasbon_payment',
                                        dateISO: item.payment.dateISO,
                                        customerName: selectedSummary.customer.nickname,
                                        amount: item.payment.amount,
                                        method: item.payment.method,
                                        note: item.payment.note,
                                      })
                                    }
                                    className="mt-1 min-h-[36px] px-2.5 -ml-2.5 rounded-lg text-xs font-semibold text-emerald-800 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/50 inline-flex items-center gap-1.5 transition-colors"
                                  >
                                    <Printer className="w-3.5 h-3.5" />
                                    <span>Print bukti</span>
                                  </button>
                                </div>
                              </div>
                              <span className="text-base font-bold text-emerald-700 dark:text-emerald-400 tabular-nums shrink-0">
                                - {formatRupiah(item.payment.amount)}
                              </span>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              </div>
            ) : (
              <div className="bg-white dark:bg-stone-900 rounded-2xl border border-stone-200/90 dark:border-stone-800 p-10 text-center text-sm text-stone-500 dark:text-stone-400">
                Ketuk salah satu nama pelanggan di samping untuk melihat rincian kasbonnya.
              </div>
            )}
          </div>
        </div>
      )}

      <CustomerFormModal
        isOpen={customerModalOpen}
        initialCustomer={editingCustomer}
        onClose={() => {
          setCustomerModalOpen(false);
          setEditingCustomer(null);
        }}
        onSave={(data) => {
          if (editingCustomer) {
            onUpdateCustomer(editingCustomer.id, data);
          } else {
            const created = onAddCustomer(data);
            setSelectedCustomerId(created.id);
          }
          setCustomerModalOpen(false);
          setEditingCustomer(null);
        }}
      />

      <QrisPreviewModal
        isOpen={qrisPreviewOpen}
        storeName={storeName}
        qrisImageDataUrl={qrisImageDataUrl}
        amount={payAmountNum > 0 ? payAmountNum : undefined}
        onClose={() => setQrisPreviewOpen(false)}
      />
    </div>
  );
}
