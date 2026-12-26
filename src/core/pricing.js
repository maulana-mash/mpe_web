import { BORONGAN_TIERS, FINISHES, MATERIALS } from '../data/products.js';

export const DEFAULT_USD_IDR = 16200;
const SCRAP_NESTING_FACTOR = 1.15;

export const PAYMENT_LIMITS = {
  annualRatePercent: { min: 0, max: 40 },
  months: { min: 1, max: 36 },
  dpPercent: { min: 10, max: 100 },
  compoundsPerYear: 12,
};

/**
 * Hitung luas permukaan pelat (m²) dan berat aktual 1 unit (kg) berdasarkan model geometri produk.
 * M03: Untuk `blade-plate`, tebal akhir bilah (`heightMm`) dipakai langsung tanpa `Math.max(thicknessMm, heightMm)`
 * dan dibulatkan 4 desimal pada massa internal agar perubahan tebal 2/3/4 mm selalu presisi.
 */
export function calculateGeometryMass({ geometry, lengthMm, widthMm, heightMm, thicknessMm, materialId }) {
  const mat = MATERIALS[materialId] || MATERIALS.ss304;
  const L = lengthMm / 1000;
  const W = widthMm / 1000;
  const H = heightMm / 1000;
  const t = thicknessMm / 1000;

  let surfaceAreaM2 = 0;
  let structuralFrameKg = 0;

  switch (geometry) {
    case 'blade-plate': {
      const effectiveT = H; // Satu-satunya sumber tebal akhir bilah (M03, tanpa lantai diam-diam 4 mm)
      surfaceAreaM2 = L * W * 2;
      const volumeM3 = L * W * effectiveT * SCRAP_NESTING_FACTOR;
      const massKg = Math.max(0.05, volumeM3 * mat.densityKgPerM3);
      return {
        surfaceAreaM2: round4(surfaceAreaM2),
        unitMassKg: round4(massKg),
      };
    }
    case 'duct-channel': {
      surfaceAreaM2 = 2 * (W + H) * L * 1.1;
      structuralFrameKg = (W + H) * 2.2;
      break;
    }
    case 'open-box': {
      surfaceAreaM2 = L * W * 2.15 + 2 * (L + W) * (H * 0.55);
      structuralFrameKg = (L + W + H) * 3.8;
      break;
    }
    case 'trough-bin': {
      surfaceAreaM2 = L * W * 1.15 + 2 * (L + W) * (H * 0.72);
      structuralFrameKg = (L + W + H) * 4.5;
      break;
    }
    case 'outlet-station': {
      surfaceAreaM2 = L * W * 1.6 + 2 * (L + W) * (H * 0.78);
      structuralFrameKg = (L + W + H) * 3.2;
      break;
    }
    case 'machine-enclosure':
    default: {
      surfaceAreaM2 = L * W * 2.0 + 2 * (L + W) * (H * 0.85);
      structuralFrameKg = (L + W + H) * 14.5;
      break;
    }
  }

  const plateMassKg = surfaceAreaM2 * t * mat.densityKgPerM3 * SCRAP_NESTING_FACTOR;
  const totalUnitMassKg = Math.max(1.5, plateMassKg + structuralFrameKg);

  return {
    surfaceAreaM2: round2(surfaceAreaM2),
    unitMassKg: round2(totalUnitMassKg),
  };
}

export function getBoronganTier(qty) {
  return BORONGAN_TIERS.find((tier) => qty >= tier.minQty && qty <= tier.maxQty) || BORONGAN_TIERS[0];
}

export function calculateFabricationPrice({
  product,
  materialId,
  finishId,
  thicknessMm,
  lengthMm,
  widthMm,
  heightMm,
  qty,
  usdToIdr = DEFAULT_USD_IDR,
}) {
  const mat = MATERIALS[materialId] || MATERIALS[product.defaultMaterial];
  const fin = FINISHES[finishId] || FINISHES[product.defaultFinish] || FINISHES.hairline;

  const { surfaceAreaM2, unitMassKg } = calculateGeometryMass({
    geometry: product.geometry,
    lengthMm,
    widthMm,
    heightMm,
    thicknessMm: product.geometry === 'blade-plate' ? heightMm : thicknessMm,
    materialId: mat.id,
  });

  const materialUsd = unitMassKg * mat.usdPerKg;
  const fabricationUsd = surfaceAreaM2 * mat.fabricationUsdPerM2;
  const finishUsd = surfaceAreaM2 * (fin.usdPerM2Delta || 0);
  const setupPerUnitUsd = product.setupUsd / Math.max(1, Math.min(qty, 6));
  const hardwareUsd = product.hardwareUsd;

  const unitUsdBeforeDiscount = materialUsd + fabricationUsd + finishUsd + setupPerUnitUsd + hardwareUsd;
  const tier = getBoronganTier(qty);
  const unitUsdNet = unitUsdBeforeDiscount * (1 - tier.discount);
  const subtotalUsd = unitUsdNet * qty;

  const unitIdrNet = Math.round(unitUsdNet * usdToIdr);
  const subtotalIdr = Math.round(subtotalUsd * usdToIdr);
  const discountSavedIdr = Math.round(unitUsdBeforeDiscount * tier.discount * qty * usdToIdr);

  return {
    surfaceAreaM2: round2(surfaceAreaM2),
    unitMassKg: round2(unitMassKg),
    totalMassKg: round2(unitMassKg * qty),
    tier,
    finish: fin,
    breakdownUsd: {
      material: round2(materialUsd),
      fabrication: round2(fabricationUsd),
      finish: round2(finishUsd),
      setupPerUnit: round2(setupPerUnitUsd),
      hardware: round2(hardwareUsd),
    },
    unitUsd: round2(unitUsdNet),
    subtotalUsd: round2(subtotalUsd),
    unitIdr: unitIdrNet,
    subtotalIdr,
    discountSavedIdr,
    usdToIdr,
  };
}

function parsePaymentNumber(raw) {
  if (raw === '' || raw === null || raw === undefined) return { empty: true, value: NaN };
  if (typeof raw === 'number') return { empty: false, value: raw };
  const cleaned = String(raw).trim().replace(',', '.');
  if (!/^-?\d+(\.\d+)?$/.test(cleaned)) return { empty: false, value: NaN };
  return { empty: false, value: Number(cleaned) };
}

export function validatePaymentParams({ mode = 'current', annualRatePercent, months, dpPercent }) {
  if (mode === 'current') {
    return { isValid: true, errors: {}, parsed: { mode: 'current', annualRatePercent: 0, months: 0, dpPercent: 0 } };
  }
  if (mode !== 'escalation' && mode !== 'termin') {
    return { isValid: false, errors: { mode: 'Mode simulasi pembayaran tidak dikenal.' }, parsed: null };
  }

  const errors = {};
  const pRate = parsePaymentNumber(annualRatePercent);
  const pMonths = parsePaymentNumber(months);
  const pDp = mode === 'termin' ? parsePaymentNumber(dpPercent) : { empty: false, value: 0 };

  if (pRate.empty) {
    errors.annualRatePercent = `Tingkat/tahun wajib diisi (${PAYMENT_LIMITS.annualRatePercent.min} sampai ${PAYMENT_LIMITS.annualRatePercent.max}%).`;
  } else if (
    !Number.isFinite(pRate.value) ||
    pRate.value < PAYMENT_LIMITS.annualRatePercent.min ||
    pRate.value > PAYMENT_LIMITS.annualRatePercent.max
  ) {
    errors.annualRatePercent = `Tingkat/tahun harus antara ${PAYMENT_LIMITS.annualRatePercent.min}% sampai ${PAYMENT_LIMITS.annualRatePercent.max}%.`;
  }

  if (pMonths.empty) {
    errors.months = `Durasi bulan wajib diisi (bilangan bulat ${PAYMENT_LIMITS.months.min} sampai ${PAYMENT_LIMITS.months.max} bulan).`;
  } else if (
    !Number.isFinite(pMonths.value) ||
    !Number.isInteger(pMonths.value) ||
    pMonths.value < PAYMENT_LIMITS.months.min ||
    pMonths.value > PAYMENT_LIMITS.months.max
  ) {
    errors.months = `Durasi harus bilangan bulat antara ${PAYMENT_LIMITS.months.min} sampai ${PAYMENT_LIMITS.months.max} bulan.`;
  }

  if (mode === 'termin') {
    if (pDp.empty) {
      errors.dpPercent = `Uang muka / DP wajib diisi (${PAYMENT_LIMITS.dpPercent.min}% sampai ${PAYMENT_LIMITS.dpPercent.max}%).`;
    } else if (
      !Number.isFinite(pDp.value) ||
      pDp.value < PAYMENT_LIMITS.dpPercent.min ||
      pDp.value > PAYMENT_LIMITS.dpPercent.max
    ) {
      errors.dpPercent = `Uang muka / DP harus antara ${PAYMENT_LIMITS.dpPercent.min}% sampai ${PAYMENT_LIMITS.dpPercent.max}%.`;
    }
  }

  if (Object.keys(errors).length > 0) {
    return { isValid: false, errors, parsed: null };
  }

  return {
    isValid: true,
    errors: {},
    parsed: {
      mode,
      annualRatePercent: pRate.value,
      months: pMonths.value,
      dpPercent: mode === 'termin' ? pDp.value : 0,
    },
  };
}

export function calculateCompounding({
  principalIdr,
  annualRatePercent,
  months,
  compoundsPerYear = 12,
  mode = 'escalation',
  dpPercent = 30,
}) {
  const P = Math.max(0, Math.round(Number(principalIdr) || 0));
  const r = Math.max(0, Number(annualRatePercent) || 0) / 100;
  const m = Math.max(0, Math.trunc(Number(months) || 0));
  const n = Math.max(1, Math.trunc(Number(compoundsPerYear) || 12));
  const t = m / 12;

  if (mode === 'termin') {
    const dpPct = Math.min(100, Math.max(0, Number(dpPercent) || 0));
    const dpIdr = dpPct === 100 ? P : Math.round(P * (dpPct / 100));
    const remainingPrincipal = Math.max(0, P - dpIdr);

    if (remainingPrincipal === 0) {
      return {
        mode: 'termin',
        methodLabel: 'Pembayaran Penuh di Muka (DP 100%)',
        principalIdr: P,
        dpPercent: dpPct,
        dpIdr: P,
        remainingPrincipal: 0,
        compoundedRemainingIdr: 0,
        projectedTotalIdr: P,
        deltaIdr: 0,
        deltaPercent: 0,
        monthlyInstallmentIdr: 0,
        lastInstallmentIdr: 0,
        installmentCount: 0,
        schedule: [],
        months: m,
        annualRatePercent,
        compoundsPerYear: n,
      };
    }

    const factor = r === 0 || m === 0 ? 1 : Math.pow(1 + r / n, n * t);
    const compoundedRemaining = Math.round(remainingPrincipal * factor);
    const totalPayableIdr = dpIdr + compoundedRemaining;
    const deltaIdr = totalPayableIdr - P;

    const count = Math.max(1, m);
    const regularInstallment = Math.round(compoundedRemaining / count);
    const schedule = [];
    let paidInstallments = 0;
    for (let i = 1; i <= count; i += 1) {
      const amount = i === count ? compoundedRemaining - paidInstallments : regularInstallment;
      paidInstallments += amount;
      schedule.push({
        month: i,
        paymentIdr: amount,
        remainingAfterIdr: Math.max(0, compoundedRemaining - paidInstallments),
      });
    }

    return {
      mode: 'termin',
      methodLabel: 'Simulasi Akumulasi Saldo Majemuk (Bukan Amortisasi Saldo Menurun)',
      principalIdr: P,
      dpPercent: dpPct,
      dpIdr,
      remainingPrincipal,
      compoundedRemainingIdr: compoundedRemaining,
      projectedTotalIdr: totalPayableIdr,
      deltaIdr,
      deltaPercent: P > 0 ? round2((deltaIdr / P) * 100) : 0,
      monthlyInstallmentIdr: schedule[0]?.paymentIdr ?? 0,
      lastInstallmentIdr: schedule[schedule.length - 1]?.paymentIdr ?? 0,
      installmentCount: count,
      schedule,
      months: count,
      annualRatePercent,
      compoundsPerYear: n,
    };
  }

  const factor = r === 0 || m === 0 ? 1 : Math.pow(1 + r / n, n * t);
  const projectedTotalIdr = Math.round(P * factor);
  const deltaIdr = projectedTotalIdr - P;

  return {
    mode: 'escalation',
    methodLabel: `Proyeksi Majemuk Bulanan A = P × (1 + r/${n})^(${n} × b/12)`,
    principalIdr: P,
    dpPercent: 0,
    dpIdr: 0,
    remainingPrincipal: P,
    compoundedRemainingIdr: projectedTotalIdr,
    projectedTotalIdr,
    deltaIdr,
    deltaPercent: P > 0 ? round2((deltaIdr / P) * 100) : 0,
    monthlyInstallmentIdr: 0,
    lastInstallmentIdr: 0,
    installmentCount: 0,
    schedule: [],
    months: m,
    annualRatePercent,
    compoundsPerYear: n,
  };
}

export function calculateReducingBalanceSchedule({ principalIdr, dpPercent, annualRatePercent, months }) {
  const P = Math.max(0, Math.round(Number(principalIdr) || 0));
  const dpPct = Math.min(100, Math.max(0, Number(dpPercent) || 0));
  const dpIdr = dpPct === 100 ? P : Math.round(P * (dpPct / 100));
  const financed = Math.max(0, P - dpIdr);
  const m = Math.max(1, Math.trunc(Number(months) || 1));
  const monthlyRate = Math.max(0, Number(annualRatePercent) || 0) / 100 / 12;

  if (financed === 0) {
    return {
      mode: 'termin_reducing',
      principalIdr: P,
      dpIdr: P,
      financedPrincipalIdr: 0,
      totalInterestIdr: 0,
      projectedTotalIdr: P,
      schedule: [],
    };
  }

  const schedule = [];
  let balance = financed;
  let totalInterest = 0;
  let totalInstallments = 0;

  if (monthlyRate === 0) {
    const base = Math.floor(financed / m);
    for (let i = 1; i <= m; i += 1) {
      const principalPart = i === m ? balance : base;
      balance -= principalPart;
      totalInstallments += principalPart;
      schedule.push({ month: i, paymentIdr: principalPart, principalIdr: principalPart, interestIdr: 0, endingBalanceIdr: balance });
    }
  } else {
    const pow = Math.pow(1 + monthlyRate, m);
    const annuity = Math.round(financed * ((monthlyRate * pow) / (pow - 1)));
    for (let i = 1; i <= m; i += 1) {
      const interestPart = Math.round(balance * monthlyRate);
      const principalPart = i === m ? balance : Math.max(0, Math.min(balance, annuity - interestPart));
      const payment = principalPart + interestPart;
      balance -= principalPart;
      totalInterest += interestPart;
      totalInstallments += payment;
      schedule.push({ month: i, paymentIdr: payment, principalIdr: principalPart, interestIdr: interestPart, endingBalanceIdr: balance });
    }
  }

  return {
    mode: 'termin_reducing',
    principalIdr: P,
    dpIdr,
    financedPrincipalIdr: financed,
    totalInterestIdr: totalInterest,
    projectedTotalIdr: dpIdr + totalInstallments,
    schedule,
  };
}

export async function fetchLiveUsdIdr(timeoutMs = 5000, fetchImpl = fetch) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const fetchedAtIso = new Date().toISOString();
  try {
    const res = await fetchImpl('https://open.er-api.com/v6/latest/USD', {
      signal: controller.signal,
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    const rate = data?.rates?.IDR;
    if (typeof rate === 'number' && Number.isFinite(rate) && rate > 10000 && rate < 30000) {
      const updatedDate = data.time_last_update_utc ? new Date(data.time_last_update_utc) : new Date();
      return {
        rate: Math.round(rate),
        source: 'Kurs Pasar Simulasi (open.er-api.com)',
        updatedAt: updatedDate.toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' }),
        fetchedAtIso,
        expiresNote: 'Berlaku untuk simulasi sesi ini; tarif final mengikuti kurs saat penawaran sales',
        isLive: true,
        isStale: false,
      };
    }
    throw new Error('Format kurs tidak valid');
  } catch {
    return {
      rate: DEFAULT_USD_IDR,
      source: 'Kurs Acuan Cadangan (Offline)',
      updatedAt: 'Acuan Cadangan Statis',
      fetchedAtIso,
      expiresNote: 'Kurs live tidak terjangkau; gunakan penawaran resmi sales untuk kurs berlaku',
      isLive: false,
      isStale: true,
    };
  } finally {
    clearTimeout(timer);
  }
}

export function formatIdr(amount) {
  if (typeof amount !== 'number' || !Number.isFinite(amount)) {
    return 'Perlu konfirmasi';
  }
  return 'Rp ' + Math.round(amount).toLocaleString('id-ID');
}

export function formatUsd(amount) {
  if (typeof amount !== 'number' || !Number.isFinite(amount)) {
    return '-';
  }
  return '$' + Number(amount).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function round2(n) {
  return Math.round(n * 100) / 100;
}

function round4(n) {
  return Math.round(n * 10000) / 10000;
}
