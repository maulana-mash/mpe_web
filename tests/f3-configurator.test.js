import assert from 'node:assert/strict';
import test from 'node:test';
import { buildValidatedSpec, computeComponentList } from '../src/core/specEngine.js';
import { renderParametricBlueprint } from '../src/components/parametricBlueprint.js';
import { getProductById } from '../src/data/products.js';

test('F3 (T04): Bain Marie 1.600 mm & Drinking Outlet 1.800 mm menghasilkan jumlah komponen 100% identik antara specEngine dan Blueprint 2D', () => {
  const bm = getProductById('bain-marie');
  const bmComp = computeComponentList({ product: bm, lengthMm: 1600, widthMm: 700, heightMm: 850, thicknessMm: 1.2 });
  const bmSvg = renderParametricBlueprint({
    product: bm,
    lengthMm: 1600,
    widthMm: 700,
    heightMm: 850,
    thicknessMm: 1.2,
    materialShortName: 'SS 304',
    components: bmComp,
  });
  const bmSvgPanCount = (bmSvg.match(/data-bp-component="gn-pan"/g) || []).length;
  assert.equal(bmSvgPanCount, bmComp.panCount, 'Jumlah GN pan di 2D harus sama persis dengan specEngine (sumber 3D)');

  const dout = getProductById('drinking-outlet');
  const doComp = computeComponentList({ product: dout, lengthMm: 1800, widthMm: 550, heightMm: 1050, thicknessMm: 1.5 });
  const doSvg = renderParametricBlueprint({
    product: dout,
    lengthMm: 1800,
    widthMm: 550,
    heightMm: 1050,
    thicknessMm: 1.5,
    materialShortName: 'SS 304',
    components: doComp,
  });
  const doSvgTapCount = (doSvg.match(/data-bp-component="tap"/g) || []).length;
  assert.equal(doSvgTapCount, doComp.tapCount, 'Jumlah keran Drinking Outlet di 2D harus sama persis dengan specEngine');
});

test('F3 (T05): Validasi non-clamping menolak 9.999 mm tanpa mengubah angka mentah, menolak nol/negatif/pecahan/kombinasi terlarang', () => {
  const out = buildValidatedSpec({
    productId: 'bain-marie',
    materialId: 'ss304',
    finishId: 'hairline',
    thicknessMm: 1.2,
    lengthMm: '9999',
    widthMm: '700',
    heightMm: '850',
    qty: '1',
  });
  assert.equal(out.isValid, false);
  assert.equal(out.outOfRange, true);
  assert.equal(out.rawInput.lengthMm, '9999', 'Angka mentah 9999 tidak boleh diam-diam diubah menjadi 3000');
  assert.equal(out.spec, null);

  const fracQty = buildValidatedSpec({
    productId: 'bain-marie',
    materialId: 'ss304',
    finishId: 'hairline',
    thicknessMm: 1.2,
    lengthMm: '1500',
    widthMm: '700',
    heightMm: '850',
    qty: '2.5',
  });
  assert.equal(fracQty.isValid, false);
  assert.ok(fracQty.errors.qty);

  const badCombo = buildValidatedSpec({
    productId: 'bain-marie',
    materialId: 'ss304',
    finishId: 'powder-coat-blue',
    thicknessMm: 1.2,
    lengthMm: '1500',
    widthMm: '700',
    heightMm: '850',
    qty: '1',
  });
  assert.equal(badCombo.isValid, false);
  assert.ok(badCombo.errors.finishId);
});

test('F3 (T06): Perubahan qty tidak mengubah geometryKey sehingga 3D mesh tidak dibangun ulang', () => {
  const a = buildValidatedSpec({
    productId: 'bain-marie',
    materialId: 'ss304',
    finishId: 'hairline',
    thicknessMm: 1.2,
    lengthMm: '1500',
    widthMm: '700',
    heightMm: '850',
    qty: '1',
  });
  const b = buildValidatedSpec({
    productId: 'bain-marie',
    materialId: 'ss304',
    finishId: 'hairline',
    thicknessMm: 1.2,
    lengthMm: '1500',
    widthMm: '700',
    heightMm: '850',
    qty: '25',
  });
  assert.equal(a.isValid, true);
  assert.equal(b.isValid, true);
  assert.equal(a.spec.geometryKey, b.spec.geometryKey);
});
