# Applications

Kode aplikasi berada langsung di folder ini.

## Pengembangan

Gunakan Node.js 22.12 atau yang lebih baru dalam seri 22, atau Node.js 24 LTS.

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

Untuk akses web dari HP, `vercel.json` membangun aplikasi dengan
`npm run build -- --mode vercel` dan meneruskan rute aplikasi ke `index.html`.
Build Vercel menggunakan `/api/cashflowyCommand` pada domain yang sama untuk
menyimpan transaksi. [Konfigurasi Vercel](../documentations/firebase/README.md#vercel-untuk-akses-web-dari-hp)

## Struktur sumber

| Folder                      | Tanggung jawab                                                                 |
| --------------------------- | ------------------------------------------------------------------------------ |
| `api/`                      | Endpoint HTTPS Cashflowy untuk Vercel                                           |
| `public/`                   | Favicon Cashflowy dan aset statis yang disalin saat build                        |
| `src/layouts/`              | MobileShell dan pembungkus navigasi                                            |
| `src/pages/`                | Akun, onboarding, dashboard, transaksi, wallet, laporan, budget, goals, profil |
| `src/components/ui/`        | Komponen shadcn/ui yang ditambahkan melalui CLI                                |
| `src/app/`                  | App, provider aplikasi, konfigurasi createBrowserRouter, dan Redux store        |
| `src/components/layout/`    | Brand, header, dan section halaman                                              |
| `src/components/forms/`     | Field dan pemilih penyedia e-wallet                                             |
| `src/components/finance/`   | Kartu statistik, ikon wallet/kategori, dan daftar transaksi                     |
| `src/components/providers/` | Provider akun                                                                  |
| `src/contexts/`             | Context sesi akun yang digunakan provider dan hook                             |
| `src/hooks/`                | Hook akun dan TanStack Query                                                   |
| `src/services/`             | Operasi akun dan akses data                                                    |
| `src/services/firestore/`   | Service transaksi, wallet, budget, goals, dan profil                           |
| `src/firebase/`             | Inisialisasi SDK, pengaturan emulator, rules, dan indeks                        |
| `src/firebase/functions/`   | Layanan tulis Node.js yang dipakai backend lokal, Vercel, dan callable Firebase  |
| `src/helpers/`              | Format rupiah, tanggal, perhitungan dan filter                                 |
| `src/constants/`            | Kategori, daftar koleksi, penyedia e-wallet, dan pemetaan aset                   |
| `src/schemas/`              | Validasi record dengan Zod                                                      |
| `src/styles/`               | Tokens, base, layout responsif, kalender, dan animasi CSS                       |
| `src/assets/`               | Aset WebP yang dioptimalkan dari desain asli                                   |
| `tests/`                    | Pengujian rules menggunakan emulator                                           |

## Firebase

Halaman keuangan menampilkan data Firestore milik akun yang sedang masuk.
Saat keluar, tampilan kembali kosong. Jika pembacaan Firestore gagal, aplikasi
menampilkan pesan kesalahan.

Salin `.env.example` ke `.env.local`, isi konfigurasi proyek milik Anda,
lalu restart Vite. Git mengabaikan file konfigurasi lokal.

Penyimpanan aktif setelah konfigurasi lengkap, pengguna memiliki izin Cashflowy,
dan backend menerima inisialisasi akun. Data berada di
`apps/cashflowy/users/{uid}/...`. Pembacaan memakai SDK Firestore; seluruh
penulisan melalui callable `cashflowyCommand`. Backend mengubah ledger, saldo,
budget, dan ringkasan dalam transaksi atomik. Keberhasilan ditampilkan setelah
backend mengonfirmasi commit; operasi keuangan memerlukan koneksi.

Backend lokal berjalan di `127.0.0.1:5576` melalui `npm run backend:spark`.
Saat backend simpan tidak dapat dihubungi, akun berizin masuk mode baca selama
Firestore dapat diakses. Sesi login berlaku untuk tab aktif melalui
`sessionStorage`, dan cache Firestore hanya disimpan di memori.

Panduan lengkap dan perintah pengujian emulator ada di
[panduan Firebase](../documentations/firebase/README.md).

## Pemeriksaan

`npm test` menjalankan tes UI dan logika dalam jsdom, tanpa menghubungi
Firebase produksi. Untuk pengujian otorisasi, jalankan `npm run test:rules`;
perintah ini membutuhkan Java 21+ dan mengunduh emulator resmi saat pertama kali.

`npm run test:backend` menjalankan unit backend. `npm run test:database`
menjalankan Auth, Firestore, Functions, rules, dan pengujian transaksi nyata
di project lokal `demo-cashflowy`, kemudian menghentikan emulator.

`npm run format:check` memeriksa format dengan Prettier dan plugin Tailwind.
`npm run format` menerapkan format ke berkas aplikasi yang tidak diabaikan.

Halaman formulir menggunakan React Hook Form + Zod. Redux menyimpan state UI;
TanStack Query menangani cache dan invalidasi data setelah perubahan berhasil.
