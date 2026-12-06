# Skema Firestore Cashflowy V1

Dokumen ini menjelaskan implementasi di `applications/src/firebase/functions/src/`, layanan
client di `applications/src/services/firestore/`, dan rules gabungan TownHall.
Nama proyek Firebase adalah **TownHall**; project ID tetap `privatestack-prod`.
Database yang digunakan adalah `(default)`, Native Standard, Jakarta
`asia-southeast2`.

## Batas aplikasi dan hierarki

TownHall juga digunakan MouthJournal. Oleh karena itu, `users` dan
`systemBudgetTemplates` dalam spesifikasi menjadi root logis di bawah
`apps/cashflowy`. Path fisik ini mempertahankan pemisahan aplikasi yang sudah
disepakati; tidak ada penulisan atau migrasi otomatis ke root `users` lama.

```text
apps/cashflowy/
├── systemBudgetTemplates/{templateId}
└── users/{uid}
    ├── wallets/{walletId}
    ├── transactions/{transactionId}
    ├── categories/{categoryId}
    ├── budgets/{budgetId}
    ├── budgetTemplates/{templateId}
    ├── savingGoals/{goalId}
    │   └── goalContributions/{contributionId}
    ├── notifications/{notificationId}
    ├── monthlySummaries/{YYYY-MM}
    ├── settings/general
    ├── budgetSettings/default
    ├── operationReceipts/{requestId}        # internal backend
    └── walletReferences/{walletId}          # internal backend

apps/mouthjournal/users/{uid}/...            # aplikasi terpisah
```

Tidak ada koleksi terpisah untuk income, expense, dan transfer. Ketiganya
menjadi dokumen dalam `transactions`.

## Aturan tipe dan kepemilikan

- `uid` berasal dari Firebase Authentication pada konteks callable, bukan dari
  payload client. Dokumen hanya dapat dibaca pemilik UID yang memiliki claim
  `privatestackApps.cashflowy == true`.
- Nominal rupiah menggunakan integer, tidak memakai pecahan. Input nominal
  individual dibatasi sampai `9_000_000_000_000`; saldo awal wallet dapat negatif.
  Agregat dijumlahkan secara eksak dengan BigInt pada backend lalu diperiksa
  terhadap batas integer aman sebelum disimpan sebagai number Firestore.
- `Timestamp` pada tabel adalah nilai native Firestore, bukan string tanggal.
  Client mengirim ISO date/datetime yang divalidasi; backend menulis Timestamp.
- Hari, minggu ISO, bulan, dan tahun keuangan mengikuti `Asia/Jakarta`.
  Batas akhir rentang query bersifat eksklusif.
- Dokumen yang memakai `createdAt` mempertahankan nilai tersebut saat diedit.
  `updatedAt` diisi backend menggunakan waktu server.
- ID dokumen tidak disimpan ulang sebagai field `id`; SDK menambahkan `id` pada
  hasil pembacaan. Referensi ID dalam dokumen tetap berupa string.

Pada tabel, **wajib** berarti field ada pada dokumen yang dihasilkan backend.
Field dengan default dapat tidak dikirim oleh client. **Nullable** berarti
field ada, tetapi nilainya boleh `null`.

## Dokumen pengguna: `users/{uid}`

| Field | Tipe | Ketentuan |
| --- | --- | --- |
| `uid` | string | Wajib; UID dari token Authentication |
| `fullName` | string | Wajib, maksimal 100 karakter |
| `email` | string | Wajib; berasal dari identitas pada token, tidak dapat diganti lewat command profil |
| `photoURL` | string atau null | Nullable; URL HTTPS bila diisi |
| `currency` | string | Wajib, `IDR` |
| `language` | string | Wajib; default `id`, layanan profil juga mendukung `en` |
| `createdAt` | Timestamp | Wajib, waktu server saat profil dibuat |
| `updatedAt` | Timestamp | Wajib; juga disentuh setiap mutasi untuk serialisasi per pengguna |

Dokumen ini menjadi titik serialisasi command milik UID yang sama. Pembacaan
daftar semua pengguna oleh client ditolak.

## Wallet: `wallets/{walletId}`

| Field | Tipe | Ketentuan |
| --- | --- | --- |
| `name` | string | Wajib, maksimal 80 karakter |
| `type` | enum | `cash`, `bank`, `e_wallet`, atau `credit_card` |
| `provider` | string atau null | Opsional, maksimal 100 karakter. Pilihan e-wallet mencakup OVO, GoPay, DANA, LinkAja, dan ShopeePay. |
| `initialBalance` | integer | Wajib; saldo awal, dapat negatif |
| `currentBalance` | integer | Wajib; cache saldo yang dihitung backend |
| `currency` | string | Wajib, `IDR` |
| `icon` | string | Wajib; default `wallet`, maksimal 40 karakter |
| `color` | string | Wajib, maksimal 40 karakter |
| `isActive` | boolean | Wajib; default `true` |
| `createdAt`, `updatedAt` | Timestamp | Wajib, dikelola backend |

Rumus sumber saldo:

```text
currentBalance = initialBalance
               + pemasukan wallet
               - pengeluaran wallet
               - transfer keluar
               + transfer masuk
```

`currentBalance` bukan input client. Mengubah `initialBalance` menerapkan selisih
saldo awal terhadap cache, tanpa menghitung ulang atau menggandakan transaksi.
Wallet dengan referensi transaksi atau kontribusi tidak dapat dihapus; wallet
dapat dinonaktifkan agar riwayat tetap utuh. Referensi wallet baru harus menunjuk
wallet aktif milik UID yang sama. Pembalikan efek transaksi lama tetap dapat
menyentuh wallet yang kini nonaktif.

## Ledger: `transactions/{transactionId}`

| Field | Tipe | Ketentuan |
| --- | --- | --- |
| `type` | enum | Wajib: `income`, `expense`, `transfer` |
| `title` | string | Wajib, maksimal 100 karakter |
| `amount` | integer | Wajib, positif |
| `categoryId` | string atau null | Income/expense: kategori aktif dengan tipe sesuai; transfer: null |
| `walletId` | string atau null | Income/expense: wallet milik pengguna; transfer: null |
| `fromWalletId` | string atau null | Transfer: wallet sumber; tipe lain: null |
| `toWalletId` | string atau null | Transfer: wallet tujuan yang berbeda; tipe lain: null |
| `transactionDate` | Timestamp | Wajib; tanggal kejadian transaksi |
| `notes` | string | Wajib; default kosong, maksimal 500 karakter |
| `attachmentURL` | string atau null | Nullable, HTTPS bila diisi |
| `createdAt`, `updatedAt` | Timestamp | Wajib, dikelola backend |

Sumber kebenaran keuangan adalah ledger dan saldo awal wallet. Transfer
mengubah dua wallet, tetapi tidak menambah total income atau expense.
`transactionCount` tetap menghitung satu dokumen transfer sebagai satu transaksi.
Koreksi transaksi lama boleh mempertahankan referensi wallet/kategori aslinya
yang sudah nonaktif; transaksi baru atau penggantian referensi memerlukan
referensi aktif. Dengan demikian penonaktifan tidak menghalangi koreksi histori.

Contoh berikut bersifat ilustratif, bukan seed data produksi:

```javascript
// apps/cashflowy/users/{uid}/transactions/{transactionId}
{
  type: "expense",
  title: "Makan siang",
  amount: 25000,
  categoryId: "food",
  walletId: "cash",
  fromWalletId: null,
  toWalletId: null,
  transactionDate: Timestamp.fromDate(new Date("2026-12-05T12:00:00+07:00")),
  notes: "",
  attachmentURL: null,
  createdAt: FieldValue.serverTimestamp(),
  updatedAt: FieldValue.serverTimestamp()
}
```

## Kategori: `categories/{categoryId}`

| Field | Tipe | Ketentuan |
| --- | --- | --- |
| `name` | string | Wajib, maksimal 80 karakter |
| `description` | string | Opsional, maksimal 250 karakter. Dokumen lama bisa belum memiliki field ini. |
| `type` | enum | Wajib, `income` atau `expense` |
| `icon`, `color` | string | Wajib, masing-masing maksimal 40 karakter |
| `isDefault` | boolean | Wajib; ditentukan backend, bukan input client |
| `isActive` | boolean | Wajib; default `true` |
| `sortOrder` | integer | Wajib, rentang 0–100000 |
| `createdAt`, `updatedAt` | Timestamp | Wajib |

Katalog awal mencakup 15 pengeluaran dan 8 pemasukan. Keduanya punya kategori
Lainnya dengan ID terpisah. Kategori pengeluaran `wallet` dipakai untuk top-up
dan biaya layanan e-wallet seperti OVO dan GoPay. Top-up hanya mengurangi
saldo dompet sumber karena saldo e-wallet dihitung terpisah. Perpindahan antar
rekening sendiri atau tarik tunai tetap dicatat sebagai transfer. Deskripsi
kategori berbeda dari catatan transaksi.
Kategori buatan pengguna menggunakan schema yang sama dengan `isDefault=false`.
Jenis income/expense tidak dapat diganti setelah kategori dibuat. Perintah
hapus menonaktifkan kategori dan tetap mempertahankan dokumennya, sehingga
identitas kategori untuk riwayat dan template tidak hilang.

## Budget: `budgets/{budgetId}`

| Field | Tipe | Ketentuan |
| --- | --- | --- |
| `name` | string | Wajib, maksimal 100 karakter |
| `categoryId` | string | Wajib; kategori expense aktif milik pengguna |
| `periodType` | enum | `daily`, `weekly`, `monthly`, `yearly` |
| `periodKey` | string | `YYYY-MM-DD`, ISO `YYYY-Www`, `YYYY-MM`, atau `YYYY` sesuai jenis |
| `amount` | integer | Wajib, positif |
| `spentAmount` | integer | Wajib; dihitung dari expense yang cocok |
| `alertThreshold` | number | Wajib, 1–100 persen |
| `isActive` | boolean | Wajib; default `true` |
| `notifications` | boolean | Wajib pada hasil backend; default `true`, ekstensi untuk mempertahankan toggle UI lama |
| `createdAt`, `updatedAt` | Timestamp | Wajib |

Satu kombinasi `categoryId + periodType + periodKey` memiliki satu budget.
Pembuatan budget menghitung pemakaian dari ledger yang sudah ada. Perubahan
transaksi menyesuaikan budget yang cocok pada keempat jenis periode, termasuk
periode lama ketika tanggal atau kategori transaksi berubah.

```text
spentAmount = jumlah amount transaksi
              dengan type=expense, categoryId yang sama,
              dan transactionDate di dalam [awal periode, akhir periode)
```

Budget historis mempertahankan dokumen periode masing-masing. Ringkasan UI
beberapa jenis periode yang bertumpang tindih tidak boleh dianggap sebagai
total pengeluaran unik; satu expense dapat masuk ke budget harian dan bulanan.
Edit metadata budget lama dapat mempertahankan kategori aslinya yang sudah
nonaktif; pembuatan atau pemilihan kategori baru tetap memerlukan kategori aktif.

## Template budget pengguna dan sistem

Kedua jenis template mempunyai bentuk data berikut:

| Field | Tipe | Ketentuan |
| --- | --- | --- |
| `name` | string | Wajib, maksimal 100 karakter |
| `description` | string | Wajib; boleh kosong, maksimal 500 karakter |
| `type` | string | Wajib, maksimal 60 karakter |
| `categories` | array map | 1–30 alokasi; setiap map hanya berisi `categoryId` dan `percentage` |
| `isDefault` | boolean | Sistem: true; template pengguna/salinan: false |
| `createdAt`, `updatedAt` | Timestamp | Wajib |

ID kategori alokasi harus berbeda, menunjuk kategori expense aktif pengguna
ketika template pengguna disimpan/disalin, dan seluruh persentase berjumlah
100. Persentase finite positif, maksimal 100 untuk setiap baris.

Katalog sistem berada pada `apps/cashflowy/systemBudgetTemplates/{id}` dan
berisi Personal, Family, Business, Student, Travel, Healthy Lifestyle, serta
Event Budget. Seed katalog terpisah dari inisialisasi akun. Salinan default
memakai ID `system-{templateId}`; ID berbasis hash dipakai jika prefix tersebut
akan melampaui batas panjang ID. Menyalin ulang tidak menimpa salinan yang
sudah disesuaikan pengguna.

## Goal: `savingGoals/{goalId}`

| Field | Tipe | Ketentuan |
| --- | --- | --- |
| `name` | string | Wajib, maksimal 100 karakter |
| `targetAmount` | integer | Wajib, positif |
| `currentAmount` | integer | Wajib; jumlah histori kontribusi |
| `targetDate` | Timestamp atau null | Nullable |
| `icon`, `color` | string | Wajib, maksimal 40 karakter |
| `status` | enum | `active`, `completed`, `cancelled`; progres menentukan completed |
| `createdAt`, `updatedAt` | Timestamp | Wajib |

`initialContribution` hanya merupakan parameter command saat membuat goal.
Nilai positif menghasilkan dokumen kontribusi ber-ID `initial`; field tersebut
tidak disimpan pada dokumen goal. Progres goal yang sudah ada tidak dapat
ditimpa dari form edit. `deleteGoal` mengarsipkan dengan status `cancelled`,
bukan menghapus histori kontribusinya.

### Histori: `goalContributions/{contributionId}`

| Field | Tipe | Ketentuan |
| --- | --- | --- |
| `amount` | integer | Wajib, positif |
| `contributionDate` | Timestamp | Wajib |
| `walletId` | string atau null | Nullable; referensi baru harus wallet aktif pengguna; koreksi dapat mempertahankan wallet asli yang nonaktif |
| `notes` | string | Wajib; default kosong, maksimal 500 karakter |
| `createdAt` | Timestamp | Wajib |
| `updatedAt` | Timestamp | Ada pada kontribusi yang disimpan melalui CRUD; kontribusi awal cukup createdAt |

Kontribusi berarti **pencatatan dana yang disisihkan**, tanpa mendebit wallet
atau menambah expense. Referensi wallet hanya menunjukkan sumber pencatatan.
Pemindahan uang antarwallet dilakukan melalui transaksi transfer. Hal ini
mencegah penghitungan ganda antara saldo wallet dan progres goal.

```text
currentAmount = jumlah amount seluruh goalContributions goal tersebut
```

Create/edit/delete kontribusi memperbarui progres dan status goal secara atomik.
Goal dengan progres mencapai target menjadi `completed`; mengurangi kontribusi
dapat mengembalikannya ke `active`. Status `cancelled` dipertahankan sampai
goal diaktifkan kembali secara eksplisit.

## Notifikasi: `notifications/{notificationId}`

| Field | Tipe | Ketentuan |
| --- | --- | --- |
| `title`, `message` | string | Dibentuk backend dari keadaan budget/goal nyata |
| `type` | string | `budget:{budgetId}` atau `goal:{goalId}` |
| `isRead` | boolean | Default false; perubahan melalui command mark-read |
| `createdAt` | Timestamp | Waktu notifikasi pertama dibuat |

Notifikasi budget memakai ID `budget-{budgetId}`. Notifikasi goal selesai
memakai ID `goal-{goalId}`. ID stabil mencegah duplikasi notifikasi untuk status
yang sama. ID catatan biasa maksimal 120 karakter; ID notifikasi turunan
diizinkan sampai 128 karakter untuk menampung prefix. Tidak ada timestamp atau
unread count produksi yang dibuat-buat.
Preferensi global, pengingat budget, dan toggle budget mengendalikan pembuatan
notifikasi. Notifikasi yang tidak lagi relevan dihapus backend ketika efek
keuangan terkait dihitung ulang.

## Ringkasan: `monthlySummaries/{YYYY-MM}`

| Field | Tipe | Ketentuan |
| --- | --- | --- |
| `periodKey` | string | Wajib, `YYYY-MM` Jakarta |
| `totalIncome`, `totalExpense` | integer | Wajib; agregat ledger |
| `netCashFlow` | integer | `totalIncome - totalExpense` |
| `transactionCount` | integer | Jumlah dokumen transaksi, termasuk transfer |
| `updatedAt` | Timestamp | Wajib, waktu server |

Dokumen ini adalah cache turunan untuk dashboard/laporan. Ia tidak menggantikan
ledger sebagai sumber kebenaran. Pindah bulan saat edit memperbarui ringkasan
bulan lama dan baru dalam commit yang sama.

## Preferensi

### `settings/general`

| Field | Tipe | Default/ketentuan |
| --- | --- | --- |
| `theme` | enum | `light`, `dark`, `system`; default system |
| `language` | enum | `id` atau `en`; default id |
| `currency` | string | IDR |
| `notificationEnabled` | boolean | true |
| `updatedAt` | Timestamp | Waktu server |

### `budgetSettings/default`

| Field | Tipe | Default/ketentuan |
| --- | --- | --- |
| `defaultPeriod` | enum | daily/weekly/monthly/yearly; default monthly |
| `warningThreshold` | number | 1–100; default 80 |
| `overBudgetTolerance` | number | 0–100; default 0 |
| `budgetReminderEnabled` | boolean | true |
| `overspendingAlertEnabled` | boolean | true |
| `monthlySummaryEnabled` | boolean | true |
| `updatedAt` | Timestamp | Waktu server |

Preferensi tersebut disimpan sebagai konfigurasi. Implementasi ini tidak
menambahkan scheduler pengiriman push/email atau job bulanan otomatis.

## Dokumen internal backend

Client tidak dapat membaca atau menulis dua koleksi berikut, termasuk client
dengan UID dan entitlement yang benar.

| Path | Isi dan tujuan |
| --- | --- |
| `operationReceipts/{requestId}` | `action`, `hash`, `result`, `createdAt`, dan `audit` opsional berisi before/after. Menjamin retry request identik tidak menerapkan efek lagi. Request ID yang sama dengan payload berbeda ditolak. |
| `walletReferences/{walletId}` | Integer `transactions`, `contributions`, serta `updatedAt`. Counter referensi untuk mencegah penghapusan wallet bersejarah tanpa pemindaian seluruh goal. |

Receipts dan data audit memuat data keuangan milik pengguna, sehingga tetap
internal; kebijakan retensi/arsip harus dibuat sebelum pengguna bertransaksi
dalam volume besar.

## Strategi konsistensi dan keamanan

Semua mutasi melewati callable `cashflowyCommand` di `asia-southeast2`:

```javascript
{ requestId: "ID-stabil-untuk-retry", action: "saveTransaction", expectedUid: "UID-sesi-saat-formulir-dikirim", payload: { /* field yang dapat diedit */ } }
```

Backend memvalidasi nama action, field allowlist, tipe data, referensi, UID dan
claim aplikasi. Mutasi menolak `currentBalance`, `spentAmount`, `currentAmount`,
total ringkasan, UID alternatif, serta field lain yang dikelola server.

Envelope menerima `expectedUid` opsional sebagai prasyarat sesi. Frontend
mengambil nilainya dari akun aktif ketika request dibuat. Wrapper membandingkan
nilai tersebut dengan UID pada konteks Authentication yang ditandatangani;
perbedaan menghasilkan `failed-precondition`. Nilai ini tidak dapat memilih
pemilik data, bukan sumber otorisasi, dan dibuang sebelum service menentukan
path dari `request.auth.uid`. Pemeriksaan ini menjaga request yang tertunda
agar tidak diterapkan menggunakan sesi akun lain setelah pergantian login.

1. Baca dokumen pengguna dan receipt permintaan.
2. Jika receipt sudah ada dan hash sama, kembalikan hasil sebelumnya.
3. Baca dokumen ledger, referensi, agregat, dan hasil query yang diperlukan.
4. Hitung delta: balik efek lama, lalu terapkan efek baru.
5. Commit ledger, wallet, ringkasan, budget, progres/notice terkait, user lock,
   dan receipt dalam satu transaksi Firestore.

Semua pembacaan dilakukan sebelum write Firestore diterapkan. Konflik konkurensi
memicu retry transaksi; dokumen pengguna yang sama menjadi titik serialisasi
untuk mencegah race antara pembuatan budget dan pencatatan expense. Transaksi
gagal tidak menghasilkan perubahan saldo parsial.

Rules aplikasi menggunakan default deny. **Seluruh write dari SDK client
ditolak**, termasuk perubahan profil, preferensi, isRead, dan data keuangan;
client melakukan perubahan tersebut melalui callable. Validasi schema write
berada pada backend tepercaya. Admin SDK memang memiliki akses yang tidak
dibatasi rules client, sehingga kredensial/IAM backend harus dijaga dan jalur
callable tidak boleh menerima UID atau hak akses dari payload.

## Query dan indeks

| Kebutuhan | Query aktual | Indeks |
| --- | --- | --- |
| Ledger bertanggal | order transactionDate DESC; range tanggal opsional | Single-field otomatis |
| Tipe, kategori, atau salah satu referensi wallet | Satu equality dimension + transactionDate DESC | Composite untuk masing-masing type/categoryId/walletId/fromWalletId/toWalletId |
| Aktivitas sebuah wallet | Gabungkan query walletId, fromWalletId, toWalletId; deduplikasi ID | Tiga composite referensi wallet di atas |
| Inisialisasi budget spent | type=expense + categoryId + transactionDate dalam rentang | type ASC, categoryId ASC, transactionDate ASC |
| Budget per periode | periodType dan periodKey diberikan bersama; categoryId opsional; order categoryId ASC | periodType ASC, periodKey ASC, categoryId ASC |
| Goal berdasarkan status | status equality + createdAt DESC | status ASC, createdAt DESC |
| Unread/read notices | isRead equality + createdAt DESC | isRead ASC, createdAt DESC |
| Ringkasan bulanan | order periodKey DESC atau get doc YYYY-MM | Single-field otomatis |
| Kategori, template, kontribusi | order sortOrder/name/contributionDate | Single-field otomatis |

Filter transaksi tambahan diterapkan pada hasil query yang lengkap. Sentinel
`all`/`semua` berarti tanpa filter. Layanan budget menolak periodType tanpa
periodKey, atau sebaliknya, agar query sesuai indeks. Indeks gabungan juga tetap
memuat composite jurnal MouthJournal yang sudah digunakan aplikasi tersebut.

UI saat ini mempertahankan pembacaan histori lengkap agar perhitungan tampilan
tidak terpotong. Belum ada cursor pagination atau batas jumlah baris default;
pengembangan berikutnya perlu memindahkan layar histori besar ke pagination
dan ringkasan server tanpa mengubah kebenaran saldo.

## Inisialisasi dan seed

`initialize` membuat hanya dokumen profil/default yang belum ada: 23 kategori,
`settings/general`, dan `budgetSettings/default`. Ia tidak menimpa data yang
sudah disesuaikan, tidak mengarang transaksi/saldo, dan tidak membuat wallet.
Wallet awal tetap berasal dari pilihan pengguna pada halaman Setup.

Katalog tujuh system templates memiliki fungsi seed Admin terpisah dengan
mode dry-run sebagai default. Runner lokal hanya menerima project `demo-*`
dan Firestore emulator loopback; `--apply` diperlukan untuk menulis. Runner
menolak target produksi. Seed produksi memerlukan operasi administrator
terpisah yang sudah ditinjau dan disetujui.

## Pengujian dan penerapan

Perintah dan status eksekusi akhir dijelaskan dalam
[FIRESTORE_IMPLEMENTATION.md](FIRESTORE_IMPLEMENTATION.md). Pemetaan asset,
rute, koleksi dan command ada pada
[UI_DATABASE_MAPPING.md](../application/UI_DATABASE_MAPPING.md).

Rules utama untuk review produksi adalah
`applications/src/firebase/privatestack/firestore.rules`; `firestore.indexes.json`
di direktori yang sama memuat indeks kedua aplikasi. File rules Cashflowy terpisah dipakai sebagai sumber
scope/fixture pengujian. Jangan men-deploy rules aplikasi tunggal ke database
bersama karena akan mengganti rules aplikasi lainnya.

Produksi belum diaktifkan oleh implementasi lokal ini. Deployment rules,
indeks, callable, kebutuhan billing Functions, provider Authentication, dan
pemberian claim pengguna memerlukan persetujuan/configuration yang sesuai.
Tidak ada service-account private key atau token OAuth yang menjadi bagian
dari konfigurasi client atau dokumen contoh di atas.
