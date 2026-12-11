import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Edit3,
  Monitor,
  Moon,
  RefreshCw,
  ShoppingCart,
  Sparkles,
  Sun,
  Wallet,
} from 'lucide-react';
import { ThemePreference } from '../hooks/useTheme';
import { Customer, KasbonPayment, Transaction } from '../types';
import { formatRupiah } from '../utils/format';
import { computeCustomerSummaries } from '../utils/kasbon';
import { PWAInstallButton } from './PWAInstallButton';

export const LOGO_SRC =
  'assets/aistudio/Gemini_Generated_Image_1gm3vy1gm3vy1gm3_04454efa.jpeg';

const REMINDERS = [
  'Sudahkah Anda sholat Wajib Tepat Waktu',
  'Ingat Berzikir Kapanpun',
  'Sodaqoh Selain Menambah Pahala Juga Menambah Rezeki',
  'Fokus pada progres, bukan validasi.',
  'Bangun pagi itu berat, tapi bangkrut lebih berat.',
  'Nilai dirimu nggak ditentukan oleh pencapaian orang lain',
  'Bersyukur membuat kita lebih mampu menghargai apa yang sudah dimiliki.',
  'Rezeki tidak pernah salah alamat, ia datang di waktu yang paling tepat.',
  'Tawakal bukan berarti diam, tapi berusaha lalu menyerahkan hasilnya kepada Allah.',
  'Semakin kamu bersyukur, semakin Allah tambahkan nikmatmu.',
  'Perbaikilah Sholatmu',
  'Saat kamu merasa tertinggal, ingatlah setiap orang punya garis waktunya sendiri.',
  'Jangan lelah berbuat baik meski tak selalu dihargai manusia.',
  'Allah tidak pernah salah memilihkan jalan untuk hamba-Nya.',
  'Jangan biarkan dunia merusak akhiratmu.',
  'Pada akhirnya, yang menenangkan hati hanyalah mengingat Allah.',
  'Jika lelah, istirahatlah sejenak dalam doa.',
  'Jangan bandingkan prosesmu dengan orang lain, Allah punya skenario berbeda.',
  'Jangan cari pengakuan manusia, cukup cari penilaian Allah.',
  'Hati yang bersyukur tak mudah kecewa.',
];

const TEN_MINUTES_MS = 10 * 60 * 1000;
const REMINDER_STORAGE_KEY = 'tokoku_reminder_state_v1';

interface ReminderState {
  index: number;
  updatedAt: number;
}

function pickRandomIndex(excludeIndex?: number): number {
  if (REMINDERS.length <= 1) return 0;
  let next = Math.floor(Math.random() * REMINDERS.length);
  while (next === excludeIndex) {
    next = Math.floor(Math.random() * REMINDERS.length);
  }
  return next;
}

function loadOrInitReminder(): ReminderState {
  const now = Date.now();
  try {
    const raw = localStorage.getItem(REMINDER_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as ReminderState;
      if (
        typeof parsed.index === 'number' &&
        parsed.index >= 0 &&
        parsed.index < REMINDERS.length &&
        typeof parsed.updatedAt === 'number'
      ) {
        if (now - parsed.updatedAt >= TEN_MINUTES_MS) {
          const rotated = { index: pickRandomIndex(parsed.index), updatedAt: now };
          localStorage.setItem(REMINDER_STORAGE_KEY, JSON.stringify(rotated));
          return rotated;
        }
        return parsed;
      }
    }
  } catch {
    // Ignore storage read errors
  }
  const initial = { index: pickRandomIndex(), updatedAt: now };
  try {
    localStorage.setItem(REMINDER_STORAGE_KEY, JSON.stringify(initial));
  } catch {
    // Ignore storage write errors
  }
  return initial;
}

interface HomeViewProps {
  storeName: string;
  customers: Customer[];
  transactions: Transaction[];
  kasbonPayments: KasbonPayment[];
  isStoreEmpty: boolean;
  themePreference: ThemePreference;
  onChangeTheme: (pref: ThemePreference) => void;
  onUpdateStoreName: (name: string) => void;
  onGoToKasir: () => void;
  onGoToKasbon: () => void;
  onLoadSample: () => void;
}

export function HomeView({
  storeName,
  customers,
  transactions,
  kasbonPayments,
  isStoreEmpty,
  themePreference,
  onChangeTheme,
  onUpdateStoreName,
  onGoToKasir,
  onGoToKasbon,
  onLoadSample,
}: HomeViewProps) {
  const [now, setNow] = useState<Date>(() => new Date());
  const [reminderState, setReminderState] = useState<ReminderState>(() =>
    loadOrInitReminder()
  );
  const [logoError, setLogoError] = useState(false);
  const [editingName, setEditingName] = useState(false);
  const [draftName, setDraftName] = useState(storeName);

  // Jam & tanggal mengikuti waktu default di HP/perangkat pengguna
  useEffect(() => {
    const clockTimer = setInterval(() => {
      setNow(new Date());
    }, 1000);
    return () => clearInterval(clockTimer);
  }, []);

  // Ganti pengingat secara acak setiap 10 menit sekali
  useEffect(() => {
    const elapsed = Date.now() - reminderState.updatedAt;
    const delayUntilNext = Math.max(1000, TEN_MINUTES_MS - elapsed);

    let intervalId: ReturnType<typeof setInterval> | null = null;

    const rotate = () => {
      setReminderState((prev) => {
        const next: ReminderState = {
          index: pickRandomIndex(prev.index),
          updatedAt: Date.now(),
        };
        try {
          localStorage.setItem(REMINDER_STORAGE_KEY, JSON.stringify(next));
        } catch {
          // Ignore storage errors
        }
        return next;
      });
    };

    const timeoutId = setTimeout(() => {
      rotate();
      intervalId = setInterval(rotate, TEN_MINUTES_MS);
    }, delayUntilNext);

    return () => {
      clearTimeout(timeoutId);
      if (intervalId) clearInterval(intervalId);
    };
  }, [reminderState.updatedAt]);

  function handleManualShuffle() {
    const next: ReminderState = {
      index: pickRandomIndex(reminderState.index),
      updatedAt: Date.now(),
    };
    setReminderState(next);
    try {
      localStorage.setItem(REMINDER_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage errors
    }
  }

  const summaries = useMemo(
    () => computeCustomerSummaries(customers, transactions, kasbonPayments),
    [customers, transactions, kasbonPayments]
  );

  const unpaidCustomers = useMemo(
    () => summaries.filter((s) => s.unpaidTotal > 0),
    [summaries]
  );

  const totalUnpaid = useMemo(
    () => unpaidCustomers.reduce((sum, s) => sum + s.unpaidTotal, 0),
    [unpaidCustomers]
  );

  const timeFormatted = now.toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });

  const dateFormatted = now.toLocaleDateString('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      {/* KARTU UTAMA: LOGO TOKO KU + JAM & TANGGAL */}
      <section className="bg-white dark:bg-stone-900 rounded-3xl border border-stone-200/90 dark:border-stone-800 overflow-hidden shadow-xs">
        <div className="bg-[#48164B] px-6 py-7 sm:py-8 flex flex-col items-center justify-center text-center">
          {!logoError ? (
            <img
              src={LOGO_SRC}
              alt="Logo Toko Ku"
              referrerPolicy="no-referrer"
              onError={() => setLogoError(true)}
              className="w-56 sm:w-64 h-28 sm:h-32 object-cover object-center rounded-2xl"
            />
          ) : (
            <div className="py-4 text-3xl font-extrabold tracking-tight text-white">
              TOKO KU
            </div>
          )}
          <p className="mt-3 text-sm sm:text-base font-medium text-white/90 tracking-tight">
            Kelola Toko Jadi Lebih Mudah dan Transparan
          </p>
        </div>

        <div className="p-6 sm:p-8 text-center space-y-4">
          <div className="space-y-1">
            {editingName ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  onUpdateStoreName(draftName.trim() || 'Toko Ku');
                  setEditingName(false);
                }}
                className="flex flex-col sm:flex-row items-center justify-center gap-2 max-w-sm mx-auto"
              >
                <input
                  type="text"
                  autoFocus
                  value={draftName}
                  onChange={(e) => setDraftName(e.target.value)}
                  placeholder="Nama warung / toko Anda"
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-center sm:text-left text-base font-bold text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                />
                <div className="flex gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setDraftName(storeName);
                      setEditingName(false);
                    }}
                    className="min-h-[44px] px-3.5 rounded-xl border border-stone-300 dark:border-stone-700 text-sm font-semibold text-stone-700 dark:text-stone-200 hover:bg-stone-50 dark:hover:bg-stone-800"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    className="min-h-[44px] px-4 rounded-xl bg-emerald-700 text-white text-sm font-semibold hover:bg-emerald-800 inline-flex items-center gap-1.5"
                  >
                    <Check className="w-4 h-4" />
                    <span>Simpan</span>
                  </button>
                </div>
              </form>
            ) : (
              <div className="inline-flex flex-wrap items-center justify-center gap-2">
                <h1 className="text-xl sm:text-2xl font-extrabold text-stone-900 dark:text-stone-100">
                  {storeName}
                </h1>
                <button
                  type="button"
                  onClick={() => {
                    setDraftName(storeName);
                    setEditingName(true);
                  }}
                  className="min-h-[36px] px-2.5 rounded-lg border border-stone-200 dark:border-stone-700 text-xs font-semibold text-stone-600 dark:text-stone-300 hover:bg-stone-50 dark:hover:bg-stone-800 hover:text-stone-900 dark:hover:text-white inline-flex items-center gap-1"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>Ganti nama warung</span>
                </button>
              </div>
            )}
          </div>

          <div className="space-y-1.5 pt-1 border-t border-stone-100 dark:border-stone-800">
            <p className="text-4xl sm:text-5xl font-extrabold tracking-tight text-stone-900 dark:text-stone-100 tabular-nums">
              {timeFormatted}
            </p>
            <p className="text-base sm:text-lg font-semibold text-stone-600 dark:text-stone-400 capitalize">
              {dateFormatted}
            </p>
          </div>
        </div>
      </section>

      {/* KARTU PENGINGAT (MUNCUL RANDOM SETIAP 10 MENIT) */}
      <section className="bg-white dark:bg-stone-900 rounded-2xl border border-stone-200/90 dark:border-stone-800 p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-emerald-800 dark:text-emerald-400">
            <Sparkles className="w-4 h-4 shrink-0" />
            <span>Pengingat Harian</span>
          </div>
          <button
            type="button"
            onClick={handleManualShuffle}
            className="min-h-[40px] px-3 rounded-xl border border-stone-200 dark:border-stone-700 text-xs font-semibold text-stone-600 dark:text-stone-300 hover:bg-stone-50 dark:hover:bg-stone-800 hover:text-stone-900 dark:hover:text-white inline-flex items-center gap-1.5 transition-colors"
            title="Ganti pengingat"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Ganti</span>
          </button>
        </div>

        <blockquote className="text-lg sm:text-xl font-bold text-stone-900 dark:text-stone-100 leading-relaxed [text-wrap:balance]">
          “{REMINDERS[reminderState.index]}”
        </blockquote>

        <p className="text-xs text-stone-500 dark:text-stone-400">
          Pengingat berganti acak otomatis setiap 10 menit sekali.
        </p>
      </section>

      {/* PINTASAN CEPAT KASIR & KASBON */}
      <section className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        <button
          type="button"
          onClick={onGoToKasir}
          className="min-h-[76px] p-5 rounded-2xl bg-emerald-700 text-white text-left hover:bg-emerald-800 active:scale-[0.99] transition-all flex items-center justify-between gap-4"
        >
          <div>
            <p className="text-lg font-extrabold">Buka Kasir</p>
            <p className="text-xs text-emerald-100 mt-0.5">
              Catat belanja Tunai, QRIS, atau Kasbon
            </p>
          </div>
          <div className="w-11 h-11 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
            <ShoppingCart className="w-5 h-5" />
          </div>
        </button>

        <button
          type="button"
          onClick={onGoToKasbon}
          className="min-h-[76px] p-5 rounded-2xl bg-white dark:bg-stone-900 border border-stone-200/90 dark:border-stone-800 text-stone-900 dark:text-stone-100 text-left hover:bg-stone-50 dark:hover:bg-stone-800/80 active:scale-[0.99] transition-all flex items-center justify-between gap-4"
        >
          <div className="min-w-0">
            <p className="text-lg font-extrabold">Lihat Kasbon</p>
            <p className="text-xs text-stone-600 dark:text-stone-400 mt-0.5 tabular-nums truncate">
              Belum dibayar: {formatRupiah(totalUnpaid)} ({unpaidCustomers.length} orang)
            </p>
          </div>
          <div className="w-11 h-11 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 flex items-center justify-center shrink-0">
            <Wallet className="w-5 h-5" />
          </div>
        </button>
      </section>

      {isStoreEmpty && (
        <section className="bg-white dark:bg-stone-900 rounded-2xl border border-stone-200/90 dark:border-stone-800 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="text-sm font-bold text-stone-900 dark:text-stone-100">
              Data toko masih kosong
            </p>
            <p className="text-xs text-stone-600 dark:text-stone-400 mt-0.5">
              Ingin langsung mencoba fitur kasir, kasbon, dan rekap dengan contoh barang?
            </p>
          </div>
          <button
            type="button"
            onClick={onLoadSample}
            className="min-h-[44px] px-4 rounded-xl bg-emerald-700 text-white text-sm font-semibold hover:bg-emerald-800 inline-flex items-center justify-center gap-2 shrink-0"
          >
            <Sparkles className="w-4 h-4" />
            <span>Isi contoh data</span>
          </button>
        </section>
      )}

      {/* OPSI TEMA TAMPILAN (OPSIONAL — DEFAULT IKUT PENGATURAN HP) */}
      <section className="bg-white dark:bg-stone-900 rounded-2xl border border-stone-200/90 dark:border-stone-800 p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <p className="text-sm font-bold text-stone-900 dark:text-stone-100">Tampilan Layar</p>
          <p className="text-xs text-stone-500 dark:text-stone-400">
            Otomatis mengikuti tema HP Anda, atau pilih manual sesuai kenyamanan.
          </p>
        </div>
        <div className="grid grid-cols-3 gap-1 p-1 bg-stone-100 dark:bg-stone-800 rounded-xl shrink-0">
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
                className={`min-h-[38px] px-3 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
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
      </section>

      <PWAInstallButton />
    </div>
  );
}
