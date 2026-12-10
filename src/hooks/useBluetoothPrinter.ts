import { useEffect, useState } from 'react';
import {
  BluetoothPrinterState,
  connectBluetoothPrinter,
  disconnectBluetoothPrinter,
  getBluetoothPrinterState,
  PaperWidth,
  printReceiptViaBluetooth,
  printTestViaBluetooth,
  setPrinterPaperWidth,
  subscribePrinterState,
} from '../utils/bluetoothPrinter';
import { PrintableReceipt } from '../components/ReceiptPrintModal';

export function useBluetoothPrinter() {
  const [state, setState] = useState<BluetoothPrinterState>(() =>
    getBluetoothPrinterState()
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  useEffect(() => {
    const sync = () => setState(getBluetoothPrinterState());
    sync();
    return subscribePrinterState(sync);
  }, []);

  async function connect() {
    setBusy(true);
    setError(null);
    setStatusMsg(null);
    try {
      const name = await connectBluetoothPrinter();
      setStatusMsg(`Terhubung ke ${name}`);
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menghubungkan printer.');
      return false;
    } finally {
      setBusy(false);
    }
  }

  function disconnect() {
    disconnectBluetoothPrinter();
    setError(null);
    setStatusMsg('Koneksi printer diputus.');
  }

  function changePaperWidth(width: PaperWidth) {
    setPrinterPaperWidth(width);
  }

  async function printReceipt(receipt: PrintableReceipt, storeName?: string) {
    setBusy(true);
    setError(null);
    setStatusMsg(null);
    try {
      await printReceiptViaBluetooth(receipt, storeName);
      setStatusMsg('Struk berhasil dikirim ke printer Bluetooth!');
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mencetak ke printer Bluetooth.');
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function printTest(storeName?: string) {
    setBusy(true);
    setError(null);
    setStatusMsg(null);
    try {
      await printTestViaBluetooth(storeName);
      setStatusMsg('Tes print berhasil dikirim ke printer!');
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengirim tes print.');
      return false;
    } finally {
      setBusy(false);
    }
  }

  return {
    ...state,
    busy,
    error,
    statusMsg,
    clearMessages: () => {
      setError(null);
      setStatusMsg(null);
    },
    connect,
    disconnect,
    changePaperWidth,
    printReceipt,
    printTest,
  };
}
