# Panduan Setup Database Google Sheets + Apps Script

Panduan ini khusus untuk menghubungkan **Yulitiani Hub** ke satu Google Spreadsheet bersama milik akun **`heejoojeda@gmail.com`**, sehingga aman dipakai di banyak perangkat dan banyak akun staf secara bersamaan.

---

## Langkah 1 — Buat Google OAuth Client ID (untuk Login Google)

1. Buka [Google Cloud Console](https://console.cloud.google.com/) dan login dengan **`heejoojeda@gmail.com`**.
2. Buat Project baru (misal: `Yulitiani Hub`).
3. Buka menu **APIs & Services → OAuth consent screen**:
   - Pilih **External** → klik **Create**.
   - Isi *App name* (`Yulitiani Hub`), *User support email* (`heejoojeda@gmail.com`), dan *Developer contact* (`heejoojeda@gmail.com`).
   - Pada bagian **Scopes**, tidak perlu tambah scope khusus (cukup default `email`, `profile`, `openid`).
   - Pada bagian **Test users**, tambahkan `heejoojeda@gmail.com` dan email Gmail staf yang akan ikut login (atau klik **Publish App** agar semua akun Gmail yang terdaftar di sheet Pengguna bisa login tanpa perlu didaftarkan satu per satu di Google Cloud).
4. Buka menu **APIs & Services → Credentials → Create Credentials → OAuth client ID**:
   - Application type: **Web application**
   - Name: `Yulitiani Hub Web`
   - **Authorized JavaScript origins**: tambahkan:
     - `http://localhost:5173` (untuk menjalankan di komputer lokal)
     - Domain produksi Anda nanti (misal `https://yulitiani-hub.vercel.app`)
5. Klik **Create**, lalu **salin Client ID** (berakhiran `.apps.googleusercontent.com`).

---

## Langkah 2 — Buat Spreadsheet & Pasang Apps Script

1. Buka [Google Sheets](https://sheets.google.com) dengan akun **`heejoojeda@gmail.com`**.
2. Buat **Blank spreadsheet** baru, beri nama misalnya **`Yulitiani Hub Database`**.
3. Di menu atas Spreadsheet, klik **Extensions → Apps Script**.
4. Hapus seluruh kode bawaan di `Code.gs`, lalu salin-tempel seluruh isi file `apps-script/Code.gs` dari project ini.
5. Pada bagian atas `Code.gs`, ubah baris `GOOGLE_CLIENT_ID`:
   ```javascript
   const OWNER_EMAIL = 'heejoojeda@gmail.com';
   const GOOGLE_CLIENT_ID = 'TEMPEL_CLIENT_ID_ANDA.apps.googleusercontent.com';
   ```
6. Klik ikon **Save (Ctrl+S)**.
7. Pada toolbar atas editor Apps Script, pilih fungsi **`setup`** lalu klik **Run**:
   - Akan muncul permintaan izin (*Authorization required*) → klik **Review permissions** → pilih `heejoojeda@gmail.com` → **Advanced → Go to ... (unsafe) → Allow**.
   - Setelah selesai, kembali ke Spreadsheet: otomatis terbentuk 10 sheet (`Pengguna`, `Produk`, `Penjualan`, `AkunKeuangan`, `ArusKas`, `Anggaran`, `Pegawai`, `Absensi`, `Penggajian`, `Pengaturan`).

---

## Langkah 3 — Deploy sebagai Web App

1. Di editor Apps Script, klik tombol **Deploy → New deployment**.
2. Klik ikon gerigi (*Select type*) → pilih **Web app**.
3. Atur konfigurasi:
   - **Description**: `Yulitiani Hub API v1`
   - **Execute as**: **Me (`heejoojeda@gmail.com`)**
   - **Who has access**: **Anyone**
     *(Catatan: "Anyone" hanya berarti URL API bisa dipanggil oleh browser. Setiap request tetap diverifikasi token Google-nya dan dicocokkan dengan sheet `Pengguna` di dalam kode.)*
4. Klik **Deploy**, lalu **salin Web app URL** (formatnya `https://script.google.com/macros/s/.../exec`).

> **Tips jika nanti mengedit `Code.gs`:** klik **Deploy → Manage deployments → ikon pensil (Edit) → pilih New version → Deploy**, supaya URL `/exec` tetap sama.

---

## Langkah 4 — Hubungkan ke Aplikasi Web

Ada 2 cara memasukkan **Web App URL** dan **Client ID**:

- **Cara 1 (langsung di halaman Login):**
  1. Buka aplikasi di browser (`http://localhost:5173`).
  2. Isi **URL Web App Google Apps Script** dan **Google OAuth 2.0 Client ID**.
  3. Klik **Masuk dengan Google** menggunakan akun **`heejoojeda@gmail.com`**.
- **Cara 2 (otomatis untuk semua perangkat saat deploy ke Vercel/Netlify):**
  1. Buat file `.env` (salin dari `.env.example`):
     ```env
     VITE_GOOGLE_CLIENT_ID=xxxx.apps.googleusercontent.com
     VITE_APPS_SCRIPT_URL=https://script.google.com/macros/s/xxxx/exec
     ```
  2. Saat di-deploy, staf cukup membuka link aplikasi lalu klik **Masuk dengan Google** tanpa perlu mengetik URL maupun Client ID.

---

## Langkah 5 — Menambah Staf (Multi-User & Multi-Device)

1. Login sebagai Owner (`heejoojeda@gmail.com`).
2. Masuk ke menu **Pengaturan & Sheets → Hak Akses & Pengguna (RBAC)**.
3. Tambahkan nama, alamat Gmail staf, dan role-nya (`Kasir`, `Staf Keuangan`, `HRD`, atau `Owner`).
4. Staf tersebut sekarang bisa login dari HP/laptop masing-masing menggunakan akun Gmail mereka dan langsung bekerja pada satu database Google Sheets yang sama tanpa saling menimpa.
