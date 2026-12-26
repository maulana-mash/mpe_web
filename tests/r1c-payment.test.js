import assert from 'node:assert/strict';
import test from 'node:test';
import {
  calculateCompounding,
  calculateReducingBalanceSchedule,
  fetchLiveUsdIdr,
  validatePaymentParams,
} from '../src/core/pricing.js';

test('R1c (P01): DP 100% menghasilkan DP penuh = pokok, sisa 0, tambahan 0, cicilan 0, jadwal kosong', () => {
  const res = calculateCompounding({
    principalIdr: 22_316_893,
    annualRatePercent: 12,
    months: 12,
    compoundsPerYear: 12,
    mode: 'termin',
    dpPercent: 100,
  });
  assert.equal(res.dpIdr, 22_316_893);
  assert.equal(res.remainingPrincipal, 0);
  assert.equal(res.deltaIdr, 0);
  assert.equal(res.monthlyInstallmentIdr, 0);
  assert.equal(res.lastInstallmentIdr, 0);
  assert.equal(res.projectedTotalIdr, 22_316_893);
  assert.equal(res.schedule.length, 0);
});

test('R1c (P02): Validasi pembayaran menolak negatif, nol bulan, di luar batas, kosong, dan bulan pecahan tanpa silent clamping', () => {
  const cases = [
    { name: 'negatif & nol', input: { mode: 'termin', annualRatePercent: '-1', months: '0', dpPercent: '-1' } },
    { name: 'di luar batas atas', input: { mode: 'termin', annualRatePercent: '50', months: '48', dpPercent: '120' } },
    { name: 'kolom kosong', input: { mode: 'termin', annualRatePercent: '', months: '', dpPercent: '' } },
    { name: 'bulan pecahan 1.5', input: { mode: 'termin', annualRatePercent: '8', months: '1.5', dpPercent: '25' } },
    { name: 'proyeksi bulan 0', input: { mode: 'escalation', annualRatePercent: '12', months: '0' } },
  ];
  for (const c of cases) {
    const chk = validatePaymentParams(c.input);
    assert.equal(chk.isValid, false, `${c.name} wajib ditolak`);
    assert.ok(Object.keys(chk.errors).length >= 1);
  }

  assert.equal(
    validatePaymentParams({ mode: 'termin', annualRatePercent: '12', months: '12', dpPercent: '100' }).isValid,
    true,
  );
  assert.equal(
    validatePaymentParams({ mode: 'termin', annualRatePercent: '0', months: '6', dpPercent: '30' }).isValid,
    true,
  );
});

test('R1c (P03): Angka eksak audit 22.316.893 & 100.000.000 serta rekonsiliasi tepat sampai rupiah terakhir', () => {
  // Proyeksi 22.316.893 @ 12%, 12 bln -> 25.147.234
  const esc1 = calculateCompounding({
    principalIdr: 22_316_893,
    annualRatePercent: 12,
    months: 12,
    compoundsPerYear: 12,
    mode: 'escalation',
  });
  assert.equal(esc1.projectedTotalIdr, 25_147_234);
  assert.equal(esc1.deltaIdr, 2_830_341);

  // Proyeksi 100.000.000 @ 12%, 12 bln -> 112.682.503
  const esc2 = calculateCompounding({
    principalIdr: 100_000_000,
    annualRatePercent: 12,
    months: 12,
    compoundsPerYear: 12,
    mode: 'escalation',
  });
  assert.equal(esc2.projectedTotalIdr, 112_682_503);

  // Termin DP 30%, 12%, 12 bln -> DP 6.695.068, 11x 1.466.922, ke-12 1.466.921, total tepat 24.298.131
  const t12 = calculateCompounding({
    principalIdr: 22_316_893,
    annualRatePercent: 12,
    months: 12,
    compoundsPerYear: 12,
    mode: 'termin',
    dpPercent: 30,
  });
  assert.equal(t12.dpIdr, 6_695_068);
  assert.equal(t12.projectedTotalIdr, 24_298_131);
  assert.equal(t12.monthlyInstallmentIdr, 1_466_922);
  assert.equal(t12.lastInstallmentIdr, 1_466_921);
  const sumT12 = t12.dpIdr + t12.schedule.reduce((a, r) => a + r.paymentIdr, 0);
  assert.equal(sumT12, t12.projectedTotalIdr, 'DP + jumlah seluruh jadwal harus persis sama dengan total');

  // Termin DP 30%, 8.5%, 6 bln -> jumlah persis sama dengan total
  const t6 = calculateCompounding({
    principalIdr: 22_316_893,
    annualRatePercent: 8.5,
    months: 6,
    compoundsPerYear: 12,
    mode: 'termin',
    dpPercent: 30,
  });
  const sumT6 = t6.dpIdr + t6.schedule.reduce((a, r) => a + r.paymentIdr, 0);
  assert.equal(sumT6, t6.projectedTotalIdr);

  // Termin suku 0%, 6 bln, DP 30% -> delta 0 & jumlah jadwal persis sama dengan pokok
  const t0 = calculateCompounding({
    principalIdr: 22_316_893,
    annualRatePercent: 0,
    months: 6,
    compoundsPerYear: 12,
    mode: 'termin',
    dpPercent: 30,
  });
  assert.equal(t0.deltaIdr, 0);
  assert.equal(t0.dpIdr + t0.schedule.reduce((a, r) => a + r.paymentIdr, 0), 22_316_893);

  // Amortisasi saldo menurun terpisah -> saldo akhir 0 & jumlah pokok = sisa pokok
  const red = calculateReducingBalanceSchedule({
    principalIdr: 22_316_893,
    dpPercent: 30,
    annualRatePercent: 12,
    months: 12,
  });
  assert.equal(red.schedule[11].endingBalanceIdr, 0);
  assert.equal(red.schedule.reduce((a, r) => a + r.principalIdr, 0), red.financedPrincipalIdr);
});

test('R1c (P04): fetchLiveUsdIdr menyertakan metadata sumber, waktu acuan, dan fallback aman saat jaringan gagal', async () => {
  const fb = await fetchLiveUsdIdr(100, async () => {
    throw new TypeError('Offline');
  });
  assert.equal(fb.isLive, false);
  assert.equal(fb.isStale, true);
  assert.ok(fb.updatedAt);
  assert.ok(fb.expiresNote);
});
