# Pemetaan UI ke Firestore Cashflowy V1

Inventaris aktual memuat **45 asset mockup layar**, termasuk versi alternatif.
Tabel berikut mencatat semua asset tersebut ditambah lima state UI nyata yang
tidak mempunyai mockup tersendiri, sehingga tersedia 50 baris pemetaan tanpa
mengklaim ada 50 file gambar. Profil, notifikasi dan form wallet/goal merupakan
state aplikasi yang sudah ada. Kategori dan panel histori kontribusi V1
dicatat pula setelah tabel.

Semua nama koleksi pada tabel relatif terhadap
`apps/cashflowy/users/{uid}`, kecuali katalog `systemBudgetTemplates` yang
relatif terhadap `apps/cashflowy`. Setiap mutasi memakai callable
`cashflowyCommand`; tidak ada write SDK client langsung. Mode demo memakai
fixture lokal yang terpisah dari data pengguna produksi.

Singkatan:

- **Ledger**: `transactions`, urut `transactionDate DESC`; filter tanggal dan
  satu dimension equality di server, filter tambahan pada hasil lengkap.
- **Saldo**: `wallets.currentBalance`, cache tepercaya dari backend.
- **Budget**: `budgets` dan expense ledger yang cocok dengan periode Jakarta.
- **Goal**: `savingGoals` serta nested `goalContributions`.

## Semua mockup dan lima state UI tambahan

Path asset di bawah relatif terhadap `designs/`.

| No. | Asset atau state | Rute/state UI | Koleksi dan query | Mutasi/aksi |
| --- | --- | --- | --- | --- |
| 1 | `mobile-app-v1/screens/01-splash-screen.webp` | `/splash` | Tidak membaca data pengguna | Navigasi onboarding |
| 2 | `mobile-app-v1/screens/02-onboarding-01.webp` | `/onboarding/1` | Tidak membaca Firestore | Navigasi langkah |
| 3 | `mobile-app-v1/screens/03-onboarding-02.webp` | `/onboarding/2` | Tidak membaca Firestore | Navigasi langkah |
| 4 | `mobile-app-v1/screens/04-onboarding-03.webp` | `/onboarding/3` | Tidak membaca Firestore | Navigasi login/register |
| 5 | `mobile-app-v1/screens/05-login-screen.webp` | `/login` | Firebase Authentication; setelah izin, initialize lalu baca profil/default | Sign-in; initialize melalui backend |
| 6 | `mobile-app-v1/screens/06-register-screen.webp` | `/register` | Firebase Authentication; UID menjadi root pengguna | Sign-up; default Firestore dibuat setelah entitlement yang sah |
| 7 | `mobile-app-v1/screens/07-forgot-password-screen.webp` | `/forgot-password` | Firebase Authentication | Password reset; tidak mengubah dokumen keuangan |
| 8 | `mobile-app-v1/screens/08-initial-setup-screen.webp` | `/setup` | Wallet milik pengguna; default profil/settings/categories dari initialize | `saveWallet`; ID setup stabil ketika retry |
| 9 | `mockups/dashboard/01_home_dashboard.webp` | `/` | Saldo wallet, ledger, budget, goal, profil/settings | Shortcut tambah transaksi; hide balance lokal |
| 10 | `mockups/dashboard/02_cash_flow_overview.webp` | `/cash-flow` | Ledger income/expense pada bulan; transfer tidak masuk net | Pilih bulan, navigasi rincian |
| 11 | `mockups/dashboard/03_recent_transactions.webp` | `/recent-transactions` | Ledger diurutkan tanggal | Buka transaksi |
| 12 | `mockups/dashboard/04_financial_summary.webp` | `/financial-summary` | Ledger dan ringkasan bulanan turunan; wallet | Pilih periode; baca laporan |
| 13 | `mockups/dashboard/05_wallet_overview.webp` | `/wallets` | Wallet dan saldo server; aktivitas ledger | Tambah/edit wallet dengan `saveWallet` |
| 14 | `mockups/dashboard/06_budget_overview_v1.webp` | `/budgets` (alternatif dashboard) | Budget per periode dan pemakaian server | Navigasi modul budget |
| 15 | `mockups/dashboard/07_saving_goals_overview.webp` | `/goals` | Goal/progres server; kontribusi saat panel dibuka | `saveGoal`, arsip melalui `deleteGoal`, CRUD kontribusi |
| 16 | `mockups/transactions/01_all_transactions.webp` | `/transactions` | Ledger tanpa filter tipe | Detail, pencarian/filter |
| 17 | `mockups/transactions/02_income_transactions.webp` | `/transactions?type=income` | Ledger type income + tanggal | Tambah/edit pemasukan |
| 18 | `mockups/transactions/03_expense_transactions.webp` | `/transactions?type=expense` | Ledger type expense + tanggal | Tambah/edit pengeluaran |
| 19 | `mockups/transactions/04_transfer_transactions.webp` | `/transactions?type=transfer` | Ledger type transfer; from/to wallet | Tambah/edit transfer |
| 20 | `mockups/transactions/05_transaction_detail.webp` | `/transactions/:id` | Dokumen ledger dan nama referensi wallet/kategori | `deleteTransaction`, navigasi edit |
| 21 | `mockups/transactions/06_add_transaction.webp` | `/transactions/new` | Wallet aktif dan kategori bertipe sesuai | `saveTransaction`; commit saldo/agregat atomik |
| 22 | `mockups/transactions/07_edit_transaction.webp` | `/transactions/:id/edit` | Dokumen lama + wallet/kategori milik UID | `saveTransaction` dengan ID sama; reverse-before/apply-after |
| 23 | `mockups/transactions/08_search_transaction.webp` | `/transactions/search` | Ledger; search title/notes/category pada hasil lengkap | Buka detail hasil |
| 24 | `mockups/transactions/09_filter_transaction.webp` | `/transactions/filter` | Ledger; tipe, kategori, wallet, tanggal, nominal | Ubah filter; wallet menggabungkan sumber/tujuan transfer |
| 25 | `mockups/wallets/01_wallet_detail.webp` | `/wallets/:id` | Wallet dan gabungan aktivitas walletId/fromWalletId/toWalletId | `saveWallet`, `deleteWallet` jika tidak direferensikan |
| 26 | `mockups/reports/01_reports_overview.webp` | `/reports` | Ledger pada bulan; total income/expense/net | Pilih laporan/bulan |
| 27 | `mockups/reports/02_income_report.webp` | `/reports/income` | Income ledger pada tanggal/bulan; kategori income | Export laporan; tidak menulis Firestore |
| 28 | `mockups/reports/03_expense_report.webp` | `/reports/expense` | Expense ledger pada tanggal/bulan; kategori expense | Export laporan |
| 29 | `mockups/reports/04_cash_flow_report.webp` | `/reports/cash-flow` | Ledger dikelompokkan periode; summary cache opsional | Pilih bulan; transfer netral |
| 30 | `mockups/reports/05_monthly_comparison_report.webp` | `/reports/comparison` | Ledger dikelompokkan bulan; total income/expense | Bandingkan bulan |
| 31 | `mockups/reports/06_category_report.webp` | `/reports/categories` | Ledger non-transfer dikelompokkan categoryId | Pilih kategori/periode |
| 32 | `mockups/reports/07_custom_report.webp` | `/reports/custom` | Ledger rentang tanggal, tipe/kategori/wallet; filter gabungan | Export PDF/Excel/CSV |
| 33 | `mockups/reports/v1/01_reports_overview_v1.webp` | `/reports` (alternatif visual) | Sama dengan baris 26 | Tidak membuat koleksi versi V1 terpisah |
| 34 | `mockups/reports/v1/02_income_report_v1.webp` | `/reports/income` (alternatif visual) | Sama dengan baris 27 | Tidak menduplikasi income |
| 35 | `mockups/reports/v1/03_expense_report_v1.webp` | `/reports/expense` (alternatif visual) | Sama dengan baris 28 | Tidak menduplikasi expense |
| 36 | `mockups/reports/v1/04_category_report_v1.webp` | `/reports/categories` (alternatif visual) | Sama dengan baris 31 | Tidak membuat koleksi laporan baru |
| 37 | `mockups/budget/01_budget_overview.webp` | `/budgets` | Budget yang beririsan dengan bulan terpilih, spentAmount server | Tambah/edit budget |
| 38 | `mockups/budget/02_add_budget.webp` | `/budgets/new` | Kategori expense aktif dan tuple periode existing | `saveBudget`; daily/weekly/monthly/yearly |
| 39 | `mockups/budget/03_edit_budget_v1.webp` | `/budgets/:id/edit` (alternatif visual) | Budget existing + ledger referensi | Sama dengan editor V2 |
| 40 | `mockups/budget/04_edit_budget_v2.webp` | `/budgets/:id/edit` | Budget, categoryId, periodType/periodKey, spentAmount | `saveBudget`/`deleteBudget`; ledger tetap tersimpan |
| 41 | `mockups/budget/05_budget_alerts.webp` | `/budgets/alerts` | Budget aktif; ambang, spentAmount, preferensi notifikasi | Buka budget/settings; notice dikelola server |
| 42 | `mockups/budget/06_budget_history.webp` | `/budgets/history` | Semua budget, dikelompokkan jenis+kunci periode | Baca dan navigasi budget historis |
| 43 | `mockups/budget/07_budget_calendar.webp` | `/budgets/calendar` | Ledger tanggal terpilih; budget beririsan bulan | Pilih hari/bulan |
| 44 | `mockups/budget/08_budget_settings.webp` | `/budgets/settings` | `budgetSettings/default` | `saveBudgetSettings`; threshold/reminder/summary |
| 45 | `mockups/budget/09_budget_templates.webp` | `/budgets/templates` | Katalog sistem, budgetTemplates pengguna, kategori expense | `copySystemTemplate`, `saveTemplate`, `deleteTemplate` |
| 46 | State nyata tanpa mockup: profil | `/profile` | Root user + settings/general + budgetSettings/default; saldo/statistik | `saveProfile`, `saveSettings`, `saveBudgetSettings` |
| 47 | State nyata tanpa mockup: notifikasi | `/notifications` | Notifications order createdAt DESC; filter isRead opsional | `markNotificationRead`, `deleteNotification`; link budget/goal |
| 48 | State nyata tanpa mockup: wallet baru | Form pada `/wallets` | Wallet aktif milik pengguna | `saveWallet`; saldo awal dari input pengguna |
| 49 | State nyata tanpa mockup: edit wallet | Form wallet existing | Wallet existing dan saldo server | `saveWallet`; saldo awal baru diterapkan sebagai selisih |
| 50 | State nyata tanpa mockup: editor goal | Form pada `/goals` | Goal existing atau draft baru; kategori tidak dibutuhkan | `saveGoal`; initialContribution hanya saat create; progress lewat histori |

## Fitur V1 tambahan

| Fitur | Lokasi | Data/aksi |
| --- | --- | --- |
| Manajemen kategori pengguna | `/categories` | `categories`; `saveCategory`, penonaktifan melalui `deleteCategory` |
| Histori kontribusi tabungan | Panel goal pada `/goals` | Query nested goalContributions order contributionDate DESC; save/edit/delete contribution |
| Editor template pribadi | `/budgets/templates` | Nama/deskripsi dan alokasi kategori berjumlah 100%; create/edit/delete template |
| Read-state notifikasi | `/notifications` | Perubahan isRead melalui callable, tidak lewat write SDK |
| Preferensi aplikasi | `/profile` dan layanan settings | `settings/general`; theme/language/currency/notificationEnabled |

Rute alias `/budget`, `/budget/settings`, dan `/reports/category` mengarahkan
ke rute modul yang sama. Wildcard hanya menampilkan halaman tidak ditemukan.
Jumlah asset, state, dan pola rute merupakan hal berbeda; beberapa alternatif
mockup menggunakan rute dan koleksi yang sama.

## Alur baca/tulis bersama

1. Firebase Auth menentukan UID dan token. Claim aplikasi diberikan lingkungan
   administrator tepercaya; UI tidak dapat menambahkan claim sendiri.
2. `useFinance` menjalankan initialize sebelum mengaktifkan query pengguna.
3. Adapter mengubah Timestamp/schema canonical menjadi bentuk field UI lama
   tanpa mengubah data tersimpan: name/title, openingBalance/initialBalance,
   saved/currentAmount, month/periodKey, dan profil gabungan.
4. Mutasi memakai request ID stabil ketika respons hilang. Envelope dapat
   membawa expectedUid yang ditangkap dari sesi aktif; backend memeriksanya
   terhadap token bertanda tangan tanpa menjadikannya sumber pemilihan UID.
   Backend menulis ledger, saldo, agregat, notice, counter, dan receipt secara
   atomik. Sesi yang berganti menghasilkan penolakan, bukan write ke akun lain.
5. Query cache UID yang sama di-invalidasi setelah mutasi berhasil. Dataset
   antar UID menggunakan query key berbeda.

UI demo, loading, empty, error, dan read-only tidak membuat data produksi palsu.
Read-only karena entitlement/layanan belum tersedia harus ditampilkan sebagai
kondisi nyata, bukan dianggap sebagai penyimpanan berhasil.

Lihat [FIRESTORE_SCHEMA.md](../firebase/FIRESTORE_SCHEMA.md) untuk schema dan rumus saldo,
serta [FIRESTORE_IMPLEMENTATION.md](../firebase/FIRESTORE_IMPLEMENTATION.md) untuk command,
pengujian, dan batas penerapan produksi.
