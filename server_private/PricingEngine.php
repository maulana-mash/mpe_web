<?php
declare(strict_types=1);

/**
 * Mesin Harga Resmi Server-Side CV. Mentari Pagi Engineering (PHP >= 8.1).
 * Sumber kebenaran harga, pemisahan berat beli vs fisik, markup vs margin (T08),
 * proyeksi majemuk A = P(1+r/n)^(n*b/12), dan jadwal termin amortisasi saldo menurun.
 */
final class MpePricingEngine
{
    /** @var array<string, list<string>> */
    private const MATERIAL_FINISH_PAIRS = [
        'ss304' => ['hairline', 'mirror-chrome', 'satin'],
        'ss201' => ['hairline', 'mirror-chrome', 'satin'],
        'mildSteel' => ['powder-coat-blue', 'powder-coat-charcoal', 'satin'],
        'skd11' => ['machined-gunmetal', 'mirror-chrome', 'hairline'],
    ];

    /** @var list<float> */
    private const ALLOWED_THICKNESS = [1.0, 1.2, 1.5, 2.0, 3.0, 4.0, 6.0];

    public static function applyProfit(float $cost, string $mode, float $rate): float
    {
        if ($cost < 0 || $rate < 0) {
            throw new InvalidArgumentException('Biaya dan rasio profit tidak boleh negatif.');
        }
        if ($mode === 'markup') {
            return $cost * (1.0 + $rate);
        }
        if ($mode === 'margin') {
            if ($rate >= 1.0) {
                throw new InvalidArgumentException('Target margin kotor harus memenuhi 0 <= m < 1.');
            }
            return $cost / (1.0 - $rate);
        }
        throw new InvalidArgumentException('Mode profit tidak valid (harus markup atau margin).');
    }

    /**
     * Proyeksi majemuk opsional: A = P * (1 + r/n)^(n * b/12).
     * r = desimal per tahun, n = frekuensi penggandaan/tahun (> 0), b = durasi bulan (>= 0).
     */
    public static function calculateEscalation(int $principalIdr, float $annualRateDecimal, int $months, int $compoundsPerYear = 12): array
    {
        if ($principalIdr < 0 || $annualRateDecimal < 0 || $months < 0 || $compoundsPerYear <= 0) {
            throw new InvalidArgumentException('Parameter proyeksi majemuk tidak valid.');
        }
        if ($annualRateDecimal === 0.0 || $months === 0) {
            return [
                'principalIdr' => $principalIdr,
                'projectedTotalIdr' => $principalIdr,
                'deltaIdr' => 0,
                'annualRateDecimal' => $annualRateDecimal,
                'months' => $months,
                'compoundsPerYear' => $compoundsPerYear,
            ];
        }
        $factor = pow(1.0 + ($annualRateDecimal / $compoundsPerYear), $compoundsPerYear * ($months / 12.0));
        $projected = (int) round($principalIdr * $factor);
        return [
            'principalIdr' => $principalIdr,
            'projectedTotalIdr' => $projected,
            'deltaIdr' => $projected - $principalIdr,
            'annualRateDecimal' => $annualRateDecimal,
            'months' => $months,
            'compoundsPerYear' => $compoundsPerYear,
        ];
    }

    /**
     * Jadwal termin amortisasi saldo menurun (bukan bunga majemuk penuh dibagi rata!).
     * Selisih pembulatan rupiah direkonsiliasi tepat pada angsuran terakhir agar total pokok = sisa pokok.
     */
    public static function calculateReducingBalanceTermin(int $principalIdr, float $dpPercent, float $annualRateDecimal, int $months): array
    {
        if ($principalIdr < 0 || $dpPercent < 0 || $dpPercent > 100 || $annualRateDecimal < 0 || $months < 1) {
            throw new InvalidArgumentException('Parameter simulasi termin tidak valid.');
        }

        $dpIdr = (int) round($principalIdr * ($dpPercent / 100.0));
        $financedPrincipal = max(0, $principalIdr - $dpIdr);

        if ($financedPrincipal === 0) {
            return [
                'principalIdr' => $principalIdr,
                'dpPercent' => $dpPercent,
                'dpIdr' => $dpIdr,
                'financedPrincipalIdr' => 0,
                'months' => $months,
                'annualRateDecimal' => $annualRateDecimal,
                'monthlyPaymentIdr' => 0,
                'totalInterestIdr' => 0,
                'totalPayableIdr' => $dpIdr,
                'schedule' => [],
            ];
        }

        $monthlyRate = $annualRateDecimal / 12.0;
        $schedule = [];
        $remaining = $financedPrincipal;
        $totalInterest = 0;
        $totalInstallments = 0;

        if ($monthlyRate === 0.0) {
            $baseInstallment = (int) floor($financedPrincipal / $months);
            for ($m = 1; $m <= $months; $m++) {
                $principalPart = ($m === $months) ? $remaining : $baseInstallment;
                $remaining -= $principalPart;
                $totalInstallments += $principalPart;
                $schedule[] = [
                    'month' => $m,
                    'paymentIdr' => $principalPart,
                    'principalIdr' => $principalPart,
                    'interestIdr' => 0,
                    'endingBalanceIdr' => $remaining,
                ];
            }
        } else {
            $pow = pow(1.0 + $monthlyRate, $months);
            $exactPayment = $financedPrincipal * (($monthlyRate * $pow) / ($pow - 1.0));
            $roundedPayment = (int) round($exactPayment);

            for ($m = 1; $m <= $months; $m++) {
                $interestPart = (int) round($remaining * $monthlyRate);
                if ($m === $months) {
                    $principalPart = $remaining;
                    $payment = $principalPart + $interestPart;
                } else {
                    $principalPart = max(0, min($remaining, $roundedPayment - $interestPart));
                    $payment = $principalPart + $interestPart;
                }
                $remaining -= $principalPart;
                $totalInterest += $interestPart;
                $totalInstallments += $payment;
                $schedule[] = [
                    'month' => $m,
                    'paymentIdr' => $payment,
                    'principalIdr' => $principalPart,
                    'interestIdr' => $interestPart,
                    'endingBalanceIdr' => $remaining,
                ];
            }
        }

        return [
            'principalIdr' => $principalIdr,
            'dpPercent' => $dpPercent,
            'dpIdr' => $dpIdr,
            'financedPrincipalIdr' => $financedPrincipal,
            'months' => $months,
            'annualRateDecimal' => $annualRateDecimal,
            'monthlyPaymentIdr' => $schedule[0]['paymentIdr'] ?? 0,
            'lastMonthPaymentIdr' => $schedule[count($schedule) - 1]['paymentIdr'] ?? 0,
            'totalInterestIdr' => $totalInterest,
            'totalPayableIdr' => $dpIdr + $totalInstallments,
            'schedule' => $schedule,
        ];
    }

    /**
     * Hitung estimasi harga publik tervalidasi. Mengembalikan HANYA field publik (nol biaya pokok/margin!).
     */
    public static function calculatePublicQuote(array $input, array $rules, ?int $nowTimestamp = null): array
    {
        $productId = (string) ($input['productId'] ?? '');
        $materialId = (string) ($input['materialId'] ?? '');
        $finishId = (string) ($input['finishId'] ?? '');
        $thicknessMm = (float) ($input['thicknessMm'] ?? 0);
        $lengthMm = (float) ($input['lengthMm'] ?? 0);
        $widthMm = (float) ($input['widthMm'] ?? 0);
        $heightMm = (float) ($input['heightMm'] ?? 0);
        $qty = $input['qty'] ?? 0;

        if (!isset($rules['products'][$productId])) {
            return ['ok' => false, 'code' => 'INVALID_PRODUCT', 'error' => 'Produk tidak dikenal.'];
        }
        $prod = $rules['products'][$productId];
        $lim = $prod['limits'];

        if ($lengthMm < $lim['length'][0] || $lengthMm > $lim['length'][1] ||
            $widthMm < $lim['width'][0] || $widthMm > $lim['width'][1] ||
            $heightMm < $lim['height'][0] || $heightMm > $lim['height'][1]) {
            return ['ok' => false, 'code' => 'OUT_OF_RANGE', 'error' => 'Dimensi di luar batas standar; gunakan jalur konsultasi khusus.'];
        }

        if (!is_int($qty) && !(is_numeric($qty) && (int) $qty == $qty)) {
            return ['ok' => false, 'code' => 'INVALID_QTY', 'error' => 'Jumlah unit harus bilangan bulat positif.'];
        }
        $qtyInt = (int) $qty;
        if ($qtyInt < 1 || $qtyInt > 500) {
            return ['ok' => false, 'code' => 'INVALID_QTY', 'error' => 'Jumlah unit harus antara 1 sampai 500.'];
        }

        if (!in_array($thicknessMm, self::ALLOWED_THICKNESS, true)) {
            return ['ok' => false, 'code' => 'INVALID_THICKNESS', 'error' => 'Ketebalan pelat tidak valid.'];
        }
        if (!isset($rules['materials'][$materialId])) {
            return ['ok' => false, 'code' => 'INVALID_MATERIAL', 'error' => 'Material tidak dikenal.'];
        }
        $allowedFin = self::MATERIAL_FINISH_PAIRS[$materialId] ?? [];
        if (!in_array($finishId, $allowedFin, true)) {
            return ['ok' => false, 'code' => 'INVALID_FINISH_COMBO', 'error' => 'Kombinasi material dan finishing tidak disetujui.'];
        }

        // Cek status usia kurs USD/IDR
        $now = $nowTimestamp ?? time();
        $fx = $rules['fxPolicy'];
        $cachedTs = strtotime((string) ($fx['cachedAtUtc'] ?? '')) ?: 0;
        $ageHours = ($now - $cachedTs) / 3600.0;
        $isFxStale = $ageHours > (float) ($fx['maxCacheAgeHours'] ?? 24);
        $usdToIdr = (float) ($fx['cachedUsdIdr'] ?? $fx['fallbackUsdIdr'] ?? 16000);

        // Pisahkan berat fisik barang jadi (untuk kirim) dari berat bahan beli (dengan susut potong)
        $mat = $rules['materials'][$materialId];
        $L = $lengthMm / 1000.0;
        $W = $widthMm / 1000.0;
        $H = $heightMm / 1000.0;
        $t = $thicknessMm / 1000.0;
        $scrap = (float) ($rules['scrapFactor'] ?? 1.15);

        [$surfaceM2, $physicalMassKg, $purchasedMassKg] = self::computeWeights(
            $prod['geometry'],
            $L,
            $W,
            $H,
            $t,
            (float) $mat['density'],
            $scrap,
            $thicknessMm,
            $heightMm
        );

        // Biaya internal privat (TIDAK PERNAH dikembalikan ke respons pelanggan!)
        $materialCostUsd = $purchasedMassKg * (float) $mat['usdPerKgCost'];
        $fabCostUsd = $surfaceM2 * (float) $mat['fabUsdPerM2Cost'];
        $finCostUsd = $surfaceM2 * (float) ($rules['finishesUsdPerM2Cost'][$finishId] ?? 0.0);
        $setupPerUnitUsd = (float) $prod['setupUsd'] / max(1, min($qtyInt, 6));
        $hardwareCostUsd = (float) $prod['hardwareUsd'];
        $directUnitCostUsd = $materialCostUsd + $fabCostUsd + $finCostUsd + $setupPerUnitUsd + $hardwareCostUsd;
        $fullUnitCostUsd = $directUnitCostUsd * (1.0 + (float) ($rules['overheadRate'] ?? 0.08));

        // Terapkan kebijakan profit tunggal (markup ATAU margin, tidak ganda)
        $unitSellUsdBeforeDisc = self::applyProfit($fullUnitCostUsd, (string) $rules['profitMode'], (float) $rules['profitRate']);

        // Terapkan diskon borongan resmi
        $discRate = 0.0;
        foreach ((array) ($rules['volumeDiscounts'] ?? []) as $tier) {
            if ($qtyInt >= $tier['minQty'] && $qtyInt <= $tier['maxQty']) {
                $discRate = (float) $tier['rate'];
                break;
            }
        }

        $unitSellIdr = (int) round($unitSellUsdBeforeDisc * (1.0 - $discRate) * $usdToIdr);
        $subtotalIdr = $unitSellIdr * $qtyInt;

        // Opsi pembayaran (hanya salah satu: current, escalation, atau termin: tidak digabung otomatis)
        $payMode = (string) ($input['paymentMode'] ?? 'current');
        $paymentResult = ['mode' => 'current', 'finalGoodsIdr' => $subtotalIdr];
        if ($payMode === 'escalation') {
            $esc = self::calculateEscalation(
                $subtotalIdr,
                max(0.0, min(0.40, ((float) ($input['annualRatePercent'] ?? 0)) / 100.0)),
                max(0, min(36, (int) ($input['months'] ?? 0))),
                12
            );
            $paymentResult = array_merge(['mode' => 'escalation'], $esc, ['finalGoodsIdr' => $esc['projectedTotalIdr']]);
        } elseif ($payMode === 'termin') {
            $term = self::calculateReducingBalanceTermin(
                $subtotalIdr,
                max(0.0, min(100.0, (float) ($input['dpPercent'] ?? 30))),
                max(0.0, min(0.40, ((float) ($input['annualRatePercent'] ?? 0)) / 100.0)),
                max(1, min(36, (int) ($input['months'] ?? 6)))
            );
            $paymentResult = array_merge(['mode' => 'termin'], $term, ['finalGoodsIdr' => $term['totalPayableIdr']]);
        }

        return [
            'ok' => true,
            'rulesVersion' => (string) $rules['version'],
            'isSimulation' => empty($rules['isProductionApproved']),
            'requiresConsultation' => !empty($prod['requiresConsultation']),
            'currency' => 'IDR',
            'taxNote' => (string) ($rules['taxNote'] ?? ''),
            'fx' => [
                'usdToIdr' => (int) round($usdToIdr),
                'cachedAtUtc' => (string) ($fx['cachedAtUtc'] ?? ''),
                'isStale' => $isFxStale,
                'statusLabel' => $isFxStale
                    ? 'Kurs acuan melewati batas usia cache; gunakan penawaran manual sales.'
                    : (string) ($fx['sourceLabel'] ?? 'Kurs Acuan Server'),
            ],
            'publicSpec' => [
                'productId' => $productId,
                'lengthMm' => $lengthMm,
                'widthMm' => $widthMm,
                'heightMm' => $heightMm,
                'thicknessMm' => $thicknessMm,
                'materialId' => $materialId,
                'finishId' => $finishId,
                'qty' => $qtyInt,
                'surfaceAreaM2' => round($surfaceM2, 2),
                'physicalUnitMassKg' => round($physicalMassKg, 2),
                'physicalTotalMassKg' => round($physicalMassKg * $qtyInt, 2),
            ],
            'publicPricing' => [
                'unitSellIdr' => $unitSellIdr,
                'subtotalIdr' => $subtotalIdr,
                'volumeDiscountPercent' => round($discRate * 100, 1),
                'payment' => $paymentResult,
            ],
        ];
    }

    /** @return array{0: float, 1: float, 2: float} [surfaceM2, physicalUnitMassKg, purchasedUnitMassKg] */
    private static function computeWeights(
        string $geometry,
        float $L,
        float $W,
        float $H,
        float $t,
        float $density,
        float $scrap,
        float $thicknessMm,
        float $heightMm
    ): array {
        if ($geometry === 'blade-plate') {
            $effT = max($thicknessMm, $heightMm) / 1000.0;
            $surface = $L * $W * 2.0;
            $phys = max(0.15, $L * $W * $effT * $density);
            $purch = $phys * $scrap;
            return [$surface, $phys, $purch];
        }
        $frameKg = 0.0;
        $surface = 0.0;
        switch ($geometry) {
            case 'duct-channel':
                $surface = 2.0 * ($W + $H) * $L * 1.1;
                $frameKg = ($W + $H) * 2.2;
                break;
            case 'open-box':
                $surface = ($L * $W * 2.15) + 2.0 * ($L + $W) * ($H * 0.55);
                $frameKg = ($L + $W + $H) * 3.8;
                break;
            case 'trough-bin':
                $surface = ($L * $W * 1.15) + 2.0 * ($L + $W) * ($H * 0.72);
                $frameKg = ($L + $W + $H) * 4.5;
                break;
            case 'outlet-station':
                $surface = ($L * $W * 1.6) + 2.0 * ($L + $W) * ($H * 0.78);
                $frameKg = ($L + $W + $H) * 3.2;
                break;
            default:
                $surface = ($L * $W * 2.0) + 2.0 * ($L + $W) * ($H * 0.85);
                $frameKg = ($L + $W + $H) * 14.5;
                break;
        }
        $platePhysKg = $surface * $t * $density;
        $platePurchKg = $platePhysKg * $scrap;
        return [$surface, max(1.5, $platePhysKg + $frameKg), max(1.5, $platePurchKg + $frameKg)];
    }
}
