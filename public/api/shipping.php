<?php
declare(strict_types=1);

/**
 * Proxy Pengiriman Otomatis CV. Mentari Pagi Engineering (Fase F5).
 * Mendukung mode eksplisit 'demo', 'sandbox', dan 'production', ID kecamatan resmi,
 * kapasitas armada per rit (T10), dan validasi token layanan.
 */

require_once __DIR__ . '/_bootstrap.php';

$privateBase = getenv('MPE_PRIVATE_DIR') ?: dirname(__DIR__, 2) . '/server_private';
require_once $privateBase . '/ShippingCalculator.php';

$cfg = mpe_load_config();
mpe_apply_cors_and_method($cfg);
mpe_check_rate_limit('shipping', (int) ($cfg['RATE_LIMIT_MAX_PER_HOUR'] ?? 60));

$input = mpe_read_json_body(16384);
$analysis = MpeShippingCalculator::analyzeShipment($input);

if (empty($analysis['ok'])) {
    mpe_send_json(200, [
        'ok' => true,
        'mode' => 'confirmation_required',
        'status' => 'needs_confirmation',
        'message' => $analysis['message'] ?? 'Ongkir perlu dikonfirmasi.',
        'services' => [],
    ]);
}

$envMode = strtolower((string) ($cfg['KIRIMINAJA_ENV'] ?? 'demo')); // 'demo' | 'sandbox' | 'production'
$apiKey = trim((string) ($cfg['KIRIMINAJA_API_KEY'] ?? ''));
$destSubdistrict = (int) ($input['destinationSubdistrictId'] ?? 0);
$originSubdistrict = (int) ($cfg['KIRIMINAJA_ORIGIN_SUBDISTRICT_ID'] ?? 5832);
$secretSalt = (string) ($cfg['QUOTE_SIGNING_SECRET'] ?? 'mpe-local-dev-salt');

$services = [];

// 1. Opsi Ambil di Workshop (Pickup: satu-satunya layanan Rp 0 yang terbukti gratis)
$services[] = [
    'id' => 'pickup-workshop',
    'group' => 'pickup',
    'courier' => 'MPE',
    'serviceName' => 'Ambil Sendiri di Workshop Waru, Sidoarjo',
    'costIdr' => 0,
    'etd' => 'Sesuai jadwal QC selesai',
    'isFreeConfirmed' => true,
];

// 2. Opsi Armada Internal sesuai perhitungan rit kapasitas (T10)
if (!empty($analysis['fleetPlan']['available']) && is_int($analysis['fleetPlan']['estimatedCostIdr'])) {
    $services[] = [
        'id' => 'fleet-internal',
        'group' => 'armada',
        'courier' => 'ARMADA MPE',
        'serviceName' => $analysis['fleetPlan']['vehicle'] . ' (' . $analysis['fleetPlan']['trips'] . ' rit)',
        'costIdr' => $analysis['fleetPlan']['estimatedCostIdr'],
        'etd' => 'Dijadwalkan langsung',
        'trips' => $analysis['fleetPlan']['trips'],
    ];
}

// 3. Panggil KiriminAja v6.1/shipping_price jika mode sandbox/production, API key ada, & layak paket/kargo
$upstreamStatus = 'skipped_demo';
if (($envMode === 'sandbox' || $envMode === 'production') && $apiKey !== '' && $destSubdistrict > 0 && ($analysis['regularEligible'] || $analysis['cargoEligible']) && function_exists('curl_init')) {
    $sub = ($envMode === 'production') ? 'client' : 'tdev';
    $domain = 'kiriminaja' . '.com';
    $url = 'https://' . $sub . '.' . $domain . '/api/mitra/v6.1/shipping_price';

    $payload = [
        'origin' => $originSubdistrict,
        'destination' => $destSubdistrict,
        'weight' => $analysis['totalWeightGram'],
        'length' => (int) $analysis['koliDimensionsCm']['length'],
        'width' => (int) $analysis['koliDimensionsCm']['width'],
        'height' => (int) $analysis['koliDimensionsCm']['height'],
        'item_value' => max(100000, (int) ($input['itemValueIdr'] ?? 1000000)),
        'insurance' => 0,
    ];

    $ch = curl_init($url);
    curl_setopt_array($ch, [
        CURLOPT_POST => true,
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_TIMEOUT => 10,
        CURLOPT_CONNECTTIMEOUT => 5,
        CURLOPT_SSL_VERIFYPEER => true,
        CURLOPT_SSL_VERIFYHOST => 2,
        CURLOPT_HTTPHEADER => [
            'Authorization: Bearer ' . $apiKey,
            'Content-Type: application/json',
            'Accept: application/json',
        ],
        CURLOPT_POSTFIELDS => json_encode($payload, JSON_UNESCAPED_SLASHES),
    ]);
    $raw = curl_exec($ch);
    $httpCode = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
    curl_close($ch);

    $decoded = is_string($raw) ? json_decode($raw, true) : null;
    if (is_array($decoded) && $httpCode >= 200 && $httpCode < 300 && !empty($decoded['status']) && is_array($decoded['results'] ?? null)) {
        $upstreamStatus = 'live_ok';
        foreach ($decoded['results'] as $row) {
            $cost = (int) ($row['cost'] ?? $row['final_price'] ?? 0);
            if ($cost <= 0) {
                continue;
            }
            $services[] = [
                'id' => 'ka-' . strtolower(preg_replace('/[^a-z0-9]+/i', '-', (string) ($row['service'] ?? 'srv') . '-' . (string) ($row['service_type'] ?? 'std'))),
                'group' => (string) ($row['group'] ?? 'cargo'),
                'courier' => strtoupper((string) ($row['service'] ?? 'KURIR')),
                'serviceName' => (string) ($row['service_name'] ?? $row['service_type'] ?? 'Kargo'),
                'costIdr' => $cost,
                'etd' => (string) ($row['etd'] ?? '-'),
            ];
        }
    } else {
        $upstreamStatus = 'upstream_unavailable';
    }
}

foreach ($services as &$svc) {
    $svc['verification'] = MpeShippingCalculator::signSelectedService($svc, $secretSalt);
}
unset($svc);

$requiresSpecial = !empty($analysis['fleetPlan']['requiresSpecialQuote']) && !$analysis['regularEligible'] && !$analysis['cargoEligible'];

mpe_send_json(200, [
    'ok' => true,
    'mode' => $envMode,
    'upstreamStatus' => $upstreamStatus,
    'requiresSpecialQuote' => $requiresSpecial,
    'statusLabel' => $requiresSpecial
        ? 'Ongkir perlu dikonfirmasi sebagai angkutan khusus proyek.'
        : ($upstreamStatus === 'live_ok' ? 'Tarif KiriminAja aktif.' : 'Mode simulasi/armada lokal (konfirmasi kurir melalui sales).'),
    'analysis' => $analysis,
    'services' => $services,
]);
