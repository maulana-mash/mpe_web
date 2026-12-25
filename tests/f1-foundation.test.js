import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { HERO_PROCESSES, SITE_CONFIG, buildConfiguratorUrl } from '../src/config/site.js';
import { PRODUCTS } from '../src/data/products.js';

const rootDir = path.resolve(fileURLToPath(new URL('..', import.meta.url)));

const MPA_HTML_FILES = [
  'index.html',
  'konfigurator/index.html',
  'products/index.html',
  'facilities/index.html',
  'proyek/index.html',
  'tentang-kami/index.html',
  'kontak/index.html',
  '404.html',
];

test('F1-Revisi: Semua halaman MPA memiliki HTML dasar valid (lang id, title unik, satu H1, canonical, logo lokal, bebas em dash & kopi)', () => {
  const titles = new Set();

  for (const relPath of MPA_HTML_FILES) {
    const absPath = path.join(rootDir, relPath);
    assert.ok(fs.existsSync(absPath), `File MPA wajib ada: ${relPath}`);
    const html = fs.readFileSync(absPath, 'utf-8');

    assert.match(html, /<html\s+lang="id"/i, `${relPath} wajib memakai lang="id"`);
    assert.match(html, /<link\s+rel="canonical"(?=[\s>])/i, `${relPath} wajib punya tag canonical`);
    assert.match(html, /<meta\s+name="description"\s+content="[^"]{20,}"/i, `${relPath} wajib punya meta description`);

    const titleMatch = html.match(/<title>([^<]+)<\/title>/i);
    assert.ok(titleMatch, `${relPath} wajib memiliki <title>`);
    assert.ok(!titles.has(titleMatch[1].trim()), `Judul halaman duplikat pada ${relPath}: ${titleMatch[1]}`);
    titles.add(titleMatch[1].trim());

    const h1Count = (html.match(/<h1\b/gi) || []).length;
    assert.equal(h1Count, 1, `${relPath} wajib memiliki tepat satu <h1> (ditemukan ${h1Count})`);

    assert.ok(!html.includes('\u2014'), `${relPath} tidak boleh mengandung karakter em dash`);
    assert.ok(!html.toLowerCase().includes('roasting kopi'), `${relPath} masih mengandung deskripsi roasting kopi`);

    if (relPath !== 'konfigurator/index.html') {
      assert.match(html, /src="\/assets\/img\/logo-mpe-new\.png"/, `${relPath} wajib merujuk logo lokal /assets/img/logo-mpe-new.png`);
    }
  }
});

test('F1-Revisi: Beranda Hybrid Dynamic (index.html) sesuai 01-Beranda.png (tanpa eyebrow kicker di atas H1, 3 tab manual, 4 kartu Produk kami, jangkar lama)', () => {
  const html = fs.readFileSync(path.join(rootDir, 'index.html'), 'utf-8');

  assert.match(html, /Fabrikasi baja dan stainless steel sesuai ukuran\./);
  assert.ok(!html.includes('hero-kicker'), 'Beranda F1-Revisi tidak boleh menampilkan eyebrow kapital .hero-kicker di atas H1');
  assert.match(html, /data-hero-tab="produk"/);
  assert.match(html, /data-hero-tab="proses"/);
  assert.match(html, /data-hero-tab="proyek"/);
  assert.match(html, /href="\/konfigurator\/\?produk=bain-marie"/);
  assert.match(html, /<h2>Produk kami<\/h2>/);
  assert.match(html, /class="studio-card"/);

  for (const anchorId of ['home', 'partners', 'projects', 'about', 'contact']) {
    assert.match(html, new RegExp(`id="${anchorId}"`), `Jangkar lama #${anchorId} wajib dipertahankan di index.html`);
  }
  assert.ok(!/href="[^"]*admin/i.test(html), 'Navigasi publik tidak boleh menautkan halaman admin');
});

test('F1-Revisi: Modern Web Guidance CSS & WebGL Preflight Check terpasang lengkap tanpa em dash', () => {
  const css = fs.readFileSync(path.join(rootDir, 'src/styles/mpe-home.css'), 'utf-8');
  assert.ok(!css.includes('\u2014'), 'mpe-home.css tidak boleh mengandung karakter em dash');
  assert.match(css, /@view-transition/, 'Wajib mengaktifkan @view-transition untuk MPA');
  assert.match(css, /position-anchor:\s*--active-hero-tab/, 'Wajib memakai Anchor Positioning tab underline');
  assert.match(css, /@supports not \(position-anchor:\s*--active-hero-tab\)/, 'Wajib menyediakan fallback @supports not untuk tab underline');
  assert.match(css, /in oklab/, 'Wajib memakai interpolasi warna in oklab');
  assert.match(css, /container-type:\s*inline-size/, 'Wajib memakai container-type: inline-size pada kartu');
  assert.match(css, /grid-template-rows:\s*subgrid/, 'Wajib memakai subgrid pada grid kartu produk');
  assert.match(css, /:has\(>\s*:checked\)/, 'Wajib memakai :has(> :checked) untuk kartu/pilihan radio tanpa layout shift');
  assert.match(css, /:user-invalid/, 'Wajib menyediakan validasi pasca-interaksi :user-invalid');

  const viewerSrc = fs.readFileSync(path.join(rootDir, 'src/components/viewer3d.js'), 'utf-8');
  assert.match(viewerSrc, /probeCanvas\.getContext\('webgl2'\)/, 'viewer3d.js wajib melakukan preflight check WebGL sebelum instansiasi WebGLRenderer');
  assert.match(viewerSrc, /transparentBg\s*=\s*false/, 'viewer3d.js wajib mendukung opsi transparentBg untuk studio hero');
});

test('F1-Revisi: Metadata SITE_CONFIG valid, vite.config.js mempertahankan order pre, dan WA terpisah dari telepon kantor', () => {
  assert.equal(SITE_CONFIG.featuredProductIds.length, 4);
  assert.equal(SITE_CONFIG.assets.logo, '/assets/img/logo-mpe-new.png');
  const allIds = new Set(PRODUCTS.map((p) => p.id));
  for (const id of SITE_CONFIG.featuredProductIds) {
    assert.ok(allIds.has(id), `Featured product ID tidak ditemukan di PRODUCTS: ${id}`);
  }
  assert.equal(HERO_PROCESSES.length, 3);
  assert.equal(buildConfiguratorUrl('bain-marie'), '/konfigurator/?produk=bain-marie');
  assert.notEqual(SITE_CONFIG.brand.whatsappLink, SITE_CONFIG.brand.phoneHref);
  assert.equal(SITE_CONFIG.brand.whatsappPhoneE164, '');

  const viteCfg = fs.readFileSync(path.join(rootDir, 'vite.config.js'), 'utf-8');
  for (const relPath of MPA_HTML_FILES) {
    assert.ok(viteCfg.includes(relPath), `vite.config.js harus mendaftarkan entry MPA: ${relPath}`);
  }
  assert.match(viteCfg, /order:\s*'pre'/, 'vite.config.js wajib mempertahankan transformIndexHtml order: pre agar tidak terkena EISDIR di Vite 6');
});
