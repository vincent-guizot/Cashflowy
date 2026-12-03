# Documentations

Folder ini menjadi tempat dokumentasi kebutuhan, arsitektur, model data,
pengujian, dan panduan operasional Cashflowy saat dokumen tersebut dibuat.
Saat ini ringkasan proyek tersedia di README ini.

## Status implementasi

- Kode aplikasi berada langsung di [applications](../applications/README.md).
- Implementasi saat ini adalah prototipe React + Firebase, dengan fitur pemasukan.
- Pengeluaran dan autentikasi masih belum lengkap.
- Flutter belum diimplementasikan; belum ada konfigurasi build Android/iOS.
- Perubahan struktur folder tidak mengubah logika aplikasi atau data Firebase.

## Arah aplikasi mobile

Stack yang dibahas adalah Flutter + Dart, Riverpod, go_router, Firebase Auth,
dan Cloud Firestore. Cloud Functions dapat ditambahkan jika ada proses yang
memerlukan eksekusi server. Ini merupakan arah pengembangan, bukan daftar
dependensi yang sudah terpasang.

Cakupan visual meliputi onboarding dan akun, dashboard, transaksi, wallet,
laporan, budget, dan ringkasan tujuan tabungan. Detailnya tersedia dalam
[inventaris desain](../designs/README.md).

Sebelum implementasi mobile, perlu dipetakan navigasi, model transaksi dan
wallet, aturan akses pengguna, perilaku offline, serta perhitungan laporan.
Layar profil dan beberapa alur lanjutan belum memiliki mockup tersendiri
dalam inventaris saat ini.

## Sumber acuan

- [README utama](../README.md)
- [Kode aplikasi dan perintah pengembangan](../applications/README.md)
- [Mockup](../designs/mockups/README.md)
- [Aset gambar](../designs/assets/README.md)
- [Paket brand dan onboarding](../designs/Cashflowy_Mobile_App_V1/README.md)
