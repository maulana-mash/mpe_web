import '../styles/mpe-assets-r3.css';
import { FINISHES, MATERIALS, getProductById } from '../data/products.js';
import { getProjectAssetsByProduct } from '../data/assetsMeta.js';
import { renderParametricBlueprint } from '../components/parametricBlueprint.js';
import { bindSiteHeaderEvents } from '../components/siteShell.js';
import { escapeHtml, savePendingConsultationDraft } from '../core/quoteDraft.js';

bindSiteHeaderEvents();

const host = document.getElementById('detail-blueprint-stage');
const productId = document.body.dataset.productId;

if (host && productId) {
  const product = getProductById(productId);
  const mat = MATERIALS[product.defaultMaterial];
  const fin = FINISHES[product.defaultFinish];

  host.innerHTML = renderParametricBlueprint({
    product,
    variantId: product.defaultVariant,
    lengthMm: product.defaults.length,
    widthMm: product.defaults.width,
    heightMm: product.defaults.height,
    thicknessMm: product.defaultThickness,
    materialShortName: `${mat.shortName} · ${fin.shortName}`,
    compact: false,
  });

  // A01: Tampilkan strip contoh foto proyek relevan pada halaman detail produk (dengan disclaimer transparan)
  const photos = getProjectAssetsByProduct(product.id);
  const visualCard = host.closest('.detail-visual-card');
  if (visualCard && photos.length > 0 && !document.getElementById('detail-real-photos')) {
    const gallery = document.createElement('div');
    gallery.id = 'detail-real-photos';
    gallery.className = 'detail-photo-strip';
    gallery.innerHTML = `
      <div class="detail-photo-strip-head">
        <strong>Contoh Foto Proyek Terkait (${photos.length})</strong>
        <a href="/proyek/?sektor=${encodeURIComponent(photos[0].sector)}">Lihat semua di Proyek</a>
      </div>
      <div class="detail-photo-grid">
        ${photos
          .map(
            (p) => `
          <figure class="detail-photo-item">
            <img class="${p.objectFit === 'contain' ? 'is-contain' : ''}${p.id === 'photo-19' ? ' is-focus-bottom' : ''}" src="${p.src}" alt="${escapeHtml(p.alt)}" width="${p.width}" height="${p.height}" loading="lazy" decoding="async" />
            <figcaption>${escapeHtml(p.title)}</figcaption>
          </figure>`,
          )
          .join('')}
      </div>
      <p class="hero-disclaimer">Foto di atas adalah contoh proyek sebelumnya; ukuran, jumlah titik, dan komponen pesanan Anda mengikuti konfigurasi aktif.</p>
    `;
    visualCard.appendChild(gallery);
  }

  // Q04: Simpan konteks produk saat klik "Tanya Ketersediaan" / "Konsultasi Teknik Sekarang" menuju /kontak/
  document.querySelectorAll('.detail-spec-card a[href="/kontak/"]').forEach((link) => {
    link.addEventListener('click', () => {
      savePendingConsultationDraft({
        sourcePage: `Detail Produk: ${product.name}`,
        reason: product.id === 'custom-machine' ? 'engineering_consultation' : 'availability_inquiry',
        productId: product.id,
        productName: product.name,
        materialId: product.defaultMaterial,
        finishId: product.defaultFinish,
        rawDimensions: {
          lengthMm: String(product.defaults.length),
          widthMm: String(product.defaults.width),
          heightMm: String(product.defaults.height),
          thicknessMm: product.geometry === 'blade-plate' ? '' : product.defaultThickness,
          qty: String(product.defaults.qty),
        },
        returnConfiguratorUrl: `/konfigurator/?produk=${encodeURIComponent(product.id)}`,
      });
    });
  });
}
