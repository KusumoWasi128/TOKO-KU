import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { Customer } from '../types';
import { formatRupiah, parseDigits } from '../utils/format';

interface CustomerFormModalProps {
  isOpen: boolean;
  initialCustomer?: Customer | null;
  onClose: () => void;
  onSave: (data: { nickname: string; whatsapp?: string; creditLimit?: number }) => void;
}

export function CustomerFormModal({
  isOpen,
  initialCustomer,
  onClose,
  onSave,
}: CustomerFormModalProps) {
  const [nickname, setNickname] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [creditLimitInput, setCreditLimitInput] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen) {
      setNickname(initialCustomer?.nickname ?? '');
      setWhatsapp(initialCustomer?.whatsapp ?? '');
      setCreditLimitInput(
        initialCustomer?.creditLimit ? String(initialCustomer.creditLimit) : ''
      );
      setError('');
    }
  }, [isOpen, initialCustomer]);

  if (!isOpen) return null;

  const limitNumber = parseDigits(creditLimitInput);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = nickname.trim();
    if (!trimmed) {
      setError('Nama panggilan pelanggan wajib diisi ya.');
      return;
    }
    onSave({
      nickname: trimmed,
      whatsapp: whatsapp.trim() || undefined,
      creditLimit: limitNumber > 0 ? limitNumber : undefined,
    });
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 dark:bg-black/75 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="customer-modal-title"
    >
      <div className="w-full sm:max-w-md bg-white dark:bg-stone-900 rounded-t-3xl sm:rounded-2xl shadow-xl border border-stone-200 dark:border-stone-800 overflow-hidden">
        <div className="sm:hidden w-10 h-1.5 bg-stone-300 dark:bg-stone-700 rounded-full mx-auto mt-3" />
        <div className="flex items-center justify-between px-5 py-4 border-b border-stone-100 dark:border-stone-800">
          <h2 id="customer-modal-title" className="text-lg font-bold text-stone-900 dark:text-stone-100">
            {initialCustomer ? 'Ubah Data Pelanggan' : 'Tambah Pelanggan Baru'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-stone-500 dark:text-stone-400 hover:bg-stone-100 dark:hover:bg-stone-800 hover:text-stone-800 dark:hover:text-stone-200 transition-colors"
            aria-label="Tutup"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div>
            <label
              htmlFor="cust-nickname"
              className="block text-sm font-semibold text-stone-800 dark:text-stone-200 mb-1.5"
            >
              Nama panggilan <span className="text-red-600 dark:text-red-400">*</span>
            </label>
            <input
              id="cust-nickname"
              type="text"
              autoFocus
              value={nickname}
              onChange={(e) => {
                setNickname(e.target.value);
                setError('');
              }}
              placeholder="Contoh: Bu Siti, Pak Eko"
              className="w-full min-h-[48px] px-4 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-base text-stone-900 dark:text-stone-100 placeholder:text-stone-400 dark:placeholder:text-stone-500 focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:border-emerald-600"
            />
            {error && <p className="mt-1.5 text-sm font-medium text-red-600 dark:text-red-400">{error}</p>}
          </div>

          <div>
            <label
              htmlFor="cust-wa"
              className="block text-sm font-semibold text-stone-800 dark:text-stone-200 mb-1.5"
            >
              Nomor WhatsApp <span className="font-normal text-stone-500 dark:text-stone-400">(opsional)</span>
            </label>
            <input
              id="cust-wa"
              type="tel"
              inputMode="tel"
              value={whatsapp}
              onChange={(e) => setWhatsapp(e.target.value)}
              placeholder="Contoh: 081234567890"
              className="w-full min-h-[48px] px-4 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-base text-stone-900 dark:text-stone-100 placeholder:text-stone-400 dark:placeholder:text-stone-500 focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:border-emerald-600 tabular-nums"
            />
            <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">
              Dipakai supaya gampang kirim pesan tagihan lewat WhatsApp.
            </p>
          </div>

          <div>
            <label
              htmlFor="cust-limit"
              className="block text-sm font-semibold text-stone-800 dark:text-stone-200 mb-1.5"
            >
              Batas kasbon <span className="font-normal text-stone-500 dark:text-stone-400">(opsional)</span>
            </label>
            <div className="relative">
              <span className="absolute left-4 top-1/2 -translate-y-1/2 text-sm font-semibold text-stone-500 dark:text-stone-400">
                Rp
              </span>
              <input
                id="cust-limit"
                type="text"
                inputMode="numeric"
                value={creditLimitInput ? new Intl.NumberFormat('id-ID').format(limitNumber) : ''}
                onChange={(e) => setCreditLimitInput(e.target.value.replace(/\D/g, ''))}
                placeholder="Kosongkan jika tanpa batas"
                className="w-full min-h-[48px] pl-11 pr-4 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-base text-stone-900 dark:text-stone-100 placeholder:text-stone-400 dark:placeholder:text-stone-500 focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:border-emerald-600 tabular-nums"
              />
            </div>
            {limitNumber > 0 && (
              <p className="mt-1 text-xs text-stone-600 dark:text-stone-400">
                Aplikasi akan memberi peringatan kalau total kasbon lewat{' '}
                <span className="font-semibold tabular-nums">{formatRupiah(limitNumber)}</span>.
              </p>
            )}
          </div>

          <div className="pt-2 flex flex-col-reverse sm:flex-row gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="w-full sm:w-auto min-h-[48px] px-5 rounded-xl border border-stone-300 dark:border-stone-700 text-stone-700 dark:text-stone-200 font-semibold text-base hover:bg-stone-50 dark:hover:bg-stone-800 transition-colors whitespace-nowrap"
            >
              Batal
            </button>
            <button
              type="submit"
              className="w-full sm:flex-1 min-h-[48px] px-5 rounded-xl bg-emerald-700 text-white font-semibold text-base hover:bg-emerald-800 active:scale-[0.99] transition-all whitespace-nowrap"
            >
              {initialCustomer ? 'Simpan Perubahan' : 'Simpan Pelanggan'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
