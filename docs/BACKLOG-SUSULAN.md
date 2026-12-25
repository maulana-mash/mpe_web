# Backlog Paket Susulan (Pasca-Rilis Utama MPE C v1)

Fitur berikut sengaja dipisahkan agar tidak menghambat rilis alur utama:

1. **Ekspor Ringkasan Penawaran PDF (Server-Side / Print-to-PDF Terkendali):**
   - Menghasilkan lembar penawaran publik menggunakan satu objek spesifikasi tervalidasi yang sama dengan konfigurator dan form.
   - Dilarang menampilkan biaya pokok, overhead, atau margin internal pada PDF pelanggan.
2. **Upload Referensi Gambar / PDF Pelanggan:**
   - Hanya diaktifkan setelah penyimpanan privat di luar `public_html` memiliki batasan tipe MIME ketat (`image/jpeg`, `image/png`, `application/pdf`), batas ukuran (mis. 5 MB), penggantian nama file acak, akses unduh khusus admin terautentikasi, dan jadwal retensi pembersihan otomatis.
3. **Integrasi Baca-Saja Shopee Open Platform v2:**
   - Hanya diaktifkan setelah toko Shopee resmi aktif dan pemilik menyelesaikan pendaftaran aplikasi serta otorisasi OAuth.
   - Dimulai dari sinkronisasi baca harga & stok per variasi lewat server PHP, menyimpan token di direktori privat, dengan fallback otomatis kembali ke URL listing resmi bila token kedaluwarsa atau API gagal.
