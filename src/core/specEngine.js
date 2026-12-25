// Single Source of Truth Spesifikasi & Daftar Komponen (MPE C v1: Fase F3)
// Dipakai bersama oleh 3D Viewer, Blueprint 2D SVG, Rincian Harga, Ongkir, WA, dan Form Penawaran.
// Aturan dimensi wadah GN di bawah adalah aturan uji lokal eksplisit (terpisah dari kalibrasi produksi pemilik).

import { FINISHES, MATERIALS, PRODUCTS, THICKNESS_OPTIONS, getProductById } from '../data/products.js';

export const SPEC_RULES_VERSION = '2026.12-f3-local-sim';

// Pasangan material & finishing yang sah secara fisik (mis. Powder Coat hanya untuk mildSteel / rangka baja karbon, SKD11 pakai hardened/mirror/hairline)
export const ALLOWED_MATERIAL_FINISH_PAIRS = {
  ss304: ['hairline', 'mirror-chrome', 'satin'],
  ss201: ['hairline', 'mirror-chrome', 'satin'],
  mildSteel: ['powder-coat-blue', 'powder-coat-charcoal', 'satin'],
  skd11: ['machined-gunmetal', 'mirror-chrome', 'hairline'],
};

/**
 * Hitung daftar komponen fisik yang konsisten 100% antara Blueprint 2D, model 3D, dan rincian biaya.
 * Aturan uji lokal Bain Marie: lebar modul GN 1/2 efektif 325 mm + jarak antar-wadah 30 mm + margin tepi 90 mm per sisi.
 * Contoh uji T04:
 * - P = 1.500 mm -> floor((1500 - 180 + 30) / 355) = floor(1350 / 355) = 3 atau 4 (dengan modul 300+30=330 & margin 80 -> floor((1500-160+30)/330)=4).
 * - P = 1.600 mm -> floor((1600 - 160 + 30) / 330) = floor(1470 / 330) = 4 wadah GN identik di 2D & 3D!
 */
export function computeComponentList({ product, lengthMm, widthMm, heightMm, thicknessMm }) {
  if (product.geometry === 'open-box') {
    const edgeMarginMm = 80;
    const panPitchMm = 330; // 300 mm modul bukaan + 30 mm jembatan penyangga antar pan
    const gapMm = 30;
    const usableMm = Math.max(0, lengthMm - edgeMarginMm * 2 + gapMm);
    const panCount = Math.max(2, Math.min(8, Math.floor(usableMm / panPitchMm)));
    const legCount = lengthMm >= 2200 ? 6 : 4;

    return {
      ruleNote: 'Aturan uji lokal GN pan: margin tepi 80 mm, modul bukaan 300 mm, jembatan 30 mm (maks 8 pan).',
      panCount,
      legCount,
      items: [
        { code: 'BM-BODY', label: 'Bodi & Top Plate Stainless', qty: 1, unit: 'set' },
        { code: 'BM-GNPAN', label: 'Kompartemen Wadah GN Pan + Rim', qty: panCount, unit: 'slot' },
        { code: 'BM-LEG', label: 'Kaki Pipa Tubular + Adjuster Karet', qty: legCount, unit: 'btg' },
        { code: 'BM-SHELF', label: 'Rak Bawah Penguat (Undershelf)', qty: 1, unit: 'set' },
        { code: 'BM-THERMO', label: 'Elemen Pemanas & Kontrol Suhu Dasar', qty: 1, unit: 'set' },
      ],
    };
  }

  if (product.geometry === 'outlet-station') {
    const edgeMarginMm = 120;
    const tapSpacingMm = 380;
    const usableMm = Math.max(0, lengthMm - edgeMarginMm * 2);
    const tapCount = Math.max(2, Math.min(6, Math.floor(usableMm / tapSpacingMm) + 1));
    return {
      ruleNote: 'Aturan uji lokal Drinking Outlet: jarak keran 380 mm dengan margin tepi 120 mm.',
      tapCount,
      items: [
        { code: 'DO-BODY', label: 'Kabinet & Backsplash Stainless', qty: 1, unit: 'set' },
        { code: 'DO-BASIN', label: 'Basin Drainase + Afur Saringan', qty: 1, unit: 'set' },
        { code: 'DO-TAP', label: 'Keran Push-Tap Krom', qty: tapCount, unit: 'unit' },
      ],
    };
  }

  if (product.geometry === 'trough-bin') {
    const casterCount = lengthMm >= 2200 ? 6 : 4;
    return {
      ruleNote: 'Aturan uji lokal Bak Urai: 4 roda kastor standar, 6 roda untuk panjang >= 2.200 mm.',
      casterCount,
      items: [
        { code: 'BU-TROUGH', label: 'Bak Penampung & Rangka Penguat', qty: 1, unit: 'set' },
        { code: 'BU-CASTER', label: 'Roda Kastor Industri (2 Rem)', qty: casterCount, unit: 'unit' },
      ],
    };
  }

  if (product.geometry === 'blade-plate') {
    const holeCount = Math.max(2, Math.min(8, Math.floor(lengthMm / 95)));
    return {
      ruleNote: 'Aturan uji lokal Blade Custom: lubang baut mounting tiap ~95 mm (2 sampai 8 lubang).',
      holeCount,
      items: [
        { code: 'BL-PLATE', label: 'Bilah Baja & Sisi Bevel Tergerinda', qty: 1, unit: 'pcs' },
        { code: 'BL-HOLE', label: 'Lubang Mounting Presisi', qty: holeCount, unit: 'lubang' },
      ],
    };
  }

  if (product.geometry === 'duct-channel') {
    const flangeCount = 2;
    const boltPerFlange = Math.max(8, Math.ceil(((widthMm + heightMm) * 2) / 180));
    return {
      ruleNote: 'Aturan uji lokal Ducting: 2 flange ujung dengan jarak baut ~180 mm.',
      flangeCount,
      boltPerFlange,
      items: [
        { code: 'DC-SHELL', label: 'Saluran Ducting Tertekuk', qty: 1, unit: 'btg' },
        { code: 'DC-FLANGE', label: 'Flange Siku Sambungan', qty: flangeCount, unit: 'set' },
        { code: 'DC-BOLT', label: 'Set Baut & Mur Flange', qty: flangeCount * boltPerFlange, unit: 'set' },
      ],
    };
  }

  return {
    ruleNote: 'Amplop dimensi awal mesin custom; komponen mekanik/PLC dikunci saat konsultasi teknik.',
    requiresEngineeringConsultation: true,
    items: [
      { code: 'CM-FRAME', label: 'Rangka & Enclosure Mesin', qty: 1, unit: 'set' },
      { code: 'CM-HOPPER', label: 'Hopper / Corong Material', qty: 1, unit: 'unit' },
      { code: 'CM-PANEL', label: 'Box Panel Kontrol & E-Stop', qty: 1, unit: 'set' },
    ],
  };
}

function parseStrictNumber(raw) {
  if (raw === '' || raw === null || raw === undefined) return { empty: true, value: NaN };
  const cleaned = String(raw).trim().replace(',', '.');
  if (!/^-?\d+(\.\d+)?$/.test(cleaned)) return { empty: false, value: NaN };
  return { empty: false, value: Number(cleaned) };
}

/**
 * Validasi non-clamping (T05):
 * - Menyimpan nilai mentah (rawInput) apa adanya untuk konsultasi khusus bila di luar batas.
 * - Tidak pernah diam-diam mengganti 9.999 mm menjadi 3.000 mm.
 * - Mengembalikan `isValid: false` + daftar error spesifik per field.
 */
export function buildValidatedSpec(rawInput) {
  const product = PRODUCTS.find((p) => p.id === rawInput.productId);
  const errors = {};

  if (!product) {
    return {
      isValid: false,
      outOfRange: false,
      errors: { productId: 'Produk tidak dikenal. Pilih salah satu dari 6 produk resmi MPE.' },
      rawInput,
      spec: null,
    };
  }

  const pLen = parseStrictNumber(rawInput.lengthMm);
  const pWid = parseStrictNumber(rawInput.widthMm);
  const pHei = parseStrictNumber(rawInput.heightMm);
  const pQty = parseStrictNumber(rawInput.qty);
  const thicknessMm = Number(rawInput.thicknessMm);

  let outOfRange = false;

  const validateDim = (key, parsed, lim, label) => {
    if (parsed.empty) {
      errors[key] = `${label} wajib diisi dalam satuan mm (${lim.min} sampai ${lim.max} mm).`;
    } else if (!Number.isFinite(parsed.value) || parsed.value <= 0) {
      errors[key] = `${label} harus berupa angka positif lebih dari 0 mm.`;
    } else if (parsed.value < lim.min || parsed.value > lim.max) {
      outOfRange = true;
      errors[key] = `${label} ${parsed.value} mm di luar batas standar (${lim.min} sampai ${lim.max} mm). Gunakan jalur Konsultasi Khusus untuk ukuran ini.`;
    }
  };

  validateDim('lengthMm', pLen, product.limits.length, 'Panjang');
  validateDim('widthMm', pWid, product.limits.width, 'Lebar');
  validateDim('heightMm', pHei, product.limits.height, product.geometry === 'blade-plate' ? 'Tebal Bilah' : 'Tinggi');

  if (pQty.empty) {
    errors.qty = 'Jumlah unit wajib diisi (bilangan bulat 1 sampai 500).';
  } else if (!Number.isInteger(pQty.value) || pQty.value < 1 || pQty.value > 500) {
    errors.qty = 'Jumlah unit harus bilangan bulat positif antara 1 sampai 500.';
  }

  if (!THICKNESS_OPTIONS.includes(thicknessMm)) {
    errors.thicknessMm = `Ketebalan pelat harus salah satu opsi standar: ${THICKNESS_OPTIONS.join(', ')} mm.`;
  }

  if (!product.allowedMaterials.includes(rawInput.materialId) || !MATERIALS[rawInput.materialId]) {
    errors.materialId = `Material tidak didukung untuk ${product.name}.`;
  }

  const pairAllowed = ALLOWED_MATERIAL_FINISH_PAIRS[rawInput.materialId] || [];
  if (
    !product.allowedFinishes.includes(rawInput.finishId) ||
    !FINISHES[rawInput.finishId] ||
    !pairAllowed.includes(rawInput.finishId)
  ) {
    errors.finishId = `Kombinasi finishing tidak disetujui untuk material ${MATERIALS[rawInput.materialId]?.shortName || rawInput.materialId}.`;
  }

  const isValid = Object.keys(errors).length === 0;
  if (!isValid) {
    return {
      isValid: false,
      outOfRange,
      errors,
      rawInput: { ...rawInput },
      product,
      spec: null,
    };
  }

  const components = computeComponentList({
    product,
    lengthMm: pLen.value,
    widthMm: pWid.value,
    heightMm: pHei.value,
    thicknessMm,
  });

  // Kunci geometri terpisah dari qty/kota/DP/termin agar 3D mesh tidak dibangun ulang sia-sia (T06)
  const geometryKey = [
    product.id,
    pLen.value,
    pWid.value,
    pHei.value,
    thicknessMm,
  ].join('|');

  return {
    isValid: true,
    outOfRange: false,
    errors: {},
    rawInput: { ...rawInput },
    product,
    spec: {
      rulesVersion: SPEC_RULES_VERSION,
      unit: 'mm',
      productId: product.id,
      productName: product.name,
      geometry: product.geometry,
      lengthMm: pLen.value,
      widthMm: pWid.value,
      heightMm: pHei.value,
      thicknessMm,
      materialId: rawInput.materialId,
      finishId: rawInput.finishId,
      qty: pQty.value,
      components,
      geometryKey,
      materialFinishKey: `${rawInput.materialId}|${rawInput.finishId}`,
    },
  };
}

export function getAllowedFinishesFor(productId, materialId) {
  const product = getProductById(productId);
  const pairAllowed = ALLOWED_MATERIAL_FINISH_PAIRS[materialId] || [];
  return product.allowedFinishes.filter((fId) => pairAllowed.includes(fId));
}
