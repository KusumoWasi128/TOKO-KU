import { useEffect } from 'react';
import { Bluetooth, CheckCircle2, Printer, X } from 'lucide-react';
import { useBluetoothPrinter } from '../hooks/useBluetoothPrinter';
import { CartItem, PaymentMethod } from '../types';
import { formatDateFriendly, formatRupiah } from '../utils/format';

export type PrintableReceipt =
  | {
      kind: 'sale';
      dateISO: string;
      items: CartItem[];
      total: number;
      paymentMethod: PaymentMethod;
      cashReceived?: number;
      change?: number;
      customerName?: string;
    }
  | {
      kind: 'kasbon_payment';
      dateISO: string;
      customerName: string;
      amount: number;
      method: 'tunai' | 'qris';
      note?: string;
      remainingAfter?: number;
    };

interface ReceiptPrintModalProps {
  receipt: PrintableReceipt | null;
  storeName?: string;
  onClose: () => void;
}

export function ReceiptContent({
  receipt,
  storeName = 'Toko Ku',
}: {
  receipt: PrintableReceipt;
  storeName?: string;
}) {
  const safeStore = storeName.trim() || 'Toko Ku';
  return (
    <div className="bg-white text-stone-900 p-5 sm:p-6 max-w-sm mx-auto font-sans">
      <div className="text-center border-b border-dashed border-stone-300 pb-4">
        <h3 className="text-xl font-extrabold tracking-tight text-stone-900 uppercase">
          {safeStore}
        </h3>
        <p className="text-xs font-semibold text-stone-600 mt-0.5">
          {receipt.kind === 'kasbon_payment'
            ? 'Bukti Pembayaran Kasbon'
            : receipt.paymentMethod === 'kasbon'
              ? 'Catatan Belanja Kasbon'
              : 'Bukti Pembayaran'}
        </p>
        <p className="text-xs text-stone-500 mt-1">{formatDateFriendly(receipt.dateISO)}</p>
      </div>

      {receipt.kind === 'sale' ? (
        <div className="py-4 space-y-3">
          {receipt.paymentMethod === 'kasbon' && receipt.customerName && (
            <div className="flex justify-between text-xs pb-2 border-b border-stone-100">
              <span className="text-stone-500">Pelanggan</span>
              <span className="font-bold text-stone-900">{receipt.customerName}</span>
            </div>
          )}

          <div className="space-y-2">
            {receipt.items.map((item, idx) => (
              <div key={`${item.productId}_${idx}`} className="text-sm">
                <div className="font-semibold text-stone-900">{item.name}</div>
                <div className="flex justify-between text-xs text-stone-600 tabular-nums mt-0.5">
                  <span>
                    {item.qty} x {formatRupiah(item.price)}
                  </span>
                  <span className="font-semibold text-stone-800">
                    {formatRupiah(item.price * item.qty)}
                  </span>
                </div>
              </div>
            ))}
          </div>

          <div className="border-t border-dashed border-stone-300 pt-3 space-y-1.5">
            <div className="flex justify-between items-baseline text-base font-extrabold text-stone-900 tabular-nums">
              <span>Total</span>
              <span>{formatRupiah(receipt.total)}</span>
            </div>

            <div className="flex justify-between text-xs text-stone-600">
              <span>Cara bayar</span>
              <span className="font-bold text-stone-800">
                {receipt.paymentMethod === 'tunai'
                  ? 'Tunai'
                  : receipt.paymentMethod === 'qris'
                    ? 'QRIS'
                    : 'Kasbon (Belum dibayar)'}
              </span>
            </div>

            {receipt.paymentMethod === 'tunai' &&
              typeof receipt.cashReceived === 'number' && (
                <>
                  <div className="flex justify-between text-xs text-stone-600 tabular-nums">
                    <span>Uang diterima</span>
                    <span>{formatRupiah(receipt.cashReceived)}</span>
                  </div>
                  <div className="flex justify-between text-xs font-bold text-stone-900 tabular-nums">
                    <span>Kembalian</span>
                    <span>{formatRupiah(receipt.change ?? 0)}</span>
                  </div>
                </>
              )}
          </div>
        </div>
      ) : (
        <div className="py-4 space-y-2.5 text-sm">
          <div className="flex justify-between gap-2">
            <span className="text-stone-500">Nama pelanggan</span>
            <span className="font-bold text-stone-900 text-right">
              {receipt.customerName}
            </span>
          </div>

          <div className="flex justify-between gap-2">
            <span className="text-stone-500">Cara bayar</span>
            <span className="font-semibold text-stone-800">
              {receipt.method === 'qris' ? 'QRIS' : 'Tunai'}
            </span>
          </div>

          {receipt.note && (
            <div className="flex justify-between gap-2">
              <span className="text-stone-500">Catatan</span>
              <span className="text-stone-800 text-right">{receipt.note}</span>
            </div>
          )}

          <div className="border-t border-dashed border-stone-300 pt-3 space-y-1.5">
            <div className="flex justify-between items-baseline text-base font-extrabold text-emerald-800 tabular-nums">
              <span>Dibayar</span>
              <span>{formatRupiah(receipt.amount)}</span>
            </div>

            {typeof receipt.remainingAfter === 'number' && (
              <div className="flex justify-between items-baseline text-sm font-bold text-stone-900 tabular-nums">
                <span>Sisa kasbon</span>
                <span>
                  {receipt.remainingAfter === 0
                    ? 'Lunas (Rp 0)'
                    : formatRupiah(receipt.remainingAfter)}
                </span>
              </div>
            )}
          </div>
        </div>
      )}

      <div className="border-t border-dashed border-stone-300 pt-3 text-center">
        <p className="text-xs text-stone-500">
          {receipt.kind === 'kasbon_payment'
            ? 'Terima kasih, pembayaran kasbon sudah dicatat.'
            : `Terima kasih sudah belanja di ${safeStore}!`}
        </p>
      </div>
    </div>
  );
}

export function ReceiptPrintModal({ receipt, storeName, onClose }: ReceiptPrintModalProps) {
  const printer = useBluetoothPrinter();

  useEffect(() => {
    if (receipt) {
      printer.clearMessages();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [receipt]);

  if (!receipt) return null;

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 dark:bg-black/75 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="receipt-modal-title"
    >
      <div className="w-full sm:max-w-md max-h-[92vh] flex flex-col bg-stone-50 dark:bg-stone-950 rounded-t-3xl sm:rounded-2xl shadow-xl border border-stone-200 dark:border-stone-800 overflow-hidden">
        <div className="sm:hidden w-10 h-1.5 bg-stone-300 dark:bg-stone-700 rounded-full mx-auto mt-3 shrink-0" />
        <div className="bg-white dark:bg-stone-900 flex items-center justify-between px-5 py-3.5 border-b border-stone-200 dark:border-stone-800 shrink-0">
          <h2 id="receipt-modal-title" className="text-base font-bold text-stone-900 dark:text-stone-100">
            Pratinjau Bukti Pembayaran
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-stone-500 dark:text-stone-400 hover:bg-stone-100 dark:hover:bg-stone-800"
            aria-label="Tutup"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 space-y-3 overflow-y-auto">
          <div className="rounded-2xl border border-stone-200 dark:border-stone-700 bg-white overflow-hidden shadow-xs">
            <ReceiptContent receipt={receipt} storeName={storeName} />
          </div>

          {/* KONEKSI PRINTER THERMAL BLUETOOTH */}
          <div className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Bluetooth
                  className={`w-4 h-4 shrink-0 ${
                    printer.connected
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : 'text-stone-500 dark:text-stone-400'
                  }`}
                />
                <span className="text-xs font-bold text-stone-800 dark:text-stone-200 truncate">
                  {printer.connected
                    ? `Terhubung: ${printer.deviceName}`
                    : 'Printer Thermal Bluetooth'}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-1 p-0.5 bg-stone-100 dark:bg-stone-800 rounded-lg shrink-0">
                {(['58mm', '80mm'] as const).map((size) => (
                  <button
                    key={size}
                    type="button"
                    onClick={() => printer.changePaperWidth(size)}
                    className={`min-h-[30px] px-2.5 rounded-md text-xs font-bold transition-colors ${
                      printer.paperWidth === size
                        ? 'bg-white dark:bg-stone-700 text-stone-900 dark:text-stone-100 shadow-xs'
                        : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-200'
                    }`}
                  >
                    {size}
                  </button>
                ))}
              </div>
            </div>

            {!printer.supported ? (
              <p className="text-xs text-stone-500 dark:text-stone-400 leading-relaxed">
                Koneksi Bluetooth langsung tersedia di <strong>Google Chrome (Android / Laptop)</strong>. Di perangkat ini tetap bisa pakai tombol <strong>Print HP / PDF</strong>.
              </p>
            ) : printer.connected ? (
              <div className="flex items-center justify-between gap-2 text-xs text-stone-600 dark:text-stone-400">
                <span>Siap cetak langsung ke kertas {printer.paperWidth}.</span>
                <button
                  type="button"
                  onClick={printer.disconnect}
                  className="text-xs font-semibold text-red-700 dark:text-red-400 hover:text-red-800 dark:hover:text-red-300 px-2 py-1"
                >
                  Putuskan
                </button>
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs text-stone-500 dark:text-stone-400">
                  {printer.lastDeviceName
                    ? `Terakhir: ${printer.lastDeviceName}`
                    : 'Nyalakan Bluetooth printer lalu hubungkan.'}
                </span>
                <button
                  type="button"
                  disabled={printer.busy}
                  onClick={() => printer.connect()}
                  className="min-h-[36px] px-3 rounded-lg border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 text-stone-800 dark:text-stone-100 text-xs font-bold hover:bg-stone-100 dark:hover:bg-stone-700 disabled:opacity-60"
                >
                  {printer.busy ? 'Menghubungkan...' : 'Hubungkan Printer'}
                </button>
              </div>
            )}

            {printer.error && (
              <p className="text-xs font-semibold text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 rounded-xl px-3 py-2">
                {printer.error}
              </p>
            )}
            {printer.statusMsg && !printer.error && (
              <p className="text-xs font-semibold text-emerald-800 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 rounded-xl px-3 py-2 flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{printer.statusMsg}</span>
              </p>
            )}
          </div>
        </div>

        <div className="bg-white dark:bg-stone-900 p-4 border-t border-stone-200 dark:border-stone-800 flex flex-wrap gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => window.print()}
            className="min-h-[48px] px-4 rounded-xl border border-stone-300 dark:border-stone-700 text-stone-800 dark:text-stone-100 font-semibold text-sm hover:bg-stone-50 dark:hover:bg-stone-800 inline-flex items-center justify-center gap-2"
          >
            <Printer className="w-4 h-4" />
            <span>Print HP / PDF</span>
          </button>

          {printer.supported && (
            <button
              type="button"
              disabled={printer.busy}
              onClick={() => printer.printReceipt(receipt, storeName)}
              className="flex-1 min-h-[48px] px-4 rounded-xl bg-emerald-700 text-white font-bold text-sm sm:text-base hover:bg-emerald-800 active:scale-[0.99] transition-all flex items-center justify-center gap-2 disabled:opacity-60"
            >
              <Bluetooth className="w-5 h-5 shrink-0" />
              <span>{printer.busy ? 'Mencetak...' : 'Cetak Bluetooth'}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
