<p align="center">
  <a href="https://mentaripagiengineering.com/">
    <img src="public/assets/img/logo-mpe-new.png" alt="Logo CV. Mentari Pagi Engineering" width="160" />
  </a>
</p>

<h1 align="center">Website CV. Mentari Pagi Engineering</h1>

<p align="center">
  <strong>Portal Multi-Page &amp; Konfigurator 3D Fabrikasi Baja dan Stainless Steel</strong><br />
  Arsitektur Vite 6 Multi-Page Application (MPA) dengan pratinjau 3D PBR Three.js, Blueprint 2D parametrik, simulasi estimasi berbasis kurs USD dan termin compounding, serta fondasi backend PHP ≥ 8.1 untuk produksi Hostinger.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Arsitektur-Vite%206%20MPA-18181b?style=for-the-badge&labelColor=333333" alt="Vite 6 MPA" />
  <img src="https://img.shields.io/badge/3D%20Preview-Three.js%200.188-18181b?style=for-the-badge&labelColor=333333" alt="Three.js 0.188" />
  <img src="https://img.shields.io/badge/Backend-PHP%20%E2%89%A5%208.1-18181b?style=for-the-badge&labelColor=333333" alt="PHP >= 8.1" />
  <img src="https://img.shields.io/badge/Deploy-Vercel%20%7C%20Hostinger-b45309?style=for-the-badge&labelColor=333333" alt="Deploy Vercel dan Hostinger" />
</p>

<p align="center">
  <a href="#pratinjau-antarmuka">Pratinjau</a> &bull;
  <a href="#fitur-utama">Fitur Utama</a> &bull;
  <a href="#arsitektur--tech-stack">Arsitektur</a> &bull;
  <a href="#cara-menjalankan-lokal">Menjalankan Lokal</a> &bull;
  <a href="#deployment">Deployment</a> &bull;
  <a href="#pengujian--audit-rilis">Pengujian</a>
</p>

---

## Pratinjau Antarmuka

<p align="center">
  <img src="docs/images/beranda-desktop.png" alt="Beranda Hybrid Dynamic CV. Mentari Pagi Engineering" width="840" />
</p>

<details>
<summary>Lihat tangkapan layar lainnya (Konfigurator 3D, Validasi Ukuran, Detail Produk, Fasilitas, dan Mobile)</summary>

| Konfigurator 3D & Estimasi (Desktop 1366 px) | Validasi Non-Clamping `9.999 mm` |
| :---: | :---: |
| ![Konfigurator 3D Desktop](docs/images/konfigurator-desktop.png) | ![Validasi Non-Clamping 9999 mm](docs/images/konfigurator-validasi-9999.png) |

| Detail Produk & Blueprint 2D | 10 Fasilitas Workshop |
| :---: | :---: |
| ![Detail Produk Bain Marie](docs/images/detail-produk-bain-marie.png) | ![Fasilitas Workshop](docs/images/fasilitas-workshop.png) |

| Beranda Mobile (390 × 844) | Konfigurator Mobile (390 × 844) |
| :---: | :---: |
| <img src="docs/images/beranda-mobile.png" width="240" alt="Beranda Mobile" /> | <img src="docs/images/konfigurator-mobile.png" width="240" alt="Konfigurator Mobile" /> |

</details>

---

## Tentang Proyek

Repositori ini berisi implementasi pembaruan situs resmi **CV. Mentari Pagi Engineering** (Est. 4 September 1995, Jl. Teuku Umar No. 1, Medaeng, Waru, Sidoarjo, Jawa Timur 61256). Fokus utamanya adalah menghadirkan pengalaman katalog dan permintaan penawaran B2B yang jujur, cepat, dan mudah dipelihara pada shared hosting Apache/PHP maupun preview statis Vercel.

---

## Fitur Utama

1. **Beranda Konsep C (Hybrid Dynamic):**
   - Tiga tab pilihan manual tanpa putaran otomatis: **Produk 3D** (pratinjau Bain Marie, Bak Urai, Blade Custom, Drinking Outlet), **Proses Fabrikasi** (Laser Cutting, Tekuk Pelat, Las TIG), dan **Proyek** (status jujur menunggu arsip foto terverifikasi).
   - Transisi tab berbasis CSS modern dengan fallback penuh, serta tampilan non-JS dan fallback poster SVG saat WebGL tidak tersedia (0 `console.error`).
2. **Katalog 6 Produk & Halaman Detail Mandiri:**
   - Rute statis terindeks penuh: `/products/`, `/products/bain-marie/`, `/products/bak-urai-tembakau/`, `/products/blade-custom/`, `/products/custom-machine/`, `/products/drinking-outlet/`, dan `/products/ducting/`.
   - Setiap halaman dilengkapi Blueprint 2D dengan siluet pembanding skala manusia `1,7 m`, tabel spesifikasi teknis, dan tautan langsung ke konfigurator produk terkait.
3. **Konfigurator 3D PBR & Blueprint 2D Tersinkronisasi:**
   - Satu sumber logika (`src/core/specEngine.js`) menyamakan jumlah komponen antara tampilan 3D Three.js, Blueprint 2D, dan daftar BOM (misalnya `4 slot` GN Pan pada Bain Marie `1.600 mm` dan `5 unit` pada Drinking Outlet `1.800 mm`).
   - Validasi ukuran *non-clamping*: input di luar batas standar (contoh: `9.999 mm`) tidak diubah paksa dan otomatis mengarahkan pengguna ke jalur **Konsultasi Khusus**.
   - Pembaruan non-geometri (jumlah unit, kota tujuan, termin pembayaran) tidak membangun ulang mesh 3D (`geometryKey` tetap).
4. **Simulasi Harga USD, Termin Compounding, & Ongkir Volumetrik:**
   - Estimasi harga berbasis kurs USD/IDR, finishing permukaan (`Hairline #4`, `Mirror #8`, `Satin Matte`, dsb.), dan rumus compounding `A = P(1 + r/n)^(n × t)`.
   - Perhitungan ongkir volumetrik membedakan pengiriman satuan dan borongan (1 unit vs 100 unit) serta mencegah masuknya ongkir ganda ke total akhir.
5. **10 Fasilitas Workshop & Jangkar URL Lama:**
   - Seluruh jangkar lama `#section_designengineering` hingga `#section_installationonsite` tetap dipertahankan dengan pelabelan transparan pada ilustrasi konsep AI.
6. **Keamanan & Isolasi Logika Privat Server:**
   - Berkas perhitungan biaya, margin, autentikasi admin *default-deny*, kalkulator ongkir server, penyimpanan inquiry, dan contoh katalog Shopee berada di `server_private/` (di luar `public/` dan `dist/`).
   - Data contoh di repositori ini bersifat **sintetis untuk uji lokal** (`isProductionApproved: false`) dan tidak mengandung kredensial produksi.
7. **SEO & Optimasi Bundle:**
   - Otomatis menghasilkan `robots.txt` (memblokir `/admin/` dan `/api/`), `sitemap.xml`, tag `<link rel="canonical">` absolut pada setiap halaman HTML, serta *code splitting* chunk `three-vendor`.

---

## Arsitektur & Tech Stack

```mermaid
flowchart LR
  User["Pengunjung Browser"] --> Frontend["Vite 6 MPA (15 halaman HTML)"]
  Frontend --> Core["specEngine + pricing + shipping + quoteSubmit"]
  Frontend --> Visual["Three.js PBR + Blueprint 2D SVG"]
  Frontend --> API["Proxy Endpoint /api/*.php (Hostinger)"]
  API --> Private["server_private/ (Di luar public_html)"]
```

- **Frontend:** HTML5 semantik, JavaScript ES Modules, CSS modular (`@view-transition`, container queries, validasi `:user-invalid`)
- **Build Tool:** Vite 6 (`^6.0.0`) Multi-Page Application
- **Visualisasi 3D:** Three.js (`^0.188.0`) dengan preflight check WebGL
- **Backend Produksi (Hostinger):** PHP ≥ 8.1 (`public/api/*.php` + logika privat `server_private/`)
- **Pengujian:** Node.js native test runner (`node --test`), skrip audit rilis (`scripts/release-audit.mjs`), serta skrip uji PHP (`tests/php/`)

---

## Struktur Direktori

```text
.
├── index.html                  # Beranda Hybrid Dynamic (Konsep C)
├── 404.html                    # Halaman tidak ditemukan
├── admin/                      # Antarmuka panel admin (noindex, butuh backend PHP)
├── konfigurator/               # Konfigurator 3D PBR, Blueprint 2D & simulasi estimasi
├── products/                   # Katalog & 6 halaman detail produk mandiri
├── facilities/                 # 10 fasilitas workshop dengan accordion & jangkar lama
├── proyek/                     # Halaman arsip proyek
├── tentang-kami/               # Profil CV. Mentari Pagi Engineering (Est. 1995)
├── kontak/                     # Informasi kontak, telepon kantor & tautan WA
├── src/
│   ├── config/site.js          # Metadata publik & peta rute MPA
│   ├── core/                   # specEngine, pricing, shipping, quoteSubmit, seoSchema
│   ├── components/             # siteShell, viewer3d, parametricBlueprint, icons
│   ├── pages/                  # Logika halaman MPA
│   ├── data/products.js        # Data spesifikasi 6 produk & 10 fasilitas
│   └── styles/                 # CSS modular per area halaman
├── public/
│   ├── .htaccess               # Aturan Apache, cache & header keamanan Hostinger
│   ├── assets/img/             # Logo resmi lokal & ilustrasi konsep proses
│   └── api/                    # Endpoint PHP & contoh konfigurasi config.example.php
├── server_private/             # Engine harga/ongkir/auth/store (DI LUAR public/ & dist/)
├── scripts/release-audit.mjs   # Audit kebersihan dist/ sebelum rilis
├── tests/                      # 9 berkas tes Node (25 pengujian) + 3 skrip tes PHP
├── docs/                       # Checklist rilis, rencana rollback, backlog & screenshot
├── vercel.json                 # Konfigurasi deployment statis Vite MPA ke Vercel
├── vite.config.js              # Konfigurasi build MPA, canonical, robots.txt & sitemap.xml
└── package.json
```

---

## Cara Menjalankan Lokal

### Prasyarat
- **Node.js** versi terbaru yang mendukung `node --test` (diuji pada Node `v24.24.0` dan npm `11.21.3`).
- *(Opsional untuk uji endpoint server)* **PHP ≥ 8.1** dengan ekstensi `cURL` dan `mbstring`.

### Instalasi & Server Pengembangan
```bash
git clone https://github.com/maulana-mash/mpe_web.git
cd mpe_web
npm install
npm run dev
```
Akses aplikasi di `http://localhost:5173/`.

### Build Produksi & Pratinjau Lokal
```bash
npm run build
npm run preview
```
Pratinjau hasil build tersedia di `http://localhost:4173/`.

---

## Konfigurasi

Salin `.env.example` menjadi `.env` jika perlu menyesuaikan endpoint frontend saat build:

| Variabel | Default | Keterangan |
| :--- | :--- | :--- |
| `VITE_SHOPEE_STORE_URL` | *(kosong)* | URL toko Shopee resmi MPE untuk ukuran standar |
| `VITE_RESERVATION_API_URL` | `/api/reserve.php` | Endpoint pengiriman permintaan penawaran |
| `VITE_SHIPPING_API_URL` | `/api/shipping.php` | Endpoint proxy kalkulator ongkir |

**Penting:** Jangan pernah menyimpan API key KiriminAja, kredensial admin, atau rumus margin produksi di berkas `.env` frontend. Simpan hanya di sisi server (`public/api/config.php` dan `server_private/` di luar `public_html`).

---

## Deployment

### 1. Deploy Cepat ke Vercel (Frontend Statis MPA)
Repositori ini sudah dilengkapi [vercel.json](vercel.json) agar bisa langsung dihubungkan dari dashboard Vercel:
1. Buka **Vercel Dashboard** → **Add New Project** → impor repositori `maulana-mash/mpe_web`.
2. Vercel otomatis membaca konfigurasi:
   - **Framework Preset:** `Vite`
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
3. Klik **Deploy**.

> **Catatan Runtime Vercel:** Vercel menyajikan seluruh **15 halaman HTML MPA**, konfigurator 3D/2D, dan simulasi estimasi sisi klien secara penuh. Vercel hosting statis **tidak mengeksekusi berkas PHP** (`/api/*.php`). Untuk mengaktifkan endpoint harga server, ongkir live KiriminAja, penyimpanan penawaran, email, dan login admin secara nyata, deploy backend PHP ke Hostinger (atau layanan PHP terpisah).

### 2. Deploy Produksi ke Hostinger (Apache + PHP ≥ 8.1)
Panduan langkah demi langkah dan daftar periksa produksi tersedia di:
- [docs/RELEASE-CHECKLIST-HOSTINGER.md](docs/RELEASE-CHECKLIST-HOSTINGER.md)
- [docs/ROLLBACK-PLAN.md](docs/ROLLBACK-PLAN.md)
- [docs/BACKLOG-SUSULAN.md](docs/BACKLOG-SUSULAN.md)
- [DEPLOY-HOSTINGER.md](DEPLOY-HOSTINGER.md)

---

## Pengujian & Audit Rilis

```bash
# Menjalankan 25 pengujian unit Node lintas 9 berkas tes
npm test

# Membangun hasil produksi MPA ke dist/
npm run build

# Memeriksa dist/ dari berkas terlarang & kebocoran istilah internal
npm run audit:release
```

Pada lingkungan server staging yang memiliki PHP ≥ 8.1:
```bash
php tests/php/test_f4_pricing.php
php tests/php/test_f5_shipping.php
php tests/php/test_f6_reserve.php
php server_private/healthcheck_cli.php
```

---

## Catatan Operasional Sebelum Rilis Produksi

- Tiga berkas ilustrasi konsep AI di `public/assets/img/ilustrasi-*.png` berukuran total ±7,3 MB; disarankan dikonversi ke WebP/AVIF sebelum peluncuran produksi.
- Nomor WhatsApp langsung (`628...`) dan SKU toko Shopee resmi MPE masih menunggu konfirmasi pemilik (tautan konsultasi saat ini menggunakan tautan resmi terverifikasi `https://wa.link/v4kyf3`, terpisah dari telepon kantor `+62 31 8537334`).
- Seluruh nilai biaya dan margin pada `server_private/pricing_rules.example.php` adalah data uji sintetis lokal dan wajib dikalibrasi oleh pemilik sebelum produksi.

---

## Lisensi & Hak Cipta

Hak cipta kode dan identitas merek **© CV. Mentari Pagi Engineering**. Repositori ini bersifat privat untuk kepentingan perusahaan dan pengembangan internal (tidak menggunakan lisensi open-source publik kecuali ditentukan lain oleh pemilik).
