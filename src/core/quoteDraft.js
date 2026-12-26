// Single Source of Truth Draf Penawaran, Revisi Konfigurasi, & Handoff Konsultasi (R1a + R1d M03)
// Memastikan ringkasan Blade Custom menyebut Tebal Bilah tunggal tanpa teks pelat 4 mm redundan.

import { FINISHES, MATERIALS, getProductById } from '../data/products.js';
import { DESTINATION_SUBDISTRICTS, ORIGIN } from './shipping.js';
import { formatIdr, formatUsd } from './pricing.js';

export const QUOTE_DRAFT_STORAGE_KEY = 'mpe_pending_consultation_v1';

const LEGACY_DESTINATION_MAP = {
  'sidoarjo-sby': 'surabaya-rungkut',
  jabodetabek: 'jakarta-cakung',
};

export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function normalizeDestinationId(rawId) {
  const key = String(rawId ?? '').trim();
  if (!key) return DESTINATION_SUBDISTRICTS[0].id;
  const mapped = LEGACY_DESTINATION_MAP[key] || key;
  const found = DESTINATION_SUBDISTRICTS.find((d) => d.id === mapped);
  return found ? found.id : DESTINATION_SUBDISTRICTS[0].id;
}

export function getDestinationById(rawId) {
  const normalized = normalizeDestinationId(rawId);
  return DESTINATION_SUBDISTRICTS.find((d) => d.id === normalized) || DESTINATION_SUBDISTRICTS[0];
}

function normalizeNote(note) {
  return String(note ?? '').replace(/\r\n/g, '\n').trim();
}

function shortHash(input) {
  let hash = 2166136261;
  const text = String(input);
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(36).toUpperCase().padStart(7, '0');
}

export function createQuoteRevisionKey(parts) {
  const canonical = JSON.stringify({
    p: parts.productId,
    v: parts.variantId || 'default',
    l: parts.lengthMm,
    w: parts.widthMm,
    h: parts.heightMm,
    t: parts.thicknessMm,
    m: parts.materialId,
    f: parts.finishId,
    q: parts.qty,
    c: (parts.components || []).map((item) => [item.code, item.qty]),
    d: parts.destinationId,
    pk: parts.packagingMode || 'standar',
    ss: parts.shippingStatus,
    sc: parts.shippingCostIdr,
    pm: parts.paymentMode,
    pr: parts.paymentMode === 'current' ? 0 : parts.annualRatePercent,
    pb: parts.paymentMode === 'current' ? 0 : parts.months,
    pd: parts.paymentMode === 'termin' ? parts.dpPercent : 0,
    rv: parts.rulesVersion || 'local-sim',
    fx: parts.usdRate,
    fxs: parts.rateSource,
    fxt: parts.rateUpdatedAt,
    n: normalizeNote(parts.customerNote),
  });
  return `REV-${shortHash(canonical)}`;
}

export function createQuoteSnapshot({
  spec,
  pricing,
  shipping,
  payment,
  usdRate,
  rateSource,
  rateUpdatedAt,
  customerNote = '',
  packagingMode = 'standar',
  mode = 'preview_simulation',
}) {
  const mat = MATERIALS[spec.materialId];
  const fin = FINISHES[spec.finishId];
  const shippingKnown =
    Boolean(shipping) &&
    shipping.status === 'ok' &&
    typeof shipping.estimatedCostIdr === 'number' &&
    Number.isFinite(shipping.estimatedCostIdr);

  const shippingCostIdr = shippingKnown ? Math.round(shipping.estimatedCostIdr) : null;
  const shippingStatus = shippingKnown ? 'available' : 'needs_confirmation';
  const shippingStatusLabel = shippingKnown
    ? `${shipping.recommendedLabel || 'Estimasi pengiriman'} (${formatIdr(shippingCostIdr)})`
    : 'Ongkir perlu dikonfirmasi';
  const shippingEta = shippingKnown ? shipping.eta || '' : '';

  const paymentMode = payment?.mode || 'current';
  const subtotalGoodsIdr = Math.round(pricing.subtotalIdr);
  const schemeTotalGoodsIdr =
    paymentMode === 'current'
      ? subtotalGoodsIdr
      : Math.round(payment.projectedTotalIdr ?? subtotalGoodsIdr);

  const components = (spec.components?.items || []).map((item) => ({
    code: item.code,
    label: item.label,
    qty: item.qty,
    unit: item.unit,
  }));

  const normalizedNote = normalizeNote(customerNote);
  const resolvedDestId = shipping?.destinationId || '';
  const effectiveThick = spec.geometry === 'blade-plate' ? spec.heightMm : spec.thicknessMm;

  const configKey = createQuoteRevisionKey({
    productId: spec.productId,
    variantId: spec.variantId || 'default',
    lengthMm: spec.lengthMm,
    widthMm: spec.widthMm,
    heightMm: spec.heightMm,
    thicknessMm: effectiveThick,
    materialId: spec.materialId,
    finishId: spec.finishId,
    qty: spec.qty,
    components,
    destinationId: resolvedDestId,
    packagingMode,
    shippingStatus,
    shippingCostIdr,
    paymentMode,
    annualRatePercent: payment?.annualRatePercent ?? 0,
    months: payment?.months ?? 0,
    dpPercent: payment?.dpPercent ?? 0,
    rulesVersion: spec.rulesVersion || 'local-sim',
    usdRate: Math.round(usdRate),
    rateSource: rateSource || 'Kurs acuan simulasi lokal',
    rateUpdatedAt: rateUpdatedAt || 'Acuan lokal',
    customerNote: normalizedNote,
  });

  return {
    configKey,
    geometryKey: spec.geometryKey,
    rulesVersion: spec.rulesVersion || 'local-sim',
    mode,
    isSimulation: mode !== 'server_verified',
    productId: spec.productId,
    variantId: spec.variantId || 'default',
    variantLabel: spec.variantLabel || '',
    productName: spec.productName,
    geometry: spec.geometry,
    dimensions: {
      lengthMm: spec.lengthMm,
      widthMm: spec.widthMm,
      heightMm: spec.heightMm,
      heightLabel: spec.geometry === 'blade-plate' ? 'Tebal Bilah' : 'Tinggi',
      thicknessMm: effectiveThick,
    },
    material: {
      id: spec.materialId,
      name: mat?.name || spec.materialId,
      shortName: mat?.shortName || spec.materialId,
    },
    finish: {
      id: spec.finishId,
      name: fin?.name || spec.finishId,
      shortName: fin?.shortName || spec.finishId,
    },
    qty: spec.qty,
    components,
    shipping: {
      origin: shipping?.origin || ORIGIN.label,
      destinationId: resolvedDestId,
      destinationLabel: shipping?.destination || 'Belum dipilih',
      packagingMode,
      actualWeightKg: shipping?.actualWeightKg ?? null,
      volCargoKg: shipping?.volCargoKg ?? null,
      known: shippingKnown,
      status: shippingStatus,
      statusLabel: shippingStatusLabel,
      costIdr: shippingCostIdr,
      eta: shippingEta,
    },
    pricing: {
      unitBaseIdr: Math.round(pricing.unitIdr),
      subtotalGoodsIdr,
      subtotalUsd: pricing.subtotalUsd,
      usdRate: Math.round(usdRate),
      rateSource: rateSource || 'Kurs acuan simulasi lokal',
      rateUpdatedAt: rateUpdatedAt || 'Acuan lokal',
      taxStatus: 'Belum termasuk PPN 11%',
      shippingInclusionNote: shippingKnown
        ? 'Ongkir dihitung terpisah sebagai estimasi simulasi'
        : 'Ongkir belum termasuk (perlu dikonfirmasi)',
      validityNote: 'Simulasi web; masa berlaku resmi ditetapkan pada surat penawaran sales',
      grandTotalIdr: null,
    },
    payment: {
      mode: paymentMode,
      label:
        paymentMode === 'termin'
          ? `Simulasi Termin DP ${payment.dpPercent}% (${payment.months} bulan, ${payment.annualRatePercent}%/thn)`
          : paymentMode === 'escalation'
            ? `Simulasi Proyeksi Harga (${payment.months} bulan, ${payment.annualRatePercent}%/thn)`
            : 'Harga saat ini (tanpa proyeksi/termin)',
      dpPercent: paymentMode === 'termin' ? payment.dpPercent : 0,
      dpIdr: paymentMode === 'termin' ? Math.round(payment.dpIdr || 0) : 0,
      months: paymentMode === 'current' ? 0 : payment.months || 0,
      annualRatePercent: paymentMode === 'current' ? 0 : payment.annualRatePercent || 0,
      monthlyInstallmentIdr: paymentMode === 'termin' ? Math.round(payment.monthlyInstallmentIdr || 0) : 0,
      lastInstallmentIdr: paymentMode === 'termin' ? Math.round(payment.lastInstallmentIdr || payment.monthlyInstallmentIdr || 0) : 0,
      deltaIdr: paymentMode === 'current' ? 0 : Math.round(payment.deltaIdr || 0),
      schemeTotalGoodsIdr,
    },
    availabilityStatus: 'Menunggu verifikasi teknis workshop CV. Mentari Pagi Engineering',
    customerNote: normalizedNote,
  };
}

export function buildPublicQuoteSummary(snapshot) {
  const { dimensions, material, finish, shipping, pricing, payment, components } = snapshot;
  // M03: Blade hanya menyebut Tebal Bilah tunggal (tidak lagi menyertakan teks pelat 4 mm redundan)
  const dimText =
    snapshot.geometry === 'blade-plate'
      ? `Panjang ${dimensions.lengthMm} mm × Lebar ${dimensions.widthMm} mm × Tebal Bilah ${dimensions.heightMm} mm`
      : `Panjang ${dimensions.lengthMm} mm × Lebar ${dimensions.widthMm} mm × Tinggi ${dimensions.heightMm} mm (pelat ${dimensions.thicknessMm} mm)`;

  const componentLines = components.map((item) => `  * ${item.label}: ${item.qty} ${item.unit}`);

  const lines = [
    'Halo CV. Mentari Pagi Engineering, saya ingin meminta penawaran resmi dengan rincian berikut:',
    `Kode Draf: ${snapshot.configKey} (Simulasi web, bukan penawaran final/belum tercatat di server)`,
    '',
    '1. Spesifikasi Produk',
    `- Produk: ${snapshot.productName}${snapshot.variantLabel ? ` (${snapshot.variantLabel})` : ''}`,
    `- Ukuran: ${dimText}`,
    `- Material: ${material.name}`,
    `- Finishing: ${finish.name}`,
    `- Jumlah: ${snapshot.qty} unit`,
    '- Komponen acuan:',
    ...componentLines,
    '',
    '2. Pengiriman',
    `- Asal: ${shipping.origin}`,
    `- Tujuan: ${shipping.destinationLabel}`,
  ];

  if (shipping.actualWeightKg !== null) {
    lines.push(
      `- Perkiraan berat (aktual + kemasan / volumetrik kargo): ${shipping.actualWeightKg} kg / ${shipping.volCargoKg} kg`,
    );
  }
  if (shipping.known) {
    lines.push(
      `- Estimasi ongkir simulasi: ${shipping.statusLabel}${shipping.eta ? ` | Perkiraan waktu: ${shipping.eta}` : ''}`,
    );
  } else {
    lines.push('- Status ongkir: Ongkir perlu dikonfirmasi oleh tim sales/logistik (bukan gratis)');
  }

  lines.push(
    '',
    '3. Estimasi Harga Simulasi (Bukan Tarif Final)',
    `- Harga dasar/unit (simulasi): ${formatIdr(pricing.unitBaseIdr)}`,
    `- Subtotal barang (simulasi): ${formatIdr(pricing.subtotalGoodsIdr)} (acuan USD ${formatUsd(pricing.subtotalUsd)})`,
    `- Kurs acuan: ${formatIdr(pricing.usdRate)}/USD (${pricing.rateSource}; acuan: ${pricing.rateUpdatedAt})`,
    `- Skema pembayaran: ${payment.label}`,
  );

  if (payment.mode === 'termin') {
    lines.push(`- Simulasi DP (${payment.dpPercent}%): ${formatIdr(payment.dpIdr)}`);
    if (payment.dpPercent < 100 && payment.months > 0) {
      const instLine =
        payment.monthlyInstallmentIdr === payment.lastInstallmentIdr
          ? `${payment.months}× ${formatIdr(payment.monthlyInstallmentIdr)}`
          : `${payment.months - 1}× ${formatIdr(payment.monthlyInstallmentIdr)} + bln terakhir ${formatIdr(payment.lastInstallmentIdr)}`;
      lines.push(`- Simulasi cicilan (rekonsiliasi rupiah): ${instLine}`);
    }
    lines.push(
      `- Tambahan skema simulasi: +${formatIdr(payment.deltaIdr)}`,
      `- Total simulasi barang dengan skema: ${formatIdr(payment.schemeTotalGoodsIdr)}`,
    );
  } else if (payment.mode === 'escalation') {
    lines.push(
      `- Tambahan proyeksi simulasi: +${formatIdr(payment.deltaIdr)}`,
      `- Total simulasi barang dengan proyeksi: ${formatIdr(payment.schemeTotalGoodsIdr)}`,
    );
  }

  lines.push(
    `- Status pajak & ongkir: ${pricing.taxStatus}; ${pricing.shippingInclusionNote}.`,
    `- Masa berlaku: ${pricing.validityNote}.`,
    `- Status ketersediaan: ${snapshot.availabilityStatus}.`,
  );

  if (snapshot.customerNote) {
    lines.push('', '4. Catatan Tambahan Pelanggan', snapshot.customerNote);
  }

  return lines.join('\n');
}

export function buildConsultationSummary(draft) {
  const product = getProductById(draft.productId);
  const mat = MATERIALS[draft.materialId];
  const fin = FINISHES[draft.finishId];
  const isBlade = product.geometry === 'blade-plate';
  const isOutOfRange = draft.reason === 'out_of_range' || draft.reason === 'invalid_input' || draft.reason === 'invalid_payment';

  const lines = [
    'Halo CV. Mentari Pagi Engineering, saya ingin konsultasi khusus / menanyakan ketersediaan:',
    `- Sumber halaman: ${draft.sourcePage || 'Website MPE'}`,
    `- Produk: ${draft.productName || product.name}${draft.variantLabel ? ` (${draft.variantLabel})` : ''}`,
  ];

  if (draft.rawDimensions) {
    const heightLabel = isBlade ? 'Tebal Bilah' : 'Tinggi';
    lines.push(
      `- Dimensi diminta (input asli pelanggan): Panjang ${draft.rawDimensions.lengthMm || '-'} mm × Lebar ${draft.rawDimensions.widthMm || '-'} mm × ${heightLabel} ${draft.rawDimensions.heightMm || '-'} mm`,
    );
    if (!isBlade && draft.rawDimensions.thicknessMm) {
      lines.push(`- Opsi tebal pelat dipilih: ${draft.rawDimensions.thicknessMm} mm`);
    }
    if (draft.rawDimensions.qty !== undefined && draft.rawDimensions.qty !== '') {
      lines.push(`- Jumlah diminta: ${draft.rawDimensions.qty} unit`);
    }
  }

  if (mat || fin) {
    lines.push(
      `- Material & Finishing: ${mat?.name || draft.materialId || '-'} / ${fin?.name || draft.finishId || '-'}`,
    );
  }
  if (draft.destinationLabel) {
    lines.push(`- Tujuan pengiriman: ${draft.destinationLabel}`);
  }
  if (isOutOfRange) {
    lines.push(
      '- Catatan validasi: Input memerlukan konsultasi khusus. Estimasi harga & ongkir otomatis dihentikan; mohon penawaran manual dari tim engineering/sales.',
    );
  } else if (draft.reason === 'availability_inquiry') {
    lines.push('- Keperluan: Menanyakan ketersediaan stok standar / jadwal fabrikasi custom.');
  } else if (draft.reason === 'engineering_consultation') {
    lines.push('- Keperluan: Konsultasi teknik spesifikasi bersama tim engineering.');
  }
  if (draft.errorSummary) {
    lines.push(`- Detail catatan validasi: ${draft.errorSummary}`);
  }

  const note = normalizeNote(draft.customerNote);
  if (note) {
    lines.push(`- Catatan pelanggan: ${note}`);
  }

  return lines.join('\n');
}

export function buildMailtoHref({ toEmail = 'ahmadimp@yahoo.co.id', subject, body }) {
  const safeEmail = String(toEmail || '').trim();
  return `mailto:${safeEmail}?subject=${encodeURIComponent(String(subject || ''))}&body=${encodeURIComponent(String(body || ''))}`;
}

export function createQuoteDraftStore() {
  let revisionCounter = 0;
  let activeRevision = null;
  let activeConfigKey = null;
  let activeSnapshot = null;
  let status = 'idle';
  let staleReason = '';

  return {
    getState() {
      return { status, activeRevision, activeConfigKey, activeSnapshot, staleReason };
    },
    hasActiveDraft() {
      return status === 'ready' && activeSnapshot !== null;
    },
    prepareDraft(snapshot) {
      if (!snapshot || !snapshot.configKey) {
        status = 'invalid';
        activeRevision = null;
        activeConfigKey = null;
        activeSnapshot = null;
        return null;
      }
      if (status === 'ready' && activeConfigKey === snapshot.configKey && activeSnapshot) {
        return { revision: activeRevision, snapshot: activeSnapshot, reused: true };
      }
      revisionCounter += 1;
      activeRevision = `${snapshot.configKey}#${revisionCounter}`;
      activeConfigKey = snapshot.configKey;
      activeSnapshot = snapshot;
      status = 'ready';
      staleReason = '';
      return { revision: activeRevision, snapshot: activeSnapshot, reused: false };
    },
    syncWithConfigKey(currentConfigKey) {
      if (status === 'ready' && activeConfigKey !== currentConfigKey) {
        status = 'stale';
        activeRevision = null;
        activeConfigKey = null;
        activeSnapshot = null;
        staleReason =
          'Konfigurasi berubah setelah ringkasan dibuat. Siapkan ulang ringkasan terbaru sebelum mengirim.';
        return { invalidated: true, reason: staleReason };
      }
      if (status === 'invalid') {
        status = 'idle';
        staleReason = '';
      }
      return { invalidated: false, reason: '' };
    },
    markInvalid(reason = 'Ukuran atau jumlah belum valid. Ringkasan penawaran standar dinonaktifkan.') {
      const hadDraft = status === 'ready';
      status = 'invalid';
      activeRevision = null;
      activeConfigKey = null;
      activeSnapshot = null;
      staleReason = reason;
      return { invalidated: hadDraft, reason };
    },
    verifyActionRevision(expectedRevision, currentConfigKey) {
      return (
        status === 'ready' &&
        Boolean(expectedRevision) &&
        activeRevision === expectedRevision &&
        activeConfigKey === currentConfigKey &&
        activeSnapshot !== null
      );
    },
  };
}

export function savePendingConsultationDraft(draft, storage = getDefaultSessionStorage()) {
  if (!storage || !draft) return false;
  try {
    storage.setItem(QUOTE_DRAFT_STORAGE_KEY, JSON.stringify({ ...draft, savedAtIso: new Date().toISOString() }));
    return true;
  } catch {
    return false;
  }
}

export function loadPendingConsultationDraft(storage = getDefaultSessionStorage()) {
  if (!storage) return null;
  try {
    const raw = storage.getItem(QUOTE_DRAFT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

export function clearPendingConsultationDraft(storage = getDefaultSessionStorage()) {
  if (!storage) return false;
  try {
    storage.removeItem(QUOTE_DRAFT_STORAGE_KEY);
    return true;
  } catch {
    return false;
  }
}

function getDefaultSessionStorage() {
  try {
    return typeof window !== 'undefined' && window.sessionStorage ? window.sessionStorage : null;
  } catch {
    return null;
  }
}
