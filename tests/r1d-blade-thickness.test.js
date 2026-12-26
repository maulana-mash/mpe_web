import assert from 'node:assert/strict';
import test from 'node:test';
import { getProductById } from '../src/data/products.js';
import { buildValidatedSpec } from '../src/core/specEngine.js';
import { calculateFabricationPrice } from '../src/core/pricing.js';
import { renderParametricBlueprint } from '../src/components/parametricBlueprint.js';
import { buildPublicQuoteSummary, createQuoteSnapshot } from '../src/core/quoteDraft.js';
import { calculateShippingEstimate } from '../src/core/shipping.js';

test('R1d (M03): Blade Custom 2, 3, 4, 5, 6, 25 mm memakai tebal bilah tunggal tanpa lantai diam-diam 4 mm', () => {
  const blade = getProductById('blade-custom');
  const unitPrices = [];

  for (const tMm of [2, 3, 4, 5, 6, 25]) {
    const val = buildValidatedSpec({
      productId: 'blade-custom',
      materialId: 'skd11',
      finishId: 'machined-gunmetal',
      thicknessMm: 4.0, // nilai pelat lama tidak boleh memaksa 2 atau 3 mm menjadi 4 mm
      lengthMm: '320',
      widthMm: '85',
      heightMm: String(tMm),
      qty: '1',
    });
    assert.equal(val.isValid, true, `Tebal bilah ${tMm} mm harus valid`);
    assert.equal(val.spec.thicknessMm, tMm, `spec.thicknessMm harus sama dengan tebal bilah ${tMm} mm`);

    const svg = renderParametricBlueprint({
      product: blade,
      lengthMm: val.spec.lengthMm,
      widthMm: val.spec.widthMm,
      heightMm: val.spec.heightMm,
      thicknessMm: val.spec.thicknessMm,
      materialShortName: 'SKD11',
      components: val.spec.components,
    });
    assert.match(svg, new RegExp(`>t ${tMm} mm<`), `SVG harus berlabel tepat t ${tMm} mm`);
    assert.match(svg, new RegExp(`Tebal bilah ${tMm} mm \\(skematis\\)`));

    const pricing = calculateFabricationPrice({
      product: blade,
      materialId: val.spec.materialId,
      finishId: val.spec.finishId,
      thicknessMm: val.spec.thicknessMm,
      lengthMm: val.spec.lengthMm,
      widthMm: val.spec.widthMm,
      heightMm: val.spec.heightMm,
      qty: 1,
      usdToIdr: 16200,
    });
    unitPrices.push(pricing.unitIdr);

    const ship = calculateShippingEstimate({
      lengthMm: 320,
      widthMm: 85,
      heightMm: tMm,
      unitMassKg: pricing.unitMassKg,
      qty: 1,
      destinationId: 'sidoarjo-waru',
    });
    const snap = createQuoteSnapshot({
      spec: val.spec,
      pricing,
      shipping: { ...ship, status: 'ok' },
      payment: { mode: 'current' },
      usdRate: 16200,
      rateSource: 'Simulasi',
      rateUpdatedAt: '2026-12-26',
    });
    const summary = buildPublicQuoteSummary(snap);
    assert.match(summary, new RegExp(`Tebal Bilah ${tMm} mm`));
    assert.doesNotMatch(summary, /pelat 4 mm/i, 'Ringkasan Blade 2 mm tidak boleh menyebut pelat 4 mm');
  }

  // Harga 2 mm < 3 mm < 4 mm < 5 mm < 6 mm < 25 mm (monoton naik)
  for (let i = 1; i < unitPrices.length; i += 1) {
    assert.ok(unitPrices[i] > unitPrices[i - 1], `Harga harus naik saat tebal bilah bertambah (${unitPrices.join(' < ')})`);
  }

  // Uji di luar batas (1 mm & 26 mm) ditolak tanpa mengubah angka mentah
  for (const bad of ['1', '26']) {
    const out = buildValidatedSpec({
      productId: 'blade-custom',
      materialId: 'skd11',
      finishId: 'machined-gunmetal',
      thicknessMm: 4,
      lengthMm: '320',
      widthMm: '85',
      heightMm: bad,
      qty: '1',
    });
    assert.equal(out.isValid, false);
    assert.equal(out.outOfRange, true);
    assert.equal(out.rawInput.heightMm, bad);
  }
});
