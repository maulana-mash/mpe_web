import { SITE_CONFIG } from '../config/site.js';
import { icon } from './icons.js';

/**
 * Fallback monogram SVG yang mempertahankan warna identitas asli MPE (merah, hijau, biru baja)
 * bila aset logo lokal PNG belum tersedia atau gagal dimuat.
 */
export function renderMpeFallbackMark() {
  return `
    <svg class="mpe-logo-fallback-svg" viewBox="0 0 42 42" width="42" height="42" aria-hidden="true" focusable="false">
      <rect x="1" y="1" width="40" height="40" rx="6" fill="#ffffff" stroke="#d5dde5" stroke-width="1.5" />
      <path d="M8 29V13h5l4.2 8.2L21.4 13H26v16h-3.6v-9.8L18.4 27h-2.4l-4-7.8V29H8z" fill="#0f394c" />
      <rect x="28.5" y="13" width="5.5" height="7" rx="1" fill="#c9332b" />
      <rect x="28.5" y="22" width="5.5" height="7" rx="1" fill="#1c7c4a" />
    </svg>
  `;
}

export function renderSiteHeader({ activeNav = '', showRateChip = false } = {}) {
  const navLinksHtml = SITE_CONFIG.navItems
    .map((item) => {
      const isCurrent = item.id === activeNav;
      return `<a href="${item.href}"${isCurrent ? ' aria-current="page" class="is-active"' : ''}>${item.label}</a>`;
    })
    .join('');

  return `
    <header class="site-header">
      <div class="container header-inner">
        <a href="${SITE_CONFIG.routes.home}" class="brand-lockup" aria-label="${SITE_CONFIG.brand.name}, Beranda">
          <span class="mpe-logo-box">
            <img
              src="${SITE_CONFIG.assets.logo}"
              alt="${SITE_CONFIG.assets.logoAlt}"
              width="42"
              height="42"
              decoding="async"
              fetchpriority="high"
              class="mpe-logo-img"
            />
            <span class="mpe-logo-fallback is-hidden">${renderMpeFallbackMark()}</span>
          </span>
          <span class="brand-text">
            <strong>${SITE_CONFIG.brand.shortName}</strong>
            <span>Steel Custom Fabrication · Est. ${SITE_CONFIG.brand.established}</span>
          </span>
        </a>

        <nav class="site-nav" aria-label="Navigasi utama">
          ${navLinksHtml}
        </nav>

        <div class="header-actions">
          ${showRateChip ? '<div id="header-rate-chip" class="rate-chip tabular"></div>' : ''}
          <a
            href="${SITE_CONFIG.brand.whatsappLink}"
            target="_blank"
            rel="noopener noreferrer"
            class="btn btn-primary header-wa-btn"
          >
            ${icon('phone-call', 'icon icon-sm')}
            <span>Konsultasi WA</span>
          </a>
          <button
            type="button"
            id="mobile-menu-btn"
            class="mobile-menu-btn"
            aria-label="Buka menu navigasi"
            aria-expanded="false"
            aria-controls="mobile-nav"
          >
            ${icon('menu', 'icon icon-lg')}
          </button>
        </div>
      </div>

      <nav id="mobile-nav" class="mobile-nav" aria-label="Navigasi mobile">
        <a href="${SITE_CONFIG.routes.home}"${activeNav === 'home' ? ' aria-current="page"' : ''}>Beranda</a>
        ${navLinksHtml}
        <a href="${SITE_CONFIG.routes.konfigurator}"${activeNav === 'konfigurator' ? ' aria-current="page"' : ''}>Konfigurator & Estimasi</a>
        <a
          href="${SITE_CONFIG.brand.whatsappLink}"
          target="_blank"
          rel="noopener noreferrer"
          class="btn btn-primary mobile-nav-wa"
        >
          ${icon('phone-call', 'icon icon-sm')}
          <span>Konsultasi WA (Tautan Resmi)</span>
        </a>
      </nav>
    </header>
  `;
}

export function renderSiteFooter() {
  return `
    <footer class="site-footer">
      <div class="container">
        <div class="footer-grid">
          <div>
            <h3>${SITE_CONFIG.brand.name}</h3>
            <p class="footer-desc">
              Fabrikasi baja dan stainless steel custom di Waru, Sidoarjo sejak ${SITE_CONFIG.brand.establishedFull}.
              Melayani pengadaan satuan custom, borongan proyek industri, serta katalog produk standar.
            </p>
          </div>
          <div>
            <h3>Halaman Publik</h3>
            <ul class="footer-links">
              <li><a href="${SITE_CONFIG.routes.home}">Beranda</a></li>
              <li><a href="${SITE_CONFIG.routes.products}">Katalog 6 Produk</a></li>
              <li><a href="${SITE_CONFIG.routes.konfigurator}">Konfigurator 3D & Estimasi</a></li>
              <li><a href="${SITE_CONFIG.routes.facilities}">10 Fasilitas Workshop</a></li>
              <li><a href="${SITE_CONFIG.routes.projects}">Proyek</a></li>
              <li><a href="${SITE_CONFIG.routes.about}">Tentang Kami</a></li>
              <li><a href="${SITE_CONFIG.routes.contact}">Kontak</a></li>
            </ul>
          </div>
          <div>
            <h3>Kontak Workshop</h3>
            <ul class="footer-links">
              <li>${SITE_CONFIG.brand.address}</li>
              <li>Telepon Kantor: <a href="${SITE_CONFIG.brand.phoneHref}">${SITE_CONFIG.brand.phoneDisplay}</a></li>
              <li>Email: <a href="${SITE_CONFIG.brand.emailHref}">${SITE_CONFIG.brand.email}</a></li>
              <li>
                <a href="${SITE_CONFIG.brand.whatsappLink}" target="_blank" rel="noopener noreferrer">
                  Konsultasi WA (Tautan Resmi)
                </a>
              </li>
            </ul>
          </div>
        </div>
        <div class="footer-bottom">
          <span>© ${new Date().getFullYear()} ${SITE_CONFIG.brand.name}. Seluruh hak cipta dilindungi.</span>
          <span>Steel Custom Fabrication · Medaeng, Waru, Sidoarjo</span>
        </div>
      </div>
    </footer>
  `;
}

let headerEventsBound = false;

export function bindSiteHeaderEvents() {
  // Fallback logo MPE otomatis jika aset PNG lokal belum ada atau gagal dimuat
  document.querySelectorAll('.mpe-logo-img').forEach((img) => {
    const showFallback = () => {
      img.classList.add('is-hidden');
      const fallback = img.parentElement?.querySelector('.mpe-logo-fallback');
      fallback?.classList.remove('is-hidden');
    };
    if (img.complete && img.naturalWidth === 0) {
      showFallback();
    } else {
      img.addEventListener('error', showFallback, { once: true });
    }
  });

  if (headerEventsBound) return;
  headerEventsBound = true;

  const menuBtn = document.getElementById('mobile-menu-btn');
  const mobileNav = document.getElementById('mobile-nav');
  if (!menuBtn || !mobileNav) return;

  const setOpen = (isOpen, { restoreFocus = false } = {}) => {
    mobileNav.classList.toggle('is-open', isOpen);
    menuBtn.setAttribute('aria-expanded', String(isOpen));
    menuBtn.setAttribute('aria-label', isOpen ? 'Tutup menu navigasi' : 'Buka menu navigasi');
    menuBtn.innerHTML = icon(isOpen ? 'x' : 'menu', 'icon icon-lg');
    if (!isOpen && restoreFocus) {
      menuBtn.focus();
    }
  };

  menuBtn.addEventListener('click', () => {
    const currentlyOpen = mobileNav.classList.contains('is-open');
    setOpen(!currentlyOpen);
  });

  mobileNav.addEventListener('click', (e) => {
    if (e.target.closest('a')) {
      setOpen(false);
    }
  });

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && mobileNav.classList.contains('is-open')) {
      setOpen(false, { restoreFocus: true });
    }
  });
}
