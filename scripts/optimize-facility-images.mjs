// Skrip Optimasi Lokal 3 PNG Besar Fasilitas (A02: 7,3 MB -> WebP full + thumb ringan)
// Mempertahankan file PNG sumber asli tetap utuh tanpa diubah.

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const rootDir = path.resolve(fileURLToPath(new URL('..', import.meta.url)));
const imgDir = path.join(rootDir, 'public', 'assets', 'img');

const TARGETS = [
  'ilustrasi-laser-cutting',
  'ilustrasi-bending',
  'ilustrasi-welding-tig',
];

const pyScript = `
import os, sys
from PIL import Image
img_dir = sys.argv[1]
names = sys.argv[2:]
for name in names:
    src = os.path.join(img_dir, name + ".png")
    if not os.path.exists(src):
        print(f"SKIP missing: {src}")
        continue
    im = Image.open(src).convert("RGB")
    full_out = os.path.join(img_dir, name + ".webp")
    im_full = im.copy()
    im_full.thumbnail((1120, 750), Image.Resampling.LANCZOS)
    im_full.save(full_out, "WEBP", quality=82, method=6)
    thumb_out = os.path.join(img_dir, name + "-thumb.webp")
    im_thumb = im.copy()
    im_thumb.thumbnail((320, 220), Image.Resampling.LANCZOS)
    im_thumb.save(thumb_out, "WEBP", quality=78, method=6)
    print(f"OK {name}: png={os.path.getsize(src)} B -> webp={os.path.getsize(full_out)} B, thumb={os.path.getsize(thumb_out)} B")
`;

try {
  const out = execFileSync('python', ['-X', 'utf8', '-c', pyScript, imgDir, ...TARGETS], {
    encoding: 'utf-8',
  });
  console.log(out.trim());
} catch (err) {
  console.error('Gagal menjalankan konversi WebP lokal (pastikan Python + Pillow tersedia):', err?.message || err);
  process.exitCode = 1;
}
