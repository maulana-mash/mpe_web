import { bindSiteHeaderEvents } from '../components/siteShell.js';
import { SITE_CONFIG } from '../config/site.js';
import {
  buildConsultationSummary,
  buildMailtoHref,
  clearPendingConsultationDraft,
  escapeHtml,
  loadPendingConsultationDraft,
} from '../core/quoteDraft.js';

bindSiteHeaderEvents();

function renderConsultationContext() {
  const host = document.getElementById('contact-draft-panel');
  if (!host) return;

  const draft = loadPendingConsultationDraft();
  if (!draft) {
    host.classList.add('is-hidden');
    host.innerHTML = '';
    return;
  }

  const summaryText = buildConsultationSummary(draft);
  const mailHref = buildMailtoHref({
    toEmail: SITE_CONFIG.brand.email,
    subject: `Konsultasi Produk: ${draft.productName || 'Custom MPE'}`,
    body: summaryText,
  });

  host.classList.remove('is-hidden');
  host.innerHTML = `
    <div class="panel-head-row">
      <h2>Konteks Produk yang Dibawa (${escapeHtml(draft.productName || 'Custom')})</h2>
      <button type="button" id="contact-clear-draft" class="btn btn-ghost btn-sm">Hapus Draf</button>
    </div>
    <p class="text-body-muted">Draf sementara ini tersimpan lokal di sesi browser Anda (tidak ada data pelanggan pada URL dan belum tercatat di server).</p>
    <div class="field gap-top-xs">
      <label for="contact-draft-text">Ringkasan Konsultasi Siap Salin</label>
      <textarea id="contact-draft-text" rows="8" readonly></textarea>
    </div>
    <div class="cta-row gap-top-xs">
      <button type="button" id="contact-wa-btn" class="btn btn-primary btn-sm">Salin spesifikasi lalu buka WhatsApp</button>
      <a href="${mailHref}" id="contact-mail-btn" class="btn btn-ghost btn-sm">Kirim via Email</a>
      <button type="button" id="contact-copy-btn" class="btn btn-ghost btn-sm">Salin Teks</button>
      ${draft.returnConfiguratorUrl ? `<a href="${escapeHtml(draft.returnConfiguratorUrl)}" class="btn btn-ghost btn-sm">Kembali ke Konfigurator</a>` : ''}
    </div>
    <p id="contact-draft-status" class="text-body-muted gap-top-xs" aria-live="polite">Tautan WhatsApp resmi MPE tidak membawa teks otomatis. Salin lalu tempelkan (Paste) di chat WhatsApp.</p>
  `;

  const ta = document.getElementById('contact-draft-text');
  if (ta) ta.value = summaryText;

  const statusEl = document.getElementById('contact-draft-status');

  async function tryCopy(okMsg) {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      try {
        await navigator.clipboard.writeText(summaryText);
        if (statusEl) statusEl.textContent = okMsg;
        return true;
      } catch {
        // Fallback manual di bawah
      }
    }
    if (ta) {
      ta.focus();
      ta.select();
    }
    if (statusEl) {
      statusEl.textContent =
        'Salin otomatis tidak tersedia. Tekan Ctrl+C pada kotak teks di atas untuk menyalin manual.';
    }
    return false;
  }

  document.getElementById('contact-copy-btn')?.addEventListener('click', () => {
    tryCopy('Teks konsultasi tersalin (status: disalin, belum otomatis terkirim).');
  });

  document.getElementById('contact-wa-btn')?.addEventListener('click', async () => {
    await tryCopy(
      'Teks tersalin. Membuka WhatsApp resmi MPE: tempelkan (Paste) di chat. Membuka aplikasi tidak otomatis mengirim pesan.',
    );
    window.open(SITE_CONFIG.brand.whatsappLink, '_blank', 'noopener,noreferrer');
  });

  document.getElementById('contact-mail-btn')?.addEventListener('click', () => {
    if (statusEl) {
      statusEl.textContent =
        'Aplikasi email dibuka dengan ringkasan konsultasi (status: membuka aplikasi, belum otomatis terkirim).';
    }
  });

  document.getElementById('contact-clear-draft')?.addEventListener('click', () => {
    clearPendingConsultationDraft();
    renderConsultationContext();
  });
}

renderConsultationContext();
