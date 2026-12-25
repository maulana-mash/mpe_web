import { bindSiteHeaderEvents } from '../components/siteShell.js';

const FACILITY_ITEMS = [
  {
    anchor: 'section_designengineering',
    code: '01',
    name: 'Design Engineering',
    stage: 'Rekayasa',
    desc: 'Pemodelan CAD 2D/3D, perhitungan toleransi pelat, serta nesting potong sebelum masuk lini produksi.',
    example: 'Contoh hasil: Gambar kerja Bain Marie, Bak Urai, dan layout ducting.',
    imageSlot: '/assets/img/ilustrasi-design-engineering.webp',
    aiLabel: 'Ilustrasi konsep dengan AI mengikuti alur kerja video profil MPE, bukan foto aset asli pabrik.',
  },
  {
    anchor: 'section_lasercutting',
    code: '02',
    name: 'Laser Cutting',
    stage: 'Pemotongan',
    desc: 'Pemotongan pelat stainless steel dan mild steel presisi tinggi mengikuti gambar CAD dengan tepi potong bersih siap tekuk.',
    example: 'Contoh hasil: Bukaan GN pan Bain Marie, profil pisau blade, dan pelat flange ducting.',
    imageSlot: '/assets/img/ilustrasi-laser-cutting.png',
    aiLabel: 'Ilustrasi proses dengan AI (05-Ilustrasi-AI-Laser), bukan foto aset mesin pabrik MPE.',
  },
  {
    anchor: 'section_punchingnibbling',
    code: '03',
    name: 'Punching / Nibbling',
    stage: 'Pemotongan',
    desc: 'Pelubangan pola ventilasi, dudukan baut, dan kontur panel berulang secara cepat serta seragam.',
    example: 'Contoh hasil: Lubang mounting blade dan kisi ventilasi kabinet mesin custom.',
    imageSlot: '/assets/img/ilustrasi-punching-nibbling.webp',
    aiLabel: 'Ilustrasi konsep dengan AI mengikuti alur kerja video profil MPE, bukan foto aset asli pabrik.',
  },
  {
    anchor: 'section_bending',
    code: '04',
    name: 'Bending',
    stage: 'Pembentukan',
    desc: 'Penekukan pelat bersudut presisi menggunakan press brake untuk membentuk bodi, bibir lipatan, dan flange penguat.',
    example: 'Contoh hasil: Bodi Bain Marie, dinding Bak Urai Tembakau, dan saluran ducting.',
    imageSlot: '/assets/img/ilustrasi-bending.png',
    aiLabel: 'Ilustrasi proses dengan AI (06-Ilustrasi-AI-Tekuk-Pelat), bukan foto aset mesin pabrik MPE.',
  },
  {
    anchor: 'section_welding',
    code: '05',
    name: 'Welding',
    stage: 'Penyambungan',
    desc: 'Pengelasan TIG/Argon food grade untuk sambungan rapat kedap air dan MIG struktural untuk rangka mesin industri.',
    example: 'Contoh hasil: Sambungan basin Drinking Outlet, tangki penghangat Bain Marie, dan rangka mesin.',
    imageSlot: '/assets/img/ilustrasi-welding-tig.png',
    aiLabel: 'Ilustrasi proses dengan AI (07-Ilustrasi-AI-Las-TIG), bukan foto aset mesin pabrik MPE.',
  },
  {
    anchor: 'section_finishingpolish',
    code: '06',
    name: 'Finishing / Polish',
    stage: 'Permukaan',
    desc: 'Penggerindaan sambungan las hingga rata serta pemolesan Hairline (#4), Satin Matte, atau Mirror Chrome (#8).',
    example: 'Contoh hasil: Permukaan higienis Bain Marie dan Drinking Outlet bebas sudut tajam.',
    imageSlot: '/assets/img/ilustrasi-finishing-polish.webp',
    aiLabel: 'Ilustrasi konsep dengan AI mengikuti alur kerja video profil MPE, bukan foto aset asli pabrik.',
  },
  {
    anchor: 'section_painting',
    code: '07',
    name: 'Painting / Coating',
    stage: 'Permukaan',
    desc: 'Pengecatan industri dan pelapisan powder coating oven warna biru baja atau charcoal untuk ketahanan korosi rangka mild steel.',
    example: 'Contoh hasil: Rangka Custom Machine dan saluran exhaust mild steel.',
    imageSlot: '/assets/img/ilustrasi-painting-coating.webp',
    aiLabel: 'Ilustrasi konsep dengan AI mengikuti alur kerja video profil MPE, bukan foto aset asli pabrik.',
  },
  {
    anchor: 'section_assembling',
    code: '08',
    name: 'Assembling',
    stage: 'Perakitan',
    desc: 'Perakitan menyeluruh komponen mekanik, elemen pemanas, keran push-tap, roda kastor, motor, dan panel kontrol.',
    example: 'Contoh hasil: Integrasi kran Drinking Outlet dan panel E-Stop mesin produksi.',
    imageSlot: '/assets/img/ilustrasi-assembling.webp',
    aiLabel: 'Ilustrasi konsep dengan AI mengikuti alur kerja video profil MPE, bukan foto aset asli pabrik.',
  },
  {
    anchor: 'section_qualitycontrol',
    code: '09',
    name: 'Quality Control',
    stage: 'Inspeksi',
    desc: 'Pemeriksaan kesesuaian dimensi aktual (mm), kelurusan rangka, uji kebocoran/kelistrikan, serta kesiapan packing palet.',
    example: 'Contoh hasil: Verifikasi dimensi sebelum pengiriman dari Waru, Sidoarjo.',
    imageSlot: '/assets/img/ilustrasi-quality-control.webp',
    aiLabel: 'Ilustrasi konsep dengan AI mengikuti alur kerja video profil MPE, bukan foto aset asli pabrik.',
  },
  {
    anchor: 'section_installationonsite',
    code: '10',
    name: 'Installation Onsite',
    stage: 'Serah Terima',
    desc: 'Pengiriman armada atau kargo proyek beserta pemasangan dan uji jalan langsung di lokasi pabrik atau dapur klien.',
    example: 'Contoh hasil: Instalasi jalur ducting dapur hotel dan serah terima mesin pabrik.',
    imageSlot: '/assets/img/ilustrasi-installation-onsite.webp',
    aiLabel: 'Ilustrasi konsep dengan AI mengikuti alur kerja video profil MPE, bukan foto aset asli pabrik.',
  },
];

let activeAnchor = 'section_lasercutting';

function wrapSvgLines(text, maxChars = 48) {
  const words = String(text || '').split(/\s+/).filter(Boolean);
  const lines = [];
  let current = '';
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length > maxChars && current) {
      lines.push(current);
      current = word;
    } else {
      current = candidate;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function renderFallbackDiagram(item) {
  const exampleLines = wrapSvgLines(item.example, 48).slice(0, 2);
  const exampleSvg = exampleLines
    .map(
      (line, idx) =>
        `<tspan x="96" dy="${idx === 0 ? 0 : 20}">${line}</tspan>`,
    )
    .join('');
  const noteY = exampleLines.length > 1 ? 286 : 268;
  return `
    <svg viewBox="0 0 640 400" role="img" aria-label="Diagram proses ${item.name}">
      <rect width="640" height="400" fill="#eaeff3" />
      <rect x="44" y="44" width="552" height="312" rx="10" fill="#ffffff" stroke="#c5d2de" stroke-width="2" />
      <text x="72" y="96" fill="#c24813" font-family="IBM Plex Mono, monospace" font-size="16" font-weight="700">TAHAP ${item.code} · ${item.stage.toUpperCase()}</text>
      <text x="72" y="142" fill="#0f394c" font-family="Plus Jakarta Sans, sans-serif" font-size="30" font-weight="800">${item.name}</text>
      <line x1="72" y1="168" x2="568" y2="168" stroke="#d5dde5" stroke-width="1.5" />
      <rect x="72" y="198" width="496" height="114" rx="8" fill="#eef3f7" stroke="#0f394c" stroke-dasharray="5 4" />
      <text x="96" y="236" fill="#131c24" font-family="IBM Plex Mono, monospace" font-size="13.5">${exampleSvg}</text>
      <text x="96" y="${noteY}" fill="#4b5a68" font-family="Plus Jakarta Sans, sans-serif" font-size="12.5">Dokumentasi foto asli bengkel menunggu penyalinan aset terverifikasi.</text>
    </svg>
  `;
}

function setActiveFacility(anchor, { scrollIntoView = false } = {}) {
  const item = FACILITY_ITEMS.find((f) => f.anchor === anchor) || FACILITY_ITEMS[1];
  activeAnchor = item.anchor;

  const frame = document.getElementById('facility-main-frame');
  const titleEl = document.getElementById('facility-active-title');
  const descEl = document.getElementById('facility-active-desc');
  const aiEl = document.getElementById('facility-active-ai');

  if (titleEl) titleEl.textContent = `${item.code}. ${item.name} (${item.stage})`;
  if (descEl) descEl.textContent = `${item.desc} ${item.example}`;
  if (aiEl) aiEl.textContent = item.aiLabel;

  if (frame) {
    frame.innerHTML = renderFallbackDiagram(item);
    if (item.imageSlot) {
      const img = new Image();
      img.alt = `Ilustrasi AI proses ${item.name}`;
      img.width = 640;
      img.height = 400;
      img.decoding = 'async';
      img.onload = () => {
        if (activeAnchor === item.anchor) {
          frame.innerHTML = '';
          frame.appendChild(img);
        }
      };
      img.src = item.imageSlot;
    }
  }

  document.querySelectorAll('.facility-acc-item').forEach((row) => {
    const isMatch = row.id === item.anchor;
    row.classList.toggle('is-active', isMatch);
    const btn = row.querySelector('.facility-acc-trigger');
    const body = row.querySelector('.facility-acc-body');
    btn?.setAttribute('aria-expanded', String(isMatch));
    if (body) body.hidden = !isMatch;
    if (isMatch && scrollIntoView) {
      row.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  });

  document.querySelectorAll('[data-facility-thumb]').forEach((btn) => {
    btn.setAttribute('aria-pressed', String(btn.dataset.facilityThumb === item.anchor));
  });
}

function bindFacilityEvents() {
  document.getElementById('facility-accordion')?.addEventListener('click', (e) => {
    const trigger = e.target.closest('.facility-acc-trigger');
    if (!trigger) return;
    const anchor = trigger.dataset.facilityTarget;
    if (!anchor) return;
    setActiveFacility(anchor);
    if (window.location.hash !== `#${anchor}`) {
      history.replaceState(null, '', `#${anchor}`);
    }
  });

  document.getElementById('facility-thumb-strip')?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-facility-thumb]');
    if (!btn) return;
    const anchor = btn.dataset.facilityThumb;
    setActiveFacility(anchor, { scrollIntoView: true });
    history.replaceState(null, '', `#${anchor}`);
  });

  window.addEventListener('hashchange', () => {
    const hashAnchor = window.location.hash.replace(/^#/, '');
    if (FACILITY_ITEMS.some((f) => f.anchor === hashAnchor)) {
      setActiveFacility(hashAnchor, { scrollIntoView: true });
    }
  });
}

bindSiteHeaderEvents();
const initialHash = window.location.hash.replace(/^#/, '');
setActiveFacility(
  FACILITY_ITEMS.some((f) => f.anchor === initialHash) ? initialHash : 'section_lasercutting',
);
bindFacilityEvents();
