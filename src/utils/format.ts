export const LOW_STOCK_THRESHOLD = 5;

export function formatRupiah(amount: number): string {
  const rounded = Math.round(amount || 0);
  const abs = Math.abs(rounded);
  const formatted = new Intl.NumberFormat('id-ID').format(abs);
  return rounded < 0 ? `-Rp ${formatted}` : `Rp ${formatted}`;
}

export function getLocalDateKey(dateInput: Date | string = new Date()): string {
  const d = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getLocalMonthKey(dateInput: Date | string = new Date()): string {
  const d = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

export function formatTimeShort(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatDateFriendly(iso: string): string {
  const d = new Date(iso);
  const todayKey = getLocalDateKey(new Date());
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  const yesterdayKey = getLocalDateKey(yesterday);
  const itemKey = getLocalDateKey(d);

  if (itemKey === todayKey) {
    return `Hari ini, ${formatTimeShort(iso)}`;
  }
  if (itemKey === yesterdayKey) {
    return `Kemarin, ${formatTimeShort(iso)}`;
  }

  return d.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function formatDateOnly(iso: string): string {
  const d = new Date(iso);
  const todayKey = getLocalDateKey(new Date());
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  const yesterdayKey = getLocalDateKey(yesterday);
  const itemKey = getLocalDateKey(d);

  if (itemKey === todayKey) return 'Hari ini';
  if (itemKey === yesterdayKey) return 'Kemarin';

  return d.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function formatDateHeading(dateKey: string): string {
  const todayKey = getLocalDateKey(new Date());
  if (dateKey === todayKey) {
    const now = new Date();
    return `Hari Ini (${now.toLocaleDateString('id-ID', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
    })})`;
  }
  const [y, m, day] = dateKey.split('-').map(Number);
  const d = new Date(y, (m || 1) - 1, day || 1);
  return d.toLocaleDateString('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

export function formatDateShort(dateKey: string): string {
  const [y, m, day] = dateKey.split('-').map(Number);
  const d = new Date(y, (m || 1) - 1, day || 1);
  return d.toLocaleDateString('id-ID', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function formatMonthHeading(monthKey: string): string {
  const [y, m] = monthKey.split('-').map(Number);
  const d = new Date(y || new Date().getFullYear(), (m || 1) - 1, 1);
  return d.toLocaleDateString('id-ID', {
    month: 'long',
    year: 'numeric',
  });
}

export function normalizeWhatsAppNumber(raw?: string): string {
  if (!raw) return '';
  let digits = raw.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('0')) {
    digits = `62${digits.slice(1)}`;
  } else if (digits.startsWith('8')) {
    digits = `62${digits}`;
  }
  return digits;
}

export function buildBillingMessage(
  customerName: string,
  unpaidTotal: number,
  storeName = 'Toko Ku'
): string {
  const safeStore = storeName.trim() || 'Toko Ku';
  return `Halo ${customerName}, izin mengingatkan catatan kasbon di ${safeStore} saat ini totalnya ${formatRupiah(unpaidTotal)}. Kalau belum bisa dilunasi semua, boleh dicicil dulu sesuai kemampuan ya. Terima kasih banyak.`;
}

export function buildWhatsAppLink(phone: string | undefined, message: string): string {
  const normalized = normalizeWhatsAppNumber(phone);
  const encoded = encodeURIComponent(message);
  if (normalized) {
    return `https://wa.me/${normalized}?text=${encoded}`;
  }
  return `https://wa.me/?text=${encoded}`;
}

export function generateId(prefix = 'id'): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

export function parseDigits(value: string): number {
  const clean = value.replace(/\D/g, '');
  return clean ? parseInt(clean, 10) : 0;
}
