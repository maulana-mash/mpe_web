import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { buildValidatedSpec } from '../src/core/specEngine.js';
import { calculateCompounding, calculateFabricationPrice } from '../src/core/pricing.js';
import { calculateShippingEstimate } from '../src/core/shipping.js';
import {
  buildConsultationSummary,
  buildMailtoHref,
  buildPublicQuoteSummary,
  clearPendingConsultationDraft,
  createQuoteDraftStore,
  createQuoteSnapshot,
  loadPendingConsultationDraft,
  normalizeDestinationId,
  savePendingConsultationDraft,
} from '../src/core/quoteDraft.js';

const rootDir = path.resolve(fileURLToPath(new URL('..', import.meta.url)));

function makeSnapshot({
  productId = 'bain-marie',
  materialId = 'ss304',
  finishId = 'hairline',
  thicknessMm = 1.2,
  lengthMm = '1500',
  widthMm = '700',
  heightMm = '850',
  qty = '3',
  destinationId = 'sidoarjo-waru',
  paymentMode = 'current',
  annualRatePercent = 12,
  months = 12,
  dpPercent = 30,
  usdRate = 16200,
  rateSource = 'Kurs acuan simulasi lokal',
  rateUpdatedAt = '2026-12-26',
  customerNote = '',
} = {}) {
  const val = buildValidatedSpec({
    productId,
    materialId,
    finishId,
    thicknessMm,
    lengthMm,
    widthMm,
    heightMm,
    qty,
  });
  assert.equal(val.isValid, true, 'Fixture validasi harus valid');

  const pricing = calculateFabricationPrice({
    product: val.product,
    materialId: val.spec.materialId,
    finishId: val.spec.finishId,
    thicknessMm: val.spec.thicknessMm,
    lengthMm: val.spec.lengthMm,
    widthMm: val.spec.widthMm,
    heightMm: val.spec.heightMm,
    qty: val.spec.qty,
    usdToIdr: usdRate,
  });

  const shipping = calculateShippingEstimate({
    lengthMm: val.spec.lengthMm,
    widthMm: val.spec.widthMm,
    heightMm: val.spec.heightMm,
    unitMassKg: pricing.unitMassKg,
    qty: val.spec.qty,
    destinationId: normalizeDestinationId(destinationId),
  });

  const payment =
    paymentMode === 'current'
      ? { mode: 'current' }
      : calculateCompounding({
          principalIdr: pricing.subtotalIdr,
          annualRatePercent,
          months,
          compoundsPerYear: 12,
          mode: paymentMode,
          dpPercent,
        });

  return createQuoteSnapshot({
    spec: val.spec,
    pricing,
    shipping,
    payment,
    usdRate,
    rateSource,
    rateUpdatedAt,
    customerNote,
  });
}

test('R1a (Q01): Perubahan ukuran, jumlah, catatan, tujuan, atau kurs segera menginvalidasi draf lama & menolak aksi revisi lama', () => {
  const store = createQuoteDraftStore();
  const snap1 = makeSnapshot({ lengthMm: '1500', qty: '3', customerNote: 'UJI INTERNAL' });
  const prep1 = store.prepareDraft(snap1);
  assert.equal(store.hasActiveDraft(), true);
  assert.equal(store.verifyActionRevision(prep1.revision, snap1.configKey), true);

  // Klik ganda pada snapshot yang sama bersifat idempoten
  const prep1Again = store.prepareDraft(snap1);
  assert.equal(prep1Again.reused, true);
  assert.equal(prep1Again.revision, prep1.revision);

  // Ubah panjang ke 1.600 & qty ke 4 (kasus audit Q01)
  const snap2 = makeSnapshot({ lengthMm: '1600', qty: '4', customerNote: 'UJI INTERNAL' });
  const syncRes = store.syncWithConfigKey(snap2.configKey);
  assert.equal(syncRes.invalidated, true);
  assert.equal(store.hasActiveDraft(), false);
  assert.equal(store.getState().status, 'stale');
  assert.equal(store.verifyActionRevision(prep1.revision, snap2.configKey), false);

  // Ubah catatan -> wajib invalidasi
  const prep2 = store.prepareDraft(snap2);
  const snapNoteChanged = makeSnapshot({ lengthMm: '1600', qty: '4', customerNote: 'Catatan baru & packing kayu' });
  assert.equal(store.syncWithConfigKey(snapNoteChanged.configKey).invalidated, true);
  assert.equal(store.verifyActionRevision(prep2.revision, snapNoteChanged.configKey), false);

  // Ubah kurs live terlambat -> wajib invalidasi
  const prep3 = store.prepareDraft(snapNoteChanged);
  const snapRateChanged = makeSnapshot({
    lengthMm: '1600',
    qty: '4',
    customerNote: 'Catatan baru & packing kayu',
    usdRate: 18431,
  });
  assert.equal(store.syncWithConfigKey(snapRateChanged.configKey).invalidated, true);
  assert.equal(store.verifyActionRevision(prep3.revision, snapRateChanged.configKey), false);
});

test('R1a (Q01): Pergantian Ducting 8 unit -> Blade 12 unit menginvalidasi ringkasan Ducting dan membentuk ringkasan Blade utuh', () => {
  const store = createQuoteDraftStore();
  const ductSnap = makeSnapshot({
    productId: 'ducting',
    materialId: 'ss201',
    finishId: 'satin',
    thicknessMm: 1.0,
    lengthMm: '2000',
    widthMm: '500',
    heightMm: '400',
    qty: '8',
  });
  const ductPrep = store.prepareDraft(ductSnap);

  const bladeSnap = makeSnapshot({
    productId: 'blade-custom',
    materialId: 'skd11',
    finishId: 'machined-gunmetal',
    thicknessMm: 4.0,
    lengthMm: '320',
    widthMm: '85',
    heightMm: '6',
    qty: '12',
  });
  const sync = store.syncWithConfigKey(bladeSnap.configKey);
  assert.equal(sync.invalidated, true);
  assert.equal(store.verifyActionRevision(ductPrep.revision, bladeSnap.configKey), false);

  const bladePrep = store.prepareDraft(bladeSnap);
  const bladeText = buildPublicQuoteSummary(bladePrep.snapshot);
  assert.match(bladeText, /Blade Custom Industri/);
  assert.match(bladeText, /12 unit/);
  assert.doesNotMatch(bladeText, /Ducting/i);
  assert.doesNotMatch(bladeText, /2000 mm/);
});

test('R1a (Q01 & Q04): Input tidak valid 9.999 mm menginvalidasi draf valid dan draf konsultasi menyimpan angka mentah tanpa harga/komponen lama', () => {
  const store = createQuoteDraftStore();
  const validSnap = makeSnapshot({ lengthMm: '1500', qty: '3' });
  const prep = store.prepareDraft(validSnap);

  const invalid = buildValidatedSpec({
    productId: 'bain-marie',
    materialId: 'ss304',
    finishId: 'hairline',
    thicknessMm: 1.2,
    lengthMm: '9999',
    widthMm: '700',
    heightMm: '850',
    qty: '3',
  });
  assert.equal(invalid.isValid, false);
  assert.equal(invalid.outOfRange, true);

  const inv = store.markInvalid();
  assert.equal(inv.invalidated, true);
  assert.equal(store.hasActiveDraft(), false);
  assert.equal(store.verifyActionRevision(prep.revision, null), false);

  const consultText = buildConsultationSummary({
    sourcePage: 'Konfigurator MPE',
    reason: 'out_of_range',
    productId: 'bain-marie',
    productName: 'Bain Marie Custom',
    materialId: 'ss304',
    finishId: 'hairline',
    rawDimensions: { lengthMm: '9999', widthMm: '700', heightMm: '850', thicknessMm: 1.2, qty: '3' },
    destinationLabel: 'Waru, Sidoarjo (Jawa Timur)',
    customerNote: 'Butuh panjang khusus 9,999 meter',
  });
  assert.match(consultText, /9999 mm/);
  assert.match(consultText, /Estimasi harga & ongkir otomatis dihentikan/);
  assert.doesNotMatch(consultText, /Rp\s?\d/);
  assert.doesNotMatch(consultText, /Komponen acuan/);
});

test('R1a (Q03): Ringkasan Makassar + Termin DP 30% 12 bln lengkap, tanpa Rp 0/ETA palsu saat ongkir belum diketahui, dan mailto di-encode sekali', () => {
  const note = 'UJI & Cek? Mohon packing kayu & kirim ke Gudang #2\nTersedia forklift.';
  const snap = makeSnapshot({
    productId: 'bain-marie',
    lengthMm: '1500',
    widthMm: '700',
    heightMm: '850',
    qty: '3',
    destinationId: 'makassar-panakkukang',
    paymentMode: 'termin',
    annualRatePercent: 12,
    months: 12,
    dpPercent: 30,
    customerNote: note,
  });

  assert.equal(snap.shipping.known, false);
  assert.equal(snap.shipping.costIdr, null);

  const text = buildPublicQuoteSummary(snap);
  assert.match(text, /Panakkukang, Makassar/);
  assert.match(text, /Ongkir perlu dikonfirmasi/);
  assert.doesNotMatch(text, /Estimasi ongkir simulasi:\s*Rp\s?0/);
  assert.doesNotMatch(text, /3-6 hari kerja/);
  assert.match(text, /Simulasi Termin DP 30%/);
  assert.match(text, /Belum termasuk PPN 11%/);
  assert.match(text, /Kurs acuan:/);
  assert.match(text, /Komponen acuan:/);
  assert.ok(text.includes(note));

  const href = buildMailtoHref({
    toEmail: 'ahmadimp@yahoo.co.id',
    subject: 'Penawaran & Cek? Bain Marie',
    body: text,
  });
  assert.ok(href.startsWith('mailto:ahmadimp@yahoo.co.id?subject='));
  assert.equal(href.includes('%2526'), false, 'Tidak boleh terjadi double encoding');
  const query = href.split('?')[1];
  const parsed = new URLSearchParams(query);
  assert.equal(parsed.get('subject'), 'Penawaran & Cek? Bain Marie');
  assert.equal(parsed.get('body'), text);
});

test('R1a (Q04 & Kode Tujuan Lama): Handoff sessionStorage & normalisasi kode tujuan lama bekerja aman', () => {
  assert.equal(normalizeDestinationId('sidoarjo-sby'), 'surabaya-rungkut');
  assert.equal(normalizeDestinationId('jabodetabek'), 'jakarta-cakung');
  assert.equal(normalizeDestinationId('kode-tidak-ada'), 'sidoarjo-waru');

  const mem = new Map();
  const fakeStorage = {
    setItem: (k, v) => mem.set(k, v),
    getItem: (k) => (mem.has(k) ? mem.get(k) : null),
    removeItem: (k) => mem.delete(k),
  };

  assert.equal(
    savePendingConsultationDraft(
      { productId: 'bain-marie', rawDimensions: { lengthMm: '9999' }, reason: 'out_of_range' },
      fakeStorage,
    ),
    true,
  );
  const loaded = loadPendingConsultationDraft(fakeStorage);
  assert.equal(loaded.productId, 'bain-marie');
  assert.equal(loaded.rawDimensions.lengthMm, '9999');

  clearPendingConsultationDraft(fakeStorage);
  assert.equal(loadPendingConsultationDraft(fakeStorage), null);
});

test('R1a (Q02 & Hard Gate): kontak/index.html memuat contact.js, bebas em dash, bebas string privat di src, dan WA terpisah dari telepon kantor', () => {
  const kontakHtml = fs.readFileSync(path.join(rootDir, 'kontak', 'index.html'), 'utf-8');
  assert.match(kontakHtml, /src="\/src\/pages\/contact\.js"/);
  assert.match(kontakHtml, /id="contact-draft-panel"/);
  assert.equal(kontakHtml.includes('\u2014'), false);

  const frontendFiles = [
    'src/core/quoteDraft.js',
    'src/pages/konfigurator.js',
    'src/pages/productDetail.js',
    'src/pages/contact.js',
    'src/styles/mpe-configurator.css',
  ];
  for (const rel of frontendFiles) {
    const content = fs.readFileSync(path.join(rootDir, rel), 'utf-8');
    assert.equal(content.includes('\u2014'), false, `${rel} tidak boleh mengandung em dash`);
    assert.equal(
      /wa\.me\/.*8537334/i.test(content),
      false,
      `${rel} tidak boleh memakai nomor telepon kantor sebagai WhatsApp`,
    );
  }
});
