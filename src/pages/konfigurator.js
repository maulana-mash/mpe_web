import {
  FINISHES,
  MATERIALS,
  PRODUCTS,
  THICKNESS_OPTIONS,
  getProductById,
  getProductVariant,
} from '../data/products.js';
import {
  DEFAULT_USD_IDR,
  PAYMENT_LIMITS,
  calculateCompounding,
  calculateFabricationPrice,
  fetchLiveUsdIdr,
  formatIdr,
  formatUsd,
  validatePaymentParams,
} from '../core/pricing.js';
import {
  DESTINATION_ZONES,
  ORIGIN,
  SHIPPING_STATUS,
  calculateShippingEstimate,
  computeGrandTotalWithSelectedShipping,
  getProvincesList,
} from '../core/shipping.js';
import { buildValidatedSpec, getAllowedFinishesFor } from '../core/specEngine.js';
import {
  buildConsultationSummary,
  buildMailtoHref,
  buildPublicQuoteSummary,
  createQuoteDraftStore,
  createQuoteSnapshot,
  escapeHtml,
  getDestinationById,
  normalizeDestinationId,
  savePendingConsultationDraft,
} from '../core/quoteDraft.js';
import { SITE_CONFIG } from '../config/site.js';
import { renderParametricBlueprint } from '../components/parametricBlueprint.js';
import { bindSiteHeaderEvents, renderSiteFooter, renderSiteHeader } from '../components/siteShell.js';
import { icon } from '../components/icons.js';

const params = new URLSearchParams(window.location.search);
const urlProd = params.get('produk');
const urlDest = params.get('tujuan');
const startProduct = PRODUCTS.find((p) => p.id === urlProd) || PRODUCTS[0];
const initialDestinationId = normalizeDestinationId(urlDest || DESTINATION_ZONES[0].id);

const cfgState = {
  productId: startProduct.id,
  variantId: startProduct.defaultVariant || 'default',
  materialId: startProduct.defaultMaterial,
  finishId: startProduct.defaultFinish,
  thicknessMm: startProduct.defaultThickness,
  lengthMm: String(startProduct.defaults.length),
  widthMm: String(startProduct.defaults.width),
  heightMm: String(startProduct.defaults.height),
  qty: String(startProduct.defaults.qty),
  touched: {},
  viewMode: '3d',
  expanded: false,
  webglUnavailable: false,
  provinceFilter: 'all',
  destinationId: initialDestinationId,
  woodenCrate: false,
  preferredServiceId: 'auto',
  paymentMode: 'current',
  annualRateRaw: '8.5',
  monthsRaw: '6',
  dpPercentRaw: '30',
  usdRate: DEFAULT_USD_IDR,
  rateSource: 'Kurs acuan cadangan (memuat kurs pasar...)',
  rateUpdatedAt: 'Memuat...',
  rateStatus: 'loading',
  rateChangedNotice: '',
  rateIsLive: false,
  isOffline: typeof navigator !== 'undefined' && navigator.onLine === false,
  customerNote: '',
};

let viewer = null;
let viewerPromise = null;
const draftStore = createQuoteDraftStore();
let latestValidSnapshot = null;
let lastValidPreviewMeta = null;
let usdRequestToken = 0;

function toCmLabel(rawMm) {
  const n = Number(String(rawMm).replace(',', '.'));
  if (!Number.isFinite(n) || n <= 0) return '-';
  return `${(n / 10).toLocaleString('id-ID', { maximumFractionDigits: 1 })} cm`;
}

function renderDestinationOptionsHtml() {
  const list =
    cfgState.provinceFilter === 'all'
      ? DESTINATION_ZONES
      : DESTINATION_ZONES.filter(
          (z) => z.province === cfgState.provinceFilter || z.id === 'custom-unlisted',
        );
  if (!list.some((z) => z.id === cfgState.destinationId) && list.length > 0) {
    cfgState.destinationId = list[0].id;
  }
  return list
    .map(
      (z) =>
        `<option value="${z.id}" ${z.id === cfgState.destinationId ? 'selected' : ''}>${escapeHtml(z.label)}${z.postalCode ? ` (${z.postalCode})` : ''}</option>`,
    )
    .join('');
}

function renderLayout() {
  const app = document.getElementById('app');
  if (!app) return;
  const provinces = getProvincesList();

  app.innerHTML = `
    ${renderSiteHeader({ activeNav: 'konfigurator', showRateChip: true })}

    <main class="container cfg-page-main">
      <nav class="breadcrumb-nav" aria-label="Breadcrumb">
        <a href="/">Beranda</a><span>/</span><a href="/products/">Produk</a><span>/</span><span>Konfigurator</span>
      </nav>

      <div class="section-bar">
        <h1 id="cfg-heading">Konfigurator 3D & Estimasi Harga</h1>
        <span class="mono" id="cfg-rule-badge">Simulasi lokal</span>
      </div>

      <div class="cfg-layout">
        <div class="cfg-stage-column">
          <div id="cfg-viewport-card" class="cfg-viewport-card">
            <div id="cfg-webgl-notice" class="notice-banner is-hidden" role="status">
              <span><strong>Mode 2D Aktif:</strong> WebGL tidak tersedia atau konteks terputus. Seluruh input ukuran Anda tetap terjaga.</span>
            </div>
            <div id="cfg-stale-preview-badge" class="cfg-stale-preview-badge is-hidden" role="status"></div>

            <div id="cfg-viewer-3d" class="cfg-viewer-3d" aria-label="Model 3D interaktif produk fabrikasi"></div>
            <div id="cfg-blueprint-2d" class="cfg-blueprint-2d is-hidden"></div>

            <div class="cfg-viewport-controls" role="group" aria-label="Kontrol preview konfigurator">
              <button type="button" id="cfg-btn-3d" class="floating-ctrl-btn" aria-pressed="true">${icon('box', 'icon icon-sm')} 3D</button>
              <button type="button" id="cfg-btn-2d" class="floating-ctrl-btn" aria-pressed="false">${icon('layers', 'icon icon-sm')} 2D</button>
              <button type="button" id="cfg-btn-fit" class="floating-ctrl-btn">Pas ke layar</button>
              <button type="button" id="cfg-btn-expand" class="floating-ctrl-btn" aria-pressed="false">Perbesar</button>
              <button type="button" id="cfg-btn-reset" class="floating-ctrl-btn">Reset</button>
            </div>
          </div>

          <div id="cfg-dim-readout" class="cfg-draft-meta mono" aria-live="polite"></div>
          <p class="hero-disclaimer">Preview adalah ilustrasi dimensi. Gambar kerja final dan jumlah komponen produksi memerlukan persetujuan teknis workshop.</p>

          <details class="cfg-accordion" open>
            <summary><span id="cfg-bom-heading">Daftar Komponen Acuan (Identik 2D & 3D)</span><span class="mono" id="cfg-bom-count"></span></summary>
            <div class="cfg-accordion-body">
              <div id="cfg-feasibility-note" class="cfg-stale-preview-badge is-hidden" role="status"></div>
              <ul id="cfg-bom-list" class="cfg-bom-list tabular"></ul>
              <p id="cfg-bom-note" class="hero-disclaimer"></p>
            </div>
          </details>
        </div>

        <div class="cfg-controls-column">
          <div id="cfg-live-errors" class="sr-only" aria-live="polite"></div>

          <section class="cfg-panel" aria-label="Spesifikasi dimensi dan material">
            <div class="form-grid">
              <div class="field">
                <label for="cfg-product">Produk</label>
                <select id="cfg-product">
                  ${PRODUCTS.map((p) => `<option value="${p.id}">${p.name}</option>`).join('')}
                </select>
              </div>
              <div class="field" id="cfg-variant-wrap">
                <label for="cfg-variant">Varian / Bentuk</label>
                <select id="cfg-variant"></select>
              </div>
            </div>

            <p class="cfg-cm-hint">Isi ukuran dalam milimeter tanpa titik ribuan (contoh: 1500 mm = 150 cm).</p>

            <div class="cfg-dim-row">
              <div class="field">
                <label for="cfg-length"><span>Panjang (mm)</span><span id="cfg-length-cm" class="cfg-cm-hint"></span></label>
                <input id="cfg-length" type="text" inputmode="decimal" autocomplete="off" />
                <span id="err-cfg-length" class="field-error"></span>
              </div>
              <div class="field">
                <label for="cfg-width"><span id="cfg-width-label">Lebar (mm)</span><span id="cfg-width-cm" class="cfg-cm-hint"></span></label>
                <input id="cfg-width" type="text" inputmode="decimal" autocomplete="off" />
                <span id="err-cfg-width" class="field-error"></span>
              </div>
              <div class="field" id="cfg-height-wrap">
                <label for="cfg-height"><span id="cfg-height-label">Tinggi (mm)</span><span id="cfg-height-cm" class="cfg-cm-hint"></span></label>
                <input id="cfg-height" type="text" inputmode="decimal" autocomplete="off" />
                <span id="err-cfg-height" class="field-error"></span>
              </div>
            </div>

            <div class="form-grid">
              <div class="field">
                <label for="cfg-material">Material</label>
                <select id="cfg-material"></select>
              </div>
              <div class="field" id="cfg-thickness-wrap">
                <label for="cfg-thickness">Tebal pelat (mm)</label>
                <select id="cfg-thickness"></select>
                <span id="err-cfg-thickness" class="field-error"></span>
              </div>
            </div>

            <fieldset class="finish-fieldset">
              <legend class="finish-legend">Finishing permukaan</legend>
              <div id="cfg-finishes" class="cfg-swatch-grid"></div>
              <span id="err-cfg-finish" class="field-error"></span>
            </fieldset>

            <div class="field">
              <label for="cfg-qty">Jumlah (unit)</label>
              <div class="qty-stepper">
                <button type="button" id="cfg-qty-minus" aria-label="Kurangi jumlah unit">-</button>
                <input id="cfg-qty" type="text" inputmode="numeric" autocomplete="off" />
                <button type="button" id="cfg-qty-plus" aria-label="Tambah jumlah unit">+</button>
              </div>
              <span id="err-cfg-qty" class="field-error"></span>
            </div>
          </section>

          <details class="cfg-accordion" id="cfg-det-shipping">
            <summary><span>Tujuan pengiriman</span><span class="mono" id="cfg-ship-summary">Memuat...</span></summary>
            <div class="cfg-accordion-body">
              <div class="form-grid">
                <div class="field">
                  <label for="cfg-province">Provinsi Tujuan</label>
                  <select id="cfg-province">
                    <option value="all">Semua Provinsi (22 Wilayah)</option>
                    ${provinces.map((prov) => `<option value="${escapeHtml(prov)}">${escapeHtml(prov)}</option>`).join('')}
                  </select>
                </div>
                <div class="field">
                  <label for="cfg-dest">Kecamatan / Kota Tujuan (Asal: ${ORIGIN.subdistrict}, ${ORIGIN.city})</label>
                  <select id="cfg-dest">${renderDestinationOptionsHtml()}</select>
                </div>
              </div>
              <div class="form-grid">
                <div class="field">
                  <label for="cfg-ship-service">Pilihan Layanan Pengiriman</label>
                  <select id="cfg-ship-service">
                    <option value="auto">Otomatis (Rekomendasi)</option>
                    <option value="pickup">Ambil Sendiri di Workshop Waru (Rp 0)</option>
                  </select>
                </div>
                <div class="field">
                  <label for="cfg-crate">Opsi Kemasan</label>
                  <label class="studio-radio-pill">
                    <input type="checkbox" id="cfg-crate" />
                    <span>Tambah peti kayu (+8 cm/sisi)</span>
                  </label>
                </div>
              </div>
              <div id="cfg-ship-detail"></div>
            </div>
          </details>

          <details class="cfg-accordion" id="cfg-det-payment">
            <summary><span>Simulasi pembayaran & proyeksi harga</span><span class="mono" id="cfg-pay-summary">Harga saat ini</span></summary>
            <div class="cfg-accordion-body">
              <fieldset class="studio-radio-strip" id="cfg-pay-mode">
                <legend class="sr-only">Pilih skema simulasi pembayaran</legend>
                <label class="studio-radio-pill"><input type="radio" name="cfg-pay" value="current" checked /><span>Harga saat ini</span></label>
                <label class="studio-radio-pill"><input type="radio" name="cfg-pay" value="escalation" /><span>Proyeksi harga</span></label>
                <label class="studio-radio-pill"><input type="radio" name="cfg-pay" value="termin" /><span>Termin DP</span></label>
              </fieldset>

              <div id="cfg-pay-controls" class="form-grid is-hidden">
                <div class="field">
                  <label for="cfg-rate" id="cfg-rate-label">Tingkat / Tahun (${PAYMENT_LIMITS.annualRatePercent.min}-${PAYMENT_LIMITS.annualRatePercent.max}%)</label>
                  <input id="cfg-rate" type="number" min="${PAYMENT_LIMITS.annualRatePercent.min}" max="${PAYMENT_LIMITS.annualRatePercent.max}" step="0.5" value="${cfgState.annualRateRaw}" />
                  <span id="err-cfg-rate" class="field-error"></span>
                </div>
                <div class="field">
                  <label for="cfg-months">Durasi (${PAYMENT_LIMITS.months.min}-${PAYMENT_LIMITS.months.max} Bulan)</label>
                  <input id="cfg-months" type="number" min="${PAYMENT_LIMITS.months.min}" max="${PAYMENT_LIMITS.months.max}" step="1" value="${cfgState.monthsRaw}" />
                  <span id="err-cfg-months" class="field-error"></span>
                </div>
                <div class="field is-hidden" id="cfg-dp-wrap">
                  <label for="cfg-dp">Uang Muka / DP (${PAYMENT_LIMITS.dpPercent.min}-${PAYMENT_LIMITS.dpPercent.max}%)</label>
                  <input id="cfg-dp" type="number" min="${PAYMENT_LIMITS.dpPercent.min}" max="${PAYMENT_LIMITS.dpPercent.max}" step="5" value="${cfgState.dpPercentRaw}" />
                  <span id="err-cfg-dp" class="field-error"></span>
                </div>
              </div>
              <div id="cfg-pay-output"></div>
            </div>
          </details>

          <section class="cfg-summary-box" id="reservasi" aria-label="Ringkasan estimasi">
            <div id="cfg-fx-notice" class="cfg-stale-preview-badge is-hidden" role="status"></div>
            <div id="cfg-scope-notice" class="cfg-stale-preview-badge is-hidden" role="status"></div>
            <div id="cfg-out-of-range-box" class="cfg-custom-alert is-hidden"></div>
            <div id="cfg-price-box"></div>
            <div class="field">
              <label for="cfg-note">Catatan tambahan proyek (tersimpan saat ukuran diubah)</label>
              <textarea id="cfg-note" rows="3" placeholder="Tuliskan catatan lubang, tegangan listrik, atau jadwal target..."></textarea>
            </div>
            <div class="cta-row">
              <button type="button" id="cfg-btn-quote" class="btn btn-hero-primary flex-1">Siapkan Ringkasan Penawaran</button>
              <a id="cfg-btn-special" href="/kontak/" class="btn btn-ghost">Konsultasi Khusus</a>
            </div>
            <div id="cfg-quote-feedback" aria-live="polite"></div>
          </section>
        </div>
      </div>
    </main>

    <div class="cfg-mobile-bar" role="region" aria-label="Ringkasan harga cepat">
      <div class="cfg-mobile-bar-price">
        <span>Estimasi simulasi</span>
        <strong id="cfg-mobile-price">-</strong>
      </div>
      <a href="#reservasi" id="cfg-mobile-cta" class="btn btn-hero-primary btn-sm">Tinjau Estimasi</a>
    </div>

    ${renderSiteFooter()}
  `;
}

function syncSelectors({ forceInputs = false } = {}) {
  const product = getProductById(cfgState.productId);
  const variant = getProductVariant(product, cfgState.variantId);
  cfgState.variantId = variant.id;

  const isBlade = product.geometry === 'blade-plate';
  const isRoundDuct = product.geometry === 'duct-channel' && variant.id === 'round-straight';

  const selProd = document.getElementById('cfg-product');
  if (selProd) selProd.value = product.id;

  const selVar = document.getElementById('cfg-variant');
  if (selVar) {
    selVar.innerHTML = (product.variants || [])
      .map((v) => `<option value="${v.id}" ${v.id === variant.id ? 'selected' : ''}>${escapeHtml(v.label)}</option>`)
      .join('');
  }

  const selDest = document.getElementById('cfg-dest');
  if (selDest) selDest.value = cfgState.destinationId;

  const selMat = document.getElementById('cfg-material');
  if (selMat) {
    selMat.innerHTML = product.allowedMaterials
      .map((mId) => `<option value="${mId}" ${mId === cfgState.materialId ? 'selected' : ''}>${MATERIALS[mId].name}</option>`)
      .join('');
  }

  // R1d + R2: Sembunyikan dropdown tebal pelat redundan pada Blade; tampilkan hanya ketebalan disetujui per produk
  const thickWrap = document.getElementById('cfg-thickness-wrap');
  const selThick = document.getElementById('cfg-thickness');
  if (thickWrap) thickWrap.classList.toggle('is-hidden', isBlade);
  if (selThick && !isBlade) {
    const allowedThicks = product.allowedThicknesses || THICKNESS_OPTIONS;
    if (!allowedThicks.includes(cfgState.thicknessMm)) {
      cfgState.thicknessMm = allowedThicks.includes(product.defaultThickness) ? product.defaultThickness : allowedThicks[0];
    }
    selThick.innerHTML = allowedThicks
      .map((t) => `<option value="${t}" ${t === cfgState.thicknessMm ? 'selected' : ''}>${t.toFixed(1)} mm</option>`)
      .join('');
  }

  const allowedFin = getAllowedFinishesFor(product.id, cfgState.materialId);
  if (!allowedFin.includes(cfgState.finishId) && allowedFin.length > 0) {
    cfgState.finishId = allowedFin[0];
  }

  const finWrap = document.getElementById('cfg-finishes');
  if (finWrap) {
    finWrap.innerHTML = allowedFin
      .map((fId) => {
        const f = FINISHES[fId];
        return `
          <label class="cfg-swatch-radio">
            <input type="radio" name="cfg-finish" value="${f.id}" ${f.id === cfgState.finishId ? 'checked' : ''} />
            <span class="swatch-chip" data-swatch="${f.id}" aria-hidden="true"></span>
            <span class="swatch-text"><strong>${f.shortName}</strong><span>${f.usdPerM2Delta > 0 ? '+$' + f.usdPerM2Delta + '/m²' : 'Standar'}</span></span>
          </label>
        `;
      })
      .join('');
  }

  const wLabel = document.getElementById('cfg-width-label');
  if (wLabel) wLabel.textContent = isRoundDuct ? 'Diameter Ø (mm)' : 'Lebar (mm)';
  const hWrap = document.getElementById('cfg-height-wrap');
  if (hWrap) hWrap.classList.toggle('is-hidden', isRoundDuct);
  const hLabel = document.getElementById('cfg-height-label');
  if (hLabel) hLabel.textContent = isBlade ? 'Tebal Bilah (mm)' : 'Tinggi (mm)';

  const syncVal = (id, val) => {
    const el = document.getElementById(id);
    if (el && (forceInputs || document.activeElement !== el)) el.value = val;
  };
  syncVal('cfg-length', cfgState.lengthMm);
  syncVal('cfg-width', cfgState.widthMm);
  syncVal('cfg-height', cfgState.heightMm);
  syncVal('cfg-qty', cfgState.qty);
}

function setFieldError(inputId, errId, message, show) {
  const inp = document.getElementById(inputId);
  const err = document.getElementById(errId);
  const visibleMsg = show && message ? message : '';
  if (err) err.textContent = visibleMsg;
  if (inp) {
    inp.setAttribute('aria-invalid', String(Boolean(visibleMsg)));
    inp.classList.toggle('user-invalid-fallback', Boolean(visibleMsg));
    if (visibleMsg) inp.setAttribute('aria-describedby', errId);
    else inp.removeAttribute('aria-describedby');
  }
}

async function ensureViewer3D() {
  if (cfgState.webglUnavailable || cfgState.viewMode !== '3d') return null;
  if (viewer) return viewer;
  if (!viewerPromise) {
    viewerPromise = import('../components/viewer3d.js')
      .then(({ ProductViewer3D }) => {
        const host = document.getElementById('cfg-viewer-3d');
        if (!host) return null;
        const inst = new ProductViewer3D(host, {
          transparentBg: true,
          showGrid: true,
          onWebGLUnavailable: () => {
            cfgState.webglUnavailable = true;
            cfgState.viewMode = '2d';
            updateViewToggleUI();
          },
        });
        if (!inst.renderer) {
          cfgState.webglUnavailable = true;
          cfgState.viewMode = '2d';
          updateViewToggleUI();
          return null;
        }
        inst.renderer.domElement.addEventListener('webglcontextlost', (ev) => {
          ev.preventDefault();
          cfgState.webglUnavailable = true;
          cfgState.viewMode = '2d';
          updateViewToggleUI();
        });
        viewer = inst;
        return viewer;
      })
      .catch(() => {
        cfgState.webglUnavailable = true;
        cfgState.viewMode = '2d';
        updateViewToggleUI();
        return null;
      });
  }
  return viewerPromise;
}

function updateViewToggleUI() {
  const is3d = cfgState.viewMode === '3d' && !cfgState.webglUnavailable;
  document.getElementById('cfg-viewer-3d')?.classList.toggle('is-hidden', !is3d);
  document.getElementById('cfg-blueprint-2d')?.classList.toggle('is-hidden', is3d);
  document.getElementById('cfg-webgl-notice')?.classList.toggle('is-hidden', !cfgState.webglUnavailable);
  const btn3d = document.getElementById('cfg-btn-3d');
  if (btn3d) {
    btn3d.setAttribute('aria-pressed', String(is3d));
    btn3d.disabled = cfgState.webglUnavailable;
  }
  document.getElementById('cfg-btn-2d')?.setAttribute('aria-pressed', String(!is3d));
}

function buildCurrentConsultationDraft(reason, errorSummary = '') {
  const product = getProductById(cfgState.productId);
  const variant = getProductVariant(product, cfgState.variantId);
  const dest = getDestinationById(cfgState.destinationId);
  return {
    sourcePage: 'Konfigurator MPE',
    reason,
    productId: product.id,
    productName: product.name,
    variantLabel: variant.label,
    materialId: cfgState.materialId,
    finishId: cfgState.finishId,
    rawDimensions: {
      lengthMm: cfgState.lengthMm,
      widthMm: cfgState.widthMm,
      heightMm: cfgState.heightMm,
      thicknessMm: product.geometry === 'blade-plate' ? '' : cfgState.thicknessMm,
      qty: cfgState.qty,
    },
    destinationId: dest.id,
    destinationLabel: dest.label,
    customerNote: cfgState.customerNote,
    errorSummary,
    returnConfiguratorUrl: `/konfigurator/?produk=${encodeURIComponent(product.id)}`,
  };
}

function clearQuoteFeedback(noticeText = '') {
  const fb = document.getElementById('cfg-quote-feedback');
  if (!fb) return;
  if (!noticeText) {
    fb.className = '';
    fb.innerHTML = '';
    return;
  }
  fb.className = 'form-status is-info';
  fb.innerHTML = `<p class="cfg-draft-notice">${escapeHtml(noticeText)}</p>`;
}

async function copyTextWithFallback(text, fallbackWrap, statusEl, successMessage) {
  let copied = false;
  if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
    try {
      await navigator.clipboard.writeText(text);
      copied = true;
    } catch {
      copied = false;
    }
  }
  if (copied) {
    if (fallbackWrap) fallbackWrap.classList.add('is-hidden');
    if (statusEl) {
      statusEl.textContent = successMessage;
      statusEl.className = 'cfg-wa-hint is-copied';
    }
    return true;
  }
  if (fallbackWrap) {
    fallbackWrap.classList.remove('is-hidden');
    const ta = fallbackWrap.querySelector('textarea');
    if (ta) {
      ta.value = text;
      ta.focus();
      ta.select();
    }
  }
  if (statusEl) {
    statusEl.textContent = 'Salin otomatis tidak tersedia di browser ini. Salin teks dari kotak di bawah secara manual (Ctrl+C).';
    statusEl.className = 'cfg-wa-hint';
  }
  return false;
}

function updateStalePreviewBadge(isInvalid) {
  const badge = document.getElementById('cfg-stale-preview-badge');
  if (!badge) return;
  if (!isInvalid || !lastValidPreviewMeta) {
    badge.classList.add('is-hidden');
    badge.textContent = '';
    return;
  }
  badge.classList.remove('is-hidden');
  badge.textContent = `Pratinjau ukuran terakhir yang valid: ${lastValidPreviewMeta.productName} (${lastValidPreviewMeta.lengthMm} × ${lastValidPreviewMeta.widthMm} × ${lastValidPreviewMeta.heightMm} mm). Bukan gambar untuk input saat ini.`;
}

function renderInvalidConsultationBox(oorBox, errorText, reason, title = 'Estimasi otomatis dihentikan sementara') {
  if (!oorBox) return;
  oorBox.classList.remove('is-hidden');
  const consultDraft = buildCurrentConsultationDraft(reason, errorText);
  const consultSummary = buildConsultationSummary(consultDraft);
  const consultMailHref = buildMailtoHref({
    toEmail: SITE_CONFIG.brand.email,
    subject: `Konsultasi Khusus: ${consultDraft.productName}`,
    body: consultSummary,
  });
  const rawDimText = `${cfgState.lengthMm || '-'} × ${cfgState.widthMm || '-'} × ${cfgState.heightMm || '-'} mm (${cfgState.qty || '-'} unit)`;
  oorBox.innerHTML = `
    <strong>${escapeHtml(title)}</strong>
    <p>${escapeHtml(errorText)}</p>
    <p class="mono">Input mentah Anda tetap tersimpan: ${escapeHtml(rawDimText)}</p>
    <div class="cta-row gap-top-xs">
      <button type="button" class="btn btn-primary btn-sm" data-consult-action="wa">Salin draf lalu buka WhatsApp</button>
      <a href="${consultMailHref}" class="btn btn-ghost btn-sm" data-consult-action="email">Email Konsultasi</a>
      <button type="button" class="btn btn-ghost btn-sm" data-consult-action="copy">Salin Draf Konsultasi</button>
    </div>
    <p id="cfg-consult-status" class="cfg-wa-hint" aria-live="polite">Tautan WhatsApp resmi tidak mengisi teks otomatis; salin draf lalu tempelkan di chat WhatsApp.</p>
    <div id="cfg-consult-fallback" class="cfg-fallback-copy is-hidden">
      <label for="cfg-consult-textarea">Salin manual draf konsultasi:</label>
      <textarea id="cfg-consult-textarea" rows="5" readonly></textarea>
    </div>
  `;
}

function syncShippingServiceSelect(shipping) {
  const sel = document.getElementById('cfg-ship-service');
  if (!sel) return;
  const opts = [
    `<option value="auto" ${cfgState.preferredServiceId === 'auto' ? 'selected' : ''}>Otomatis (Rekomendasi)</option>`,
    ...(shipping.options || []).map(
      (opt) =>
        `<option value="${opt.id}" ${cfgState.preferredServiceId === opt.id ? 'selected' : ''}>${escapeHtml(opt.label)} (${opt.id === 'pickup' ? 'Rp 0 - Ambil Sendiri' : formatIdr(opt.costIdr)})</option>`,
    ),
  ];
  sel.innerHTML = opts.join('');
  if (cfgState.preferredServiceId !== 'auto' && !(shipping.options || []).some((o) => o.id === cfgState.preferredServiceId)) {
    cfgState.preferredServiceId = 'auto';
    sel.value = 'auto';
  }
}

function renderState({ announceErrors = false } = {}) {
  document.getElementById('cfg-length-cm').textContent = toCmLabel(cfgState.lengthMm);
  document.getElementById('cfg-width-cm').textContent = toCmLabel(cfgState.widthMm);
  document.getElementById('cfg-height-cm').textContent = toCmLabel(cfgState.heightMm);

  const fxNotice = document.getElementById('cfg-fx-notice');
  if (fxNotice) {
    fxNotice.classList.toggle('is-hidden', !cfgState.rateChangedNotice);
    fxNotice.textContent = cfgState.rateChangedNotice;
  }

  const result = buildValidatedSpec({
    productId: cfgState.productId,
    variantId: cfgState.variantId,
    materialId: cfgState.materialId,
    finishId: cfgState.finishId,
    thicknessMm: cfgState.thicknessMm,
    lengthMm: cfgState.lengthMm,
    widthMm: cfgState.widthMm,
    heightMm: cfgState.heightMm,
    qty: cfgState.qty,
  });

  const payCheck = validatePaymentParams({
    mode: cfgState.paymentMode,
    annualRatePercent: cfgState.annualRateRaw,
    months: cfgState.monthsRaw,
    dpPercent: cfgState.dpPercentRaw,
  });

  setFieldError('cfg-length', 'err-cfg-length', result.errors.lengthMm, cfgState.touched.lengthMm);
  setFieldError('cfg-width', 'err-cfg-width', result.errors.widthMm, cfgState.touched.widthMm);
  setFieldError('cfg-height', 'err-cfg-height', result.errors.heightMm, cfgState.touched.heightMm);
  setFieldError('cfg-qty', 'err-cfg-qty', result.errors.qty, cfgState.touched.qty);
  setFieldError('cfg-thickness', 'err-cfg-thickness', result.errors.thicknessMm, true);

  const payActive = cfgState.paymentMode !== 'current';
  setFieldError('cfg-rate', 'err-cfg-rate', payCheck.errors?.annualRatePercent, payActive);
  setFieldError('cfg-months', 'err-cfg-months', payCheck.errors?.months, payActive);
  setFieldError('cfg-dp', 'err-cfg-dp', payCheck.errors?.dpPercent, cfgState.paymentMode === 'termin');

  const payControls = document.getElementById('cfg-pay-controls');
  const dpWrap = document.getElementById('cfg-dp-wrap');
  payControls?.classList.toggle('is-hidden', cfgState.paymentMode === 'current');
  dpWrap?.classList.toggle('is-hidden', cfgState.paymentMode !== 'termin');

  if (announceErrors) {
    const msgs = [...Object.values(result.errors), ...Object.values(payCheck.errors || {})].filter(Boolean);
    const live = document.getElementById('cfg-live-errors');
    if (live) live.textContent = msgs.join(' ');
  }

  updateViewToggleUI();

  const oorBox = document.getElementById('cfg-out-of-range-box');
  const scopeBox = document.getElementById('cfg-scope-notice');
  const priceBox = document.getElementById('cfg-price-box');
  const quoteBtn = document.getElementById('cfg-btn-quote');
  const mobilePrice = document.getElementById('cfg-mobile-price');
  const mobileCta = document.getElementById('cfg-mobile-cta');

  if (!result.isValid) {
    latestValidSnapshot = null;
    draftStore.markInvalid();
    clearQuoteFeedback('');
    updateStalePreviewBadge(true);
    if (scopeBox) scopeBox.classList.add('is-hidden');
    if (quoteBtn) quoteBtn.disabled = true;
    if (mobilePrice) mobilePrice.textContent = 'Perlu konsultasi khusus';
    if (mobileCta) mobileCta.textContent = 'Konsultasi Khusus';
    if (priceBox) priceBox.innerHTML = '';
    renderInvalidConsultationBox(oorBox, Object.values(result.errors).join(' '), result.outOfRange ? 'out_of_range' : 'invalid_input');
    return;
  }

  updateStalePreviewBadge(false);
  const { spec, product } = result;
  lastValidPreviewMeta = {
    productName: spec.productName,
    lengthMm: spec.lengthMm,
    widthMm: spec.widthMm,
    heightMm: spec.heightMm,
  };
  const mat = MATERIALS[spec.materialId];
  const fin = FINISHES[spec.finishId];

  // V02: Panel angka dimensi HTML terbaca jelas di desktop maupun HP
  const dimReadout = document.getElementById('cfg-dim-readout');
  if (dimReadout) {
    const isRoundDuct = spec.geometry === 'duct-channel' && spec.variantId === 'round-straight';
    const isBlade = spec.geometry === 'blade-plate';
    dimReadout.textContent = isRoundDuct
      ? `Ukuran aktif: P ${spec.lengthMm} mm (${toCmLabel(spec.lengthMm)}) × Ø ${spec.widthMm} mm (${toCmLabel(spec.widthMm)}) · Pelat ${spec.thicknessMm} mm`
      : isBlade
        ? `Ukuran aktif: P ${spec.lengthMm} mm × L ${spec.widthMm} mm × Tebal bilah ${spec.heightMm} mm · ${mat.shortName}`
        : `Ukuran aktif: P ${spec.lengthMm} mm × L ${spec.widthMm} mm × T ${spec.heightMm} mm · Pelat ${spec.thicknessMm} mm`;
  }

  const bpHost = document.getElementById('cfg-blueprint-2d');
  if (bpHost) {
    bpHost.innerHTML = renderParametricBlueprint({
      product,
      variantId: spec.variantId,
      lengthMm: spec.lengthMm,
      widthMm: spec.widthMm,
      heightMm: spec.heightMm,
      thicknessMm: spec.thicknessMm,
      materialShortName: `${mat.shortName} · ${fin.shortName}`,
      components: spec.components,
      compact: false,
    });
  }

  if (cfgState.viewMode === '3d' && !cfgState.webglUnavailable) {
    const expectedProductId = spec.productId;
    const expectedGeometryKey = spec.geometryKey;
    ensureViewer3D().then((v) => {
      if (v && cfgState.productId === expectedProductId && lastValidPreviewMeta && !cfgState.webglUnavailable) {
        v.updateModel({
          product,
          variantId: spec.variantId,
          lengthMm: spec.lengthMm,
          widthMm: spec.widthMm,
          heightMm: spec.heightMm,
          thicknessMm: spec.thicknessMm,
          finishId: spec.finishId,
          components: spec.components,
          geometryKey: expectedGeometryKey,
        });
      }
    });
  }

  const bomList = document.getElementById('cfg-bom-list');
  if (bomList) {
    bomList.innerHTML = spec.components.items
      .map((item) => `<li><span>${item.label}</span><strong class="mono">${item.qty} ${item.unit}</strong></li>`)
      .join('');
  }
  const bomCount = document.getElementById('cfg-bom-count');
  if (bomCount) bomCount.textContent = `${spec.components.items.length} item`;
  const bomNote = document.getElementById('cfg-bom-note');
  if (bomNote) bomNote.textContent = spec.components.ruleNote;

  const feasEl = document.getElementById('cfg-feasibility-note');
  if (feasEl) {
    feasEl.classList.toggle('is-hidden', !spec.components.feasibilityWarning);
    feasEl.textContent = spec.components.feasibilityWarning || '';
  }

  // Varian wajib konsultasi teknik (Blade circular/slitter, Ducting elbow/reducer, Custom Machine reject/rit-bandrol)
  if (result.consultationRequired) {
    latestValidSnapshot = null;
    draftStore.markInvalid('Varian ini memerlukan konsultasi teknik.');
    clearQuoteFeedback('');
    if (scopeBox) scopeBox.classList.add('is-hidden');
    if (quoteBtn) quoteBtn.disabled = true;
    if (mobilePrice) mobilePrice.textContent = 'Konsultasi Teknik Wajib';
    if (mobileCta) mobileCta.textContent = 'Konsultasi Teknik';
    if (priceBox) priceBox.innerHTML = '';
    renderInvalidConsultationBox(
      oorBox,
      spec.components.feasibilityWarning || 'Varian ini memerlukan gambar kerja & konsultasi teknik sebelum penetapan harga.',
      'engineering_consultation',
      'Varian Memerlukan Konsultasi Teknik',
    );
    return;
  }

  if (!payCheck.isValid) {
    latestValidSnapshot = null;
    draftStore.markInvalid('Parameter simulasi pembayaran tidak valid.');
    clearQuoteFeedback('');
    if (scopeBox) scopeBox.classList.add('is-hidden');
    if (quoteBtn) quoteBtn.disabled = true;
    if (mobilePrice) mobilePrice.textContent = 'Periksa skema pembayaran';
    if (mobileCta) mobileCta.textContent = 'Periksa Input';
    if (priceBox) priceBox.innerHTML = '';
    const payErrMsg = Object.values(payCheck.errors).join(' ');
    document.getElementById('cfg-pay-summary').textContent = 'Input tidak valid';
    document.getElementById('cfg-pay-output').innerHTML = `<p class="field-error">${escapeHtml(payErrMsg)}</p>`;
    renderInvalidConsultationBox(oorBox, payErrMsg, 'invalid_payment');
    return;
  }

  if (oorBox) oorBox.classList.add('is-hidden');
  if (scopeBox) {
    scopeBox.classList.toggle('is-hidden', !spec.components.scopeWarning);
    scopeBox.textContent = spec.components.scopeWarning || '';
  }
  if (quoteBtn) quoteBtn.disabled = false;
  if (mobileCta) mobileCta.textContent = 'Tinjau Estimasi';

  const pricing = calculateFabricationPrice({
    product,
    materialId: spec.materialId,
    finishId: spec.finishId,
    thicknessMm: spec.thicknessMm,
    lengthMm: spec.lengthMm,
    widthMm: spec.widthMm,
    heightMm: spec.heightMm,
    qty: spec.qty,
    usdToIdr: cfgState.usdRate,
  });

  const shipping = calculateShippingEstimate({
    lengthMm: spec.lengthMm,
    widthMm: spec.widthMm,
    heightMm: spec.heightMm,
    unitMassKg: pricing.unitMassKg,
    qty: spec.qty,
    destinationId: cfgState.destinationId,
    woodenCrate: cfgState.woodenCrate,
    preferredServiceId: cfgState.preferredServiceId,
  });
  syncShippingServiceSelect(shipping);

  let finalGoodsIdr = pricing.subtotalIdr;
  let payDetailHtml = '<p class="text-body-muted">Harga simulasi saat ini tanpa proyeksi maupun termin.</p>';
  let paySummaryLabel = 'Harga saat ini';
  let paymentData = { mode: 'current' };

  if (payCheck.parsed.mode === 'escalation' || payCheck.parsed.mode === 'termin') {
    const cmp = calculateCompounding({
      principalIdr: pricing.subtotalIdr,
      annualRatePercent: payCheck.parsed.annualRatePercent,
      months: payCheck.parsed.months,
      compoundsPerYear: PAYMENT_LIMITS.compoundsPerYear,
      mode: payCheck.parsed.mode,
      dpPercent: payCheck.parsed.dpPercent,
    });
    paymentData = cmp;
    finalGoodsIdr = cmp.projectedTotalIdr;

    if (cmp.mode === 'termin') {
      paySummaryLabel = cmp.dpPercent === 100 ? 'DP 100% (Lunas di Muka)' : `Termin DP ${cmp.dpPercent}%`;
      const installmentSummary =
        cmp.installmentCount === 0
          ? 'Tidak ada angsuran (DP penuh 100%)'
          : cmp.monthlyInstallmentIdr === cmp.lastInstallmentIdr
            ? `${cmp.installmentCount}× ${formatIdr(cmp.monthlyInstallmentIdr)}`
            : `${cmp.installmentCount - 1}× ${formatIdr(cmp.monthlyInstallmentIdr)} + bln terakhir ${formatIdr(cmp.lastInstallmentIdr)}`;
      payDetailHtml = `
        <div class="breakdown-list tabular">
          <div class="breakdown-row"><span>Metode simulasi</span><strong>${escapeHtml(cmp.methodLabel)}</strong></div>
          <div class="breakdown-row"><span>Subtotal barang (dasar)</span><strong class="mono">${formatIdr(cmp.principalIdr)}</strong></div>
          <div class="breakdown-row"><span>DP (${cmp.dpPercent}%)</span><strong class="mono">${formatIdr(cmp.dpIdr)}</strong></div>
          <div class="breakdown-row"><span>Sisa pokok</span><strong class="mono">${formatIdr(cmp.remainingPrincipal)}</strong></div>
          <div class="breakdown-row"><span>Jadwal cicilan (rekonsiliasi rupiah)</span><strong class="mono">${installmentSummary}</strong></div>
          <div class="breakdown-row"><span>Tambahan skema (+${cmp.deltaPercent}%)</span><strong class="mono">+${formatIdr(cmp.deltaIdr)}</strong></div>
          <div class="breakdown-row"><span>Total simulasi barang</span><strong class="mono">${formatIdr(cmp.projectedTotalIdr)}</strong></div>
        </div>
      `;
    } else {
      paySummaryLabel = `Proyeksi ${cmp.months} bln`;
      payDetailHtml = `
        <div class="breakdown-list tabular">
          <div class="breakdown-row"><span>Metode simulasi</span><strong>${escapeHtml(cmp.methodLabel)}</strong></div>
          <div class="breakdown-row"><span>Subtotal barang (dasar)</span><strong class="mono">${formatIdr(cmp.principalIdr)}</strong></div>
          <div class="breakdown-row"><span>Tambahan proyeksi (+${cmp.deltaPercent}%)</span><strong class="mono">+${formatIdr(cmp.deltaIdr)}</strong></div>
          <div class="breakdown-row"><span>Total simulasi barang</span><strong class="mono">${formatIdr(cmp.projectedTotalIdr)}</strong></div>
        </div>
      `;
    }
  }

  document.getElementById('cfg-pay-summary').textContent = paySummaryLabel;
  document.getElementById('cfg-pay-output').innerHTML = payDetailHtml;

  const hasValidShippingCost =
    (shipping.status === SHIPPING_STATUS.AVAILABLE || shipping.status === SHIPPING_STATUS.PICKUP) &&
    typeof shipping.estimatedCostIdr === 'number' &&
    Number.isFinite(shipping.estimatedCostIdr);

  const shipSummaryEl = document.getElementById('cfg-ship-summary');
  if (shipSummaryEl) {
    shipSummaryEl.textContent =
      shipping.status === SHIPPING_STATUS.PICKUP
        ? 'Ambil sendiri (Rp 0)'
        : hasValidShippingCost
          ? formatIdr(shipping.estimatedCostIdr)
          : shipping.status === SHIPPING_STATUS.UNSERVICEABLE
            ? 'Tidak terlayani otomatis'
            : 'Ongkir perlu dikonfirmasi';
  }

  document.getElementById('cfg-ship-detail').innerHTML = `
    <div class="breakdown-list tabular">
      <div class="breakdown-row"><span>Koli & kemasan luar</span><strong class="mono">${shipping.koliCount} koli · ${shipping.packingCm.length}×${shipping.packingCm.width}×${shipping.packingCm.height} cm</strong></div>
      <div class="breakdown-row"><span>Berat aktual + kemasan</span><strong class="mono">${shipping.actualWeightKg} kg</strong></div>
      <div class="breakdown-row"><span>Berat volumetrik kargo</span><strong class="mono">${shipping.volCargoKg} kg</strong></div>
      <div class="breakdown-row"><span>${hasValidShippingCost ? escapeHtml(shipping.recommendedLabel) : 'Status ongkir'}</span><strong class="mono">${hasValidShippingCost ? formatIdr(shipping.estimatedCostIdr) : escapeHtml(shipping.statusLabel)}</strong></div>
      ${hasValidShippingCost && shipping.eta ? `<div class="breakdown-row"><span>Perkiraan waktu</span><strong class="mono">${escapeHtml(shipping.eta)}</strong></div>` : ''}
    </div>
    <p class="cfg-wa-hint">${escapeHtml(shipping.notes)}</p>
  `;

  const combined = computeGrandTotalWithSelectedShipping(finalGoodsIdr, shipping.selectedOption);
  const shippingForSnapshot = {
    ...shipping,
    status: hasValidShippingCost ? 'ok' : 'needs_confirmation',
    estimatedCostIdr: hasValidShippingCost ? shipping.estimatedCostIdr : null,
  };

  const snapshot = createQuoteSnapshot({
    spec,
    pricing,
    shipping: shippingForSnapshot,
    payment: paymentData,
    usdRate: cfgState.usdRate,
    rateSource: cfgState.rateSource,
    rateUpdatedAt: cfgState.rateUpdatedAt,
    customerNote: cfgState.customerNote,
    packagingMode: cfgState.woodenCrate ? 'peti-kayu' : 'standar',
    mode: 'preview_simulation',
  });
  latestValidSnapshot = snapshot;

  const syncRes = draftStore.syncWithConfigKey(snapshot.configKey);
  if (syncRes.invalidated) {
    clearQuoteFeedback(syncRes.reason);
  }

  if (priceBox) {
    const offlineTag = cfgState.isOffline ? ' · Offline' : '';
    const schemeNote =
      paymentData.mode !== 'current'
        ? `<div class="price-hero-sub"><span>Subtotal barang (dasar): <strong class="mono">${formatIdr(pricing.subtotalIdr)}</strong></span><span>Tambahan skema: <strong class="mono">+${formatIdr(paymentData.deltaIdr)}</strong></span></div>`
        : '';
    const shippingRowHtml =
      combined.grandTotalIdr !== null
        ? `<div class="price-hero-sub"><span>Ongkir (${escapeHtml(combined.shippingLabel)}): <strong class="mono">${formatIdr(combined.shippingCostIdr)}</strong></span><span>Total termasuk ongkir (belum PPN): <strong class="mono">${formatIdr(combined.grandTotalIdr)}</strong></span></div>`
        : `<div class="price-hero-sub"><span>Status ongkir: <strong class="mono">${escapeHtml(shipping.statusLabel)}</strong></span><span>Subtotal barang saja (belum termasuk PPN & ongkir)</span></div>`;

    priceBox.innerHTML = `
      <div class="price-hero-label"><span>${spec.productId === 'custom-machine' ? 'Estimasi Rangka Dasar' : paymentData.mode !== 'current' ? 'Total Simulasi Barang dengan Skema' : 'Subtotal Barang Simulasi'} (${spec.qty} unit · belum termasuk PPN)</span><span class="mono">Harga dasar ${formatUsd(pricing.subtotalUsd)}</span></div>
      <div class="cfg-total-price">${formatIdr(finalGoodsIdr)}</div>
      <div class="price-hero-sub"><span>Harga dasar/unit: <strong class="mono">${formatIdr(pricing.unitIdr)}</strong></span><span>Kurs acuan: ${formatIdr(cfgState.usdRate)}/USD (${escapeHtml(cfgState.rateSource)} · ${escapeHtml(cfgState.rateUpdatedAt)}${offlineTag})</span></div>
      ${schemeNote}
      ${shippingRowHtml}
    `;
  }

  if (mobilePrice) mobilePrice.textContent = formatIdr(finalGoodsIdr);
}

function renderPreparedDraft(revision, snapshot) {
  const fb = document.getElementById('cfg-quote-feedback');
  if (!fb) return;
  const summaryText = buildPublicQuoteSummary(snapshot);
  const mailHref = buildMailtoHref({
    toEmail: SITE_CONFIG.brand.email,
    subject: `Permintaan Penawaran: ${snapshot.productName} (${snapshot.configKey})`,
    body: summaryText,
  });

  fb.className = 'form-status is-success';
  fb.innerHTML = `
    <div class="cfg-draft-status-bar">
      <strong>Draf siap disalin (simulasi preview, belum tercatat di server)</strong>
      <span class="mono">${escapeHtml(snapshot.configKey)}</span>
    </div>
    <p class="cfg-draft-meta">${escapeHtml(snapshot.productName)} · ${snapshot.dimensions.lengthMm} × ${snapshot.dimensions.widthMm} × ${snapshot.dimensions.heightMm} mm · ${snapshot.qty} unit · ${escapeHtml(snapshot.shipping.destinationLabel)} · ${escapeHtml(snapshot.shipping.known ? formatIdr(snapshot.shipping.costIdr) : 'Ongkir perlu dikonfirmasi')}</p>
    <div class="cta-row gap-top-xs">
      <button type="button" id="cfg-wa-summary" data-quote-action="wa" data-revision="${escapeHtml(revision)}" class="btn btn-primary btn-sm">Salin spesifikasi lalu buka WhatsApp</button>
      <a id="cfg-mail-summary" data-quote-action="email" data-revision="${escapeHtml(revision)}" href="${mailHref}" class="btn btn-ghost btn-sm">Kirim via Email</a>
      <button type="button" id="cfg-copy-summary" data-quote-action="copy" data-revision="${escapeHtml(revision)}" class="btn btn-ghost btn-sm">Salin Spesifikasi</button>
    </div>
    <p id="cfg-action-status" class="cfg-wa-hint" aria-live="polite">Tautan WhatsApp resmi MPE tidak membawa teks otomatis. Gunakan tombol di atas untuk menyalin ringkasan lalu tempelkan (Paste) di chat WhatsApp. Membuka aplikasi tidak otomatis mengirim pesan.</p>
    <div id="cfg-copy-fallback" class="cfg-fallback-copy is-hidden">
      <label for="cfg-copy-textarea">Salin manual teks penawaran:</label>
      <textarea id="cfg-copy-textarea" rows="8" readonly></textarea>
    </div>
  `;
}

function applyProductSelection(productId, { pushUrl = true } = {}) {
  const p = getProductById(productId);
  cfgState.productId = p.id;
  cfgState.variantId = p.defaultVariant || 'default';
  cfgState.materialId = p.defaultMaterial;
  cfgState.finishId = p.defaultFinish;
  cfgState.thicknessMm = p.defaultThickness;
  cfgState.lengthMm = String(p.defaults.length);
  cfgState.widthMm = String(p.defaults.width);
  cfgState.heightMm = String(p.defaults.height);
  cfgState.qty = String(p.defaults.qty);
  cfgState.touched = {};
  syncSelectors({ forceInputs: true });
  renderState();
  if (pushUrl) {
    history.pushState({ productId: p.id }, '', `?produk=${encodeURIComponent(p.id)}`);
  }
}

function bindConfiguratorEvents() {
  bindSiteHeaderEvents();

  document.getElementById('cfg-product')?.addEventListener('change', (e) => {
    applyProductSelection(e.target.value, { pushUrl: true });
  });

  document.getElementById('cfg-variant')?.addEventListener('change', (e) => {
    cfgState.variantId = e.target.value;
    syncSelectors();
    renderState();
  });

  window.addEventListener('popstate', () => {
    const nextParams = new URLSearchParams(window.location.search);
    const nextId = nextParams.get('produk') || PRODUCTS[0].id;
    applyProductSelection(nextId, { pushUrl: false });
  });

  document.getElementById('cfg-material')?.addEventListener('change', (e) => {
    cfgState.materialId = e.target.value;
    syncSelectors();
    renderState();
  });

  document.getElementById('cfg-thickness')?.addEventListener('change', (e) => {
    cfgState.thicknessMm = Number(e.target.value);
    renderState();
  });

  document.getElementById('cfg-finishes')?.addEventListener('change', (e) => {
    const r = e.target.closest('input[name="cfg-finish"]');
    if (!r) return;
    cfgState.finishId = r.value;
    renderState();
  });

  const bindRawField = (id, key) => {
    const el = document.getElementById(id);
    el?.addEventListener('input', () => {
      cfgState[key] = el.value;
      renderState();
    });
    el?.addEventListener('blur', () => {
      cfgState.touched[key] = true;
      renderState({ announceErrors: true });
    });
  };
  bindRawField('cfg-length', 'lengthMm');
  bindRawField('cfg-width', 'widthMm');
  bindRawField('cfg-height', 'heightMm');
  bindRawField('cfg-qty', 'qty');

  document.getElementById('cfg-qty-minus')?.addEventListener('click', () => {
    const cur = parseInt(cfgState.qty, 10) || 1;
    cfgState.qty = String(Math.max(1, cur - 1));
    cfgState.touched.qty = true;
    syncSelectors({ forceInputs: true });
    renderState();
  });

  document.getElementById('cfg-qty-plus')?.addEventListener('click', () => {
    const cur = parseInt(cfgState.qty, 10) || 0;
    cfgState.qty = String(Math.min(500, cur + 1));
    cfgState.touched.qty = true;
    syncSelectors({ forceInputs: true });
    renderState();
  });

  document.getElementById('cfg-province')?.addEventListener('change', (e) => {
    cfgState.provinceFilter = e.target.value;
    const selDest = document.getElementById('cfg-dest');
    if (selDest) selDest.innerHTML = renderDestinationOptionsHtml();
    cfgState.preferredServiceId = 'auto';
    renderState();
  });

  document.getElementById('cfg-dest')?.addEventListener('change', (e) => {
    cfgState.destinationId = normalizeDestinationId(e.target.value);
    cfgState.preferredServiceId = 'auto';
    renderState();
  });

  document.getElementById('cfg-ship-service')?.addEventListener('change', (e) => {
    cfgState.preferredServiceId = e.target.value || 'auto';
    renderState();
  });

  document.getElementById('cfg-crate')?.addEventListener('change', (e) => {
    cfgState.woodenCrate = Boolean(e.target.checked);
    renderState();
  });

  document.getElementById('cfg-pay-mode')?.addEventListener('change', (e) => {
    const r = e.target.closest('input[name="cfg-pay"]');
    if (!r) return;
    cfgState.paymentMode = r.value;
    renderState({ announceErrors: true });
  });

  for (const [id, key] of [
    ['cfg-rate', 'annualRateRaw'],
    ['cfg-months', 'monthsRaw'],
    ['cfg-dp', 'dpPercentRaw'],
  ]) {
    document.getElementById(id)?.addEventListener('input', (e) => {
      cfgState[key] = e.target.value;
      renderState({ announceErrors: true });
    });
  }

  document.getElementById('cfg-note')?.addEventListener('input', (e) => {
    cfgState.customerNote = e.target.value;
    renderState();
  });

  window.addEventListener('online', () => {
    cfgState.isOffline = false;
    renderState();
  });

  window.addEventListener('offline', () => {
    cfgState.isOffline = true;
    cfgState.rateSource = 'Kurs Acuan Cadangan (Offline)';
    cfgState.rateUpdatedAt = 'Offline';
    cfgState.rateStatus = 'fallback';
    cfgState.rateIsLive = false;
    renderState();
  });

  document.getElementById('cfg-btn-3d')?.addEventListener('click', () => {
    if (cfgState.webglUnavailable) return;
    cfgState.viewMode = '3d';
    renderState();
  });
  document.getElementById('cfg-btn-2d')?.addEventListener('click', () => {
    cfgState.viewMode = '2d';
    renderState();
  });
  document.getElementById('cfg-btn-fit')?.addEventListener('click', () => viewer?.fitToScreen());
  document.getElementById('cfg-btn-reset')?.addEventListener('click', () => viewer?.resetCamera());

  const expandBtn = document.getElementById('cfg-btn-expand');
  const vpCard = document.getElementById('cfg-viewport-card');
  const setExpanded = (val) => {
    cfgState.expanded = val;
    vpCard?.classList.toggle('is-expanded', val);
    document.body.classList.toggle('has-expanded-viewer', val);
    if (expandBtn) {
      expandBtn.setAttribute('aria-pressed', String(val));
      expandBtn.textContent = val ? 'Tutup Penuh' : 'Perbesar';
    }
    requestAnimationFrame(() => viewer?.handleResize());
    if (!val) expandBtn?.focus();
  };
  expandBtn?.addEventListener('click', () => setExpanded(!cfgState.expanded));
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && cfgState.expanded) setExpanded(false);
  });

  document.getElementById('cfg-btn-special')?.addEventListener('click', () => {
    const reason = latestValidSnapshot ? 'custom_consultation' : 'out_of_range';
    savePendingConsultationDraft(buildCurrentConsultationDraft(reason));
  });

  document.getElementById('cfg-out-of-range-box')?.addEventListener('click', async (e) => {
    const actionEl = e.target.closest('[data-consult-action]');
    if (!actionEl) return;
    const action = actionEl.dataset.consultAction;
    const draft = buildCurrentConsultationDraft('out_of_range');
    const text = buildConsultationSummary(draft);
    savePendingConsultationDraft(draft);
    const statusEl = document.getElementById('cfg-consult-status');
    const fallbackWrap = document.getElementById('cfg-consult-fallback');

    if (action === 'copy') {
      await copyTextWithFallback(text, fallbackWrap, statusEl, 'Draf konsultasi tersalin (status: disalin, belum otomatis terkirim).');
    } else if (action === 'wa') {
      await copyTextWithFallback(
        text,
        fallbackWrap,
        statusEl,
        'Draf konsultasi tersalin. Membuka WhatsApp resmi MPE: silakan tempelkan (Paste) di kolom chat. Membuka aplikasi tidak otomatis mengirim pesan.',
      );
      window.open(SITE_CONFIG.brand.whatsappLink, '_blank', 'noopener,noreferrer');
    } else if (action === 'email' && statusEl) {
      statusEl.textContent = 'Aplikasi email dibuka dengan draf konsultasi terbaru (status: membuka aplikasi, belum otomatis terkirim).';
    }
  });

  document.getElementById('cfg-btn-quote')?.addEventListener('click', () => {
    cfgState.touched = { lengthMm: true, widthMm: true, heightMm: true, qty: true };
    renderState({ announceErrors: true });
    const fb = document.getElementById('cfg-quote-feedback');
    if (!fb) return;

    if (!latestValidSnapshot) {
      fb.className = 'form-status is-error';
      fb.textContent = 'Periksa kembali input dimensi, varian, jumlah unit, atau parameter pembayaran sebelum menyiapkan ringkasan.';
      return;
    }

    const prepared = draftStore.prepareDraft(latestValidSnapshot);
    if (!prepared) return;
    renderPreparedDraft(prepared.revision, prepared.snapshot);
  });

  document.getElementById('cfg-quote-feedback')?.addEventListener('click', async (e) => {
    const actionEl = e.target.closest('[data-quote-action]');
    if (!actionEl) return;
    const action = actionEl.dataset.quoteAction;
    const expectedRev = actionEl.dataset.revision;
    const currentKey = latestValidSnapshot?.configKey || null;

    if (!draftStore.verifyActionRevision(expectedRev, currentKey)) {
      e.preventDefault();
      clearQuoteFeedback('Konfigurasi sudah berubah. Siapkan ulang ringkasan terbaru sebelum mengirim.');
      return;
    }

    const { activeSnapshot } = draftStore.getState();
    const summaryText = buildPublicQuoteSummary(activeSnapshot);
    const statusEl = document.getElementById('cfg-action-status');
    const fallbackWrap = document.getElementById('cfg-copy-fallback');

    if (action === 'copy') {
      const ok = await copyTextWithFallback(
        summaryText,
        fallbackWrap,
        statusEl,
        'Spesifikasi lengkap tersalin ke clipboard (status: disalin, belum otomatis terkirim).',
      );
      if (ok) actionEl.textContent = 'Tersalin!';
    } else if (action === 'wa') {
      await copyTextWithFallback(
        summaryText,
        fallbackWrap,
        statusEl,
        'Spesifikasi tersalin. Membuka WhatsApp resmi MPE: tempelkan (Paste) teks di chat. Membuka aplikasi tidak otomatis mengirim pesan.',
      );
      window.open(SITE_CONFIG.brand.whatsappLink, '_blank', 'noopener,noreferrer');
    } else if (action === 'email' && statusEl) {
      statusEl.textContent = 'Aplikasi email dibuka dengan ringkasan terbaru (status: membuka aplikasi, belum otomatis terkirim).';
    }
  });

  window.addEventListener('pagehide', () => {
    viewer?.dispose();
    viewer = null;
  });
}

renderLayout();
syncSelectors({ forceInputs: true });
renderState();
bindConfiguratorEvents();

const activeUsdToken = ++usdRequestToken;
fetchLiveUsdIdr().then((info) => {
  if (activeUsdToken !== usdRequestToken) return;
  const prevRate = cfgState.usdRate;
  cfgState.usdRate = info.rate;
  cfgState.rateSource = info.source;
  cfgState.rateUpdatedAt = info.updatedAt || 'Hari ini';
  cfgState.rateIsLive = info.isLive;
  cfgState.rateStatus = info.isLive ? 'live' : 'fallback';
  cfgState.rateChangedNotice =
    info.isLive && info.rate !== prevRate
      ? `Kurs acuan simulasi diperbarui dari ${formatIdr(prevRate)} ke ${formatIdr(info.rate)}/USD (${cfgState.rateUpdatedAt}). Draf lama dibatalkan otomatis bila ada.`
      : '';
  const chip = document.getElementById('header-rate-chip');
  if (chip) {
    chip.innerHTML = `<span class="rate-dot ${info.isLive ? '' : 'is-fallback'}"></span><span>USD 1 = <strong class="mono">${formatIdr(info.rate)}</strong></span>`;
  }
  renderState();
});
