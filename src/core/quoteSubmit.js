// Klien Pengiriman Penawaran Jujur + Idempotency + Evaluasi Shopee (Fase F6: T11 & T12)
// Membedakan tegas "Belum terkirim" vs "Permintaan tercatat" + status notifikasi email.

export function generateIdempotencyKey() {
  const rand = Math.random().toString(36).slice(2, 10);
  return `req_${Date.now().toString(36)}_${rand}`;
}

/**
 * Kirim penawaran ke /api/reserve.php dengan penanganan jujur untuk HTTP 500 HTML,
 * HTTP 200 HTML, offline, timeout, dan JSON rusak (semua berstatus 'not_sent': T11).
 */
export async function submitQuoteRequest({
  endpoint = '/api/reserve.php',
  payload,
  idempotencyKey,
  fetchImpl = fetch,
  timeoutMs = 10000,
}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetchImpl(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ ...payload, idempotencyKey }),
      signal: controller.signal,
    });

    const ct = res.headers?.get?.('content-type') || '';
    if (!ct.includes('application/json')) {
      return {
        status: 'not_sent',
        label: 'Belum terkirim',
        id: null,
        mailSent: false,
        error: `Server mengembalikan respons non-JSON (HTTP ${res.status}). Permintaan belum diterima server.`,
      };
    }

    let data;
    try {
      data = await res.json();
    } catch {
      return {
        status: 'not_sent',
        label: 'Belum terkirim',
        id: null,
        mailSent: false,
        error: 'Respons server bukan JSON yang valid. Permintaan belum tercatat.',
      };
    }

    if (!res.ok || !data?.ok || !data?.id) {
      return {
        status: 'not_sent',
        label: 'Belum terkirim',
        id: null,
        mailSent: false,
        error: data?.error || `Permintaan gagal (HTTP ${res.status}).`,
      };
    }

    return {
      status: 'recorded',
      label: 'Permintaan tercatat',
      id: data.id,
      duplicate: Boolean(data.duplicate),
      mailSent: Boolean(data.mailSent),
      notificationStatus: data.notificationStatus || '',
    };
  } catch (err) {
    return {
      status: 'not_sent',
      label: 'Belum terkirim',
      id: null,
      mailSent: false,
      error:
        err?.name === 'AbortError'
          ? 'Waktu tunggu koneksi habis. Permintaan belum terkirim.'
          : 'Koneksi terputus atau perangkat sedang offline. Permintaan belum terkirim.',
    };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Validasi URL listing resmi Shopee & cek apakah dimensi custom pelanggan berbeda dari ukuran standar Shopee (T12).
 */
export function evaluateShopeeOption(listing, customSpec) {
  if (!listing || !listing.available || !listing.url) {
    return {
      canOpenShopee: false,
      ctaLabel: 'Tanya ketersediaan',
      url: '',
      sizeMismatchWarning: '',
    };
  }

  let isValidHost = false;
  try {
    const u = new URL(listing.url);
    isValidHost = u.protocol === 'https:' && (u.hostname === 'shopee.co.id' || u.hostname === 'www.shopee.co.id');
  } catch {
    isValidHost = false;
  }

  if (!isValidHost) {
    return {
      canOpenShopee: false,
      ctaLabel: 'Tanya ketersediaan',
      url: '',
      sizeMismatchWarning: '',
    };
  }

  let mismatch = '';
  const std = listing.standardDimsMm;
  if (std && customSpec) {
    const diff =
      Number(customSpec.lengthMm) !== Number(std.length) ||
      Number(customSpec.widthMm) !== Number(std.width) ||
      Number(customSpec.heightMm) !== Number(std.height);
    if (diff) {
      mismatch = `Perhatian: Listing Shopee ini memakai ukuran standar ${std.length} × ${std.width} × ${std.height} mm, berbeda dengan ukuran custom Anda (${customSpec.lengthMm} × ${customSpec.widthMm} × ${customSpec.heightMm} mm). Transaksi Shopee terpisah dari penawaran custom.`;
    }
  }

  return {
    canOpenShopee: true,
    ctaLabel: 'Beli di Shopee',
    url: listing.url,
    sizeMismatchWarning: mismatch,
  };
}
