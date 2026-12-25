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
        <line x1="${startX + drawL + 2}" y1="${topY - 4}" x2="${startX + drawL + depthX + 2}" y2="${topY - depthY - 4}" class="bp-dim-line" />
        <text x="${startX + drawL + depthX * 0.45}" y="${topY - depthY - 12}" text-anchor="middle" class="bp-label">${depthLabel}</text>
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
    // Sesuai foto asli bain-marie/1.webp: kabinet stainless penuh + tutup GN pan + rel nampan + kaca sneeze guard miring
    const deckY = y + h * 0.36;
    const cabH = h - h * 0.36;
    const panCount = components.panCount || 4;
    const panPad = w * 0.06;
    const panGap = 3.5;
    const panW = (w - panPad * 2 - panGap * (panCount - 1)) / panCount;
    let pans = '';
    for (let i = 0; i < panCount; i++) {
      const px = x + panPad + i * (panW + panGap);
      pans += `<path data-bp-component="gn-pan" d="M ${px} ${deckY - 1} L ${px + dx * 0.68} ${deckY - dy * 0.68 - 1} L ${px + panW + dx * 0.68} ${deckY - dy * 0.68 - 1} L ${px + panW} ${deckY - 1} Z" class="bp-accent-fill" />`;
      pans += `<line x1="${px + panW * 0.36 + dx * 0.34}" y1="${deckY - dy * 0.34 - 1}" x2="${px + panW * 0.64 + dx * 0.34}" y2="${deckY - dy * 0.34 - 1}" class="bp-detail" />`;
    }
    const postTopY = y + h * 0.04;
    const deckTop = `M ${x} ${deckY} L ${x + dx} ${deckY - dy} L ${x + w + dx} ${deckY - dy} L ${x + w} ${deckY} Z`;
    const glassFront = `M ${x + 4} ${postTopY + 12} L ${x + w + 4} ${postTopY + 12} L ${x + w + dx * 0.52} ${postTopY - dy * 0.5} L ${x + dx * 0.52} ${postTopY - dy * 0.5} Z`;
    const railY1 = deckY + cabH * 0.14;
    const railY2 = deckY + cabH * 0.22;
    return `
      <path d="${deckTop}" class="bp-face-top" />
      ${pans}
      <path d="M ${x + w} ${deckY} L ${x + w + dx} ${deckY - dy} L ${x + w + dx} ${y + h - dy} L ${x + w} ${y + h} Z" class="bp-face-side" />
      <rect x="${x}" y="${deckY}" width="${w}" height="${cabH}" class="bp-face-front" />
      <rect x="${x + w * 0.08}" y="${deckY + cabH * 0.36}" width="${w * 0.22}" height="${cabH * 0.22}" rx="2" class="bp-detail" />
      <circle cx="${x + w * 0.14}" cy="${deckY + cabH * 0.47}" r="2.5" class="bp-hole" />
      <circle cx="${x + w * 0.23}" cy="${deckY + cabH * 0.47}" r="2.5" class="bp-accent-fill" />
      <line x1="${x - 2}" y1="${railY1}" x2="${x + w + 2}" y2="${railY1}" class="bp-detail" />
      <line x1="${x - 2}" y1="${railY2}" x2="${x + w + 2}" y2="${railY2}" class="bp-detail" />
      <line x1="${x + 10}" y1="${deckY}" x2="${x + dx * 0.52}" y2="${postTopY - dy * 0.4}" class="bp-leg" />
      <line x1="${x + w - 10}" y1="${deckY}" x2="${x + w + dx * 0.52 - 12}" y2="${postTopY - dy * 0.4}" class="bp-leg" />
      <path d="${glassFront}" fill="rgba(180,214,235,0.28)" stroke="#0f394c" stroke-width="1.2" stroke-dasharray="3 2" />
    `;
  }

  if (geometry === 'outlet-station') {
    // Sesuai foto asli drinking-outlet/2.webp: pipa manifold horizontal + mangkuk kerucut + keran bubbler melengkung
    const pipeY = y + h * 0.68;
    const pipeH = Math.max(11, h * 0.14);
    const tapCount = components.tapCount || 3;
    let bowls = '';
    for (let i = 0; i < tapCount; i++) {
      const tx = x + (w / (tapCount + 1)) * (i + 1);
      const bowlY = pipeY - h * 0.22;
      const bowlW = Math.min(28, (w / tapCount) * 0.56);
      bowls += `
        <line x1="${tx}" y1="${pipeY}" x2="${tx}" y2="${bowlY + 9}" class="bp-leg" />
        <polygon points="${tx - bowlW * 0.5},${bowlY} ${tx + bowlW * 0.5},${bowlY} ${tx + bowlW * 0.2},${bowlY + 11} ${tx - bowlW * 0.2},${bowlY + 11}" class="bp-face-front" />
        <path data-bp-component="tap" d="M ${tx + bowlW * 0.34} ${bowlY} L ${tx + bowlW * 0.34} ${bowlY - 12} Q ${tx + bowlW * 0.2} ${bowlY - 18} ${tx + bowlW * 0.06} ${bowlY - 10}" fill="none" stroke="#c24813" stroke-width="2" stroke-linecap="round" />
      `;
    }
    return `
      <rect x="${x}" y="${y + h * 0.18}" width="${w}" height="${h * 0.82}" rx="3" fill="rgba(220,231,239,0.22)" stroke="#c5d2de" stroke-dasharray="4 3" />
      <circle cx="${x + w * 0.18}" cy="${pipeY + pipeH * 0.5}" r="7" class="bp-hole" />
      <circle cx="${x + w * 0.82}" cy="${pipeY + pipeH * 0.5}" r="7" class="bp-hole" />
      <rect x="${x}" y="${pipeY}" width="${w}" height="${pipeH}" rx="${pipeH / 2}" class="bp-face-front" />
      <path d="M ${x + w - 4} ${pipeY} L ${x + w + dx * 0.4} ${pipeY - dy * 0.4} L ${x + w + dx * 0.4} ${pipeY + pipeH - dy * 0.4} L ${x + w - 4} ${pipeY + pipeH} Z" class="bp-face-side" />
      ${bowls}
    `;
  }

  if (geometry === 'trough-bin') {
    // Sesuai foto asli bak-urai-tembakau/2.webp & 1.webp: hopper corong bersayap miring + chute depan + rangka kotak terbuka beroda kastor
    const rimY = y + h * 0.22;
    const deckY = y + h * 0.52;
    const wheelR = 5.5;
    const legBot = y + h - wheelR * 2;
    const casterCount = components.casterCount || 4;
    let wheels = '';
    const perSide = Math.min(casterCount / 2, 3);
    for (let i = 0; i < perSide; i++) {
      const cx = x + 10 + (i * (w - 20)) / Math.max(1, perSide - 1);
      wheels += `<circle data-bp-component="caster" cx="${cx}" cy="${y + h - wheelR}" r="${wheelR}" class="bp-hole" />`;
      wheels += `<line x1="${cx}" y1="${deckY}" x2="${cx}" y2="${legBot}" class="bp-leg" />`;
    }
    const wingBack = `M ${x + dx * 0.2} ${rimY - dy * 0.8} L ${x + w + dx * 0.85} ${rimY - dy * 0.8} L ${x + w + dx * 0.65} ${deckY - dy * 0.4} L ${x + dx * 0.12} ${deckY - dy * 0.4} Z`;
    const wingFront = `M ${x - 8} ${rimY + 8} L ${x + w + 8} ${rimY + 8} L ${x + w} ${deckY} L ${x} ${deckY} Z`;
    const chute = `M ${x + w * 0.1} ${deckY - 12} L ${x + w * 0.34} ${deckY - 12} L ${x + w * 0.32} ${deckY + 8} L ${x + w * 0.12} ${deckY + 8} Z`;
    return `
      <path d="${wingBack}" class="bp-face-top" />
      <path d="${wingFront}" class="bp-face-front" />
      <path d="${chute}" class="bp-accent-fill" />
      <line x1="${x + 10}" y1="${legBot - 6}" x2="${x + w - 10}" y2="${legBot - 6}" class="bp-detail" />
      <line x1="${x + w}" y1="${deckY}" x2="${x + w + dx * 0.65}" y2="${deckY - dy * 0.4}" class="bp-detail" />
      <line x1="${x + w + dx * 0.65}" y1="${deckY - dy * 0.4}" x2="${x + w + dx * 0.65}" y2="${legBot - dy * 0.3}" class="bp-leg" />
      ${wheels}
    `;
  }

  if (geometry === 'blade-plate') {
    // Sesuai foto asli blade-custom/3.webp: bilah tebal baja dengan bidang bevel miring tajam & lubang countersunk
    const holeCount = components.holeCount || 3;
    const bevelY = y + h * 0.62;
    let holes = '';
    for (let i = 0; i < holeCount; i++) {
      const hx = x + (w / (holeCount + 1)) * (i + 1);
      holes += `<circle data-bp-component="bolt-hole" cx="${hx}" cy="${y + h * 0.34}" r="6" class="bp-detail" />`;
      holes += `<circle cx="${hx}" cy="${y + h * 0.34}" r="3.4" class="bp-hole" />`;
    }
    return `
      <path d="M ${x} ${y} L ${x + dx * 0.55} ${y - dy * 0.55} L ${x + w + dx * 0.55} ${y - dy * 0.55} L ${x + w} ${y} Z" class="bp-face-top" />
      <rect x="${x}" y="${y}" width="${w}" height="${h * 0.62}" class="bp-face-front" />
      <polygon points="${x},${bevelY} ${x + w},${bevelY} ${x + w - 4},${y + h} ${x + 4},${y + h}" class="bp-accent-fill" />
      <path d="M ${x + w} ${y} L ${x + w + dx * 0.55} ${y - dy * 0.55} L ${x + w + dx * 0.55} ${bevelY - dy * 0.55} L ${x + w - 4} ${y + h} L ${x + w} ${bevelY} Z" class="bp-face-side" />
      ${holes}
    `;
  }

  if (geometry === 'duct-channel') {
    // Sesuai foto asli ducting/ducting.webp: pipa silinder bulat stainless + flange bundar berbaut di kedua ujung
    const ry = Math.max(18, h * 0.48);
    const rx = Math.max(9, dx * 0.34);
    const cy = y + h * 0.5;
    const xL = x + rx;
    const xR = x + w - rx;
    return `
      <ellipse cx="${xR}" cy="${cy}" rx="${rx + 5}" ry="${ry + 6}" class="bp-accent-fill" />
      <rect x="${xL}" y="${cy - ry}" width="${xR - xL}" height="${ry * 2}" class="bp-face-front" stroke="none" />
      <line x1="${xL}" y1="${cy - ry}" x2="${xR}" y2="${cy - ry}" class="bp-face-front" />
      <line x1="${xL}" y1="${cy + ry}" x2="${xR}" y2="${cy + ry}" class="bp-face-front" />
      <ellipse cx="${xL}" cy="${cy}" rx="${rx + 5}" ry="${ry + 6}" class="bp-accent-fill" />
      <ellipse cx="${xL}" cy="${cy}" rx="${rx}" ry="${ry}" class="bp-hole" />
      <circle cx="${xL}" cy="${cy - ry - 3}" r="1.4" class="bp-detail" />
      <circle cx="${xL}" cy="${cy + ry + 3}" r="1.4" class="bp-detail" />
      <circle cx="${xL - rx - 2}" cy="${cy}" r="1.4" class="bp-detail" />
      <circle cx="${xL + rx + 2}" cy="${cy}" r="1.4" class="bp-detail" />
    `;
  }

  // machine-enclosure: sesuai foto asli custom-machine/feeding-air-dan-tepung.webp (rangka beroda + tangki silinder + hopper kerucut)
  const deckY = y + h * 0.56;
  const legBot = y + h - 10;
  const tankX = x + w * 0.08;
  const tankW = w * 0.3;
  const hopCx = x + w * 0.72;
  const hopTopY = y + 4;
  return `
    <rect x="${tankX}" y="${deckY - h * 0.24}" width="${tankW}" height="${h * 0.24}" rx="3" class="bp-face-front" />
    <line x1="${tankX + tankW * 0.3}" y1="${deckY - h * 0.28}" x2="${tankX + tankW * 0.7}" y2="${deckY - h * 0.28}" class="bp-detail" />
    <line x1="${x + w * 0.48}" y1="${hopTopY}" x2="${x + w * 0.48}" y2="${deckY}" class="bp-leg" />
    <polygon points="${hopCx - w * 0.2},${hopTopY} ${hopCx + w * 0.2},${hopTopY} ${hopCx + 8},${deckY - 6} ${hopCx - 8},${deckY - 6}" class="bp-accent-fill" />
    <rect x="${x + w * 0.42}" y="${deckY - h * 0.14}" width="${w * 0.16}" height="${h * 0.14}" rx="2" class="bp-detail" />
    <rect x="${x + 4}" y="${deckY}" width="${w * 0.62}" height="5" class="bp-face-front" />
    <line x1="${x + 10}" y1="${deckY}" x2="${x + 10}" y2="${legBot}" class="bp-leg" />
    <line x1="${x + w * 0.62}" y1="${deckY}" x2="${x + w * 0.62}" y2="${legBot}" class="bp-leg" />
    <line x1="${x + 10}" y1="${legBot - 6}" x2="${x + w * 0.62}" y2="${legBot - 6}" class="bp-detail" />
    <circle cx="${x + 10}" cy="${y + h - 5}" r="5" class="bp-hole" />
    <circle cx="${x + w * 0.62}" cy="${y + h - 5}" r="5" class="bp-hole" />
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
