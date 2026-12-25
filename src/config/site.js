// Metadata publik & peta rute multi-page CV. Mentari Pagi Engineering (F1-Revisi - MPE C v1)
// Diadaptasi baca-saja dari referensi publik B (src/config/site.ts) tanpa data internal/rahasia.

export const SITE_CONFIG = {
  brand: {
    name: 'CV. Mentari Pagi Engineering',
    shortName: 'Mentari Pagi Engineering',
    established: 1995,
    establishedFull: '4 September 1995',
    specialty: 'Steel Custom Fabrication & Mesin Industri',
    locationShort: 'Sidoarjo, Jawa Timur',
    address: 'Jl. Teuku Umar No. 1, Medaeng, Waru, Sidoarjo, Jawa Timur 61256',
    phoneDisplay: '+62 31 8537334',
    phoneHref: 'tel:+62318537334',
    email: 'ahmadimp@yahoo.co.id',
    emailHref: 'mailto:ahmadimp@yahoo.co.id',
    // Nomor WA langsung belum dikonfirmasi; gunakan tautan lama terverifikasi secara terpisah dari telepon kantor.
    whatsappLink: 'https://wa.link/v4kyf3',
    whatsappPhoneE164: '',
  },
  siteOrigin: 'https://mentaripagiengineering.com',
  assets: {
    // Disajikan dari aset lokal public/assets/img/ agar tampil seketika tanpa ketergantungan domain eksternal.
    // Bila file PNG lokal belum ditempatkan, komponen otomatis menampilkan fallback monogram SVG warna asli MPE.
    logo: '/assets/img/logo-mpe-new.png',
    logoAlt: 'Logo CV. Mentari Pagi Engineering',
  },
  routes: {
    home: '/',
    products: '/products/',
    konfigurator: '/konfigurator/',
    facilities: '/facilities/',
    projects: '/proyek/',
    about: '/tentang-kami/',
    contact: '/kontak/',
  },
  navItems: [
    { id: 'products', label: 'Produk', href: '/products/' },
    { id: 'facilities', label: 'Fasilitas', href: '/facilities/' },
    { id: 'projects', label: 'Proyek', href: '/proyek/' },
    { id: 'about', label: 'Tentang Kami', href: '/tentang-kami/' },
    { id: 'contact', label: 'Kontak', href: '/kontak/' },
  ],
  // 4 produk contoh yang tampil di seksi "Produk kami" beranda sesuai mockup 01-Beranda.png
  featuredProductIds: [
    'bain-marie',
    'bak-urai-tembakau',
    'blade-custom',
    'drinking-outlet',
  ],
  homeProductShortLabels: {
    'bain-marie': 'Bain Marie',
    'bak-urai-tembakau': 'Bak Urai',
    'blade-custom': 'Blade Custom',
    'drinking-outlet': 'Drinking Outlet',
  },
};

// 3 proses utama untuk tab "Proses Fabrikasi" pada Beranda Hybrid Dynamic (Konsep C)
export const HERO_PROCESSES = [
  {
    id: 'laser-cutting',
    shortLabel: 'Laser Cutting',
    name: 'Laser Cutting Presisi',
    stage: 'Tahap 02 · Pemotongan Pelat',
    facilityAnchor: '/facilities/#section_lasercutting',
    summary:
      'Pemotongan pelat stainless steel dan mild steel mengikuti gambar CAD dengan tepi bersih siap tekuk, menjaga keseragaman dimensi untuk satuan maupun borongan.',
    specNote: 'Toleransi potong terkontrol untuk pelat 1,0 mm hingga 6,0 mm sesuai kebutuhan proyek.',
    illustrationLabel: 'Ilustrasi konsep dengan AI / diagram teknis Laser Cutting (bukan foto aset mesin pabrik MPE).',
    localImageSlot: '/assets/img/ilustrasi-laser-cutting.png',
  },
  {
    id: 'bending',
    shortLabel: 'Tekuk Pelat',
    name: 'Bending Press Brake',
    stage: 'Tahap 04 · Pembentukan Struktur',
    facilityAnchor: '/facilities/#section_bending',
    summary:
      'Penekukan pelat presisi untuk membentuk bodi Bain Marie, dinding bak tembakau, saluran ducting, dan lipatan penguat struktural tanpa retak sudut.',
    specNote: 'Sudut tekukan seragam mendukung kerapian perakitan dan kekakuan rangka.',
    illustrationLabel: 'Ilustrasi konsep dengan AI / diagram teknis Bending Press Brake (bukan foto aset mesin pabrik MPE).',
    localImageSlot: '/assets/img/ilustrasi-bending.png',
  },
  {
    id: 'welding',
    shortLabel: 'Las TIG',
    name: 'Welding TIG Argon & MIG',
    stage: 'Tahap 05 · Penyambungan Food Grade',
    facilityAnchor: '/facilities/#section_welding',
    summary:
      'Pengelasan TIG/Argon untuk sambungan rapat peralatan dapur food grade dan MIG struktural untuk rangka mesin industri, dilanjutkan pemolesan halus.',
    specNote: 'Sambungan diperiksa kerapatan dan kelurusannya sebelum tahap finishing.',
    illustrationLabel: 'Ilustrasi konsep dengan AI / diagram teknis Welding TIG Argon (bukan foto aset mesin pabrik MPE).',
    localImageSlot: '/assets/img/ilustrasi-welding-tig.png',
  },
];

// Ringkasan 10 fasilitas dengan jangkar lama untuk rujukan beranda & halaman /facilities/
export const FACILITY_ANCHORS = [
  { code: '01', anchor: 'section_designengineering', name: 'Design Engineering', stage: 'Rekayasa' },
  { code: '02', anchor: 'section_lasercutting', name: 'Laser Cutting', stage: 'Pemotongan' },
  { code: '03', anchor: 'section_punchingnibbling', name: 'Punching / Nibbling', stage: 'Pemotongan' },
  { code: '04', anchor: 'section_bending', name: 'Bending', stage: 'Pembentukan' },
  { code: '05', anchor: 'section_welding', name: 'Welding', stage: 'Penyambungan' },
  { code: '06', anchor: 'section_finishingpolish', name: 'Finishing / Polish', stage: 'Permukaan' },
  { code: '07', anchor: 'section_painting', name: 'Painting / Coating', stage: 'Permukaan' },
  { code: '08', anchor: 'section_assembling', name: 'Assembling', stage: 'Perakitan' },
  { code: '09', anchor: 'section_qualitycontrol', name: 'Quality Control', stage: 'Inspeksi' },
  { code: '10', anchor: 'section_installationonsite', name: 'Installation Onsite', stage: 'Serah Terima' },
];

export function buildConfiguratorUrl(productId = 'bain-marie') {
  const safeId = encodeURIComponent(String(productId || 'bain-marie'));
  return `${SITE_CONFIG.routes.konfigurator}?produk=${safeId}`;
}
