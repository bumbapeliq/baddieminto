Badminton Doubles Randomizer (SPA)

Deskripsi
- Web app sederhana untuk mengacak tim badminton (double) dengan fitur fairness, blacklist pasangan, history pertandingan, pengaturan lapangan, sistem peringkat, serta export/import JSON. Tidak membutuhkan server/backend; semua data tersimpan di localStorage browser.


Fitur
- Pemain
  - Tambah/hapus/rename pemain. Awal peringkat: Pemula.
  - Statistik: menang, kalah, jumlah main, terakhir main.
  - Sistem peringkat otomatis berdasarkan total menang dan threshold yang bisa diatur.
- Blacklist Pair
  - Tandai dua pemain agar tidak dipasangkan satu tim (boleh berlawanan tim).
- Lapangan
  - Tambah/hapus lapangan. Setiap lapangan memiliki pertandingan berjalan masing-masing (terpisah).
- Pertandingan
  - Generate pertandingan per lapangan dengan algoritma fairness: memilih pemain yang paling jarang main dan yang paling lama tidak main, sambil menghormati blacklist pasangan.
  - Selesaikan pertandingan (Tim A/B menang) → statistik otomatis ter-update dan tersimpan ke history.
  - Batalkan pertandingan yang sedang berjalan.
- History
  - Riwayat pertandingan (per lapangan, siapa vs siapa, pemenang, waktu).
  - Hapus entry history (statistik pemain terkait ikut di-rollback).
- Pengaturan
  - Atur threshold kenaikan peringkat (menang ≥ X) untuk Pemula→Menengah→Lumayan Jago→Master.
- Data
  - Export seluruh data ke file JSON (backup).
  - Import dari file JSON (restore/migrasi perangkat).

Catatan Desain
- Fairness: Pemilihan pemain mengutamakan jumlah main paling sedikit, lalu yang paling lama tidak bermain. Untuk kombinasi tim, sistem:
  - Menghormati blacklist pasangan.
  - Menghindari mengulang pasangan yang sama dalam beberapa match terakhir (cooldown pasangan).
  - Memprioritaskan kombinasi yang tidak memasangkan dua pemain dengan jumlah main terendah di tim yang sama, agar pemain yang telat datang tidak terus-terusan berpasangan.
- Peringkat: hanya naik berdasarkan total menang dan threshold yang disetel. Tidak ada penurunan otomatis; namun jika Anda menghapus history, total menang akan berkurang dan peringkat dihitung ulang sehingga bisa turun.

Struktur Proyek
- `index.html` — Halaman utama (SPA)
- `styles.css` — Gaya tampilan sederhana
- `app.js` — Logika aplikasi (data, algoritma pemilihan, UI)
- `README.md` — Berkas ini

Saran Penggunaan
- Buat dahulu daftar pemain dan tambah lapangan.
- Tambahkan pasangan yang tidak boleh disatukan pada menu Blacklist bila ada ketimpangan.
- Gunakan tab Pertandingan untuk meng-generate match pada tiap lapangan. Setelah selesai, catat pemenang untuk memperbarui statistik dan history.
- Backup data berkala melalui Export JSON.

Lisensi
- Bebas digunakan untuk kegiatan klub internal.
