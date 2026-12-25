<?php
declare(strict_types=1);

/**
 * Endpoint Publik Kalkulasi Harga Resmi CV. Mentari Pagi Engineering.
 * Membaca aturan biaya dari direktori privat di luar public/dist dan HANYA mengembalikan data publik.
 */

require_once __DIR__ . '/_bootstrap.php';

$privateBase = getenv('MPE_PRIVATE_DIR') ?: dirname(__DIR__, 2) . '/server_private';
require_once $privateBase . '/PricingEngine.php';

$cfg = mpe_load_config();
mpe_apply_cors_and_method($cfg);
mpe_check_rate_limit('pricing', 120);

$rulesPath = is_file($privateBase . '/pricing_rules.php')
    ? $privateBase . '/pricing_rules.php'
    : $privateBase . '/pricing_rules.example.php';
$rules = (array) require $rulesPath;

$input = mpe_read_json_body(16384);
$result = MpePricingEngine::calculatePublicQuote($input, $rules);

if (empty($result['ok'])) {
    mpe_send_json(422, $result);
}

mpe_send_json(200, $result);
