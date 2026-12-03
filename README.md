# Cashflowy

Cashflowy adalah proyek aplikasi keuangan pribadi untuk mencatat pemasukan,
pengeluaran, transfer antar-wallet, anggaran, dan tujuan tabungan.

## Struktur proyek

```text
Cashflowy/
├── applications/     # Kode aplikasi dan konfigurasi pengembangan
├── documentations/   # Dokumentasi teknis, status, dan arah pengembangan
├── designs/          # Mockup, aset gambar, logo, dan referensi brand
└── README.md
```

- [Applications](applications/README.md): teknologi yang tersedia dan cara menjalankan aplikasi.
- [Documentations](documentations/README.md): status implementasi dan arah aplikasi mobile.
- [Designs](designs/README.md): inventaris mockup, ilustrasi, dan brand.

## Status

Kode saat ini menggunakan React, Vite, Redux, Tailwind CSS/DaisyUI, dan Firebase.
Implementasi masih berupa prototipe dengan daftar, tambah, dan hapus pemasukan.
Halaman pengeluaran serta autentikasi belum lengkap.

Arah mobile yang dibahas adalah Flutter + Dart dengan Firebase Auth dan Cloud
Firestore. Implementasi Flutter belum tersedia. Mockup menggambarkan cakupan
produk yang lebih luas daripada fitur yang sudah diimplementasikan.

## Menjalankan aplikasi saat ini

Memerlukan Node.js dan npm yang kompatibel dengan Vite 6.

```sh
cd applications
npm ci
npm run dev
```

Perintah npm dijalankan dari `applications/`. Detail konfigurasi dan perintah
lain tersedia di [README aplikasi](applications/README.md).
