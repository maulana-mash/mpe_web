import assert from 'node:assert/strict';
import test from 'node:test';
import { PRODUCTS } from '../src/data/products.js';
import { calculateGeometryMass } from '../src/core/pricing.js';
import {
  DESTINATION_SUBDISTRICTS,
  SHIPPING_STATUS,
  calculateShippingEstimate,
  computeGrandTotalWithSelectedShipping,
  createShippingRateClient,
} from '../src/core/shipping.js';

const CORE_12_DEST_IDS = DESTINATION_SUBDISTRICTS.slice(0, 12).map((d) => d.id);

test('R1b (S01): Seluruh 216 kombinasi (6 produk x 12 tujuan x 1/3/100 unit) memiliki 0 tarif Rp 0 palsu & 0 ETA palsu saat biaya null', () => {
  let checked = 0;
  for (const product of PRODUCTS) {
    const { unitMassKg } = calculateGeometryMass({
      geometry: product.geometry,
      lengthMm: product.defaults.length,
      widthMm: product.defaults.width,
      heightMm: product.defaults.height,
      thicknessMm: product.defaultThickness,
      materialId: product.defaultMaterial,
    });
    for (const destId of CORE_12_DEST_IDS) {
      for (const qty of [1, 3, 100]) {
        const res = calculateShippingEstimate({
          lengthMm: product.defaults.length,
          widthMm: product.defaults.width,
          heightMm: product.defaults.height,
          unitMassKg,
          qty,
          destinationId: destId,
        });
        checked += 1;
        if (res.estimatedCostIdr === null) {
          assert.equal(res.status, SHIPPING_STATUS.NEEDS_CONFIRMATION, `${product.id}/${destId}/qty=${qty}`);
          assert.equal(res.eta, '', `ETA wajib kosong bila tarif null (${product.id}/${destId}/qty=${qty})`);
        } else {
          assert.ok(res.estimatedCostIdr > 0, `Mode auto tidak boleh menghasilkan Rp 0 (${product.id}/${destId}/qty=${qty})`);
          assert.equal(res.status, SHIPPING_STATUS.AVAILABLE);
        }
      }
    }
  }
  assert.equal(checked, 216);
});

test('R1b (S02): Inisialisasi awal tujuan pertama (Waru) konsisten 100% dengan pemilihan ulang Waru', () => {
  const firstId = DESTINATION_SUBDISTRICTS[0].id;
  assert.equal(firstId, 'sidoarjo-waru');
  const firstRun = calculateShippingEstimate({
    lengthMm: 1500,
    widthMm: 700,
    heightMm: 850,
    unitMassKg: 58,
    qty: 1,
    destinationId: firstId,
  });
  const secondRun = calculateShippingEstimate({
    lengthMm: 1500,
    widthMm: 700,
    heightMm: 850,
    unitMassKg: 58,
    qty: 1,
    destinationId: 'sidoarjo-waru',
  });
  assert.equal(firstRun.estimatedCostIdr, secondRun.estimatedCostIdr);
  assert.equal(firstRun.destinationId, 'sidoarjo-waru');
});

test('R1b (S03): Tujuan tambahan luar Jawa, tujuan tidak terlayani, pickup Rp 0 terverifikasi, & single inclusion Rp 123.456', () => {
  const outerIds = [
    'ntb-mataram',
    'ntt-kupang',
    'maluku-ambon',
    'malut-ternate',
    'papua-jayapura',
    'papuabarat-sorong',
    'kepri-batam',
    'babel-pangkalpinang',
    'custom-unlisted',
  ];
  for (const id of outerIds) {
    const res = calculateShippingEstimate({
      lengthMm: 1500,
      widthMm: 700,
      heightMm: 850,
      unitMassKg: 58,
      qty: 1,
      destinationId: id,
    });
    assert.equal(res.status, SHIPPING_STATUS.NEEDS_CONFIRMATION, `${id} harus perlu konfirmasi tanpa tarif fiktif`);
    assert.equal(res.estimatedCostIdr, null);
    assert.equal(res.eta, '');
  }

  const unserv = calculateShippingEstimate({
    lengthMm: 320,
    widthMm: 85,
    heightMm: 6,
    unitMassKg: 1.5,
    qty: 1,
    destinationId: 'unserviceable-remote',
  });
  assert.equal(unserv.status, SHIPPING_STATUS.UNSERVICEABLE);
  assert.equal(unserv.estimatedCostIdr, null);

  const pickup = calculateShippingEstimate({
    lengthMm: 1500,
    widthMm: 700,
    heightMm: 850,
    unitMassKg: 58,
    qty: 1,
    destinationId: 'medan-kota',
    preferredServiceId: 'pickup',
  });
  assert.equal(pickup.status, SHIPPING_STATUS.PICKUP);
  assert.equal(pickup.estimatedCostIdr, 0);

  const grand = computeGrandTotalWithSelectedShipping(8_348_889, { id: 'ka-test', serviceName: 'Kargo Uji', costIdr: 123_456 });
  assert.equal(grand.grandTotalIdr, 8_472_345);

  const rejectedZero = computeGrandTotalWithSelectedShipping(8_348_889, { id: 'fake-zero', serviceName: 'Palsu', costIdr: 0 });
  assert.equal(rejectedZero.grandTotalIdr, null);
  assert.equal(rejectedZero.status, SHIPPING_STATUS.NEEDS_CONFIRMATION);
});

test('R1b (S03): Respons kedaluwarsa tetap diabaikan walau fetch tidak langsung throw AbortError', async () => {
  let seq = 0;
  const slowFetch = () =>
    new Promise((resolve) => {
      const id = ++seq;
      setTimeout(
        () =>
          resolve({
            ok: true,
            status: 200,
            headers: { get: () => 'application/json' },
            json: async () => ({ ok: true, mode: 'demo', services: [{ id: `s-${id}`, costIdr: id * 50000 }] }),
          }),
        id === 1 ? 60 : 10,
      );
    });
  const client = createShippingRateClient(slowFetch);
  const p1 = client.requestRates({ payload: { dest: 1 } });
  const p2 = client.requestRates({ payload: { dest: 2 } });
  const [r1, r2] = await Promise.all([p1, p2]);
  assert.equal(r1.stale, true);
  assert.equal(r2.stale, false);
  assert.equal(r2.services[0].id, 's-2');
});
