# TownHall: laporan setup Firebase

Diverifikasi 5 Desember 2026 (Asia/Bangkok). Snapshot cloud terakhir: 2026-12-05T01:39:13.097Z.

Laporan ini mencatat kondisi dan lokasi berkas saat penyiapan awal. Untuk struktur sumber dan perintah lokal saat ini, lihat [panduan Firebase](README.md).

Nama tampilan Firebase dan Google Cloud diverifikasi ulang sebagai **TownHall** pada 2026-12-05T01:59:53.747Z.

## Firebase Project

- Display name: **TownHall**.
- Project ID: **privatestack-prod**. ID privatestack tidak tersedia; ID alternatif diperiksa sebelum dibuat. Project ID dipertahankan saat nama tampilan menjadi TownHall karena identifier proyek Firebase tidak dapat diubah.
- Project number: **977288721315**.
- Console: https://console.firebase.google.com/project/privatestack-prod/overview
- Akun CLI: vincentguizot128@gmail.com; Firebase CLI 15.38.1.
- Proyek Firebase dan proyek Google Cloud yang tersedia diperiksa sebelum pembuatan. Satu proyek baru dibuat; proyek lain dipertahankan.
- Billing disabled; tidak ada billing account terhubung. Tidak ada perubahan paket billing.

## Firebase Applications

Dua produk memiliki empat registrasi platform, seluruh App ID unik dan aktif.

| Aplikasi | Platform | Firebase App ID | SDK |
| --- | --- | --- | --- |
| MouthJournal | ANDROID | `1:977288721315:android:f567c1c1516ea4d3b8e016` | Aktif; SDK diambil |
| MouthJournal | IOS | `1:977288721315:ios:0a3f491eea667d3fb8e016` | Aktif; SDK diambil |
| MouthJournal | WEB | `1:977288721315:web:295cdb23dbf124ffb8e016` | Aktif; SDK diambil |
| Cashflowy | WEB | `1:977288721315:web:48b5f5023b19f6dfb8e016` | Aktif; SDK diambil |

Cashflowy berada di D:/All Coding/07 - Active/Cashflowy/applications (React 19, Vite 7, JavaScript, Firebase SDK terpasang 12.19.0). MouthJournal berada di D:/All Coding/05 - Applications/Mobile/mouth-journal (Expo 58, React Native, TypeScript, Firebase JS SDK 9.14.0). Tidak ada dependency baru.

Identifier native MouthJournal dibaca dari app.json: Android package dan iOS bundle ID sama-sama com.mouthjournal.app. Konfigurasi native yang diambil juga diverifikasi terhadap identifier dan App ID tersebut.

Arsitektur Expo tetap memakai Firebase JS SDK dan konfigurasi Firebase Web App pada Android, iOS, serta Web. Native configuration diunduh untuk masing-masing registrasi; tidak ada penambahan React Native Firebase, config plugin, atau generated native directory.

## Cloud Firestore

- Database: **(default)**; hanya satu database ditemukan.
- Mode: **FIRESTORE_NATIVE**, edition **STANDARD**.
- Region: **asia-southeast2** (Jakarta).
- Database API mengembalikan freeTier=true. Firestore API diaktifkan; Storage tidak diprovisikan.
- Tidak ada collections/documents produksi dibuat, dihapus, dipindah, atau dibaca oleh probe SDK. Tidak ada migrasi root users lama.

Data menggunakan skema internal yang sama di bawah namespace berbeda:

```text
apps/cashflowy/users/{uid}/
  transactions/{id}
  wallets/{id}
  budgets/{id}
  goals/{id}
  profile/settings

apps/mouthjournal/users/{uid}       # profil MouthJournal
  journals/{id}
  wishlist/{placeId}
  menuWishlist/{id}
  preferences/settings
```

## Security Rules dan indeks

Kedua firebase.json menunjuk firebase/privatestack/firestore.rules dan firestore.indexes.json. Salinan gabungan pada dua repository diverifikasi identik. Semua validator kedua aplikasi dipertahankan dengan helper dalam scope aplikasi, UID ownership, dan default deny. Rules per aplikasi tetap tersedia sebagai sumber/fixture tes; deploy produksi harus memakai rules gabungan.

Registrasi Firebase App dalam satu proyek berbagi Authentication dan backend; App ID bukan otorisasi data. Rules gabungan memerlukan custom claim terpercaya:

```json
{ "privatestackApps": { "cashflowy": true, "mouthjournal": true } }
```

Administrator hanya memberi key aplikasi yang memang diizinkan untuk pengguna tersebut. Claim harus ditetapkan dari lingkungan Admin SDK tepercaya dengan mempertahankan claim lain, kemudian token pengguna diperbarui. Client tidak dapat memberi entitlement melalui dokumen Firestore. Tidak ada custom claim atau pengguna produksi dibuat saat setup. Akun tanpa entitlement ditolak, termasuk ketika UID benar.

Authentication providers dan proses onboarding/pemberian entitlement produksi belum diubah atau diuji login produksinya. Registrasi MouthJournal belum dapat menulis profil sebelum entitlement diberikan. Penghapusan identitas Auth TownHall dari MouthJournal diblokir sebelum penghapusan data karena identitas itu juga dipakai Cashflowy.

Rules lokal sudah dikompilasi dan diuji emulator. Pemeriksaan cloud menemukan **0 release rules produksi**. **Rules dan indeks tidak di-deploy**, sehingga sinkronisasi end-user produksi belum dinyatakan aktif.

Indeks gabungan menyiapkan composite journals(mainCategory ASC, createdAt DESC). Deklarasi indeks satu field yang lama tidak disalin sebagai composite karena field tunggal menggunakan indeks otomatis; rules/index produksi yang dituju berada pada direktori privatestack.

Storage sengaja dinonaktifkan pada .env.local karena setup ini hanya memprovisikan Firestore. SDK berhasil aktif tanpa bucket. Upload foto MouthJournal memerlukan provisioning Storage tersendiri dan akan menolak operasi selama Storage kosong. Tidak ada billing diaktifkan untuk fitur tersebut.

## Konfigurasi lokal dan verifikasi

- SDK configuration asli disimpan pada .env.local tiap repository; file diabaikan Git.
- Native SDK configs berada di firebase/native/google-services.json dan firebase/native/GoogleService-Info.plist milik MouthJournal; keduanya diabaikan Git.
- .env.example berisi project/app identifier yang benar dan API key kosong.
- .firebaserc tiap aplikasi memiliki alias default serta privatestack ke privatestack-prod.
- .env.test Cashflowy menjaga tes offline walaupun .env.local nyata tersedia.
- Kedua SDK diinisialisasi dengan App ID/project asli dan getFirestore default, lalu dihentikan tanpa query data atau penulisan produksi.
- Tidak ada service account private key disimpan atau dicommit; tidak ada commit/push dilakukan untuk setup ini.

| Pemeriksaan | Hasil |
| --- | --- |
| Cashflowy lint | Lolos |
| Cashflowy unit/integrasi | 128/128 lolos |
| Cashflowy + shared rules emulator | 39/39 lolos |
| Cashflowy production build lokal | Lolos; tidak dipublikasikan |
| MouthJournal lint dan type-check | Lolos |
| MouthJournal unit | 119/119 lolos |
| MouthJournal Auth/Firestore/Storage emulator | 74/74 lolos |
| Registrasi duplikat/konfigurasi SDK native | Tidak ada duplikat; identifier sesuai |
| Salinan shared rules/indexes | Identik |
| Cleanup emulator | Port lokal bebas; emulator berhenti |

Semua data tes hanya berada pada demo-cashflowy atau demo-mouthjournal di emulator loopback. Build Cashflowy memiliki peringatan nonblocking lama terkait komentar PURE Zod dan ukuran bundle; Recharts memberi peringatan dimensi pada jsdom.

## Perubahan repository Cashflowy

Path relatif terhadap D:/All Coding/07 - Active/Cashflowy:

- `.gitignore`
- `applications/.env.example`
- `applications/.env.test`
- `applications/.firebaserc`
- `applications/firebase.json`
- `applications/firebase/firestore.rules`
- `applications/firebase/privatestack/firestore.indexes.json`
- `applications/firebase/privatestack/firestore.rules`
- `applications/src/helpers/finance.test.js`
- `applications/src/lib/firebase/app.js`
- `applications/src/services/firestore/records.js`
- `applications/src/services/firestore/records.namespace.test.js`
- `applications/tests/firestore.rules.test.js`
- `applications/tests/privatestack.rules.test.js`
- `applications/vite.config.js`
- `applications/vitest.rules.config.js`
- `documentations/firebase.md`
- `documentations/privatestack-setup.md`
- `documentations/privatestack-verification.json`

File lokal yang diabaikan Git: applications/.env.local.

## Perubahan repository MouthJournal

Path relatif terhadap D:/All Coding/05 - Applications/Mobile/mouth-journal:

- `.env.example`
- `.firebaserc`
- `.gitignore`
- `docs/privatestack-setup.md`
- `firebase.json`
- `firebase/firestore.rules`
- `firebase/privatestack/firestore.indexes.json`
- `firebase/privatestack/firestore.rules`
- `firebase/storage.rules`
- `src/config/env.ts`
- `src/config/firebase.ts`
- `src/config/firebasePaths.ts`
- `src/repositories/journals/FirestoreJournalRepository.ts`
- `src/repositories/menu-wishlist/FirestoreMenuWishlistRepository.ts`
- `src/repositories/user-preferences/FirestoreUserPreferencesRepository.ts`
- `src/repositories/user-profile/FirestoreUserProfileRepository.ts`
- `src/repositories/wishlist/FirestoreWishlistRepository.ts`
- `src/services/auth/AuthService.ts`
- `src/services/images/imageUpload.ts`
- `tests/emulator/auth.test.ts`
- `tests/emulator/helpers.ts`
- `tests/emulator/repositories.test.ts`
- `tests/emulator/rules.test.ts`
- `tests/unit/localModes.test.ts`

File lokal yang diabaikan Git: .env.local, firebase/native/google-services.json, firebase/native/GoogleService-Info.plist.

## Outstanding Actions

1. Review dan persetujuan pengguna sebelum deploy rules/index gabungan ke privatestack-prod. Tidak ada application deployment dilakukan.
2. Siapkan provider Authentication yang dibutuhkan dan alur pemberian entitlement tepercaya; tidak ada hak akses produksi diberikan otomatis.
3. Setelah langkah di atas, uji login dan akses Firestore dengan pengguna yang benar-benar diotorisasi. Probe setup hanya memvalidasi SDK initialization dan metadata database.
4. Provisioning Storage untuk foto berada di luar setup Firestore ini; billing tidak boleh diubah tanpa approval.
5. Output awal firebase login:list --json sempat memuat token sesi pada output alat. Token tidak disalin ke konfigurasi, laporan, atau source control. Sesi CLI perlu dirotasi melalui logout/login setelah pekerjaan ini.

Tidak ada blocker IAM, quota, atau billing yang tersisa untuk resource yang dibuat. Error awal Firestore API nonaktif diselesaikan dengan mengaktifkan API sesuai izin. Satu invocation CLI list database sempat mengalami assertion runtime Windows setelah mengembalikan sukses; metadata akhir diverifikasi kembali melalui modul CLI.

## Referensi

- https://firebase.google.com/docs/cli
- https://firebase.google.com/docs/firestore/manage-databases
- https://firebase.google.com/docs/projects/dev-workflows/general-best-practices
- https://firebase.google.com/docs/rules/manage-deploy
