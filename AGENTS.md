# Aturan Pengembangan & Deployment — Yulitiani Hub

Aturan ini **WAJIB** diikuti pada setiap sesi pengembangan project ini:

## 1. Pemisahan Branch (Dev vs Live)
- **`main` (LIVE / Production)**: Hanya berisi versi stabil yang sudah disetujui user untuk tayang live.
- **`dev` (Development)**: Semua proses pengembangan fitur baru, perbaikan bug, refactoring, dan uji coba lokal **WAJIB** dilakukan di branch `dev` (atau feature branch dari `dev`).
- **DILARANG** melakukan edit atau commit langsung di branch `main`.

## 2. Tidak Ada Auto-Deploy (Menunggu Perintah Khusus User)
- **JANGAN PERNAH** melakukan merge ke `main`, `git push origin main`, deploy ke Vercel/Netlify production, atau memperbarui deployment Live tanpa **perintah eksplisit** dari user (misalnya: *"deploy ke live"*, *"merge ke main"*, atau *"rilis production"*).
- Setelah selesai mengerjakan perubahan di branch `dev`, cukup verifikasi dengan `npm run build` dan uji di local dev (`http://localhost:5175`), lalu laporkan hasilnya kepada user untuk direview terlebih dahulu.

## 3. Pemisahan Environment & Database
- Pengembangan lokal menggunakan `.env` (pointing ke Spreadsheet / Apps Script **Development** atau Mode Demo) agar tidak mengganggu data transaksi live.
- Environment **Live / Production** (misal di Vercel/Netlify Environment Variables) menggunakan Spreadsheet & Apps Script **Production** terpisah.

## 4. Prosedur Rilis ke Live (Hanya Jika Diminta User)
Saat user memberi perintah khusus untuk merilis ke Live:
1. Pastikan seluruh perubahan di `dev` sudah di-commit dan `npm run build` lolos tanpa error.
2. Merge `dev` ke `main`.
3. Push `main` ke GitHub (`git push origin main`), lalu **WAJIB jalankan `npx --yes vercel --prod --yes`** dari branch `main` agar aplikasi live di `https://tiabusiness-hub.vercel.app` benar-benar terbarui (karena Vercel tidak terhubung auto-deploy GitHub). Jika ada perubahan di `apps-script/Code.gs`, jalankan juga `npx --yes @google/clasp push -f` & `npx --yes @google/clasp deploy -i AKfycbz2C5xF8gPtMl0yu0tJNz0IiixN9DN0UnbtQZ1sJCi3IkrxKDhAN-Bjso1RHi1ng3n3` dari folder `apps-script/` — **hanya jika diminta user**.
4. Kembali checkout ke branch `dev` agar pengembangan berikutnya tetap aman terpisah dari `main`.
