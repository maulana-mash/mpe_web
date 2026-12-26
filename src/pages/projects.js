import '../styles/mpe-assets-r3.css';
import { bindSiteHeaderEvents } from '../components/siteShell.js';
import { PROJECT_ASSETS } from '../data/assetsMeta.js';
import { escapeHtml } from '../core/quoteDraft.js';

const SECTOR_NOTES = {
  all: 'Menampilkan seluruh 20 dokumentasi foto pekerjaan CV. Mentari Pagi Engineering.',
  kitchen: 'Sektor Dapur Komersial & Ducting: 7 foto contoh Bain Marie stainless dan saluran exhaust ducting.',
  tobacco: 'Sektor Pengolahan Tembakau & Blade Presisi: 7 foto contoh Bak Urai Tembakau dan pisau potong industri.',
  machine: 'Sektor Mesin Produksi Custom: 3 foto contoh mesin feeding air/tepung, reject cigarette, dan rit bandrol.',
  public: 'Sektor Fasilitas Publik: 3 foto contoh stasiun Drinking Outlet stainless steel.',
};

bindSiteHeaderEvents();

const filterBar = document.getElementById('project-sector-filters');
const noteEl = document.getElementById('project-sector-note');
const gridEl = document.getElementById('projects-gallery-grid');
const dialog = document.getElementById('project-lightbox');
const dlgImg = document.getElementById('project-lightbox-img');
const dlgTitle = document.getElementById('project-lightbox-title');
const dlgSector = document.getElementById('project-lightbox-sector');
const dlgCaption = document.getElementById('project-lightbox-caption');
const dlgProductLink = document.getElementById('project-lightbox-product-link');
const dlgClose = document.getElementById('project-lightbox-close');

let lastTriggerEl = null;

function renderGallery(sector = 'all') {
  if (!gridEl) return;
  const list = sector === 'all' ? PROJECT_ASSETS : PROJECT_ASSETS.filter((p) => p.sector === sector);
  gridEl.innerHTML = list
    .map((p) => {
      const fitClass = p.objectFit === 'contain' ? ' is-contain' : '';
      const portraitClass = p.isPortrait ? ' is-portrait' : '';
      const focusClass = p.id === 'photo-19' ? ' is-focus-bottom' : '';
      return `
      <figure class="project-photo-card${portraitClass}">
        <button type="button" class="project-photo-trigger${fitClass}" data-photo-id="${p.id}" aria-label="Perbesar ${escapeHtml(p.title)}">
          <img class="${fitClass}${focusClass}" src="${p.src}" alt="${escapeHtml(p.alt)}" width="${p.width}" height="${p.height}" loading="lazy" decoding="async" />
        </button>
        <figcaption>
          <strong>${escapeHtml(p.title)}</strong>
          <span>${escapeHtml(p.sectorLabel)} · <a href="/products/${p.productId}/">Lihat produk terkait</a></span>
        </figcaption>
      </figure>`;
    })
    .join('');
}

filterBar?.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-sector-filter]');
  if (!btn) return;
  const sector = btn.dataset.sectorFilter || 'all';
  filterBar.querySelectorAll('[data-sector-filter]').forEach((b) => {
    b.setAttribute('aria-pressed', String(b.dataset.sectorFilter === sector));
  });
  if (noteEl) {
    noteEl.textContent = SECTOR_NOTES[sector] || SECTOR_NOTES.all;
  }
  renderGallery(sector);
});

gridEl?.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-photo-id]');
  if (!btn || !dialog || !dlgImg) return;
  const item = PROJECT_ASSETS.find((p) => p.id === btn.dataset.photoId);
  if (!item) return;

  lastTriggerEl = btn;
  dlgImg.src = item.src;
  dlgImg.alt = item.alt;
  dlgImg.className = `project-lightbox-img${item.isPortrait ? ' is-portrait-full' : ''}`;
  if (dlgTitle) dlgTitle.textContent = item.title;
  if (dlgSector) dlgSector.textContent = item.sectorLabel;
  if (dlgCaption) dlgCaption.textContent = item.caption;
  if (dlgProductLink) {
    dlgProductLink.href = `/products/${item.productId}/`;
    dlgProductLink.textContent = 'Lihat Detail Produk Terkait';
  }
  dialog.showModal();
  dlgClose?.focus();
});

function closeDialog() {
  dialog?.close();
}

dlgClose?.addEventListener('click', closeDialog);
dialog?.addEventListener('click', (e) => {
  if (e.target === dialog) closeDialog();
});
dialog?.addEventListener('close', () => {
  if (lastTriggerEl && typeof lastTriggerEl.focus === 'function') {
    lastTriggerEl.focus();
  }
});

// Dukung filter awal dari query string (?sektor=kitchen)
const initSector = new URLSearchParams(window.location.search).get('sektor');
if (initSector && SECTOR_NOTES[initSector]) {
  filterBar?.querySelectorAll('[data-sector-filter]').forEach((b) => {
    b.setAttribute('aria-pressed', String(b.dataset.sectorFilter === initSector));
  });
  if (noteEl) noteEl.textContent = SECTOR_NOTES[initSector];
  renderGallery(initSector);
} else {
  renderGallery('all');
}
