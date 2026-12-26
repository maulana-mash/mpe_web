import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { PRODUCTS } from '../src/data/products.js';
import { buildValidatedSpec } from '../src/core/specEngine.js';
import { renderParametricBlueprint } from '../src/components/parametricBlueprint.js';
import { buildLocalBusinessJsonLd, buildProductJsonLd } from '../src/core/seoSchema.js';

const rootDir = path.resolve(fileURLToPath(new URL('..', import.meta.url)));

test('F7: Seluruh 6 produk lolos buildValidatedSpec & merender Blueprint 2D konsisten; Custom Machine menandai konsultasi teknik', () => {
  assert.equal(PRODUCTS.length, 6);
  for (const p of PRODUCTS) {
    const res = buildValidatedSpec({
      productId: p.id,
      materialId: p.defaultMaterial,
      finishId: p.defaultFinish,
      thicknessMm: p.defaultThickness,
      lengthMm: String(p.defaults.length),
      widthMm: String(p.defaults.width),
      heightMm: String(p.defaults.height),
      qty: String(p.defaults.qty),
    });
    assert.equal(res.isValid, true, `${p.id} default harus valid`);
    assert.ok(res.spec.components.items.length >= 2, `${p.id} harus memiliki daftar komponen`);

    const svg = renderParametricBlueprint({
      product: p,
      lengthMm: res.spec.lengthMm,
      widthMm: res.spec.widthMm,
      heightMm: res.spec.heightMm,
      thicknessMm: res.spec.thicknessMm,
      materialShortName: p.defaultMaterial,
      components: res.spec.components,
    });
    assert.match(svg, /<svg\b/, `${p.id} harus menghasilkan SVG valid`);

    if (p.id === 'custom-machine') {
      assert.equal(res.spec.components.requiresEngineeringConsultation, false);
      assert.ok(res.spec.components.scopeWarning && res.spec.components.scopeWarning.length > 0, 'feeding-frame harus menyertakan scopeWarning');
      const consultRes = buildValidatedSpec({
        productId: p.id,
        variantId: 'reject-cigarette',
        materialId: p.defaultMaterial,
        finishId: p.defaultFinish,
        thicknessMm: p.defaultThickness,
        lengthMm: String(p.defaults.length),
        widthMm: String(p.defaults.width),
        heightMm: String(p.defaults.height),
        qty: String(p.defaults.qty),
      });
      assert.equal(consultRes.spec.components.requiresEngineeringConsultation, true);
    }
  }
});

test('F7: vite.config.js menghasilkan robots.txt (blokir /admin/ & /api/) serta sitemap.xml, dan JSON-LD bebas klaim palsu', () => {
  const viteCfg = fs.readFileSync(path.join(rootDir, 'vite.config.js'), 'utf-8');
  assert.match(viteCfg, /fileName:\s*'robots\.txt'/);
  assert.match(viteCfg, /Disallow:\s*\/admin\//);
  assert.match(viteCfg, /Disallow:\s*\/api\//);
  assert.match(viteCfg, /fileName:\s*'sitemap\.xml'/);

  const org = buildLocalBusinessJsonLd();
  assert.equal(org.foundingDate, '1995-09-04');
  assert.equal('aggregateRating' in org, false, 'Dilarang menyisipkan rating fiktif');

  const prod = buildProductJsonLd(PRODUCTS[0]);
  assert.equal('aggregateRating' in prod, false);
  assert.equal('review' in prod, false);
});
