export type AppTab = 'kasbon' | 'kasir' | 'home' | 'produk' | 'rekap';

export type PaymentMethod = 'tunai' | 'qris' | 'kasbon';

export interface Product {
  id: string;
  name: string;
  category?: string;
  price: number;
  costPrice?: number;
  stock: number;
  barcode?: string;
  imageDataUrl?: string;
}

export interface Customer {
  id: string;
  nickname: string;
  whatsapp?: string;
  creditLimit?: number;
  createdAt: string;
}

export interface CartItem {
  productId: string;
  name: string;
  price: number;
  costPrice?: number;
  qty: number;
}

export interface Transaction {
  id: string;
  dateISO: string;
  items: CartItem[];
  total: number;
  paymentMethod: PaymentMethod;
  cashReceived?: number;
  change?: number;
  customerId?: string;
  customerName?: string;
}

export interface KasbonPayment {
  id: string;
  customerId: string;
  customerName: string;
  amount: number;
  dateISO: string;
  method: 'tunai' | 'qris';
  note?: string;
}

export interface StoreState {
  storeName?: string;
  qrisImageDataUrl?: string;
  customCategories?: string[];
  products: Product[];
  customers: Customer[];
  transactions: Transaction[];
  kasbonPayments: KasbonPayment[];
}

export interface StoreBackupFile extends StoreState {
  version: number;
  exportedAt: string;
  appName: string;
}
