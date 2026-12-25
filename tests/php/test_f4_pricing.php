<?php
declare(strict_types=1);

require_once __DIR__ . '/../../server_private/PricingEngine.php';
require_once __DIR__ . '/../../server_private/AdminAuth.php';

function assertEq($actual, $expected, string $label): void
{
    if ($actual !== $expected) {
        fwrite(STDERR, "[FAIL] {$label}: expected " . var_export($expected, true) . ", got " . var_export($actual, true) . PHP_EOL);
        exit(1);
    }
    echo "[PASS] {$label}\n";
}

// T08-1: Markup 20% vs Margin 20% terhadap biaya 100
assertEq(round(MpePricingEngine::applyProfit(100.0, 'markup', 0.20), 4), 120.0, 'T08 Markup 20% dari biaya 100 = 120');
assertEq(round(MpePricingEngine::applyProfit(100.0, 'margin', 0.20), 4), 125.0, 'T08 Margin 20% dari biaya 100 = 125');

// T08-2: Proyeksi majemuk Rp 100.000.000, 12% nominal/thn, bulanan, 12 bulan = Rp 112.682.503
$esc = MpePricingEngine::calculateEscalation(100_000_000, 0.12, 12, 12);
assertEq($esc['projectedTotalIdr'], 112_682_503, 'T08 Eskalasi Rp100jt 12%/thn 12 bln = Rp112.682.503');

// T08-3: Bunga 0 & bulan 0 menghasilkan P
$escZero = MpePricingEngine::calculateEscalation(100_000_000, 0.0, 12, 12);
assertEq($escZero['projectedTotalIdr'], 100_000_000, 'T08 Eskalasi bunga 0% = P');

// T08-4: Termin amortisasi saldo menurun + rekonsiliasi saldo akhir 0
$term = MpePricingEngine::calculateReducingBalanceTermin(100_000_000, 30.0, 0.12, 6);
assertEq($term['dpIdr'], 30_000_000, 'T08 Termin DP 30% = Rp30.000.000');
assertEq($term['schedule'][5]['endingBalanceIdr'], 0, 'T08 Saldo akhir bulan ke-6 tepat 0');
$sumPrincipal = array_sum(array_column($term['schedule'], 'principalIdr'));
assertEq($sumPrincipal, 70_000_000, 'T08 Jumlah pokok seluruh termin = sisa pokok Rp70.000.000');

// T07 & T09: Respons publik tidak boleh mengandung biaya pokok/overhead/margin privat
$rules = require __DIR__ . '/../../server_private/pricing_rules.example.php';
$quote = MpePricingEngine::calculatePublicQuote([
    'productId' => 'bain-marie',
    'materialId' => 'ss304',
    'finishId' => 'hairline',
    'thicknessMm' => 1.2,
    'lengthMm' => 1500,
    'widthMm' => 700,
    'heightMm' => 850,
    'qty' => 1,
], $rules, strtotime('2026-12-25T06:00:00Z'));

assertEq($quote['ok'], true, 'T07 Kuotasi Bain Marie 1500x700x850 valid');
$jsonQuote = json_encode($quote);
foreach (['usdPerKgCost', 'overheadRate', 'profitRate', 'profitMode', 'adminUsers'] as $forbidden) {
    assertEq(str_contains((string) $jsonQuote, $forbidden), false, "T09 Nol kebocoran field internal: {$forbidden}");
}

echo "Semua pengujian PHP Fase F4 lulus.\n";
