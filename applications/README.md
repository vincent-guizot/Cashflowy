# Applications

Kode aplikasi berada langsung di folder ini.

## Pengembangan

Gunakan Node.js 22.12+ atau 24 LTS dengan npm.

```sh
npm ci
npm --prefix src/firebase/functions ci
npm run dev
npm run build
npm run preview
npm run lint
npm test
```

Jalankan perintah tersebut dari `applications/`. `dist/` merupakan hasil
build produksi. Hosting SPA perlu meneruskan rute yang tidak berupa file ke
`index.html` agar tautan langsung dan reload halaman dapat digunakan.

Server pengembangan dan preview menggunakan [http://127.0.0.1:5575](http://127.0.0.1:5575).
Port ditetapkan secara ketat; jika 5575 sedang dipakai, Vite berhenti dengan
pesan kesalahan agar alamat aplikasi tetap konsisten.

## Struktur sumber

| Folder                      | Tanggung jawab                                                                 |
| --------------------------- | ------------------------------------------------------------------------------ |
| `src/layouts/`              | MobileShell dan pembungkus navigasi                                            |
| `src/pages/`                | Akun, onboarding, dashboard, transaksi, wallet, laporan, budget, goals, profil |
| `src/components/ui/`        | Komponen shadcn/ui yang ditambahkan melalui CLI                                |
| `src/components/providers/` | Provider akun                                                                  |
| `src/components/shared.jsx` | Header, empty state, pemilih bulan, dan daftar transaksi                       |
| `src/routes/`               | Rute dan lazy loading halaman                                                  |
| `src/store/`                | Redux Toolkit untuk state UI                                                   |
| `src/hooks/`                | Hook akun dan TanStack Query                                                   |
| `src/services/`             | Operasi akun dan akses data                                                    |
| `src/services/firestore/`   | Service transaksi, wallet, budget, goals, dan profil                           |
| `src/firebase/`             | Inisialisasi SDK, pengaturan emulator, rules, dan indeks                        |
| `src/firebase/functions/`   | Paket backend Node.js untuk callable Cloud Functions                           |
| `src/helpers/`              | Format rupiah, tanggal, perhitungan dan filter                                 |
| `src/constants/`            | Kategori, validasi Zod, dan pemetaan aset                                      |
| `src/styles/`               | Tailwind v4, warna brand, dan responsive shell                                 |
| `src/assets/`               | Aset WebP yang dioptimalkan dari desain asli                                   |
| `tests/`                    | Pengujian rules menggunakan emulator                                           |

## Firebase

Saat belum login, aplikasi menampilkan **mode demo** dengan data contoh yang
terhubung antarhalaman: wallet, pemasukan, pengeluaran, transfer, budget, dan
tujuan tabungan. Tersedia minimal dua item per jenis utama serta riwayat enam
bulan untuk mencoba grafik, filter, detail, dan ekspor laporan. Tanggal mengikuti
periode saat aplikasi dibuka. Sumber data berada di `src/services/demo/finance.js`.

Mode demo hanya untuk pratinjau; penyimpanan dan penghapusan tetap nonaktif.
Data contoh tidak dikirim ke Firebase. Setelah login, aplikasi menggunakan data
akun saja; koleksi kosong dan kegagalan koneksi tetap ditampilkan apa adanya.

Salin `.env.example` ke `.env.local`, isi konfigurasi proyek milik Anda,
lalu restart Vite. File environment lokal diabaikan Git. Konfigurasi hardcoded
dan nama variabel template lama sudah tidak digunakan.

Penyimpanan aktif setelah konfigurasi lengkap, pengguna memiliki izin Cashflowy,
dan backend menerima inisialisasi akun. Data berada di
`apps/cashflowy/users/{uid}/...`. Pembacaan memakai SDK Firestore; seluruh
penulisan melalui callable `cashflowyCommand`. Backend mengubah ledger, saldo,
budget, dan ringkasan dalam transaksi atomik. Keberhasilan ditampilkan setelah
backend mengonfirmasi commit; operasi keuangan memerlukan koneksi.

Panduan lengkap dan perintah pengujian emulator ada di
[panduan Firebase](../documentations/firebase/README.md).

## Pemeriksaan

`npm test` menjalankan tes UI dan logika dalam jsdom, tanpa menghubungi
Firebase produksi. Untuk pengujian otorisasi, jalankan `npm run test:rules`;
perintah ini membutuhkan Java 21+ dan mengunduh emulator resmi saat pertama kali.

`npm run test:backend` menjalankan unit backend. `npm run test:database`
menjalankan Auth, Firestore, Functions, rules, dan pengujian transaksi nyata
di project lokal `demo-cashflowy`, kemudian menghentikan emulator.

Halaman formulir menggunakan React Hook Form + Zod. Redux menyimpan state UI;
TanStack Query menangani cache dan invalidasi data setelah perubahan berhasil.
