import {
  HERO_PROCESSES,
  SITE_CONFIG,
  buildConfiguratorUrl,
} from '../config/site.js';
import { FINISHES, MATERIALS, PRODUCTS, getProductById } from '../data/products.js';
import { renderParametricBlueprint } from '../components/parametricBlueprint.js';
import { bindSiteHeaderEvents } from '../components/siteShell.js';

const homeState = {
  // Tiga pilihan tampilan beranda Hybrid Dynamic (Konsep C): 'produk' | 'proses' | 'proyek'
  // Pengguna yang mengubah tampilan secara manual; tidak ada putaran otomatis.
  activeTab: 'produk',
  selectedProductId: 'bain-marie',
  selectedProcessId: 'laser-cutting',
  previewMode: '3d', // '3d' | '2d'
  webglUnavailable: false,
  viewerMounted: false,
};

let heroViewer = null;
let heroViewerPromise = null;

function formatMm(val) {
  return Number(val).toLocaleString('id-ID');
}

function renderProcessDiagramSvg(processItem) {
  if (processItem.id === 'bending') {
    return `
      <svg class="process-diagram-svg" viewBox="0 0 420 240" role="img" aria-label="Diagram teknis proses ${processItem.name}">
        <rect width="420" height="240" fill="#eaeff3" rx="6" />
        <line x1="28" y1="196" x2="392" y2="196" stroke="#9fb0c0" stroke-dasharray="4 4" />
        <polygon points="186,44 234,44 210,118" fill="#0f394c" />
        <path d="M90,148 L184,148 L210,122 L236,148 L330,148" fill="none" stroke="#c24813" stroke-width="4" stroke-linejoin="round" />
        <polygon points="130,156 184,156 210,182 236,156 290,156 290,196 130,196" fill="#dce7ef" stroke="#0f394c" stroke-width="2" />
        <text x="28" y="32" class="bp-meta-strong">PROSES 04: BENDING PRESS BRAKE</text>
        <text x="28" y="220" class="bp-meta">Sudut presisi pelat stainless & mild steel · Ilustrasi teknis</text>
      </svg>
    `;
  }
  if (processItem.id === 'welding') {
    return `
      <svg class="process-diagram-svg" viewBox="0 0 420 240" role="img" aria-label="Diagram teknis proses ${processItem.name}">
        <rect width="420" height="240" fill="#eaeff3" rx="6" />
        <rect x="64" y="148" width="142" height="36" fill="#ffffff" stroke="#0f394c" stroke-width="2" />
        <rect x="214" y="148" width="142" height="36" fill="#dce7ef" stroke="#0f394c" stroke-width="2" />
        <line x1="252" y1="54" x2="210" y2="144" stroke="#0f394c" stroke-width="8" stroke-linecap="round" />
        <circle cx="210" cy="148" r="9" fill="#c24813" />
        <circle cx="210" cy="148" r="18" fill="none" stroke="#c24813" stroke-width="1.5" stroke-dasharray="3 3" />
        <text x="28" y="32" class="bp-meta-strong">PROSES 05: WELDING TIG ARGON & MIG</text>
        <text x="28" y="220" class="bp-meta">Sambungan rapat food grade & struktural · Ilustrasi teknis</text>
      </svg>
    `;
  }
  return `
    <svg class="process-diagram-svg" viewBox="0 0 420 240" role="img" aria-label="Diagram teknis proses ${processItem.name}">
      <rect width="420" height="240" fill="#eaeff3" rx="6" />
      <rect x="52" y="150" width="316" height="24" fill="#ffffff" stroke="#0f394c" stroke-width="2" />
      <rect x="190" y="42" width="40" height="44" rx="4" fill="#0f394c" />
      <polygon points="198,86 222,86 213,104 207,104" fill="#4b5a68" />
      <line x1="210" y1="104" x2="210" y2="150" stroke="#c24813" stroke-width="3" />
      <circle cx="210" cy="150" r="6" fill="#c24813" />
      <line x1="52" y1="194" x2="368" y2="194" stroke="#c24813" stroke-width="1.2" />
      <text x="28" y="32" class="bp-meta-strong">PROSES 02: LASER CUTTING PRESISI</text>
      <text x="28" y="220" class="bp-meta">Pemotongan pelat sesuai gambar CAD · Ilustrasi teknis</text>
    </svg>
  `;
}

function updateHeroProductReadout() {
  const product = getProductById(homeState.selectedProductId);
  const mat = MATERIALS[product.defaultMaterial];
  const fin = FINISHES[product.defaultFinish];

  const ctaBtn = document.getElementById('hero-estimate-cta');
  if (ctaBtn) {
    ctaBtn.href = buildConfiguratorUrl(product.id);
    ctaBtn.setAttribute('aria-label', `Hitung Estimasi untuk ${product.name}`);
  }

  const dimOverlay = document.getElementById('hero-dim-overlay');
  if (dimOverlay) {
    dimOverlay.innerHTML = `
      <span class="dim-accent">P ${formatMm(product.defaults.length)} mm</span>
      <span>×</span>
      <span>L ${formatMm(product.defaults.width)} mm</span>
      <span>×</span>
      <span class="dim-accent">T ${formatMm(product.defaults.height)} mm</span>
    `;
  }

  const readoutEl = document.getElementById('hero-product-readout');
  if (readoutEl) {
    readoutEl.innerHTML = `
      <span><strong>${product.name}</strong> · ${mat.shortName} (${fin.shortName})</span>
      <span>Ilustrasi dimensi; gambar kerja final mengikuti persetujuan teknis workshop.</span>
    `;
  }

  // Sinkronkan radio produk
  document.querySelectorAll('input[name="hero-product"]').forEach((radio) => {
    radio.checked = radio.value === product.id;
  });

  // Perbarui foto asli dari situs resmi MPE pada mode Foto Asli
  const realPhotoEl = document.getElementById('hero-real-photo');
  if (realPhotoEl && product.realImage) {
    realPhotoEl.src = product.realImage;
    realPhotoEl.alt = product.realImageAlt || `Foto asli ${product.name} CV. Mentari Pagi Engineering`;
    realPhotoEl.classList.toggle('is-contain', product.realImageFit === 'contain');
  }

  // Perbarui poster Blueprint 2D instan (terbaca segera sebelum WebGL siap dan sebagai fallback 2D)
  const posterHost = document.getElementById('hero-poster-2d');
  if (posterHost) {
    posterHost.innerHTML = renderParametricBlueprint({
      product,
      lengthMm: product.defaults.length,
      widthMm: product.defaults.width,
      heightMm: product.defaults.height,
      thicknessMm: product.defaultThickness,
      materialShortName: `${mat.shortName} · ${fin.shortName}`,
      compact: false,
    });
  }

  if (heroViewer && homeState.activeTab === 'produk' && homeState.previewMode === '3d' && !homeState.webglUnavailable) {
    heroViewer.updateModel({
      product,
      lengthMm: product.defaults.length,
      widthMm: product.defaults.width,
      heightMm: product.defaults.height,
      thicknessMm: product.defaultThickness,
      finishId: product.defaultFinish,
    });
  }
}

function updateHeroPreviewModeUI() {
  const host3d = document.getElementById('hero-viewer-3d');
  const poster2d = document.getElementById('hero-poster-2d');
  const photoStage = document.getElementById('hero-photo-stage');
  const dimOverlay = document.getElementById('hero-dim-overlay');
  const fallbackBanner = document.getElementById('hero-webgl-notice');
  const btn3d = document.getElementById('hero-btn-3d');
  const btn2d = document.getElementById('hero-btn-2d');
  const btnPhoto = document.getElementById('hero-btn-photo');
  const btnReset = document.getElementById('hero-btn-reset');

  const showPhoto = homeState.previewMode === 'photo';
  const show3d = homeState.previewMode === '3d' && !homeState.webglUnavailable && homeState.viewerMounted;
  const show2d = !showPhoto && !show3d;

  host3d?.classList.toggle('is-hidden', !show3d);
  photoStage?.classList.toggle('is-hidden', !showPhoto);
  poster2d?.classList.toggle('is-hidden', !show2d);
  dimOverlay?.classList.toggle('is-hidden', showPhoto);
  fallbackBanner?.classList.toggle('is-hidden', !homeState.webglUnavailable || showPhoto);

  if (btn3d) {
    btn3d.setAttribute('aria-pressed', String(homeState.previewMode === '3d' && !homeState.webglUnavailable));
    btn3d.disabled = homeState.webglUnavailable;
  }
  if (btn2d) {
    btn2d.setAttribute('aria-pressed', String(!showPhoto && (homeState.previewMode === '2d' || homeState.webglUnavailable)));
  }
  if (btnPhoto) {
    btnPhoto.setAttribute('aria-pressed', String(showPhoto));
  }
  btnReset?.classList.toggle('is-hidden', !show3d);
}

function activateWebglFallback() {
  homeState.webglUnavailable = true;
  homeState.previewMode = '2d';
  updateHeroPreviewModeUI();
}

async function ensureHeroViewer3D() {
  if (homeState.webglUnavailable || homeState.activeTab !== 'produk' || homeState.previewMode !== '3d') {
    return null;
  }
  if (heroViewer) {
    homeState.viewerMounted = true;
    updateHeroPreviewModeUI();
    updateHeroProductReadout();
    return heroViewer;
  }
  if (!heroViewerPromise) {
    heroViewerPromise = import('../components/viewer3d.js')
      .then(({ ProductViewer3D }) => {
        const host = document.getElementById('hero-viewer-3d');
        if (!host) return null;
        // Gunakan transparentBg: true dan showGrid: false agar model menyatu dengan lantai studio terang 01-Beranda.png
        const inst = new ProductViewer3D(host, {
          transparentBg: true,
          showGrid: false,
          onWebGLUnavailable: () => activateWebglFallback(),
        });
        if (!inst.renderer) {
          activateWebglFallback();
          return null;
        }
        inst.renderer.domElement.addEventListener('webglcontextlost', (ev) => {
          ev.preventDefault();
          activateWebglFallback();
        });
        heroViewer = inst;
        homeState.viewerMounted = true;
        updateHeroPreviewModeUI();
        updateHeroProductReadout();
        return heroViewer;
      })
      .catch(() => {
        activateWebglFallback();
        return null;
      });
  }
  return heroViewerPromise;
}

function updateHeroProcessPanel() {
  const proc = HERO_PROCESSES.find((p) => p.id === homeState.selectedProcessId) || HERO_PROCESSES[0];

  const titleEl = document.getElementById('hero-process-title');
  const stageEl = document.getElementById('hero-process-stage');
  const descEl = document.getElementById('hero-process-desc');
  const noteEl = document.getElementById('hero-process-note');
  const ctaEl = document.getElementById('hero-process-cta');
  const visualEl = document.getElementById('hero-process-visual');
  const captionEl = document.getElementById('hero-process-caption');

  if (titleEl) titleEl.textContent = proc.name;
  if (stageEl) stageEl.textContent = proc.stage;
  if (descEl) descEl.textContent = proc.summary;
  if (noteEl) noteEl.textContent = proc.specNote;
  if (ctaEl) ctaEl.href = proc.facilityAnchor;
  if (captionEl) captionEl.textContent = proc.illustrationLabel;

  if (visualEl) {
    // Coba tampilkan ilustrasi AI lokal bila tersedia; fallback otomatis ke diagram teknis SVG tanpa gambar rusak
    visualEl.innerHTML = renderProcessDiagramSvg(proc);
    if (proc.localImageSlot) {
      const img = new Image();
      img.alt = `Ilustrasi proses ${proc.name} (AI)`;
      img.className = 'process-illustration-img';
      img.width = 640;
      img.height = 400;
      img.decoding = 'async';
      img.onload = () => {
        if (homeState.selectedProcessId === proc.id && visualEl) {
          visualEl.innerHTML = '';
          visualEl.appendChild(img);
        }
      };
      img.src = proc.localImageSlot;
    }
  }

  document.querySelectorAll('input[name="hero-process"]').forEach((radio) => {
    radio.checked = radio.value === proc.id;
  });
}

function switchHeroTab(tabId, { focusTab = false } = {}) {
  const validTabs = ['produk', 'proses', 'proyek'];
  if (!validTabs.includes(tabId)) return;
  homeState.activeTab = tabId;

  document.querySelectorAll('[data-hero-tab]').forEach((btn) => {
    const isSelected = btn.dataset.heroTab === tabId;
    btn.setAttribute('aria-selected', String(isSelected));
    btn.tabIndex = isSelected ? 0 : -1;
    if (isSelected && focusTab) {
      btn.focus();
    }
  });

  document.querySelectorAll('[data-hero-panel]').forEach((panel) => {
    const isMatch = panel.dataset.heroPanel === tabId;
    panel.hidden = !isMatch;
    panel.classList.toggle('is-hidden', !isMatch);
  });

  if (tabId === 'produk') {
    updateHeroProductReadout();
    updateHeroPreviewModeUI();
    if (homeState.previewMode === '3d' && !homeState.webglUnavailable) {
      ensureHeroViewer3D().then((v) => v?.handleResize());
    }
  } else if (tabId === 'proses') {
    updateHeroProcessPanel();
  }
}

function hydrateFeaturedProducts() {
  const grid = document.getElementById('home-featured-products');
  if (!grid) return;

  const featured = SITE_CONFIG.featuredProductIds
    .map((id) => PRODUCTS.find((p) => p.id === id))
    .filter(Boolean);

  grid.innerHTML = featured
    .map((p) => {
      const mat = MATERIALS[p.defaultMaterial];
      const shortTitle = SITE_CONFIG.homeProductShortLabels[p.id] || p.name;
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
        <article class="studio-card">
          <figure class="studio-card__media${p.realImage ? ' has-photo' : ''}">${mediaHtml}</figure>
          <h3 class="studio-card__title">
            <a class="studio-card__link" href="${SITE_CONFIG.routes.products}${p.slug}/">${shortTitle}</a>
          </h3>
          <p class="studio-card__meta">${p.shortDesc}</p>
          <footer class="studio-card__footer">
            <span class="studio-card__spec">${mat.shortName} · ${formatMm(p.defaults.length)} mm</span>
            <a class="studio-card__action" href="${buildConfiguratorUrl(p.id)}">Atur ukuran</a>
          </footer>
        </article>
      `;
    })
    .join('');
}

function bindHomeInteractions() {
  // 1. Switcher 3 tampilan Hybrid Dynamic (klik & navigasi keyboard WAI-ARIA tablist)
  const tablist = document.getElementById('hero-mode-tablist');
  const tabs = [...document.querySelectorAll('[data-hero-tab]')];

  tablist?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-hero-tab]');
    if (!btn) return;
    switchHeroTab(btn.dataset.heroTab);
  });

  tablist?.addEventListener('keydown', (e) => {
    const currentIdx = tabs.findIndex((t) => t.dataset.heroTab === homeState.activeTab);
    if (currentIdx === -1) return;
    let nextIdx = null;
    if (e.key === 'ArrowRight') nextIdx = (currentIdx + 1) % tabs.length;
    if (e.key === 'ArrowLeft') nextIdx = (currentIdx - 1 + tabs.length) % tabs.length;
    if (e.key === 'Home') nextIdx = 0;
    if (e.key === 'End') nextIdx = tabs.length - 1;
    if (nextIdx !== null) {
      e.preventDefault();
      switchHeroTab(tabs[nextIdx].dataset.heroTab, { focusTab: true });
    }
  });

  // 2. Radio pemilih cepat produk di Tab 1 (dipertahankan saat pindah tab & saat klik Hitung Estimasi)
  document.getElementById('hero-product-pills')?.addEventListener('change', (e) => {
    const input = e.target.closest('input[name="hero-product"]');
    if (!input) return;
    homeState.selectedProductId = input.value;
    updateHeroProductReadout();
  });

  // 3. Toggle 3D PBR / Blueprint 2D & Reset Sudut di Hero
  document.getElementById('hero-btn-3d')?.addEventListener('click', () => {
    if (homeState.webglUnavailable) return;
    homeState.previewMode = '3d';
    updateHeroPreviewModeUI();
    ensureHeroViewer3D();
  });

  document.getElementById('hero-btn-2d')?.addEventListener('click', () => {
    homeState.previewMode = '2d';
    updateHeroPreviewModeUI();
  });

  document.getElementById('hero-btn-photo')?.addEventListener('click', () => {
    homeState.previewMode = 'photo';
    updateHeroPreviewModeUI();
  });

  document.getElementById('hero-btn-reset')?.addEventListener('click', () => {
    heroViewer?.resetCamera();
  });

  // 4. Radio pemilih cepat proses di Tab 2
  document.getElementById('hero-process-pills')?.addEventListener('change', (e) => {
    const input = e.target.closest('input[name="hero-process"]');
    if (!input) return;
    homeState.selectedProcessId = input.value;
    updateHeroProcessPanel();
  });

  // 5. Muat Three.js 3D PBR hanya saat area stage terlihat (poster 2D tampil segera)
  const stageEl = document.getElementById('hero-stage-box');
  if (stageEl && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          io.disconnect();
          ensureHeroViewer3D();
        }
      },
      { rootMargin: '80px' },
    );
    io.observe(stageEl);
  } else {
    ensureHeroViewer3D();
  }

  // 6. Bersihkan resource WebGL saat meninggalkan halaman
  window.addEventListener('pagehide', () => {
    heroViewer?.dispose();
    heroViewer = null;
  });
}

// Bootstrap Beranda Hybrid Dynamic (Konsep C, F1-Revisi Desain)
bindSiteHeaderEvents();
hydrateFeaturedProducts();
updateHeroProductReadout();
updateHeroProcessPanel();
updateHeroPreviewModeUI();
bindHomeInteractions();
