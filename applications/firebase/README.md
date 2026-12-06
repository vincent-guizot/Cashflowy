# Firebase

Folder ini menyimpan Firestore Security Rules dan konfigurasi indeks.
Rules membatasi pembacaan berdasarkan UID dan izin aplikasi. Penulisan Cashflowy
oleh client ditolak; schema serta perubahan saldo divalidasi backend tepercaya
di `../functions/`. Rules gabungan pada `privatestack/` mempertahankan akses
MouthJournal dan menjadi sumber deployment untuk database TownHall bersama.
Konfigurasi emulator berada di `../firebase.json`.

Lihat [panduan Firebase](../../documentations/firebase.md) untuk setup,
pengujian emulator, dan penerapan manual. Tidak ada API key di folder ini.
