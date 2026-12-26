import assert from 'node:assert/strict';
import test from 'node:test';
import { PRODUCTS, getProductById } from '../src/data/products.js';
import { buildValidatedSpec, getAllowedFinishesFor } from '../src/core/specEngine.js';
import { renderParametricBlueprint } from '../src/components/parametricBlueprint.js';

test('R2 (M01): Bain Marie tidak memaksakan 2 slot GN di bawah 790 mm dan membatasi ketebalan pelat 1.0-2.0 mm', () => {
  const p600 = buildValidatedSpec({
    productId: 'bain-marie',
    variantId: 'counter-glass',
    materialId: 'ss304',
    finishId: 'hairline',
    thicknessMm: 1.2,
    lengthMm: '600',
    widthMm: '700',
    heightMm: '850',
    qty: '1',
  });
  assert.equal(p600.isValid, true);
  assert.equal(p600.spec.components.panCount, 1, 'P=600 tidak boleh dipaksa 2 slot GN');
  assert.ok(p600.spec.components.feasibilityWarning);

  const p790 = buildValidatedSpec({
    productId: 'bain-marie',
    variantId: 'counter-glass',
    materialId: 'ss304',
    finishId: 'hairline',
    thicknessMm: 1.2,
    lengthMm: '790',
    widthMm: '700',
    heightMm: '850',
    qty: '1',
  });
  assert.equal(p790.spec.components.panCount, 2);

  const p1600 = buildValidatedSpec({
    productId: 'bain-marie',
    variantId: 'counter-glass',
    materialId: 'ss304',
    finishId: 'hairline',
    thicknessMm: 1.2,
    lengthMm: '1600',
    widthMm: '700',
    heightMm: '850',
    qty: '1',
  });
  assert.equal(p1600.spec.components.panCount, 4);

  // Pelat 6 mm ditolak untuk Bain Marie
  const badThick = buildValidatedSpec({
    productId: 'bain-marie',
    materialId: 'ss304',
    finishId: 'hairline',
    thicknessMm: 6.0,
    lengthMm: '1500',
    widthMm: '700',
    heightMm: '850',
    qty: '1',
  });
  assert.equal(badThick.isValid, false);
  assert.ok(badThick.errors.thicknessMm);
});

test('R2 (M02 & M05): Bak Urai mildSteel hanya powder coat; Drinking Outlet tidak memaksa 2 titik di 500 mm dan memisahkan manifold vs kabinet', () => {
  const mildFin = getAllowedFinishesFor('bak-urai-tembakau', 'mildSteel');
  assert.deepEqual(mildFin, ['powder-coat-blue', 'powder-coat-charcoal']);

  const do500 = buildValidatedSpec({
    productId: 'drinking-outlet',
    variantId: 'wall-manifold',
    materialId: 'ss304',
    finishId: 'mirror-chrome',
    thicknessMm: 1.5,
    lengthMm: '500',
    widthMm: '550',
    heightMm: '1050',
    qty: '1',
  });
  assert.equal(do500.isValid, true);
  assert.equal(do500.spec.components.tapCount, 1);
  assert.equal(
    do500.spec.components.items.some((i) => /kabinet/i.test(i.label)),
    false,
    'Manifold dinding tidak boleh mencantumkan kabinet',
  );

  const do1800 = buildValidatedSpec({
    productId: 'drinking-outlet',
    variantId: 'standing-cabinet',
    materialId: 'ss304',
    finishId: 'mirror-chrome',
    thicknessMm: 1.5,
    lengthMm: '1800',
    widthMm: '550',
    heightMm: '1050',
    qty: '1',
  });
  assert.equal(do1800.spec.components.tapCount, 5);
  assert.equal(
    do1800.spec.components.items.some((i) => /kabinet/i.test(i.label)),
    true,
  );
});

test('R2 (M04 & M06): Ducting bulat vs persegi, Elbow/Reducer & Custom Machine non-rangka memicu konsultasi, serta input ribuan ambigu 1.500 ditolak', () => {
  const duct = getProductById('ducting');
  const rect = buildValidatedSpec({
    productId: 'ducting',
    variantId: 'rect-straight',
    materialId: 'ss201',
    finishId: 'satin',
    thicknessMm: 1.0,
    lengthMm: '2000',
    widthMm: '1500',
    heightMm: '400',
    qty: '1',
  });
  assert.equal(rect.isValid, true);
  assert.equal(rect.spec.components.isRound, false);
  const rectSvg = renderParametricBlueprint({
    product: duct,
    variantId: 'rect-straight',
    lengthMm: 2000,
    widthMm: 1500,
    heightMm: 400,
    thicknessMm: 1.0,
    materialShortName: 'SS 201',
    components: rect.spec.components,
  });
  assert.match(rectSvg, />L 1500 mm</);

  const elbow = buildValidatedSpec({
    productId: 'ducting',
    variantId: 'elbow',
    materialId: 'ss201',
    finishId: 'satin',
    thicknessMm: 1.0,
    lengthMm: '1000',
    widthMm: '500',
    heightMm: '400',
    qty: '1',
  });
  assert.equal(elbow.consultationRequired, true);

  const rejectMachine = buildValidatedSpec({
    productId: 'custom-machine',
    variantId: 'reject-cigarette',
    materialId: 'ss304',
    finishId: 'hairline',
    thicknessMm: 2.0,
    lengthMm: '1600',
    widthMm: '950',
    heightMm: '1450',
    qty: '1',
  });
  assert.equal(rejectMachine.consultationRequired, true);

  // Format ribuan ambigu "1.500" wajib ditolak secara eksplisit (tidak diam-diam dibaca 1,5 mm)
  const ambig = buildValidatedSpec({
    productId: 'bain-marie',
    materialId: 'ss304',
    finishId: 'hairline',
    thicknessMm: 1.2,
    lengthMm: '1.500',
    widthMm: '700',
    heightMm: '850',
    qty: '1',
  });
  assert.equal(ambig.isValid, false);
  assert.match(ambig.errors.lengthMm, /1500 mm = 150 cm/);
});

test('R2: Uji batas min-1, min, maks, maks+1 untuk semua 6 produk & 3 sumbu', () => {
  for (const p of PRODUCTS) {
    for (const [axis, key] of [
      ['length', 'lengthMm'],
      ['width', 'widthMm'],
      ['height', 'heightMm'],
    ]) {
      const lim = p.limits[axis];
      const base = {
        productId: p.id,
        variantId: p.id === 'ducting' ? 'rect-straight' : p.defaultVariant,
        materialId: p.defaultMaterial,
        finishId: p.defaultFinish,
        thicknessMm: p.defaultThickness,
        lengthMm: String(p.defaults.length),
        widthMm: String(p.defaults.width),
        heightMm: String(p.defaults.height),
        qty: '1',
      };
      assert.equal(buildValidatedSpec({ ...base, [key]: String(lim.min - 1) }).isValid, false);
      assert.equal(buildValidatedSpec({ ...base, [key]: String(lim.min) }).isValid, true);
      assert.equal(buildValidatedSpec({ ...base, [key]: String(lim.max) }).isValid, true);
      assert.equal(buildValidatedSpec({ ...base, [key]: String(lim.max + 1) }).isValid, false);
    }
  }
});
