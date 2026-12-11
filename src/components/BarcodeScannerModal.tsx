import React, { useEffect, useId, useRef, useState } from 'react';
import { Html5Qrcode, Html5QrcodeSupportedFormats } from 'html5-qrcode';
import { AlertTriangle, Camera, Keyboard, X } from 'lucide-react';

interface BarcodeScannerModalProps {
  isOpen: boolean;
  title?: string;
  subtitle?: string;
  onClose: () => void;
  onDetected: (code: string) => void;
}

const SUPPORTED_FORMATS = [
  Html5QrcodeSupportedFormats.EAN_13,
  Html5QrcodeSupportedFormats.EAN_8,
  Html5QrcodeSupportedFormats.UPC_A,
  Html5QrcodeSupportedFormats.UPC_E,
  Html5QrcodeSupportedFormats.CODE_128,
  Html5QrcodeSupportedFormats.CODE_39,
  Html5QrcodeSupportedFormats.ITF,
  Html5QrcodeSupportedFormats.QR_CODE,
];

function playBeep() {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = 920;
    gain.gain.value = 0.08;
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    setTimeout(() => {
      osc.stop();
      ctx.close().catch(() => {});
    }, 90);
  } catch {
    // Ignore audio errors
  }
}

export function BarcodeScannerModal({
  isOpen,
  title = 'Scan Barcode Produk',
  subtitle = 'Arahkan kamera ke barcode kemasan barang.',
  onClose,
  onDetected,
}: BarcodeScannerModalProps) {
  const rawId = useId();
  const containerId = `qr-reader-${rawId.replace(/[^a-zA-Z0-9]/g, '')}`;
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const handledRef = useRef(false);

  const [cameraError, setCameraError] = useState<string | null>(null);
  const [starting, setStarting] = useState(true);
  const [manualCode, setManualCode] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    handledRef.current = false;
    setCameraError(null);
    setStarting(true);
    setManualCode('');

    let cancelled = false;
    const html5QrCode = new Html5Qrcode(containerId, {
      formatsToSupport: SUPPORTED_FORMATS,
      verbose: false,
    });
    scannerRef.current = html5QrCode;

    const startCamera = async () => {
      try {
        await html5QrCode.start(
          { facingMode: 'environment' },
          {
            fps: 10,
            qrbox: { width: 250, height: 130 },
            aspectRatio: 1.5,
          },
          (decodedText) => {
            if (handledRef.current || cancelled) return;
            const cleaned = decodedText.trim();
            if (!cleaned) return;
            handledRef.current = true;
            playBeep();
            html5QrCode
              .stop()
              .catch(() => {})
              .finally(() => {
                onDetected(cleaned);
              });
          },
          () => {
            // Ignore per-frame decode misses
          }
        );
        if (!cancelled) {
          setStarting(false);
        }
      } catch {
        if (!cancelled) {
          setStarting(false);
          setCameraError(
            'Kamera tidak bisa dibuka di sini. Pastikan izin kamera diizinkan (atau buka di HP langsung), atau ketik/scan pakai alat scanner di bawah.'
          );
        }
      }
    };

    startCamera();

    return () => {
      cancelled = true;
      const instance = scannerRef.current;
      scannerRef.current = null;
      if (instance) {
        if (instance.isScanning) {
          instance
            .stop()
            .then(() => instance.clear())
            .catch(() => {});
        } else {
          try {
            instance.clear();
          } catch {
            // Ignore cleanup errors
          }
        }
      }
    };
  }, [isOpen, containerId, onDetected]);

  if (!isOpen) return null;

  function handleManualSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = manualCode.trim();
    if (!trimmed) return;
    onDetected(trimmed);
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 dark:bg-black/80 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="barcode-modal-title"
    >
      <div className="w-full sm:max-w-md bg-white dark:bg-stone-900 rounded-t-3xl sm:rounded-2xl shadow-xl border border-stone-200 dark:border-stone-800 overflow-hidden">
        <div className="sm:hidden w-10 h-1.5 bg-stone-300 dark:bg-stone-700 rounded-full mx-auto mt-3" />
        <div className="flex items-center justify-between px-5 py-4 border-b border-stone-100 dark:border-stone-800">
          <div>
            <h2 id="barcode-modal-title" className="text-lg font-bold text-stone-900 dark:text-stone-100">
              {title}
            </h2>
            <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">{subtitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-stone-500 dark:text-stone-400 hover:bg-stone-100 dark:hover:bg-stone-800"
            aria-label="Tutup kamera"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {/* AREA KAMERA */}
          <div className="rounded-2xl overflow-hidden bg-stone-950 border border-stone-200 dark:border-stone-700 min-h-[220px] flex flex-col items-center justify-center relative">
            <div id={containerId} className="w-full" />

            {starting && !cameraError && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-white/90 text-sm bg-stone-950/90">
                <Camera className="w-7 h-7" />
                <span>Menyalakan kamera...</span>
              </div>
            )}

            {cameraError && (
              <div className="p-5 text-center space-y-2 text-stone-100">
                <AlertTriangle className="w-7 h-7 text-amber-400 mx-auto" />
                <p className="text-xs sm:text-sm leading-relaxed text-stone-200">
                  {cameraError}
                </p>
              </div>
            )}
          </div>

          {/* INPUT MANUAL / USB SCANNER */}
          <form onSubmit={handleManualSubmit} className="space-y-2">
            <label
              htmlFor="manual-barcode-input"
              className="flex items-center gap-1.5 text-xs font-semibold text-stone-600 dark:text-stone-400"
            >
              <Keyboard className="w-3.5 h-3.5" />
              <span>Atau ketik / pakai alat scanner USB di sini</span>
            </label>
            <div className="flex gap-2">
              <input
                id="manual-barcode-input"
                type="text"
                inputMode="numeric"
                value={manualCode}
                onChange={(e) => setManualCode(e.target.value)}
                placeholder="Contoh: 8992761123456"
                className="flex-1 min-h-[46px] px-3.5 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-sm font-semibold text-stone-900 dark:text-stone-100 placeholder:text-stone-400 dark:placeholder:text-stone-500 tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
              <button
                type="submit"
                disabled={!manualCode.trim()}
                className="min-h-[46px] px-4 rounded-xl bg-emerald-700 text-white text-sm font-semibold hover:bg-emerald-800 disabled:bg-stone-200 dark:disabled:bg-stone-800 disabled:text-stone-500 transition-colors whitespace-nowrap"
              >
                Pakai Kode
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
