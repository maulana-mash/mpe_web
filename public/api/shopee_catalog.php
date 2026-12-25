<?php
declare(strict_types=1);

/**
 * Endpoint Publik Daftar Listing Resmi Shopee yang Dikelola Admin (Fase F6: T12).
 * Memvalidasi domain resmi sebelum mengembalikan URL ke browser.
 */

require_once __DIR__ . '/_bootstrap.php';

$privateBase = getenv('MPE_PRIVATE_DIR') ?: dirname(__DIR__, 2) . '/server_private';
$file = is_file($privateBase . '/shopee_listings.php')
    ? $privateBase . '/shopee_listings.php'
    : $privateBase . '/shopee_listings.example.php';
$rawListings = (array) require $file;

$allowedHosts = ['shopee.co.id', 'www.shopee.co.id'];
$publicItems = [];

foreach ($rawListings as $productId => $item) {
    $url = trim((string) ($item['url'] ?? ''));
    $host = strtolower((string) parse_url($url, PHP_URL_HOST));
    $scheme = strtolower((string) parse_url($url, PHP_URL_SCHEME));
    $isUrlValid = ($scheme === 'https' && in_array($host, $allowedHosts, true));
    $isAvailable = !empty($item['active']) && $isUrlValid;

    $publicItems[$productId] = [
        'skuCode' => (string) ($item['skuCode'] ?? ''),
        'available' => $isAvailable,
        'url' => $isAvailable ? $url : '',
        'ctaLabel' => $isAvailable ? 'Beli di Shopee' : 'Tanya ketersediaan',
        'standardDimsMm' => $item['standardDimsMm'] ?? null,
        'packLabel' => (string) ($item['packLabel'] ?? ''),
    ];
}

mpe_send_json(200, ['ok' => true, 'listings' => $publicItems]);
