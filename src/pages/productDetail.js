import { FINISHES, MATERIALS, getProductById } from '../data/products.js';
import { renderParametricBlueprint } from '../components/parametricBlueprint.js';
import { bindSiteHeaderEvents } from '../components/siteShell.js';

bindSiteHeaderEvents();

const host = document.getElementById('detail-blueprint-stage');
const productId = document.body.dataset.productId;

if (host && productId) {
  const product = getProductById(productId);
  const mat = MATERIALS[product.defaultMaterial];
  const fin = FINISHES[product.defaultFinish];

  host.innerHTML = renderParametricBlueprint({
    product,
    lengthMm: product.defaults.length,
    widthMm: product.defaults.width,
    heightMm: product.defaults.height,
    thicknessMm: product.defaultThickness,
    materialShortName: `${mat.shortName} · ${fin.shortName}`,
    compact: false,
  });
}
