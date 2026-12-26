import { escapeHtml } from '../core/quoteDraft.js';

let csrfToken = '';

async function postAdmin(payload) {
  const headers = { 'Content-Type': 'application/json', Accept: 'application/json' };
  if (csrfToken) headers['X-CSRF-Token'] = csrfToken;
  const res = await fetch('/api/admin.php', {
    method: 'POST',
    credentials: 'same-origin',
    headers,
    body: JSON.stringify(payload),
  });
  const ct = res.headers.get('content-type') || '';
  if (!ct.includes('application/json')) {
    throw new Error('Endpoint PHP /api/admin.php tidak aktif pada server statis ini. Jalankan pada staging PHP >= 8.1.');
  }
  const data = await res.json();
  if (!res.ok || !data?.ok) {
    throw new Error(data?.error || `Akses ditolak (HTTP ${res.status})`);
  }
  return data;
}

function renderAuthorizedDashboard(rulesRes, inquiriesRes, shopeeRes) {
  const mount = document.getElementById('admin-dashboard-mount');
  if (!mount) return;

  document.getElementById('admin-login-box')?.classList.add('is-hidden');
  mount.classList.remove('is-hidden');

  const inquiries = inquiriesRes?.items || [];
  const listings = shopeeRes?.listings || {};
  const listingRows = Object.entries(listings)
    .map(
      ([prodId, item]) => `
      <div class="breakdown-row">
        <span><strong>${escapeHtml(prodId)}</strong> (${escapeHtml(item.skuCode || '-')})</span>
        <span class="mono">${item.active && item.url ? 'Aktif' : 'Nonaktif'}</span>
      </div>`,
    )
    .join('');

  const inquiryRows =
    inquiries.length === 0
      ? '<p class="text-body-muted">Belum ada permintaan penawaran tercatat di penyimpanan privat.</p>'
      : inquiries
          .map(
            (q) => `
            <div class="breakdown-row">
              <span><strong class="mono">${escapeHtml(q.id)}</strong> · ${escapeHtml(q.name)} (${escapeHtml(q.email)})</span>
              <span class="mono">${escapeHtml(q.savedAtUtc || '')}</span>
            </div>`,
          )
          .join('');

  mount.innerHTML = `
    <div class="panel-head-row">
      <h2>Panel Pengelolaan Internal MPE</h2>
      <button type="button" id="adm-logout-btn" class="btn btn-ghost btn-sm">Keluar</button>
    </div>

    <div class="breakdown-list stack-md">
      <div class="breakdown-row"><span>Versi aturan aktif</span><strong class="mono">${escapeHtml(rulesRes.rules.version)}</strong></div>
      <div class="breakdown-row"><span>Mode kebijakan aktif</span><strong class="mono">${escapeHtml(rulesRes.rules.policyMode || '-')}</strong></div>
      <div class="breakdown-row"><span>Login sebagai</span><strong>${escapeHtml(rulesRes.user)} (${escapeHtml(rulesRes.role)})</strong></div>
    </div>

    <form id="adm-tariff-form" class="form-grid stack-md">
      <div class="field">
        <label for="adm-policy-mode">Definisi Perhitungan Harga</label>
        <select id="adm-policy-mode">
          <option value="margin">Target Persentase Bersih: C / (1 - m)</option>
          <option value="markup">Persentase Tambahan Biaya: C * (1 + u)</option>
        </select>
      </div>
      <div class="field">
        <label for="adm-policy-rate">Rasio Desimal (mis. 0.15 untuk 15%)</label>
        <input id="adm-policy-rate" type="number" min="0" max="0.95" step="0.01" required />
      </div>
      <div class="field">
        <label for="adm-note">Catatan Revisi Versi</label>
        <input id="adm-note" type="text" placeholder="Contoh: Penyesuaian tarif berkala" required />
      </div>
      <div class="field">
        <label>&nbsp;</label>
        <button type="submit" class="btn btn-hero-primary">Simpan Versi Baru</button>
      </div>
    </form>
    <div id="adm-save-status" class="gap-top-xs" aria-live="polite"></div>

    <hr />
    <h3>Inbox Permintaan Penawaran Terbaru (${inquiries.length})</h3>
    <div class="breakdown-list stack-md">${inquiryRows}</div>

    <hr />
    <h3>Status Listing Resmi Shopee per SKU</h3>
    <div class="breakdown-list">${listingRows}</div>
  `;

  document.getElementById('adm-tariff-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const st = document.getElementById('adm-save-status');
    try {
      const res = await postAdmin({
        action: 'save_tariff_version',
        profitMode: document.getElementById('adm-policy-mode').value,
        profitRate: Number(document.getElementById('adm-policy-rate').value),
        note: document.getElementById('adm-note').value.trim(),
        csrfToken,
      });
      if (st) {
        st.className = 'form-status is-success';
        st.textContent = `Versi baru ${res.version} tercatat ke audit trail privat.`;
      }
    } catch (err) {
      if (st) {
        st.className = 'form-status is-error';
        st.textContent = err.message;
      }
    }
  });

  document.getElementById('adm-logout-btn')?.addEventListener('click', async () => {
    try {
      await postAdmin({ action: 'logout' });
    } finally {
      csrfToken = '';
      location.reload();
    }
  });
}

async function loadDashboard() {
  const rulesRes = await postAdmin({ action: 'get_rules' });
  csrfToken = rulesRes.csrfToken || '';
  const [inquiriesRes, shopeeRes] = await Promise.all([
    postAdmin({ action: 'list_inquiries' }).catch(() => ({ items: [] })),
    postAdmin({ action: 'get_shopee_listings' }).catch(() => ({ listings: {} })),
  ]);
  renderAuthorizedDashboard(rulesRes, inquiriesRes, shopeeRes);
}

document.getElementById('admin-login-form')?.addEventListener('submit', async (e) => {
  e.preventDefault();
  const st = document.getElementById('admin-login-status');
  if (st) {
    st.className = 'form-status is-info';
    st.textContent = 'Memverifikasi kredensial di server...';
  }
  try {
    const res = await postAdmin({
      action: 'login',
      username: document.getElementById('adm-user').value.trim(),
      password: document.getElementById('adm-pass').value,
    });
    csrfToken = res.csrfToken || '';
    await loadDashboard();
  } catch (err) {
    if (st) {
      st.className = 'form-status is-error';
      st.textContent = err.message;
    }
  }
});
