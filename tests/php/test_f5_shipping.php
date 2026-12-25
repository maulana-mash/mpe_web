<?php
declare(strict_types=1);

require_once __DIR__ . '/../../server_private/ShippingCalculator.php';

function assertShip(bool $cond, string $label): void
{
    if (!$cond) {
        fwrite(STDERR, "[FAIL] {$label}\n");
        exit(1);
    }
    echo "[PASS] {$label}\n";
}

// T10: 1 unit vs 100 unit ke tujuan sama (16 km)
$one = MpeShippingCalculator::analyzeShipment([
    'lengthMm' => 1500, 'widthMm' => 700, 'heightMm' => 850,
    'unitPhysicalMassKg' => 60, 'qty' => 1, 'woodenCrate' => true, 'distanceKm' => 16,
]);
$hundred = MpeShippingCalculator::analyzeShipment([
    'lengthMm' => 1500, 'widthMm' => 700, 'heightMm' => 850,
    'unitPhysicalMassKg' => 60, 'qty' => 100, 'woodenCrate' => true, 'distanceKm' => 16,
]);

assertShip($one['ok'] === true && $one['fleetPlan']['available'] === true && $one['fleetPlan']['trips'] === 1, 'T10: 1 unit = 1 rit armada');
assertShip($hundred['ok'] === true && $hundred['fleetPlan']['requiresSpecialQuote'] === true && $hundred['fleetPlan']['trips'] > 5, 'T10: 100 unit = penawaran angkutan khusus (> 5 rit)');

// Data tidak lengkap -> needs_confirmation
$missing = MpeShippingCalculator::analyzeShipment(['lengthMm' => 0, 'widthMm' => 700, 'heightMm' => 850, 'unitPhysicalMassKg' => 0, 'qty' => 1]);
assertShip($missing['ok'] === false && $missing['status'] === 'needs_confirmation', 'Data belum lengkap -> Ongkir perlu dikonfirmasi');

echo "Semua pengujian PHP Fase F5 lulus.\n";
