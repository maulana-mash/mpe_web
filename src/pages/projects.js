import { bindSiteHeaderEvents } from '../components/siteShell.js';

const SECTOR_NOTES = {
  all: 'Menampilkan status verifikasi seluruh 4 sektor pekerjaan nyata MPE (Dapur Komersial, Tembakau, Mesin Custom, dan Fasilitas Publik).',
  kitchen: 'Sektor Dapur Komersial & Hotel: meliputi Bain Marie stainless food grade, meja kerja dapur, dan exhaust ducting.',
  tobacco: 'Sektor Pengolahan Tembakau & Agro: meliputi Bak Urai Tembakau beroda kastor dan spare part pisau potong.',
  machine: 'Sektor Mesin Produksi & Otomasi: meliputi mesin feeding air/tepung, reject cigarette, rit bandrol, serta punch & dies.',
  public: 'Sektor Fasilitas Publik & Pabrik: meliputi stasiun Drinking Outlet stainless dan fabrikasi railing.',
};

bindSiteHeaderEvents();

const filterBar = document.getElementById('project-sector-filters');
const noteEl = document.getElementById('project-sector-note');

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
});
