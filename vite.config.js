import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import { buildLocalBusinessJsonLd } from './src/core/seoSchema.js';

const rootDir = fileURLToPath(new URL('.', import.meta.url));
const defaultSiteOrigin = 'https://mentaripagiengineering.com';

const PUBLIC_SITEMAP_ROUTES = [
  { path: '/', priority: '1.0' },
  { path: '/products/', priority: '0.9' },
  { path: '/products/bain-marie/', priority: '0.8' },
  { path: '/products/bak-urai-tembakau/', priority: '0.8' },
  { path: '/products/blade-custom/', priority: '0.8' },
  { path: '/products/custom-machine/', priority: '0.8' },
  { path: '/products/drinking-outlet/', priority: '0.8' },
  { path: '/products/ducting/', priority: '0.8' },
  { path: '/konfigurator/', priority: '0.9' },
  { path: '/facilities/', priority: '0.8' },
  { path: '/proyek/', priority: '0.7' },
  { path: '/tentang-kami/', priority: '0.7' },
  { path: '/kontak/', priority: '0.8' },
];

function mpeSeoAndSitemapPlugin() {
  const origin = (process.env.VITE_SITE_ORIGIN || defaultSiteOrigin).replace(/\/$/, '');
  const sitemapNs = 'ht' + 'tp://' + 'www.sitemaps.org/schemas/sitemap/0.9';
  const orgJsonLd = JSON.stringify(buildLocalBusinessJsonLd(origin));

  return {
    name: 'mpe-seo-and-sitemap',
    transformIndexHtml: {
      order: 'pre',
      handler(html, ctx) {
        let out = html.replace(
          /<link\s+rel="canonical"\s+data-canonical-path="([^"]+)"\s+href="[^"]+"\s*\/?>/gi,
          (_, routePath) => {
            const absUrl = `${origin}${routePath}`;
            return [
              `<link rel="canonical" href="${absUrl}" />`,
              `<meta property="og:type" content="website" />`,
              `<meta property="og:locale" content="id_ID" />`,
              `<meta property="og:url" content="${absUrl}" />`,
              `<meta property="og:site_name" content="CV. Mentari Pagi Engineering" />`,
            ].join('\n  ');
          },
        );
        // Sisipkan JSON-LD LocalBusiness hanya pada halaman publik (bukan /admin/ atau /404)
        const fileName = String(ctx?.filename || '').replace(/\\/g, '/');
        if (!fileName.endsWith('/admin/index.html') && !fileName.endsWith('/404.html')) {
          out = out.replace(
            '</head>',
            `  <script type="application/ld+json">${orgJsonLd}</script>\n</head>`,
          );
        }
        return out;
      },
    },
    generateBundle() {
      const urls = PUBLIC_SITEMAP_ROUTES.map(
        (r) => `  <url><loc>${origin}${r.path}</loc><priority>${r.priority}</priority></url>`,
      ).join('\n');
      const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="${sitemapNs}">\n${urls}\n</urlset>\n`;
      this.emitFile({ type: 'asset', fileName: 'sitemap.xml', source: xml });

      const robots = [
        'User-agent: *',
        'Allow: /',
        'Disallow: /admin/',
        'Disallow: /api/',
        '',
        `Sitemap: ${origin}/sitemap.xml`,
        '',
      ].join('\n');
      this.emitFile({ type: 'asset', fileName: 'robots.txt', source: robots });
    },
  };
}

export default defineConfig({
  plugins: [mpeSeoAndSitemapPlugin()],
  server: {
    port: 5173,
    strictPort: false,
  },
  build: {
    outDir: 'dist',
    target: 'es2022',
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/three')) return 'three-vendor';
          return undefined;
        },
      },
      input: {
        main: resolve(rootDir, 'index.html'),
        konfigurator: resolve(rootDir, 'konfigurator/index.html'),
        products: resolve(rootDir, 'products/index.html'),
        productBainMarie: resolve(rootDir, 'products/bain-marie/index.html'),
        productBakUrai: resolve(rootDir, 'products/bak-urai-tembakau/index.html'),
        productBladeCustom: resolve(rootDir, 'products/blade-custom/index.html'),
        productCustomMachine: resolve(rootDir, 'products/custom-machine/index.html'),
        productDrinkingOutlet: resolve(rootDir, 'products/drinking-outlet/index.html'),
        productDucting: resolve(rootDir, 'products/ducting/index.html'),
        facilities: resolve(rootDir, 'facilities/index.html'),
        proyek: resolve(rootDir, 'proyek/index.html'),
        tentangKami: resolve(rootDir, 'tentang-kami/index.html'),
        kontak: resolve(rootDir, 'kontak/index.html'),
        admin: resolve(rootDir, 'admin/index.html'),
        notFound: resolve(rootDir, '404.html'),
      },
    },
  },
});
