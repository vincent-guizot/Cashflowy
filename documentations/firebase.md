# Firebase dan Firestore

## Konfigurasi

1. Buat proyek Firebase milik Anda dan daftarkan aplikasi web.
2. Aktifkan Authentication: Email/Password, dan Google atau Apple bila digunakan.
3. Buat database Cloud Firestore dan pilih lokasi yang sesuai pengguna.
4. Salin `applications/.env.example` menjadi `applications/.env.local`.
5. Isi seluruh variabel `VITE_FIREBASE_*` dengan konfigurasi aplikasi web Firebase.
6. Tambahkan domain pengembangan/produksi ke authorized domains Firebase Auth.
7. Terapkan rules dan indeks ke proyek tujuan, lalu restart Vite.

Variabel yang digunakan: `API_KEY`, `AUTH_DOMAIN`, `PROJECT_ID`,
`STORAGE_BUCKET`, `MESSAGING_SENDER_ID`, dan `APP_ID`, masing-masing dengan
prefix `VITE_FIREBASE_`. Nilai VITE merupakan konfigurasi klien dan masuk ke
bundle browser; jangan menyimpan private key service account di sini.

Aplikasi tidak menginisialisasi Firebase ketika konfigurasi tidak lengkap.
Tampilan tetap dapat dijelajahi, tetapi login dan penulisan data dinonaktifkan.

## Struktur data

```text
users/{uid}/
├── transactions/{id}
├── wallets/{id}
├── budgets/{id}
├── goals/{id}
└── profile/settings
```

Setiap pengguna hanya dapat mengakses path UID miliknya. Rules menolak akses
anonim, koleksi tidak dikenal, nominal tidak valid, timestamp palsu, referensi
wallet di luar pengguna, dan transfer ke wallet yang sama.

Koleksi lama `incomes` di root tidak dimigrasikan otomatis. Implementasi ini
menggunakan model per pengguna yang baru.

## Emulator lokal

Gunakan project ID `demo-cashflowy` pada konfigurasi environment lokal dan
set `VITE_USE_FIREBASE_EMULATORS=true`. Variabel lain tetap harus terisi untuk
menginisialisasi SDK. Emulator hanya dihubungkan saat Vite berjalan dalam mode dev.

Dari `applications/`, jalankan:

```sh
npx firebase emulators:start --only auth,firestore --project demo-cashflowy
```

Pada terminal lain, jalankan `npm run dev`. Akun/data emulator terpisah dari
produksi dan tidak dipertahankan otomatis setelah emulator dihentikan.

Untuk tes rules otomatis (Java 21+):

```sh
npm run test:rules
```

Tes menggunakan project ID demo, membuka emulator Firestore, menjalankan tes,
lalu menghentikannya. Pengunduhan emulator pertama kali memerlukan internet.

## Penerapan rules

Rules tersedia di `applications/firebase/firestore.rules`; indeks berada di
`firestore.indexes.json`. Daftar composite index masih kosong karena query
saat ini hanya melakukan pembacaan koleksi per pengguna.

Setelah memeriksa proyek tujuan dan login Firebase CLI, penerapan manual dari
`applications/` menggunakan:

```sh
npx firebase deploy --only firestore:rules,firestore:indexes --project PROJECT_ID_ANDA
```

Pengerjaan lokal ini tidak menerapkan rules maupun membuat proyek cloud.
