<?php
declare(strict_types=1);

/**
 * Template Konfigurasi Server PHP (Hostinger).
 * Salin file ini menjadi `config.php` di folder `public_html/api/` lalu isi nilainya.
 * File `config.php` diblokir oleh `.htaccess` dan sebaiknya dimasukkan ke `.gitignore`.
 */

return [
    // Daftar host domain yang diizinkan mengakses endpoint (CORS / Origin check)
    'ALLOWED_HOSTS' => [
        'mentaripagiengineering.com',
        'www.mentaripagiengineering.com',
        'localhost',
        '127.0.0.1',
    ],

    // Email tujuan penerima permintaan penawaran proyek
    'RESERVATION_TO_EMAIL' => 'ahmadimp@yahoo.co.id',

    // Email pengirim (wajib gunakan domain hosting sendiri agar lulus SPF/DKIM Hostinger)
    'RESERVATION_FROM_EMAIL' => 'noreply@mentaripagiengineering.com',
    'RESERVATION_FROM_NAME' => 'Web Mentari Pagi Engineering',

    // Integrasi KiriminAja API (simpan key hanya di server, jangan pernah di frontend JS)
    // Mode environment: 'staging' (subdomain tdev) atau 'production' (subdomain client)
    'KIRIMINAJA_ENV' => 'staging',
    'KIRIMINAJA_API_KEY' => '',
    // Opsional: isi URL endpoint kustom bila ingin mengganti jalur default /api/mitra/v6.1/shipping_price
    'KIRIMINAJA_CUSTOM_ENDPOINT' => '',

    // ID kecamatan asal pengiriman (Medaeng, Waru, Sidoarjo) di sistem KiriminAja
    'KIRIMINAJA_ORIGIN_SUBDISTRICT_ID' => 5832,

    // Batas permintaan per IP per jam untuk mencegah spam pada shared hosting
    'RATE_LIMIT_MAX_PER_HOUR' => 20,
];
