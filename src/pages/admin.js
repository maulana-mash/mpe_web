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
    throw new Error('Endpoint PHP /api/admin.php tidak aktif pada server statis ini.');
  }
  const data = await res.json();
  if (!res.ok || !data?.ok) {
    throw new Error(data?.error || `HTTP ${res.status}`);
  }
  return data;
}

async function loadDashboard() {
  const data = await postAdmin({ action: 'get_rules' });
  csrfToken = data.csrfToken || '';
  document.getElementById('admin-login-box')?.classList.add('is-hidden');
  document.getElementById('admin-dashboard-box')?.classList.remove('is-hidden');
  const sum = document.getElementById('adm-rules-summary');
  if (sum) {
    sum.innerHTML = `
      <div class="breakdown-row"><span>Versi aktif</span><strong class="mono">${data.rules.version}</strong></div>
      <div class="breakdown-row"><span>Mode profit aktif</span><strong class="mono">${data.rules.profitMode} (${Math.round(data.rules.profitRate * 100)}%)</strong></div>
      <div class="breakdown-row"><span>Login sebagai</span><strong>${data.user} (${data.role})</strong></div>
    `;
  }
}

document.getElementById('admin-login-form')?.addEventListener('submit', async (e) => {
  e.preventDefault();
  const st = document.getElementById('admin-login-status');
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

document.getElementById('adm-tariff-form')?.addEventListener('submit', async (e) => {
  e.preventDefault();
  const st = document.getElementById('adm-save-status');
  try {
    const res = await postAdmin({
      action: 'save_tariff_version',
      profitMode: document.getElementById('adm-profit-mode').value,
      profitRate: Number(document.getElementById('adm-profit-rate').value),
      note: document.getElementById('adm-note').value.trim(),
      csrfToken,
    });
    if (st) {
      st.className = 'form-status is-success';
      st.textContent = `Versi tarif baru ${res.version} tercatat ke audit trail privat.`;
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
