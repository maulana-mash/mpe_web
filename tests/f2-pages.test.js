import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const rootDir = path.resolve(fileURLToPath(new URL('..', import.meta.url)));

const PRODUCT_SLUGS = [
  'bain-marie',
  'bak-urai-tembakau',
  'blade-custom',
  'custom-machine',
  'drinking-outlet',
  'ducting',
];

const FACILITY_ANCHORS = [
  'section_designengineering',
  'section_lasercutting',
  'section_punchingnibbling',
  'section_bending',
  'section_welding',
  'section_finishingpolish',
  'section_painting',
  'section_assembling',
  'section_qualitycontrol',
  'section_installationonsite',
];

test('F2 (T02): Keenam halaman detail produk ada, unik, bebas teks roasting kopi, bebas em dash, dan menautkan konfigurator tepat', () => {
  const titles = new Set();
  for (const slug of PRODUCT_SLUGS) {
    const filePath = path.join(rootDir, 'products', slug, 'index.html');
    assert.ok(fs.existsSync(filePath), `Halaman detail wajib ada: products/${slug}/index.html`);
    const html = fs.readFileSync(filePath, 'utf-8');

    assert.match(html, /<html\s+lang="id"/i);
    assert.match(html, /<link\s+rel="canonical"(?=[\s>])/i);
    assert.equal((html.match(/<h1\b/gi) || []).length, 1, `Harus tepat satu <h1> di products/${slug}/index.html`);
    assert.ok(!html.includes('\u2014'), `Tidak boleh ada em dash di products/${slug}/index.html`);
    assert.ok(!html.toLowerCase().includes('roasting kopi'), `Tidak boleh ada deskripsi roasting kopi di ${slug}`);
    assert.match(html, new RegExp(`href="/konfigurator/\\?produk=${slug}"`), `Tautan konfigurator wajib mengarah ke ?produk=${slug}`);

    const title = html.match(/<title>([^<]+)<\/title>/i)?.[1]?.trim();
    assert.ok(title && !titles.has(title), `Title duplikat/kosong pada ${slug}`);
    titles.add(title);
  }
});

test('F2 (T02): Halaman fasilitas mempertahankan seluruh 10 jangkar lama #section_* dan label jujur ilustrasi AI', () => {
  const html = fs.readFileSync(path.join(rootDir, 'facilities', 'index.html'), 'utf-8');
  for (const anchor of FACILITY_ANCHORS) {
    assert.match(html, new RegExp(`id="${anchor}"`), `Jangkar fasilitas wajib ada: #${anchor}`);
  }
  assert.match(html, /bukan foto aset mesin pabrik MPE/i, 'Ilustrasi AI wajib dilabeli jujur bukan foto aset pabrik MPE');
});

test('F2: vite.config.js dan public/.htaccess mencakup seluruh 6 detail produk & generator sitemap.xml', () => {
  const viteCfg = fs.readFileSync(path.join(rootDir, 'vite.config.js'), 'utf-8');
  const htaccess = fs.readFileSync(path.join(rootDir, 'public', '.htaccess'), 'utf-8');

  for (const slug of PRODUCT_SLUGS) {
    assert.ok(viteCfg.includes(`products/${slug}/index.html`), `vite.config.js wajib mendaftarkan products/${slug}/index.html`);
    assert.ok(viteCfg.includes(`/products/${slug}/`), `vite.config.js sitemap wajib memuat /products/${slug}/`);
    assert.ok(htaccess.includes(slug), `.htaccess wajib memetakan slug ${slug}`);
  }
  assert.match(viteCfg, /fileName:\s*'sitemap\.xml'/, 'vite.config.js wajib memproduksi dist/sitemap.xml saat build');
});
