import { jsPDF } from 'jspdf';
import { KasbonPayment, Transaction } from '../types';
import {
  formatDateHeading,
  formatDateShort,
  formatMonthHeading,
  formatRupiah,
  formatTimeShort,
} from './format';

export type RekapActivityRow =
  | {
      kind: 'tx';
      dateISO: string;
      tx: Transaction;
      modalTotal: number;
      profitTotal: number;
      hasMissingCost: boolean;
    }
  | { kind: 'pay'; dateISO: string; payment: KasbonPayment };

export interface DailyRekapPdfInput {
  storeName?: string;
  dateKey: string;
  txCount: number;
  tunaiTotal: number;
  qrisTotal: number;
  kasbonBaruTotal: number;
  kasbonDibayarTotal: number;
  kasbonDibayarTunai: number;
  kasbonDibayarQris: number;
  totalUangMasuk: number;
  totalModal: number;
  totalKeuntungan: number;
  hasMissingCost: boolean;
  activities: RekapActivityRow[];
}

export function downloadRekapPdf(data: DailyRekapPdfInput): void {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 16;
  const contentWidth = pageWidth - margin * 2;
  let y = 18;

  const ensureSpace = (neededMm: number) => {
    if (y + neededMm > pageHeight - 16) {
      doc.addPage();
      y = 18;
    }
  };

  const safeStore = data.storeName?.trim() || 'Toko Ku';

  // Header
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.setTextColor(28, 25, 23);
  doc.text(safeStore.toUpperCase(), margin, y);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(87, 83, 78);
  doc.text('Rekap Harian Toko', margin, y + 6);

  const printedAt = new Date().toLocaleString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
  doc.text(`Dicetak: ${printedAt}`, pageWidth - margin, y + 6, { align: 'right' });

  y += 12;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(28, 25, 23);
  doc.text(formatDateHeading(data.dateKey), margin, y);

  y += 5;
  doc.setDrawColor(214, 211, 209);
  doc.line(margin, y, pageWidth - margin, y);
  y += 8;

  // Ringkasan Harian
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('Ringkasan Hari Ini', margin, y);
  y += 6;

  const summaryRows: Array<[string, string, boolean?]> = [
    ['Jumlah Transaksi', `${data.txCount} transaksi`],
    ['Penjualan Tunai', formatRupiah(data.tunaiTotal)],
    ['Penjualan QRIS', formatRupiah(data.qrisTotal)],
    ['Kasbon Baru', formatRupiah(data.kasbonBaruTotal)],
    [
      `Kasbon Dibayar (Tunai ${formatRupiah(data.kasbonDibayarTunai)}, QRIS ${formatRupiah(
        data.kasbonDibayarQris
      )})`,
      formatRupiah(data.kasbonDibayarTotal),
    ],
    ['Total Uang Masuk Hari Ini', formatRupiah(data.totalUangMasuk), true],
    ['Total Harga Modal (Barang Terjual)', formatRupiah(data.totalModal)],
    [
      data.hasMissingCost
        ? 'Keuntungan Transaksi (sebagian barang belum ada modal)'
        : 'Keuntungan Transaksi (Jual - Modal)',
      formatRupiah(data.totalKeuntungan),
      true,
    ],
  ];

  summaryRows.forEach(([label, value, highlight]) => {
    ensureSpace(8);
    if (highlight) {
      doc.setFillColor(236, 253, 245);
      doc.rect(margin, y - 4.5, contentWidth, 7.5, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(6, 95, 70);
    } else {
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(41, 37, 36);
    }
    doc.setFontSize(10);
    doc.text(label, margin + 2, y);
    doc.setFont('helvetica', 'bold');
    doc.text(value, pageWidth - margin - 2, y, { align: 'right' });
    y += 7;
  });

  y += 5;
  doc.setDrawColor(214, 211, 209);
  doc.line(margin, y, pageWidth - margin, y);
  y += 8;

  // Rincian Catatan
  ensureSpace(12);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(28, 25, 23);
  doc.text(`Rincian Catatan (${data.activities.length})`, margin, y);
  y += 7;

  if (data.activities.length === 0) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(120, 113, 108);
    doc.text('Belum ada transaksi atau pembayaran kasbon pada tanggal ini.', margin, y);
  } else {
    data.activities.forEach((row) => {
      if (row.kind === 'pay') {
        ensureSpace(14);
        const p = row.payment;
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(10);
        doc.setTextColor(6, 95, 70);
        doc.text(`${formatTimeShort(p.dateISO)} - ${p.customerName} bayar kasbon`, margin, y);
        doc.text(`+ ${formatRupiah(p.amount)}`, pageWidth - margin, y, { align: 'right' });
        y += 4.5;

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(9);
        doc.setTextColor(87, 83, 78);
        const noteText = `${p.method === 'qris' ? 'QRIS' : 'Tunai'}${
          p.note ? ` · ${p.note}` : ''
        }`;
        doc.text(noteText, margin + 4, y);
        y += 6;
      } else {
        const tx = row.tx;
        const itemSummary = tx.items.map((i) => `${i.qty}x ${i.name}`).join(', ');
        const wrappedItems = doc.splitTextToSize(itemSummary, contentWidth - 8) as string[];
        ensureSpace(15 + wrappedItems.length * 4.5);

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(10);
        if (tx.paymentMethod === 'kasbon') {
          doc.setTextColor(185, 28, 28);
        } else {
          doc.setTextColor(28, 25, 23);
        }

        const title =
          tx.paymentMethod === 'kasbon'
            ? `${formatTimeShort(tx.dateISO)} - Kasbon (${tx.customerName || 'Pelanggan'})`
            : tx.paymentMethod === 'qris'
              ? `${formatTimeShort(tx.dateISO)} - Belanja QRIS`
              : `${formatTimeShort(tx.dateISO)} - Belanja Tunai`;

        doc.text(title, margin, y);
        doc.text(formatRupiah(tx.total), pageWidth - margin, y, { align: 'right' });
        y += 4.5;

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(9);
        doc.setTextColor(87, 83, 78);
        doc.text(wrappedItems, margin + 4, y);
        y += wrappedItems.length * 4.2 + 0.8;

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(9);
        doc.setTextColor(row.profitTotal >= 0 ? 6 : 185, row.profitTotal >= 0 ? 95 : 28, row.profitTotal >= 0 ? 70 : 28);
        const costLine = `Modal: ${formatRupiah(row.modalTotal)}  |  Keuntungan: ${formatRupiah(
          row.profitTotal
        )}${row.hasMissingCost ? ' (sebagian produk belum diisi modal)' : ''}`;
        doc.text(costLine, margin + 4, y);
        y += 6;
      }
    });
  }

  // Page numbers footer
  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(120, 113, 108);
    doc.text(
      `${safeStore} · Rekap Harian · Halaman ${i} dari ${totalPages}`,
      pageWidth / 2,
      pageHeight - 8,
      { align: 'center' }
    );
  }

  doc.save(`tokoku-rekap-${data.dateKey}.pdf`);
}

export interface TopSellingProductRow {
  key: string;
  name: string;
  totalQty: number;
  totalRevenue: number;
  totalModal: number;
  totalProfit: number;
  hasMissingCost: boolean;
}

export interface MonthlyDailyBreakdownRow {
  dateKey: string;
  txCount: number;
  paymentCount: number;
  omzetTotal: number;
  modalTotal: number;
  profitTotal: number;
  uangMasukTotal: number;
}

export interface MonthlyRekapPdfInput {
  storeName?: string;
  monthKey: string;
  txCount: number;
  activeDaysCount: number;
  totalOmzet: number;
  tunaiTotal: number;
  qrisTotal: number;
  kasbonBaruTotal: number;
  kasbonDibayarTotal: number;
  kasbonDibayarTunai: number;
  kasbonDibayarQris: number;
  totalUangMasuk: number;
  totalModal: number;
  totalKeuntungan: number;
  hasMissingCost: boolean;
  topProducts: TopSellingProductRow[];
  dailyBreakdown: MonthlyDailyBreakdownRow[];
}

export function downloadMonthlyRekapPdf(data: MonthlyRekapPdfInput): void {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 16;
  const contentWidth = pageWidth - margin * 2;
  let y = 18;

  const ensureSpace = (neededMm: number) => {
    if (y + neededMm > pageHeight - 16) {
      doc.addPage();
      y = 18;
    }
  };

  const safeStore = data.storeName?.trim() || 'Toko Ku';
  const monthLabel = formatMonthHeading(data.monthKey);

  // Header
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.setTextColor(28, 25, 23);
  doc.text(safeStore.toUpperCase(), margin, y);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(87, 83, 78);
  doc.text('Rekap Bulanan Toko', margin, y + 6);

  const printedAt = new Date().toLocaleString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
  doc.text(`Dicetak: ${printedAt}`, pageWidth - margin, y + 6, { align: 'right' });

  y += 12;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(28, 25, 23);
  doc.text(`Bulan ${monthLabel}`, margin, y);

  y += 5;
  doc.setDrawColor(214, 211, 209);
  doc.line(margin, y, pageWidth - margin, y);
  y += 8;

  // Ringkasan Bulan Ini
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('Ringkasan 1 Bulan Penuh', margin, y);
  y += 6;

  const summaryRows: Array<[string, string, boolean?]> = [
    ['Jumlah Transaksi', `${data.txCount} transaksi (${data.activeDaysCount} hari aktif)`],
    ['Total Omzet Penjualan', formatRupiah(data.totalOmzet)],
    ['Penjualan Tunai', formatRupiah(data.tunaiTotal)],
    ['Penjualan QRIS', formatRupiah(data.qrisTotal)],
    ['Kasbon Baru', formatRupiah(data.kasbonBaruTotal)],
    [
      `Kasbon Dibayar (Tunai ${formatRupiah(data.kasbonDibayarTunai)}, QRIS ${formatRupiah(
        data.kasbonDibayarQris
      )})`,
      formatRupiah(data.kasbonDibayarTotal),
    ],
    ['Total Uang Masuk Bulan Ini', formatRupiah(data.totalUangMasuk), true],
    ['Total Harga Modal (Barang Terjual)', formatRupiah(data.totalModal)],
    [
      data.hasMissingCost
        ? 'Keuntungan Bulan Ini (sebagian barang belum ada modal)'
        : 'Keuntungan Bulan Ini (Omzet - Modal)',
      formatRupiah(data.totalKeuntungan),
      true,
    ],
  ];

  summaryRows.forEach(([label, value, highlight]) => {
    ensureSpace(8);
    if (highlight) {
      doc.setFillColor(236, 253, 245);
      doc.rect(margin, y - 4.5, contentWidth, 7.5, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(6, 95, 70);
    } else {
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(41, 37, 36);
    }
    doc.setFontSize(10);
    doc.text(label, margin + 2, y);
    doc.setFont('helvetica', 'bold');
    doc.text(value, pageWidth - margin - 2, y, { align: 'right' });
    y += 7;
  });

  y += 5;
  doc.setDrawColor(214, 211, 209);
  doc.line(margin, y, pageWidth - margin, y);
  y += 8;

  // Daftar Barang Paling Laris
  ensureSpace(14);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(28, 25, 23);
  doc.text(`Barang Paling Laris (${data.topProducts.length} jenis)`, margin, y);
  y += 7;

  if (data.topProducts.length === 0) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(120, 113, 108);
    doc.text('Belum ada barang terjual pada bulan ini.', margin, y);
    y += 8;
  } else {
    data.topProducts.forEach((item, idx) => {
      ensureSpace(12);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      doc.setTextColor(28, 25, 23);
      doc.text(`${idx + 1}. ${item.name}`, margin, y);
      doc.text(`${item.totalQty} terjual`, pageWidth - margin, y, { align: 'right' });
      y += 4.3;

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      doc.setTextColor(87, 83, 78);
      const line = `Omzet: ${formatRupiah(item.totalRevenue)}  |  Modal: ${formatRupiah(
        item.totalModal
      )}  |  Keuntungan: ${formatRupiah(item.totalProfit)}${
        item.hasMissingCost ? ' (belum ada modal)' : ''
      }`;
      doc.text(line, margin + 5, y);
      y += 5.8;
    });
  }

  y += 3;
  doc.setDrawColor(214, 211, 209);
  doc.line(margin, y, pageWidth - margin, y);
  y += 8;

  // Ringkasan Harian Bulan Ini
  ensureSpace(14);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(28, 25, 23);
  doc.text(`Ringkasan Harian (${data.dailyBreakdown.length} hari)`, margin, y);
  y += 7;

  if (data.dailyBreakdown.length === 0) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(120, 113, 108);
    doc.text('Belum ada transaksi atau pembayaran kasbon pada bulan ini.', margin, y);
  } else {
    const chronological = [...data.dailyBreakdown].sort((a, b) =>
      a.dateKey.localeCompare(b.dateKey)
    );
    chronological.forEach((day) => {
      ensureSpace(12);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      doc.setTextColor(28, 25, 23);
      doc.text(
        `${formatDateShort(day.dateKey)} (${day.txCount} transaksi)`,
        margin,
        y
      );
      doc.text(`Omzet: ${formatRupiah(day.omzetTotal)}`, pageWidth - margin, y, {
        align: 'right',
      });
      y += 4.3;

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      doc.setTextColor(87, 83, 78);
      doc.text(
        `Modal: ${formatRupiah(day.modalTotal)}  |  Keuntungan: ${formatRupiah(
          day.profitTotal
        )}  |  Uang Masuk: ${formatRupiah(day.uangMasukTotal)}`,
        margin + 4,
        y
      );
      y += 5.8;
    });
  }

  // Page numbers footer
  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(120, 113, 108);
    doc.text(
      `${safeStore} · Rekap Bulanan (${monthLabel}) · Halaman ${i} dari ${totalPages}`,
      pageWidth / 2,
      pageHeight - 8,
      { align: 'center' }
    );
  }

  doc.save(`tokoku-rekap-bulanan-${data.monthKey}.pdf`);
}
