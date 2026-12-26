import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const rootDir = path.resolve(fileURLToPath(new URL('..', import.meta.url)));

test('R4 (P05): admin/index.html publik sebelum login hanya memuat form login dan 0 kontrol profit/nilai contoh 0.20', () => {
  const html = fs.readFileSync(path.join(rootDir, 'admin', 'index.html'), 'utf-8');
  assert.match(html, /name="robots"\s+content="noindex,\s*nofollow"/i);
  assert.match(html, /id="admin-login-form"/);
  assert.match(html, /id="admin-dashboard-mount"/);
  assert.equal(/adm-profit-mode|adm-profit-rate|adm-tariff-form|value="0\.20"/i.test(html), false, 'HTML login publik tidak boleh menyertakan form profit/margin tersembunyi');
});

test('R4: public/api/admin.php menegakkan default-deny (403) & CSRF, dan PricingEngine.php sinkron dengan R1c/R1d/R2', () => {
  const adminPhp = fs.readFileSync(path.join(rootDir, 'public', 'api', 'admin.php'), 'utf-8');
  assert.match(adminPhp, /requireRole\(\['owner'\],\s*true,\s*\$csrf\)/);
  assert.match(adminPhp, /action === 'list_inquiries'/);
  assert.match(adminPhp, /mpe_send_json\(403,/);

  const enginePhp = fs.readFileSync(path.join(rootDir, 'server_private', 'PricingEngine.php'), 'utf-8');
  assert.match(enginePhp, /PRODUCT_ALLOWED_THICKNESS/);
  assert.equal(enginePhp.includes('max($thicknessMm, $heightMm)'), false, 'PricingEngine.php tidak boleh memiliki lantai diam-diam 4 mm untuk Blade');
});
