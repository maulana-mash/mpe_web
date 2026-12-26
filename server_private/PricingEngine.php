<?php
declare(strict_types=1);

/**
 * Mesin Harga Resmi Server-Side CV. Mentari Pagi Engineering (PHP >= 8.1: F4 + Paket R4).
 * Diselaraskan penuh dengan R1c (DP 100% = 0 bunga/cicilan, validasi ketat, rekonsiliasi rupiah),
 * R1d (tebal bilah Blade tunggal tanpa lantai diam-diam 4 mm), dan R2 (ketebalan per produk & mildSteel powder coat).
 */
final class MpePricingEngine
{
    /** @var array<string, list<string>> */
    private const MATERIAL_FINISH_PAIRS = [
        'ss304' => ['hairline', 'mirror-chrome', 'satin'],
        'ss201' => ['hairline', 'mirror-chrome', 'satin'],
        'mildSteel' => ['powder-coat-blue', 'powder-coat-charcoal'],
        'skd11' => ['machined-gunmetal', 'mirror-chrome', 'hairline'],
    ];

    /** @var array<string, list<float>> */
    private const PRODUCT_ALLOWED_THICKNESS = [
        'bain-marie' => [1.0, 1.2, 1.5, 2.0],
        'bak-urai-tembakau' => [1.5, 2.0, 3.0],
        'custom-machine' => [1.5, 2.0, 3.0, 4.0],
        'drinking-outlet' => [1.2, 1.5, 2.0],
        'ducting' => [1.0, 1.2, 1.5, 2.0],
    ];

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

    public static function calculateReducingBalanceTermin(int $principalIdr, float $dpPercent, float $annualRateDecimal, int $months): array
    {
        if ($principalIdr < 0 || $dpPercent < 0 || $dpPercent > 100 || $annualRateDecimal < 0 || $months < 1) {
            throw new InvalidArgumentException('Parameter simulasi termin tidak valid.');
        }

        $dpIdr = ($dpPercent >= 100.0) ? $principalIdr : (int) round($principalIdr * ($dpPercent / 100.0));
        $financedPrincipal = max(0, $principalIdr - $dpIdr);

        if ($financedPrincipal === 0) {
            return [
                'principalIdr' => $principalIdr,
                'dpPercent' => $dpPercent,
                'dpIdr' => $principalIdr,
                'financedPrincipalIdr' => 0,
                'months' => $months,
                'annualRateDecimal' => $annualRateDecimal,
                'monthlyPaymentIdr' => 0,
                'lastMonthPaymentIdr' => 0,
                'totalInterestIdr' => 0,
                'totalPayableIdr' => $principalIdr,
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

    public static function calculatePublicQuote(array $input, array $rules, ?int $nowTimestamp = null): array
    {
        $productId = (string) ($input['productId'] ?? '');
        $materialId = (string) ($input['materialId'] ?? '');
        $finishId = (string) ($input['finishId'] ?? '');
        $lengthMm = (float) ($input['lengthMm'] ?? 0);
        $widthMm = (float) ($input['widthMm'] ?? 0);
        $heightMm = (float) ($input['heightMm'] ?? 0);
        $qty = $input['qty'] ?? 0;

        if (!isset($rules['products'][$productId])) {
            return ['ok' => false, 'code' => 'INVALID_PRODUCT', 'error' => 'Produk tidak dikenal.'];
        }
        $prod = $rules['products'][$productId];
        $lim = $prod['limits'];
        $isBlade = ($prod['geometry'] === 'blade-plate');
        $thicknessMm = $isBlade ? $heightMm : (float) ($input['thicknessMm'] ?? 0);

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

        if (!$isBlade) {
            $allowedThicks = self::PRODUCT_ALLOWED_THICKNESS[$productId] ?? [1.0, 1.2, 1.5, 2.0];
            if (!in_array($thicknessMm, $allowedThicks, true)) {
                return ['ok' => false, 'code' => 'INVALID_THICKNESS', 'error' => 'Ketebalan pelat tidak disetujui untuk produk ini.'];
            }
        }
        if (!isset($rules['materials'][$materialId])) {
            return ['ok' => false, 'code' => 'INVALID_MATERIAL', 'error' => 'Material tidak dikenal.'];
        }
        $allowedFin = self::MATERIAL_FINISH_PAIRS[$materialId] ?? [];
        if (!in_array($finishId, $allowedFin, true)) {
            return ['ok' => false, 'code' => 'INVALID_FINISH_COMBO', 'error' => 'Kombinasi material dan finishing tidak disetujui.'];
        }

        // Validasi ketat parameter pembayaran bila mode bukan 'current' (P02)
        $payMode = (string) ($input['paymentMode'] ?? 'current');
        if (!in_array($payMode, ['current', 'escalation', 'termin'], true)) {
            return ['ok' => false, 'code' => 'INVALID_PAYMENT_MODE', 'error' => 'Skema pembayaran tidak dikenal.'];
        }
        if ($payMode !== 'current') {
            $ratePct = $input['annualRatePercent'] ?? null;
            $monthsRaw = $input['months'] ?? null;
            $dpPct = $input['dpPercent'] ?? 30;
            if (!is_numeric($ratePct) || (float) $ratePct < 0 || (float) $ratePct > 40) {
                return ['ok' => false, 'code' => 'INVALID_PAYMENT_RATE', 'error' => 'Tingkat tahunan harus antara 0% sampai 40%.'];
            }
            if (!is_numeric($monthsRaw) || (int) $monthsRaw != $monthsRaw || (int) $monthsRaw < 1 || (int) $monthsRaw > 36) {
                return ['ok' => false, 'code' => 'INVALID_PAYMENT_MONTHS', 'error' => 'Durasi bulan harus bilangan bulat 1 sampai 36.'];
            }
            if ($payMode === 'termin' && (!is_numeric($dpPct) || (float) $dpPct < 10 || (float) $dpPct > 100)) {
                return ['ok' => false, 'code' => 'INVALID_PAYMENT_DP', 'error' => 'DP harus antara 10% sampai 100%.'];
            }
        }

        $now = $nowTimestamp ?? time();
        $fx = $rules['fxPolicy'];
        $cachedTs = strtotime((string) ($fx['cachedAtUtc'] ?? '')) ?: 0;
        $ageHours = ($now - $cachedTs) / 3600.0;
        $isFxStale = $ageHours > (float) ($fx['maxCacheAgeHours'] ?? 24);
        $usdToIdr = (float) ($fx['cachedUsdIdr'] ?? $fx['fallbackUsdIdr'] ?? 16000);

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
            $scrap
        );

        $materialCostUsd = $purchasedMassKg * (float) $mat['usdPerKgCost'];
        $fabCostUsd = $surfaceM2 * (float) $mat['fabUsdPerM2Cost'];
        $finCostUsd = $surfaceM2 * (float) ($rules['finishesUsdPerM2Cost'][$finishId] ?? 0.0);
        $setupPerUnitUsd = (float) $prod['setupUsd'] / max(1, min($qtyInt, 6));
        $hardwareCostUsd = (float) $prod['hardwareUsd'];
        $directUnitCostUsd = $materialCostUsd + $fabCostUsd + $finCostUsd + $setupPerUnitUsd + $hardwareCostUsd;
        $fullUnitCostUsd = $directUnitCostUsd * (1.0 + (float) ($rules['overheadRate'] ?? 0.08));

        $unitSellUsdBeforeDisc = self::applyProfit($fullUnitCostUsd, (string) $rules['profitMode'], (float) $rules['profitRate']);

        $discRate = 0.0;
        foreach ((array) ($rules['volumeDiscounts'] ?? []) as $tier) {
            if ($qtyInt >= $tier['minQty'] && $qtyInt <= $tier['maxQty']) {
                $discRate = (float) $tier['rate'];
                break;
            }
        }

        $unitSellIdr = (int) round($unitSellUsdBeforeDisc * (1.0 - $discRate) * $usdToIdr);
        $subtotalIdr = $unitSellIdr * $qtyInt;

        $paymentResult = ['mode' => 'current', 'finalGoodsIdr' => $subtotalIdr];
        if ($payMode === 'escalation') {
            $esc = self::calculateEscalation(
                $subtotalIdr,
                ((float) $input['annualRatePercent']) / 100.0,
                (int) $input['months'],
                12
            );
            $paymentResult = array_merge(['mode' => 'escalation'], $esc, ['finalGoodsIdr' => $esc['projectedTotalIdr']]);
        } elseif ($payMode === 'termin') {
            $term = self::calculateReducingBalanceTermin(
                $subtotalIdr,
                (float) $input['dpPercent'],
                ((float) $input['annualRatePercent']) / 100.0,
                (int) $input['months']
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

    /** @return array{0: float, 1: float, 2: float} */
    private static function computeWeights(
        string $geometry,
        float $L,
        float $W,
        float $H,
        float $t,
        float $density,
        float $scrap
    ): array {
        if ($geometry === 'blade-plate') {
            // M03: Tebal akhir bilah = H secara langsung tanpa lantai diam-diam 4 mm
            $surface = $L * $W * 2.0;
            $phys = max(0.05, $L * $W * $H * $density);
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
