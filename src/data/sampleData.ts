import { StoreState } from '../types';

function daysAgoISO(daysAgo: number, hour = 10, minute = 15): string {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  d.setHours(hour, minute, 0, 0);
  return d.toISOString();
}

export function createSampleData(): StoreState {
  const products = [
    { id: 'prod_1', name: 'Beras Pulen 5 kg', category: 'Sembako', price: 72000, costPrice: 66000, stock: 14 },
    { id: 'prod_2', name: 'Minyak Goreng 1 L', category: 'Sembako', price: 18500, costPrice: 16500, stock: 18 },
    { id: 'prod_3', name: 'Gula Pasir 1 kg', category: 'Sembako', price: 17500, costPrice: 15500, stock: 4 },
    { id: 'prod_4', name: 'Telur Ayam 1 kg', category: 'Sembako', price: 29000, costPrice: 26500, stock: 9 },
    { id: 'prod_9', name: 'Kecap Manis Sedang', category: 'Sembako', price: 12000, costPrice: 10500, stock: 10 },
    { id: 'prod_15', name: 'Tepung Terigu 1 kg', category: 'Sembako', price: 13000, costPrice: 11000, stock: 10 },
    { id: 'prod_6', name: 'Kopi Kapal Api Sachet (Isi 10)', category: 'Minuman', price: 16000, costPrice: 14000, stock: 11 },
    { id: 'prod_10', name: 'Teh Celup Kotak', category: 'Minuman', price: 7500, costPrice: 6200, stock: 12 },
    { id: 'prod_8', name: 'Galon Isi Ulang', category: 'Minuman', price: 6000, costPrice: 4000, stock: 15 },
    { id: 'prod_13', name: 'Air Mineral 600 ml', category: 'Minuman', price: 4000, costPrice: 2800, stock: 24 },
    { id: 'prod_14', name: 'Susu Kental Manis Kaleng', category: 'Minuman', price: 13500, costPrice: 11800, stock: 7 },
    { id: 'prod_5', name: 'Indomie Goreng', category: 'Jajanan & Rokok', price: 3500, costPrice: 2900, stock: 42 },
    { id: 'prod_16', name: 'Roti Tawar', category: 'Jajanan & Rokok', price: 15000, costPrice: 12500, stock: 0 },
    { id: 'prod_17', name: 'Biskuit Wafer Kemasan', category: 'Jajanan & Rokok', price: 9500, costPrice: 8000, stock: 16 },
    { id: 'prod_18', name: 'Rokok Filter 12 Batang', category: 'Jajanan & Rokok', price: 25000, costPrice: 23000, stock: 12 },
    { id: 'prod_7', name: 'Gas Elpiji 3 kg', category: 'Kebutuhan Rumah', price: 22000, costPrice: 19000, stock: 3 },
    { id: 'prod_11', name: 'Sabun Mandi Batang', category: 'Kebutuhan Rumah', price: 4500, costPrice: 3600, stock: 2 },
    { id: 'prod_12', name: 'Detergen Bubuk 700 gr', category: 'Kebutuhan Rumah', price: 19000, costPrice: 16500, stock: 8 },
  ];

  const customers = [
    {
      id: 'cust_1',
      nickname: 'Bu Siti',
      whatsapp: '081234567890',
      creditLimit: 200000,
      createdAt: daysAgoISO(18, 9, 0),
    },
    {
      id: 'cust_2',
      nickname: 'Pak Eko (Bengkel)',
      whatsapp: '085678901234',
      creditLimit: 100000,
      createdAt: daysAgoISO(14, 11, 20),
    },
    {
      id: 'cust_3',
      nickname: 'Mbak Yuni',
      whatsapp: '082198765432',
      creditLimit: 150000,
      createdAt: daysAgoISO(10, 15, 45),
    },
    {
      id: 'cust_4',
      nickname: 'Mas Dani',
      whatsapp: '',
      createdAt: daysAgoISO(7, 19, 10),
    },
    {
      id: 'cust_5',
      nickname: 'Teh Rina',
      whatsapp: '081355667788',
      creditLimit: 100000,
      createdAt: daysAgoISO(20, 8, 30),
    },
  ];

  const transactions = [
    // Bu Siti kasbon (lama 9 hari lalu + 2 hari lalu, sudah nyicil Rp 50.000) -> sisa Rp 128.500
    {
      id: 'tx_1',
      dateISO: daysAgoISO(9, 8, 40),
      paymentMethod: 'kasbon' as const,
      customerId: 'cust_1',
      customerName: 'Bu Siti',
      total: 109500,
      items: [
        { productId: 'prod_1', name: 'Beras Pulen 5 kg', price: 72000, qty: 1 },
        { productId: 'prod_2', name: 'Minyak Goreng 1 L', price: 18500, qty: 1 },
        { productId: 'prod_12', name: 'Detergen Bubuk 700 gr', price: 19000, qty: 1 },
      ],
    },
    {
      id: 'tx_2',
      dateISO: daysAgoISO(2, 16, 20),
      paymentMethod: 'kasbon' as const,
      customerId: 'cust_1',
      customerName: 'Bu Siti',
      total: 69000,
      items: [
        { productId: 'prod_4', name: 'Telur Ayam 1 kg', price: 29000, qty: 1 },
        { productId: 'prod_7', name: 'Gas Elpiji 3 kg', price: 22000, qty: 1 },
        { productId: 'prod_3', name: 'Gula Pasir 1 kg', price: 17500, qty: 1 },
        { productId: 'prod_5', name: 'Indomie Goreng', price: 3500, qty: 1 },
      ].slice(0, 3).concat(), // Wait let's make total exact!
    },
    // Pak Eko kasbon (melewati batas 100rb -> total 115.000)
    {
      id: 'tx_3',
      dateISO: daysAgoISO(12, 13, 15),
      paymentMethod: 'kasbon' as const,
      customerId: 'cust_2',
      customerName: 'Pak Eko (Bengkel)',
      total: 64000,
      items: [
        { productId: 'prod_6', name: 'Kopi Kapal Api Sachet (Isi 10)', price: 16000, qty: 2 },
        { productId: 'prod_13', name: 'Air Mineral 600 ml', price: 4000, qty: 8 },
      ],
    },
    {
      id: 'tx_4',
      dateISO: daysAgoISO(4, 17, 5),
      paymentMethod: 'kasbon' as const,
      customerId: 'cust_2',
      customerName: 'Pak Eko (Bengkel)',
      total: 51000,
      items: [
        { productId: 'prod_5', name: 'Indomie Goreng', price: 3500, qty: 10 },
        { productId: 'prod_6', name: 'Kopi Kapal Api Sachet (Isi 10)', price: 16000, qty: 1 },
      ],
    },
    // Mbak Yuni kasbon 5 hari lalu -> Rp 47.000
    {
      id: 'tx_5',
      dateISO: daysAgoISO(5, 10, 30),
      paymentMethod: 'kasbon' as const,
      customerId: 'cust_3',
      customerName: 'Mbak Yuni',
      total: 47000,
      items: [
        { productId: 'prod_9', name: 'Kecap Manis Sedang', price: 12000, qty: 1 },
        { productId: 'prod_14', name: 'Susu Kental Manis Kaleng', price: 13500, qty: 2 },
        { productId: 'prod_13', name: 'Air Mineral 600 ml', price: 4000, qty: 2 },
      ],
    },
    // Mas Dani kasbon hari ini -> Rp 28.000
    {
      id: 'tx_6',
      dateISO: daysAgoISO(0, 9, 12),
      paymentMethod: 'kasbon' as const,
      customerId: 'cust_4',
      customerName: 'Mas Dani',
      total: 28000,
      items: [
        { productId: 'prod_7', name: 'Gas Elpiji 3 kg', price: 22000, qty: 1 },
        { productId: 'prod_8', name: 'Galon Isi Ulang', price: 6000, qty: 1 },
      ],
    },
    // Teh Rina kasbon 11 hari lalu Rp 52.000 -> sudah LUNAS!
    {
      id: 'tx_7',
      dateISO: daysAgoISO(11, 14, 10),
      paymentMethod: 'kasbon' as const,
      customerId: 'cust_5',
      customerName: 'Teh Rina',
      total: 52000,
      items: [
        { productId: 'prod_4', name: 'Telur Ayam 1 kg', price: 29000, qty: 1 },
        { productId: 'prod_15', name: 'Tepung Terigu 1 kg', price: 13000, qty: 1 },
        { productId: 'prod_10', name: 'Teh Celup Kotak', price: 7500, qty: 1 },
      ],
    },
    // Transaksi Tunai hari ini
    {
      id: 'tx_8',
      dateISO: daysAgoISO(0, 8, 25),
      paymentMethod: 'tunai' as const,
      cashReceived: 100000,
      change: 9500,
      total: 90500,
      items: [
        { productId: 'prod_1', name: 'Beras Pulen 5 kg', price: 72000, qty: 1 },
        { productId: 'prod_2', name: 'Minyak Goreng 1 L', price: 18500, qty: 1 },
      ],
    },
    // Transaksi QRIS hari ini
    {
      id: 'tx_9',
      dateISO: daysAgoISO(0, 11, 40),
      paymentMethod: 'qris' as const,
      total: 42500,
      items: [
        { productId: 'prod_4', name: 'Telur Ayam 1 kg', price: 29000, qty: 1 },
        { productId: 'prod_14', name: 'Susu Kental Manis Kaleng', price: 13500, qty: 1 },
      ],
    },
  ];

  // Fix exact totals for tx_2 and tx_7 so item subtotals match tx.total 100%
  transactions[1].items = [
    { productId: 'prod_4', name: 'Telur Ayam 1 kg', price: 29000, qty: 1 },
    { productId: 'prod_7', name: 'Gas Elpiji 3 kg', price: 22000, qty: 1 },
    { productId: 'prod_3', name: 'Gula Pasir 1 kg', price: 17500, qty: 1 },
  ];
  transactions[1].total = 68500;

  transactions[6].items = [
    { productId: 'prod_4', name: 'Telur Ayam 1 kg', price: 29000, qty: 1 },
    { productId: 'prod_15', name: 'Tepung Terigu 1 kg', price: 13000, qty: 1 },
    { productId: 'prod_8', name: 'Galon Isi Ulang', price: 6000, qty: 1 },
    { productId: 'prod_13', name: 'Air Mineral 600 ml', price: 4000, qty: 1 },
  ];
  transactions[6].total = 52000;

  const costByProductId = new Map(products.map((p) => [p.id, p.costPrice]));
  for (const tx of transactions) {
    tx.items = tx.items.map((item) => ({
      ...item,
      costPrice: costByProductId.get(item.productId),
    }));
  }

  const kasbonPayments = [
    {
      id: 'pay_1',
      customerId: 'cust_1',
      customerName: 'Bu Siti',
      amount: 50000,
      dateISO: daysAgoISO(3, 10, 0),
      method: 'tunai' as const,
      note: 'Cicil sebagian dulu',
    },
    {
      id: 'pay_2',
      customerId: 'cust_5',
      customerName: 'Teh Rina',
      amount: 52000,
      dateISO: daysAgoISO(0, 10, 50),
      method: 'qris' as const,
      note: 'Lunas via QRIS',
    },
  ];

  return {
    storeName: 'Toko Ku',
    products,
    customers,
    transactions,
    kasbonPayments,
  };
}
