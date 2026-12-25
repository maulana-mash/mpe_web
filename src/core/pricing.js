import { BORONGAN_TIERS, FINISHES, MATERIALS } from '../data/products.js';

export const DEFAULT_USD_IDR = 16200;
const SCRAP_NESTING_FACTOR = 1.15; // 15% toleransi potong laser/nesting pelat

/**
 * Hitung luas permukaan pelat (m²) dan berat aktual 1 unit (kg) berdasarkan model geometri produk.
 * Semua dimensi input dalam milimeter (mm).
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
      const effectiveT = Math.max(thicknessMm, heightMm) / 1000;
      surfaceAreaM2 = L * W * 2;
      const volumeM3 = L * W * effectiveT * SCRAP_NESTING_FACTOR;
      const massKg = Math.max(0.15, volumeM3 * mat.densityKgPerM3);
      return {
        surfaceAreaM2: round2(surfaceAreaM2),
        unitMassKg: round2(massKg),
      };
    }
    case 'duct-channel': {
      surfaceAreaM2 = 2 * (W + H) * L * 1.1;
      structuralFrameKg = (W + H) * 2.2;
      break;
    }
    case 'open-box': {
      surfaceAreaM2 = (L * W * 2.15) + 2 * (L + W) * (H * 0.55);
      structuralFrameKg = (L + W + H) * 3.8;
      break;
    }
    case 'trough-bin': {
      surfaceAreaM2 = (L * W * 1.15) + 2 * (L + W) * (H * 0.72);
      structuralFrameKg = (L + W + H) * 4.5;
      break;
    }
    case 'outlet-station': {
      surfaceAreaM2 = (L * W * 1.6) + 2 * (L + W) * (H * 0.78);
      structuralFrameKg = (L + W + H) * 3.2;
      break;
    }
    case 'machine-enclosure':
    default: {
      surfaceAreaM2 = (L * W * 2.0) + 2 * (L + W) * (H * 0.85);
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

/**
 * Lapis 1: Estimasi Harga Fabrikasi Berbasis Kurs USD Live + Finishing Permukaan
 */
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
    thicknessMm,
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
    surfaceAreaM2,
    unitMassKg,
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

/**
 * Lapis 2: Kalkulator Compounding Interest
 * Rumus inti: A = P * (1 + r / n)^(n * t)
 */
export function calculateCompounding({
  principalIdr,
  annualRatePercent,
  months,
  compoundsPerYear = 12,
  mode = 'escalation',
  dpPercent = 30,
}) {
  const P = Math.max(0, Number(principalIdr) || 0);
  const r = Math.max(0, Number(annualRatePercent) || 0) / 100;
  const m = Math.max(0, Number(months) || 0);
  const n = Math.max(1, Number(compoundsPerYear) || 12);
  const t = m / 12;

  if (mode === 'termin') {
    const dpRatio = Math.min(90, Math.max(0, Number(dpPercent) || 0)) / 100;
    const dpIdr = Math.round(P * dpRatio);
    const remainingPrincipal = P - dpIdr;
    const compoundedRemaining = Math.round(remainingPrincipal * Math.pow(1 + r / n, n * t));
    const totalPayableIdr = dpIdr + compoundedRemaining;
    const deltaIdr = totalPayableIdr - P;
    const monthlyInstallmentIdr = m > 0 ? Math.round(compoundedRemaining / m) : compoundedRemaining;

    return {
      mode,
      principalIdr: P,
      dpIdr,
      remainingPrincipal,
      projectedTotalIdr: totalPayableIdr,
      deltaIdr,
      deltaPercent: P > 0 ? round2((deltaIdr / P) * 100) : 0,
      monthlyInstallmentIdr,
      months: m,
      annualRatePercent,
      compoundsPerYear: n,
    };
  }

  const projectedTotalIdr = Math.round(P * Math.pow(1 + r / n, n * t));
  const deltaIdr = projectedTotalIdr - P;

  return {
    mode: 'escalation',
    principalIdr: P,
    dpIdr: 0,
    remainingPrincipal: P,
    projectedTotalIdr,
    deltaIdr,
    deltaPercent: P > 0 ? round2((deltaIdr / P) * 100) : 0,
    monthlyInstallmentIdr: 0,
    months: m,
    annualRatePercent,
    compoundsPerYear: n,
  };
}

/**
 * Ambil kurs USD/IDR live tanpa auth (timeout ketat + fallback offline).
 */
export async function fetchLiveUsdIdr(timeoutMs = 5000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch('https://open.er-api.com/v6/latest/USD', {
      signal: controller.signal,
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    const rate = data?.rates?.IDR;
    if (typeof rate === 'number' && Number.isFinite(rate) && rate > 10000 && rate < 30000) {
      return {
        rate: Math.round(rate),
        source: 'Live Kurs Pasar (open.er-api.com)',
        updatedAt: data.time_last_update_utc ? new Date(data.time_last_update_utc).toLocaleDateString('id-ID') : 'Hari ini',
        isLive: true,
      };
    }
    throw new Error('Format kurs tidak valid');
  } catch {
    return {
      rate: DEFAULT_USD_IDR,
      source: 'Kurs Acuan Cadangan (Offline)',
      updatedAt: 'Manual / Default',
      isLive: false,
    };
  } finally {
    clearTimeout(timer);
  }
}

export function formatIdr(amount) {
  return 'Rp ' + Math.round(amount).toLocaleString('id-ID');
}

export function formatUsd(amount) {
  return '$' + Number(amount).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function round2(n) {
  return Math.round(n * 100) / 100;
}
