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

Semua baca memerlukan UID pemilik dan claim privatestackApps.cashflowy=true; client tidak dapat memberi claim sendiri. Seluruh write Cashflowy ditolak rules dan menggunakan callable **cashflowyCommand**, region asia-southeast2. Backend memvalidasi payload, referensi, nominal rupiah bulat, idempotency requestId, serta perubahan agregat. Pengguna yang belum memiliki izin menerima error; data demo tidak menggantikan data akun yang gagal dimuat.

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

Implementasi ini tidak men-deploy rules, indeks, atau callable, tidak menghubungkan billing, serta tidak mengisi data produksi. Resource TownHall yang sudah dibuat tetap dipakai. Snapshot metadata dan hasil tes pada tahap V1 tersedia di [firestore-v1-verification.json](firestore-v1-verification.json). Lihat [laporan penyiapan TownHall](privatestack-setup.md) dan [snapshot verifikasi proyek](privatestack-verification.json) untuk riwayat registrasi aplikasi.

Pengaktifan produksi memerlukan persetujuan deploy backend/rules/index, provider Authentication, alur pemberian entitlement tepercaya, dan seed katalog administrator yang ditinjau. Deployment Cloud Functions memerlukan paket Blaze; perubahan billing harus disetujui pemilik terlebih dahulu. Tidak ada upgrade paket dilakukan. Lihat [dokumentasi Firebase](https://firebase.google.com/docs/functions/get-started).
