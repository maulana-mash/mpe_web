import { bindSiteHeaderEvents } from '../components/siteShell.js';

const PROJECT_PHOTOS = [
  { src: '/assets/img/projects/bain-marie/1.webp', title: 'Bain Marie Counter #1', sector: 'kitchen', label: 'Dapur Komersial' },
  { src: '/assets/img/projects/bain-marie/2.webp', title: 'Bain Marie Counter #2', sector: 'kitchen', label: 'Dapur Komersial' },
  { src: '/assets/img/projects/bain-marie/3.webp', title: 'Bain Marie Counter #3', sector: 'kitchen', label: 'Dapur Komersial' },
  { src: '/assets/img/projects/bain-marie/4.webp', title: 'Bain Marie Counter #4', sector: 'kitchen', label: 'Dapur Komersial' },
  { src: '/assets/img/projects/ducting/ducting.webp', title: 'Pipa Industrial Ducting', sector: 'kitchen', label: 'Ducting & Exhaust' },
  { src: '/assets/img/projects/ducting/elbow-ducting.webp', title: 'Elbow Ducting Stainless', sector: 'kitchen', label: 'Ducting & Exhaust' },
  { src: '/assets/img/projects/ducting/reducer-ducting.webp', title: 'Reducer Ducting Flange', sector: 'kitchen', label: 'Ducting & Exhaust' },
  { src: '/assets/img/projects/bak-urai-tembakau/1.webp', title: 'Bak Urai Tembakau #1', sector: 'tobacco', label: 'Pengolahan Tembakau' },
  { src: '/assets/img/projects/bak-urai-tembakau/2.webp', title: 'Bak Urai Tembakau #2', sector: 'tobacco', label: 'Pengolahan Tembakau' },
  { src: '/assets/img/projects/bak-urai-tembakau/3.webp', title: 'Bak Urai Tembakau #3', sector: 'tobacco', label: 'Pengolahan Tembakau' },
  { src: '/assets/img/projects/blade-custom/1.webp', title: 'Blade Custom Koleksi', sector: 'tobacco', label: 'Spare Part Presisi' },
  { src: '/assets/img/projects/blade-custom/2.webp', title: 'Blade Sirkular Bergerigi', sector: 'tobacco', label: 'Spare Part Presisi' },
  { src: '/assets/img/projects/blade-custom/3.webp', title: 'Blade Bevel SKD11', sector: 'tobacco', label: 'Spare Part Presisi' },
  { src: '/assets/img/projects/blade-custom/4.webp', title: 'Set Blade Slitter', sector: 'tobacco', label: 'Spare Part Presisi' },
  { src: '/assets/img/projects/custom-machine/feeding-air-dan-tepung.webp', title: 'Mesin Feeding Air & Tepung', sector: 'machine', label: 'Mesin Custom' },
  { src: '/assets/img/projects/custom-machine/mesin-reject-cigarette.webp', title: 'Mesin Reject Cigarette', sector: 'machine', label: 'Mesin Custom' },
  { src: '/assets/img/projects/custom-machine/mesin-rit-bandrol.webp', title: 'Mesin Rit Bandrol', sector: 'machine', label: 'Mesin Custom' },
  { src: '/assets/img/projects/drinking-outlet/1.webp', title: 'Drinking Outlet Vertikal', sector: 'public', label: 'Fasilitas Publik' },
  { src: '/assets/img/projects/drinking-outlet/2.webp', title: 'Drinking Outlet 4 Mangkuk', sector: 'public', label: 'Fasilitas Publik' },
  { src: '/assets/img/projects/drinking-outlet/3.webp', title: 'Drinking Outlet Multi Kran', sector: 'public', label: 'Fasilitas Publik' },
];

const SECTOR_NOTES = {
  all: 'Menampilkan seluruh 20 dokumentasi foto asli hasil pekerjaan CV. Mentari Pagi Engineering.',
  kitchen: 'Sektor Dapur Komersial & Ducting: 7 foto asli Bain Marie stainless dan saluran exhaust ducting.',
  tobacco: 'Sektor Pengolahan Tembakau & Blade Presisi: 7 foto asli Bak Urai Tembakau dan pisau potong industri.',
  machine: 'Sektor Mesin Produksi Custom: 3 foto asli mesin feeding air/tepung, reject cigarette, dan rit bandrol.',
  public: 'Sektor Fasilitas Publik: 3 foto asli unit stasiun Drinking Outlet stainless steel.',
};

bindSiteHeaderEvents();

const filterBar = document.getElementById('project-sector-filters');
const noteEl = document.getElementById('project-sector-note');
const gridEl = document.getElementById('projects-gallery-grid');
const dialog = document.getElementById('project-lightbox');
const dlgImg = document.getElementById('project-lightbox-img');
const dlgTitle = document.getElementById('project-lightbox-title');
const dlgSector = document.getElementById('project-lightbox-sector');
const dlgClose = document.getElementById('project-lightbox-close');

function renderGallery(sector = 'all') {
  if (!gridEl) return;
  const list = sector === 'all' ? PROJECT_PHOTOS : PROJECT_PHOTOS.filter((p) => p.sector === sector);
  gridEl.innerHTML = list
    .map(
      (p) => `
      <figure class="project-photo-card">
        <button type="button" class="project-photo-trigger" data-zoom-src="${p.src}" data-zoom-title="${p.title}" data-zoom-sector="${p.label}" aria-label="Perbesar ${p.title}">
          <img src="${p.src}" alt="Foto asli ${p.title} CV. Mentari Pagi Engineering" loading="lazy" decoding="async" />
        </button>
        <figcaption>
          <strong>${p.title}</strong>
          <span>${p.label}</span>
        </figcaption>
      </figure>`,
    )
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
    noteEl.classList.remove('is-note-updated');
    void noteEl.offsetWidth;
    noteEl.classList.add('is-note-updated');
  }
  renderGallery(sector);
});

gridEl?.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-zoom-src]');
  if (!btn || !dialog || !dlgImg) return;
  dlgImg.src = btn.dataset.zoomSrc;
  dlgImg.alt = `Foto asli ${btn.dataset.zoomTitle} CV. Mentari Pagi Engineering`;
  if (dlgTitle) dlgTitle.textContent = btn.dataset.zoomTitle || '';
  if (dlgSector) dlgSector.textContent = btn.dataset.zoomSector || '';
  dialog.showModal();
});

dlgClose?.addEventListener('click', () => dialog?.close());
dialog?.addEventListener('click', (e) => {
  if (e.target === dialog) dialog.close();
});

renderGallery('all');
