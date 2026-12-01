# SampPick

Sistem permintaan penjemputan sampah, progres pengguna, misi lingkungan, dan operasional operator. Dibangun ulang dari rancangan HTML/CSS/JS terlampir agar data pengguna tidak lagi bercampur dengan contoh dan simulasi.

## Menjalankan

Node.js >= 22.13 diperlukan. Instal sesuai lockfile (`npm ci`). `npm run dev` menjalankan Vinext; `npm run build` menghasilkan Worker dan aset. `.openai/hosting.json` mendeklarasikan binding D1 `DB`. Login produksi menggunakan identitas Sites; halaman bisa ditinjau tanpa data akun dalam preview.

1. Jalankan `npm run build` untuk menghasilkan konfigurasi lokal `dist/server/wrangler.json`.
2. Terapkan file SQL dalam `drizzle/` berurutan sesuai migrasi yang belum diterapkan, dengan perintah di bawah.
3. Jalankan `npm run dev` atau gunakan pengelola preview Sites.

```sh
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0000_dusty_lightspeed.sql
```

Ganti nama file untuk migrasi 0001 dan 0002. Jangan menerapkan migrasi yang sama dua kali. Penyebaran Sites menerapkan migrasi produksi secara terpisah. Katalog master diprovisikan oleh server ketika akun pertama kali mengakses API, di luar migrasi skema.

## Login dan peran

Masuk dan keluar memakai navigasi platform `/signin-with-chatgpt` dan `/signout-with-chatgpt`. Identitas tidak berasal dari field yang dikirim browser. Identitas yang belum memiliki profil mengisi nama melalui Daftar. Server membuat satu profil per ID terverifikasi. Masuk membuka profil yang sudah ada. Setiap akun baru memperoleh peran customer, saldo 0, poin 0, dan daftar pesanan kosong.

Peran operator hanya dapat diatur pengelola basis data melalui akses administratif tepercaya, setelah pengguna mendaftarkan profilnya. Jangan membuat tombol promosi peran untuk pelanggan. Setelah role pada tabel users diubah menjadi operator untuk ID akun yang benar, masuk ulang atau muat ulang: menu Operasional muncul. Jangan mengubah peran berdasarkan email dari input pengguna. Tidak ada akun atau kata sandi administrator bawaan.

Operator melihat maksimal 100 pesanan dan tiket terbaru; dapat memperbarui status berurutan, memasukkan berat aktual per jenis, dan menutup tiket. Proses status Diajukan → Dikonfirmasi → Menuju lokasi → Penimbangan → Selesai. Pengguna dapat mengubah tanggal/membatalkan sebelum konfirmasi. Penimbangan terverifikasi mengkreditkan ledger sekali. Mengaktifkan role produksi memerlukan keputusan pemilik dan tidak dilakukan otomatis pada akun pengguna.

## Verifikasi

```sh
npx tsc --noEmit
node tests/integration.mjs
npm run build
```

Pengujian integrasi mengompilasi handler API asli, mengganti hanya batas identitas/DB dengan adapter uji, dan menjalankannya terhadap SQLite sementara di memori. Tidak memodifikasi data produksi. Pengujian browser terpisah memeriksa navigasi, pencarian katalog, wizard, validasi, dan peta. Login produksi dan akses GPS tetap bergantung sesi/izin perangkat pengguna.

Lihat `docs/ERD-dan-arsitektur.md` untuk ERD aktual, aturan bisnis, alur status, dan batas operasional. `docs/Laporan-pengujian.md` merekam cakupan verifikasi. Detail dan kode tidak memuat kredensial. Folder runtime, node_modules, basis data lokal, dan dist tidak termasuk sumber Git.
