# Firebase

- `app.js`, `auth.js`, `firestore.js`, dan `callable.js` menginisialisasi Firebase SDK untuk React. Variabel Vite lokal berasal dari `applications/.env.local`.
- Firebase Auth menyimpan sesi di `sessionStorage` selama tab terbuka. Cache Firestore hanya ada di memori. Saat aplikasi dimuat, `legacy-storage.js` membersihkan penyimpanan lama untuk konfigurasi Firebase Cashflowy di origin browser tersebut.
- [`functions/`](functions/README.md) memuat layanan Node.js yang memvalidasi mutasi dan memperbarui saldo. Server lokal, endpoint Vercel, dan callable Firebase memakai layanan yang sama.
- Build `--mode vercel` menjalankan perintah tulis melalui `/api/cashflowyCommand` di domain aplikasi. Pengembangan dengan konfigurasi Spark memakai backend lokal pada port `5576`.
- `privatestack/` menyimpan rules dan indeks bersama Cashflowy dan MouthJournal. `firestore.rules` di folder ini digunakan untuk suite rules khusus Cashflowy.

Operasi baca dan panggilan tulis dari React berada di [`src/services/`](../services/).
Konfigurasi CLI dan emulator berada di [`applications/firebase.json`](../../firebase.json).
Lihat [panduan Firebase](../../../documentations/firebase/README.md) untuk penyiapan dan pengujian.
