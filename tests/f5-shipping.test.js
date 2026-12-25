import assert from 'node:assert/strict';
import test from 'node:test';
import {
  calculateShippingEstimate,
  computeGrandTotalWithSelectedShipping,
  createShippingRateClient,
} from '../src/core/shipping.js';

test('F5 (T10): 1 unit vs 100 unit ke tujuan sama tidak boleh menghasilkan tarif datar sama; 100 unit wajib hitung rit / angkutan khusus', () => {
  const ship1 = calculateShippingEstimate({
    lengthMm: 1500,
    widthMm: 700,
    heightMm: 850,
    unitMassKg: 60,
    qty: 1,
    destinationId: 'surabaya-rungkut',
  });
  const ship100 = calculateShippingEstimate({
    lengthMm: 1500,
    widthMm: 700,
    heightMm: 850,
    unitMassKg: 60,
    qty: 100,
    destinationId: 'surabaya-rungkut',
  });

  assert.equal(ship1.recommendedMode, 'armada');
  assert.equal(ship1.trips, 1);
  assert.ok(ship1.estimatedCostIdr > 0);

  assert.ok(ship100.trips > 5, `100 unit Bain Marie harus butuh banyak rit (terhitung ${ship100.trips} rit)`);
  assert.equal(ship100.recommendedMode, 'needs_confirmation', '100 unit harus diarahkan ke penawaran angkutan khusus proyek');
  assert.equal(ship100.estimatedCostIdr, null, 'Tidak boleh memalsukan Rp 0 atau tarif 1 rit untuk 100 unit');
});

test('F5 (T10): Tarif terpilih Rp 123.456 masuk tepat sekali ke grand total; tanpa layanan menampilkan Ongkir perlu dikonfirmasi', () => {
  const withShip = computeGrandTotalWithSelectedShipping(10_000_000, {
    id: 'test-svc',
    serviceName: 'Kargo Uji',
    costIdr: 123_456,
  });
  assert.equal(withShip.shippingCostIdr, 123_456);
  assert.equal(withShip.grandTotalIdr, 10_123_456);

  const noShip = computeGrandTotalWithSelectedShipping(10_000_000, null);
  assert.equal(noShip.grandTotalIdr, null);
  assert.match(noShip.shippingLabel, /Ongkir perlu dikonfirmasi/i);
});

test('F5 (T10): Respons kedaluwarsa saat tujuan berubah di tengah permintaan diabaikan (stale=true)', async () => {
  let callIdx = 0;
  const fakeFetch = (_url, { signal }) =>
    new Promise((resolve, reject) => {
      const idx = ++callIdx;
      const delay = idx === 1 ? 80 : 15;
      const timer = setTimeout(() => {
        resolve({
          ok: true,
          status: 200,
          headers: { get: () => 'application/json' },
          json: async () => ({ ok: true, mode: 'demo', services: [{ id: `svc-${idx}`, costIdr: idx * 10000 }] }),
        });
      }, delay);
      signal.addEventListener('abort', () => {
        clearTimeout(timer);
        const err = new Error('Aborted');
        err.name = 'AbortError';
        reject(err);
      });
    });

  const client = createShippingRateClient(fakeFetch);
  const p1 = client.requestRates({ payload: { destinationSubdistrictId: 2103 } });
  const p2 = client.requestRates({ payload: { destinationSubdistrictId: 6155 } });

  const [r1, r2] = await Promise.all([p1, p2]);
  assert.equal(r1.stale, true, 'Permintaan pertama yang dibatalkan harus ditandai stale');
  assert.equal(r2.stale, false, 'Permintaan kedua yang terbaru harus diproses');
  assert.equal(r2.services[0].id, 'svc-2');
});
