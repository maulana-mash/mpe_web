# Checklist Rilis & Staging Hostinger (MPE C v1: Fase F8)

Dokumen ini menjadi gerbang verifikasi sebelum pemilik menyetujui rilis ke staging maupun produksi. Jangan melakukan upload, perubahan DNS, pengiriman email massal, atau transaksi sungguhan tanpa instruksi tertulis pemilik.

## 1. Gerbang Lokal Pra-Upload (Wajib Lulus 100%)
- [ ] `npm test` lulus seluruh suite F1 sampai F8 (exit code `0`).
- [ ] `npm run build` selesai bersih tanpa error (exit code `0`).
- [ ] `npm run audit:release` melaporkan `[PASS]` (0 file `.env`, 0 `debug.log`, 0 source map, 0 kebocoran field biaya/margin internal di `dist/`, 0 em dash, 0 teks roasting kopi).
- [ ] Seluruh aset lokal yang berhak dipakai (`logo-mpe-new.png`, 3 ilustrasi AI berlabel, dan foto proyek yang sudah diverifikasi) tersedia di `dist/assets/img/`.

## 2. Tata Letak Direktori di Hostinger (Shared Hosting PHP >= 8.1)
- `~/mpe_private/` (DI LUAR `public_html/`): unggah isi folder `server_private/`, lalu salin `pricing_rules.example.php` -> `pricing_rules.php` (isi angka hasil kalibrasi pemilik + hash kata sandi admin via `password_hash`) dan `shopee_listings.example.php` -> `shopee_listings.php`.
- `~/public_html/`: unggah seluruh isi `dist/` (termasuk `.htaccess`, `robots.txt`, `sitemap.xml`, dan `api/`).
- Set variabel lingkungan atau konstanta `MPE_PRIVATE_DIR` mengarah ke `~/mpe_private`, serta salin `api/config.example.php` -> `api/config.php` dengan email domain aktif (SPF/DKIM Hostinger) dan API key KiriminAja (`sandbox` dulu saat staging).

## 3. Verifikasi Staging (Uji Nyata di Server PHP >= 8.1)
- [ ] Jalankan `php ~/mpe_private/healthcheck_cli.php` via SSH Hostinger -> `readyForStaging: true`.
- [ ] Jalankan uji sintetis PHP: `test_f4_pricing.php`, `test_f5_shipping.php`, `test_f6_reserve.php`.
- [ ] Verifikasi proteksi HTTP **403 Forbidden** untuk akses browser langsung ke: `/api/config.php`, `/api/_bootstrap.php`, dan `/api/storage/`.
- [ ] Verifikasi **Pemetaan URL Lama -> Baru** (301 permanen untuk `/products` -> `/products/`, 6 slug detail produk, `/facilities` -> `/facilities/`, serta 404 resmi pada URL acak).
- [ ] Verifikasi **T09** di staging: tanpa login `/api/admin.php` wajib membalas `403`.
- [ ] Verifikasi **T10** & **T11** pada mode sandbox KiriminAja (tanpa membuat order/pickup nyata) dan 1 uji penawaran terkontrol ke email internal pemilik.
