import { QrCode, X } from 'lucide-react';
import { formatRupiah } from '../utils/format';

interface QrisPreviewModalProps {
  isOpen: boolean;
  storeName: string;
  qrisImageDataUrl?: string;
  amount?: number;
  onClose: () => void;
}

export function QrisPreviewModal({
  isOpen,
  storeName,
  qrisImageDataUrl,
  amount,
  onClose,
}: QrisPreviewModalProps) {
  if (!isOpen || !qrisImageDataUrl) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 dark:bg-black/80 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="qris-preview-title"
    >
      <div className="w-full max-w-sm bg-white dark:bg-stone-900 rounded-3xl shadow-2xl border border-stone-200 dark:border-stone-800 overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-stone-100 dark:border-stone-800">
          <div className="flex items-center gap-2 min-w-0">
            <QrCode className="w-5 h-5 text-emerald-700 dark:text-emerald-400 shrink-0" />
            <h2 id="qris-preview-title" className="text-base font-bold text-stone-900 dark:text-stone-100 truncate">
              Scan QRIS · {storeName}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-stone-500 dark:text-stone-400 hover:bg-stone-100 dark:hover:bg-stone-800"
            aria-label="Tutup"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-center">
          {typeof amount === 'number' && amount > 0 && (
            <div className="py-2.5 px-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800">
              <p className="text-xs font-semibold text-emerald-900 dark:text-emerald-300">
                Total yang harus dibayar
              </p>
              <p className="text-2xl font-extrabold text-emerald-800 dark:text-emerald-200 tabular-nums mt-0.5">
                {formatRupiah(amount)}
              </p>
            </div>
          )}

          {/* Pertahankan latar putih agar kode QR selalu mudah dipindai kamera */}
          <div className="rounded-2xl border border-stone-200 dark:border-stone-700 bg-white p-2.5 flex items-center justify-center">
            <img
              src={qrisImageDataUrl}
              alt={`Kode QRIS ${storeName}`}
              referrerPolicy="no-referrer"
              className="max-h-[55vh] w-auto mx-auto rounded-xl object-contain"
            />
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-full min-h-[48px] rounded-xl bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900 font-bold text-base hover:bg-stone-800 dark:hover:bg-stone-200"
          >
            Tutup Layar QRIS
          </button>
        </div>
      </div>
    </div>
  );
}
