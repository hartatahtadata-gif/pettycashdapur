# Security Specification — KasDapur Group

## Mode Akses
Sesuai permintaan pengguna, aplikasi berjalan **tanpa menu login dan tanpa autentikasi Google**. Aturan keamanan Firestore tetap menegakkan validasi skema ketat:
1. Default-deny catch-all di bagian atas aturan (`match /{document=**}`).
2. Validasi ID path dengan regex `^[a-zA-Z0-9_\-]+$` dan panjang maksimal 128 karakter.
3. Validasi struktur penuh (`hasAll` dan `hasOnly`) pada `branches`, `users`, `rabs`, dan `transactions` untuk mencegah shadow fields.
4. Batasan panjang string dan ukuran array (`items.size() <= 30`).
5. Validasi nominal positif (`amount > 0`), format tanggal `YYYY-MM-DD`, `monthKey` `YYYY-MM`, dan `request.time` untuk `createdAt`/`updatedAt`.
6. Field `branchId`, `createdBy`, dan `createdAt` bersifat immutable setelah dibuat.

> Catatan: Karena autentikasi dihapus, siapa pun yang memiliki URL aplikasi dapat mengakses dan mengubah data di Firestore. Tinjau ulang aturan keamanan sebelum membagikan aplikasi secara luas.
