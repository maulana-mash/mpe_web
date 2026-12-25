<?php
declare(strict_types=1);

/**
 * Daftar URL Listing Resmi Shopee per SKU (Dikelola Admin di `shopee_listings.php` privat).
 * Aturan F6 (T12):
 * - Wajib URL lengkap listing resmi yang valid pada domain shopee.co.id.
 * - Dilarang merakit URL dengan menempel slug ke URL toko.
 * - Jika `url` kosong atau `active` = false, frontend menampilkan "Tanya ketersediaan".
 */

return [
    'bain-marie' => [
        'skuCode' => 'MPE-BM-STD120',
        'active' => false,
        'url' => '',
        'standardDimsMm' => ['length' => 1200, 'width' => 700, 'height' => 850],
        'packLabel' => 'Ukuran Standar 1.200 x 700 x 850 mm',
    ],
    'bak-urai-tembakau' => [
        'skuCode' => 'MPE-BUT-STD150',
        'active' => false,
        'url' => '',
        'standardDimsMm' => ['length' => 1500, 'width' => 800, 'height' => 850],
        'packLabel' => 'Ukuran Standar 1.500 x 800 x 850 mm',
    ],
    'blade-custom' => [
        'skuCode' => 'MPE-BLD-PK10',
        'active' => false,
        'url' => '',
        'standardDimsMm' => ['length' => 300, 'width' => 80, 'height' => 4],
        'packLabel' => 'Paket 10 pcs Standar 300 x 80 x 4 mm',
    ],
    'custom-machine' => [
        'skuCode' => 'MPE-CM-PART01',
        'active' => false,
        'url' => '',
        'standardDimsMm' => null,
        'packLabel' => 'Mesin Custom melalui Konsultasi Teknik',
    ],
    'drinking-outlet' => [
        'skuCode' => 'MPE-DO-TAP3',
        'active' => false,
        'url' => '',
        'standardDimsMm' => ['length' => 1200, 'width' => 550, 'height' => 1050],
        'packLabel' => 'Drinking Outlet Standar 1.200 mm',
    ],
    'ducting' => [
        'skuCode' => 'MPE-DCT-M200',
        'active' => false,
        'url' => '',
        'standardDimsMm' => ['length' => 2000, 'width' => 500, 'height' => 400],
        'packLabel' => 'Batang Ducting Standar 2.000 x 500 x 400 mm',
    ],
];
