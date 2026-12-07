# Firebase

- `app.js`, `auth.js`, `firestore.js`, dan `callable.js` menginisialisasi Firebase SDK untuk React. Variabel Vite lokal berasal dari `applications/.env.local`.
- Firebase Auth menyimpan sesi di `sessionStorage` selama tab terbuka. Cache Firestore hanya ada di memori. Saat aplikasi dimuat, `legacy-storage.js` membersihkan penyimpanan lama untuk konfigurasi Firebase Cashflowy di origin browser tersebut.
- Build `--mode vercel` membaca Firestore dan menyimpan transaksi melalui Firebase Web SDK. Rules TownHall mengikat setiap perubahan transaksi dan catatan audit dalam satu operasi.
- [`functions/`](functions/README.md) memuat layanan Node.js untuk pengembangan melalui port `5576` dan pengujian callable. Mutasi selain transaksi masih memakai jalur ini.
- `privatestack/` menyimpan rules dan indeks bersama Cashflowy dan MouthJournal. `firestore.rules` di folder ini digunakan untuk suite rules khusus Cashflowy.

Operasi Firestore dari React berada di [`src/services/`](../services/).
Konfigurasi CLI dan emulator berada di [`applications/firebase.json`](../../firebase.json).
Lihat [panduan Firebase](../../../documentations/firebase/README.md) untuk penyiapan dan pengujian.
