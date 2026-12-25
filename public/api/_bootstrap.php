<?php
declare(strict_types=1);

/**
 * Helper bersama untuk endpoint proxy PHP CV. Mentari Pagi Engineering.
 * Tidak memerlukan Composer, kompatibel penuh dengan PHP 8.0+ di Hostinger.
 */

function mpe_load_config(): array
{
    $defaults = require __DIR__ . '/config.example.php';
    $localPath = __DIR__ . '/config.php';
    $local = is_file($localPath) ? (array) require $localPath : [];
    $cfg = array_merge($defaults, $local);

    // Dukung override dari environment variable server bila tersedia
    $envKey = getenv('KIRIMINAJA_API_KEY');
    if (is_string($envKey) && $envKey !== '') {
        $cfg['KIRIMINAJA_API_KEY'] = $envKey;
    }
    $envMode = getenv('KIRIMINAJA_ENV');
    if (is_string($envMode) && ($envMode === 'staging' || $envMode === 'production')) {
        $cfg['KIRIMINAJA_ENV'] = $envMode;
    }
    $envTo = getenv('RESERVATION_TO_EMAIL');
    if (is_string($envTo) && $envTo !== '') {
        $cfg['RESERVATION_TO_EMAIL'] = $envTo;
    }

    return $cfg;
}

function mpe_send_json(int $statusCode, array $payload): never
{
    http_response_code($statusCode);
    header('Content-Type: application/json; charset=utf-8');
    header('X-Content-Type-Options: nosniff');
    header('Cache-Control: no-store, no-cache, must-revalidate');
    echo json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function mpe_apply_cors_and_method(array $cfg): void
{
    $origin = $_SERVER['HTTP_ORIGIN'] ?? '';
    if ($origin !== '') {
        $host = strtolower((string) parse_url($origin, PHP_URL_HOST));
        $allowed = array_map('strtolower', (array) ($cfg['ALLOWED_HOSTS'] ?? []));
        if (in_array($host, $allowed, true)) {
            header('Access-Control-Allow-Origin: ' . $origin);
            header('Vary: Origin');
            header('Access-Control-Allow-Methods: POST, OPTIONS');
            header('Access-Control-Allow-Headers: Content-Type, Accept');
        }
    }

    $method = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');
    if ($method === 'OPTIONS') {
        http_response_code(204);
        exit;
    }
    if ($method !== 'POST') {
        mpe_send_json(405, [
            'ok' => false,
            'error' => 'Metode tidak diizinkan. Gunakan HTTP POST.',
        ]);
    }
}

function mpe_read_json_body(int $maxBytes = 32768): array
{
    $raw = file_get_contents('php://input', false, null, 0, $maxBytes + 1);
    if ($raw === false || trim($raw) === '') {
        mpe_send_json(400, [
            'ok' => false,
            'error' => 'Body permintaan JSON kosong.',
        ]);
    }
    if (strlen($raw) > $maxBytes) {
        mpe_send_json(413, [
            'ok' => false,
            'error' => 'Ukuran payload melebihi batas maksimal 32 KB.',
        ]);
    }

    $decoded = json_decode($raw, true);
    if (!is_array($decoded)) {
        mpe_send_json(400, [
            'ok' => false,
            'error' => 'Format JSON tidak valid.',
        ]);
    }
    return $decoded;
}

function mpe_ensure_storage_dir(): string
{
    $dir = __DIR__ . '/storage';
    if (!is_dir($dir)) {
        @mkdir($dir, 0750, true);
    }
    $ht = $dir . '/.htaccess';
    if (!is_file($ht)) {
        @file_put_contents($ht, "Require all denied\n");
    }
    return $dir;
}

function mpe_check_rate_limit(string $bucket, int $maxPerHour): void
{
    $dir = mpe_ensure_storage_dir();
    $ip = $_SERVER['REMOTE_ADDR'] ?? 'unknown';
    $key = hash('sha256', $bucket . '|' . $ip);
    $file = $dir . '/rl_' . substr($key, 0, 24) . '.json';
    $now = time();
    $windowStart = $now - 3600;

    $fp = @fopen($file, 'c+');
    if ($fp === false) {
        return; // Jangan blokir layanan bila filesystem read-only
    }

    if (flock($fp, LOCK_EX)) {
        $content = stream_get_contents($fp);
        $timestamps = is_string($content) && $content !== '' ? json_decode($content, true) : [];
        if (!is_array($timestamps)) {
            $timestamps = [];
        }
        $timestamps = array_values(array_filter(
            $timestamps,
            static fn ($ts): bool => is_int($ts) && $ts >= $windowStart
        ));

        if (count($timestamps) >= $maxPerHour) {
            flock($fp, LOCK_UN);
            fclose($fp);
            mpe_send_json(429, [
                'ok' => false,
                'error' => 'Terlalu banyak permintaan dalam 1 jam terakhir. Silakan coba beberapa saat lagi.',
            ]);
        }

        $timestamps[] = $now;
        ftruncate($fp, 0);
        rewind($fp);
        fwrite($fp, (string) json_encode($timestamps));
        flock($fp, LOCK_UN);
    }
    fclose($fp);
}

function mpe_clean_header_value(string $value): string
{
    return trim(str_replace(["\r", "\n", "\0"], ' ', $value));
}
