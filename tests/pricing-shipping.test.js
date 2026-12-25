import assert from 'node:assert/strict';
import test from 'node:test';
import { FACILITIES, FINISHES, PRODUCTS, getProductById } from '../src/data/products.js';
import { calculateCompounding, calculateFabricationPrice, calculateGeometryMass } from '../src/core/pricing.js';
import { calculateShippingEstimate } from '../src/core/shipping.js';

test('Semua 6 produk MPE dan 10 fasilitas workshop tersedia dengan deskripsi valid', () => {
  assert.equal(PRODUCTS.length, 6);
  assert.equal(FACILITIES.length, 10);
  for (const p of PRODUCTS) {
    assert.ok(!p.shortDesc.toLowerCase().includes('roasting kopi'), `Deskripsi ${p.id} masih mengandung teks kopi`);
    assert.ok(p.limits.length.min < p.limits.length.max);
    assert.ok(p.defaults.length >= p.limits.length.min && p.defaults.length <= p.limits.length.max);
    assert.ok(FINISHES[p.defaultFinish], `Default finish ${p.defaultFinish} harus terdaftar`);
  }
});

test('Lapis 1: Harga fabrikasi skalabel terhadap kurs USD, diskon borongan, dan finishing Mirror Chrome', () => {
  const bm = getProductById('bain-marie');
  const pHairline = calculateFabricationPrice({
    product: bm,
    materialId: 'ss304',
    finishId: 'hairline',
    thicknessMm: 1.2,
    lengthMm: 1500,
    widthMm: 700,
    heightMm: 850,
    qty: 1,
    usdToIdr: 16000,
  });
  const pMirror = calculateFabricationPrice({
    product: bm,
    materialId: 'ss304',
    finishId: 'mirror-chrome',
    thicknessMm: 1.2,
    lengthMm: 1500,
    widthMm: 700,
    heightMm: 850,
    qty: 1,
    usdToIdr: 16000,
  });
  const p10 = calculateFabricationPrice({
    product: bm,
    materialId: 'ss304',
    finishId: 'hairline',
    thicknessMm: 1.2,
    lengthMm: 1500,
    widthMm: 700,
    heightMm: 850,
    qty: 10,
    usdToIdr: 16000,
  });
  const pHigherUsd = calculateFabricationPrice({
    product: bm,
    materialId: 'ss304',
    finishId: 'hairline',
    thicknessMm: 1.2,
    lengthMm: 1500,
    widthMm: 700,
    heightMm: 850,
    qty: 1,
    usdToIdr: 17600,
  });

  assert.ok(pMirror.unitIdr > pHairline.unitIdr, 'Finishing Mirror Chrome (#8) harus menambah biaya proses dibanding Hairline standar');
  assert.ok(pMirror.breakdownUsd.finish > 0, 'Komponen biaya finishing USD harus terhitung');
  assert.ok(p10.unitIdr < pHairline.unitIdr, 'Harga per unit 10 unit harus lebih rendah dari 1 unit (diskon borongan)');
  assert.ok(Math.abs(pHigherUsd.unitIdr / pHairline.unitIdr - 1.1) < 0.002, 'Kenaikan kurs USD +10% harus menaikkan harga IDR +10%');
});

test('Lapis 2: Rumus Compounding Interest A = P(1 + r/n)^(n*t) akurat untuk eskalasi dan termin', () => {
  const esc = calculateCompounding({
    principalIdr: 100_000_000,
    annualRatePercent: 12,
    months: 12,
    compoundsPerYear: 12,
    mode: 'escalation',
  });
  assert.equal(esc.projectedTotalIdr, 112_682_503);
  assert.equal(esc.deltaIdr, 12_682_503);

  const termin = calculateCompounding({
    principalIdr: 100_000_000,
    annualRatePercent: 12,
    months: 6,
    compoundsPerYear: 12,
    mode: 'termin',
    dpPercent: 30,
  });
  assert.equal(termin.dpIdr, 30_000_000);
  assert.equal(termin.projectedTotalIdr, 104_306_411);
  assert.ok(termin.monthlyInstallmentIdr > 12_000_000);
});

test('Ongkir otomatis: Blade ringkas pakai Reguler, Bain Marie besar pakai Kargo / Armada', () => {
  const bladeMass = calculateGeometryMass({
    geometry: 'blade-plate',
    lengthMm: 300,
    widthMm: 80,
    heightMm: 6,
    thicknessMm: 4,
    materialId: 'skd11',
  });
  const shipSmall = calculateShippingEstimate({
    lengthMm: 300,
    widthMm: 80,
    heightMm: 6,
    unitMassKg: bladeMass.unitMassKg,
    qty: 2,
    destinationId: 'jabodetabek',
  });
  assert.equal(shipSmall.recommendedMode, 'reguler');

  const shipLarge = calculateShippingEstimate({
    lengthMm: 1800,
    widthMm: 800,
    heightMm: 900,
    unitMassKg: 65,
    qty: 4,
    destinationId: 'sidoarjo-sby',
  });
  assert.equal(shipLarge.recommendedMode, 'armada');
  assert.ok(shipLarge.volCargoKg > shipLarge.actualWeightKg);
});
