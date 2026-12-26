// Modul Pengiriman Otomatis Klien (Paket R1b: S01, S02, S03 + F5 T10)
// Memisahkan status pengiriman secara eksplisit, mencegah tarif Rp 0 & ETA palsu,
// menyediakan katalog Provinsi -> Kabupaten/Kota -> Kecamatan + Kode Pos + opsi "Tujuan saya belum tersedia",
// menjaga keutuhan dimensi 1 unit/koli, dan menghitung total dengan tepat 1 layanan terpilih.

export const SHIPPING_STATUS = {
  UNSELECTED: 'unselected',
  LOADING: 'loading',
  AVAILABLE: 'available',
  NEEDS_CONFIRMATION: 'needs_confirmation',
  UNSERVICEABLE: 'unserviceable',
  ERROR: 'error',
  PICKUP: 'pickup',
  FREE_VERIFIED: 'free_verified',
};

export const ORIGIN = {
  label: 'Medaeng, Waru, Sidoarjo (Jawa Timur 61256)',
  province: 'Jawa Timur',
  city: 'Sidoarjo',
  subdistrict: 'Waru',
  subdistrictId: 5832,
  postalCode: '61256',
};

// 12 tujuan inti audit (S01-S02) + tujuan luar Jawa untuk skenario S03 + opsi belum tersedia
export const DESTINATION_SUBDISTRICTS = [
  { id: 'sidoarjo-waru', province: 'Jawa Timur', city: 'Sidoarjo', subdistrict: 'Waru', label: 'Waru, Sidoarjo (Jawa Timur)', subdistrictId: 5832, postalCode: '61256', distanceKm: 5, regPerKg: 8000, cargoPerKg: 2500, serviceable: true },
  { id: 'surabaya-rungkut', province: 'Jawa Timur', city: 'Surabaya', subdistrict: 'Rungkut', label: 'Rungkut, Surabaya (Jawa Timur)', subdistrictId: 6155, postalCode: '60293', distanceKm: 16, regPerKg: 9000, cargoPerKg: 2800, serviceable: true },
  { id: 'gresik-kebomas', province: 'Jawa Timur', city: 'Gresik', subdistrict: 'Kebomas', label: 'Kebomas, Gresik (Jawa Timur)', subdistrictId: 5603, postalCode: '61121', distanceKm: 36, regPerKg: 11000, cargoPerKg: 3200, serviceable: true },
  { id: 'pasuruan-bangil', province: 'Jawa Timur', city: 'Pasuruan', subdistrict: 'Bangil', label: 'Bangil, Pasuruan (Jawa Timur)', subdistrictId: 5761, postalCode: '67153', distanceKm: 52, regPerKg: 11500, cargoPerKg: 3400, serviceable: true },
  { id: 'malang-blimbing', province: 'Jawa Timur', city: 'Malang', subdistrict: 'Blimbing', label: 'Blimbing, Malang (Jawa Timur)', subdistrictId: 5951, postalCode: '65125', distanceKm: 92, regPerKg: 13000, cargoPerKg: 3800, serviceable: true },
  { id: 'semarang-tengah', province: 'Jawa Tengah', city: 'Semarang', subdistrict: 'Semarang Tengah', label: 'Semarang Tengah, Semarang (Jawa Tengah)', subdistrictId: 5255, postalCode: '50132', distanceKm: 320, regPerKg: 18000, cargoPerKg: 4800, serviceable: true },
  { id: 'jakarta-cikarang', province: 'Jawa Barat', city: 'Bekasi', subdistrict: 'Cikarang Barat', label: 'Cikarang Barat, Bekasi (Jawa Barat)', subdistrictId: 405, postalCode: '17530', distanceKm: 755, regPerKg: 22000, cargoPerKg: 5800, serviceable: true },
  { id: 'jakarta-cakung', province: 'DKI Jakarta', city: 'Jakarta Timur', subdistrict: 'Cakung', label: 'Cakung, Jakarta Timur (DKI Jakarta)', subdistrictId: 2103, postalCode: '13910', distanceKm: 785, regPerKg: 22000, cargoPerKg: 5800, serviceable: true },
  { id: 'denpasar-barat', province: 'Bali', city: 'Denpasar', subdistrict: 'Denpasar Barat', label: 'Denpasar Barat, Denpasar (Bali)', subdistrictId: 1621, postalCode: '80119', distanceKm: 410, regPerKg: 21000, cargoPerKg: 5400, serviceable: true },
  { id: 'balikpapan-selatan', province: 'Kalimantan Timur', city: 'Balikpapan', subdistrict: 'Balikpapan Selatan', label: 'Balikpapan Selatan, Balikpapan (Kalimantan Timur)', subdistrictId: 254, postalCode: '76114', distanceKm: 980, regPerKg: 42000, cargoPerKg: 9800, serviceable: true },
  { id: 'makassar-panakkukang', province: 'Sulawesi Selatan', city: 'Makassar', subdistrict: 'Panakkukang', label: 'Panakkukang, Makassar (Sulawesi Selatan)', subdistrictId: 3538, postalCode: '90231', distanceKm: 1120, regPerKg: 46000, cargoPerKg: 10500, serviceable: true },
  { id: 'medan-kota', province: 'Sumatera Utara', city: 'Medan', subdistrict: 'Medan Kota', label: 'Medan Kota, Medan (Sumatera Utara)', subdistrictId: 3826, postalCode: '20212', distanceKm: 1450, regPerKg: 44000, cargoPerKg: 9500, serviceable: true },
  // Wilayah tambahan S03 (tarif lokal tidak dikarang; memerlukan tarif API staging atau konfirmasi logistik)
  { id: 'ntb-mataram', province: 'Nusa Tenggara Barat', city: 'Mataram', subdistrict: 'Selaparang', label: 'Selaparang, Mataram (NTB - Konfirmasi Ekspedisi)', subdistrictId: 3751, postalCode: '83125', distanceKm: 520, regPerKg: null, cargoPerKg: null, serviceable: true },
  { id: 'ntt-kupang', province: 'Nusa Tenggara Timur', city: 'Kupang', subdistrict: 'Oebobo', label: 'Oebobo, Kupang (NTT - Konfirmasi Ekspedisi)', subdistrictId: 3182, postalCode: '85111', distanceKm: 1290, regPerKg: null, cargoPerKg: null, serviceable: true },
  { id: 'maluku-ambon', province: 'Maluku', city: 'Ambon', subdistrict: 'Sirimau', label: 'Sirimau, Ambon (Maluku - Konfirmasi Ekspedisi)', subdistrictId: 124, postalCode: '97124', distanceKm: 1850, regPerKg: null, cargoPerKg: null, serviceable: true },
  { id: 'malut-ternate', province: 'Maluku Utara', city: 'Ternate', subdistrict: 'Ternate Tengah', label: 'Ternate Tengah, Ternate (Maluku Utara - Konfirmasi Ekspedisi)', subdistrictId: 6512, postalCode: '97714', distanceKm: 1980, regPerKg: null, cargoPerKg: null, serviceable: true },
  { id: 'papua-jayapura', province: 'Papua', city: 'Jayapura', subdistrict: 'Jayapura Selatan', label: 'Jayapura Selatan, Jayapura (Papua - Konfirmasi Ekspedisi)', subdistrictId: 2215, postalCode: '99221', distanceKm: 3150, regPerKg: null, cargoPerKg: null, serviceable: true },
  { id: 'papuabarat-sorong', province: 'Papua Barat Daya', city: 'Sorong', subdistrict: 'Sorong Kota', label: 'Sorong Kota, Sorong (Papua Barat Daya - Konfirmasi Ekspedisi)', subdistrictId: 6044, postalCode: '98414', distanceKm: 2450, regPerKg: null, cargoPerKg: null, serviceable: true },
  { id: 'kepri-batam', province: 'Kepulauan Riau', city: 'Batam', subdistrict: 'Batam Kota', label: 'Batam Kota, Batam (Kepulauan Riau - Konfirmasi Ekspedisi)', subdistrictId: 584, postalCode: '29464', distanceKm: 1380, regPerKg: null, cargoPerKg: null, serviceable: true },
  { id: 'babel-pangkalpinang', province: 'Kepulauan Bangka Belitung', city: 'Pangkalpinang', subdistrict: 'Bukit Intan', label: 'Bukit Intan, Pangkalpinang (Bangka Belitung - Konfirmasi Ekspedisi)', subdistrictId: 4512, postalCode: '33147', distanceKm: 1090, regPerKg: null, cargoPerKg: null, serviceable: true },
  { id: 'unserviceable-remote', province: 'Wilayah Khusus', city: 'Area Terpencil', subdistrict: 'Tidak Terlayani Otomatis', label: 'Area Khusus / Pulau Terpencil (Tidak terlayani kurir otomatis)', subdistrictId: 0, postalCode: '', distanceKm: 9999, regPerKg: null, cargoPerKg: null, serviceable: false },
  { id: 'custom-unlisted', province: 'Lainnya', city: 'Tujuan Belum Tersedia', subdistrict: 'Konfirmasi Manual', label: 'Tujuan saya belum tersedia (Konfirmasi manual tim sales)', subdistrictId: 0, postalCode: '', distanceKm: null, regPerKg: null, cargoPerKg: null, serviceable: true, isUnlisted: true },
];

export const DESTINATION_ZONES = DESTINATION_SUBDISTRICTS;

const FLEET_PROFILES = [
  { id: 'pickup', label: 'Pick-up MPE', maxKg: 800, maxM3: 3.2, maxSideCm: 240, base: 175000, perKm: 8500 },
  { id: 'engkel', label: 'Truk Engkel', maxKg: 2200, maxM3: 8.5, maxSideCm: 340, base: 340000, perKm: 11500 },
  { id: 'cdd', label: 'Truk CDD', maxKg: 4500, maxM3: 16.0, maxSideCm: 440, base: 560000, perKm: 15000 },
];

export function resolveDestination(destinationId) {
  if (!destinationId) return null;
  const direct = DESTINATION_SUBDISTRICTS.find((d) => d.id === destinationId);
  if (direct) return direct;
  if (destinationId === 'sidoarjo-sby') return DESTINATION_SUBDISTRICTS.find((d) => d.id === 'surabaya-rungkut') || null;
  if (destinationId === 'jabodetabek') return DESTINATION_SUBDISTRICTS.find((d) => d.id === 'jakarta-cakung') || null;
  return null;
}

export function getProvincesList() {
  return [...new Set(DESTINATION_SUBDISTRICTS.map((d) => d.province))];
}

export function calculateShippingEstimate({
  lengthMm,
  widthMm,
  heightMm,
  unitMassKg,
  qty,
  destinationId,
  woodenCrate = false,
  preferredServiceId = 'auto',
}) {
  if (!destinationId) {
    return {
      status: SHIPPING_STATUS.UNSELECTED,
      statusLabel: 'Pilih tujuan pengiriman terlebih dahulu',
      origin: ORIGIN.label,
      destination: 'Belum dipilih',
      destinationId: '',
      estimatedCostIdr: null,
      eta: '',
      recommendedMode: SHIPPING_STATUS.UNSELECTED,
      recommendedLabel: 'Pilih tujuan pengiriman',
      notes: 'Pilih kecamatan tujuan atau opsi Ambil Sendiri di Workshop Waru.',
      options: [
        {
          id: 'pickup',
          group: 'pickup',
          status: SHIPPING_STATUS.PICKUP,
          label: 'Ambil Sendiri di Workshop Waru, Sidoarjo (Rp 0 - Ambil Sendiri)',
          costIdr: 0,
          eta: 'Sesuai jadwal QC selesai',
          isFreeConfirmed: true,
        },
      ],
      trips: 0,
    };
  }

  const dest = resolveDestination(destinationId);

  if (!dest || !(lengthMm > 0) || !(widthMm > 0) || !(heightMm > 0) || !(unitMassKg > 0) || !(qty >= 1)) {
    return {
      status: SHIPPING_STATUS.NEEDS_CONFIRMATION,
      statusLabel: 'Ongkir perlu dikonfirmasi',
      origin: ORIGIN.label,
      destination: dest?.label || 'Belum dipilih',
      destinationId: dest?.id || '',
      estimatedCostIdr: null,
      eta: '',
      recommendedMode: SHIPPING_STATUS.NEEDS_CONFIRMATION,
      recommendedLabel: 'Ongkir perlu dikonfirmasi',
      notes: 'Data tujuan, dimensi, atau berat belum lengkap. Ongkir perlu dikonfirmasi tim sales.',
      options: [],
      trips: 0,
    };
  }

  const padCm = woodenCrate ? 8 : 4;
  const lCm = Math.ceil(lengthMm / 10 + padCm);
  const wCm = Math.ceil(widthMm / 10 + padCm);
  const hCm = Math.ceil(heightMm / 10 + padCm);
  const maxSideCm = Math.max(lCm, wCm, hCm);

  const cratePerUnitKg = woodenCrate ? Math.max(4, round2(unitMassKg * 0.12)) : round2(unitMassKg * 0.03);
  const unitShipKg = round2(unitMassKg + cratePerUnitKg);
  const actualWeightKg = round2(unitShipKg * qty);
  const unitVolumeM3 = round2((lCm * wCm * hCm) / 1_000_000);
  const totalVolumeM3 = round2(((lCm * wCm * hCm) / 1_000_000) * qty);

  // Berat volumetrik per koli dikalikan qty (dihitung satu kali per layanan, tanpa penggandaan)
  const volRegulerKg = round2(((lCm * wCm * hCm) / 6000) * qty);
  const volCargoKg = round2(((lCm * wCm * hCm) / 4000) * qty);
  const chargeableRegKg = Math.ceil(Math.max(actualWeightKg, volRegulerKg));
  const chargeableCargoKg = Math.ceil(Math.max(actualWeightKg, volCargoKg, 10));

  // Cek keutuhan 1 unit (satu unit utuh tidak boleh dipecah paksa ke layanan yang tidak muat)
  const singleUnitFitsReguler = unitShipKg <= 10 && maxSideCm <= 100;
  const singleUnitFitsCargo = unitShipKg <= 250 && maxSideCm <= 220;

  const hasLocalTariff = typeof dest.regPerKg === 'number' && typeof dest.cargoPerKg === 'number';
  const isRegulerEligible = dest.serviceable && !dest.isUnlisted && hasLocalTariff && singleUnitFitsReguler && chargeableRegKg <= 10 && qty <= 5;
  const isCargoEligible = dest.serviceable && !dest.isUnlisted && hasLocalTariff && singleUnitFitsCargo && chargeableCargoKg <= 250 && qty <= 10;

  // Evaluasi armada internal (cek 1 unit muat dimensi + kapasitas berat & volume -> jumlah rit)
  let bestFleet = null;
  let fleetUnfitSingleUnit = false;
  if (dest.serviceable && !dest.isUnlisted && typeof dest.distanceKm === 'number' && dest.distanceKm <= 380) {
    for (const v of FLEET_PROFILES) {
      if (maxSideCm > v.maxSideCm || unitShipKg > v.maxKg || unitVolumeM3 > v.maxM3) continue;
      const trips = Math.max(1, Math.ceil(actualWeightKg / v.maxKg), Math.ceil(totalVolumeM3 / v.maxM3));
      const costIdr = Math.round((v.base + dest.distanceKm * v.perKm) * trips);
      if (!bestFleet || costIdr < bestFleet.costIdr) {
        bestFleet = { vehicle: v.label, trips, costIdr };
      }
    }
    if (!bestFleet) fleetUnfitSingleUnit = true;
  }

  const options = [
    {
      id: 'pickup',
      group: 'pickup',
      status: SHIPPING_STATUS.PICKUP,
      label: 'Ambil Sendiri di Workshop Waru, Sidoarjo',
      costIdr: 0,
      eta: 'Sesuai jadwal QC selesai',
      basisKg: actualWeightKg,
      isFreeConfirmed: true,
    },
  ];

  if (isRegulerEligible) {
    options.push({
      id: 'reguler',
      group: 'reguler',
      status: SHIPPING_STATUS.AVAILABLE,
      label: 'Ekspedisi Reguler (Simulasi)',
      costIdr: chargeableRegKg * dest.regPerKg,
      eta: '2-3 hari kerja',
      basisKg: chargeableRegKg,
    });
  }
  if (isCargoEligible) {
    options.push({
      id: 'cargo',
      group: 'cargo',
      status: SHIPPING_STATUS.AVAILABLE,
      label: 'Kargo Darat (Simulasi)',
      costIdr: chargeableCargoKg * dest.cargoPerKg,
      eta: '3-6 hari kerja',
      basisKg: chargeableCargoKg,
    });
  }
  if (bestFleet && bestFleet.trips <= 5) {
    options.push({
      id: 'armada',
      group: 'armada',
      status: SHIPPING_STATUS.AVAILABLE,
      label: `Armada MPE (${bestFleet.vehicle}, ${bestFleet.trips} rit)`,
      costIdr: bestFleet.costIdr,
      eta: 'Dijadwalkan langsung',
      basisKg: actualWeightKg,
      trips: bestFleet.trips,
    });
  }

  let status = SHIPPING_STATUS.NEEDS_CONFIRMATION;
  let recommendedMode = SHIPPING_STATUS.NEEDS_CONFIRMATION;
  let recommendedLabel = 'Ongkir perlu dikonfirmasi';
  let estimatedCostIdr = null;
  let eta = '';
  const trips = bestFleet ? bestFleet.trips : 0;
  let notes =
    'Volume, berat, atau wilayah tujuan memerlukan penawaran angkutan khusus dari tim logistik/sales (bukan gratis).';

  if (!dest.serviceable) {
    status = SHIPPING_STATUS.UNSERVICEABLE;
    recommendedMode = SHIPPING_STATUS.UNSERVICEABLE;
    recommendedLabel = 'Tidak terlayani otomatis (hubungi tim logistik)';
    notes = 'Wilayah tujuan tidak terlayani kurir otomatis. Hubungi tim sales untuk opsi ekspedisi khusus atau ambil di workshop.';
  } else if (dest.isUnlisted || !hasLocalTariff) {
    status = SHIPPING_STATUS.NEEDS_CONFIRMATION;
    recommendedMode = SHIPPING_STATUS.NEEDS_CONFIRMATION;
    recommendedLabel = 'Ongkir perlu dikonfirmasi';
    notes =
      'Tarif ekspedisi untuk wilayah ini belum tersedia pada simulasi lokal. Tim sales akan menerbitkan tarif ekspedisi resmi.';
  } else if (fleetUnfitSingleUnit && !isCargoEligible && !isRegulerEligible) {
    status = SHIPPING_STATUS.NEEDS_CONFIRMATION;
    recommendedMode = SHIPPING_STATUS.NEEDS_CONFIRMATION;
    recommendedLabel = 'Ongkir perlu dikonfirmasi (muatan khusus)';
    notes = 'Dimensi atau berat satu unit melebihi batas paket/kendaraan standar dan tidak dapat dipecah. Diarahkan ke tim logistik.';
  } else if (isRegulerEligible) {
    status = SHIPPING_STATUS.AVAILABLE;
    recommendedMode = 'reguler';
    recommendedLabel = 'Ekspedisi Reguler (Simulasi)';
    estimatedCostIdr = chargeableRegKg * dest.regPerKg;
    eta = '2-3 hari kerja';
    notes = 'Dimensi ringkas (<= 10 kg, sisi <= 100 cm): memenuhi syarat ekspedisi reguler.';
  } else if (bestFleet && bestFleet.trips <= 5 && (dest.distanceKm <= 120 || !isCargoEligible)) {
    status = SHIPPING_STATUS.AVAILABLE;
    recommendedMode = 'armada';
    recommendedLabel = `Armada MPE (${bestFleet.vehicle}, ${bestFleet.trips} rit)`;
    estimatedCostIdr = bestFleet.costIdr;
    eta = 'Dijadwalkan langsung';
    notes = `Kapasitas terhitung ${bestFleet.trips} rit untuk total ${actualWeightKg} kg / ${totalVolumeM3} m³.`;
  } else if (isCargoEligible) {
    status = SHIPPING_STATUS.AVAILABLE;
    recommendedMode = 'cargo';
    recommendedLabel = 'Kargo Darat (Simulasi)';
    estimatedCostIdr = chargeableCargoKg * dest.cargoPerKg;
    eta = '3-6 hari kerja';
    notes = 'Menggunakan berat terhitung max(Aktual + Kemasan, Volumetrik / 4000).';
  }

  // Izinkan pemilihan eksplisit layanan (mis. Ambil Sendiri / Pickup atau Kargo) bila valid di `options`
  let selectedOption = null;
  if (preferredServiceId && preferredServiceId !== 'auto') {
    const chosen = options.find((opt) => opt.id === preferredServiceId);
    if (chosen) {
      selectedOption = chosen;
      status = chosen.status;
      recommendedMode = chosen.id;
      recommendedLabel = chosen.label;
      estimatedCostIdr = chosen.costIdr;
      eta = chosen.eta;
      if (chosen.id === 'pickup') {
        notes = 'Pelanggan memilih Ambil Sendiri di Workshop Waru, Sidoarjo (Rp 0 terverifikasi sebagai pickup).';
      }
    }
  } else if (status === SHIPPING_STATUS.AVAILABLE) {
    selectedOption = options.find((opt) => opt.id === recommendedMode) || null;
  }

  // Hard invariant S01: tidak pernah ada costIdr === 0 kecuali pickup atau free_verified
  if (estimatedCostIdr === 0 && status !== SHIPPING_STATUS.PICKUP && status !== SHIPPING_STATUS.FREE_VERIFIED) {
    estimatedCostIdr = null;
    eta = '';
    status = SHIPPING_STATUS.NEEDS_CONFIRMATION;
    recommendedMode = SHIPPING_STATUS.NEEDS_CONFIRMATION;
    recommendedLabel = 'Ongkir perlu dikonfirmasi';
  }

  // Hard invariant S01: jika costIdr null, jangan pernah mengeluarkan ETA palsu
  if (estimatedCostIdr === null) {
    eta = '';
  }

  const statusLabel =
    status === SHIPPING_STATUS.PICKUP
      ? 'Ambil sendiri di workshop (Rp 0)'
      : status === SHIPPING_STATUS.AVAILABLE
        ? 'Tarif simulasi tersedia'
        : status === SHIPPING_STATUS.UNSERVICEABLE
          ? 'Tidak terlayani otomatis'
          : 'Ongkir perlu dikonfirmasi';

  return {
    status,
    statusLabel,
    origin: ORIGIN.label,
    destination: dest.label,
    destinationId: dest.id,
    province: dest.province,
    city: dest.city,
    subdistrict: dest.subdistrict,
    destinationSubdistrictId: dest.subdistrictId,
    postalCode: dest.postalCode,
    woodenCrate: Boolean(woodenCrate),
    koliCount: qty,
    packingCm: { length: lCm, width: wCm, height: hCm },
    unitShipKg,
    actualWeightKg,
    totalVolumeM3,
    volRegulerKg,
    volCargoKg,
    chargeableBasisKg: isRegulerEligible ? chargeableRegKg : chargeableCargoKg,
    maxSideCm,
    trips,
    recommendedMode,
    recommendedLabel,
    selectedOption,
    estimatedCostIdr,
    eta,
    notes,
    options,
  };
}

/**
 * Hitung total akhir dengan tepat SATU layanan ongkir terpilih (tidak ganda: T10 & S03).
 * Jika tarif belum tersedia, grandTotalIdr = null agar UI tidak menampilkan total palsu.
 */
export function computeGrandTotalWithSelectedShipping(goodsTotalIdr, selectedService) {
  if (!selectedService || typeof selectedService.costIdr !== 'number' || !Number.isFinite(selectedService.costIdr)) {
    return {
      status: SHIPPING_STATUS.NEEDS_CONFIRMATION,
      goodsTotalIdr,
      shippingCostIdr: null,
      grandTotalIdr: null,
      shippingLabel: 'Ongkir perlu dikonfirmasi',
    };
  }
  const isFreeAllowed =
    selectedService.id === 'pickup' ||
    selectedService.status === SHIPPING_STATUS.PICKUP ||
    selectedService.status === SHIPPING_STATUS.FREE_VERIFIED ||
    selectedService.isFreeConfirmed === true;

  if (selectedService.costIdr <= 0 && !isFreeAllowed) {
    return {
      status: SHIPPING_STATUS.NEEDS_CONFIRMATION,
      goodsTotalIdr,
      shippingCostIdr: null,
      grandTotalIdr: null,
      shippingLabel: 'Ongkir perlu dikonfirmasi',
    };
  }

  return {
    status: isFreeAllowed && selectedService.costIdr === 0 ? SHIPPING_STATUS.PICKUP : SHIPPING_STATUS.AVAILABLE,
    goodsTotalIdr,
    shippingCostIdr: Math.round(selectedService.costIdr),
    grandTotalIdr: Math.round(goodsTotalIdr) + Math.round(selectedService.costIdr),
    shippingLabel: selectedService.serviceName || selectedService.label || 'Layanan terpilih',
  };
}

/**
 * Pengelola permintaan tarif asinkron anti-race-condition (T10 & R1b).
 * Membatalkan request lama saat tujuan/dimensi berubah, mendukung timeout, dan mengabaikan respons kedaluwarsa
 * walaupun AbortController tidak membatalkan fetch lebih dulu.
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
    async requestRates({ endpoint = '/api/shipping.php', payload, timeoutMs = 8000 }) {
      const seq = ++latestSeq;
      activeController?.abort();
      activeController = new AbortController();
      const { signal } = activeController;
      const timer = setTimeout(() => activeController?.abort(), timeoutMs);

      try {
        const res = await fetchImpl(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify(payload),
          signal,
        });
        if (seq !== latestSeq) {
          return { stale: true, ok: false, status: SHIPPING_STATUS.LOADING, services: [] };
        }
        const ct = res.headers?.get?.('content-type') || '';
        if (!ct.includes('application/json')) {
          return {
            stale: false,
            ok: false,
            status: SHIPPING_STATUS.ERROR,
            services: [],
            error: 'Endpoint PHP pengiriman belum aktif di server ini.',
          };
        }
        let data;
        try {
          data = await res.json();
        } catch {
          return {
            stale: false,
            ok: false,
            status: SHIPPING_STATUS.ERROR,
            services: [],
            error: 'Format respons tarif pengiriman tidak valid.',
          };
        }
        if (seq !== latestSeq) {
          return { stale: true, ok: false, status: SHIPPING_STATUS.LOADING, services: [] };
        }
        if (!res.ok || !data?.ok) {
          return {
            stale: false,
            ok: false,
            status: SHIPPING_STATUS.ERROR,
            services: [],
            error: data?.error || `Gagal mengambil tarif (HTTP ${res.status}).`,
          };
        }
        const services = Array.isArray(data.services) ? data.services : [];
        return {
          stale: false,
          ok: true,
          status: services.length > 0 ? SHIPPING_STATUS.AVAILABLE : SHIPPING_STATUS.NEEDS_CONFIRMATION,
          mode: data.mode,
          services,
          statusLabel: data.statusLabel || '',
        };
      } catch (err) {
        if (seq !== latestSeq) {
          return { stale: true, ok: false, status: SHIPPING_STATUS.LOADING, services: [] };
        }
        return {
          stale: false,
          ok: false,
          status: SHIPPING_STATUS.ERROR,
          services: [],
          error:
            err?.name === 'AbortError'
              ? 'Waktu tunggu cek tarif habis. Ongkir perlu dikonfirmasi.'
              : err?.message || 'Gagal menghubungi layanan ongkir. Ongkir perlu dikonfirmasi.',
        };
      } finally {
        clearTimeout(timer);
      }
    },
  };
}

function round2(n) {
  return Math.round(n * 100) / 100;
}
