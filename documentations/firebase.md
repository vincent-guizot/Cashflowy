# Firebase dan Firestore

## TownHall

Proyek Firebase menggunakan nama tampilan **TownHall**, project ID **privatestack-prod**, dan database **(default)** Native Standard di **asia-southeast2** (Jakarta). Project ID tetap setelah penggantian nama. Cashflowy Web App ID: 1:977288721315:web:48b5f5023b19f6dfb8e016.

Konfigurasi SDK nyata tersedia pada applications/.env.local yang diabaikan Git. Tidak ada service account key di aplikasi. Storage opsional dan belum diprovisikan pada setup ini.

## Fondasi V1

- [Skema, tipe field, rumus, dan indeks](FIRESTORE_SCHEMA.md).
- [Pemetaan 45 aset desain + 5 state UI ke database](UI_DATABASE_MAPPING.md).
- [Laporan implementasi dan batas operasional](FIRESTORE_IMPLEMENTATION.md).

Cashflowy memakai root logis users dan systemBudgetTemplates di bawah apps/cashflowy. Data MouthJournal tetap di apps/mouthjournal. Root users lama tidak dipindahkan atau dihapus otomatis.

Profil berada pada dokumen user, preferensi pada settings/general dan budgetSettings/default. Ledger transactions menyimpan pemasukan, pengeluaran, serta transfer dalam satu koleksi. Goal memakai savingGoals dan goalContributions. Saldo, pemakaian budget, dan monthlySummaries diperbarui backend secara atomik.

## Otorisasi dan backend

Semua baca memerlukan UID pemilik dan claim privatestackApps.cashflowy=true; client tidak dapat memberi claim sendiri. Seluruh write Cashflowy ditolak rules dan menggunakan callable **cashflowyCommand**, region asia-southeast2. Backend memvalidasi payload, referensi, nominal rupiah bulat, idempotency requestId, serta perubahan agregat. Pengguna yang belum memiliki izin menerima error; data demo tidak menggantikan data akun yang gagal dimuat.

Kedua firebase.json menunjuk firebase/privatestack/firestore.rules dan firestore.indexes.json. Salinan pada kedua repository harus identik agar deployment database bersama mempertahankan kedua aplikasi. Blok MouthJournal dipertahankan.

## Pemeriksaan lokal

Dari applications/:

```sh
npm ci
npm --prefix functions ci
npm run lint
npm test
npm run build
npm run test:backend
npm run test:database
```

.env.test menjaga tes frontend tetap offline meski .env.local nyata tersedia. test:database memerlukan Java 21+, menggunakan project demo-cashflowy serta emulator Auth/Firestore/Functions loopback, kemudian menghentikannya. test:rules tersedia untuk pemeriksaan rules Firestore saja. Target runtime functions adalah Node.js22; emulator memakai Node yang terpasang pada host dan memberi peringatan jika berbeda.

Seed sistem dipisahkan dari initialize pengguna. Runner functions/scripts/seed-system-templates.js hanya menerima demo-* dan Firestore emulator loopback. Secara default ia dry-run; --apply membuat tujuh katalog yang belum ada tanpa mengganti perubahan pengguna. Initialize menambahkan profil, kategori dan preferensi yang belum ada; wallet awal tetap dipilih melalui Setup.

## Status produksi

Implementasi ini tidak men-deploy rules, indeks, atau callable, tidak menghubungkan billing, serta tidak mengisi data produksi. Resource TownHall yang sudah dibuat tetap dipakai. Snapshot metadata awal ada di firestore-v1-verification.json.

Pengaktifan produksi memerlukan persetujuan deploy backend/rules/index, provider Authentication, alur pemberian entitlement tepercaya, dan seed katalog administrator yang ditinjau. Deployment Cloud Functions memerlukan paket Blaze; perubahan billing harus disetujui pemilik terlebih dahulu. Tidak ada upgrade paket dilakukan. Lihat [dokumentasi Firebase](https://firebase.google.com/docs/functions/get-started).
