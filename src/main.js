import {
  COMPANY_INFO,
  FACILITIES,
  FINISHES,
  MATERIALS,
  PRODUCTS,
  SHOPEE_CONFIG,
  THICKNESS_OPTIONS,
  getProductById,
} from './data/products.js';
import {
  DEFAULT_USD_IDR,
  calculateCompounding,
  calculateFabricationPrice,
  fetchLiveUsdIdr,
  formatIdr,
  formatUsd,
} from './core/pricing.js';
import {
  DESTINATION_ZONES,
  ORIGIN,
  calculateShippingEstimate,
  fetchLiveKiriminAjaRates,
} from './core/shipping.js';
import { renderParametricBlueprint } from './components/parametricBlueprint.js';
import { icon } from './components/icons.js';
import { bindSiteHeaderEvents, renderSiteHeader } from './components/siteShell.js';

const initialProduct = PRODUCTS[0];

const state = {
  // Kurs USD
  usdRate: DEFAULT_USD_IDR,
  rateSource: 'Memuat kurs USD live...',
  rateUpdated: 'Menunggu sinkronisasi',
  rateIsLive: false,
  // Filter katalog & fasilitas
  catalogFilter: 'all',
  facilityFilter: 'all',
  mobileNavOpen: false,
  // Konfigurator 3D PBR + Blueprint 2D
  viewMode: '3d', // '3d' | '2d'
  webglUnavailable: false,
  productId: initialProduct.id,
  materialId: initialProduct.defaultMaterial,
  finishId: initialProduct.defaultFinish,
  thicknessMm: initialProduct.defaultThickness,
  lengthMm: initialProduct.defaults.length,
  widthMm: initialProduct.defaults.width,
  heightMm: initialProduct.defaults.height,
  qty: initialProduct.defaults.qty,
  touchedFields: {},
  // Kalkulator Lapis 2 (Compounding)
  compoundMode: 'escalation', // 'escalation' | 'termin'
  annualRatePercent: 8.5,
  months: 6,
  dpPercent: 30,
  // Ongkir & proxy KiriminAja
  destinationId: 'jabodetabek',
  liveShipStatus: 'idle', // 'idle' | 'loading' | 'success' | 'error'
  liveShipMessage: 'Klik "Cek Tarif Live KiriminAja" saat berjalan di hosting PHP Hostinger.',
  liveShipServices: [],
};

let viewer3d = null;
let viewerLoadingPromise = null;

const appEl = document.getElementById('app');

function clamp(v, min, max) {
  if (!Number.isFinite(v)) return min;
  return Math.max(min, Math.min(max, v));
}

function validateDimensions(product) {
  const errors = {};
  const check = (key, val, lim, label) => {
    if (!Number.isFinite(val) || val < lim.min || val > lim.max) {
      errors[key] = `${label} harus ${lim.min}-${lim.max} mm`;
    }
  };
  check('lengthMm', state.lengthMm, product.limits.length, 'Panjang');
  check('widthMm', state.widthMm, product.limits.width, 'Lebar');
  check('heightMm', state.heightMm, product.limits.height, 'Tinggi');
  if (!Number.isFinite(state.qty) || state.qty < 1 || state.qty > 500) {
    errors.qty = 'Jumlah unit 1-500';
  }
  return errors;
}

function computeSnapshot() {
  const product = getProductById(state.productId);
  const safeL = clamp(state.lengthMm, product.limits.length.min, product.limits.length.max);
  const safeW = clamp(state.widthMm, product.limits.width.min, product.limits.width.max);
  const safeH = clamp(state.heightMm, product.limits.height.min, product.limits.height.max);
  const safeQty = clamp(state.qty, 1, 500);

  const pricing = calculateFabricationPrice({
    product,
    materialId: state.materialId,
    finishId: state.finishId,
    thicknessMm: state.thicknessMm,
    lengthMm: safeL,
    widthMm: safeW,
    heightMm: safeH,
    qty: safeQty,
    usdToIdr: state.usdRate,
  });

  const compounding = calculateCompounding({
    principalIdr: pricing.subtotalIdr,
    annualRatePercent: state.annualRatePercent,
    months: state.months,
    compoundsPerYear: 12,
    mode: state.compoundMode,
    dpPercent: state.dpPercent,
  });

  const shipping = calculateShippingEstimate({
    lengthMm: safeL,
    widthMm: safeW,
    heightMm: safeH,
    unitMassKg: pricing.unitMassKg,
    qty: safeQty,
    destinationId: state.destinationId,
  });

  return { product, safeL, safeW, safeH, safeQty, pricing, compounding, shipping };
}

function renderShell() {
  const categories = ['all', ...new Set(PRODUCTS.map((p) => p.category))];
  const facilityStages = [
    'all',
    'Rekayasa',
    'Pemotongan',
    'Pembentukan',
    'Penyambungan',
    'Permukaan',
    'Perakitan',
    'Inspeksi',
    'Serah Terima',
  ];

  appEl.innerHTML = `
    ${renderSiteHeader({ activeNav: 'konfigurator', showRateChip: true })}

    <main id="top">
      <!-- HERO SECTION -->
      <section class="hero-section">
        <div class="container hero-grid">
          <div>
            <div class="hero-kicker">CV. MENTARI PAGI ENGINEERING · MEDAENG, WARU, SIDOARJO</div>
            <h1>Fabrikasi Baja Custom Presisi dengan Preview 3D Stainless, Kurs USD, & Ongkir Otomatis</h1>
            <p class="hero-lead">
              Berdiri sejak ${COMPANY_INFO.founded}, melayani rancang bangun peralatan dapur stainless, mesin industri custom,
              blade presisi, dan ducting. Pilih jalur <strong>Grosir Shopee</strong> untuk ukuran standar atau
              <strong>Katalog Web</strong> untuk pengadaan borongan berdimensi custom.
            </p>
            <div class="cta-row">
              <a href="#konfigurator" class="btn btn-accent">
                ${icon('eye', 'icon')}
                Coba Preview 3D & Kalkulator
              </a>
              <a href="#katalog" class="btn btn-ghost">
                Lihat 6 Katalog Produk
              </a>
            </div>
          </div>

          <aside class="hero-spec-panel" aria-label="Parameter acuan fabrikasi">
            <div class="spec-panel-head">ACUAN PRODUKSI & PENGIRIMAN LIVE</div>
            <div id="hero-facts" class="fact-list tabular"></div>
          </aside>
        </div>
      </section>

      <!-- KATALOG 6 PRODUK HYBRID -->
      <section id="katalog" class="section-block">
        <div class="container">
          <div class="section-head">
            <div>
              <h2>Katalog 6 Produk: Jalur Grosir Shopee vs Borongan Web</h2>
              <p>Seluruh deskripsi produk mengacu pada lini fabrikasi nyata MPE. Pilih produk untuk langsung membuka model 3D PBR dan kalkulator estimasi borongan.</p>
            </div>
          </div>

          <div class="channel-split">
            <div class="channel-card is-shopee">
              ${icon('shopping-bag', 'icon icon-lg')}
              <div>
                <h3>Jalur Shopee: Penjualan Grosir (Ukuran Standar)</h3>
                <p>Cocok untuk pembelian paket grosir siap kirim dengan dimensi baku melalui etalase Shopee resmi.</p>
              </div>
            </div>
            <div class="channel-card is-borongan">
              ${icon('sliders', 'icon icon-lg')}
              <div>
                <h3>Jalur Katalog Web: Pembelian Borongan & Custom Proyek</h3>
                <p>Atur dimensi P × L × T (mm), pilih finishing chrome/hairline/powder coat, hitung proyeksi USD, dan cek ongkir kargo.</p>
              </div>
            </div>
          </div>

          <div id="catalog-filters" class="filter-bar" role="group" aria-label="Filter kategori produk">
            ${categories
              .map(
                (cat) => `
              <button type="button" class="filter-btn" data-catalog-filter="${cat}" aria-pressed="${cat === 'all'}">
                ${cat === 'all' ? 'Semua Produk (6)' : cat}
              </button>
            `,
              )
              .join('')}
          </div>

          <div id="catalog-grid" class="catalog-grid" aria-live="polite"></div>
        </div>
      </section>

      <!-- KONFIGURATOR 3D PBR + BLUEPRINT 2D + KALKULATOR 2-LAPIS + ONGKIR -->
      <section id="konfigurator" class="section-block is-surface">
        <div class="container">
          <div class="section-head">
            <div>
              <h2>Konfigurator 3D Stainless Realistis, Kalkulator USD + Compounding, & Ongkir</h2>
              <p>Ubah ukuran P × L × T atau warna finishing permukaan di sebelah kiri. Model 3D PBR, berat pelat, estimasi harga USD, proyeksi compounding, dan ongkir otomatis langsung menyesuaikan.</p>
            </div>
          </div>

          <div class="workbench-grid">
            <!-- KOLOM KIRI: VIEWPORT 3D PBR + BLUEPRINT 2D + INPUT DIMENSI & FINISHING + ONGKIR -->
            <div>
              <div class="panel">
                <div class="panel-head-row">
                  <h3 class="panel-title">
                    ${icon('ruler', 'icon icon-lg')}
                    <span id="stage-title">Preview 3D Realistis</span>
                  </h3>
                  <div class="inline-controls">
                    <div class="segmented" role="group" aria-label="Pilih mode tampilan preview">
                      <button type="button" id="btn-mode-3d" data-view-mode="3d" aria-pressed="true">
                        ${icon('box', 'icon icon-sm')} 3D PBR
                      </button>
                      <button type="button" id="btn-mode-2d" data-view-mode="2d" aria-pressed="false">
                        ${icon('layers', 'icon icon-sm')} Blueprint 2D
                      </button>
                    </div>
                    <button type="button" id="btn-reset-cam" class="btn btn-ghost btn-sm">
                      Reset Sudut
                    </button>
                  </div>
                </div>

                <div class="stage-shell">
                  <div id="webgl-fallback-notice" class="notice-banner is-hidden" role="status">
                    <span><strong>Mode Blueprint 2D Aktif:</strong> WebGL 3D tidak tersedia pada perangkat atau browser ini, sehingga preview otomatis menampilkan gambar teknik 2D.</span>
                  </div>
                  <div id="viewer-3d-host" class="viewer-3d-host" aria-label="Kanvas preview 3D interaktif produk fabrikasi">
                    <div class="viewer-loading">Memuat mesin 3D PBR Stainless...</div>
                  </div>
                  <div id="blueprint-host" class="blueprint-host is-hidden"></div>
                  <div id="stage-hud" class="stage-hud tabular"></div>
                </div>

                <!-- Pilihan Warna & Finishing Permukaan (R-39 Semantic Fieldset + Legend) -->
                <fieldset class="finish-fieldset" aria-describedby="finish-desc">
                  <div class="finish-legend-row">
                    <legend class="finish-legend">Finishing Permukaan & Warna (Update 3D PBR + Biaya/m²)</legend>
                    <span id="finish-active-tag" class="finish-active-tag"></span>
                  </div>
                  <div id="finish-swatches" class="finish-swatches" role="group" aria-label="Daftar pilihan finishing permukaan"></div>
                  <div id="finish-desc" class="finish-desc"></div>
                </fieldset>

                <!-- Pilihan Produk & Material -->
                <div class="form-grid stack-sm">
                  <div class="field">
                    <label for="inp-product">Produk Borongan</label>
                    <select id="inp-product">
                      ${PRODUCTS.map((p) => `<option value="${p.id}">${p.name}</option>`).join('')}
                    </select>
                  </div>
                  <div class="field">
                    <label for="inp-material">Material Pelat Baja</label>
                    <select id="inp-material"></select>
                  </div>
                </div>

                <!-- Dimensi P × L × T (mm) + Slider Sinkron -->
                <div class="form-grid-3 stack-sm">
                  <div class="field">
                    <label for="inp-length">
                      <span>Panjang (P)</span>
                      <span id="lim-length" class="mono"></span>
                    </label>
                    <input id="inp-length" type="number" inputmode="numeric" step="10" class="tabular" />
                    <input id="rng-length" type="range" step="10" aria-label="Slider panjang produk milimeter" />
                    <span id="err-length" class="field-error"></span>
                  </div>

                  <div class="field">
                    <label for="inp-width">
                      <span>Lebar (L)</span>
                      <span id="lim-width" class="mono"></span>
                    </label>
                    <input id="inp-width" type="number" inputmode="numeric" step="10" class="tabular" />
                    <input id="rng-width" type="range" step="10" aria-label="Slider lebar produk milimeter" />
                    <span id="err-width" class="field-error"></span>
                  </div>

                  <div class="field">
                    <label for="inp-height">
                      <span id="lbl-height">Tinggi (T)</span>
                      <span id="lim-height" class="mono"></span>
                    </label>
                    <input id="inp-height" type="number" inputmode="numeric" step="5" class="tabular" />
                    <input id="rng-height" type="range" step="5" aria-label="Slider tinggi atau tebal produk milimeter" />
                    <span id="err-height" class="field-error"></span>
                  </div>
                </div>

                <!-- Ketebalan Pelat & Jumlah Borongan -->
                <div class="form-grid">
                  <div class="field">
                    <label for="inp-thickness">Ketebalan Pelat (mm)</label>
                    <select id="inp-thickness" class="tabular">
                      ${THICKNESS_OPTIONS.map((t) => `<option value="${t}">${t.toFixed(1)} mm</option>`).join('')}
                    </select>
                  </div>
                  <div class="field">
                    <label for="inp-qty">
                      <span>Jumlah Pesanan Borongan</span>
                      <span class="mono">1-500 unit</span>
                    </label>
                    <input id="inp-qty" type="number" inputmode="numeric" min="1" max="500" step="1" class="tabular" />
                    <span id="err-qty" class="field-error"></span>
                  </div>
                </div>
              </div>

              <!-- PANEL ONGKIR OTOMATIS + PROXY KIRIMINAJA -->
              <div class="panel" id="ongkir">
                <div class="panel-head-row">
                  <h3 class="panel-title">
                    ${icon('truck', 'icon icon-lg')}
                    Estimasi Ongkir Otomatis (Aktual vs Volumetrik)
                  </h3>
                </div>

                <div class="form-grid">
                  <div class="field">
                    <label for="inp-origin">Titik Kirim Pabrik</label>
                    <input id="inp-origin" type="text" value="${ORIGIN.label}" disabled />
                  </div>
                  <div class="field">
                    <label for="inp-dest">Kota / Zona Tujuan</label>
                    <select id="inp-dest">
                      ${DESTINATION_ZONES.map((z) => `<option value="${z.id}">${z.label}</option>`).join('')}
                    </select>
                  </div>
                </div>

                <div id="shipping-output"></div>

                <div class="shipping-live-bar">
                  <button type="button" id="btn-check-live-ship" class="btn btn-ghost btn-sm">
                    ${icon('truck', 'icon icon-sm')}
                    <span id="live-ship-btn-text">Cek Tarif Live KiriminAja</span>
                  </button>
                  <span id="live-ship-status" class="shipping-live-status" aria-live="polite">${state.liveShipMessage}</span>
                </div>
                <div id="live-ship-results"></div>
              </div>
            </div>

            <!-- KOLOM KANAN: KALKULATOR 2-LAPIS (USD LIVE + COMPOUNDING) -->
            <div>
              <div class="panel">
                <div class="panel-head-row">
                  <h3 class="panel-title">
                    ${icon('calculator', 'icon icon-lg')}
                    Lapis 1: Estimasi Harga Borongan Berbasis Kurs USD
                  </h3>
                </div>
                <div id="pricing-output"></div>
              </div>

              <div class="panel">
                <div class="panel-head-row">
                  <h3 class="panel-title">
                    ${icon('clock', 'icon icon-lg')}
                    Lapis 2: Kalkulator Compounding (Eskalasi USD / Termin)
                  </h3>
                </div>

                <div class="segmented is-full" role="group" aria-label="Pilih mode kalkulator compounding">
                  <button type="button" id="btn-cmp-escalation" data-compound-mode="escalation" aria-pressed="true">
                    Proyeksi Eskalasi USD
                  </button>
                  <button type="button" id="btn-cmp-termin" data-compound-mode="termin" aria-pressed="false">
                    Simulasi Termin / Cicilan
                  </button>
                </div>

                <div id="compound-inputs" class="form-grid">
                  <div class="field">
                    <label for="inp-rate" id="lbl-rate">Eskalasi / Tahun (%)</label>
                    <input id="inp-rate" type="number" min="0" max="40" step="0.5" value="${state.annualRatePercent}" class="tabular" />
                  </div>
                  <div class="field">
                    <label for="inp-months" id="lbl-months">Jadwal Kirim (Bulan)</label>
                    <input id="inp-months" type="number" min="1" max="36" step="1" value="${state.months}" class="tabular" />
                  </div>
                  <div class="field is-hidden" id="wrap-dp">
                    <label for="inp-dp">Uang Muka / DP (%)</label>
                    <input id="inp-dp" type="number" min="10" max="80" step="5" value="${state.dpPercent}" class="tabular" />
                  </div>
                </div>

                <div id="compounding-output"></div>

                <div class="cta-row gap-top-md">
                  <button type="button" id="btn-send-to-form" class="btn btn-accent flex-1">
                    ${icon('send', 'icon')}
                    Masukkan ke Form Reservasi
                  </button>
                  <button type="button" id="btn-copy-spec" class="btn btn-ghost">
                    ${icon('copy', 'icon')}
                    <span id="copy-spec-label">Salin Spek</span>
                  </button>
                </div>
                <div class="gap-top-xs">
                  <button type="button" id="btn-config-shopee" class="btn btn-shopee w-full">
                    ${icon('shopping-bag', 'icon')}
                    Bandingkan dengan Paket Grosir Shopee
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <!-- 10 FASILITAS WORKSHOP -->
      <section id="fasilitas" class="section-block">
        <div class="container">
          <div class="section-head">
            <div>
              <h2>10 Fasilitas Workshop & Alur Pengerjaan Proyek</h2>
              <p>Seluruh tahapan fabrikasi dilakukan terintegrasi di bengkel produksi Medaeng, Waru, Sidoarjo mulai dari gambar teknik hingga instalasi di lokasi.</p>
            </div>
          </div>

          <div id="facility-filters" class="filter-bar" role="group" aria-label="Filter tahap fasilitas">
            ${facilityStages
              .map(
                (st) => `
              <button type="button" class="filter-btn" data-facility-filter="${st}" aria-pressed="${st === 'all'}">
                ${st === 'all' ? 'Semua Tahap (10)' : st}
              </button>
            `,
              )
              .join('')}
          </div>

          <div id="facilities-grid" class="facilities-grid" aria-live="polite"></div>
        </div>
      </section>

      <!-- TENTANG KAMI (EST. 4 SEPTEMBER 1995) -->
      <section id="tentang" class="section-block is-surface">
        <div class="container about-grid">
          <div>
            <div class="hero-kicker">PENGALAMAN FABRIKASI SEJAK 1995</div>
            <h2 class="about-heading">
              Mengapa Memilih ${COMPANY_INFO.name}?
            </h2>
            <p class="text-body-muted">
              ${COMPANY_INFO.name} didirikan pada <strong>${COMPANY_INFO.founded}</strong> di ${COMPANY_INFO.address}.
              Berfokus pada jasa <em>Steel Custom Fabrication</em> untuk kebutuhan restoran, pengolahan tembakau,
              manufaktur kemasan, dan fasilitas komersial dengan kendali mutu langsung di pabrik.
            </p>
            <p class="text-body-muted">
              Dengan transparansi kalkulator berbasis kurs USD dan simulasi dimensi 3D sebelum produksi, tim procurement
              dapat memperkirakan anggaran borongan maupun jadwal pengiriman sejak tahap konsultasi awal.
            </p>
          </div>

          <div>
            <h3 class="about-subheading">Lingkup Layanan Teknis Utama</h3>
            <ul class="service-list">
              ${COMPANY_INFO.services
                .map(
                  (svc) => `
                <li>
                  ${icon('check', 'icon')}
                  <span>${svc}</span>
                </li>
              `,
                )
                .join('')}
            </ul>
          </div>
        </div>
      </section>

      <!-- FORM RESERVASI & PENAWARAN PROYEK (POST ASINKRON KE /api/reserve.php) -->
      <section id="reservasi" class="section-block">
        <div class="container">
          <div class="section-head">
            <div>
              <h2>Konsultasi & Permintaan Penawaran Borongan</h2>
              <p>Kirim spesifikasi proyek atau hasil konfigurator 3D Anda. Form ini terhubung ke endpoint POST <code>/api/reserve.php</code> di Hostinger dengan validasi pasca-interaksi.</p>
            </div>
          </div>

          <div class="reserve-grid">
            <div class="contact-card">
              <div class="contact-row">
                ${icon('map-pin', 'icon icon-lg')}
                <div>
                  <strong>Alamat Workshop</strong>
                  <span>${COMPANY_INFO.address}</span>
                </div>
              </div>
              <div class="contact-row">
                ${icon('phone-call', 'icon icon-lg')}
                <div>
                  <strong>Telepon Kantor</strong>
                  <span>${COMPANY_INFO.phone}</span>
                </div>
              </div>
              <div class="contact-row">
                ${icon('mail', 'icon icon-lg')}
                <div>
                  <strong>Email Resmi</strong>
                  <a href="mailto:${COMPANY_INFO.email}" class="text-link-primary">${COMPANY_INFO.email}</a>
                </div>
              </div>
              <div class="contact-row">
                ${icon('shield-check', 'icon icon-lg')}
                <div>
                  <strong>Validitas Estimasi Kurs USD</strong>
                  <span>Estimasi penawaran resmi mengikat 7 hari kerja mengikuti kurs USD pasar saat PO diterbitkan.</span>
                </div>
              </div>
            </div>

            <form id="reserve-form" class="panel" novalidate>
              <!-- Kolom honeypot anti-bot untuk endpoint PHP -->
              <div class="honeypot-field" aria-hidden="true">
                <label for="res-website">Website</label>
                <input id="res-website" name="website" type="text" tabindex="-1" autocomplete="off" />
              </div>

              <div class="form-grid stack-sm">
                <div class="field">
                  <label for="res-name">Nama Lengkap / Perusahaan *</label>
                  <input id="res-name" name="name" type="text" autocomplete="name" placeholder="Contoh: Budi Santoso (PT Kuliner Nusantara)" required />
                  <span id="err-res-name" class="field-error"></span>
                </div>
                <div class="field">
                  <label for="res-phone">Nomor WhatsApp / Telepon *</label>
                  <input id="res-phone" name="phone" type="tel" autocomplete="tel" placeholder="Contoh: 0812xxxxxxxx" required />
                  <span id="err-res-phone" class="field-error"></span>
                </div>
              </div>

              <div class="field stack-sm">
                <label for="res-email">Email Bisnis *</label>
                <input id="res-email" name="email" type="email" autocomplete="email" placeholder="nama@perusahaan.co.id" required />
                <span id="err-res-email" class="field-error"></span>
              </div>

              <div class="field stack-md">
                <label for="res-message">
                  <span>Spesifikasi Kebutuhan & Dimensi *</span>
                  <button type="button" id="btn-autofill-spec" class="btn btn-ghost btn-sm btn-inline-fill">
                    Isi dari Konfigurator 3D
                  </button>
                </label>
                <textarea id="res-message" name="message" placeholder="Tuliskan produk, dimensi P × L × T, finishing, jumlah unit, dan kota pengiriman..." required></textarea>
                <span id="err-res-message" class="field-error"></span>
              </div>

              <div class="cta-row">
                <button type="submit" id="btn-submit-reserve" class="btn btn-primary">
                  ${icon('send', 'icon')}
                  <span id="reserve-btn-text">Kirim Permintaan Penawaran</span>
                </button>
                <a id="btn-mailto-fallback" href="mailto:${COMPANY_INFO.email}" class="btn btn-ghost">
                  ${icon('mail', 'icon')}
                  Kirim via Email Langsung
                </a>
              </div>

              <div id="reserve-status-box" aria-live="polite"></div>
            </form>
          </div>
        </div>
      </section>
    </main>

    <footer class="site-footer">
      <div class="container">
        <div class="footer-grid">
          <div>
            <h3>${COMPANY_INFO.name}</h3>
            <p class="footer-desc">
              Fabrikasi baja dan stainless steel custom di Sidoarjo sejak 1995. Mendukung penjualan grosir ukuran standar melalui Shopee dan borongan proyek melalui konfigurator web.
            </p>
          </div>
          <div>
            <h3>Navigasi</h3>
            <ul class="footer-links">
              <li><a href="#katalog">Katalog 6 Produk</a></li>
              <li><a href="#konfigurator">Konfigurator 3D & Harga</a></li>
              <li><a href="#fasilitas">10 Fasilitas Workshop</a></li>
              <li><a href="#tentang">Tentang Kami</a></li>
              <li><a href="#reservasi">Form Reservasi</a></li>
            </ul>
          </div>
          <div>
            <h3>Kontak Workshop</h3>
            <ul class="footer-links">
              <li>${COMPANY_INFO.address}</li>
              <li>Telp: ${COMPANY_INFO.phone}</li>
              <li><a href="mailto:${COMPANY_INFO.email}">${COMPANY_INFO.email}</a></li>
            </ul>
          </div>
        </div>
        <div class="footer-bottom">
          <span>© ${new Date().getFullYear()} ${COMPANY_INFO.name}. Seluruh hak cipta dilindungi.</span>
          <span>Arah Visual: Industrial Precision Light (Konsep 1) · Preview 3D PBR & Blueprint 2D</span>
        </div>
      </div>
    </footer>

    <dialog id="shopee-dialog" class="mpe-dialog" aria-labelledby="shopee-dialog-title">
      <div class="dialog-head">
        <h3 id="shopee-dialog-title">Jalur Grosir Shopee</h3>
        <button type="button" id="btn-close-dialog" class="btn btn-ghost btn-sm" aria-label="Tutup dialog">
          ${icon('x', 'icon icon-sm')} Tutup
        </button>
      </div>
      <div id="shopee-dialog-body"></div>
    </dialog>
  `;
}

function updateRateDisplays() {
  const chip = document.getElementById('header-rate-chip');
  if (chip) {
    chip.innerHTML = `
      <span class="rate-dot ${state.rateIsLive ? '' : 'is-fallback'}"></span>
      <span>USD 1 = <strong class="mono">${formatIdr(state.usdRate)}</strong></span>
    `;
  }

  const heroFacts = document.getElementById('hero-facts');
  if (heroFacts) {
    heroFacts.innerHTML = `
      <div class="fact-row">
        <span class="fact-key">Acuan Kurs USD/IDR</span>
        <span class="fact-val mono">${formatIdr(state.usdRate)}</span>
      </div>
      <div class="fact-row">
        <span class="fact-key">Status Kurs</span>
        <span class="fact-val">${state.rateSource}</span>
      </div>
      <div class="fact-row">
        <span class="fact-key">Titik Kirim Pabrik</span>
        <span class="fact-val">Waru, Sidoarjo (${COMPANY_INFO.postalCode})</span>
      </div>
      <div class="fact-row">
        <span class="fact-key">Jalur Transaksi</span>
        <span class="fact-val">Shopee (Grosir) · Web (Borongan)</span>
      </div>
      <div class="fact-row">
        <span class="fact-key">Preview Produk</span>
        <span class="fact-val">3D PBR Stainless + Blueprint 2D</span>
      </div>
    `;
  }
}

function renderCatalogGrid() {
  const grid = document.getElementById('catalog-grid');
  if (!grid) return;

  const list =
    state.catalogFilter === 'all'
      ? PRODUCTS
      : PRODUCTS.filter((p) => p.category === state.catalogFilter);

  if (list.length === 0) {
    grid.innerHTML = `
      <div class="empty-state">
        <p>Belum ada produk fabrikasi pada kategori filter yang dipilih.</p>
        <button type="button" class="btn btn-ghost btn-sm" data-reset-catalog="all">Tampilkan Semua Produk (6)</button>
      </div>
    `;
    return;
  }

  grid.innerHTML = list
    .map((p, idx) => {
      const pMat = MATERIALS[p.defaultMaterial];
      const pFin = FINISHES[p.defaultFinish];
      const isFeatured = state.catalogFilter === 'all' && idx === 0;
      const thumbSvg = renderParametricBlueprint({
        product: p,
        lengthMm: p.defaults.length,
        widthMm: p.defaults.width,
        heightMm: p.defaults.height,
        thicknessMm: p.defaultThickness,
        materialShortName: pMat.shortName,
        compact: true,
      });

      return `
        <article class="product-card ${isFeatured ? 'product-card--featured' : ''} ${p.id === state.productId ? 'is-selected' : ''}">
          <div class="product-thumb">${thumbSvg}</div>
          <div class="product-body">
            ${isFeatured ? '<span class="product-featured-tag">PRODUK UTAMA DAPUR KOMERSIAL</span>' : ''}
            <span class="product-cat">${p.category}</span>
            <h3>${p.name}</h3>
            <p>${p.shortDesc}</p>
            <div class="product-meta-bar">
              <div><strong>Default:</strong> ${pMat.shortName} · ${pFin.shortName}</div>
              <div><strong>Grosir Shopee:</strong> ${p.shopeeWholesale.packLabel} (${p.shopeeWholesale.minOrder})</div>
            </div>
            <div class="product-actions">
              <button type="button" class="btn btn-sm btn-shopee" data-open-shopee="${p.id}">
                ${icon('shopping-bag', 'icon icon-sm')}
                Grosir Shopee
              </button>
              <button type="button" class="btn btn-sm btn-primary" data-pick-product="${p.id}">
                ${icon('box', 'icon icon-sm')}
                Konfigurasi 3D
              </button>
            </div>
          </div>
        </article>
      `;
    })
    .join('');
}

function renderFacilitiesGrid() {
  const grid = document.getElementById('facilities-grid');
  if (!grid) return;

  const list =
    state.facilityFilter === 'all'
      ? FACILITIES
      : FACILITIES.filter((f) => f.stage === state.facilityFilter);

  if (list.length === 0) {
    grid.innerHTML = `
      <div class="empty-state">
        <p>Tidak ditemukan fasilitas workshop pada tahap pengerjaan yang dipilih.</p>
        <button type="button" class="btn btn-ghost btn-sm" data-reset-facility="all">Tampilkan Semua Tahap (10)</button>
      </div>
    `;
    return;
  }

  grid.innerHTML = list
    .map(
      (f) => `
      <article class="facility-item" id="facility-${f.id}">
        <div class="facility-code">${f.code}</div>
        <div>
          <span class="facility-stage">${f.stage}</span>
          <h3>${f.name}</h3>
          <p>${f.desc}</p>
        </div>
      </article>
    `,
    )
    .join('');
}

function syncProductControls() {
  const product = getProductById(state.productId);

  const selProd = document.getElementById('inp-product');
  if (selProd) selProd.value = product.id;

  const selMat = document.getElementById('inp-material');
  if (selMat) {
    selMat.innerHTML = product.allowedMaterials
      .map((mId) => {
        const m = MATERIALS[mId];
        return `<option value="${m.id}" ${m.id === state.materialId ? 'selected' : ''}>${m.name}</option>`;
      })
      .join('');
  }

  const selThick = document.getElementById('inp-thickness');
  if (selThick) selThick.value = String(state.thicknessMm);

  const selDest = document.getElementById('inp-dest');
  if (selDest) selDest.value = state.destinationId;

  const dimSpecs = [
    ['length', 'lengthMm', product.limits.length],
    ['width', 'widthMm', product.limits.width],
    ['height', 'heightMm', product.limits.height],
  ];
  for (const [domKey, stateKey, lim] of dimSpecs) {
    const limEl = document.getElementById(`lim-${domKey}`);
    const inpEl = document.getElementById(`inp-${domKey}`);
    const rngEl = document.getElementById(`rng-${domKey}`);
    if (limEl) limEl.textContent = `${lim.min}-${lim.max} mm`;
    if (inpEl) {
      inpEl.min = String(lim.min);
      inpEl.max = String(lim.max);
      if (document.activeElement !== inpEl) inpEl.value = String(state[stateKey]);
    }
    if (rngEl) {
      rngEl.min = String(lim.min);
      rngEl.max = String(lim.max);
      rngEl.value = String(clamp(state[stateKey], lim.min, lim.max));
    }
  }

  const lblHeight = document.getElementById('lbl-height');
  if (lblHeight) {
    lblHeight.textContent = product.geometry === 'blade-plate' ? 'Tebal Bilah (T)' : 'Tinggi (T)';
  }

  const qtyEl = document.getElementById('inp-qty');
  if (qtyEl && document.activeElement !== qtyEl) qtyEl.value = String(state.qty);

  // Render Finish Swatches menggunakan data-swatch CSS (zero inline style)
  const swWrap = document.getElementById('finish-swatches');
  if (swWrap) {
    swWrap.innerHTML = product.allowedFinishes
      .map((fId) => {
        const f = FINISHES[fId];
        const deltaText = f.usdPerM2Delta > 0 ? `+$${f.usdPerM2Delta}/m²` : 'Standar';
        return `
          <button type="button" class="swatch-btn" data-finish-id="${f.id}" aria-pressed="${f.id === state.finishId}">
            <span class="swatch-chip" data-swatch="${f.id}" aria-hidden="true"></span>
            <span class="swatch-text">
              <strong>${f.shortName}</strong>
              <span>${deltaText}</span>
            </span>
          </button>
        `;
      })
      .join('');
  }

  const activeFin = FINISHES[state.finishId] || FINISHES[product.defaultFinish];
  const finTag = document.getElementById('finish-active-tag');
  const finDesc = document.getElementById('finish-desc');
  if (finTag) finTag.textContent = activeFin.name;
  if (finDesc) finDesc.textContent = activeFin.desc;
}

function updateValidationErrors(product) {
  const errors = validateDimensions(product);
  const map = [
    ['err-length', 'lengthMm'],
    ['err-width', 'widthMm'],
    ['err-height', 'heightMm'],
    ['err-qty', 'qty'],
  ];
  for (const [elId, key] of map) {
    const el = document.getElementById(elId);
    if (el) el.textContent = state.touchedFields[key] && errors[key] ? errors[key] : '';
  }
}

async function ensureViewer3D() {
  if (viewer3d || state.webglUnavailable) return viewer3d;
  if (!viewerLoadingPromise) {
    viewerLoadingPromise = import('./components/viewer3d.js')
      .then(({ ProductViewer3D }) => {
        const host = document.getElementById('viewer-3d-host');
        if (!host) return null;
        const inst = new ProductViewer3D(host, {
          onWebGLUnavailable: () => {
            state.webglUnavailable = true;
            state.viewMode = '2d';
            updateViewModeUI();
          },
        });
        if (!inst.renderer) {
          state.webglUnavailable = true;
          state.viewMode = '2d';
          updateViewModeUI();
          return null;
        }
        viewer3d = inst;
        return viewer3d;
      })
      .catch(() => {
        state.webglUnavailable = true;
        state.viewMode = '2d';
        updateViewModeUI();
        return null;
      });
  }
  return viewerLoadingPromise;
}

function updateViewModeUI() {
  const host3d = document.getElementById('viewer-3d-host');
  const host2d = document.getElementById('blueprint-host');
  const fallbackNotice = document.getElementById('webgl-fallback-notice');
  const btn3d = document.getElementById('btn-mode-3d');
  const btn2d = document.getElementById('btn-mode-2d');
  const btnReset = document.getElementById('btn-reset-cam');
  const stageTitle = document.getElementById('stage-title');

  const is3d = state.viewMode === '3d' && !state.webglUnavailable;
  if (host3d) host3d.classList.toggle('is-hidden', !is3d);
  if (host2d) host2d.classList.toggle('is-hidden', is3d);
  if (fallbackNotice) fallbackNotice.classList.toggle('is-hidden', !state.webglUnavailable);
  if (btn3d) {
    btn3d.setAttribute('aria-pressed', String(is3d));
    btn3d.disabled = state.webglUnavailable;
  }
  if (btn2d) btn2d.setAttribute('aria-pressed', String(!is3d));
  if (btnReset) btnReset.classList.toggle('is-hidden', !is3d);
  if (stageTitle) {
    stageTitle.textContent = is3d
      ? 'Preview 3D PBR Realistis (Putar & Zoom)'
      : 'Preview Blueprint 2D Parametrik';
  }
}

function renderLiveShippingSection() {
  const statusEl = document.getElementById('live-ship-status');
  const resultsEl = document.getElementById('live-ship-results');
  const btnEl = document.getElementById('btn-check-live-ship');
  const btnTxt = document.getElementById('live-ship-btn-text');

  if (btnEl) btnEl.disabled = state.liveShipStatus === 'loading';
  if (btnTxt) {
    btnTxt.textContent = state.liveShipStatus === 'loading'
      ? 'Memuat Tarif Live...'
      : 'Cek Tarif Live KiriminAja';
  }

  if (statusEl) {
    statusEl.className = 'shipping-live-status';
    if (state.liveShipStatus === 'error') statusEl.classList.add('is-error');
    if (state.liveShipStatus === 'success') statusEl.classList.add('is-success');
    statusEl.textContent = state.liveShipMessage;
  }

  if (resultsEl) {
    if (state.liveShipStatus === 'success' && state.liveShipServices.length > 0) {
      resultsEl.innerHTML = `
        <div class="breakdown-list tabular gap-top-sm">
          ${state.liveShipServices
            .slice(0, 5)
            .map(
              (svc) => `
            <div class="breakdown-row">
              <span>${svc.courier} ${svc.serviceName} (${svc.etd})</span>
              <strong class="mono">${formatIdr(svc.costIdr)}</strong>
            </div>
          `,
            )
            .join('')}
        </div>
      `;
    } else {
      resultsEl.innerHTML = '';
    }
  }
}

function updateConfiguratorOutputs() {
  const { product, safeL, safeW, safeH, safeQty, pricing, compounding, shipping } = computeSnapshot();
  const mat = MATERIALS[state.materialId] || MATERIALS[product.defaultMaterial];
  const fin = FINISHES[state.finishId] || FINISHES[product.defaultFinish];

  updateValidationErrors(product);
  updateViewModeUI();

  // 1. Update Blueprint 2D
  const bpHost = document.getElementById('blueprint-host');
  if (bpHost) {
    bpHost.innerHTML = renderParametricBlueprint({
      product,
      lengthMm: safeL,
      widthMm: safeW,
      heightMm: safeH,
      thicknessMm: state.thicknessMm,
      materialShortName: `${mat.shortName} · ${fin.shortName}`,
      compact: false,
    });
  }

  // 2. Update 3D PBR Viewer (tanpa menghancurkan WebGL context)
  if (state.viewMode === '3d' && !state.webglUnavailable) {
    ensureViewer3D().then((v) => {
      if (v) {
        v.updateModel({
          product,
          lengthMm: safeL,
          widthMm: safeW,
          heightMm: safeH,
          thicknessMm: state.thicknessMm,
          finishId: fin.id,
        });
      }
    });
  }

  // 3. Stage HUD readout
  const hud = document.getElementById('stage-hud');
  if (hud) {
    hud.innerHTML = `
      <span>Dimensi: <strong class="mono">${safeL} × ${safeW} × ${safeH} mm</strong> · Pelat <strong class="mono">${Number(state.thicknessMm).toFixed(1)} mm</strong></span>
      <span>Finishing: <strong>${fin.shortName}</strong> · Berat/unit: <strong class="mono">${pricing.unitMassKg} kg</strong></span>
    `;
  }

  // 4. Lapis 1 Pricing Output
  const pricingOut = document.getElementById('pricing-output');
  if (pricingOut) {
    pricingOut.innerHTML = `
      <div class="price-hero tabular">
        <div class="price-hero-label">
          <span>Subtotal Borongan Saat Ini (${safeQty} unit)</span>
          <span class="mono">${formatUsd(pricing.subtotalUsd)}</span>
        </div>
        <div class="price-hero-amount">${formatIdr(pricing.subtotalIdr)}</div>
        <div class="price-hero-sub">
          <span>Per unit: <strong class="mono">${formatIdr(pricing.unitIdr)}</strong></span>
          <span>Tier: <strong>${pricing.tier.label}</strong></span>
        </div>
      </div>

      <div class="breakdown-list tabular">
        <div class="breakdown-row">
          <span>Luas Pelat & Berat Estimasi per Unit</span>
          <span class="mono">${pricing.surfaceAreaM2} m² · ${pricing.unitMassKg} kg</span>
        </div>
        <div class="breakdown-row">
          <span>Material (${mat.shortName} @ ${formatUsd(mat.usdPerKg)}/kg)</span>
          <span class="mono">${formatUsd(pricing.breakdownUsd.material)} / unit</span>
        </div>
        <div class="breakdown-row">
          <span>Fabrikasi (Laser, Bending, Welding)</span>
          <span class="mono">${formatUsd(pricing.breakdownUsd.fabrication)} / unit</span>
        </div>
        <div class="breakdown-row">
          <span>Finishing (${fin.shortName})</span>
          <span class="mono">${formatUsd(pricing.breakdownUsd.finish)} / unit</span>
        </div>
        <div class="breakdown-row">
          <span>Setup Mesin & Komponen Pendukung</span>
          <span class="mono">${formatUsd(pricing.breakdownUsd.setupPerUnit + pricing.breakdownUsd.hardware)} / unit</span>
        </div>
        <div class="breakdown-row">
          <span>Penghematan Diskon Borongan</span>
          <span class="mono">${pricing.discountSavedIdr > 0 ? '-' + formatIdr(pricing.discountSavedIdr) : 'Rp 0'}</span>
        </div>
      </div>
    `;
  }

  // 5. Lapis 2 Compounding Output
  const isTermin = state.compoundMode === 'termin';
  document.getElementById('btn-cmp-escalation')?.setAttribute('aria-pressed', String(!isTermin));
  document.getElementById('btn-cmp-termin')?.setAttribute('aria-pressed', String(isTermin));
  const cmpGrid = document.getElementById('compound-inputs');
  if (cmpGrid) cmpGrid.className = isTermin ? 'form-grid-3' : 'form-grid';
  document.getElementById('wrap-dp')?.classList.toggle('is-hidden', !isTermin);
  const lblRate = document.getElementById('lbl-rate');
  const lblMonths = document.getElementById('lbl-months');
  if (lblRate) lblRate.textContent = isTermin ? 'Bunga / Tahun (%)' : 'Eskalasi / Tahun (%)';
  if (lblMonths) lblMonths.textContent = isTermin ? 'Tenor (Bulan)' : 'Jadwal Kirim (Bulan)';

  const grandTotalIdr = compounding.projectedTotalIdr + shipping.estimatedCostIdr;
  const cmpOut = document.getElementById('compounding-output');
  if (cmpOut) {
    cmpOut.innerHTML = `
      <div class="breakdown-list tabular gap-top-sm">
        ${
          isTermin
            ? `
          <div class="breakdown-row">
            <span>Uang Muka (DP ${state.dpPercent}%)</span>
            <strong class="mono">${formatIdr(compounding.dpIdr)}</strong>
          </div>
          <div class="breakdown-row">
            <span>Estimasi Cicilan (${state.months}× / bulan)</span>
            <strong class="mono">${formatIdr(compounding.monthlyInstallmentIdr)}</strong>
          </div>`
            : ''
        }
        <div class="breakdown-row">
          <span>Selisih Compounding (+${compounding.deltaPercent}%)</span>
          <strong class="mono">+${formatIdr(compounding.deltaIdr)}</strong>
        </div>
        <div class="breakdown-row">
          <span>Total Proyeksi Barang (A)</span>
          <strong class="mono">${formatIdr(compounding.projectedTotalIdr)}</strong>
        </div>
        <div class="breakdown-row">
          <span>Total Proyeksi + Estimasi Ongkir</span>
          <strong class="mono text-accent">${formatIdr(grandTotalIdr)}</strong>
        </div>
      </div>
      <div class="formula-note">
        Rumus: A = P × (1 + r / 12)^(12 × t) · Acuan kurs USD ${formatIdr(state.usdRate)} (${state.rateSource}). Estimasi mengikat 7 hari sejak penawaran resmi diterbitkan.
      </div>
    `;
  }

  // 6. Shipping Output
  const shipOut = document.getElementById('shipping-output');
  if (shipOut) {
    shipOut.innerHTML = `
      <div class="breakdown-list tabular gap-top-sm">
        <div class="breakdown-row">
          <span>Berat Aktual (${safeQty} unit + palet ${shipping.cratingKg} kg)</span>
          <strong class="mono">${shipping.actualWeightKg} kg</strong>
        </div>
        <div class="breakdown-row">
          <span>Berat Volumetrik Kargo (P × L × T / 4000)</span>
          <strong class="mono">${shipping.volCargoKg} kg</strong>
        </div>
        <div class="breakdown-row">
          <span>Berat Terhitung (Chargeable) · Sisi Terpanjang ${shipping.maxSideCm} cm</span>
          <strong class="mono">${shipping.chargeableBasisKg} kg</strong>
        </div>
      </div>
      <div class="shipping-box tabular">
        <strong>${shipping.recommendedLabel}: ${formatIdr(shipping.estimatedCostIdr)}</strong>
        <p>${shipping.notes} Estimasi tiba: ${shipping.eta}. (${shipping.adapterStatus})</p>
      </div>
    `;
  }

  renderLiveShippingSection();

  // Update mailto fallback link with latest spec
  const mailtoBtn = document.getElementById('btn-mailto-fallback');
  if (mailtoBtn) {
    const subj = encodeURIComponent(`Permintaan Penawaran Borongan: ${product.name}`);
    const body = encodeURIComponent(buildSpecSummaryText());
    mailtoBtn.href = `mailto:${COMPANY_INFO.email}?subject=${subj}&body=${body}`;
  }
}

function buildSpecSummaryText() {
  const { product, safeL, safeW, safeH, safeQty, pricing, compounding, shipping } = computeSnapshot();
  const mat = MATERIALS[state.materialId] || MATERIALS[product.defaultMaterial];
  const fin = FINISHES[state.finishId] || FINISHES[product.defaultFinish];

  return [
    `RINGKASAN ESTIMASI BORONGAN (${COMPANY_INFO.name})`,
    `Produk: ${product.name}`,
    `Dimensi: ${safeL} × ${safeW} × ${safeH} mm | Ketebalan Pelat: ${Number(state.thicknessMm).toFixed(1)} mm`,
    `Material: ${mat.name} | Finishing: ${fin.name}`,
    `Jumlah: ${safeQty} unit (${pricing.tier.label})`,
    `Berat: ${pricing.totalMassKg} kg aktual (+ palet = ${shipping.actualWeightKg} kg) | Volumetrik Kargo: ${shipping.volCargoKg} kg`,
    `Kurs Acuan: USD 1 = ${formatIdr(state.usdRate)} (${state.rateSource})`,
    `Subtotal Saat Ini: ${formatIdr(pricing.subtotalIdr)} (${formatUsd(pricing.subtotalUsd)})`,
    `Proyeksi Compounding (${state.compoundMode}, ${state.annualRatePercent}%/thn, ${state.months} bln): ${formatIdr(compounding.projectedTotalIdr)}`,
    `Estimasi Ongkir (${ORIGIN.label} -> ${shipping.destination}): ${formatIdr(shipping.estimatedCostIdr)} (${shipping.recommendedLabel})`,
  ].join('\n');
}

function selectProduct(id) {
  const p = getProductById(id);
  state.productId = p.id;
  state.materialId = p.defaultMaterial;
  state.finishId = p.defaultFinish;
  state.thicknessMm = p.defaultThickness;
  state.lengthMm = p.defaults.length;
  state.widthMm = p.defaults.width;
  state.heightMm = p.defaults.height;
  state.qty = p.defaults.qty;
  state.touchedFields = {};
  state.liveShipStatus = 'idle';
  state.liveShipServices = [];
  state.liveShipMessage = 'Klik "Cek Tarif Live KiriminAja" saat berjalan di hosting PHP Hostinger.';
  syncProductControls();
  renderCatalogGrid();
  updateConfiguratorOutputs();
}

function openShopeeModal(productId) {
  const product = getProductById(productId);
  const dialog = document.getElementById('shopee-dialog');
  const body = document.getElementById('shopee-dialog-body');
  if (!dialog || !body) return;

  const hasLiveStore = Boolean(SHOPEE_CONFIG.storeUrl);
  const targetUrl = hasLiveStore
    ? `${SHOPEE_CONFIG.storeUrl.replace(/\/$/, '')}/${product.shopeeWholesale.productPath}`
    : '';

  body.innerHTML = `
    <p class="dialog-lead">
      <strong>${product.name}</strong> memakai alur Hybrid: <strong>Shopee untuk pembelian grosir ukuran standar</strong>, sedangkan <strong>Katalog Web untuk borongan custom proyek</strong>.
    </p>
    <div class="breakdown-list stack-sm">
      <div class="breakdown-row">
        <span>SKU Grosir Standar</span>
        <strong class="mono">${product.shopeeWholesale.skuCode}</strong>
      </div>
      <div class="breakdown-row">
        <span>Paket Grosir</span>
        <span>${product.shopeeWholesale.packLabel}</span>
      </div>
      <div class="breakdown-row">
        <span>Minimal Order</span>
        <strong>${product.shopeeWholesale.minOrder}</strong>
      </div>
      <div class="breakdown-row">
        <span>Status Tautan Toko</span>
        <span>${hasLiveStore ? 'Terhubung ke Toko Shopee Resmi' : 'Placeholder: siap diisi VITE_SHOPEE_STORE_URL'}</span>
      </div>
    </div>
    <div class="cta-row gap-top-sm">
      ${
        hasLiveStore
          ? `<a href="${targetUrl}" target="_blank" rel="noopener noreferrer" class="btn btn-shopee">${icon('external-link', 'icon')} Buka Etalase Shopee</a>`
          : `<button type="button" class="btn btn-shopee" disabled>${icon('external-link', 'icon')} Link Toko Shopee Belum Diisi</button>`
      }
      <button type="button" class="btn btn-primary" data-modal-borongan="${product.id}">
        ${icon('box', 'icon')} Hitung Borongan Custom 3D
      </button>
    </div>
  `;

  dialog.showModal();
}

function bindEvents() {
  bindSiteHeaderEvents();

  // Catalog filter & product actions
  const setCatalogFilter = (filterVal) => {
    state.catalogFilter = filterVal;
    document.querySelectorAll('#catalog-filters [data-catalog-filter]').forEach((b) => {
      b.setAttribute('aria-pressed', String(b.dataset.catalogFilter === filterVal));
    });
    renderCatalogGrid();
  };

  document.getElementById('catalog-filters')?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-catalog-filter]');
    if (!btn) return;
    setCatalogFilter(btn.dataset.catalogFilter);
  });

  document.getElementById('catalog-grid')?.addEventListener('click', (e) => {
    const resetBtn = e.target.closest('[data-reset-catalog]');
    if (resetBtn) {
      setCatalogFilter('all');
      return;
    }
    const pick = e.target.closest('[data-pick-product]');
    if (pick) {
      selectProduct(pick.dataset.pickProduct);
      document.getElementById('konfigurator')?.scrollIntoView({ behavior: 'smooth' });
      return;
    }
    const sh = e.target.closest('[data-open-shopee]');
    if (sh) {
      openShopeeModal(sh.dataset.openShopee);
    }
  });

  // Facilities stage filter
  const setFacilityFilter = (stageVal) => {
    state.facilityFilter = stageVal;
    document.querySelectorAll('#facility-filters [data-facility-filter]').forEach((b) => {
      b.setAttribute('aria-pressed', String(b.dataset.facilityFilter === stageVal));
    });
    renderFacilitiesGrid();
  };

  document.getElementById('facility-filters')?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-facility-filter]');
    if (!btn) return;
    setFacilityFilter(btn.dataset.facilityFilter);
  });

  document.getElementById('facilities-grid')?.addEventListener('click', (e) => {
    const resetBtn = e.target.closest('[data-reset-facility]');
    if (resetBtn) setFacilityFilter('all');
  });

  // Dual-view toggle (3D PBR | Blueprint 2D) & Reset Camera
  document.querySelectorAll('[data-view-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.viewMode = btn.dataset.viewMode;
      updateConfiguratorOutputs();
    });
  });
  document.getElementById('btn-reset-cam')?.addEventListener('click', () => {
    viewer3d?.resetCamera();
  });

  // Finish swatches
  document.getElementById('finish-swatches')?.addEventListener('click', (e) => {
    const sw = e.target.closest('[data-finish-id]');
    if (!sw) return;
    state.finishId = sw.dataset.finishId;
    syncProductControls();
    updateConfiguratorOutputs();
  });

  // Product / Material / Thickness / Destination selects
  document.getElementById('inp-product')?.addEventListener('change', (e) => {
    selectProduct(e.target.value);
  });
  document.getElementById('inp-material')?.addEventListener('change', (e) => {
    state.materialId = e.target.value;
    updateConfiguratorOutputs();
  });
  document.getElementById('inp-thickness')?.addEventListener('change', (e) => {
    state.thicknessMm = Number(e.target.value);
    updateConfiguratorOutputs();
  });
  document.getElementById('inp-dest')?.addEventListener('change', (e) => {
    state.destinationId = e.target.value;
    state.liveShipStatus = 'idle';
    state.liveShipServices = [];
    state.liveShipMessage = 'Tujuan berubah. Klik "Cek Tarif Live KiriminAja" untuk menyegarkan tarif.';
    updateConfiguratorOutputs();
  });

  // Tombol Cek Tarif Live KiriminAja via proxy PHP
  document.getElementById('btn-check-live-ship')?.addEventListener('click', async () => {
    const { pricing, shipping } = computeSnapshot();
    state.liveShipStatus = 'loading';
    state.liveShipMessage = 'Menghubungi proxy /api/shipping.php...';
    state.liveShipServices = [];
    renderLiveShippingSection();

    const endpoint = import.meta.env?.VITE_SHIPPING_API_URL || '/api/shipping.php';
    const res = await fetchLiveKiriminAjaRates({
      endpoint,
      destinationId: shipping.destinationId,
      destinationSubdistrictId: shipping.destinationSubdistrictId,
      weightKg: shipping.actualWeightKg,
      packingCm: shipping.packingCm,
      itemValueIdr: pricing.subtotalIdr,
    });

    if (res.ok && res.services.length > 0) {
      state.liveShipStatus = 'success';
      state.liveShipServices = res.services;
      state.liveShipMessage = `Tarif live dimuat (${res.source}).`;
    } else {
      state.liveShipStatus = 'error';
      state.liveShipServices = [];
      state.liveShipMessage = res.error || 'Proxy tarif live belum aktif; estimasi tetap memakai simulasi lokal.';
    }
    renderLiveShippingSection();
  });

  // Synced Dimension Number + Range Inputs
  const bindDimPair = (domKey, stateKey) => {
    const inp = document.getElementById(`inp-${domKey}`);
    const rng = document.getElementById(`rng-${domKey}`);
    inp?.addEventListener('input', () => {
      const val = Number(inp.value);
      state[stateKey] = val;
      if (rng && Number.isFinite(val)) {
        rng.value = String(clamp(val, Number(rng.min), Number(rng.max)));
      }
      updateConfiguratorOutputs();
    });
    inp?.addEventListener('blur', () => {
      state.touchedFields[stateKey] = true;
      updateConfiguratorOutputs();
    });
    rng?.addEventListener('input', () => {
      const val = Number(rng.value);
      state[stateKey] = val;
      if (inp) inp.value = String(val);
      updateConfiguratorOutputs();
    });
  };
  bindDimPair('length', 'lengthMm');
  bindDimPair('width', 'widthMm');
  bindDimPair('height', 'heightMm');

  // Quantity & Compounding inputs
  const qtyEl = document.getElementById('inp-qty');
  qtyEl?.addEventListener('input', () => {
    state.qty = Number(qtyEl.value);
    updateConfiguratorOutputs();
  });
  qtyEl?.addEventListener('blur', () => {
    state.touchedFields.qty = true;
    updateConfiguratorOutputs();
  });

  document.querySelectorAll('[data-compound-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.compoundMode = btn.dataset.compoundMode;
      updateConfiguratorOutputs();
    });
  });

  for (const [id, key] of [
    ['inp-rate', 'annualRatePercent'],
    ['inp-months', 'months'],
    ['inp-dp', 'dpPercent'],
  ]) {
    document.getElementById(id)?.addEventListener('input', (e) => {
      const val = Number(e.target.value);
      if (Number.isFinite(val)) {
        state[key] = val;
        updateConfiguratorOutputs();
      }
    });
  }

  // Configurator CTAs
  document.getElementById('btn-copy-spec')?.addEventListener('click', async () => {
    const lbl = document.getElementById('copy-spec-label');
    const txt = buildSpecSummaryText();
    try {
      await navigator.clipboard.writeText(txt);
      if (lbl) lbl.textContent = 'Tersalin!';
    } catch {
      if (lbl) lbl.textContent = 'Lihat Console';
      console.info(txt);
    }
    setTimeout(() => {
      if (lbl) lbl.textContent = 'Salin Spek';
    }, 2200);
  });

  document.getElementById('btn-send-to-form')?.addEventListener('click', () => {
    const msgEl = document.getElementById('res-message');
    if (msgEl) msgEl.value = buildSpecSummaryText();
    document.getElementById('reservasi')?.scrollIntoView({ behavior: 'smooth' });
    document.getElementById('res-name')?.focus();
  });

  document.getElementById('btn-autofill-spec')?.addEventListener('click', () => {
    const msgEl = document.getElementById('res-message');
    if (msgEl) msgEl.value = buildSpecSummaryText();
  });

  document.getElementById('btn-config-shopee')?.addEventListener('click', () => {
    openShopeeModal(state.productId);
  });

  // Shopee Dialog
  document.getElementById('btn-close-dialog')?.addEventListener('click', () => {
    document.getElementById('shopee-dialog')?.close();
  });
  document.getElementById('shopee-dialog')?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-modal-borongan]');
    if (btn) {
      document.getElementById('shopee-dialog')?.close();
      selectProduct(btn.dataset.modalBorongan);
      document.getElementById('konfigurator')?.scrollIntoView({ behavior: 'smooth' });
    }
  });

  // Reservation Form (Async POST ke /api/reserve.php dengan fallback lokal jujur saat dev)
  const form = document.getElementById('reserve-form');
  const validateReserveField = (el) => {
    const errEl = document.getElementById(`err-${el.id}`);
    if (!errEl) return true;
    const val = el.value.trim();
    let msg = '';
    if (!val) {
      msg = 'Kolom ini wajib diisi.';
    } else if (el.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val)) {
      msg = 'Format email belum valid (contoh: nama@perusahaan.co.id).';
    } else if (el.id === 'res-phone' && val.replace(/\D/g, '').length < 9) {
      msg = 'Nomor telepon minimal 9 digit angka.';
    }
    errEl.textContent = msg;
    el.setAttribute('aria-invalid', String(Boolean(msg)));
    return !msg;
  };

  form?.querySelectorAll('input[required], textarea[required]').forEach((field) => {
    field.addEventListener('blur', () => validateReserveField(field));
  });

  form?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fields = [...form.querySelectorAll('input[required], textarea[required]')];
    const allValid = fields.map(validateReserveField).every(Boolean);
    const statusBox = document.getElementById('reserve-status-box');
    const submitBtn = document.getElementById('btn-submit-reserve');
    const btnText = document.getElementById('reserve-btn-text');

    if (!allValid) {
      const firstBad = fields.find((f) => f.getAttribute('aria-invalid') === 'true');
      firstBad?.focus();
      if (statusBox) {
        statusBox.className = 'form-status is-error';
        statusBox.textContent = 'Mohon lengkapi kolom yang ditandai merah sebelum mengirim permintaan penawaran.';
      }
      return;
    }

    const payload = {
      name: form.elements.name.value.trim(),
      phone: form.elements.phone.value.trim(),
      email: form.elements.email.value.trim(),
      message: form.elements.message.value.trim(),
      website: form.elements.website?.value || '',
      submittedAt: new Date().toISOString(),
    };

    if (submitBtn) submitBtn.disabled = true;
    if (btnText) btnText.textContent = 'Mengirim...';
    if (statusBox) {
      statusBox.className = 'form-status';
      statusBox.textContent = 'Memproses permintaan penawaran proyek...';
    }

    const endpoint = import.meta.env?.VITE_RESERVATION_API_URL || '/api/reserve.php';
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(payload),
      });
      const contentType = res.headers.get('content-type') || '';

      if (contentType.includes('application/json')) {
        const data = await res.json();
        if (!res.ok || !data?.ok) {
          throw new Error(data?.error || `Server merespons HTTP ${res.status}`);
        }
        if (statusBox) {
          statusBox.className = 'form-status is-success';
          statusBox.textContent = data.message || `Permintaan penawaran atas nama ${payload.name} berhasil dikirim melalui POST asinkron.`;
        }
        form.reset();
      } else {
        // Server statis Vite lokal tidak mengeksekusi PHP: simpan draft lokal dan beri informasi jelas
        localStorage.setItem('mpe_last_inquiry_draft', JSON.stringify(payload));
        if (statusBox) {
          statusBox.className = 'form-status is-success';
          statusBox.textContent = `Data penawaran atas nama ${payload.name} tervalidasi dan tersimpan di draft lokal (server preview statis tidak mengeksekusi PHP; setelah upload ke Hostinger, endpoint /api/reserve.php akan aktif otomatis).`;
        }
      }
    } catch (err) {
      if (statusBox) {
        statusBox.className = 'form-status is-error';
        statusBox.textContent = `Gagal mengirim ke server (${err.message}). Silakan gunakan tombol "Kirim via Email Langsung" agar spesifikasi Anda tetap terkirim.`;
      }
    } finally {
      if (submitBtn) submitBtn.disabled = false;
      if (btnText) btnText.textContent = 'Kirim Permintaan Penawaran';
    }
  });
}

// Bootstrap aplikasi
renderShell();
const requestedProductId = new URLSearchParams(window.location.search).get('produk');
if (requestedProductId && PRODUCTS.some((p) => p.id === requestedProductId)) {
  const targetProduct = getProductById(requestedProductId);
  state.productId = targetProduct.id;
  state.materialId = targetProduct.defaultMaterial;
  state.finishId = targetProduct.defaultFinish;
  state.thicknessMm = targetProduct.defaultThickness;
  state.lengthMm = targetProduct.defaults.length;
  state.widthMm = targetProduct.defaults.width;
  state.heightMm = targetProduct.defaults.height;
  state.qty = targetProduct.defaults.qty;
}
updateRateDisplays();
renderCatalogGrid();
renderFacilitiesGrid();
syncProductControls();
updateConfiguratorOutputs();
bindEvents();

// Ambil kurs USD live non-blocking
fetchLiveUsdIdr().then((info) => {
  state.usdRate = info.rate;
  state.rateSource = info.source;
  state.rateUpdated = info.updatedAt;
  state.rateIsLive = info.isLive;
  updateRateDisplays();
  updateConfiguratorOutputs();
});
