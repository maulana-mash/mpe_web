import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { runReleaseAudit } from '../scripts/release-audit.mjs';

test('F8 (T13): release-audit.mjs mendeteksi file terlarang (.env, debug.log, source map) dan kebocoran istilah internal di dist/', () => {
  const tmpDist = fs.mkdtempSync(path.join(os.tmpdir(), 'mpe-f8-audit-'));
  try {
    fs.writeFileSync(path.join(tmpDist, 'index.html'), '<!doctype html><html lang="id"><body>usdPerKgCost \u2014</body></html>');
    fs.writeFileSync(path.join(tmpDist, 'debug.log'), 'leak');
    fs.writeFileSync(path.join(tmpDist, '.env'), 'SECRET=1');

    const report = runReleaseAudit(tmpDist);
    assert.equal(report.ok, false);
    assert.ok(report.issues.some((m) => m.includes('debug.log')), 'Harus mendeteksi debug.log');
    assert.ok(report.issues.some((m) => m.includes('.env')), 'Harus mendeteksi .env');
    assert.ok(report.issues.some((m) => m.includes('usdPerKgCost')), 'Harus mendeteksi kebocoran biaya internal');
    assert.ok(report.issues.some((m) => m.includes('em dash')), 'Harus mendeteksi karakter em dash');
  } finally {
    fs.rmSync(tmpDist, { recursive: true, force: true });
  }
});
