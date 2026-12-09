# Arsitektur Cashflowy

## Aplikasi

React + Vite menggunakan JavaScript/JSX, React Router DOM, dan Tailwind CSS v4
melalui plugin Vite. Komponen shadcn/ui berada di `components/ui/` dan dapat
disesuaikan di repositori. Tema mengikuti oranye, biru, kuning, dan krem brand.

`src/app/App.jsx` memasang provider Redux, TanStack Query, dan akun, lalu
merender `RouterProvider`. `src/app/routes/` berisi konfigurasi rute bersama
dan router dari `createBrowserRouter`; `src/app/store/` menyimpan preferensi UI.
Auth context berada di `src/contexts/`, sedangkan `src/lib/utils.js` menyediakan
helper penggabungan class CSS untuk komponen UI.

`MobileShell.jsx` menyediakan konten yang dapat di-scroll dan navigasi bawah.
Pada desktop lebar shell dibatasi 960 px; pada HP, tablet, dan layar pendek,
shell memenuhi viewport. Halaman auth/onboarding memakai shell tanpa navigasi
bawah. `src/styles/tokens.css` menyimpan variabel warna, ukuran, dan durasi;
`MotionProvider` menggunakan Framer Motion dengan `LazyMotion` dan preferensi
reduced motion. `PageTransition` menampilkan setiap halaman dengan fade dan
pergeseran 6 px selama 180 ms, tanpa menunda perpindahan halaman. Perubahan
filter, query string, atau data pada halaman yang sama tidak mengulang transisi
atau mereset formulir. Reduced motion menonaktifkan animasi masuk halaman.
`animations.css` menangani popup dan respons tekan/hover yang ringan; gerak
hover hanya berlaku pada pointer presisi dan dinonaktifkan untuk reduced motion.

Komponen dibagi menjadi `layout/`, `forms/`, `finance/`, `providers/`, dan `ui/`.
`src/constants/` hanya memuat data konfigurasi; schema validasi record berada
di `src/schemas/`, dan fungsi pengolahan data tetap berada di `src/helpers/`.

## Aliran data

1. `AuthProvider` mengamati sesi Firebase Auth. Login tersimpan di `sessionStorage` selama tab terbuka dan cache Firestore berada di memori.
2. `useFinance` mengelompokkan cache menurut UID dan versi sesi. Akun berizin dapat tetap membaca Firestore ketika backend simpan terputus.
3. Layanan di `src/services/firestore/` membaca data melalui SDK dan mengirim mutasi melalui `cashflowyCommand`. Build Vercel mengirimkannya ke `/api/cashflowyCommand` pada domain yang sama.
4. Zod memvalidasi formulir. Firestore Rules memeriksa akses baca dan layanan di `src/firebase/functions/` memeriksa izin serta konsistensi setiap mutasi.
5. Setelah mutasi berhasil, TanStack Query menginvalidasi cache data pengguna.

Redux Toolkit menyimpan preferensi UI, termasuk bulan dashboard dan visibilitas
saldo. Formulir memakai React Hook Form dan Zod; transaksi tidak diduplikasi ke Redux.

## Model keuangan

- Nominal disimpan sebagai bilangan bulat rupiah, dibatasi 9 triliun per nilai.
- Backend memperbarui saldo wallet bersama transaksi yang memengaruhinya.
- Transfer merupakan satu record dengan wallet asal dan tujuan berbeda.
  Transfer tidak menambah pemasukan atau pengeluaran keseluruhan.
- Tanggal transaksi disimpan sebagai Firestore `Timestamp`. Periode anggaran dan ringkasan backend memakai zona `Asia/Jakarta`.
- Pemakaian anggaran mengikuti pengeluaran untuk kategori dan periode anggaran yang dipilih.
- Kontribusi mencatat progres tujuan tabungan tanpa mendebit wallet atau menghubungi bank.
- Laporan dan grafik menggunakan catatan pengguna, termasuk empty state ketika kosong.

## Batas implementasi

Layar histori memuat catatan pengguna untuk filter dan laporan. Query data memakai cache 30 detik dan dimuat ulang setelah mutasi. Untuk bentuk query dan indeks yang tersedia, lihat [skema Firestore](../firebase/FIRESTORE_SCHEMA.md).

Peringatan budget tersedia di dalam aplikasi. Pengiriman push notification,
OCR struk, integrasi bank, dan penjadwalan server belum diimplementasikan.
