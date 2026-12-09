# Cashflowy

Aplikasi web keuangan pribadi dengan tampilan mobile. Cashflowy mencatat
pemasukan, pengeluaran, transfer antar-wallet, anggaran, dan tujuan tabungan
secara manual.

## Struktur

```text
Cashflowy/
├── applications/     # Aplikasi React + Vite dan konfigurasi Firebase
├── documentations/   # Panduan teknis, Firebase, dan pemetaan layar
├── designs/          # Mockup asli, aset, dan logo brand
└── README.md
```

## Menjalankan

Gunakan Node.js 22.12 atau yang lebih baru dalam seri 22, atau Node.js 24 LTS.

```sh
cd applications
npm ci
npm run dev
```

Buka `http://127.0.0.1:5575`. Masuk untuk memuat catatan akun dari Firestore.
Halaman menampilkan keadaan kosong saat belum ada data.

Untuk mengaktifkan akun dan data, salin `applications/.env.example` ke
`applications/.env.local` dan ikuti [panduan Firebase](documentations/firebase/README.md).
Dari `applications/`, jalankan `npm run backend:spark` jika ingin menyimpan
transaksi lewat backend lokal. Akun berizin tetap dapat membaca Firestore
ketika backend simpan tidak tersedia.

Untuk membuka dan menyimpan transaksi dari browser HP saat PC mati, gunakan
build Vercel dengan endpoint HTTPS Cashflowy.
[Panduan Vercel](documentations/firebase/README.md#vercel-untuk-akses-web-dari-hp)

## Stack dan tampilan

React, React Router DOM, Redux Toolkit, TanStack Query, Tailwind CSS v4,
shadcn/ui, React Hook Form, Zod, Framer Motion, dan Firebase Auth/Firestore.
Grafik memakai Recharts; logo serta ilustrasi menggunakan materi di `designs/`.

`MobileShell.jsx` membungkus halaman: pada desktop lebar, shell berada di tengah
dengan lebar maksimal 960px, shadow, dan sudut membulat. Pada HP, tablet, dan
layar pendek, shell memenuhi viewport. Konten dibatasi agar tetap nyaman dibaca,
dan navigasi bawah tetap berada di dalam shell dengan jarak sesuai safe area.

## Dokumentasi

- [Aplikasi dan perintah pemeriksaan](applications/README.md)
- [Arsitektur dan pembagian tanggung jawab](documentations/application/architecture.md)
- [Pemetaan mockup ke rute](documentations/application/screen-map.md)
- [Konfigurasi Firebase dan emulator](documentations/firebase/README.md)
- [Skema Firestore V1 dan konsistensi keuangan](documentations/firebase/FIRESTORE_SCHEMA.md)
- [Pemetaan UI ke database](documentations/application/UI_DATABASE_MAPPING.md)
- [Implementasi dan pemeriksaan V1](documentations/firebase/FIRESTORE_IMPLEMENTATION.md)
- [Inventaris desain](designs/README.md)

`designs/` memuat 45 mockup, termasuk versi alternatif, dalam WebP lossless
dengan resolusi asli.
