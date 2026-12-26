import { PRODUCTS, MATERIALS } from '../data/products.js';
import { buildConfiguratorUrl } from '../config/site.js';
import { renderParametricBlueprint } from '../components/parametricBlueprint.js';
import { bindSiteHeaderEvents } from '../components/siteShell.js';

let activeCategory = 'all';

function formatMm(val) {
  return Number(val).toLocaleString('id-ID');
}

function renderCatalog() {
  const grid = document.getElementById('products-catalog-grid');
  if (!grid) return;

  const list =
    activeCategory === 'all'
      ? PRODUCTS
      : PRODUCTS.filter((p) => p.category === activeCategory);

  if (list.length === 0) {
    grid.innerHTML = `
      <div class="empty-state">
        <p>Belum ada produk fabrikasi pada kategori filter yang dipilih.</p>
        <button type="button" class="btn btn-ghost btn-sm" data-reset-cat="all">Tampilkan Semua Produk (6)</button>
      </div>
    `;
    return;
  }

  grid.innerHTML = list
    .map((p) => {
      const mat = MATERIALS[p.defaultMaterial];
      const fitClass = p.realImageFit === 'contain' ? ' is-contain' : '';
      const mediaHtml = p.realImage
        ? `<img class="studio-card__photo${fitClass}" src="${p.realImage}" alt="${p.realImageAlt || p.name}" loading="lazy" decoding="async" />`
        : renderParametricBlueprint({
            product: p,
            lengthMm: p.defaults.length,
            widthMm: p.defaults.width,
            heightMm: p.defaults.height,
            thicknessMm: p.defaultThickness,
            materialShortName: mat.shortName,
            compact: true,
          });

      return `
        <article class="studio-card" id="${p.id}">
          <figure class="studio-card__media${p.realImage ? ' has-photo' : ''}">${mediaHtml}</figure>
          <h2 class="studio-card__title">
            <a class="studio-card__link" href="/products/${p.slug}/">${p.name}</a>
          </h2>
          <p class="studio-card__meta">${p.shortDesc}</p>
          <footer class="studio-card__footer">
            <span class="studio-card__spec">${mat.shortName} · Custom ${formatMm(p.limits.length.min)}–${formatMm(p.limits.length.max)} mm</span>
            <span class="cta-row">
              <a class="studio-card__action" href="/products/${p.slug}/">Lihat detail</a>
              <a class="studio-card__action" href="${buildConfiguratorUrl(p.id)}">Atur ukuran</a>
            </span>
          </footer>
        </article>
      `;
    })
    .join('');
}

function bindCatalogFilters() {
  const filterWrap = document.getElementById('products-filter-tabs');
  const setCategory = (cat) => {
    activeCategory = cat;
    filterWrap?.querySelectorAll('[data-cat-filter]').forEach((btn) => {
      btn.setAttribute('aria-pressed', String(btn.dataset.catFilter === cat));
    });
    renderCatalog();
  };

  filterWrap?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-cat-filter]');
    if (!btn) return;
    setCategory(btn.dataset.catFilter);
  });

  document.getElementById('products-catalog-grid')?.addEventListener('click', (e) => {
    const reset = e.target.closest('[data-reset-cat]');
    if (reset) setCategory('all');
  });
}

bindSiteHeaderEvents();
renderCatalog();
bindCatalogFilters();
