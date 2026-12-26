// Single Source of Truth Spesifikasi, Varian, & Batas Kelayakan Workshop (Paket R2: M01-M06)
// Dipakai bersama oleh 3D Viewer, Blueprint 2D SVG, Harga, Pengiriman, dan Ringkasan Penawaran.

import { FINISHES, MATERIALS, PRODUCTS, THICKNESS_OPTIONS, getProductById, getProductVariant } from '../data/products.js';

export const SPEC_RULES_VERSION = '2026.12-r2-local-sim';

// M02: Mild steel hanya diizinkan memakai Powder Coat agar selaras dengan proteksi korosi workshop
export const ALLOWED_MATERIAL_FINISH_PAIRS = {
  ss304: ['hairline', 'mirror-chrome', 'satin'],
  ss201: ['hairline', 'mirror-chrome', 'satin'],
  mildSteel: ['powder-coat-blue', 'powder-coat-charcoal'],
  skd11: ['machined-gunmetal', 'mirror-chrome', 'hairline'],
};

export function computeComponentList({ product, variantId = null, lengthMm, widthMm, heightMm }) {
  const variant = getProductVariant(product, variantId || product.defaultVariant);

  if (product.geometry === 'open-box') {
    const edgeMarginMm = 80;
    const panPitchMm = 330; // modul bukaan 300 mm + jembatan 30 mm
    const gapMm = 30;
    const usableMm = Math.max(0, lengthMm - edgeMarginMm * 2 + gapMm);
    // M01: 2 slot GN membutuhkan minimal 790 mm (2x80 + 2x300 + 30). Panjang 600-789 mm = 1 slot + catatan kelayakan!
    const rawPans = Math.floor(usableMm / panPitchMm);
    const panCount = lengthMm < 790 ? 1 : Math.max(2, Math.min(8, rawPans));
    const legCount = lengthMm >= 2200 ? 6 : 4;
    const isCounter = variant.id !== 'table-open';
    const feasibilityWarning =
      lengthMm < 790
        ? 'Panjang 600-789 mm hanya memenuhi 1 slot GN standar (2 slot memerlukan minimal 790 mm). Konfirmasi ukuran GN khusus ke workshop.'
        : '';

    const items = isCounter
      ? [
          { code: 'BM-CAB', label: 'Kabinet Counter Stainless & Top Plate (ukuran meja bersih)', qty: 1, unit: 'set' },
          { code: 'BM-GNPAN', label: 'Kompartemen Wadah GN Pan + Tutup & Rim', qty: panCount, unit: 'slot' },
          { code: 'BM-GLASS', label: 'Kaca Sneeze Guard & Tiang Penyangga (di atas tinggi meja)', qty: 1, unit: 'set' },
          { code: 'BM-RAIL', label: 'Rel Nampan Depan (menonjol di luar lebar bersih)', qty: 1, unit: 'set' },
          { code: 'BM-THERMO', label: 'Elemen Pemanas & Kontrol Suhu Dasar (opsional sesuai spek)', qty: 1, unit: 'set' },
        ]
      : [
          { code: 'BM-BODY', label: 'Bodi Atas & Top Plate Stainless', qty: 1, unit: 'set' },
          { code: 'BM-GNPAN', label: 'Kompartemen Wadah GN Pan + Rim', qty: panCount, unit: 'slot' },
          { code: 'BM-LEG', label: 'Kaki Pipa Tubular + Adjuster Karet', qty: legCount, unit: 'btg' },
          { code: 'BM-SHELF', label: 'Rak Bawah Penguat (Undershelf)', qty: 1, unit: 'set' },
          { code: 'BM-THERMO', label: 'Elemen Pemanas & Kontrol Suhu Dasar', qty: 1, unit: 'set' },
        ];

    return {
      variantId: variant.id,
      variantLabel: variant.label,
      feasibilityWarning,
      ruleNote: `Acuan GN pan: margin 80 mm/sisi, modul 300 mm, jembatan 30 mm (min 790 mm untuk 2 slot; maks 8 slot).`,
      panCount,
      legCount,
      items,
    };
  }

  if (product.geometry === 'outlet-station') {
    const edgeMarginMm = 120;
    const tapSpacingMm = 380;
    const usableMm = Math.max(0, lengthMm - edgeMarginMm * 2);
    // M05: 2 titik minum membutuhkan minimal 620 mm (2x120 + 380). Panjang 500-619 mm = 1 titik + catatan kelayakan!
    const tapCount = lengthMm < 620 ? 1 : Math.max(2, Math.min(6, Math.floor(usableMm / tapSpacingMm) + 1));
    const feasibilityWarning =
      lengthMm < 620
        ? 'Panjang 500-619 mm hanya memenuhi 1 titik minum (2 titik dengan jarak 380 mm + margin 120 mm memerlukan minimal 620 mm).'
        : '';
    const isWall = variant.id !== 'standing-cabinet';
    const items = isWall
      ? [
          { code: 'DO-PIPE', label: 'Pipa Manifold Horizontal Dinding + 3 Bracket Flange', qty: 1, unit: 'set' },
          { code: 'DO-BOWL', label: 'Mangkuk Minum Kerucut Stainless & Afur', qty: tapCount, unit: 'unit' },
          { code: 'DO-TAP', label: 'Keran Bubbler Push-Tap Krom', qty: tapCount, unit: 'unit' },
        ]
      : [
          { code: 'DO-BODY', label: 'Kabinet Berdiri & Backsplash Stainless', qty: 1, unit: 'set' },
          { code: 'DO-BASIN', label: 'Basin Drainase + Afur Saringan', qty: 1, unit: 'set' },
          { code: 'DO-TAP', label: 'Keran Push-Tap Krom', qty: tapCount, unit: 'unit' },
        ];

    return {
      variantId: variant.id,
      variantLabel: variant.label,
      feasibilityWarning,
      ruleNote: `Acuan Drinking Outlet (${isWall ? 'manifold dinding, jarak dinding ~140 mm' : 'kabinet berdiri'}): jarak keran 380 mm, margin tepi 120 mm.`,
      tapCount,
      items,
    };
  }

  if (product.geometry === 'trough-bin') {
    const casterCount = lengthMm >= 2200 ? 6 : 4;
    return {
      variantId: variant.id,
      variantLabel: variant.label,
      feasibilityWarning: '',
      ruleNote: 'Dimensi mencakup batas terluar bak, rangka hollow, dan roda kastor (4 roda standar; 6 roda untuk P >= 2.200 mm, 2 dengan rem).',
      casterCount,
      items: [
        { code: 'BU-TROUGH', label: 'Bak Penampung Corong & Rangka Hollow Penguat', qty: 1, unit: 'set' },
        { code: 'BU-CASTER', label: 'Roda Kastor Industri (2 Unit dengan Rem Pengunci)', qty: casterCount, unit: 'unit' },
      ],
    };
  }

  if (product.geometry === 'blade-plate') {
    if (variant.consultationOnly) {
      return {
        variantId: variant.id,
        variantLabel: variant.label,
        requiresEngineeringConsultation: true,
        feasibilityWarning: 'Varian bilah sirkular/slitter memerlukan diameter, profil gigi, lubang poros, dan gambar kerja lewat konsultasi teknik.',
        ruleNote: 'Varian non-linier diproses berdasarkan gambar kerja atau sampel aktual di workshop.',
        holeCount: 0,
        items: [{ code: 'BL-CUSTOM', label: `${variant.label} (Sesuai Gambar Kerja)`, qty: 1, unit: 'set' }],
      };
    }
    const holeCount = Math.max(2, Math.min(8, Math.floor(lengthMm / 95)));
    return {
      variantId: variant.id,
      variantLabel: variant.label,
      feasibilityWarning: '',
      ruleNote: `Bilah potong lurus (tebal akhir ${heightMm} mm); lubang mounting acuan tiap ~95 mm (posisi & diameter lubang final mengikuti sampel/CAD).`,
      holeCount,
      items: [
        { code: 'BL-PLATE', label: `Bilah Baja Tebal ${heightMm} mm & Sisi Bevel Tergerinda`, qty: 1, unit: 'pcs' },
        { code: 'BL-HOLE', label: 'Lubang Mounting Countersunk (Acuan Linier)', qty: holeCount, unit: 'lubang' },
      ],
    };
  }

  if (product.geometry === 'duct-channel') {
    if (variant.consultationOnly) {
      return {
        variantId: variant.id,
        variantLabel: variant.label,
        requiresEngineeringConsultation: true,
        feasibilityWarning: `Varian ${variant.label} memerlukan parameter sudut/radius atau dua penampang transisi melalui konsultasi teknik.`,
        ruleNote: 'Elbow dan reducer dihitung berdasarkan sudut, radius belokan, serta penampang masuk/keluar aktual.',
        flangeCount: 2,
        boltPerFlange: 8,
        items: [{ code: 'DC-FIT', label: `${variant.label} + Sambungan Flange (Konsultasi)`, qty: 1, unit: 'unit' }],
      };
    }
    const isRound = variant.id === 'round-straight';
    const flangeCount = 2;
    const perimeterMm = isRound ? Math.PI * widthMm : (widthMm + heightMm) * 2;
    const boltPerFlange = Math.max(8, Math.ceil(perimeterMm / 180));
    return {
      variantId: variant.id,
      variantLabel: variant.label,
      feasibilityWarning: '',
      ruleNote: isRound
        ? `Pipa ducting bulat Ø ${widthMm} mm × P ${lengthMm} mm; 2 flange bundar (${boltPerFlange} baut/flange).`
        : `Saluran ducting persegi ${widthMm} × ${heightMm} mm × P ${lengthMm} mm; 2 flange siku (${boltPerFlange} baut/flange).`,
      flangeCount,
      boltPerFlange,
      isRound,
      items: [
        { code: 'DC-SHELL', label: isRound ? `Pipa Silinder Bulat Ø ${widthMm} mm` : `Saluran Persegi ${widthMm} × ${heightMm} mm`, qty: 1, unit: 'btg' },
        { code: 'DC-FLANGE', label: isRound ? 'Flange Bundar Sambungan' : 'Flange Siku Persegi', qty: flangeCount, unit: 'set' },
        { code: 'DC-BOLT', label: 'Set Baut & Mur Flange (Total 2 Ujung)', qty: flangeCount * boltPerFlange, unit: 'set' },
      ],
    };
  }

  // M04: Custom Machine
  return {
    variantId: variant.id,
    variantLabel: variant.label,
    requiresEngineeringConsultation: Boolean(variant.consultationOnly),
    scopeWarning:
      'Estimasi simulasi ini HANYA mencakup fabrikasi rangka dasar & hopper sesuai ukuran luar mesin; motor penggerak, panel PLC, instalasi, dan uji terima ditentukan melalui konsultasi teknik.',
    feasibilityWarning: variant.consultationOnly
      ? 'Mesin proses ini wajib melalui konsultasi teknik (kapasitas, material kontak, daya listrik, otomasi, dan ruang pabrik).'
      : '',
    ruleNote: 'Ukuran luar mesin acuan; spesifikasi mekanik, motor, dan otomasi dikunci melalui konsultasi teknik.',
    items: [
      { code: 'CM-FRAME', label: 'Rangka Utama & Dudukan Mesin (Estimasi Rangka Dasar)', qty: 1, unit: 'set' },
      { code: 'CM-HOPPER', label: 'Hopper / Tangki Material Acuan', qty: 1, unit: 'unit' },
      { code: 'CM-PANEL', label: 'Box Dudukan Panel (Belum Termasuk PLC/Motor)', qty: 1, unit: 'set' },
    ],
  };
}

function parseStrictNumber(raw) {
  if (raw === '' || raw === null || raw === undefined) return { empty: true, ambiguousThousands: false, value: NaN };
  const s = String(raw).trim();
  // Deteksi format ribuan ambigu seperti "1.500" (titik diikuti tepat 3 digit di belakang) agar tidak diam-diam dibaca 1,5 mm!
  if (/^\d{1,3}(\.\d{3})+$/.test(s)) {
    return { empty: false, ambiguousThousands: true, rawText: s, value: NaN };
  }
  const cleaned = s.replace(',', '.');
  if (!/^-?\d+(\.\d+)?$/.test(cleaned)) return { empty: false, ambiguousThousands: false, value: NaN };
  return { empty: false, ambiguousThousands: false, value: Number(cleaned) };
}

export function buildValidatedSpec(rawInput) {
  const product = PRODUCTS.find((p) => p.id === rawInput.productId);
  const errors = {};

  if (!product) {
    return {
      isValid: false,
      outOfRange: false,
      consultationRequired: false,
      errors: { productId: 'Produk tidak dikenal. Pilih salah satu dari 6 produk resmi MPE.' },
      rawInput,
      spec: null,
    };
  }

  const variant = getProductVariant(product, rawInput.variantId || product.defaultVariant);
  const isBlade = product.geometry === 'blade-plate';
  const isRoundDuct = product.geometry === 'duct-channel' && variant.id === 'round-straight';

  const pLen = parseStrictNumber(rawInput.lengthMm);
  const pWid = parseStrictNumber(rawInput.widthMm);
  const pHei = isRoundDuct ? pWid : parseStrictNumber(rawInput.heightMm);
  const pQty = parseStrictNumber(rawInput.qty);
  const thicknessMm = isBlade ? pHei.value : Number(rawInput.thicknessMm);

  let outOfRange = false;

  const validateDim = (key, parsed, lim, label) => {
    if (parsed.empty) {
      errors[key] = `${label} wajib diisi dalam satuan mm (${lim.min} sampai ${lim.max} mm). Contoh: 1500 mm = 150 cm.`;
    } else if (parsed.ambiguousThousands) {
      errors[key] = `Format "${parsed.rawText}" ambigu (bisa terbaca desimal). Tulis angka tanpa titik ribuan, contoh: 1500 mm = 150 cm.`;
    } else if (!Number.isFinite(parsed.value) || parsed.value <= 0) {
      errors[key] = `${label} harus berupa angka positif lebih dari 0 mm.`;
    } else if (parsed.value < lim.min || parsed.value > lim.max) {
      outOfRange = true;
      errors[key] = `${label} ${parsed.value} mm di luar batas standar (${lim.min} sampai ${lim.max} mm). Gunakan jalur Konsultasi Khusus untuk ukuran ini.`;
    }
  };

  validateDim('lengthMm', pLen, product.limits.length, 'Panjang');
  validateDim('widthMm', pWid, product.limits.width, isRoundDuct ? 'Diameter (Ø)' : 'Lebar');
  if (!isRoundDuct) {
    validateDim('heightMm', pHei, product.limits.height, isBlade ? 'Tebal Bilah' : 'Tinggi');
  }

  if (pQty.empty) {
    errors.qty = 'Jumlah unit wajib diisi (bilangan bulat 1 sampai 500).';
  } else if (pQty.ambiguousThousands) {
    errors.qty = `Format jumlah "${pQty.rawText}" ambigu. Tulis bilangan bulat tanpa titik ribuan.`;
  } else if (!Number.isInteger(pQty.value) || pQty.value < 1 || pQty.value > 500) {
    errors.qty = 'Jumlah unit harus bilangan bulat positif antara 1 sampai 500.';
  }

  const allowedThicks = product.allowedThicknesses || THICKNESS_OPTIONS;
  if (!isBlade && !allowedThicks.includes(thicknessMm)) {
    errors.thicknessMm = `Ketebalan pelat untuk ${product.name} dibatasi pada: ${allowedThicks.join(', ')} mm. Ketebalan lain melalui konsultasi khusus.`;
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
      consultationRequired: Boolean(variant.consultationOnly),
      errors,
      rawInput: { ...rawInput },
      product,
      variant,
      spec: null,
    };
  }

  const effectiveThicknessMm = isBlade ? pHei.value : thicknessMm;
  const effectiveHeightMm = isRoundDuct ? pWid.value : pHei.value;
  const components = computeComponentList({
    product,
    variantId: variant.id,
    lengthMm: pLen.value,
    widthMm: pWid.value,
    heightMm: effectiveHeightMm,
    thicknessMm: effectiveThicknessMm,
  });

  const geometryKey = [product.id, variant.id, pLen.value, pWid.value, effectiveHeightMm, effectiveThicknessMm].join('|');

  return {
    isValid: true,
    outOfRange: false,
    consultationRequired: Boolean(variant.consultationOnly),
    errors: {},
    rawInput: { ...rawInput },
    product,
    variant,
    spec: {
      rulesVersion: SPEC_RULES_VERSION,
      unit: 'mm',
      productId: product.id,
      variantId: variant.id,
      variantLabel: variant.label,
      productName: product.name,
      geometry: product.geometry,
      lengthMm: pLen.value,
      widthMm: pWid.value,
      heightMm: effectiveHeightMm,
      thicknessMm: effectiveThicknessMm,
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
