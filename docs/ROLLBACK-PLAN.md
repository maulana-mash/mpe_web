# Rencana Pemulihan & Rollback (MPE C v1: Fase F8)

## 1. Persiapan Sebelum Setiap Rilis
1. Buat arsip penuh situs lama `public_html` ke `~/backups/public_html_pre_release_YYYYMMDD.tar.gz`.
2. Jika menggunakan MySQL, buat dump SQL ke `~/backups/db_pre_release_YYYYMMDD.sql`.
3. Simpan salinan arsip `~/mpe_private/` sebelum mengubah `pricing_rules.php` atau `shopee_listings.php`.

## 2. Langkah Rollback Cepat (< 15 Menit)
1. Pindahkan `public_html` bermasalah ke `~/backups/failed_release_YYYYMMDD/` (jangan langsung dihapus agar log forensik tetap ada).
2. Ekstrak kembali `public_html_pre_release_YYYYMMDD.tar.gz` ke `public_html/`.
3. Pulihkan `~/mpe_private/` dan dump SQL bila terjadi perubahan skema/tarif.
4. Verifikasi kembali beranda `/`, 6 halaman `/products/<slug>/`, `/facilities/`, dan form kontak.
5. Catat akar penyebab pada laporan insiden sebelum menjadwalkan perbaikan.
