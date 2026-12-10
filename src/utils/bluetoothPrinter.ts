import { PrintableReceipt } from '../components/ReceiptPrintModal';
import { formatDateFriendly, formatRupiah } from './format';

export type PaperWidth = '58mm' | '80mm';

// Lightweight local types for Web Bluetooth API (avoids needing @types/web-bluetooth)
interface WebBluetoothCharacteristic {
  properties: {
    write: boolean;
    writeWithoutResponse: boolean;
  };
  writeValue(value: BufferSource): Promise<void>;
  writeValueWithoutResponse?(value: BufferSource): Promise<void>;
}

interface WebBluetoothService {
  uuid: string;
  getCharacteristics(): Promise<WebBluetoothCharacteristic[]>;
}

interface WebBluetoothGattServer {
  connected: boolean;
  connect(): Promise<WebBluetoothGattServer>;
  disconnect(): void;
  getPrimaryServices(): Promise<WebBluetoothService[]>;
}

interface WebBluetoothDevice {
  id: string;
  name?: string;
  gatt?: WebBluetoothGattServer;
  addEventListener(type: string, listener: () => void): void;
  removeEventListener(type: string, listener: () => void): void;
}

interface WebBluetoothNavigator {
  bluetooth?: {
    requestDevice(options: {
      acceptAllDevices?: boolean;
      optionalServices?: string[];
    }): Promise<WebBluetoothDevice>;
  };
}

const PAPER_WIDTH_KEY = 'tokoku_printer_paper_v1';
const LAST_PRINTER_NAME_KEY = 'tokoku_last_printer_name_v1';

// Common BLE GATT Service UUIDs used by 58mm/80mm Bluetooth thermal printers
const PRINTER_OPTIONAL_SERVICES = [
  '000018f0-0000-1000-8000-00805f9b34fb', // Generic BLE Thermal Printer (EppOS, VSC, Xprinter, RPP02N, Panda)
  '0000ffe0-0000-1000-8000-00805f9b34fb', // HM-10 / BLE Serial UART
  '0000ff00-0000-1000-8000-00805f9b34fb', // Common Chinese BLE POS
  'e7810a71-73ae-499d-8c15-faa9aef0c3f2', // Star / BLE Thermal
  '49535343-fe7d-4ae5-8fa9-9fafd205e455', // Microchip ISSC Transparent UART
  '0000ae30-0000-1000-8000-00805f9b34fb', // Thermal printer alternate UUID
  '00001101-0000-1000-8000-00805f9b34fb',
];

const PREFERRED_CHAR_UUIDS = new Set([
  '00002af1-0000-1000-8000-00805f9b34fb',
  '0000ffe1-0000-1000-8000-00805f9b34fb',
  '0000ff02-0000-1000-8000-00805f9b34fb',
  'bef8d6c9-9c21-4c9e-b632-bd58c1009f9f',
  '49535343-8841-43f4-a8d4-ecbe34729bb3',
]);

export interface BluetoothPrinterState {
  supported: boolean;
  connected: boolean;
  deviceName: string | null;
  lastDeviceName: string | null;
  paperWidth: PaperWidth;
}

let activeDevice: WebBluetoothDevice | null = null;
let activeCharacteristic: WebBluetoothCharacteristic | null = null;
const listeners = new Set<() => void>();

function loadPaperWidth(): PaperWidth {
  try {
    const saved = localStorage.getItem(PAPER_WIDTH_KEY);
    if (saved === '80mm') return '80mm';
  } catch {
    // Ignore storage errors
  }
  return '58mm';
}

function loadLastPrinterName(): string | null {
  try {
    return localStorage.getItem(LAST_PRINTER_NAME_KEY);
  } catch {
    return null;
  }
}

export function isWebBluetoothSupported(): boolean {
  if (typeof navigator === 'undefined') return false;
  return Boolean((navigator as unknown as WebBluetoothNavigator).bluetooth);
}

export function getBluetoothPrinterState(): BluetoothPrinterState {
  return {
    supported: isWebBluetoothSupported(),
    connected: Boolean(activeDevice?.gatt?.connected && activeCharacteristic),
    deviceName: activeDevice?.name || (activeDevice ? 'Printer Bluetooth' : null),
    lastDeviceName: loadLastPrinterName(),
    paperWidth: loadPaperWidth(),
  };
}

export function setPrinterPaperWidth(width: PaperWidth): void {
  try {
    localStorage.setItem(PAPER_WIDTH_KEY, width);
  } catch {
    // Ignore storage errors
  }
  notifyListeners();
}

export function subscribePrinterState(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function notifyListeners(): void {
  for (const listener of listeners) {
    listener();
  }
}

function handleDisconnected(): void {
  activeCharacteristic = null;
  notifyListeners();
}

async function discoverWritableCharacteristic(
  server: WebBluetoothGattServer
): Promise<WebBluetoothCharacteristic> {
  const services = await server.getPrimaryServices();
  const candidates: Array<{ uuid?: string; char: WebBluetoothCharacteristic; priority: number }> =
    [];

  for (const service of services) {
    let chars: WebBluetoothCharacteristic[] = [];
    try {
      chars = await service.getCharacteristics();
    } catch {
      continue;
    }
    for (const c of chars) {
      const canWriteNoResp = Boolean(c.properties?.writeWithoutResponse);
      const canWrite = Boolean(c.properties?.write);
      if (!canWriteNoResp && !canWrite) continue;

      const charUuid = ((c as unknown as { uuid?: string }).uuid || '').toLowerCase();
      let priority = canWriteNoResp ? 2 : 1;
      if (PREFERRED_CHAR_UUIDS.has(charUuid)) {
        priority += 10;
      }
      if (PRINTER_OPTIONAL_SERVICES.includes(service.uuid.toLowerCase())) {
        priority += 5;
      }
      candidates.push({ uuid: charUuid, char: c, priority });
    }
  }

  candidates.sort((a, b) => b.priority - a.priority);
  if (candidates.length === 0) {
    throw new Error(
      'Perangkat Bluetooth tidak memiliki saluran cetak (GATT) yang cocok. Pastikan printer mendukung Bluetooth BLE.'
    );
  }
  return candidates[0].char;
}

export async function connectBluetoothPrinter(): Promise<string> {
  const nav = navigator as unknown as WebBluetoothNavigator;
  if (!nav.bluetooth) {
    throw new Error(
      'Browser ini belum mendukung Bluetooth langsung. Gunakan Google Chrome di HP Android atau laptop.'
    );
  }

  if (activeDevice) {
    activeDevice.removeEventListener('gattserverdisconnected', handleDisconnected);
  }

  let device: WebBluetoothDevice;
  try {
    device = await nav.bluetooth.requestDevice({
      acceptAllDevices: true,
      optionalServices: PRINTER_OPTIONAL_SERVICES,
    });
  } catch (err) {
    if (err instanceof Error && err.name === 'NotFoundError') {
      throw new Error('Pemilihan printer dibatalkan.');
    }
    throw new Error('Gagal membuka daftar perangkat Bluetooth. Pastikan Bluetooth & Lokasi HP aktif.');
  }

  if (!device.gatt) {
    throw new Error('Printer ini tidak mendukung koneksi GATT Bluetooth.');
  }

  const server = await device.gatt.connect();
  const char = await discoverWritableCharacteristic(server);

  activeDevice = device;
  activeCharacteristic = char;
  device.addEventListener('gattserverdisconnected', handleDisconnected);

  const name = device.name || 'Printer Bluetooth';
  try {
    localStorage.setItem(LAST_PRINTER_NAME_KEY, name);
  } catch {
    // Ignore storage errors
  }

  notifyListeners();
  return name;
}

export function disconnectBluetoothPrinter(): void {
  if (activeDevice) {
    activeDevice.removeEventListener('gattserverdisconnected', handleDisconnected);
    if (activeDevice.gatt?.connected) {
      activeDevice.gatt.disconnect();
    }
  }
  activeDevice = null;
  activeCharacteristic = null;
  notifyListeners();
}

async function ensureConnectedCharacteristic(): Promise<WebBluetoothCharacteristic> {
  if (activeDevice?.gatt) {
    if (!activeDevice.gatt.connected || !activeCharacteristic) {
      const server = await activeDevice.gatt.connect();
      activeCharacteristic = await discoverWritableCharacteristic(server);
      notifyListeners();
    }
    if (activeCharacteristic) {
      return activeCharacteristic;
    }
  }
  await connectBluetoothPrinter();
  if (!activeCharacteristic) {
    throw new Error('Printer Bluetooth belum terhubung.');
  }
  return activeCharacteristic;
}

// ESC/POS byte helpers
const ESC = 0x1b;
const GS = 0x1d;
const LF = 0x0a;

function toAsciiBytes(text: string): number[] {
  const safe = text
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/·/g, '|');

  const bytes: number[] = [];
  for (let i = 0; i < safe.length; i++) {
    const code = safe.charCodeAt(i);
    bytes.push(code >= 32 && code <= 126 ? code : 63);
  }
  return bytes;
}

function wrapText(text: string, width: number): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [''];
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    if (word.length > width) {
      if (current) {
        lines.push(current);
        current = '';
      }
      for (let i = 0; i < word.length; i += width) {
        lines.push(word.slice(i, i + width));
      }
    } else if (!current) {
      current = word;
    } else if (current.length + 1 + word.length <= width) {
      current += ` ${word}`;
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function formatLeftRight(left: string, right: string, width: number): string {
  const cleanLeft = left.trim();
  const cleanRight = right.trim();
  if (cleanLeft.length + 1 + cleanRight.length <= width) {
    const spaces = width - cleanLeft.length - cleanRight.length;
    return `${cleanLeft}${' '.repeat(spaces)}${cleanRight}`;
  }
  const maxLeft = Math.max(4, width - cleanRight.length - 1);
  const clippedLeft = cleanLeft.slice(0, maxLeft);
  const spaces = Math.max(1, width - clippedLeft.length - cleanRight.length);
  return `${clippedLeft}${' '.repeat(spaces)}${cleanRight}`;
}

class EscPosBuilder {
  private buf: number[] = [];

  init(): this {
    this.buf.push(ESC, 0x40); // ESC @
    return this;
  }

  align(mode: 'left' | 'center' | 'right'): this {
    const val = mode === 'center' ? 1 : mode === 'right' ? 2 : 0;
    this.buf.push(ESC, 0x61, val);
    return this;
  }

  bold(on: boolean): this {
    this.buf.push(ESC, 0x45, on ? 1 : 0);
    return this;
  }

  size(scale: 'normal' | 'double'): this {
    this.buf.push(GS, 0x21, scale === 'double' ? 0x11 : 0x00);
    return this;
  }

  line(text = ''): this {
    this.buf.push(...toAsciiBytes(text), LF);
    return this;
  }

  divider(width: number): this {
    return this.line('-'.repeat(width));
  }

  feed(lines = 3): this {
    for (let i = 0; i < lines; i++) {
      this.buf.push(LF);
    }
    return this;
  }

  cut(): this {
    this.buf.push(GS, 0x56, 66, 0);
    return this;
  }

  toUint8Array(): Uint8Array {
    return new Uint8Array(this.buf);
  }
}

export function buildReceiptEscPos(
  receipt: PrintableReceipt,
  storeName = 'Toko Ku',
  paperWidth: PaperWidth = '58mm'
): Uint8Array {
  const width = paperWidth === '80mm' ? 48 : 32;
  const safeStore = (storeName.trim() || 'Toko Ku').toUpperCase();
  const b = new EscPosBuilder();

  b.init().align('center').bold(true).size('double');
  for (const storeLine of wrapText(safeStore, Math.floor(width / 2))) {
    b.line(storeLine);
  }

  b.size('normal').bold(false);
  const subtitle =
    receipt.kind === 'kasbon_payment'
      ? 'Bukti Pembayaran Kasbon'
      : receipt.paymentMethod === 'kasbon'
        ? 'Catatan Belanja Kasbon'
        : 'Bukti Pembayaran';
  b.line(subtitle);
  b.line(formatDateFriendly(receipt.dateISO));
  b.align('left').divider(width);

  if (receipt.kind === 'sale') {
    if (receipt.paymentMethod === 'kasbon' && receipt.customerName) {
      b.line(formatLeftRight('Pelanggan', receipt.customerName, width));
      b.divider(width);
    }

    for (const item of receipt.items) {
      for (const nameLine of wrapText(item.name, width)) {
        b.bold(true).line(nameLine).bold(false);
      }
      const left = `${item.qty} x ${formatRupiah(item.price)}`;
      const right = formatRupiah(item.price * item.qty);
      b.line(formatLeftRight(left, right, width));
    }

    b.divider(width);
    b.bold(true)
      .line(formatLeftRight('TOTAL', formatRupiah(receipt.total), width))
      .bold(false);

    const methodLabel =
      receipt.paymentMethod === 'tunai'
        ? 'Tunai'
        : receipt.paymentMethod === 'qris'
          ? 'QRIS'
          : 'Kasbon (Belum lunas)';
    b.line(formatLeftRight('Cara bayar', methodLabel, width));

    if (receipt.paymentMethod === 'tunai' && typeof receipt.cashReceived === 'number') {
      b.line(formatLeftRight('Uang diterima', formatRupiah(receipt.cashReceived), width));
      b.bold(true)
        .line(formatLeftRight('Kembalian', formatRupiah(receipt.change ?? 0), width))
        .bold(false);
    }
  } else {
    b.line(formatLeftRight('Pelanggan', receipt.customerName, width));
    b.line(formatLeftRight('Cara bayar', receipt.method === 'qris' ? 'QRIS' : 'Tunai', width));
    if (receipt.note) {
      for (const noteLine of wrapText(`Catatan: ${receipt.note}`, width)) {
        b.line(noteLine);
      }
    }
    b.divider(width);
    b.bold(true)
      .line(formatLeftRight('DIBAYAR', formatRupiah(receipt.amount), width))
      .bold(false);
    if (typeof receipt.remainingAfter === 'number') {
      const remText =
        receipt.remainingAfter === 0 ? 'LUNAS (Rp 0)' : formatRupiah(receipt.remainingAfter);
      b.bold(true).line(formatLeftRight('Sisa kasbon', remText, width)).bold(false);
    }
  }

  b.divider(width).align('center');
  const footerMsg =
    receipt.kind === 'kasbon_payment'
      ? 'Terima kasih, pembayaran kasbon sudah dicatat.'
      : `Terima kasih sudah belanja di ${storeName.trim() || 'Toko Ku'}!`;
  for (const fLine of wrapText(footerMsg, width)) {
    b.line(fLine);
  }

  b.feed(4).cut();
  return b.toUint8Array();
}

export function buildTestPrintEscPos(
  storeName = 'Toko Ku',
  paperWidth: PaperWidth = '58mm'
): Uint8Array {
  const width = paperWidth === '80mm' ? 48 : 32;
  const safeStore = (storeName.trim() || 'Toko Ku').toUpperCase();
  const b = new EscPosBuilder();

  b.init()
    .align('center')
    .bold(true)
    .size('double')
    .line(safeStore)
    .size('normal')
    .bold(false)
    .line('Tes Koneksi Printer Berhasil')
    .divider(width)
    .align('left')
    .line(formatLeftRight('Aplikasi', 'TOKO KU', width))
    .line(formatLeftRight('Ukuran kertas', paperWidth, width))
    .line(formatLeftRight('Status', 'Siap Cetak Struk', width))
    .divider(width)
    .align('center')
    .line('Printer Bluetooth siap dipakai!')
    .feed(4)
    .cut();

  return b.toUint8Array();
}

async function writeEscPosBytes(bytes: Uint8Array): Promise<void> {
  const char = await ensureConnectedCharacteristic();
  const CHUNK_SIZE = 20;

  for (let offset = 0; offset < bytes.length; offset += CHUNK_SIZE) {
    const chunk = bytes.slice(offset, offset + CHUNK_SIZE);
    if (char.properties.writeWithoutResponse && typeof char.writeValueWithoutResponse === 'function') {
      await char.writeValueWithoutResponse(chunk);
    } else {
      await char.writeValue(chunk);
    }
    // Small pacing delay so budget BLE thermal printers don't drop characters
    await new Promise((resolve) => setTimeout(resolve, 18));
  }
}

export async function printReceiptViaBluetooth(
  receipt: PrintableReceipt,
  storeName?: string
): Promise<void> {
  const { paperWidth } = getBluetoothPrinterState();
  const bytes = buildReceiptEscPos(receipt, storeName, paperWidth);
  await writeEscPosBytes(bytes);
}

export async function printTestViaBluetooth(storeName?: string): Promise<void> {
  const { paperWidth } = getBluetoothPrinterState();
  const bytes = buildTestPrintEscPos(storeName, paperWidth);
  await writeEscPosBytes(bytes);
}
