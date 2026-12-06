# Firebase

- `app.js`, `auth.js`, `firestore.js`, dan `callable.js` menginisialisasi Firebase SDK untuk React. Variabel Vite lokal berasal dari `applications/.env.local`.
- [`functions/`](functions/README.md) adalah paket Node.js yang menjalankan operasi tulis tepercaya, termasuk validasi dan pembaruan saldo. Firebase CLI menggunakan paket ini sebagai sumber Cloud Functions.
- `privatestack/` menyimpan rules dan indeks bersama Cashflowy dan MouthJournal. `firestore.rules` di folder ini digunakan untuk suite rules khusus Cashflowy.

Operasi baca dan panggilan tulis dari React berada di [`src/services/`](../services/).
Konfigurasi CLI dan emulator berada di [`applications/firebase.json`](../../firebase.json).
Lihat [panduan Firebase](../../../documentations/firebase/README.md) untuk penyiapan dan pengujian.
