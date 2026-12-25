import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDir = path.resolve(fileURLToPath(new URL('..', import.meta.url)));

const REQUIRED_DIST_FILES = [
  'index.html',
  'konfigurator/index.html',
  'products/index.html',
  'products/bain-marie/index.html',
  'products/bak-urai-tembakau/index.html',
  'products/blade-custom/index.html',
  'products/custom-machine/index.html',
  'products/drinking-outlet/index.html',
  'products/ducting/index.html',
  'facilities/index.html',
  'proyek/index.html',
  'tentang-kami/index.html',
  'kontak/index.html',
  'admin/index.html',
  '404.html',
  '.htaccess',
  'robots.txt',
  'sitemap.xml',
  'api/.htaccess',
  'api/_bootstrap.php',
  'api/pricing.php',
  'api/shipping.php',
  'api/reserve.php',
  'api/admin.php',
  'api/shopee_catalog.php',
  'api/storage/.htaccess',
];

const FORBIDDEN_DIST_NAMES = [
  '.env',
  'debug.log',
  'config.php',
  'pricing_rules.php',
  'pricing_rules.example.php',
  'shopee_listings.php',
  'inquiries.jsonl',
];

const FORBIDDEN_PUBLIC_STRINGS = [
  'usdPerKgCost',
  'fabUsdPerM2Cost',
  'overheadRate',
  'adminUsers',
  'roasting kopi',
];

function walkFiles(dir, base = dir, acc = []) {
  if (!fs.existsSync(dir)) return acc;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walkFiles(full, base, acc);
    } else {
      acc.push(path.relative(base, full).replace(/\\/g, '/'));
    }
  }
  return acc;
}

export function runReleaseAudit(distDir = path.join(rootDir, 'dist')) {
  const issues = [];
  if (!fs.existsSync(distDir)) {
    return { ok: false, issues: ['Folder dist/ belum dibuat. Jalankan npm run build terlebih dahulu.'] };
  }

  for (const rel of REQUIRED_DIST_FILES) {
    if (!fs.existsSync(path.join(distDir, rel))) {
      issues.push(`File wajib hilang di dist/: ${rel}`);
    }
  }

  const allFiles = walkFiles(distDir);
  for (const rel of allFiles) {
    const baseName = path.basename(rel).toLowerCase();
    if (FORBIDDEN_DIST_NAMES.includes(baseName) || baseName.endsWith('.map')) {
      issues.push(`File terlarang ikut masuk ke dist/: ${rel}`);
    }
    if (rel.endsWith('.html') || rel.endsWith('.js') || rel.endsWith('.css')) {
      const content = fs.readFileSync(path.join(distDir, rel), 'utf-8');
      for (const secretTerm of FORBIDDEN_PUBLIC_STRINGS) {
        if (content.toLowerCase().includes(secretTerm.toLowerCase())) {
          issues.push(`Kebocoran teks internal/terlarang "${secretTerm}" pada dist/${rel}`);
        }
      }
      if (rel.endsWith('.html') && content.includes('\u2014')) {
        issues.push(`Karakter em dash ditemukan pada dist/${rel}`);
      }
    }
  }

  return { ok: issues.length === 0, fileCount: allFiles.length, issues };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const report = runReleaseAudit();
  console.log(`Release Audit dist/: ${report.fileCount ?? 0} file diperiksa.`);
  if (!report.ok) {
    for (const issue of report.issues) console.error(`[FAIL] ${issue}`);
    process.exit(1);
  }
  console.log('[PASS] Seluruh pemeriksaan rilis dist/ lulus (0 temuan).');
}
