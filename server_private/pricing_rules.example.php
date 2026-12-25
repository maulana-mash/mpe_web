<?php
declare(strict_types=1);

/**
 * PARAMETER BIAYA & MARGIN PRIVAT (DATA UJI SINTETIS LOKAL: BUKAN TARIF PRODUKSI RESMI).
 * Salin file ini menjadi `pricing_rules.php` di folder privat di luar `public_html/` pada Hostinger
 * (mis. /home/<user>/mpe_private/pricing_rules.php) dan isi hanya setelah kalibrasi pemilik.
 * JANGAN PERNAH menyalin file ini ke folder `public/` atau `dist/`!
 */

return [
    'version' => 'sim-2026.12-v1',
    'effectiveFrom' => '2026-12-25',
    'isProductionApproved' => false, // Set true hanya setelah pemilik menyetujui kalibrasi produksi
    'currency' => 'IDR',
    'taxNote' => 'Harga belum termasuk PPN 11% dan biaya pengiriman.',

    // Kebijakan profit eksplisit: 'markup' (C * (1 + u)) ATAU 'margin' (C / (1 - m)), BUKAN keduanya sekaligus!
    'profitMode' => 'margin', // 'markup' | 'margin'
    'profitRate' => 0.20,     // 20% contoh uji sintetis

    // Kebijakan kurs USD/IDR dengan batas usia cache (jam)
    'fxPolicy' => [
        'fallbackUsdIdr' => 16000,
        'maxCacheAgeHours' => 24,
        'cachedUsdIdr' => 16000,
        'cachedAtUtc' => '2026-12-25T00:00:00Z',
        'sourceLabel' => 'Simulasi Lokal Terisolasi',
    ],

    // Susut potong laser/nesting (hanya membebani biaya bahan beli, TIDAK membebani berat fisik kirim!)
    'scrapFactor' => 1.15,

    // Biaya internal sintetis per material (USD/kg bahan & USD/m² proses mesin/tenaga)
    'materials' => [
        'ss304' => ['density' => 7930, 'usdPerKgCost' => 3.55, 'fabUsdPerM2Cost' => 27.5],
        'ss201' => ['density' => 7850, 'usdPerKgCost' => 2.40, 'fabUsdPerM2Cost' => 23.0],
        'mildSteel' => ['density' => 7850, 'usdPerKgCost' => 1.25, 'fabUsdPerM2Cost' => 19.0],
        'skd11' => ['density' => 7700, 'usdPerKgCost' => 7.10, 'fabUsdPerM2Cost' => 54.0],
    ],

    'finishesUsdPerM2Cost' => [
        'hairline' => 0.0,
        'mirror-chrome' => 11.5,
        'satin' => 3.2,
        'powder-coat-blue' => 6.5,
        'powder-coat-charcoal' => 6.5,
        'machined-gunmetal' => 8.5,
    ],

    'overheadRate' => 0.08, // 8% overhead bengkel terhadap biaya langsung

    'products' => [
        'bain-marie' => ['geometry' => 'open-box', 'setupUsd' => 40.0, 'hardwareUsd' => 54.0, 'limits' => ['length' => [600, 3000], 'width' => [450, 1100], 'height' => [700, 1100]]],
        'bak-urai-tembakau' => ['geometry' => 'trough-bin', 'setupUsd' => 45.0, 'hardwareUsd' => 35.0, 'limits' => ['length' => [800, 3500], 'width' => [500, 1500], 'height' => [600, 1400]]],
        'blade-custom' => ['geometry' => 'blade-plate', 'setupUsd' => 22.0, 'hardwareUsd' => 10.0, 'limits' => ['length' => [50, 1200], 'width' => [20, 250], 'height' => [2, 25]]],
        'custom-machine' => ['geometry' => 'machine-enclosure', 'setupUsd' => 150.0, 'hardwareUsd' => 240.0, 'requiresConsultation' => true, 'limits' => ['length' => [700, 4000], 'width' => [500, 2200], 'height' => [800, 2400]]],
        'drinking-outlet' => ['geometry' => 'outlet-station', 'setupUsd' => 42.0, 'hardwareUsd' => 48.0, 'limits' => ['length' => [500, 2500], 'width' => [400, 900], 'height' => [800, 1400]]],
        'ducting' => ['geometry' => 'duct-channel', 'setupUsd' => 25.0, 'hardwareUsd' => 15.0, 'limits' => ['length' => [500, 3000], 'width' => [200, 1500], 'height' => [200, 1200]]],
    ],

    // Diskon borongan resmi
    'volumeDiscounts' => [
        ['minQty' => 1, 'maxQty' => 2, 'rate' => 0.0],
        ['minQty' => 3, 'maxQty' => 5, 'rate' => 0.05],
        ['minQty' => 6, 'maxQty' => 10, 'rate' => 0.09],
        ['minQty' => 11, 'maxQty' => 500, 'rate' => 0.14],
    ],

    // Kredensial admin WAJIB diisi hash hasil `password_hash($pwd, PASSWORD_DEFAULT)` di `pricing_rules.php` privat.
    // Dilarang keras memakai kata sandi bawaan yang bisa masuk ke produksi!
    'adminUsers' => [
        // Contoh: 'admin_mpe' => ['passwordHash' => '$2y$10$...', 'role' => 'owner']
    ],
];
