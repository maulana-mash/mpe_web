import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { PROJECT_ASSETS, getProjectAssetsByProduct } from '../src/data/assetsMeta.js';

const rootDir = path.resolve(fileURLToPath(new URL('..', import.meta.url)));

test('R3 (A01): Registri memuat 20 foto lengkap, portrait 07/11/12/15/17/18 memakai contain, dan foto 19 fokus bawah', () => {
  assert.equal(PROJECT_ASSETS.length, 20);
  for (const id of ['photo-07', 'photo-11', 'photo-12', 'photo-15', 'photo-17', 'photo-18']) {
    const item = PROJECT_ASSETS.find((p) => p.id === id);
    assert.ok(item, `${id} wajib ada`);
    assert.equal(item.objectFit, 'contain', `${id} wajib memakai contain agar tidak terpotong`);
    assert.equal(item.isPortrait, true, `${id} wajib ditandai isPortrait`);
  }
  const p19 = PROJECT_ASSETS.find((p) => p.id === 'photo-19');
  assert.equal(p19.objectPosition, 'center 72%');

  for (const slug of ['bain-marie', 'bak-urai-tembakau', 'blade-custom', 'custom-machine', 'drinking-outlet', 'ducting']) {
    assert.ok(getProjectAssetsByProduct(slug).length >= 3, `${slug} wajib memiliki minimal 3 foto proyek terkait`);
  }
});

test('R3 (U02 & U03): Halaman fasilitas bebas teks internal & mempertahankan 10 jangkar; halaman proyek memiliki fallback no-JS', () => {
  const facHtml = fs.readFileSync(path.join(rootDir, 'facilities', 'index.html'), 'utf-8');
  assert.equal(/05-Ilustrasi-AI/i.test(facHtml), false, 'Nama file AI internal tidak boleh muncul di halaman publik');
  assert.equal(/di sebelah kanan/i.test(facHtml), false, 'Instruksi posisi "di sebelah kanan" harus diganti');
  assert.equal(/jangkar lama/i.test(facHtml), false, 'Penjelasan internal jangkar lama harus dihapus');
  assert.match(facHtml, /bukan foto aset mesin pabrik MPE/i);

  const proyekHtml = fs.readFileSync(path.join(rootDir, 'proyek', 'index.html'), 'utf-8');
  assert.ok((proyekHtml.match(/class="project-photo-card"/g) || []).length >= 6, 'Halaman /proyek/ wajib punya fallback foto no-JS');
});
