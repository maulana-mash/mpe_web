# Panduan Verifikasi Staging PHP >= 8.1 (Paket R4)

Dokumen ini memisahkan secara tegas antara **uji lokal (unit & browser preview)** dengan **verifikasi staging server PHP >= 8.1** sebelum pemilik memberi izin rilis eksternal.

## 1. Perbedaan Status Bukti
- **Tes Unit Node (`npm.cmd test`):** Membuktikan logika spesifikasi, validasi non-clamping, konsistensi 2D/3D, jadwal pembayaran, pengiriman simulasi, metadata 20 foto, dan isolasi HTML publik admin.
- **Uji Browser Lokal (`npm.cmd run preview`):** Membuktikan tampilan desktop/HP, interaksi 3D/2D, auto-frame kamera, invalidasi draf Q01, dan fallback tanpa JS/WebGL.
- **Uji Staging PHP >= 8.1 (Hostinger / lingkungan PHP terisolasi):** Wajib dilakukan untuk membuktikan:
  1. `php server_private/healthcheck_cli.php` mengembalikan `readyForStaging: true`.
  2. `php tests/php/test_f4_pricing.php`, `test_f5_shipping.php`, `test_f6_reserve.php` lulus 100%.
  3. `POST /api/admin.php` tanpa sesi mengembalikan `403 Forbidden` untuk semua aksi (`get_rules`, `list_inquiries`, `save_tariff_version`, `save_shopee_listing`).
  4. `POST /api/reserve.php` menyimpan permintaan secara idempoten ke `mpe_private/inquiries_data/inquiries.jsonl`, menghasilkan ID referensi server, memisahkan `saved` vs `mailSent`, dan tetap terbaca di Inbox Admin walau `mail()` gagal.
  5. `POST /api/shipping.php` pada mode `sandbox` KiriminAja (tanpa membuat pickup/order nyata) dan fallback `needs_confirmation` saat API timeout/gagal.
  6. Akses langsung browser ke `/api/config.php`, `/api/_bootstrap.php`, `/api/storage/`, dan `server_private/` semuanya membalas `403 Forbidden`.

## 2. Keputusan Pemilik Sebelum Produksi
1. Mengisi `mpe_private/pricing_rules.php` hasil kalibrasi penawaran lama teranonimkan + hash kata sandi admin (`password_hash`) di server privat (JANGAN kirim ke chat/repo).
2. Memilih metode pembayaran resmi (harga tunai / proyeksi / termin saldo menurun atau akumulasi) dan menonaktifkan skema yang tidak disetujui.
3. Memasukkan URL listing resmi Shopee per SKU ke `mpe_private/shopee_listings.php` setelah diverifikasi.
4. Memberikan persetujuan tertulis sebelum unggah produksi atau perubahan DNS.
