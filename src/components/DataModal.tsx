import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bluetooth,
  CheckCircle2,
  Download,
  ImagePlus,
  Monitor,
  Moon,
  QrCode,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Sun,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useBluetoothPrinter } from '../hooks/useBluetoothPrinter';
import { ThemePreference } from '../hooks/useTheme';
import { StoreState } from '../types';
import { getLocalDateKey } from '../utils/format';
import { compressQrisImage } from '../utils/imageCompress';
import { createBackupPayload, parseBackupFile } from '../utils/storage';
import { PWAInstallButton } from './PWAInstallButton';

interface DataModalProps {
  isOpen: boolean;
  storeName: string;
  qrisImageDataUrl?: string;
  store: StoreState;
  themePreference: ThemePreference;
  onChangeTheme: (pref: ThemePreference) => void;
  onClose: () => void;
  onUpdateStoreName: (name: string) => void;
  onUpdateQrisImage: (dataUrl?: string) => void;
  onRestore: (newState: StoreState) => void;
  onLoadSample: () => void;
  onClearAll: () => void;
}

export function DataModal({
  isOpen,
  storeName,
  qrisImageDataUrl,
  store,
  themePreference,
  onChangeTheme,
  onClose,
  onUpdateStoreName,
  onUpdateQrisImage,
  onRestore,
  onLoadSample,
  onClearAll,
}: DataModalProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const qrisInputRef = useRef<HTMLInputElement | null>(null);
  const [nameInput, setNameInput] = useState(storeName);
  const [uploadingQris, setUploadingQris] = useState(false);
  const [pendingRestore, setPendingRestore] = useState<StoreState | null>(null);
  const [confirmSample, setConfirmSample] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const printer = useBluetoothPrinter();

  useEffect(() => {
    if (isOpen) {
      setNameInput(storeName);
      setFeedback(null);
      setConfirmSample(false);
      setConfirmClear(false);
      setPendingRestore(null);
      printer.clearMessages();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, storeName]);

  if (!isOpen) return null;

  const hasAnyData =
    store.products.length > 0 ||
    store.customers.length > 0 ||
    store.transactions.length > 0 ||
    store.kasbonPayments.length > 0;

  async function handleQrisFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadingQris(true);
    setFeedback(null);
    try {
      const compressed = await compressQrisImage(file);
      onUpdateQrisImage(compressed);
      setFeedback({
        type: 'ok',
        text: 'Foto QRIS toko berhasil disimpan! Sekarang otomatis muncul saat pilih bayar QRIS di Kasir.',
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Foto QRIS gagal diproses.',
      });
    } finally {
      setUploadingQris(false);
    }
  }

  function handleDownloadBackup() {
    const payload = createBackupPayload(store);
    const json = JSON.stringify(payload, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `tokoku-backup-${getLocalDateKey()}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    setFeedback({ type: 'ok', text: 'File backup JSON berhasil diunduh. Simpan di tempat aman ya!' });
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = parseBackupFile(String(reader.result || ''));
        setPendingRestore(parsed);
        setFeedback(null);
      } catch (err) {
        setFeedback({
          type: 'err',
          text: err instanceof Error ? err.message : 'File tidak bisa dibaca.',
        });
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  }

  function handleConfirmRestore() {
    if (!pendingRestore) return;
    onRestore(pendingRestore);
    setPendingRestore(null);
    setFeedback({ type: 'ok', text: 'Data berhasil dipulihkan dari file backup.' });
  }

  function handleSampleClick() {
    if (hasAnyData && !confirmSample) {
      setConfirmSample(true);
      setConfirmClear(false);
      return;
    }
    onLoadSample();
    setConfirmSample(false);
    setFeedback({ type: 'ok', text: 'Contoh data warung sudah diisi.' });
  }

  function handleClearClick() {
    if (!confirmClear) {
      setConfirmClear(true);
      setConfirmSample(false);
      return;
    }
    onClearAll();
    setConfirmClear(false);
    setFeedback({ type: 'ok', text: 'Semua data sudah dihapus. Sekarang mulai dari kosong.' });
  }

  async function handleForceUpdateApp() {
    if (!navigator.onLine) {
      setFeedback({
        type: 'err',
        text: 'Hubungkan ke internet dulu untuk mengecek versi aplikasi terbaru.',
      });
      return;
    }
    try {
      if ('caches' in window) {
        const names = await caches.keys();
        await Promise.all(names.map((n) => caches.delete(n)));
      }
      if ('serviceWorker' in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map((r) => r.update()));
      }
      window.location.reload();
    } catch {
      window.location.reload();
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 dark:bg-black/75 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="data-modal-title"
    >
      <div className="w-full sm:max-w-lg max-h-[90vh] flex flex-col bg-white dark:bg-stone-900 rounded-t-3xl sm:rounded-2xl shadow-xl border border-stone-200 dark:border-stone-800 overflow-hidden">
        <div className="sm:hidden w-10 h-1.5 bg-stone-300 dark:bg-stone-700 rounded-full mx-auto mt-3 shrink-0" />
        <div className="flex items-center justify-between px-5 py-4 border-b border-stone-100 dark:border-stone-800 shrink-0">
          <div>
            <h2 id="data-modal-title" className="text-lg font-bold text-stone-900 dark:text-stone-100">
              Data &amp; Backup Toko Ku
            </h2>
            <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
              Semua catatan tersimpan langsung di HP/browser ini, tanpa login.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-stone-500 dark:text-stone-400 hover:bg-stone-100 dark:hover:bg-stone-800 hover:text-stone-800 dark:hover:text-stone-200 transition-colors"
            aria-label="Tutup"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4 overflow-y-auto">
          {feedback && (
            <div
              className={`p-3.5 rounded-xl border text-sm font-medium flex items-start gap-2.5 ${
                feedback.type === 'ok'
                  ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200'
                  : 'bg-red-50 dark:bg-red-950/50 border-red-200 dark:border-red-900 text-red-800 dark:text-red-300'
              }`}
            >
              {feedback.type === 'ok' ? (
                <CheckCircle2 className="w-5 h-5 shrink-0 text-emerald-700 dark:text-emerald-400 mt-0.5" />
              ) : (
                <AlertTriangle className="w-5 h-5 shrink-0 text-red-600 dark:text-red-400 mt-0.5" />
              )}
              <span>{feedback.text}</span>
            </div>
          )}

          {/* Nama Warung / Toko Sendiri */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const clean = nameInput.trim() || 'Toko Ku';
              onUpdateStoreName(clean);
              setNameInput(clean);
              setFeedback({
                type: 'ok',
                text: `Nama warung diubah menjadi "${clean}". Akan otomatis tampil di struk, PDF rekap, dan pesan tagihan.`,
              });
            }}
            className="space-y-1.5"
          >
            <label
              htmlFor="custom-store-name"
              className="block text-xs font-semibold text-stone-600 dark:text-stone-400"
            >
              Nama Warung / Toko Anda (muncul di struk, PDF, &amp; pesan WA)
            </label>
            <div className="flex gap-2">
              <input
                id="custom-store-name"
                type="text"
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                placeholder="Contoh: Warung Berkah"
                className="flex-1 min-h-[46px] px-3.5 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-sm font-bold text-stone-900 dark:text-stone-100 placeholder:text-stone-400 dark:placeholder:text-stone-500 focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
              <button
                type="submit"
                className="min-h-[46px] px-4 rounded-xl bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900 text-sm font-semibold hover:bg-stone-800 dark:hover:bg-stone-200 whitespace-nowrap"
              >
                Simpan Nama
              </button>
            </div>
          </form>

          {/* Tema Tampilan (Ikut HP / Terang / Gelap) */}
          <div className="p-4 rounded-2xl border border-stone-200 dark:border-stone-800 bg-stone-50/70 dark:bg-stone-800/50 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-sm font-bold text-stone-900 dark:text-stone-100">
                  Tema Tampilan
                </p>
                <p className="text-xs text-stone-500 dark:text-stone-400">
                  Bawaan ikut tema HP, bisa diubah kapan saja.
                </p>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-1.5 p-1 bg-stone-200/70 dark:bg-stone-900 rounded-xl">
              {(
                [
                  { id: 'system', label: 'Ikut HP', Icon: Monitor },
                  { id: 'light', label: 'Terang', Icon: Sun },
                  { id: 'dark', label: 'Gelap', Icon: Moon },
                ] as const
              ).map(({ id, label, Icon }) => {
                const active = themePreference === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => onChangeTheme(id)}
                    className={`min-h-[38px] px-2.5 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-white dark:bg-stone-700 text-stone-900 dark:text-stone-100 shadow-xs'
                        : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-200'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Gambar QRIS Toko */}
          <div className="p-4 rounded-2xl border border-stone-200 dark:border-stone-800 bg-stone-50/70 dark:bg-stone-800/50 space-y-3">
            <div className="flex items-center gap-2">
              <QrCode className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
              <span className="text-sm font-bold text-stone-900 dark:text-stone-100">
                Gambar QRIS Toko (Tampil di Kasir)
              </span>
            </div>

            <input
              ref={qrisInputRef}
              type="file"
              accept="image/*"
              onChange={handleQrisFileChange}
              className="hidden"
            />

            <div className="flex items-center gap-3.5">
              <div className="w-16 h-16 rounded-xl border border-stone-200 dark:border-stone-700 bg-white flex items-center justify-center overflow-hidden shrink-0">
                {qrisImageDataUrl ? (
                  <img
                    src={qrisImageDataUrl}
                    alt="QRIS Toko"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-contain p-1"
                  />
                ) : (
                  <QrCode className="w-7 h-7 text-stone-300" />
                )}
              </div>

              <div className="flex-1 space-y-2">
                <p className="text-xs text-stone-600 dark:text-stone-300 leading-relaxed">
                  {qrisImageDataUrl
                    ? 'QRIS sudah tersimpan dan siap discan pembeli di Kasir.'
                    : 'Unggah foto/screenshot kode QRIS toko sekali di sini agar muncul saat bayar QRIS.'}
                </p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={uploadingQris}
                    onClick={() => qrisInputRef.current?.click()}
                    className="min-h-[38px] px-3 rounded-xl border border-stone-300 dark:border-stone-600 bg-white dark:bg-stone-800 text-stone-800 dark:text-stone-100 text-xs font-semibold hover:bg-stone-100 dark:hover:bg-stone-700 inline-flex items-center gap-1.5 disabled:opacity-60"
                  >
                    <ImagePlus className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
                    <span>
                      {uploadingQris
                        ? 'Memproses...'
                        : qrisImageDataUrl
                          ? 'Ganti Gambar QRIS'
                          : 'Unggah Foto QRIS'}
                    </span>
                  </button>
                  {qrisImageDataUrl && (
                    <button
                      type="button"
                      onClick={() => {
                        onUpdateQrisImage(undefined);
                        setFeedback({ type: 'ok', text: 'Gambar QRIS toko sudah dihapus.' });
                      }}
                      className="min-h-[38px] px-3 rounded-xl border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/50 text-red-700 dark:text-red-300 text-xs font-semibold hover:bg-red-100 dark:hover:bg-red-900/60 inline-flex items-center gap-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Hapus</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Ringkasan data tersimpan */}
          <div className="px-4 py-3 rounded-xl bg-stone-50 dark:bg-stone-800/60 border border-stone-200/80 dark:border-stone-800 text-sm text-stone-700 dark:text-stone-300 flex flex-wrap gap-x-3 gap-y-1">
            <span>
              <strong className="tabular-nums text-stone-900 dark:text-stone-100">
                {store.products.length}
              </strong>{' '}
              produk
            </span>
            <span aria-hidden="true">·</span>
            <span>
              <strong className="tabular-nums text-stone-900 dark:text-stone-100">
                {store.customers.length}
              </strong>{' '}
              pelanggan
            </span>
            <span aria-hidden="true">·</span>
            <span>
              <strong className="tabular-nums text-stone-900 dark:text-stone-100">
                {store.transactions.length}
              </strong>{' '}
              transaksi
            </span>
          </div>

          {/* Pasang di HP */}
          <PWAInstallButton showFallbackInfo />

          {/* Pengaturan Printer Bluetooth Thermal */}
          <div className="p-4 rounded-2xl border border-stone-200 dark:border-stone-800 bg-stone-50/70 dark:bg-stone-800/50 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Bluetooth
                  className={`w-4 h-4 shrink-0 ${
                    printer.connected
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : 'text-stone-600 dark:text-stone-400'
                  }`}
                />
                <span className="text-sm font-bold text-stone-900 dark:text-stone-100 truncate">
                  Printer Thermal Bluetooth
                </span>
              </div>

              <div className="grid grid-cols-2 gap-1 p-0.5 bg-stone-200/80 dark:bg-stone-900 rounded-lg shrink-0">
                {(['58mm', '80mm'] as const).map((size) => (
                  <button
                    key={size}
                    type="button"
                    onClick={() => printer.changePaperWidth(size)}
                    className={`min-h-[32px] px-2.5 rounded-md text-xs font-bold transition-colors ${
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
              <p className="text-xs text-stone-600 dark:text-stone-400 leading-relaxed">
                Koneksi printer Bluetooth langsung mendukung browser{' '}
                <strong>Google Chrome di HP Android / Laptop</strong>. Pastikan Bluetooth &amp;
                GPS/Lokasi aktif saat menghubungkan.
              </p>
            ) : (
              <>
                <p className="text-xs text-stone-600 dark:text-stone-400">
                  {printer.connected
                    ? `Terhubung ke: ${printer.deviceName} (kertas ${printer.paperWidth})`
                    : printer.lastDeviceName
                      ? `Belum terhubung. Printer terakhir: ${printer.lastDeviceName}`
                      : 'Nyalakan printer thermal Bluetooth Anda lalu ketuk Hubungkan.'}
                </p>

                <div className="flex flex-wrap gap-2">
                  {printer.connected ? (
                    <>
                      <button
                        type="button"
                        disabled={printer.busy}
                        onClick={() => printer.printTest(storeName)}
                        className="flex-1 min-h-[44px] px-3.5 rounded-xl bg-emerald-700 text-white text-sm font-semibold hover:bg-emerald-800 disabled:opacity-60"
                      >
                        {printer.busy ? 'Mengirim...' : 'Tes Print Struk'}
                      </button>
                      <button
                        type="button"
                        onClick={printer.disconnect}
                        className="min-h-[44px] px-3.5 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-red-700 dark:text-red-400 text-sm font-semibold hover:bg-red-50 dark:hover:bg-red-950/40"
                      >
                        Putus
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      disabled={printer.busy}
                      onClick={() => printer.connect()}
                      className="w-full min-h-[44px] px-4 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100 text-sm font-semibold hover:bg-stone-100 dark:hover:bg-stone-700 disabled:opacity-60 inline-flex items-center justify-center gap-2"
                    >
                      <Bluetooth className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
                      <span>
                        {printer.busy ? 'Mencari Printer...' : 'Hubungkan Printer Bluetooth'}
                      </span>
                    </button>
                  )}
                </div>

                {printer.error && (
                  <p className="text-xs font-semibold text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 rounded-xl px-3 py-2">
                    {printer.error}
                  </p>
                )}
                {printer.statusMsg && !printer.error && (
                  <p className="text-xs font-semibold text-emerald-800 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 rounded-xl px-3 py-2">
                    {printer.statusMsg}
                  </p>
                )}
              </>
            )}
          </div>

          {/* Backup & Pulihkan */}
          <div className="space-y-2.5">
            <button
              type="button"
              onClick={handleDownloadBackup}
              className="w-full min-h-[52px] px-4 py-3 rounded-xl bg-emerald-700 text-white font-semibold text-base hover:bg-emerald-800 active:scale-[0.99] transition-all flex items-center justify-center gap-2.5"
            >
              <Download className="w-5 h-5 shrink-0" />
              <span>Backup Data (Unduh File JSON)</span>
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              onChange={handleFileChange}
              className="hidden"
            />

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="w-full min-h-[52px] px-4 py-3 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-800 dark:text-stone-100 font-semibold text-base hover:bg-stone-50 dark:hover:bg-stone-700 active:scale-[0.99] transition-all flex items-center justify-center gap-2.5"
            >
              <Upload className="w-5 h-5 shrink-0 text-stone-600 dark:text-stone-400" />
              <span>Pulihkan Data (Unggah File JSON)</span>
            </button>
          </div>

          {pendingRestore && (
            <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 space-y-3">
              <p className="text-sm font-semibold text-amber-950 dark:text-amber-100">
                File siap dipulihkan: {pendingRestore.products.length} produk,{' '}
                {pendingRestore.customers.length} pelanggan, {pendingRestore.transactions.length}{' '}
                transaksi.
              </p>
              <p className="text-xs text-amber-900 dark:text-amber-200">
                Data yang ada di HP/browser sekarang akan diganti dengan isi file backup ini.
              </p>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setPendingRestore(null)}
                  className="flex-1 min-h-[44px] rounded-xl border border-amber-300 dark:border-amber-700 bg-white dark:bg-stone-900 text-stone-700 dark:text-stone-200 font-semibold text-sm"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={handleConfirmRestore}
                  className="flex-1 min-h-[44px] rounded-xl bg-amber-700 text-white font-semibold text-sm hover:bg-amber-800"
                >
                  Ya, Pulihkan
                </button>
              </div>
            </div>
          )}

          <div className="border-t border-stone-200 dark:border-stone-800 pt-4 space-y-2.5">
            <button
              type="button"
              onClick={handleForceUpdateApp}
              className="w-full min-h-[48px] px-4 py-2.5 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-800 dark:text-stone-100 font-semibold text-sm hover:bg-stone-50 dark:hover:bg-stone-700 transition-colors flex items-center justify-center gap-2"
            >
              <RefreshCw className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
              <span>Perbarui Versi Aplikasi (Tanpa Hapus Data)</span>
            </button>

            <button
              type="button"
              onClick={handleSampleClick}
              className="w-full min-h-[48px] px-4 py-2.5 rounded-xl border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-800/80 text-stone-800 dark:text-stone-100 font-semibold text-sm hover:bg-stone-100 dark:hover:bg-stone-700 transition-colors flex items-center justify-center gap-2"
            >
              <Sparkles className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
              <span>Isi contoh data</span>
            </button>

            {confirmSample && (
              <div className="p-3.5 rounded-xl bg-stone-100 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 space-y-2.5">
                <p className="text-sm text-stone-800 dark:text-stone-200 font-medium">
                  Data yang ada sekarang akan diganti dengan contoh data warung. Lanjut?
                </p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmSample(false)}
                    className="flex-1 min-h-[44px] rounded-xl border border-stone-300 dark:border-stone-600 bg-white dark:bg-stone-900 text-stone-700 dark:text-stone-200 font-semibold text-sm"
                  >
                    Batal
                  </button>
                  <button
                    type="button"
                    onClick={handleSampleClick}
                    className="flex-1 min-h-[44px] rounded-xl bg-emerald-700 text-white font-semibold text-sm flex items-center justify-center gap-1.5"
                  >
                    <RotateCcw className="w-4 h-4" />
                    <span>Ya, Isi Contoh</span>
                  </button>
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={handleClearClick}
              className="w-full min-h-[48px] px-4 py-2.5 rounded-xl border border-red-200 dark:border-red-900 bg-red-50/70 dark:bg-red-950/40 text-red-700 dark:text-red-300 font-semibold text-sm hover:bg-red-100/70 dark:hover:bg-red-950/60 transition-colors flex items-center justify-center gap-2"
            >
              <Trash2 className="w-4 h-4 shrink-0" />
              <span>Hapus semua data</span>
            </button>

            {confirmClear && (
              <div className="p-4 rounded-xl bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-900 space-y-3">
                <p className="text-sm font-bold text-red-900 dark:text-red-200">
                  Yakin ingin hapus semua data?
                </p>
                <p className="text-xs text-red-800 dark:text-red-300">
                  Semua produk, pelanggan, riwayat transaksi, dan catatan kasbon akan dikosongkan.
                  Sebaiknya unduh backup dulu kalau masih dipakai.
                </p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmClear(false)}
                    className="flex-1 min-h-[44px] rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 text-stone-700 dark:text-stone-200 font-semibold text-sm"
                  >
                    Batal
                  </button>
                  <button
                    type="button"
                    onClick={handleClearClick}
                    className="flex-1 min-h-[44px] rounded-xl bg-red-700 text-white font-semibold text-sm hover:bg-red-800"
                  >
                    Ya, Hapus Semua
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
