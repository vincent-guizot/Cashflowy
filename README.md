# Cashflowy

Aplikasi keuangan pribadi dengan tampilan mobile: catat pemasukan, pengeluaran,
transfer antar-wallet, anggaran, dan tujuan tabungan.

## Struktur

```text
Cashflowy/
├── applications/     # Aplikasi React + Vite dan konfigurasi Firebase
├── documentations/   # Panduan teknis, Firebase, dan pemetaan layar
├── designs/          # Mockup asli, aset, dan logo brand
└── README.md
```

## Menjalankan

Gunakan Node.js 22.12+ atau 24 LTS dan npm.

```sh
cd applications
npm ci
npm run dev
```

Buka `http://127.0.0.1:5575`. Saat belum masuk, halaman menampilkan data demo
baca saja untuk pratinjau. Akun yang sudah masuk memakai datanya sendiri;
data kosong dan kegagalan layanan tetap ditampilkan apa adanya.

Untuk mengaktifkan akun dan data, salin `applications/.env.example` ke
`applications/.env.local` dan ikuti [panduan Firebase](documentations/firebase/README.md).

## Stack dan tampilan

React, React Router DOM, Redux Toolkit, TanStack Query, Tailwind CSS v4,
shadcn/ui, React Hook Form, Zod, Motion, dan Firebase Auth/Firestore.
Grafik memakai Recharts; logo serta ilustrasi menggunakan materi di `designs/`.

`MobileShell.jsx` membungkus halaman: berada di tengah desktop dengan shadow,
sudut membulat, serta background krem. Pada layar ponsel shell memenuhi viewport
dan navigasi bawah tetap berada di dalam shell.

## Dokumentasi

- [Aplikasi dan perintah pemeriksaan](applications/README.md)
- [Arsitektur dan pembagian tanggung jawab](documentations/application/architecture.md)
- [Pemetaan mockup ke rute](documentations/application/screen-map.md)
- [Konfigurasi Firebase dan emulator](documentations/firebase/README.md)
- [Skema Firestore V1 dan konsistensi keuangan](documentations/firebase/FIRESTORE_SCHEMA.md)
- [Pemetaan UI ke database](documentations/application/UI_DATABASE_MAPPING.md)
- [Implementasi dan pemeriksaan V1](documentations/firebase/FIRESTORE_IMPLEMENTATION.md)
- [Inventaris desain](designs/README.md)

Implementasi saat ini adalah aplikasi web React dengan tampilan mobile.
`designs/` mempertahankan 45 file mockup asli, termasuk versi alternatif.
