import { bindSiteHeaderEvents } from '../components/siteShell.js';

const FACILITY_ITEMS = [
  {
    anchor: 'section_designengineering',
    code: '01',
    name: 'Design Engineering',
    stage: 'Rekayasa',
    desc: 'Pemodelan CAD 2D/3D, perhitungan toleransi pelat, serta nesting pemotongan sebelum masuk lini produksi.',
    example: 'Contoh hasil: Gambar kerja Bain Marie, Bak Urai, dan layout ducting.',
    webpSlot: '/assets/img/ilustrasi-design-engineering.webp',
    fallbackSlot: '/assets/img/ilustrasi-design-engineering.webp',
    aiLabel: 'Ilustrasi AI proses Design Engineering (bukan foto aset mesin pabrik MPE).',
  },
  {
    anchor: 'section_lasercutting',
    code: '02',
    name: 'Laser Cutting',
    stage: 'Pemotongan',
    desc: 'Pemotongan pelat stainless steel dan mild steel presisi tinggi mengikuti gambar CAD dengan tepi bersih siap tekuk.',
    example: 'Contoh hasil: Bukaan GN pan Bain Marie, profil pisau blade, dan pelat flange ducting.',
    webpSlot: '/assets/img/ilustrasi-laser-cutting.webp',
    fallbackSlot: '/assets/img/ilustrasi-laser-cutting.png',
    aiLabel: 'Ilustrasi AI proses Laser Cutting (bukan foto aset mesin pabrik MPE).',
  },
  {
    anchor: 'section_punchingnibbling',
    code: '03',
    name: 'Punching / Nibbling',
    stage: 'Pemotongan',
    desc: 'Pelubangan pola ventilasi, dudukan baut, dan kontur panel berulang secara cepat serta seragam.',
    example: 'Contoh hasil: Lubang mounting blade dan kisi ventilasi kabinet mesin custom.',
    webpSlot: '/assets/img/ilustrasi-punching-nibbling.webp',
    fallbackSlot: '/assets/img/ilustrasi-punching-nibbling.webp',
    aiLabel: 'Ilustrasi AI proses Punching dan Nibbling (bukan foto aset mesin pabrik MPE).',
  },
  {
    anchor: 'section_bending',
    code: '04',
    name: 'Bending',
    stage: 'Pembentukan',
    desc: 'Penekukan pelat bersudut presisi menggunakan press brake untuk membentuk bodi, bibir lipatan, dan flange penguat.',
    example: 'Contoh hasil: Bodi Bain Marie, dinding Bak Urai Tembakau, dan saluran ducting.',
    webpSlot: '/assets/img/ilustrasi-bending.webp',
    fallbackSlot: '/assets/img/ilustrasi-bending.png',
    aiLabel: 'Ilustrasi AI proses Bending tekuk pelat (bukan foto aset mesin pabrik MPE).',
  },
  {
    anchor: 'section_welding',
    code: '05',
    name: 'Welding',
    stage: 'Penyambungan',
    desc: 'Pengelasan TIG/Argon food grade untuk sambungan rapat kedap air dan MIG struktural rangka mesin industri.',
    example: 'Contoh hasil: Sambungan basin Drinking Outlet, tangki Bain Marie, dan rangka mesin.',
    webpSlot: '/assets/img/ilustrasi-welding-tig.webp',
    fallbackSlot: '/assets/img/ilustrasi-welding-tig.png',
    aiLabel: 'Ilustrasi AI proses Welding TIG Argon (bukan foto aset mesin pabrik MPE).',
  },
  {
    anchor: 'section_finishingpolish',
    code: '06',
    name: 'Finishing / Polish',
    stage: 'Permukaan',
    desc: 'Penggerindaan sambungan las hingga rata serta pemolesan Hairline (#4), Satin Matte, atau Mirror Chrome (#8).',
    example: 'Contoh hasil: Permukaan higienis Bain Marie dan Drinking Outlet bebas sudut tajam.',
    webpSlot: '/assets/img/ilustrasi-finishing-polish.webp',
    fallbackSlot: '/assets/img/ilustrasi-finishing-polish.webp',
    aiLabel: 'Ilustrasi AI proses Finishing dan Polish (bukan foto aset mesin pabrik MPE).',
  },
  {
    anchor: 'section_painting',
    code: '07',
    name: 'Painting / Coating',
    stage: 'Permukaan',
    desc: 'Pengecatan industri dan pelapisan powder coating oven warna biru baja atau charcoal untuk ketahanan korosi rangka mild steel.',
    example: 'Contoh hasil: Rangka Custom Machine dan saluran exhaust mild steel.',
    webpSlot: '/assets/img/ilustrasi-painting-coating.webp',
    fallbackSlot: '/assets/img/ilustrasi-painting-coating.webp',
    aiLabel: 'Ilustrasi AI proses Painting dan Coating (bukan foto aset mesin pabrik MPE).',
  },
  {
    anchor: 'section_assembling',
    code: '08',
    name: 'Assembling',
    stage: 'Perakitan',
    desc: 'Perakitan menyeluruh komponen mekanik, elemen pemanas, keran push-tap, roda kastor, motor, dan panel kontrol.',
    example: 'Contoh hasil: Perakitan kran Drinking Outlet dan panel E-Stop mesin produksi.',
    webpSlot: '/assets/img/ilustrasi-assembling.webp',
    fallbackSlot: '/assets/img/ilustrasi-assembling.webp',
    aiLabel: 'Ilustrasi AI proses Assembling perakitan (bukan foto aset mesin pabrik MPE).',
  },
  {
    anchor: 'section_qualitycontrol',
    code: '09',
    name: 'Quality Control',
    stage: 'Inspeksi',
    desc: 'Pemeriksaan kesesuaian dimensi aktual (mm), kelurusan rangka, uji kebocoran/kelistrikan, serta kesiapan packing.',
    example: 'Contoh hasil: Verifikasi dimensi sebelum pengiriman dari Waru, Sidoarjo.',
    webpSlot: '/assets/img/ilustrasi-quality-control.webp',
    fallbackSlot: '/assets/img/ilustrasi-quality-control.webp',
    aiLabel: 'Ilustrasi AI proses Quality Control (bukan foto aset mesin pabrik MPE).',
  },
  {
    anchor: 'section_installationonsite',
    code: '10',
    name: 'Installation Onsite',
    stage: 'Serah Terima',
    desc: 'Pengiriman armada atau kargo proyek beserta pemasangan dan uji jalan langsung di lokasi pabrik atau dapur klien.',
    example: 'Contoh hasil: Instalasi jalur ducting dapur hotel dan serah terima mesin pabrik.',
    webpSlot: '/assets/img/ilustrasi-installation-onsite.webp',
    fallbackSlot: '/assets/img/ilustrasi-installation-onsite.webp',
    aiLabel: 'Ilustrasi AI proses Installation Onsite (bukan foto aset mesin pabrik MPE).',
  },
];

let activeAnchor = 'section_lasercutting';

function renderFallbackSvg(item) {
  return `
    <svg viewBox="0 0 640 400" role="img" aria-label="Ilustrasi skematik proses ${item.name}">
      <rect width="640" height="400" fill="#eaeff3" />
      <rect x="40" y="40" width="560" height="320" rx="10" fill="#ffffff" stroke="#c5d2de" stroke-width="2" />
      <text x="68" y="96" fill="#c24813" font-family="IBM Plex Mono, monospace" font-size="15" font-weight="700">TAHAP ${item.code} · ${item.stage.toUpperCase()}</text>
      <text x="68" y="142" fill="#0f394c" font-family="Plus Jakarta Sans, sans-serif" font-size="28" font-weight="800">${item.name}</text>
      <text x="68" y="210" fill="#4b5a68" font-family="Plus Jakarta Sans, sans-serif" font-size="14">Memuat ilustrasi proses... Jika gambar belum tampil, baca rincian tahap di bawah.</text>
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
    frame.innerHTML = renderFallbackSvg(item);
    const tryLoad = (src, fallbackSrc) => {
      const img = new Image();
      img.alt = `Ilustrasi AI proses ${item.name}`;
      img.width = 1120;
      img.height = 700;
      img.decoding = 'async';
      img.onload = () => {
        if (activeAnchor === item.anchor) {
          frame.innerHTML = '';
          frame.appendChild(img);
        }
      };
      img.onerror = () => {
        if (fallbackSrc && fallbackSrc !== src) {
          tryLoad(fallbackSrc, null);
        }
      };
      img.src = src;
    };
    tryLoad(item.webpSlot, item.fallbackSlot);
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
