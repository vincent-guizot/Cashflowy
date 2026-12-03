# Pemetaan mockup dan rute

Inventaris sumber berisi 45 gambar termasuk versi alternatif; aplikasi
menggabungkan varian untuk fungsi yang sama menjadi halaman yang konsisten.

| Kelompok desain | Rute aplikasi |
| --- | --- |
| Splash | `/splash` |
| Tiga onboarding | `/onboarding/1`, `/onboarding/2`, `/onboarding/3` |
| Login, daftar, lupa password, setup | `/login`, `/register`, `/forgot-password`, `/setup` |
| Dashboard | `/` |
| Arus kas dan ringkasan | `/cash-flow`, `/financial-summary` |
| Transaksi terbaru | `/recent-transactions` |
| Semua/pemasukan/pengeluaran/transfer | `/transactions` dengan query `type` |
| Tambah, detail, edit transaksi | `/transactions/new`, `/transactions/:id`, `/transactions/:id/edit` |
| Pencarian dan filter | `/transactions/search`, `/transactions/filter` |
| Wallet | `/wallets`, `/wallets/:id` |
| Tujuan tabungan | `/goals` |
| Ringkasan laporan | `/reports` |
| Laporan pemasukan/pengeluaran | `/reports/income`, `/reports/expense` |
| Arus kas, perbandingan, kategori | `/reports/cash-flow`, `/reports/comparison`, `/reports/categories` |
| Laporan kustom | `/reports/custom` |
| Budget overview, tambah, edit | `/budgets`, `/budgets/new`, `/budgets/:id/edit` |
| Peringatan, riwayat, kalender | `/budgets/alerts`, `/budgets/history`, `/budgets/calendar` |
| Pengaturan dan template budget | `/budgets/settings`, `/budgets/templates` |
| Profil dan preferensi | `/profile` |

Versi laporan di `reports/v1/` diperlakukan sebagai alternatif.
Halaman edit budget mengikuti arah V2; komponen budget dashboard mengarah ke
modul budget yang sama. Tambah/edit wallet dan goals memakai formulir di dalam
halaman, karena mockup hanya menyediakan overview/detail.

Aset asli tetap ada di `designs/`. Versi WebP di `applications/src/assets/images/`
digunakan untuk mengurangi ukuran unduhan. Teks, formulir, daftar, grafik, dan
navigasi diimplementasikan sebagai UI React, bukan gambar layar utuh.
