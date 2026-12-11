import { useState } from 'react';
import { Download, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  showFallbackInfo?: boolean;
}

export function PWAInstallButton({ showFallbackInfo = false }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className="w-full min-h-[48px] px-4 py-2.5 rounded-xl bg-[#48164B] text-white font-semibold text-sm hover:opacity-95 active:scale-[0.99] transition-all flex items-center justify-center gap-2"
      >
        <Download className="w-4 h-4 shrink-0" />
        <span>Pasang Toko Ku di Layar Utama HP</span>
      </button>
    );
  }

  if (isIOS || showFallbackInfo) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowGuide(true)}
          className="w-full min-h-[48px] px-4 py-2.5 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 text-stone-800 dark:text-stone-100 font-semibold text-sm hover:bg-stone-50 dark:hover:bg-stone-800 transition-colors flex items-center justify-center gap-2"
        >
          <Smartphone className="w-4 h-4 text-[#48164B] dark:text-purple-300 shrink-0" />
          <span>{isIOS ? 'Cara Pasang di iPhone / iPad' : 'Cara Pasang di HP (Offline)'}</span>
        </button>

        {showGuide && (
          <div
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 dark:bg-black/75 backdrop-blur-xs p-0 sm:p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="pwa-guide-title"
          >
            <div className="w-full sm:max-w-md bg-white dark:bg-stone-900 rounded-t-3xl sm:rounded-2xl shadow-xl border border-stone-200 dark:border-stone-800 overflow-hidden">
              <div className="sm:hidden w-10 h-1.5 bg-stone-300 dark:bg-stone-700 rounded-full mx-auto mt-3" />
              <div className="flex items-center justify-between px-5 py-4 border-b border-stone-100 dark:border-stone-800">
                <h3 id="pwa-guide-title" className="text-lg font-bold text-stone-900 dark:text-stone-100">
                  Pasang Toko Ku di HP
                </h3>
                <button
                  type="button"
                  onClick={() => setShowGuide(false)}
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-stone-500 dark:text-stone-400 hover:bg-stone-100 dark:hover:bg-stone-800"
                  aria-label="Tutup"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="p-5 space-y-3 text-sm text-stone-700 dark:text-stone-300 leading-relaxed">
                {isIOS ? (
                  <>
                    <p>
                      1. Buka aplikasi ini di browser <strong>Safari</strong>.
                    </p>
                    <p>
                      2. Ketuk ikon <strong>Bagikan (Share)</strong> di bagian bawah layar.
                    </p>
                    <p>
                      3. Gulir ke bawah lalu pilih{' '}
                      <strong>Tambah ke Layar Utama (Add to Home Screen)</strong>.
                    </p>
                  </>
                ) : (
                  <>
                    <p>
                      1. Buka tautan aplikasi ini di <strong>Google Chrome</strong> (langsung di
                      tab browser, bukan di dalam preview).
                    </p>
                    <p>
                      2. Ketuk menu titik tiga <strong>(⋮)</strong> di pojok kanan atas Chrome.
                    </p>
                    <p>
                      3. Pilih <strong>Tambahkan ke layar utama</strong> atau{' '}
                      <strong>Install aplikasi</strong>.
                    </p>
                  </>
                )}
                <p className="text-xs text-stone-500 dark:text-stone-400 pt-1">
                  Setelah terpasang, Toko Ku bisa dibuka langsung dari ikon di layar HP dan tetap
                  berjalan walau internet mati (offline).
                </p>
                <button
                  type="button"
                  onClick={() => setShowGuide(false)}
                  className="w-full min-h-[48px] mt-2 rounded-xl bg-emerald-700 text-white font-semibold text-base hover:bg-emerald-800"
                >
                  Mengerti
                </button>
              </div>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}
