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

1. Firebase Auth mengamati sesi melalui AuthProvider.
2. Hook useFinance menjalankan query dengan key yang menyertakan UID.
3. Domain service memanggil operasi Firestore di path milik pengguna.
4. Zod memvalidasi payload; Security Rules mengulangi validasi akses dan data di server.
5. Setelah mutation berhasil, TanStack Query menginvalidasi data pengguna.

Redux Toolkit menyimpan preferensi UI, termasuk bulan dashboard dan visibilitas
saldo. Formulir memakai React Hook Form dan Zod; transaksi tidak diduplikasi ke Redux.

## Model keuangan

- Nominal disimpan sebagai bilangan bulat rupiah, dibatasi 9 triliun per nilai.
- Saldo wallet dihitung dari saldo awal dan riwayat transaksi.
- Transfer merupakan satu record dengan wallet asal dan tujuan berbeda.
  Transfer tidak menambah pemasukan atau pengeluaran keseluruhan.
- Tanggal transaksi disimpan sebagai tanggal/jam lokal tanpa konversi UTC agar
  periode laporan mengikuti tanggal yang dipilih pengguna.
- Budget dihitung dari pengeluaran pada kategori dan bulan yang sesuai.
- Tujuan tabungan menyimpan target dan progres yang diisi pengguna; pencatatan
  ini tidak memindahkan uang atau menghubungi bank/e-wallet.
- Laporan dan grafik menggunakan catatan pengguna, termasuk empty state ketika kosong.

## Batas implementasi

Firestore saat ini dibaca per koleksi pengguna, lalu difilter di browser untuk
ringkasan dan laporan. Query memakai cache 30 detik dan invalidasi setelah
mutation; belum menggunakan listener realtime lintas perangkat. Dataset besar
memerlukan pagination/query terarah dan agregasi server sesuai kebutuhan nyata.

Peringatan budget tersedia di dalam aplikasi. Pengiriman push notification,
OCR struk, integrasi bank, dan penjadwalan server belum diimplementasikan.
