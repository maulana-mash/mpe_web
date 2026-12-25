// Generator JSON-LD Terstruktur Faktual (Fase F7)
// Bebas rating fiktif, bebas testimoni palsu, bebas klaim sertifikasi tanpa bukti.

export function buildLocalBusinessJsonLd(siteOrigin = 'https://mentaripagiengineering.com') {
  const origin = siteOrigin.replace(/\/$/, '');
  return {
    '@context': 'https://schema.org',
    '@type': 'LocalBusiness',
    name: 'CV. Mentari Pagi Engineering',
    url: `${origin}/`,
    logo: `${origin}/assets/img/logo-mpe-new.png`,
    foundingDate: '1995-09-04',
    telephone: '+62-31-8537334',
    email: 'ahmadimp@yahoo.co.id',
    address: {
      '@type': 'PostalAddress',
      streetAddress: 'Jl. Teuku Umar No. 1, Medaeng, Waru',
      addressLocality: 'Sidoarjo',
      addressRegion: 'Jawa Timur',
      postalCode: '61256',
      addressCountry: 'ID',
    },
  };
}

export function buildProductJsonLd(product, siteOrigin = 'https://mentaripagiengineering.com') {
  const origin = siteOrigin.replace(/\/$/, '');
  return {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.name,
    category: product.category,
    description: product.shortDesc,
    brand: {
      '@type': 'Organization',
      name: 'CV. Mentari Pagi Engineering',
    },
    url: `${origin}/products/${product.slug}/`,
  };
}
