<?php
declare(strict_types=1);

/**
 * Mesin Perhitungan Kemasan, Koli, Kapasitas Armada (Rit), dan Validasi Tarif Kirim (Fase F5: T10).
 * Memisahkan tegas mode 'demo', 'sandbox', dan 'production'.
 */
final class MpeShippingCalculator
{
    // Kapasitas fisik kendaraan operasional MPE (Pick-up L300 & Engkel Box/Bak)
    private const FLEET_VEHICLES = [
        'pickup' => ['label' => 'Pick-up MPE (Maks 800 kg / 3,2 m3)', 'maxKg' => 800.0, 'maxM3' => 3.2, 'maxSideCm' => 240.0, 'baseIdr' => 175000, 'perKmIdr' => 8500],
        'engkel' => ['label' => 'Truk Engkel (Maks 2.200 kg / 8,5 m3)', 'maxKg' => 2200.0, 'maxM3' => 8.5, 'maxSideCm' => 340.0, 'baseIdr' => 340000, 'perKmIdr' => 11500],
        'cdd' => ['label' => 'Truk CDD (Maks 4.500 kg / 16,0 m3)', 'maxKg' => 4500.0, 'maxM3' => 16.0, 'maxSideCm' => 440.0, 'baseIdr' => 560000, 'perKmIdr' => 15000],
    ];

    /**
     * Hitung rincian kemasan per koli (cm & gram) dan kapasitas rit armada (1 vs 100 unit: T10).
     */
    public static function analyzeShipment(array $spec): array
    {
        $lengthMm = (float) ($spec['lengthMm'] ?? 0);
        $widthMm = (float) ($spec['widthMm'] ?? 0);
        $heightMm = (float) ($spec['heightMm'] ?? 0);
        $unitPhysicalKg = (float) ($spec['unitPhysicalMassKg'] ?? 0);
        $qty = max(1, (int) ($spec['qty'] ?? 1));
        $woodenCrate = !empty($spec['woodenCrate']);
        $distanceKm = isset($spec['distanceKm']) ? (float) $spec['distanceKm'] : null;

        if ($lengthMm <= 0 || $widthMm <= 0 || $heightMm <= 0 || $unitPhysicalKg <= 0) {
            return [
                'ok' => false,
                'status' => 'needs_confirmation',
                'message' => 'Ongkir perlu dikonfirmasi: data dimensi atau berat barang belum lengkap.',
            ];
        }

        // Tambahan bantalan kemasan per koli: +4 cm karton/foam atau +8 cm peti kayu
        $padCm = $woodenCrate ? 8.0 : 4.0;
        $koliLengthCm = ceil(($lengthMm / 10.0) + $padCm);
        $koliWidthCm = ceil(($widthMm / 10.0) + $padCm);
        $koliHeightCm = ceil(($heightMm / 10.0) + $padCm);
        $maxSideCm = max($koliLengthCm, $koliWidthCm, $koliHeightCm);

        // Berat peti kayu per koli (~12% berat atau min 4 kg jika peti kayu aktif)
        $cratePerUnitKg = $woodenCrate ? max(4.0, round($unitPhysicalKg * 0.12, 2)) : round($unitPhysicalKg * 0.03, 2);
        $unitShipKg = round($unitPhysicalKg + $cratePerUnitKg, 2);
        $totalActualKg = round($unitShipKg * $qty, 2);
        $totalWeightGram = (int) max(1000, round($totalActualKg * 1000.0));

        // Volume per koli (m3) dan total volume
        $koliVolumeM3 = ($koliLengthCm * $koliWidthCm * $koliHeightCm) / 1_000_000.0;
        $totalVolumeM3 = round($koliVolumeM3 * $qty, 3);

        // Berat volumetrik dihitung sekali per standar layanan (tidak ganda)
        $volRegulerKg = round((($koliLengthCm * $koliWidthCm * $koliHeightCm) / 6000.0) * $qty, 2);
        $volCargoKg = round((($koliLengthCm * $koliWidthCm * $koliHeightCm) / 4000.0) * $qty, 2);
        $chargeableRegKg = (int) ceil(max($totalActualKg, $volRegulerKg));
        $chargeableCargoKg = (int) ceil(max($totalActualKg, $volCargoKg, 10.0));

        $regularEligible = ($chargeableRegKg <= 10 && $maxSideCm <= 100 && $qty <= 5);
        $cargoEligible = ($chargeableCargoKg <= 250 && $maxSideCm <= 220 && $qty <= 10);

        // Evaluasi armada & jumlah rit berdasarkan kapasitas berat dan volume (T10: 1 vs 100 unit!)
        $fleetPlan = self::planFleetTrips($totalActualKg, $totalVolumeM3, $maxSideCm, $distanceKm);

        return [
            'ok' => true,
            'koliCount' => $qty,
            'koliDimensionsCm' => ['length' => $koliLengthCm, 'width' => $koliWidthCm, 'height' => $koliHeightCm],
            'maxSideCm' => $maxSideCm,
            'totalActualKg' => $totalActualKg,
            'totalWeightGram' => $totalWeightGram,
            'totalVolumeM3' => $totalVolumeM3,
            'volRegulerKg' => $volRegulerKg,
            'volCargoKg' => $volCargoKg,
            'chargeableRegKg' => $chargeableRegKg,
            'chargeableCargoKg' => $chargeableCargoKg,
            'regularEligible' => $regularEligible,
            'cargoEligible' => $cargoEligible,
            'fleetPlan' => $fleetPlan,
        ];
    }

    private static function planFleetTrips(float $totalKg, float $totalM3, float $maxSideCm, ?float $distanceKm): array
    {
        if ($distanceKm === null || $distanceKm > 380.0) {
            return [
                'available' => false,
                'requiresSpecialQuote' => ($totalKg > 250.0 || $totalM3 > 4.0 || $maxSideCm > 220.0),
                'trips' => 0,
                'vehicle' => null,
                'estimatedCostIdr' => null,
                'note' => 'Di luar jangkauan armada internal langsung; gunakan kargo atau penawaran angkutan khusus proyek.',
            ];
        }

        // Pilih kendaraan paling efisien yang muat dimensi sisi terpanjang
        $selectedKey = null;
        $bestCost = PHP_INT_MAX;
        $bestTrips = 0;

        foreach (self::FLEET_VEHICLES as $key => $v) {
            if ($maxSideCm > $v['maxSideCm']) {
                continue;
            }
            $tripsByWeight = (int) ceil($totalKg / $v['maxKg']);
            $tripsByVol = (int) ceil($totalM3 / $v['maxM3']);
            $trips = max(1, $tripsByWeight, $tripsByVol);
            $costPerTrip = (int) round($v['baseIdr'] + ($distanceKm * $v['perKmIdr']));
            $totalCost = $costPerTrip * $trips;

            if ($totalCost < $bestCost) {
                $bestCost = $totalCost;
                $bestTrips = $trips;
                $selectedKey = $key;
            }
        }

        if ($selectedKey === null) {
            return [
                'available' => false,
                'requiresSpecialQuote' => true,
                'trips' => 0,
                'vehicle' => null,
                'estimatedCostIdr' => null,
                'note' => 'Dimensi melebihi batas kendaraan standar (> 440 cm); wajib penawaran angkutan khusus proyek.',
            ];
        }

        // Bila butuh > 5 rit (mis. 100 unit besar), arahkan ke penawaran angkutan khusus proyek agar transparan
        if ($bestTrips > 5) {
            return [
                'available' => false,
                'requiresSpecialQuote' => true,
                'trips' => $bestTrips,
                'vehicle' => self::FLEET_VEHICLES[$selectedKey]['label'],
                'estimatedCostIdr' => null,
                'note' => "Kebutuhan angkut mencapai {$bestTrips} rit (" . self::FLEET_VEHICLES[$selectedKey]['label'] . '). Ongkir perlu dikonfirmasi sebagai angkutan proyek/truk khusus.',
            ];
        }

        return [
            'available' => true,
            'requiresSpecialQuote' => false,
            'trips' => $bestTrips,
            'vehicle' => self::FLEET_VEHICLES[$selectedKey]['label'],
            'estimatedCostIdr' => $bestCost,
            'note' => "Estimasi {$bestTrips} rit menggunakan " . self::FLEET_VEHICLES[$selectedKey]['label'] . '.',
        ];
    }

    /**
     * Hasilkan tanda tangan validasi layanan terpilih + masa berlaku (30 menit) untuk diverifikasi saat submit penawaran.
     */
    public static function signSelectedService(array $service, string $secretSalt, int $ttlSeconds = 1800): array
    {
        $expiresAt = time() + $ttlSeconds;
        $payload = ($service['id'] ?? '') . '|' . (int) ($service['costIdr'] ?? -1) . '|' . $expiresAt;
        return [
            'expiresAtUtc' => gmdate('c', $expiresAt),
            'expiresAtUnix' => $expiresAt,
            'quoteToken' => hash_hmac('sha256', $payload, $secretSalt),
        ];
    }
}
