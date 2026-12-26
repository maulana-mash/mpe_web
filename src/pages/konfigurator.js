import {
  FINISHES,
  MATERIALS,
  PRODUCTS,
  THICKNESS_OPTIONS,
  getProductById,
} from '../data/products.js';
import {
  DEFAULT_USD_IDR,
  calculateCompounding,
  calculateFabricationPrice,
  fetchLiveUsdIdr,
  formatIdr,
  formatUsd,
} from '../core/pricing.js';
import { DESTINATION_ZONES, ORIGIN, calculateShippingEstimate } from '../core/shipping.js';
import { buildValidatedSpec, getAllowedFinishesFor } from '../core/specEngine.js';
import { renderParametricBlueprint } from '../components/parametricBlueprint.js';
import { bindSiteHeaderEvents, renderSiteFooter, renderSiteHeader } from '../components/siteShell.js';
import { icon } from '../components/icons.js';

const params = new URLSearchParams(window.location.search);
const urlProd = params.get('produk');
const startProduct = PRODUCTS.find((p) => p.id === urlProd) || PRODUCTS[0];

const cfgState = {
  // Input mentah pengguna (TIDAK pernah di-clamp diam-diam saat mengetik: T05)
  productId: startProduct.id,
  materialId: startProduct.defaultMaterial,
  finishId: startProduct.defaultFinish,
  thicknessMm: startProduct.defaultThickness,
  lengthMm: String(startProduct.defaults.length),
  widthMm: String(startProduct.defaults.width),
  heightMm: String(startProduct.defaults.height),
  qty: String(startProduct.defaults.qty),
  touched: {},
  // Mode tampilan
  viewMode: '3d', // '3d' | '2d'
  expanded: false,
  webglUnavailable: false,
  // Panel lipat pengiriman & simulasi pembayaran
  destinationId: 'sidoarjo-sby',
  paymentMode: 'current', // 'current' | 'escalation' | 'termin'
  annualRatePercent: 8.5,
  months: 6,
  dpPercent: 30,
  // Kurs USD
  usdRate: DEFAULT_USD_IDR,
  rateSource: 'Kurs acuan simulasi lokal',
  rateIsLive: false,
  // Catatan bebas pelanggan (terpisah dari spesifikasi agar tidak terhapus saat ukuran berubah)
  customerNote: '',
};

let viewer = null;
let viewerPromise = null;

function toCmLabel(rawMm) {
  const n = Number(String(rawMm).replace(',', '.'));
  if (!Number.isFinite(n) || n <= 0) return '-';
  return `${(n / 10).toLocaleString('id-ID', { maximumFractionDigits: 1 })} cm`;
}

function renderLayout() {
  const app = document.getElementById('app');
  if (!app) return;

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
        <!-- KOLOM KIRI: MODEL 3D/2D + DAFTAR KOMPONEN IDENTIK (02-Konfigurator-Desktop.png) -->
        <div class="cfg-stage-column">
          <div id="cfg-viewport-card" class="cfg-viewport-card">
            <div id="cfg-webgl-notice" class="notice-banner is-hidden" role="status">
              <span><strong>Mode 2D Aktif:</strong> WebGL tidak tersedia atau konteks terputus. Seluruh input ukuran Anda tetap terjaga.</span>
            </div>

            <div id="cfg-viewer-3d" class="cfg-viewer-3d" aria-label="Model 3D interaktif produk fabrikasi"></div>
            <div id="cfg-blueprint-2d" class="cfg-blueprint-2d is-hidden"></div>

            <div class="cfg-viewport-controls" role="group" aria-label="Kontrol preview konfigurator">
              <button type="button" id="cfg-btn-3d" class="floating-ctrl-btn" aria-pressed="true">${icon('box', 'icon icon-sm')} 3D</button>
              <button type="button" id="cfg-btn-2d" class="floating-ctrl-btn" aria-pressed="false">${icon('layers', 'icon icon-sm')} 2D</button>
              <button type="button" id="cfg-btn-expand" class="floating-ctrl-btn" aria-pressed="false">Perbesar</button>
              <button type="button" id="cfg-btn-reset" class="floating-ctrl-btn">Reset</button>
            </div>
          </div>

          <p class="hero-disclaimer">Preview adalah ilustrasi dimensi. Gambar kerja final dan jumlah komponen produksi memerlukan persetujuan teknis workshop.</p>

          <section class="cfg-bom-card" aria-labelledby="cfg-bom-heading">
            <h2 id="cfg-bom-heading">Daftar Komponen Tervalidasi (Identik 2D & 3D)</h2>
            <ul id="cfg-bom-list" class="cfg-bom-list tabular"></ul>
            <p id="cfg-bom-note" class="hero-disclaimer gap-top-xs"></p>
          </section>
        </div>

        <!-- KOLOM KANAN: KONTROL DIMENSI, MATERIAL, FINISHING, QTY, PANEL LIPAT, TOTAL -->
        <div class="cfg-controls-column">
          <div id="cfg-live-errors" class="sr-only" aria-live="polite"></div>

          <section class="cfg-panel" aria-label="Spesifikasi dimensi dan material">
            <div class="field">
              <label for="cfg-product">Produk</label>
              <select id="cfg-product">
                ${PRODUCTS.map((p) => `<option value="${p.id}">${p.name}</option>`).join('')}
              </select>
            </div>

            <div class="cfg-dim-row">
              <div class="field">
                <label for="cfg-length"><span>Panjang (mm)</span><span id="cfg-length-cm" class="cfg-cm-hint"></span></label>
                <input id="cfg-length" type="text" inputmode="decimal" autocomplete="off" />
                <span id="err-cfg-length" class="field-error"></span>
              </div>
              <div class="field">
                <label for="cfg-width"><span>Lebar (mm)</span><span id="cfg-width-cm" class="cfg-cm-hint"></span></label>
                <input id="cfg-width" type="text" inputmode="decimal" autocomplete="off" />
                <span id="err-cfg-width" class="field-error"></span>
              </div>
              <div class="field">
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
              <div class="field">
                <label for="cfg-thickness">Tebal pelat (mm)</label>
                <select id="cfg-thickness">
                  ${THICKNESS_OPTIONS.map((t) => `<option value="${t}">${t.toFixed(1)} mm</option>`).join('')}
                </select>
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

          <!-- Panel Lipat 1: Tujuan Pengiriman -->
          <details class="cfg-accordion" id="cfg-det-shipping">
            <summary><span>Tujuan pengiriman</span><span class="mono" id="cfg-ship-summary">Waru -> ...</span></summary>
            <div class="cfg-accordion-body">
              <div class="field">
                <label for="cfg-dest">Zona / Kota Tujuan (Asal: ${ORIGIN.label})</label>
                <select id="cfg-dest">
                  ${DESTINATION_ZONES.map((z) => `<option value="${z.id}">${z.label}</option>`).join('')}
                </select>
              </div>
              <div id="cfg-ship-detail"></div>
            </div>
          </details>

          <!-- Panel Lipat 2: Simulasi Pembayaran (Harga Saat Ini, Proyeksi Eskalasi, Termin DP) -->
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
                  <label for="cfg-rate" id="cfg-rate-label">Tingkat / Tahun (%)</label>
                  <input id="cfg-rate" type="number" min="0" max="40" step="0.5" value="${cfgState.annualRatePercent}" />
                </div>
                <div class="field">
                  <label for="cfg-months">Durasi (Bulan)</label>
                  <input id="cfg-months" type="number" min="1" max="36" step="1" value="${cfgState.months}" />
                </div>
                <div class="field is-hidden" id="cfg-dp-wrap">
                  <label for="cfg-dp">Uang Muka / DP (%)</label>
                  <input id="cfg-dp" type="number" min="10" max="100" step="5" value="${cfgState.dpPercent}" />
                </div>
              </div>
              <div id="cfg-pay-output"></div>
            </div>
          </details>

          <!-- Ringkasan Harga & CTA Minta Penawaran / Konsultasi Khusus -->
          <section class="cfg-summary-box" id="reservasi" aria-label="Ringkasan estimasi">
            <div id="cfg-out-of-range-box" class="cfg-custom-alert is-hidden"></div>
            <div id="cfg-price-box"></div>
            <div class="field">
              <label for="cfg-note">Catatan tambahan proyek (tersimpan saat ukuran diubah)</label>
              <textarea id="cfg-note" rows="3" placeholder="Tuliskan catatan lubang, tegangan listrik, atau jadwal target..."></textarea>
            </div>
            <div class="cta-row">
              <button type="button" id="cfg-btn-quote" class="btn btn-hero-primary flex-1">Minta Penawaran</button>
              <a id="cfg-btn-special" href="/kontak/" class="btn btn-ghost">Konsultasi Khusus</a>
            </div>
            <div id="cfg-quote-feedback" aria-live="polite"></div>
          </section>
        </div>
      </div>
    </main>

    <!-- Sticky Bottom Bar Khusus HP (03-Konfigurator-HP.png) -->
    <div class="cfg-mobile-bar" role="region" aria-label="Ringkasan harga cepat">
      <div class="cfg-mobile-bar-price">
        <span>Estimasi simulasi</span>
        <strong id="cfg-mobile-price">-</strong>
      </div>
      <a href="#reservasi" id="cfg-mobile-cta" class="btn btn-hero-primary btn-sm">Minta Penawaran</a>
    </div>

    ${renderSiteFooter()}
  `;
}

function syncSelectors() {
  const product = getProductById(cfgState.productId);
  const selProd = document.getElementById('cfg-product');
  if (selProd) selProd.value = product.id;

  const selMat = document.getElementById('cfg-material');
  if (selMat) {
    selMat.innerHTML = product.allowedMaterials
      .map((mId) => `<option value="${mId}" ${mId === cfgState.materialId ? 'selected' : ''}>${MATERIALS[mId].name}</option>`)
      .join('');
  }

  const selThick = document.getElementById('cfg-thickness');
  if (selThick) selThick.value = String(cfgState.thicknessMm);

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

  const syncVal = (id, val) => {
    const el = document.getElementById(id);
    if (el && document.activeElement !== el) el.value = val;
  };
  syncVal('cfg-length', cfgState.lengthMm);
  syncVal('cfg-width', cfgState.widthMm);
  syncVal('cfg-height', cfgState.heightMm);
  syncVal('cfg-qty', cfgState.qty);

  const hLabel = document.getElementById('cfg-height-label');
  if (hLabel) hLabel.textContent = product.geometry === 'blade-plate' ? 'Tebal Bilah (mm)' : 'Tinggi (mm)';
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

function renderState({ announceErrors = false } = {}) {
  document.getElementById('cfg-length-cm').textContent = toCmLabel(cfgState.lengthMm);
  document.getElementById('cfg-width-cm').textContent = toCmLabel(cfgState.widthMm);
  document.getElementById('cfg-height-cm').textContent = toCmLabel(cfgState.heightMm);

  const result = buildValidatedSpec({
    productId: cfgState.productId,
    materialId: cfgState.materialId,
    finishId: cfgState.finishId,
    thicknessMm: cfgState.thicknessMm,
    lengthMm: cfgState.lengthMm,
    widthMm: cfgState.widthMm,
    heightMm: cfgState.heightMm,
    qty: cfgState.qty,
  });

  setFieldError('cfg-length', 'err-cfg-length', result.errors.lengthMm, cfgState.touched.lengthMm);
  setFieldError('cfg-width', 'err-cfg-width', result.errors.widthMm, cfgState.touched.widthMm);
  setFieldError('cfg-height', 'err-cfg-height', result.errors.heightMm, cfgState.touched.heightMm);
  setFieldError('cfg-qty', 'err-cfg-qty', result.errors.qty, cfgState.touched.qty);

  if (announceErrors) {
    const msgs = Object.values(result.errors).filter(Boolean);
    const live = document.getElementById('cfg-live-errors');
    if (live) live.textContent = msgs.join(' ');
  }

  updateViewToggleUI();

  const oorBox = document.getElementById('cfg-out-of-range-box');
  const priceBox = document.getElementById('cfg-price-box');
  const quoteBtn = document.getElementById('cfg-btn-quote');
  const mobilePrice = document.getElementById('cfg-mobile-price');

  if (!result.isValid) {
    // T05: Hentikan estimasi otomatis & pengiriman standar; pertahankan angka mentah untuk konsultasi khusus
    if (quoteBtn) quoteBtn.disabled = true;
    if (mobilePrice) mobilePrice.textContent = 'Perlu konsultasi khusus';
    if (priceBox) priceBox.innerHTML = '';
    if (oorBox) {
      oorBox.classList.remove('is-hidden');
      const rawDimText = `${cfgState.lengthMm || '-'} × ${cfgState.widthMm || '-'} × ${cfgState.heightMm || '-'} mm (${cfgState.qty || '-'} unit)`;
      oorBox.innerHTML = `
        <strong>Estimasi otomatis dihentikan sementara</strong>
        <p>${Object.values(result.errors).join(' ')}</p>
        <p class="mono">Input mentah Anda tetap tersimpan: ${rawDimText}</p>
      `;
    }
    return;
  }

  if (oorBox) oorBox.classList.add('is-hidden');
  if (quoteBtn) quoteBtn.disabled = false;

  const { spec, product } = result;
  const mat = MATERIALS[spec.materialId];
  const fin = FINISHES[spec.finishId];

  // Update Blueprint 2D & 3D dari Single Source of Truth (T04 & T06)
  const bpHost = document.getElementById('cfg-blueprint-2d');
  if (bpHost) {
    bpHost.innerHTML = renderParametricBlueprint({
      product,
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
    ensureViewer3D().then((v) => {
      if (v) {
        v.updateModel({
          product,
          lengthMm: spec.lengthMm,
          widthMm: spec.widthMm,
          heightMm: spec.heightMm,
          thicknessMm: spec.thicknessMm,
          finishId: spec.finishId,
          components: spec.components,
          geometryKey: spec.geometryKey,
        });
      }
    });
  }

  // Render daftar komponen tervalidasi (T04)
  const bomList = document.getElementById('cfg-bom-list');
  if (bomList) {
    bomList.innerHTML = spec.components.items
      .map((item) => `<li><span>${item.label}</span><strong class="mono">${item.qty} ${item.unit}</strong></li>`)
      .join('');
  }
  const bomNote = document.getElementById('cfg-bom-note');
  if (bomNote) bomNote.textContent = spec.components.ruleNote;

  // Hitung simulasi harga lokal (akan digantikan sumber resmi PHP di F4)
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
  });

  const payControls = document.getElementById('cfg-pay-controls');
  const dpWrap = document.getElementById('cfg-dp-wrap');
  payControls?.classList.toggle('is-hidden', cfgState.paymentMode === 'current');
  dpWrap?.classList.toggle('is-hidden', cfgState.paymentMode !== 'termin');

  let finalGoodsIdr = pricing.subtotalIdr;
  let payDetailHtml = '<p class="text-body-muted">Harga simulasi saat ini tanpa eskalasi maupun termin.</p>';
  let paySummaryLabel = 'Harga saat ini';

  if (cfgState.paymentMode === 'escalation' || cfgState.paymentMode === 'termin') {
    const cmp = calculateCompounding({
      principalIdr: pricing.subtotalIdr,
      annualRatePercent: cfgState.annualRatePercent,
      months: cfgState.months,
      compoundsPerYear: 12,
      mode: cfgState.paymentMode,
      dpPercent: cfgState.dpPercent,
    });
    finalGoodsIdr = cmp.projectedTotalIdr;
    paySummaryLabel = cfgState.paymentMode === 'termin' ? `Termin DP ${cfgState.dpPercent}%` : `Proyeksi ${cfgState.months} bln`;
    payDetailHtml = `
      <div class="breakdown-list tabular">
        ${cfgState.paymentMode === 'termin' ? `<div class="breakdown-row"><span>DP (${cfgState.dpPercent}%)</span><strong class="mono">${formatIdr(cmp.dpIdr)}</strong></div><div class="breakdown-row"><span>Estimasi cicilan (${cfgState.months}×)</span><strong class="mono">${formatIdr(cmp.monthlyInstallmentIdr)}</strong></div>` : ''}
        <div class="breakdown-row"><span>Tambahan (+${cmp.deltaPercent}%)</span><strong class="mono">+${formatIdr(cmp.deltaIdr)}</strong></div>
        <div class="breakdown-row"><span>Total simulasi barang</span><strong class="mono">${formatIdr(cmp.projectedTotalIdr)}</strong></div>
      </div>
    `;
  }

  document.getElementById('cfg-pay-summary').textContent = paySummaryLabel;
  document.getElementById('cfg-pay-output').innerHTML = payDetailHtml;

  document.getElementById('cfg-ship-summary').textContent = formatIdr(shipping.estimatedCostIdr);
  document.getElementById('cfg-ship-detail').innerHTML = `
    <div class="breakdown-list tabular">
      <div class="breakdown-row"><span>Berat aktual + palet</span><strong class="mono">${shipping.actualWeightKg} kg</strong></div>
      <div class="breakdown-row"><span>Berat volumetrik kargo</span><strong class="mono">${shipping.volCargoKg} kg</strong></div>
      <div class="breakdown-row"><span>Rekomendasi (${shipping.eta})</span><strong class="mono">${formatIdr(shipping.estimatedCostIdr)}</strong></div>
    </div>
  `;

  if (priceBox) {
    priceBox.innerHTML = `
      <div class="price-hero-label"><span>Estimasi Simulasi (${spec.qty} unit · belum termasuk PPN & ongkir)</span><span class="mono">${formatUsd(pricing.subtotalUsd)}</span></div>
      <div class="cfg-total-price">${formatIdr(finalGoodsIdr)}</div>
      <div class="price-hero-sub"><span>Per unit: <strong class="mono">${formatIdr(pricing.unitIdr)}</strong></span><span>Acuan: ${formatIdr(cfgState.usdRate)}/USD (${cfgState.rateSource})</span></div>
    `;
  }

  if (mobilePrice) mobilePrice.textContent = formatIdr(finalGoodsIdr);
}

function bindConfiguratorEvents() {
  bindSiteHeaderEvents();

  document.getElementById('cfg-product')?.addEventListener('change', (e) => {
    const p = getProductById(e.target.value);
    cfgState.productId = p.id;
    cfgState.materialId = p.defaultMaterial;
    cfgState.finishId = p.defaultFinish;
    cfgState.thicknessMm = p.defaultThickness;
    cfgState.lengthMm = String(p.defaults.length);
    cfgState.widthMm = String(p.defaults.width);
    cfgState.heightMm = String(p.defaults.height);
    cfgState.qty = String(p.defaults.qty);
    cfgState.touched = {};
    syncSelectors();
    renderState();
    history.replaceState(null, '', `?produk=${encodeURIComponent(p.id)}`);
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
    syncSelectors();
    renderState();
  });

  document.getElementById('cfg-qty-plus')?.addEventListener('click', () => {
    const cur = parseInt(cfgState.qty, 10) || 0;
    cfgState.qty = String(Math.min(500, cur + 1));
    cfgState.touched.qty = true;
    syncSelectors();
    renderState();
  });

  document.getElementById('cfg-dest')?.addEventListener('change', (e) => {
    cfgState.destinationId = e.target.value;
    renderState(); // geometryKey tidak berubah -> 3D mesh tidak dibangun ulang (T06)
  });

  document.getElementById('cfg-pay-mode')?.addEventListener('change', (e) => {
    const r = e.target.closest('input[name="cfg-pay"]');
    if (!r) return;
    cfgState.paymentMode = r.value;
    renderState(); // geometryKey tidak berubah -> 3D mesh tidak dibangun ulang (T06)
  });

  for (const [id, key] of [['cfg-rate', 'annualRatePercent'], ['cfg-months', 'months'], ['cfg-dp', 'dpPercent']]) {
    document.getElementById(id)?.addEventListener('input', (e) => {
      const v = Number(e.target.value);
      if (Number.isFinite(v)) {
        cfgState[key] = v;
        renderState();
      }
    });
  }

  document.getElementById('cfg-note')?.addEventListener('input', (e) => {
    cfgState.customerNote = e.target.value;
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

  document.getElementById('cfg-btn-quote')?.addEventListener('click', () => {
    cfgState.touched = { lengthMm: true, widthMm: true, heightMm: true, qty: true };
    renderState({ announceErrors: true });
    const fb = document.getElementById('cfg-quote-feedback');
    if (!fb) return;

    const validation = buildValidatedSpec({
      productId: cfgState.productId,
      materialId: cfgState.materialId,
      finishId: cfgState.finishId,
      thicknessMm: cfgState.thicknessMm,
      lengthMm: cfgState.lengthMm,
      widthMm: cfgState.widthMm,
      heightMm: cfgState.heightMm,
      qty: cfgState.qty,
    });

    if (!validation.isValid) {
      fb.className = 'form-status is-error';
      fb.textContent = validation.outOfRange
        ? 'Ukuran berada di luar batas standar. Gunakan tombol Konsultasi Khusus untuk penawaran ukuran custom ini.'
        : 'Periksa kembali input dimensi atau jumlah unit yang ditandai merah sebelum meminta penawaran.';
      return;
    }

    const { spec } = validation;
    const mat = MATERIALS[spec.materialId];
    const fin = FINISHES[spec.finishId];
    const summaryText = [
      `Halo CV. Mentari Pagi Engineering, saya ingin meminta penawaran:`,
      `- Produk: ${spec.productName}`,
      `- Ukuran: ${spec.lengthMm} x ${spec.widthMm} x ${spec.heightMm} mm (pelat ${spec.thicknessMm} mm)`,
      `- Material & Finishing: ${mat.shortName} · ${fin.shortName}`,
      `- Jumlah: ${spec.qty} unit`,
      cfgState.customerNote.trim() ? `- Catatan: ${cfgState.customerNote.trim()}` : '',
    ]
      .filter(Boolean)
      .join('\n');

    const mailHref = `mailto:ahmadimp@yahoo.co.id?subject=${encodeURIComponent(`Permintaan Penawaran: ${spec.productName}`)}&body=${encodeURIComponent(summaryText)}`;
    fb.className = 'form-status is-success';
    fb.innerHTML = `
      <div><strong>Ringkasan siap dikirim</strong> (${spec.productName} · ${spec.lengthMm} × ${spec.widthMm} × ${spec.heightMm} mm · ${spec.qty} unit).</div>
      <div class="cta-row gap-top-xs">
        <a href="https://wa.link/v4kyf3" target="_blank" rel="noopener noreferrer" class="btn btn-primary btn-sm">Lanjut ke WA Resmi</a>
        <a href="${mailHref}" class="btn btn-ghost btn-sm">Kirim via Email</a>
        <button type="button" id="cfg-copy-summary" class="btn btn-ghost btn-sm">Salin Spesifikasi</button>
      </div>
    `;
    document.getElementById('cfg-copy-summary')?.addEventListener('click', () => {
      navigator.clipboard?.writeText(summaryText).then(() => {
        const cb = document.getElementById('cfg-copy-summary');
        if (cb) cb.textContent = 'Tersalin!';
      });
    });
  });

  window.addEventListener('pagehide', () => {
    viewer?.dispose();
    viewer = null;
  });
}

renderLayout();
syncSelectors();
renderState();
bindConfiguratorEvents();

fetchLiveUsdIdr().then((info) => {
  cfgState.usdRate = info.rate;
  cfgState.rateSource = info.source;
  cfgState.rateIsLive = info.isLive;
  const chip = document.getElementById('header-rate-chip');
  if (chip) chip.innerHTML = `<span class="rate-dot ${info.isLive ? '' : 'is-fallback'}"></span><span>USD 1 = <strong class="mono">${formatIdr(info.rate)}</strong></span>`;
  renderState();
});
