# Applications

Folder ini menyimpan kode aplikasi secara langsung.

## Isi

| Lokasi | Keterangan |
| --- | --- |
| `src/` | Halaman, komponen, routing, Redux, dan konfigurasi Firebase |
| `public/` | Aset statis aplikasi yang sudah ada |
| `package.json` dan `package-lock.json` | Dependensi dan perintah npm |
| `vite.config.js` | Konfigurasi Vite |
| `tailwind.config.js` dan `postcss.config.js` | Konfigurasi styling |
| `eslint.config.js` | Aturan linting |
| `.env` | Konfigurasi environment aplikasi yang dipindahkan dari root |

## Teknologi dan status

Kode yang tersedia menggunakan React 18, Vite 6, React Router 7, Redux Toolkit,
Tailwind CSS 3, DaisyUI 4, dan Firebase. Sudah ada implementasi daftar, tambah,
dan hapus pemasukan melalui Firestore. Pengeluaran serta autentikasi belum
lengkap. Versi Flutter + Dart belum diimplementasikan.

## Pengembangan

Jalankan dari root repositori:

```sh
cd applications
npm ci
npm run dev
```

Perintah lain, dari folder ini:

```sh
npm run build
npm run preview
npm run lint
```

Konfigurasi Firebase saat ini berada di `src/config/firebase.jsx`; periksa
konfigurasi proyek sebelum menghubungkan aplikasi ke layanan Firebase.
Kode menggunakan koleksi Firestore bernama `incomes`.

Referensi tampilan berada di [designs](../designs/README.md), sedangkan status
dan arah pengembangan dijelaskan di [documentations](../documentations/README.md).
