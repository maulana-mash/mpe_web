// Renderer SVG Blueprint Parametrik Otomatis (Fase F3: Single Source of Truth dari specEngine)
// Membaca jumlah komponen langsung dari specEngine.computeComponentList agar 2D dan 3D 100% identik (T04).

import { computeComponentList } from '../core/specEngine.js';

export function renderParametricBlueprint({
  product,
  lengthMm,
  widthMm,
  heightMm,
  thicknessMm,
  materialShortName,
  components = null,
  compact = false,
}) {
  const resolvedComponents =
    components ||
    computeComponentList({ product, lengthMm, widthMm, heightMm, thicknessMm });

  const vbW = compact ? 380 : 540;
  const vbH = compact ? 230 : 320;
  const isSmall = product.scaleRef === 'ruler';

  const refHeightMm = isSmall ? 80 : 1700;
  const maxVisualH = Math.max(heightMm, isSmall ? Math.max(widthMm, 120) : refHeightMm);
  const maxVisualW = lengthMm + widthMm * 0.42 + (isSmall ? 180 : 760);

  const availW = vbW - (compact ? 74 : 112);
  const availH = vbH - (compact ? 68 : 96);

  const scale = Math.min(availW / Math.max(maxVisualW, 1), availH / Math.max(maxVisualH, 1));

  const drawL = clamp(lengthMm * scale, compact ? 62 : 95, availW * 0.68);
  const drawH = clamp(
    (isSmall ? widthMm : heightMm) * scale,
    compact ? 26 : 36,
    availH * 0.78,
  );
  const depthX = clamp(widthMm * scale * 0.34, compact ? 14 : 20, compact ? 52 : 76);
  const depthY = depthX * 0.44;

  const groundY = vbH - (compact ? 34 : 46);
  const startX = compact ? 42 : 64;
  const topY = groundY - drawH;

  const shapeSvg = buildGeometrySvg({
    geometry: product.geometry,
    x: startX,
    y: topY,
    w: drawL,
    h: drawH,
    dx: depthX,
    dy: depthY,
    components: resolvedComponents,
  });

  const refX = startX + drawL + depthX + (compact ? 24 : 38);
  const refSvg = isSmall
    ? buildRulerReferenceSvg(
        startX,
        groundY + (compact ? 16 : 22),
        Math.min(drawL, 120),
        Math.round(Math.min(drawL, 120) / Math.max(scale, 0.001)),
      )
    : buildHumanReferenceSvg(refX, groundY, clamp(1700 * scale, compact ? 58 : 84, availH * 0.84), compact);

  const dimBottomY = groundY + (compact ? 15 : 21);
  const dimLeftX = startX - (compact ? 18 : 24);
  const primaryVertLabel = isSmall ? `L ${widthMm} mm` : `T ${heightMm} mm`;
  const depthLabel = isSmall ? `t ${Math.max(thicknessMm, heightMm)} mm` : `L ${widthMm} mm`;

  return `
    <svg class="blueprint-svg" viewBox="0 0 ${vbW} ${vbH}" role="img" aria-label="Preview ukuran teknik ${product.name} ${lengthMm} kali ${widthMm} kali ${heightMm} milimeter">
      <defs>
        <marker id="bp-arrow" viewBox="0 0 8 8" refX="4" refY="4" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
          <path d="M 1 2 L 7 4 L 1 6 z" fill="currentColor" />
        </marker>
      </defs>

      <line x1="16" y1="${groundY}" x2="${vbW - 16}" y2="${groundY}" class="bp-ground" />
      <g class="bp-product">${shapeSvg}</g>
      <g class="bp-reference">${refSvg}</g>

      <g class="bp-dim">
        <line x1="${startX}" y1="${groundY + 4}" x2="${startX}" y2="${dimBottomY + 4}" class="bp-ext" />
        <line x1="${startX + drawL}" y1="${groundY + 4}" x2="${startX + drawL}" y2="${dimBottomY + 4}" class="bp-ext" />
        <line x1="${startX + 3}" y1="${dimBottomY}" x2="${startX + drawL - 3}" y2="${dimBottomY}" class="bp-dim-line" marker-start="url(#bp-arrow)" marker-end="url(#bp-arrow)" />
        <text x="${startX + drawL / 2}" y="${dimBottomY - 4}" text-anchor="middle" class="bp-label">P ${lengthMm} mm</text>
      </g>

      <g class="bp-dim">
        <line x1="${startX - 4}" y1="${topY}" x2="${dimLeftX - 4}" y2="${topY}" class="bp-ext" />
        <line x1="${startX - 4}" y1="${groundY}" x2="${dimLeftX - 4}" y2="${groundY}" class="bp-ext" />
        <line x1="${dimLeftX}" y1="${topY + 3}" x2="${dimLeftX}" y2="${groundY - 3}" class="bp-dim-line" marker-start="url(#bp-arrow)" marker-end="url(#bp-arrow)" />
        <text x="${dimLeftX - 6}" y="${topY + drawH / 2}" text-anchor="middle" transform="rotate(-90 ${dimLeftX - 6} ${topY + drawH / 2})" class="bp-label">${primaryVertLabel}</text>
      </g>

      <g class="bp-dim">
        <line x1="${startX + drawL + 2}" y1="${topY - 6}" x2="${startX + drawL + depthX + 2}" y2="${topY - depthY - 6}" class="bp-dim-line" />
        <text x="${startX + drawL + depthX * 0.5 + 8}" y="${topY - depthY - 10}" class="bp-label">${depthLabel}</text>
      </g>

      <g class="bp-title-block">
        <text x="${vbW - 14}" y="20" text-anchor="end" class="bp-meta-strong">${product.name.toUpperCase()}</text>
        <text x="${vbW - 14}" y="35" text-anchor="end" class="bp-meta">${materialShortName} · Pelat ${thicknessMm} mm</text>
      </g>
    </svg>
  `;
}

function buildGeometrySvg({ geometry, x, y, w, h, dx, dy, components }) {
  const topFace = `M ${x} ${y} L ${x + dx} ${y - dy} L ${x + w + dx} ${y - dy} L ${x + w} ${y} Z`;
  const sideFace = `M ${x + w} ${y} L ${x + w + dx} ${y - dy} L ${x + w + dx} ${y + h - dy} L ${x + w} ${y + h} Z`;

  if (geometry === 'open-box') {
    const bodyH = h * 0.42;
    const shelfY = y + h * 0.78;
    const panCount = components.panCount || 4;
    const panPad = w * 0.07;
    const panGap = 4;
    const panW = (w - panPad * 2 - panGap * (panCount - 1)) / panCount;
    let pans = '';
    for (let i = 0; i < panCount; i++) {
      const px = x + panPad + i * (panW + panGap);
      pans += `<path data-bp-component="gn-pan" d="M ${px} ${y - 2} L ${px + dx * 0.65} ${y - dy * 0.65 - 2} L ${px + panW + dx * 0.65} ${y - dy * 0.65 - 2} L ${px + panW} ${y - 2} Z" class="bp-accent-fill" />`;
    }
    return `
      <path d="${topFace}" class="bp-face-top" />
      ${pans}
      <path d="M ${x + w} ${y} L ${x + w + dx} ${y - dy} L ${x + w + dx} ${y + bodyH - dy} L ${x + w} ${y + bodyH} Z" class="bp-face-side" />
      <rect x="${x}" y="${y}" width="${w}" height="${bodyH}" class="bp-face-front" />
      <line x1="${x + 7}" y1="${y + bodyH}" x2="${x + 7}" y2="${y + h}" class="bp-leg" />
      <line x1="${x + w - 7}" y1="${y + bodyH}" x2="${x + w - 7}" y2="${y + h}" class="bp-leg" />
      <line x1="${x + w + dx - 7}" y1="${y + bodyH - dy}" x2="${x + w + dx - 7}" y2="${y + h - dy}" class="bp-leg" />
      <line x1="${x + 7}" y1="${shelfY}" x2="${x + w - 7}" y2="${shelfY}" class="bp-detail" />
    `;
  }

  if (geometry === 'outlet-station') {
    const basinY = y + h * 0.42;
    const tapCount = components.tapCount || 3;
    let taps = '';
    for (let i = 0; i < tapCount; i++) {
      const tx = x + (w / (tapCount + 1)) * (i + 1);
      taps += `<circle data-bp-component="tap" cx="${tx}" cy="${basinY - 12}" r="3.5" class="bp-accent-fill" /><line x1="${tx}" y1="${basinY - 8}" x2="${tx}" y2="${basinY - 2}" class="bp-detail" />`;
    }
    return `
      <path d="${topFace}" class="bp-face-top" />
      <path d="${sideFace}" class="bp-face-side" />
      <rect x="${x}" y="${y}" width="${w}" height="${h}" class="bp-face-front" />
      <line x1="${x + 6}" y1="${basinY}" x2="${x + w - 6}" y2="${basinY}" class="bp-detail" />
      ${taps}
    `;
  }

  if (geometry === 'trough-bin') {
    const binH = h * 0.72;
    const casterCount = components.casterCount || 4;
    let wheels = '';
    const wheelR = 6;
    for (let i = 0; i < Math.min(casterCount / 2, 3); i++) {
      const cx = x + 12 + (i * (w - 24)) / Math.max(1, casterCount / 2 - 1);
      wheels += `<circle data-bp-component="caster" cx="${cx}" cy="${y + h - wheelR}" r="${wheelR}" class="bp-hole" />`;
    }
    return `
      <path d="${topFace}" class="bp-face-top" />
      <path d="M ${x + w} ${y} L ${x + w + dx} ${y - dy} L ${x + w + dx} ${y + binH - dy} L ${x + w} ${y + binH} Z" class="bp-face-side" />
      <rect x="${x}" y="${y}" width="${w}" height="${binH}" class="bp-face-front" />
      <line x1="${x + 12}" y1="${y + binH}" x2="${x + 12}" y2="${y + h - 12}" class="bp-leg" />
      <line x1="${x + w - 12}" y1="${y + binH}" x2="${x + w - 12}" y2="${y + h - 12}" class="bp-leg" />
      ${wheels}
    `;
  }

  if (geometry === 'blade-plate') {
    const holeCount = components.holeCount || 3;
    let holes = '';
    for (let i = 0; i < holeCount; i++) {
      const hx = x + (w / (holeCount + 1)) * (i + 1);
      holes += `<circle data-bp-component="bolt-hole" cx="${hx}" cy="${y + h * 0.38}" r="4" class="bp-hole" />`;
    }
    return `
      <rect x="${x}" y="${y}" width="${w}" height="${h}" class="bp-face-front" />
      <line x1="${x}" y1="${y + h * 0.76}" x2="${x + w}" y2="${y + h * 0.76}" class="bp-dim-line" />
      ${holes}
    `;
  }

  if (geometry === 'duct-channel') {
    return `
      <path d="${topFace}" class="bp-face-top" />
      <path d="${sideFace}" class="bp-face-side" />
      <rect x="${x}" y="${y}" width="${w}" height="${h}" class="bp-face-front" />
      <rect x="${x - 4}" y="${y - 4}" width="6" height="${h + 8}" class="bp-accent-fill" />
      <rect x="${x + w - 2}" y="${y - 4}" width="6" height="${h + 8}" class="bp-accent-fill" />
    `;
  }

  return `
    <path d="${topFace}" class="bp-face-top" />
    <path d="${sideFace}" class="bp-face-side" />
    <rect x="${x}" y="${y}" width="${w}" height="${h}" class="bp-face-front" />
    <rect x="${x + w * 0.1}" y="${y + h * 0.16}" width="${w * 0.28}" height="${h * 0.36}" class="bp-accent-fill" />
  `;
}

function buildHumanReferenceSvg(cx, groundY, h, compact) {
  const headR = h * 0.08;
  const shoulderY = groundY - h * 0.76;
  const hipY = groundY - h * 0.44;
  return `
    <circle cx="${cx}" cy="${groundY - h + headR}" r="${headR}" class="bp-ref-shape" />
    <line x1="${cx}" y1="${groundY - h + headR * 2}" x2="${cx}" y2="${hipY}" class="bp-ref-line" />
    <line x1="${cx - headR * 1.4}" y1="${shoulderY}" x2="${cx + headR * 1.4}" y2="${shoulderY}" class="bp-ref-line" />
    <line x1="${cx}" y1="${hipY}" x2="${cx - headR}" y2="${groundY}" class="bp-ref-line" />
    <line x1="${cx}" y1="${hipY}" x2="${cx + headR}" y2="${groundY}" class="bp-ref-line" />
    ${compact ? '' : `<text x="${cx}" y="${groundY + 13}" text-anchor="middle" class="bp-ref-label">1,7 m</text>`}
  `;
}

function buildRulerReferenceSvg(x, y, pxLen, mmVal) {
  return `
    <line x1="${x}" y1="${y + 12}" x2="${x + pxLen}" y2="${y + 12}" class="bp-ref-line" />
    <text x="${x + pxLen + 6}" y="${y + 15}" class="bp-ref-label">Skala ~${mmVal} mm</text>
  `;
}

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}
