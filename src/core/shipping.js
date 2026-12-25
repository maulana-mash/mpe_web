// Modul Pengiriman Otomatis Klien (Fase F5: T10)
// Memakai ID kecamatan resmi per kota/kecamatan (bukan 1 zona banyak kota),
// membatalkan/mengabaikan respons kedaluwarsa via AbortController + sequence token,
// menghitung kapasitas rit 1 vs 100 unit, dan menyertakan tepat 1 layanan terpilih ke total.

export const ORIGIN = {
  label: 'Medaeng, Waru, Sidoarjo (Jawa Timur 61256)',
  subdistrictId: 5832,
  postalCode: '61256',
};

// Daftar kecamatan tujuan spesifik (1 baris = 1 ID kecamatan resmi + kode pos)
export const DESTINATION_SUBDISTRICTS = [
  { id: 'sidoarjo-waru', label: 'Waru, Sidoarjo (Jawa Timur)', subdistrictId: 5832, postalCode: '61256', distanceKm: 5, regPerKg: 8000, cargoPerKg: 2500 },
  { id: 'surabaya-rungkut', label: 'Rungkut, Surabaya (Jawa Timur)', subdistrictId: 6155, postalCode: '60293', distanceKm: 16, regPerKg: 9000, cargoPerKg: 2800 },
  { id: 'gresik-kebomas', label: 'Kebomas, Gresik (Jawa Timur)', subdistrictId: 5603, postalCode: '61121', distanceKm: 36, regPerKg: 11000, cargoPerKg: 3200 },
  { id: 'pasuruan-bangil', label: 'Bangil, Pasuruan (Jawa Timur)', subdistrictId: 5761, postalCode: '67153', distanceKm: 52, regPerKg: 11500, cargoPerKg: 3400 },
  { id: 'malang-blimbing', label: 'Blimbing, Malang (Jawa Timur)', subdistrictId: 5951, postalCode: '65125', distanceKm: 92, regPerKg: 13000, cargoPerKg: 3800 },
  { id: 'semarang-tengah', label: 'Semarang Tengah, Semarang (Jawa Tengah)', subdistrictId: 5255, postalCode: '50132', distanceKm: 320, regPerKg: 18000, cargoPerKg: 4800 },
  { id: 'jakarta-cikarang', label: 'Cikarang Barat, Bekasi (Jawa Barat)', subdistrictId: 405, postalCode: '17530', distanceKm: 755, regPerKg: 22000, cargoPerKg: 5800 },
  { id: 'jakarta-cakung', label: 'Cakung, Jakarta Timur (DKI Jakarta)', subdistrictId: 2103, postalCode: '13910', distanceKm: 785, regPerKg: 22000, cargoPerKg: 5800 },
  { id: 'denpasar-barat', label: 'Denpasar Barat, Denpasar (Bali)', subdistrictId: 1621, postalCode: '80119', distanceKm: 410, regPerKg: 21000, cargoPerKg: 5400 },
  { id: 'balikpapan-selatan', label: 'Balikpapan Selatan, Balikpapan (Kalimantan Timur)', subdistrictId: 254, postalCode: '76114', distanceKm: 980, regPerKg: 42000, cargoPerKg: 9800 },
  { id: 'makassar-panakkukang', label: 'Panakkukang, Makassar (Sulawesi Selatan)', subdistrictId: 3538, postalCode: '90231', distanceKm: 1120, regPerKg: 46000, cargoPerKg: 10500 },
  { id: 'medan-kota', label: 'Medan Kota, Medan (Sumatera Utara)', subdistrictId: 3826, postalCode: '20212', distanceKm: 1450, regPerKg: 44000, cargoPerKg: 9500 },
];

// Alias kompatibilitas mundur agar tes F1/F3 lama yang mengimpor DESTINATION_ZONES tetap berjalan
export const DESTINATION_ZONES = DESTINATION_SUBDISTRICTS;

const FLEET_PROFILES = [
  { id: 'pickup', label: 'Pick-up MPE', maxKg: 800, maxM3: 3.2, maxSideCm: 240, base: 175000, perKm: 8500 },
  { id: 'engkel', label: 'Truk Engkel', maxKg: 2200, maxM3: 8.5, maxSideCm: 340, base: 340000, perKm: 11500 },
  { id: 'cdd', label: 'Truk CDD', maxKg: 4500, maxM3: 16.0, maxSideCm: 440, base: 560000, perKm: 15000 },
];

export function calculateShippingEstimate({
  lengthMm,
  widthMm,
  heightMm,
  unitMassKg,
  qty,
  destinationId,
  woodenCrate = false,
}) {
  const dest =
    DESTINATION_SUBDISTRICTS.find((d) => d.id === destinationId) ||
    (destinationId === 'sidoarjo-sby' ? DESTINATION_SUBDISTRICTS[1] : null) ||
    (destinationId === 'jabodetabek' ? DESTINATION_SUBDISTRICTS[7] : null);

  if (!dest || !(lengthMm > 0) || !(widthMm > 0) || !(heightMm > 0) || !(unitMassKg > 0) || !(qty >= 1)) {
    return {
      status: 'needs_confirmation',
      origin: ORIGIN.label,
      destination: dest?.label || 'Belum dipilih',
      estimatedCostIdr: null,
      recommendedMode: 'needs_confirmation',
      recommendedLabel: 'Ongkir perlu dikonfirmasi',
      notes: 'Data tujuan, dimensi, atau berat belum lengkap. Ongkir perlu dikonfirmasi tim sales.',
      options: [],
      trips: 0,
    };
  }

  const padCm = woodenCrate ? 8 : 4;
  const lCm = Math.ceil((lengthMm / 10) + padCm);
  const wCm = Math.ceil((widthMm / 10) + padCm);
  const hCm = Math.ceil((heightMm / 10) + padCm);
  const maxSideCm = Math.max(lCm, wCm, hCm);

  const cratePerUnitKg = woodenCrate ? Math.max(4, round2(unitMassKg * 0.12)) : round2(unitMassKg * 0.03);
  const actualWeightKg = round2((unitMassKg + cratePerUnitKg) * qty);
  const totalVolumeM3 = round2(((lCm * wCm * hCm) / 1_000_000) * qty);

  const volRegulerKg = round2(((lCm * wCm * hCm) / 6000) * qty);
  const volCargoKg = round2(((lCm * wCm * hCm) / 4000) * qty);
  const chargeableRegKg = Math.ceil(Math.max(actualWeightKg, volRegulerKg));
  const chargeableCargoKg = Math.ceil(Math.max(actualWeightKg, volCargoKg, 10));

  const isRegulerEligible = chargeableRegKg <= 10 && maxSideCm <= 100 && qty <= 5;
  const isCargoEligible = chargeableCargoKg <= 250 && maxSideCm <= 220 && qty <= 10;

  // Hitung kapasitas kendaraan & jumlah rit untuk armada (T10: 1 vs 100 unit berbeda!)
  let bestFleet = null;
  if (dest.distanceKm <= 380) {
    for (const v of FLEET_PROFILES) {
      if (maxSideCm > v.maxSideCm) continue;
      const trips = Math.max(1, Math.ceil(actualWeightKg / v.maxKg), Math.ceil(totalVolumeM3 / v.maxM3));
      const costIdr = Math.round((v.base + dest.distanceKm * v.perKm) * trips);
      if (!bestFleet || costIdr < bestFleet.costIdr) {
        bestFleet = { vehicle: v.label, trips, costIdr };
      }
    }
  }

  const options = [
    { id: 'pickup', label: 'Ambil di Workshop Waru, Sidoarjo', costIdr: 0, eta: 'Sesuai jadwal QC', basisKg: actualWeightKg, isFreeConfirmed: true },
  ];
  if (isRegulerEligible) {
    options.push({ id: 'reguler', label: 'Reguler (JNE / J&T)', costIdr: chargeableRegKg * dest.regPerKg, eta: '2-3 hari kerja', basisKg: chargeableRegKg });
  }
  if (isCargoEligible) {
    options.push({ id: 'cargo', label: 'Kargo Darat (JTR / J&T Cargo)', costIdr: chargeableCargoKg * dest.cargoPerKg, eta: '3-6 hari kerja', basisKg: chargeableCargoKg });
  }
  if (bestFleet && bestFleet.trips <= 5) {
    options.push({
      id: 'armada',
      label: `Armada MPE (${bestFleet.vehicle}, ${bestFleet.trips} rit)`,
      costIdr: bestFleet.costIdr,
      eta: 'Dijadwalkan langsung',
      basisKg: actualWeightKg,
      trips: bestFleet.trips,
    });
  }

  let recommendedMode = 'needs_confirmation';
  let recommendedLabel = 'Penawaran Angkutan Khusus Proyek (Ongkir perlu dikonfirmasi)';
  let estimatedCostIdr = null;
  let trips = bestFleet ? bestFleet.trips : 0;
  let notes = 'Volume/berat melebihi kapasitas paket dan batas rit standar. Hubungi sales untuk tarif truk/kontainer proyek.';

  if (isRegulerEligible) {
    recommendedMode = 'reguler';
    recommendedLabel = 'Ekspedisi Reguler';
    estimatedCostIdr = chargeableRegKg * dest.regPerKg;
    notes = 'Dimensi ringkas (<= 10 kg, sisi <= 100 cm): memenuhi syarat ekspedisi reguler.';
  } else if (bestFleet && bestFleet.trips <= 5 && (dest.distanceKm <= 120 || !isCargoEligible)) {
    recommendedMode = 'armada';
    recommendedLabel = `Armada MPE (${bestFleet.vehicle}, ${bestFleet.trips} rit)`;
    estimatedCostIdr = bestFleet.costIdr;
    notes = `Kapasitas terhitung ${bestFleet.trips} rit untuk total ${actualWeightKg} kg / ${totalVolumeM3} m³.`;
  } else if (isCargoEligible) {
    recommendedMode = 'cargo';
    recommendedLabel = 'Kargo Darat (JTR / J&T Cargo)';
    estimatedCostIdr = chargeableCargoKg * dest.cargoPerKg;
    notes = 'Menggunakan berat terhitung max(Aktual + Kemasan, Volumetrik / 4000).';
  }

  return {
    status: estimatedCostIdr === null ? 'needs_confirmation' : 'ok',
    origin: ORIGIN.label,
    destination: dest.label,
    destinationId: dest.id,
    destinationSubdistrictId: dest.subdistrictId,
    postalCode: dest.postalCode,
    packingCm: { length: lCm, width: wCm, height: hCm },
    actualWeightKg,
    totalVolumeM3,
    volRegulerKg,
    volCargoKg,
    chargeableBasisKg: isRegulerEligible ? chargeableRegKg : chargeableCargoKg,
    maxSideCm,
    trips,
    recommendedMode,
    recommendedLabel,
    estimatedCostIdr,
    eta: bestFleet && recommendedMode === 'armada' ? 'Dijadwalkan langsung' : '3-6 hari kerja',
    notes,
    options,
  };
}

/**
 * Hitung total akhir dengan tepat SATU layanan ongkir terpilih (tidak ganda: T10).
 */
export function computeGrandTotalWithSelectedShipping(goodsTotalIdr, selectedService) {
  if (!selectedService || typeof selectedService.costIdr !== 'number') {
    return {
      goodsTotalIdr,
      shippingCostIdr: null,
      grandTotalIdr: null,
      shippingLabel: 'Ongkir perlu dikonfirmasi',
    };
  }
  return {
    goodsTotalIdr,
    shippingCostIdr: selectedService.costIdr,
    grandTotalIdr: goodsTotalIdr + selectedService.costIdr,
    shippingLabel: selectedService.serviceName || selectedService.label || 'Layanan terpilih',
  };
}

/**
 * Pengelola permintaan tarif asinkron anti-race-condition (T10).
 * Membatalkan request lama saat tujuan/dimensi berubah dan mengabaikan respons kedaluwarsa.
 */
export function createShippingRateClient(fetchImpl = fetch) {
  let latestSeq = 0;
  let activeController = null;

  return {
    cancel() {
      latestSeq += 1;
      activeController?.abort();
      activeController = null;
    },
    async requestRates({ endpoint = '/api/shipping.php', payload }) {
      const seq = ++latestSeq;
      activeController?.abort();
      activeController = new AbortController();
      const { signal } = activeController;

      try {
        const res = await fetchImpl(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify(payload),
          signal,
        });
        if (seq !== latestSeq) {
          return { stale: true, ok: false, services: [] };
        }
        const ct = res.headers?.get?.('content-type') || '';
        if (!ct.includes('application/json')) {
          return { stale: false, ok: false, services: [], error: 'Endpoint PHP belum aktif di server ini.' };
        }
        const data = await res.json();
        if (seq !== latestSeq) {
          return { stale: true, ok: false, services: [] };
        }
        if (!res.ok || !data?.ok) {
          return { stale: false, ok: false, services: [], error: data?.error || `HTTP ${res.status}` };
        }
        return { stale: false, ok: true, mode: data.mode, services: data.services || [], statusLabel: data.statusLabel || '' };
      } catch (err) {
        if (err?.name === 'AbortError' || seq !== latestSeq) {
          return { stale: true, ok: false, services: [] };
        }
        return { stale: false, ok: false, services: [], error: err?.message || 'Gagal menghubungi layanan ongkir.' };
      }
    },
  };
}

function round2(n) {
  return Math.round(n * 100) / 100;
}
