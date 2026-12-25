# DESIGN.md: CV. Mentari Pagi Engineering

## Identitas & Arah Visual
- **Nama Konsep:** Industrial Precision Light (Konsep 1, disetujui pengguna)
- **Audiens:** Tim procurement pabrik, kontraktor teknik, manajemen dapur komersial/hotel, dan pembeli grosir/borongan industri.
- **Dial:** `ENERGY 2 / RHYTHM 2 / MOTION 1`
- **Design Read:** Katalog teknik dan konfigurator borongan B2B/B2C untuk pembeli peralatan baja industri, dengan bahasa visual katalog manufaktur terang yang presisi, dial `ENERGY 2 / RHYTHM 2 / MOTION 1`.
- **Prinsip Utama:** Katalog teknik fabrikasi baja yang bersih, presisi, dan terukur, menonjolkan produk 3D PBR chrome/stainless serta kalkulasi angka tanpa dekorasi berlebihan.

## Palet Warna (Maks 3 Warna Inti + 1 Aksen)
| Peran | Token | Hex | Alasan Pemakaian |
| :--- | :--- | :--- | :--- |
| Latar Utama | `--bg` | `#F4F6F8` | Kanvas terang bernuansa baja halus untuk keterbacaan tabel dan blueprint |
| Permukaan Kartu | `--surface` | `#FFFFFF` | Kontras bersih memisahkan panel konfigurator dari latar halaman |
| Teks Utama | `--ink` | `#131C24` | Kontras tinggi (>= 14:1 di atas putih) untuk spesifikasi teknis |
| Primer Brand | `--primary` | `#0F394C` | Biru baja industri khas Mentari Pagi Engineering untuk aksi borongan utama |
| Aksen Utama | `--accent` | `#C94E16` | Oranye las presisi, dipakai terbatas pada titik fokus CTA dan garis dimensi |
| Jalur Grosir Shopee | `--shopee` | `#C23D18` | Pembeda fungsional khusus jalur grosir Shopee agar tidak tertukar dengan borongan web |

## Tipografi
- **Sans Utama:** `'Plus Jakarta Sans', 'Segoe UI', system-ui, sans-serif`, dipilih karena struktur geometrisnya bersih dan mudah dipindai pada tabel spesifikasi teknik maupun judul halaman.
- **Monospace Teknis:** `'IBM Plex Mono', 'Cascadia Mono', 'Consolas', monospace` dengan `font-variant-numeric: tabular-nums` wajib pada seluruh angka dimensi `mm`, kurs USD, subtotal Rp, dan berat kg agar kolom angka selalu sejajar.
- **Aturan Judul & Bodi:** `text-wrap: balance` pada judul, lebar bacaan bodi dibatasi `max-width: 65ch`.

## Justifikasi Keputusan Visual (Purpose-Gate & R-31)
- **Header Solid Tanpa Blur (R-10):** `.site-header` memakai latar solid `#FFFFFF` dengan garis batas bawah 1px (tanpa `backdrop-filter: blur`) agar teks navigasi tetap tajam saat menggulir di atas kanvas 3D maupun tabel angka.
- **Transisi Vertikal Hero (R-01):** `.hero-section` memakai gradien vertikal sangat halus `#FFFFFF` ke `#F4F6F8` semata untuk memisahkan area pengantar paling atas secara organik menuju kanvas katalog di bawahnya tanpa warna mencolok.
- **Variasi Kartu Unggulan & Ritme RHYTHM 2 (R-14 & R-05):** Pada tampilan katalog penuh (`Semua Produk`), produk utama (*Bain Marie Custom*) ditampilkan sebagai kartu sorotan horizontal 2 kolom (`.product-card--featured`) agar hierarki produk terlaris langsung terlihat dan memutus keseragaman grid 3 kolom.
- **Elevasi Selektif (R-12):** Bayangan lembut berbasis biru baja (`--shadow-card`) hanya diterapkan pada kartu produk, panel konfigurator, dan panel spesifikasi hero untuk memisahkan kontainer kerja dari latar halaman.
- **Radius Konsentris (R-11):** `--radius-outer: 12px` untuk panel/kartu dan `--radius-inner: 6px` untuk tombol/input/stage agar sudut luar dan dalam sejajar secara matematis, tanpa bentuk kapsul seragam.
- **Ikonografi Teknis (R-04):** Seluruh ikon memakai SVG garis murni dari `@hairline/icons` yang relevan langsung dengan aksi (keranjang grosir, kalkulator, truk ongkir, penggaris dimensi, kotak 3D, lapis blueprint), tanpa emoji Unicode dan tanpa ikon dekoratif generik.
- **Gerakan Terukur MOTION 1 (R-19):** Hanya menggunakan transisi hover, active scale `0.97`, dan smooth scroll; berhenti total saat `prefers-reduced-motion: reduce`.

## Standar Preview 3D PBR & Finishing
- **Dual-View:** `3D Realistis (PBR)` sebagai default + toggle `Blueprint 2D` untuk pembacaan proyeksi datar dan fallback otomatis dengan banner informasi jika WebGL tidak tersedia.
- **Pencahayaan:** `RoomEnvironment` + `PMREMGenerator` + ACES Filmic Tone Mapping + *contact shadow* studio.
- **Finishing Permukaan:** Hairline Stainless (#4), Mirror Chrome (#8), Satin Matte (2B), Powder Coat Biru Baja, Powder Coat Charcoal, dan Hardened Machined Gunmetal.
