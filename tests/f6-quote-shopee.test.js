import assert from 'node:assert/strict';
import test from 'node:test';
import { evaluateShopeeOption, submitQuoteRequest } from '../src/core/quoteSubmit.js';

test('F6 (T11): HTTP 500 HTML, HTTP 200 HTML, JSON rusak, dan offline semuanya wajib berstatus not_sent (Belum terkirim)', async () => {
  const scenarios = [
    { name: 'HTTP 500 HTML', fn: async () => ({ ok: false, status: 500, headers: { get: () => 'text/html' }, json: async () => ({}) }) },
    { name: 'HTTP 200 HTML', fn: async () => ({ ok: true, status: 200, headers: { get: () => 'text/html' }, json: async () => ({}) }) },
    { name: 'JSON rusak', fn: async () => ({ ok: true, status: 200, headers: { get: () => 'application/json' }, json: async () => { throw new SyntaxError('Bad JSON'); } }) },
    { name: 'Offline error', fn: async () => { throw new TypeError('Failed to fetch'); } },
  ];

  for (const sc of scenarios) {
    const res = await submitQuoteRequest({ payload: { name: 'Budi' }, idempotencyKey: 'req_test', fetchImpl: sc.fn });
    assert.equal(res.status, 'not_sent', `${sc.name} wajib berstatus not_sent`);
    assert.equal(res.label, 'Belum terkirim');
    assert.equal(res.id, null);
  }
});

test('F6 (T11): Sukses simpan namun email gagal tetap berstatus recorded dan memiliki ID referensi server', async () => {
  const fakeFetch = async () => ({
    ok: true,
    status: 200,
    headers: { get: () => 'application/json' },
    json: async () => ({
      ok: true,
      status: 'recorded',
      id: 'MPE-20261225-ABCDEF',
      mailSent: false,
      notificationStatus: 'Permintaan tercatat di sistem admin; notifikasi email belum terkirim.',
    }),
  });
  const res = await submitQuoteRequest({ payload: { name: 'Budi' }, idempotencyKey: 'req_1', fetchImpl: fakeFetch });
  assert.equal(res.status, 'recorded');
  assert.equal(res.id, 'MPE-20261225-ABCDEF');
  assert.equal(res.mailSent, false);
});

test('F6 (T12): Tanpa listing Shopee menampilkan Tanya ketersediaan; listing valid dengan ukuran berbeda memberi peringatan', () => {
  const empty = evaluateShopeeOption({ available: false, url: '' }, { lengthMm: 1500, widthMm: 700, heightMm: 850 });
  assert.equal(empty.canOpenShopee, false);
  assert.equal(empty.ctaLabel, 'Tanya ketersediaan');

  const valid = evaluateShopeeOption(
    {
      available: true,
      url: 'https://shopee.co.id/product/12345/67890',
      standardDimsMm: { length: 1200, width: 700, height: 850 },
    },
    { lengthMm: 1500, widthMm: 700, heightMm: 850 },
  );
  assert.equal(valid.canOpenShopee, true);
  assert.match(valid.sizeMismatchWarning, /berbeda dengan ukuran custom/i);
});
