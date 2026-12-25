# Panduan Deploy ke Hostinger (Shared Hosting PHP 8.x)

Proyek ini menggunakan **Vite static frontend** dipadukan dengan **jembatan proxy PHP ringan tanpa Composer** di folder `public/api/`. Saat `npm run build` dijalankan, seluruh isi `public/api/` otomatis ikut disalin ke `dist/api/`.

## Langkah Deploy

1. **Siapkan URL Toko Shopee (Opsional):**
   Salin `.env.example` menjadi `.env`, lalu isi `VITE_SHOPEE_STORE_URL` dengan tautan toko Shopee resmi MPE jika sudah tersedia.
2. **Build Produksi:**
   ```bash
   npm test
   npm run build
   ```
3. **Upload ke Hostinger (`public_html/`):**
   Unggah seluruh isi folder `dist/` (termasuk `index.html`, `assets/`, dan folder `api/`) ke direktori `public_html/` di Hostinger File Manager atau via Git/FTP.
4. **Aktifkan Konfigurasi Server PHP:**
   - Di dalam `public_html/api/`, salin `config.example.php` menjadi `config.php`.
   - Edit `config.php` langsung di Hostinger:
     - Isi `RESERVATION_TO_EMAIL` (`ahmadimp@yahoo.co.id` atau email bisnis domain MPE).
     - Isi `RESERVATION_FROM_EMAIL` menggunakan alamat email domain aktif (misalnya `noreply@mentaripagiengineering.com`) agar lulus SPF/DKIM Hostinger.
     - Isi `KIRIMINAJA_API_KEY` dengan API key resmi KiriminAja (jangan pernah simpan key ini di kode frontend JS).
     - Ubah `KIRIMINAJA_ENV` ke `'production'` saat siap memakai tarif live (atau `'staging'` untuk uji coba).
     - Sesuaikan `ALLOWED_HOSTS` dengan domain produksi (`mentaripagiengineering.com` dan `www.mentaripagiengineering.com`).
5. **Verifikasi Keamanan File Konfigurasi:**
   - Pastikan file `public_html/api/.htaccess` dan `public_html/api/storage/.htaccess` ikut terunggah.
   - Uji akses langsung ke `/api/config.php`, `/api/_bootstrap.php`, dan `/api/storage/inquiries.jsonl` melalui browser: semuanya wajib mengembalikan **403 Forbidden**.
6. **Uji Endpoint Live:**
   - Buka halaman utama, buka panel **Estimasi Ongkir**, lalu klik **Cek Tarif Live KiriminAja**.
   - Isi **Form Reservasi** dan kirim: pastikan email masuk ke kotak masuk `RESERVATION_TO_EMAIL` dan cadangan log tercatat di `public_html/api/storage/inquiries.jsonl`.
