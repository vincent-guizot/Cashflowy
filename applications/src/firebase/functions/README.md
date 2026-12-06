# Backend transaksi Cashflowy V1

Layanan Node.js memakai Firebase Admin SDK dan menangani dokumen di bawah
`apps/cashflowy`. Perintah `cashflowyCommand` tersedia melalui backend lokal
`127.0.0.1:5576`, endpoint Vercel `/api/cashflowyCommand`, dan callable Firebase
di `asia-southeast2` untuk konfigurasi yang mengaktifkannya.

## Kontrak dan keamanan

Request berbentuk `{ requestId, action, payload, expectedUid? }`. UID diambil dari konteks Auth
callable, dengan claim `privatestackApps.cashflowy === true`. UID, claim, saldo,
jumlah tabungan, dan total ringkasan tidak dapat ditentukan oleh payload client.
Frontend menyertakan `expectedUid` dari sesi saat formulir dikirim. Field ini hanya
merupakan precondition: jika UID bertanda tangan berbeda, handler menolak dengan
`failed-precondition` sebelum menjalankan operasi. Field tersebut tidak diteruskan
ke service dan tidak dipakai sebagai path atau sumber otorisasi. UID yang tidak
valid ditolak dengan `invalid-argument`; sesi yang sudah hilang ditolak dengan
`unauthenticated`. Pemanggil SDK tanpa field opsional ini tetap hanya mengakses
UID dari token Auth yang diverifikasi.

`createCommandService(db)` mengekspor fungsi
`executeCommand({ auth, requestId, action, payload })` untuk handler dan pengujian
integrasi. `src/callable-handler.js` memvalidasi struktur permintaan dan mengubah
error domain menjadi `HttpsError`. `src/command-http.js` menyediakan kontrak JSON
yang sama untuk backend lokal dan Vercel, termasuk verifikasi token.
[Penyiapan kredensial Vercel](../../../../documentations/firebase/README.md#vercel-untuk-akses-web-dari-hp)

Setiap operasi berjalan dalam satu transaksi Firestore. Dokumen pengguna dibaca
dan diperbarui untuk menserialisasi operasi, termasuk pembuatan budget yang
bersamaan dengan transaksi pengeluaran. Pembacaan diselesaikan sebelum write
dikirim. Receipt `operationReceipts/{requestId}` menyimpan hash request, hasil,
dan audit perubahan keuangan. Retry request yang sama mengembalikan hasil lama;
penggunaan request ID untuk payload berbeda ditolak.

Uang menggunakan integer rupiah. Nominal input dibatasi Rp9.000.000.000.000;
akumulasi dihitung tepat dengan `BigInt` sebelum dikembalikan menjadi integer
JavaScript yang aman. Ringkasan bulanan dan saldo wallet merupakan cache turunan
yang diperbarui bersama ledger, bukan input client.

## Kebijakan domain

- Transaksi income/expense/transfer disimpan pada satu koleksi. Edit membalik
  pengaruh lama sebelum menerapkan pengaruh baru. Transfer tidak dihitung sebagai
  income atau expense, tetapi tetap menambah jumlah transaksi.
- Top-up e-wallet dicatat sebagai pengeluaran kategori Wallet. Saldo e-wallet
  dicatat terpisah dari saldo sumber pembayaran.
- `walletReferences` melacak referensi transaksi dan kontribusi. Wallet dengan
  referensi tidak dapat dihapus; wallet dapat dinonaktifkan. Koreksi catatan lama
  boleh mempertahankan referensi nonaktif yang sama. Catatan baru dan referensi
  pengganti harus memakai wallet/kategori aktif.
- Jenis kategori tetap setelah dibuat; perubahan nama, ikon, warna, urutan, dan
  status aktif tetap tersedia. Penghapusan kategori menonaktifkannya untuk
  mempertahankan referensi pada transaksi, budget, dan template.
- Periode daily/weekly/monthly/yearly menggunakan `Asia/Jakarta`, dengan rentang
  tahun 1900–2200 dan minggu ISO. Satu tuple kategori + jenis periode + kunci
  periode memiliki satu budget.
- Progres saving goal berasal dari riwayat kontribusi. Kontribusi mencatat dana
  yang disisihkan dan tidak memindahkan saldo wallet. Gunakan transaksi transfer
  untuk perpindahan dana. Penghapusan goal mengarsipkan status `cancelled` sehingga
  riwayat kontribusi tetap tersedia.
- Notifikasi dibuat dari kondisi budget/goal yang nyata dan menghormati
  preferensi pengguna. Isi notifikasi dan agregat tidak menerima write langsung
  dari client.

Daftar action dan field lengkap tersedia di
[`firestore-v1-contract.md`](../../../../documentations/firebase/firestore-v1-contract.md).

## Pengujian

Dari direktori ini:

```sh
npm ci
npm test
```

Tes unit memeriksa validasi, batas integer, periode, dan boundary callable. Untuk
integrasi Firestore, jalankan dari direktori `applications/`:

```sh
firebase emulators:exec --only firestore --project demo-cashflowy "npm --prefix src/firebase/functions run test:emulator"
```

Tes integrasi menolak host selain loopback dan hanya memakai `demo-cashflowy`.
Fixture mengosongkan database emulator di awal setiap kasus; jangan menjalankan
suite ini bersamaan dengan suite lain pada database emulator yang sama.

## Seeding terpisah

`initialize` menambahkan profil, kategori default, serta pengaturan yang belum
ada tanpa menimpa penyesuaian pengguna. Wallet dibuat melalui initial setup.

Katalog tujuh system budget templates memakai runner terpisah. Dengan emulator
lokal berjalan, contoh PowerShell dari direktori ini:

```powershell
$env:FIRESTORE_EMULATOR_HOST = '127.0.0.1:8080'
npm run seed:templates -- --project demo-cashflowy
npm run seed:templates -- --project demo-cashflowy --apply
```

Tanpa `--apply`, runner hanya melaporkan dokumen yang belum ada. Seed tidak
menimpa template yang sudah disesuaikan. Runner ini sengaja hanya menerima
project `demo-*` dan emulator loopback; seeding produksi memerlukan operasi
administrator tepercaya yang ditinjau dan disetujui terpisah.

Tidak ada deployment, aktivasi billing, atau penulisan data produksi dilakukan
oleh tes dan runner lokal ini.
