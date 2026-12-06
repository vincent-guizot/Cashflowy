# Firebase dan Firestore

## TownHall

Proyek Firebase menggunakan nama tampilan **TownHall**, project ID **privatestack-prod**, dan database **(default)** Native Standard di **asia-southeast2** (Jakarta). Project ID tetap setelah penggantian nama. Cashflowy Web App ID: 1:977288721315:web:48b5f5023b19f6dfb8e016.

Konfigurasi SDK nyata tersedia pada applications/.env.local yang diabaikan Git. Tidak ada service account key di aplikasi. Storage opsional dan belum diprovisikan pada setup ini.

## Fondasi V1

- [Skema, tipe field, rumus, dan indeks](FIRESTORE_SCHEMA.md).
- [Pemetaan 45 aset desain + 5 state UI ke database](../application/UI_DATABASE_MAPPING.md).
- [Laporan implementasi dan batas operasional](FIRESTORE_IMPLEMENTATION.md).

Cashflowy memakai root logis users dan systemBudgetTemplates di bawah apps/cashflowy. Data MouthJournal tetap di apps/mouthjournal. Root users lama tidak dipindahkan atau dihapus otomatis.

Profil berada pada dokumen user, preferensi pada settings/general dan budgetSettings/default. Ledger transactions menyimpan pemasukan, pengeluaran, serta transfer dalam satu koleksi. Goal memakai savingGoals dan goalContributions. Saldo, pemakaian budget, dan monthlySummaries diperbarui backend secara atomik.

## Otorisasi dan backend

Pembacaan catatan pribadi memerlukan UID pemilik dan claim `privatestackApps.cashflowy=true`. Penulisan Cashflowy menggunakan backend **cashflowyCommand**. Backend memvalidasi payload, referensi, nominal rupiah bulat, request ID, dan perubahan agregat. Tampilan kembali kosong saat pengguna keluar. Gagal memuat akun menampilkan pesan kesalahan.

Konfigurasi CLI Cashflowy ada di `applications/firebase.json` dan menunjuk rules serta satu berkas indeks gabungan di `src/firebase/privatestack/`. Rules khusus Cashflowy di `src/firebase/firestore.rules` dipakai untuk tes emulator. MouthJournal menyimpan salinan konfigurasi gabungan di `firebase/privatestack/` pada repositorinya. Sinkronkan kedua salinan sebelum rilis rules database bersama.

## Struktur kode

- `applications/src/firebase/` menginisialisasi SDK client dan emulator, serta menyimpan rules dan indeks.
- `applications/src/services/firestore/` menangani pembacaan Firestore dan mutasi melalui callable.
- `applications/src/firebase/functions/` adalah paket server dengan dependensi sendiri. Firebase CLI menjalankan paket ini untuk menerima perintah mutasi dan memperbarui data keuangan.

## Pemeriksaan lokal

Dari applications/:

```sh
npm ci
npm --prefix src/firebase/functions ci
npm run lint
npm test
npm run build
npm run test:backend
npm run test:database
```

.env.test menjaga tes frontend tetap offline meski .env.local nyata tersedia. test:database memerlukan Java 21+, menggunakan project demo-cashflowy serta emulator Auth/Firestore/Functions loopback, kemudian menghentikannya. test:rules tersedia untuk pemeriksaan rules Firestore saja. Target runtime functions adalah Node.js22; emulator memakai Node yang terpasang pada host dan memberi peringatan jika berbeda.

Jika tes konkurensi anggaran gagal dengan `Transaction is invalid or closed` pada Firebase CLI 14.27.0 (emulator Firestore 1.19.8), jalankan suite yang sama memakai Firebase CLI 15.38.1 (emulator 1.22.0) yang terpasang di luar proyek. Dari `applications/`:

```sh
firebase emulators:exec --only auth,firestore,functions --project demo-cashflowy "npm run test:database:run"
```

Seed sistem dipisahkan dari initialize pengguna. Runner `src/firebase/functions/scripts/seed-system-templates.js` hanya menerima demo-* dan Firestore emulator loopback. Secara default ia dry-run; --apply membuat tujuh katalog yang belum ada tanpa mengganti perubahan pengguna. Initialize menambahkan profil, kategori dan preferensi yang belum ada; wallet awal tetap dipilih melalui Setup.

## Status produksi

### Vercel untuk akses web dari HP

Vercel melayani frontend dan endpoint HTTPS `/api/cashflowyCommand` dari
domain yang sama. Browser membaca Firestore dengan akun yang sedang login.
Endpoint memverifikasi token Firebase dan menjalankan perintah simpan dengan
validasi serta pembaruan saldo yang sama seperti backend lokal.

1. Untuk penggunaan pribadi nonkomersial, pilih [Vercel Hobby](https://vercel.com/docs/plans/hobby)
   dan set **Root Directory** ke `applications`. Konfigurasi `vercel.json`
   memakai `npm run build -- --mode vercel` dan menghasilkan `dist`. Mode ini
   mengarahkan permintaan simpan ke endpoint pada domain Vercel.
2. Isi `VITE_FIREBASE_*` dengan konfigurasi SDK Web Cashflowy untuk proyek
   TownHall. Variabel tersebut ikut masuk ke bundle browser. Untuk login Google,
   masukkan domain Vercel ke **Authorized domains** di Firebase Authentication.
3. Tambahkan `CASHFLOWY_FIREBASE_SERVICE_ACCOUNT_JSON` sebagai variabel
   **Sensitive** di lingkungan **Production** Vercel. Gunakan JSON service account
   untuk `privatestack-prod` dengan izin baca/tulis Firestore dan
   `firebaseauth.users.get` untuk pemeriksaan pencabutan token. Simpan
   kredensial tersebut di Vercel dengan nama variabel sisi server itu.

Konfigurasi dan deploy produksi masih menunggu persetujuan. TownHall tetap
menggunakan Spark. [Panduan Vite di Vercel](https://vercel.com/docs/frameworks/frontend/vite)
dan [panduan IAM Firestore](https://docs.cloud.google.com/firestore/native/docs/security/iam).

### Mode Spark dengan backend di PC

TownHall dapat tetap di Spark. Cashflowy menjalankan backend Node.js di
`127.0.0.1:5576` dan memakai Firebase Auth serta Firestore TownHall untuk
login dan penyimpanan. Mode ini tidak memerlukan Cloud Functions di cloud.
Browser Cashflowy dan backend harus berjalan di PC yang sama.

Provider Email/Password, rules, dan 10 indeks Firestore gabungan sudah aktif di
TownHall pada paket Spark. Sebelum menggunakan akun nyata, siapkan
[Application Default Credentials](https://docs.cloud.google.com/docs/authentication/set-up-adc-local-dev-environment)
untuk backend dan izin aplikasi `privatestackApps.cashflowy` pada akun.

Dari `applications/`, jalankan backend dengan `npm run backend:spark`.
Pada terminal frontend, gunakan konfigurasi TownHall di `.env.local` dan jalankan:

```powershell
npm run dev
```

Tetapkan `VITE_USE_FIREBASE_EMULATORS=false` untuk koneksi TownHall. Cashflowy
menggunakan backend lokal secara default untuk koneksi ini. Backend
memverifikasi token Auth di server dan hanya menerima origin lokal Cashflowy.
Perubahan saldo tetap diproses secara atomik oleh service yang sama.

Untuk memverifikasi backend lokal dengan Auth dan Firestore emulator:

```powershell
$env:CASHFLOWY_TEST_BACKEND = 'local'
firebase emulators:exec --only auth,firestore --project demo-cashflowy 'npm exec -- vitest run --config vitest.database.config.js'
Remove-Item Env:CASHFLOWY_TEST_BACKEND
```

Pakai `CASHFLOWY_TEST_BACKEND=vercel` pada perintah yang sama untuk menguji
kontrak endpoint Vercel dengan Auth dan Firestore emulator proyek `demo-cashflowy`.

### Cloud Functions

API Cloud Functions dan billing nonaktif. Lihat [laporan penyiapan TownHall](privatestack-setup.md)
dan [snapshot verifikasi V1](firestore-v1-verification.json) untuk riwayat proyek.
