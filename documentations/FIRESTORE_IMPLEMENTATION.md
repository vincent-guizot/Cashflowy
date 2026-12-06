# Implementasi Firestore Cashflowy V1

Status: implementasi lokal selesai diverifikasi. Lint dan build akhir lolos; **262 tes** terdiri dari 168 frontend, 10 unit backend, serta 84 rules/database. Pemeriksaan transport expectedUid diulang dan 5/5 lolos. Tidak ada deploy atau pengisian data produksi.

## Resource dan keputusan arsitektur

- Proyek bersama: **TownHall**, project ID `privatestack-prod`, database
  `(default)`, Native Standard di Jakarta `asia-southeast2`.
- Cashflowy menggunakan `apps/cashflowy`; MouthJournal mempertahankan
  namespace `apps/mouthjournal` pada database yang sama.
- Pemeriksaan metadata cloud awal V1 tercatat di
  `firestore-v1-verification.json`: tidak ada root collection maupun koleksi
  di bawah `apps/cashflowy` pada saat pemeriksaan. Tidak ada produksi yang
  diisi sebagai bagian pengujian.
- Framework React/Vite, JavaScript, Redux, TanStack Query, dan Firebase SDK
  yang sudah ada dipertahankan. Backend baru berada di `applications/functions`
  dengan Firebase Admin SDK dan Cloud Functions SDK, runtime Node 22.
- Callable `cashflowyCommand` berjalan di `asia-southeast2`; emulator Functions
  memakai loopback port 5001. Seluruh mutasi data V1 melewati callable.

Schema lengkap tersedia pada [FIRESTORE_SCHEMA.md](FIRESTORE_SCHEMA.md),
sedangkan semua mockup/state UI ada pada
[UI_DATABASE_MAPPING.md](UI_DATABASE_MAPPING.md).

## Koleksi yang diimplementasikan

Root pengguna beserta `wallets`, `transactions`, `categories`, `budgets`,
`budgetTemplates`, `savingGoals`, nested `goalContributions`, `notifications`,
`monthlySummaries`, `settings`, dan `budgetSettings`. Katalog sistem berada
di `apps/cashflowy/systemBudgetTemplates`.

Dua koleksi internal, `operationReceipts` dan `walletReferences`, menyediakan
idempotensi, audit, dan pemeriksaan referensi. Keduanya tidak dapat diakses
SDK client. Tidak dibuat database tambahan atau koleksi income/expense/transfer
yang terpisah.

## Layanan dan command

Envelope request:

```javascript
{ requestId, action, payload }
```

UID dan entitlement diambil hanya dari konteks Authentication callable. Result
berisi `id`; beberapa command menambahkan flag seperti `initialized`,
`deactivated`, atau `archived`.

Envelope juga menerima `expectedUid` opsional sebagai prasyarat sesi: bila
diisi, nilainya harus sama dengan UID pada token yang benar-benar ditandatangani.
Field ini mencegah request dari layar akun lama diterapkan setelah sesi berganti;
ia tidak menentukan path data atau memberikan otorisasi, dan tidak diteruskan
sebagai identitas ke service command.

| Domain | Action |
| --- | --- |
| Onboarding/profil | initialize, saveProfile |
| Wallet | saveWallet, deleteWallet |
| Ledger | saveTransaction, deleteTransaction |
| Budget | saveBudget, deleteBudget |
| Goal | saveGoal, deleteGoal |
| Kontribusi | saveContribution, deleteContribution |
| Kategori | saveCategory, deleteCategory |
| Template | saveTemplate, deleteTemplate, copySystemTemplate |
| Preferensi | saveSettings, saveBudgetSettings |
| Notifikasi | markNotificationRead, deleteNotification |

Create/edit menggunakan ID dokumen stabil. Backend juga menyimpan receipt
request yang sama untuk mencegah respons jaringan yang hilang menghasilkan
efek keuangan kedua. Hash request dibandingkan sebelum receipt dipakai ulang.

Saldo wallet, ringkasan bulanan, budget spent, dan progres goal diperbarui
dalam transaksi yang sama dengan ledger terkait. Edit membalik efek lama
sebelum menerapkan efek baru. Transfer tidak menambah income/expense. Kontribusi
goal hanya mencatat alokasi tabungan, tanpa perpindahan saldo wallet.

Goal diarsipkan menjadi cancelled ketika dihapus agar histori kontribusi tetap
ada. Wallet bersejarah tidak dapat dihapus. Kategori dapat dinonaktifkan agar
referensi lama dan template tidak hilang. Perubahan ini dinyatakan eksplisit
sebagai kebijakan domain, bukan penghapusan fisik tersembunyi.

## Struktur file

Path berikut relatif terhadap `applications/`:

| Area | File utama |
| --- | --- |
| Callable dan service backend | functions/src/index.js, service.js |
| Validasi dan matematika | functions/src/domain.js |
| Default/katalog dan seed | functions/src/defaults.js, seeding.js, scripts/seed-system-templates.js |
| Dependency backend | functions/package.json, functions/package-lock.json |
| Tes backend | functions/test/domain.test.js, functions/test/emulator.test.js |
| Firebase Functions client | src/lib/firebase/functions.js |
| Transport dan retry | src/services/firestore/command.js |
| Adapter schema/Timestamp | src/services/firestore/adapters.js |
| Query pemilik | src/services/firestore/queries.js |
| Kompatibilitas API UI | src/services/firestore/records.js dan lima wrapper service yang sudah ada |
| Katalog/settings/notifikasi | src/services/firestore/catalog.service.js |
| Kontribusi dan laporan | src/services/firestore/contributions.service.js, reports.service.js |
| Integrasi state | src/hooks/useFinance.js |
| UI V1 | halaman transaksi, wallet, budget/template, goal/kontribusi, kategori, notifikasi |
| Rules Cashflowy | firebase/firestore.rules |
| Rules/index database bersama | firebase/privatestack/firestore.rules, firestore.indexes.json |
| Tes rules | tests/firestore.rules.test.js, tests/privatestack.rules.test.js |
| Konfigurasi emulator | firebase.json; runtime Functions dan port loopback |

File namespace/konfigurasi yang sudah berubah pada tahap setup TownHall
sebelumnya tetap menjadi bagian working tree. Daftar di atas menjelaskan
domain implementasi V1, bukan mengklaim seluruh file tersebut baru dibuat.

## Indeks

Konfigurasi gabungan memuat composite transaksi type/category/wallet/from/to
dengan tanggal DESC, pencarian expense backend dengan type/category/tanggal
ASC, budget periodType/periodKey/categoryId, goal status/createdAt DESC, serta
notifikasi isRead/createdAt DESC. Composite jurnal MouthJournal dipertahankan.
Query satu field memakai indeks otomatis; tidak dibuat composite satu field.

Layanan query membatasi bentuk filter agar cocok dengan indeks nyata. Ledger
wallet menggabungkan tiga query referensi dan menghapus duplikasi ID. Query
gabungan tambahan diterapkan pada hasil lengkap agar tidak memotong angka
keuangan. Belum ada cursor pagination pada layar histori besar.

## Seed yang aman dan idempoten

`initialize` hanya membuat default yang belum ada. Profil/kategori/preferensi
yang sudah disesuaikan tidak ditimpa. Wallet tetap berasal dari form Setup,
dan tidak ada transaksi contoh produksi.

Seed master berisi tujuh template: Personal, Family, Business, Student, Travel,
Healthy Lifestyle, dan Event Budget. Runner default adalah dry-run, hanya
mengizinkan project demo dan emulator localhost. Contoh lokal dari applications:

```sh
firebase emulators:exec --only firestore --project demo-cashflowy "npm --prefix functions run seed:templates -- --project demo-cashflowy"
firebase emulators:exec --only firestore --project demo-cashflowy "npm --prefix functions run seed:templates -- --project demo-cashflowy --apply"
```

Menjalankan seed kedua kali tidak membuat duplikat atau mengganti template
yang sudah ada. Salinan master ke template pengguna juga mempertahankan
customization pada ID salinan yang sudah tersedia. Runner lokal menolak target
produksi; seed produksi memerlukan jalur administrator terpisah yang disetujui.

## Pengujian

Dari `applications/`:

```sh
npm run lint
npm test
npm run build
npm run test:backend
npm run test:rules
npm run test:database
```

- `test:backend`: unit domain dan batas callable pada package functions.
- `test:rules`: rules Cashflowy dan gabungan menggunakan emulator Firestore.
- `test:database`: emulator Auth/Firestore/Functions pada `demo-cashflowy`;
  menguji SDK callable serta service keuangan dengan database emulator nyata.
- Semua fixture menggunakan project demo dan loopback, bukan konfigurasi
  `.env.local` produksi. `.env.test` menjaga tes frontend tetap offline.

| Pemeriksaan V1 | Status saat dokumen ini ditulis |
| --- | --- |
| Lint final | Lolos, exit 0 |
| Frontend unit/integrasi | **168/168 lolos**, 21 file; termasuk guard pergantian akun, retry, serta referensi historis |
| Build final | **Lolos**, exit 0, 13,07 detik setelah perubahan source terakhir |
| Backend domain dan wrapper tests | 10/10 lolos, termasuk tiga regresi prasyarat sesi expectedUid |
| Canonical/shared rules emulator | 59/59 lolos: 45 canonical + 14 shared |
| SDK Auth → Callable → Firestore | **5/5 lolos**, termasuk expectedUid cocok/tidak cocok, autentikasi, idempotensi, edit/hapus, dan penolakan write langsung |
| Backend database integration | 20/20 lolos, termasuk konkurensi, idempotensi, dan seed |
| Gabungan test:database | Exit 0; 64 tes Vitest dalam 3 suite, dilanjutkan 20 tes database backend |
| Browser QA mobile 320 px | Katalog 7 template, form tahunan/mingguan, kategori, panel kontribusi, dan notifikasi diperiksa tanpa overflow horizontal |
| Cleanup | Seluruh port preview/emulator, termasuk 5575, terverifikasi bebas |

Browser QA memakai konfigurasi preview tes yang offline. Lebar dokumen 320 px
dan area konten mobile 310 px tetap berada di dalam viewport. Pemeriksaan ini
memastikan render dan interaksi UI terkait, sedangkan pembuktian transport
Authentication/callable/database berasal dari lima tes SDK emulator di atas.

Target runtime Functions adalah **Node 22**, sedangkan host pengujian lokal
memakai **Node 24.18.1**. Emulator memberi peringatan karena memakai versi Node
host. Hasil lokal tersebut tidak membuktikan kesetaraan runtime Node 22;
validasi CI memakai Node 22 tetap diperlukan sebelum deployment produksi.

Kasus penting mencakup income/expense/transfer, edit lintas wallet/kategori/bulan,
delete/retry, konkurensi, duplicate-budget race, rupiah pecahan/unsafe, referensi
invalid, saldo awal, kontribusi create/edit/delete, seed idempoten, serta isolasi
UID/aplikasi dan penolakan penulisan agregat langsung. Seluruh hasil pada tabel
berasal dari perintah yang telah selesai, termasuk pengujian frontend akhir.

## Keamanan dan batas produksi

Rules mengizinkan pembacaan hanya untuk UID pemilik dengan claim Cashflowy,
menolak daftar pengguna serta path legacy/tidak dikenal, dan menolak seluruh
write client. Schema write, field sensitif, referensi dan tipe divalidasi pada
backend yang memakai Admin SDK. Profile/settings/isRead juga menggunakan
command; adanya izin membaca bukan izin menulis.

Registrasi Firebase App berbagi Authentication dan backend pada proyek yang
sama. Entitlement aplikasi harus ditetapkan administrator tepercaya dan token
di-refresh sesudah perubahan. Client tidak dapat memberikan hak tersebut.
Blok rules MouthJournal tetap dipertahankan ketika scope Cashflowy diganti.

Implementasi lokal ini tidak men-deploy rules/index/callable, tidak mengaktifkan
billing, dan tidak mengisi data produksi. Sebelum produksi:

1. Review perubahan schema, rules gabungan, query/index, serta konsekuensi arsip
   goal dan pencatatan kontribusi tanpa debit wallet.
2. Setujui deployment callable/rules/index dan verifikasi kebutuhan paket/billing
   Cloud Functions. Jangan menghubungkan billing tanpa izin pemilik.
3. Konfigurasi provider Authentication/domain dan alur pemberian entitlement
   terpercaya. Pengguna tanpa entitlement tidak dapat initialize atau menulis.
4. Siapkan katalog melalui operasi administrator yang ditinjau; uji dengan akun
   yang memang diberi izin, tanpa data produksi palsu.
5. Untuk data schema lama, buat migrasi/rekonsiliasi tersendiri; V1 tidak menimpa
   ledger atau root lama secara otomatis.

Belum ada scheduler push/email, cursor pagination, atau retensi receipt/audit
otomatis. Serialisasi per-user mengutamakan konsistensi personal finance;
workload yang sangat tinggi dalam satu UID memerlukan evaluasi kontensi.

## Referensi primer

- [Callable Functions](https://firebase.google.com/docs/functions/callable)
- [Transaksi dan batched writes](https://firebase.google.com/docs/firestore/manage-data/transactions)
- [Server SDK dan rules](https://firebase.google.com/docs/firestore/security/insecure-rules)
- [Pengujian rules lokal](https://firebase.google.com/docs/rules/manage-deploy)

## Daftar berkas V1

Daftar ini mencakup implementasi V1 pada working tree; konfigurasi TownHall dari tahap sebelumnya tetap dipakai. Sebagian berkas yang dimodifikasi masih berstatus untracked dari tahap setup sebelumnya.

### Dibuat (34)

- `applications/functions/README.md`
- `applications/functions/package-lock.json`
- `applications/functions/package.json`
- `applications/functions/scripts/seed-system-templates.js`
- `applications/functions/src/defaults.js`
- `applications/functions/src/domain.js`
- `applications/functions/src/index.js`
- `applications/functions/src/seeding.js`
- `applications/functions/src/service.js`
- `applications/functions/test/domain.test.js`
- `applications/functions/test/emulator.test.js`
- `applications/src/helpers/budget-period.js`
- `applications/src/helpers/budget-period.test.js`
- `applications/src/helpers/finance-v1.test.js`
- `applications/src/lib/firebase/functions.js`
- `applications/src/pages/categories/CategoriesPage.jsx`
- `applications/src/pages/goals/GoalContributions.jsx`
- `applications/src/pages/goals/GoalContributions.test.jsx`
- `applications/src/pages/notifications/NotificationsPage.test.jsx`
- `applications/src/services/firestore/adapters.js`
- `applications/src/services/firestore/adapters.test.js`
- `applications/src/services/firestore/catalog.service.js`
- `applications/src/services/firestore/command.js`
- `applications/src/services/firestore/command.test.js`
- `applications/src/services/firestore/contributions.service.js`
- `applications/src/services/firestore/queries.js`
- `applications/src/services/firestore/reports.service.js`
- `applications/tests/callable.integration.test.js`
- `applications/vitest.database.config.js`
- `documentations/FIRESTORE_IMPLEMENTATION.md`
- `documentations/FIRESTORE_SCHEMA.md`
- `documentations/UI_DATABASE_MAPPING.md`
- `documentations/firestore-v1-contract.md`
- `documentations/firestore-v1-verification.json`

### Dimodifikasi (34)

- `README.md`
- `applications/README.md`
- `applications/firebase.json`
- `applications/firebase/README.md`
- `applications/firebase/firestore.indexes.json`
- `applications/firebase/firestore.rules`
- `applications/firebase/privatestack/firestore.indexes.json`
- `applications/firebase/privatestack/firestore.rules`
- `applications/package.json`
- `applications/src/components/providers/AuthProvider.jsx`
- `applications/src/components/shared.jsx`
- `applications/src/constants/schemas.js`
- `applications/src/helpers/finance.js`
- `applications/src/hooks/useFinance.js`
- `applications/src/hooks/useFinance.test.jsx`
- `applications/src/layouts/MobileShell.jsx`
- `applications/src/pages/budgets/BudgetPages.jsx`
- `applications/src/pages/budgets/BudgetPages.test.jsx`
- `applications/src/pages/goals/GoalPages.jsx`
- `applications/src/pages/notifications/NotificationsPage.jsx`
- `applications/src/pages/reports/ReportPages.jsx`
- `applications/src/pages/transactions/TransactionPages.jsx`
- `applications/src/pages/wallets/WalletPages.jsx`
- `applications/src/routes/index.jsx`
- `applications/src/services/firestore/budgets.service.js`
- `applications/src/services/firestore/goals.service.js`
- `applications/src/services/firestore/records.js`
- `applications/src/services/firestore/records.namespace.test.js`
- `applications/src/services/firestore/transactions.service.js`
- `applications/tests/firestore.rules.test.js`
- `applications/tests/privatestack.rules.test.js`
- `applications/vite.config.js`
- `documentations/README.md`
- `documentations/firebase.md`

Salinan `firebase/privatestack/firestore.rules` dan `firestore.indexes.json` di repository MouthJournal juga disamakan. Blok otorisasi/schema MouthJournal dipertahankan tanpa perubahan. Tidak ada commit atau push dilakukan pada tahap V1.
