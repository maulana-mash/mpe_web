<?php
declare(strict_types=1);

/**
 * Skrip Diagnostik Kesiapan Server Hostinger (KHUSUS CLI: Ditolak bila dipanggil lewat HTTP).
 * Memeriksa versi PHP >= 8.1, ekstensi wajib, dan izin tulis direktori privat tanpa mencetak rahasia.
 */

if (PHP_SAPI !== 'cli') {
    http_response_code(403);
    exit('Forbidden: CLI only.');
}

$checks = [
    'php_version_gte_81' => version_compare(PHP_VERSION, '8.1.0', '>='),
    'ext_curl' => extension_loaded('curl'),
    'ext_mbstring' => extension_loaded('mbstring'),
    'ext_json' => extension_loaded('json'),
    'ext_pdo' => extension_loaded('pdo'),
    'ext_pdo_mysql' => extension_loaded('pdo_mysql'),
    'private_dir_writable' => is_writable(__DIR__),
    'pricing_rules_present' => is_file(__DIR__ . '/pricing_rules.php'),
    'shopee_listings_present' => is_file(__DIR__ . '/shopee_listings.php'),
];

$allRequiredOk = $checks['php_version_gte_81'] && $checks['ext_curl'] && $checks['ext_mbstring'] && $checks['private_dir_writable'];

echo json_encode([
    'phpVersion' => PHP_VERSION,
    'readyForStaging' => $allRequiredOk,
    'checks' => $checks,
], JSON_PRETTY_PRINT) . PHP_EOL;

exit($allRequiredOk ? 0 : 1);
