import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const rootDir = path.resolve(fileURLToPath(new URL('..', import.meta.url)));

test('F4 (T09): Berkas biaya & margin privat berada di server_private/ (DI LUAR public/) dan dilindungi .htaccess', () => {
  assert.ok(fs.existsSync(path.join(rootDir, 'server_private', 'PricingEngine.php')));
  assert.ok(fs.existsSync(path.join(rootDir, 'server_private', 'AdminAuth.php')));
  assert.ok(fs.existsSync(path.join(rootDir, 'server_private', '.htaccess')));
  assert.ok(!fs.existsSync(path.join(rootDir, 'public', 'pricing_rules.php')), 'pricing_rules.php tidak boleh di public/');
  assert.ok(!fs.existsSync(path.join(rootDir, 'public', 'api', 'pricing_rules.php')), 'pricing_rules.php tidak boleh di public/api/');

  const homeHtml = fs.readFileSync(path.join(rootDir, 'index.html'), 'utf-8');
  assert.ok(!/href="[^"]*\/admin/i.test(homeHtml), 'Navigasi publik beranda tidak boleh memuat tautan /admin/');
});

test('F4 (T09): Panel admin memiliki meta noindex, nofollow dan tidak memiliki kredensial bawaan di kode', () => {
  const adminHtml = fs.readFileSync(path.join(rootDir, 'admin', 'index.html'), 'utf-8');
  assert.match(adminHtml, /name="robots"\s+content="noindex,\s*nofollow"/i);

  const rulesEx = fs.readFileSync(path.join(rootDir, 'server_private', 'pricing_rules.example.php'), 'utf-8');
  assert.ok(!rulesEx.includes("password_hash('admin'"), 'Tidak boleh ada kredensial admin bawaan yang langsung aktif');
});
