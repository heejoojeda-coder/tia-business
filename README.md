# Yulitiani Hub — Portal Bisnis Terpadu

Portal hub berbasis web (React + Vite + Tailwind CSS) yang berisi 3 modul aplikasi. Database disimpan di **Google Sheets** di Google Drive milik Owner (`heejoojeda@gmail.com`) melalui **Google Apps Script Web App**, sehingga aman dipakai di banyak perangkat dan banyak akun secara bersamaan.

| Modul | Fitur |
|---|---|
| 🛒 **Kasir Penjualan (POS)** | Kasir dengan keranjang, diskon, pajak, 4 metode bayar, cetak struk, manajemen produk & stok, riwayat transaksi, export CSV |
| 💰 **Manajemen Keuangan** | Arus kas masuk/keluar, multi akun kas/bank/e-wallet, grafik 6 bulan, anggaran bulanan, laporan laba rugi |
| 👥 **Manajemen Kepegawaian** | Data pegawai, absensi harian & rekap bulanan, penggajian (bonus/potongan), slip gaji |

**Integrasi otomatis antar modul (dieksekusi atomik di server Apps Script):**
- Setiap transaksi kasir → otomatis mengurangi stok (dengan validasi stok di server) & tercatat sebagai *pemasukan* di modul Keuangan.
- Setiap pembayaran gaji di HRD → otomatis tercatat sebagai *pengeluaran* di modul Keuangan.

## Menjalankan

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # hasil produksi di folder dist/
```

## Arsitektur Database Multi-Device (Google Sheets + Apps Script)

- **Satu Spreadsheet Bersama**: Apps Script berjalan atas nama Owner (`heejoojeda@gmail.com`), sehingga semua staf yang login dengan Gmail masing-masing menulis ke Spreadsheet yang sama.
- **Anti Saling Timpa (`LockService`)**: Setiap transaksi/edit dikunci bergantian di server dan mengembalikan data terbaru.
- **Auto-Refresh**: Aplikasi otomatis menyinkronkan data terbaru setiap 30 detik (plus tombol sinkron manual).
- **Verifikasi Role di Server**: Token Google pengguna diverifikasi oleh Apps Script dan dicocokkan dengan sheet `Pengguna`. Email yang tidak terdaftar ditolak otomatis.
- **Mode Demo / Lokal**: Tetap tersedia untuk uji coba langsung di browser tanpa setup Google terlebih dahulu.

## Setup Google Sheets & Apps Script

Ikuti langkah lengkap di [apps-script/PANDUAN_SETUP.md](apps-script/PANDUAN_SETUP.md).

## Struktur Project

```
apps-script/
├── Code.gs                     # Backend Google Apps Script (Google Sheets + LockService + RBAC)
└── PANDUAN_SETUP.md            # Panduan langkah demi langkah untuk heejoojeda@gmail.com
src/
├── context/AppContext.tsx      # State global, RBAC, sinkronisasi Google Sheets, aksi semua modul
├── services/sheetsApi.ts       # Login Google (GIS) + klien HTTP Google Apps Script
├── data/seedData.ts            # Data contoh untuk Mode Demo & default hak akses
├── types/index.ts              # Tipe data semua modul
├── components/                 # Layout portal & komponen UI
└── pages/                      # Login, PortalHub, PosModule, FinanceModule, HrModule, SettingsPage
```
