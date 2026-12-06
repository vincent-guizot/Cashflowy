# Arsitektur Cashflowy

## Aplikasi

React + Vite menggunakan JavaScript/JSX, React Router DOM, dan Tailwind CSS v4
melalui plugin Vite. Komponen shadcn/ui berada di `components/ui/` dan dapat
disesuaikan di repositori. Tema mengikuti oranye, biru, kuning, dan krem brand.

`MobileShell.jsx` menyediakan status bar visual, konten yang dapat di-scroll,
serta navigasi bawah. Pada desktop lebar shell dibatasi 430 px dengan shadow;
pada viewport 520 px ke bawah, shell memenuhi layar. Halaman auth/onboarding
memakai shell tanpa navigasi bawah. Motion menghormati preferensi reduced motion.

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
