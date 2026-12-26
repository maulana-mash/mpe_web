// Preview 3D PBR Realistis Parametrik (Three.js WebGL: F1R + F3 + F7 + Paket R2: M01-M06 & V01-V03)
// Auto-frame kamera penuh pada setiap perubahan dimensi/varian (vFov + hFov + margin ruang tombol),
// menjaga arah orbit manual pengguna, mendukung varian ducting persegi vs bulat & outlet manifold vs kabinet.

import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { FINISHES } from '../data/products.js';
import { computeComponentList } from '../core/specEngine.js';

function createSurfaceTexture(mode) {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  if (mode === 'hairline') {
    ctx.fillStyle = '#c8c8c8';
    ctx.fillRect(0, 0, size, size);
    for (let y = 0; y < size; y += 1) {
      const shade = 180 + Math.floor(Math.sin(y * 0.9) * 14 + (Math.random() - 0.5) * 32);
      ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
      ctx.fillRect(0, y, size, 1);
    }
    for (let i = 0; i < 420; i++) {
      const x = Math.random() * size;
      const y = Math.random() * size;
      const len = 30 + Math.random() * 110;
      const v = 165 + Math.floor(Math.random() * 70);
      ctx.fillStyle = `rgba(${v},${v},${v},0.35)`;
      ctx.fillRect(x, y, len, 1);
    }
  } else if (mode === 'satin' || mode === 'grain') {
    const img = ctx.createImageData(size, size);
    const data = img.data;
    const spread = mode === 'grain' ? 28 : 18;
    for (let i = 0; i < data.length; i += 4) {
      const n = 200 + Math.floor((Math.random() - 0.5) * spread);
      data[i] = n;
      data[i + 1] = n;
      data[i + 2] = n;
      data[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
  } else {
    ctx.fillStyle = '#e8e8e8';
    ctx.fillRect(0, 0, size, size);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  return tex;
}

export class ProductViewer3D {
  constructor(container, { onWebGLUnavailable, transparentBg = false, showGrid = true } = {}) {
    this.container = container;
    this.disposed = false;
    this.rafId = null;
    this.needsRender = true;
    this.productGroup = null;
    this.dimGroup = null;
    this.textures = {};
    this.lastProductId = null;
    this.lastVariantId = null;
    this.lastGeometryKey = null;
    this.lastFinishId = null;
    this.rebuildCount = 0;
    this.userHasOrbited = false;
    this.isUpdatingControls = false;

    // Preflight WebGL sebelum instansiasi Three.js agar simulasi no-WebGL bebas console.error
    let hasWebGL = false;
    try {
      const probeCanvas = document.createElement('canvas');
      const probeGl =
        probeCanvas.getContext('webgl2') ||
        probeCanvas.getContext('webgl') ||
        probeCanvas.getContext('experimental-webgl');
      hasWebGL = Boolean(probeGl);
      probeGl?.getExtension?.('WEBGL_lose_context')?.loseContext();
    } catch {
      hasWebGL = false;
    }
    if (!hasWebGL) {
      if (onWebGLUnavailable) onWebGLUnavailable(new Error('WebGL tidak tersedia'));
      return;
    }

    try {
      this.renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: transparentBg,
        powerPreference: 'high-performance',
      });
    } catch (err) {
      if (onWebGLUnavailable) onWebGLUnavailable(err);
      return;
    }

    const isMobileOrLight =
      window.matchMedia?.('(pointer: coarse)')?.matches ||
      (navigator.hardwareConcurrency || 4) <= 4;
    this.isMobileOrLight = isMobileOrLight;

    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobileOrLight ? 1.25 : 1.5));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    this.scene = new THREE.Scene();
    if (transparentBg) {
      this.renderer.setClearColor(0x000000, 0);
      this.scene.background = null;
    } else {
      this.scene.background = new THREE.Color(0xeef3f7);
    }

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envRenderTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this.envRenderTarget.texture;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(34, 16 / 10, 0.02, 80);
    this.camera.position.set(2.35, 1.55, 2.55);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.12;
    this.controls.minDistance = 0.25;
    this.controls.maxDistance = 18.0;
    this.controls.maxPolarAngle = Math.PI * 0.49;
    this.controls.addEventListener('start', () => {
      this.userHasOrbited = true;
    });
    this.controls.addEventListener('change', () => {
      if (!this.isUpdatingControls) this.requestRender();
    });

    const keyLight = new THREE.DirectionalLight(0xffffff, 2.2);
    keyLight.position.set(3.8, 5.6, 3.2);
    keyLight.castShadow = true;
    const shadowSize = isMobileOrLight ? 512 : 1024;
    keyLight.shadow.mapSize.set(shadowSize, shadowSize);
    keyLight.shadow.camera.near = 0.5;
    keyLight.shadow.camera.far = 20;
    const d = 4.2;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.bias = -0.0005;
    this.scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xdbe9f6, 0.9);
    fillLight.position.set(-4.0, 2.6, -2.5);
    this.scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0xfff1e6, 0.65);
    rimLight.position.set(0.5, 2.2, -4.2);
    this.scene.add(rimLight);

    const floorGeo = new THREE.PlaneGeometry(18, 18);
    const floorMat = new THREE.ShadowMaterial({ opacity: transparentBg ? 0.19 : 0.16 });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.scene.add(floor);

    if (showGrid) {
      const grid = new THREE.GridHelper(8, 32, 0x9fb2c2, 0xcad6e0);
      grid.position.y = 0.001;
      grid.material.opacity = 0.42;
      grid.material.transparent = true;
      this.scene.add(grid);
    }

    this.textures.hairline = createSurfaceTexture('hairline');
    this.textures.satin = createSurfaceTexture('satin');
    this.textures.grain = createSurfaceTexture('grain');

    this.chromeMat = new THREE.MeshStandardMaterial({
      color: 0xf0f5fa,
      metalness: 0.96,
      roughness: 0.08,
      envMapIntensity: 1.65,
    });
    this.glassMat = new THREE.MeshStandardMaterial({
      color: 0xdbeefa,
      transparent: true,
      opacity: 0.24,
      roughness: 0.08,
      metalness: 0.18,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.redWheelMat = new THREE.MeshStandardMaterial({
      color: 0xc9332b,
      roughness: 0.42,
      metalness: 0.08,
    });
    this.rubberMat = new THREE.MeshStandardMaterial({
      color: 0x1c2127,
      metalness: 0.05,
      roughness: 0.82,
    });
    this.panelDarkMat = new THREE.MeshStandardMaterial({
      color: 0x16222c,
      metalness: 0.35,
      roughness: 0.42,
    });
    this.accentIndicatorMat = new THREE.MeshStandardMaterial({
      color: 0xc94e16,
      metalness: 0.2,
      roughness: 0.35,
    });

    this.container.innerHTML = '';
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.container.appendChild(this.renderer.domElement);

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(this.container);
    this.onVisibilityChange = () => {
      if (document.hidden && this.rafId) {
        cancelAnimationFrame(this.rafId);
        this.rafId = null;
      } else if (!document.hidden) {
        this.requestRender();
      }
    };
    document.addEventListener('visibilitychange', this.onVisibilityChange);
    this.handleResize();
  }

  handleResize() {
    if (this.disposed || !this.renderer) return;
    const w = Math.max(240, this.container.clientWidth);
    const h = Math.max(220, this.container.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
    if (this.productGroup) {
      this.fitCameraToGroup(this.productGroup, { preserveDirection: this.userHasOrbited });
    }
    this.requestRender();
  }

  buildPrimaryMaterial(finishId) {
    const fin = FINISHES[finishId] || FINISHES.hairline;
    const p = fin.pbr;
    const mapTex = p.brushed !== 'none' ? this.textures[p.brushed] : null;
    const baseOpts = {
      color: p.color,
      metalness: p.metalness,
      roughness: p.roughness,
      envMapIntensity: p.envMapIntensity,
    };
    const mat =
      p.clearcoat > 0.2
        ? new THREE.MeshPhysicalMaterial({
            ...baseOpts,
            clearcoat: p.clearcoat,
            clearcoatRoughness: p.clearcoatRoughness,
          })
        : new THREE.MeshStandardMaterial(baseOpts);
    if (mapTex) {
      mat.roughnessMap = mapTex;
      mat.bumpMap = mapTex;
      mat.bumpScale = p.brushed === 'hairline' ? 0.0022 : 0.0035;
    }
    return mat;
  }

  updateFinishOnly(finishId) {
    if (this.disposed || !this.renderer || !this.productGroup) return;
    if (this.lastFinishId === finishId) return;
    const primaryMat = this.buildPrimaryMaterial(finishId);
    const cavityMat = primaryMat.clone();
    cavityMat.color.multiplyScalar(0.76);
    cavityMat.roughness = Math.min(1, primaryMat.roughness + 0.08);
    const oldMats = this.activeDynamicMaterials || [];
    this.productGroup.traverse((obj) => {
      if (!obj.isMesh) return;
      if (obj.material === oldMats[0]) obj.material = primaryMat;
      else if (obj.material === oldMats[1]) obj.material = cavityMat;
    });
    oldMats.forEach((m) => m.dispose());
    this.activeDynamicMaterials = [primaryMat, cavityMat];
    this.lastFinishId = finishId;
    this.requestRender();
  }

  updateModel({
    product,
    variantId = null,
    lengthMm,
    widthMm,
    heightMm,
    thicknessMm,
    finishId,
    components = null,
    geometryKey = null,
  }) {
    if (this.disposed || !this.renderer) return;
    const resolvedVariant = variantId || product.defaultVariant || 'default';
    const nextKey = geometryKey || [product.id, resolvedVariant, lengthMm, widthMm, heightMm, thicknessMm].join('|');
    if (this.productGroup && this.lastGeometryKey === nextKey) {
      this.updateFinishOnly(finishId);
      return;
    }

    const productChanged = this.lastProductId !== product.id || this.lastVariantId !== resolvedVariant;
    this.clearProductGroup();
    this.rebuildCount += 1;
    this.lastGeometryKey = nextKey;
    this.lastFinishId = finishId;
    this.lastProductId = product.id;
    this.lastVariantId = resolvedVariant;
    if (productChanged) {
      this.userHasOrbited = false;
    }

    const resolvedComponents =
      components || computeComponentList({ product, variantId: resolvedVariant, lengthMm, widthMm, heightMm, thicknessMm });

    const group = new THREE.Group();
    const primaryMat = this.buildPrimaryMaterial(finishId);
    const cavityMat = primaryMat.clone();
    cavityMat.color.multiplyScalar(0.76);
    cavityMat.roughness = Math.min(1, primaryMat.roughness + 0.08);
    this.activeDynamicMaterials = [primaryMat, cavityMat];

    const isSmall = product.geometry === 'blade-plate';
    const unitScale = isSmall ? 3.4 : 1.0;
    const L = (lengthMm / 1000) * unitScale;
    const W = (widthMm / 1000) * unitScale;
    const H = (heightMm / 1000) * unitScale;
    const t = Math.max(0.006, (thicknessMm / 1000) * unitScale * 2.2);

    switch (product.geometry) {
      case 'open-box':
        this.buildBainMarie(group, { L, W, H, t, variantId: resolvedVariant, components: resolvedComponents, primaryMat, cavityMat });
        break;
      case 'trough-bin':
        this.buildBakUrai(group, { L, W, H, t, components: resolvedComponents, primaryMat, cavityMat });
        break;
      case 'blade-plate':
        this.buildBladeCustom(group, { L, W, H, components: resolvedComponents, primaryMat });
        break;
      case 'duct-channel':
        this.buildDucting(group, { L, W, H, t, variantId: resolvedVariant, components: resolvedComponents, primaryMat, cavityMat });
        break;
      case 'outlet-station':
        this.buildDrinkingOutlet(group, { L, W, H, variantId: resolvedVariant, components: resolvedComponents, primaryMat, cavityMat });
        break;
      case 'machine-enclosure':
      default:
        this.buildCustomMachine(group, { L, W, H, primaryMat, cavityMat });
        break;
    }

    group.traverse((obj) => {
      if (obj.isMesh && !obj.userData.noShadow) {
        obj.castShadow = true;
        obj.receiveShadow = true;
      }
    });

    this.productGroup = group;
    this.scene.add(group);
    this.renderer.shadowMap.needsUpdate = true;

    this.buildDimensionGuides(L, W, isSmall ? W : H);

    // V01: Selalu sesuaikan kamera ke bounding box dunia produk saat dimensi atau varian berubah
    this.fitCameraToGroup(group, { preserveDirection: !productChanged && this.userHasOrbited });
    this.requestRender();
  }

  buildBainMarie(group, { L, W, H, variantId, components, primaryMat, cavityMat }) {
    const isTableOpen = variantId === 'table-open';
    const panCount = components?.panCount || 4;
    const padX = Math.min(0.08, L * 0.06);
    const gap = 0.028;
    const panW = (L - padX * 2 - gap * (panCount - 1)) / panCount;
    const panD = W * 0.62;

    if (isTableOpen) {
      const legH = H * 0.56;
      const bodyH = H - legH;
      const body = new THREE.Mesh(new THREE.BoxGeometry(L, bodyH, W), primaryMat);
      body.position.y = legH + bodyH / 2;
      group.add(body);
      const topLip = new THREE.Mesh(new THREE.BoxGeometry(L + 0.025, 0.024, W + 0.025), primaryMat);
      topLip.position.y = H - 0.012;
      group.add(topLip);
      for (let i = 0; i < panCount; i++) {
        const px = -L / 2 + padX + panW / 2 + i * (panW + gap);
        const rim = new THREE.Mesh(new THREE.BoxGeometry(panW + 0.014, 0.014, panD + 0.014), this.chromeMat);
        rim.position.set(px, H + 0.005, 0);
        group.add(rim);
        const lid = new THREE.Mesh(new THREE.BoxGeometry(panW - 0.008, 0.012, panD - 0.008), cavityMat);
        lid.position.set(px, H + 0.009, 0);
        group.add(lid);
      }
      const legPerSide = Math.max(2, Math.round((components?.legCount || 4) / 2));
      const legR = Math.min(0.024, Math.min(L, W) * 0.04);
      const lz = W / 2 - 0.06;
      const legGeo = new THREE.CylinderGeometry(legR, legR, legH, 18);
      for (let i = 0; i < legPerSide; i++) {
        const lx = -L / 2 + 0.06 + (i * (L - 0.12)) / Math.max(1, legPerSide - 1);
        for (const sz of [-1, 1]) {
          const leg = new THREE.Mesh(legGeo, this.chromeMat);
          leg.position.set(lx, legH / 2, sz * lz);
          group.add(leg);
        }
      }
      const shelf = new THREE.Mesh(new THREE.BoxGeometry(L - 0.08, 0.022, W - 0.08), primaryMat);
      shelf.position.y = legH * 0.3;
      group.add(shelf);
      return;
    }

    const plinthH = 0.04;
    const deckY = H * 0.74;
    const cabH = deckY - plinthH;
    const cabY = plinthH + cabH / 2;

    const plinth = new THREE.Mesh(new THREE.BoxGeometry(L - 0.04, plinthH, W - 0.04), this.rubberMat);
    plinth.position.y = plinthH / 2;
    group.add(plinth);

    const body = new THREE.Mesh(new THREE.BoxGeometry(L, cabH, W), primaryMat);
    body.position.y = cabY;
    group.add(body);

    const topLip = new THREE.Mesh(new THREE.BoxGeometry(L + 0.03, 0.026, W + 0.03), primaryMat);
    topLip.position.y = deckY - 0.013;
    group.add(topLip);

    for (let i = 0; i < panCount; i++) {
      const px = -L / 2 + padX + panW / 2 + i * (panW + gap);
      const rim = new THREE.Mesh(new THREE.BoxGeometry(panW + 0.014, 0.014, panD + 0.014), this.chromeMat);
      rim.position.set(px, deckY + 0.005, -W * 0.04);
      group.add(rim);
      const lid = new THREE.Mesh(new THREE.BoxGeometry(panW - 0.008, 0.012, panD - 0.008), cavityMat);
      lid.position.set(px, deckY + 0.009, -W * 0.04);
      group.add(lid);
      const handle = new THREE.Mesh(new THREE.BoxGeometry(Math.min(0.07, panW * 0.3), 0.014, 0.022), this.chromeMat);
      handle.position.set(px, deckY + 0.018, -W * 0.04);
      group.add(handle);
    }

    const railZ = W / 2 + 0.07;
    const railY = deckY - 0.045;
    for (let r = 0; r < 3; r++) {
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, L + 0.02, 14), this.chromeMat);
      rod.rotation.z = Math.PI / 2;
      rod.position.set(0, railY, W / 2 + 0.032 + r * 0.038);
      group.add(rod);
    }
    const bracketCount = Math.max(2, Math.round(L / 0.65) + 1);
    for (let b = 0; b < bracketCount; b++) {
      const bx = -L / 2 + 0.08 + (b * (L - 0.16)) / Math.max(1, bracketCount - 1);
      const brk = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.02, 0.12), this.chromeMat);
      brk.position.set(bx, railY - 0.016, railZ - 0.015);
      group.add(brk);
    }

    const guardH = Math.max(0.2, H - deckY);
    const glassTop = new THREE.Mesh(new THREE.BoxGeometry(L - 0.04, 0.01, W * 0.5), this.glassMat);
    glassTop.position.set(0, deckY + guardH, -W * 0.05);
    glassTop.rotation.x = 0.24;
    glassTop.userData.noShadow = true;
    group.add(glassTop);

    const glassFront = new THREE.Mesh(new THREE.BoxGeometry(L - 0.04, guardH * 0.86, 0.01), this.glassMat);
    glassFront.position.set(0, deckY + guardH * 0.5, W * 0.16);
    glassFront.rotation.x = -0.34;
    glassFront.userData.noShadow = true;
    group.add(glassFront);

    const postCount = Math.max(2, Math.round(L / 0.9) + 1);
    const postGeo = new THREE.CylinderGeometry(0.016, 0.016, guardH * 1.15, 16);
    for (let i = 0; i < postCount; i++) {
      const gx = -L / 2 + 0.12 + (i * (L - 0.24)) / Math.max(1, postCount - 1);
      const flange = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.012, 16), this.chromeMat);
      flange.position.set(gx, deckY + 0.006, W * 0.28);
      group.add(flange);
      const post = new THREE.Mesh(postGeo, this.chromeMat);
      post.position.set(gx, deckY + guardH * 0.48, W * 0.19);
      post.rotation.x = -0.34;
      group.add(post);
    }

    const panelW = Math.min(0.24, L * 0.2);
    const panelH = Math.min(0.11, cabH * 0.26);
    const panelY = deckY - cabH * 0.36;
    const panel = new THREE.Mesh(new THREE.BoxGeometry(panelW, panelH, 0.014), this.panelDarkMat);
    panel.position.set(-L * 0.28, panelY, W / 2 + 0.007);
    group.add(panel);

    const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.017, 0.016, 18), this.chromeMat);
    knob.rotation.x = Math.PI / 2;
    knob.position.set(-L * 0.28 - panelW * 0.22, panelY, W / 2 + 0.018);
    group.add(knob);

    const pilot = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.012, 14), this.accentIndicatorMat);
    pilot.rotation.x = Math.PI / 2;
    pilot.position.set(-L * 0.28 + panelW * 0.24, panelY, W / 2 + 0.016);
    group.add(pilot);
  }

  buildBakUrai(group, { L, W, H, t, components, primaryMat, cavityMat }) {
    const wheelH = 0.1;
    const legH = Math.max(0.32, H * 0.56);
    const wingH = Math.max(0.22, H - legH);
    const deckT = Math.max(0.018, t);
    const flare = Math.min(0.18, W * 0.22);

    const deck = new THREE.Mesh(new THREE.BoxGeometry(L, deckT, W), cavityMat);
    deck.position.y = legH + deckT / 2;
    group.add(deck);

    const backWing = new THREE.Mesh(new THREE.BoxGeometry(L + flare * 1.4, wingH, deckT), primaryMat);
    backWing.position.set(0, legH + wingH * 0.45, -W / 2 - flare * 0.42);
    backWing.rotation.x = -0.52;
    group.add(backWing);

    const leftWing = new THREE.Mesh(new THREE.BoxGeometry(deckT, wingH, W + flare * 1.2), primaryMat);
    leftWing.position.set(-L / 2 - flare * 0.36, legH + wingH * 0.45, 0);
    leftWing.rotation.z = 0.52;
    group.add(leftWing);

    const rightWing = leftWing.clone();
    rightWing.position.x = L / 2 + flare * 0.36;
    rightWing.rotation.z = -0.52;
    group.add(rightWing);

    const frontLeftW = L * 0.24;
    const frontRightW = L * 0.48;
    const frontL = new THREE.Mesh(new THREE.BoxGeometry(frontLeftW, wingH * 0.85, deckT), primaryMat);
    frontL.position.set(-L / 2 + frontLeftW / 2, legH + wingH * 0.4, W / 2 + flare * 0.32);
    frontL.rotation.x = 0.48;
    group.add(frontL);

    const frontR = new THREE.Mesh(new THREE.BoxGeometry(frontRightW, wingH * 0.85, deckT), primaryMat);
    frontR.position.set(L / 2 - frontRightW / 2, legH + wingH * 0.4, W / 2 + flare * 0.32);
    frontR.rotation.x = 0.48;
    group.add(frontR);

    const chuteX = -L * 0.14;
    const chuteW = L * 0.26;
    const chuteBot = new THREE.Mesh(new THREE.BoxGeometry(chuteW, deckT, 0.24), primaryMat);
    chuteBot.position.set(chuteX, legH - 0.03, W / 2 + 0.11);
    chuteBot.rotation.x = 0.22;
    group.add(chuteBot);
    for (const side of [-1, 1]) {
      const cWall = new THREE.Mesh(new THREE.BoxGeometry(deckT, 0.16, 0.24), primaryMat);
      cWall.position.set(chuteX + side * (chuteW / 2 - deckT / 2), legH + 0.05, W / 2 + 0.11);
      group.add(cWall);
    }

    const perSide = Math.max(2, Math.min(3, Math.round((components?.casterCount || 4) / 2)));
    const legSpan = Math.max(0.14, legH - wheelH);
    const lz = W / 2 - 0.06;
    const postGeo = new THREE.BoxGeometry(0.042, legSpan, 0.042);
    const wheelGeo = new THREE.CylinderGeometry(0.042, 0.042, 0.03, 18);

    for (let i = 0; i < perSide; i++) {
      const lx = -L / 2 + 0.08 + (i * (L - 0.16)) / Math.max(1, perSide - 1);
      for (const sz of [-1, 1]) {
        const post = new THREE.Mesh(postGeo, primaryMat);
        post.position.set(lx, wheelH + legSpan / 2, sz * lz);
        group.add(post);

        const fork = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.05, 0.046), this.chromeMat);
        fork.position.set(lx, 0.072, sz * lz);
        group.add(fork);

        const wheel = new THREE.Mesh(wheelGeo, this.rubberMat);
        wheel.rotation.x = Math.PI / 2;
        wheel.position.set(lx, 0.042, sz * lz);
        group.add(wheel);
      }
      const crossZ = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.032, W - 0.12), primaryMat);
      crossZ.position.set(lx, wheelH + 0.05, 0);
      group.add(crossZ);
    }

    for (const sz of [-1, 1]) {
      const brace = new THREE.Mesh(new THREE.BoxGeometry(L - 0.14, 0.034, 0.034), primaryMat);
      brace.position.set(0, wheelH + 0.05, sz * lz);
      group.add(brace);
      const topRail = new THREE.Mesh(new THREE.BoxGeometry(L - 0.08, 0.036, 0.036), primaryMat);
      topRail.position.set(0, legH - 0.02, sz * lz);
      group.add(topRail);
    }
  }

  buildBladeCustom(group, { L, W, H, components, primaryMat }) {
    const bladeThick = Math.max(0.008, H * 1.25);
    const bodyWidth = W * 0.76;
    const bevelWidth = W * 0.24;

    const bladeAssembly = new THREE.Group();
    const mainSlab = new THREE.Mesh(new THREE.BoxGeometry(L, bladeThick, bodyWidth), primaryMat);
    mainSlab.position.z = -bevelWidth / 2;
    bladeAssembly.add(mainSlab);

    const bevelShape = new THREE.Shape();
    bevelShape.moveTo(0, -bladeThick / 2);
    bevelShape.lineTo(bevelWidth, -bladeThick / 2);
    bevelShape.lineTo(bevelWidth, -bladeThick / 2 + 0.002);
    bevelShape.lineTo(0, bladeThick / 2);
    bevelShape.closePath();

    const bevelGeo = new THREE.ExtrudeGeometry(bevelShape, { depth: L, bevelEnabled: false });
    bevelGeo.rotateY(Math.PI / 2);
    bevelGeo.translate(-L / 2, 0, bodyWidth / 2 - bevelWidth / 2);
    bladeAssembly.add(new THREE.Mesh(bevelGeo, this.chromeMat));

    const holeCount = components?.holeCount || 0;
    const holeR = Math.min(0.024, W * 0.13);
    if (holeCount > 0) {
      const ringGeo = new THREE.CylinderGeometry(holeR * 1.25, holeR * 1.25, bladeThick + 0.003, 20);
      const coreGeo = new THREE.CylinderGeometry(holeR * 0.85, holeR * 0.85, bladeThick + 0.006, 20);
      for (let i = 0; i < holeCount; i++) {
        const hx = -L / 2 + (L / (holeCount + 1)) * (i + 1);
        const ring = new THREE.Mesh(ringGeo, this.chromeMat);
        ring.position.set(hx, 0, -bevelWidth * 0.65);
        bladeAssembly.add(ring);
        const core = new THREE.Mesh(coreGeo, this.panelDarkMat);
        core.position.set(hx, 0, -bevelWidth * 0.65);
        bladeAssembly.add(core);
      }
    }

    bladeAssembly.position.y = Math.max(0.06, W * 0.32);
    bladeAssembly.rotation.x = 0.24;
    group.add(bladeAssembly);

    const cradleGeo = new THREE.BoxGeometry(Math.min(0.04, L * 0.12), Math.max(0.04, W * 0.25), W * 0.45);
    const c1 = new THREE.Mesh(cradleGeo, this.rubberMat);
    c1.position.set(-L * 0.3, Math.max(0.02, W * 0.125), 0);
    group.add(c1);
    const c2 = c1.clone();
    c2.position.x = L * 0.3;
    group.add(c2);
  }

  buildDucting(group, { L, W, H, t, variantId, components, primaryMat, cavityMat }) {
    const wallT = Math.max(0.012, t);
    const flangeT = 0.022;

    // M06: Model ducting persegi panjang nyata saat varian `rect-straight` dipilih
    if (variantId === 'rect-straight') {
      const flangeOut = Math.max(0.045, Math.min(W, H) * 0.14);
      const centerY = H / 2 + flangeOut + 0.02;

      const top = new THREE.Mesh(new THREE.BoxGeometry(L, wallT, W), primaryMat);
      top.position.y = centerY + H / 2 - wallT / 2;
      group.add(top);
      const bot = top.clone();
      bot.position.y = centerY - H / 2 + wallT / 2;
      group.add(bot);
      const front = new THREE.Mesh(new THREE.BoxGeometry(L, H, wallT), primaryMat);
      front.position.set(0, centerY, W / 2 - wallT / 2);
      group.add(front);
      const back = front.clone();
      back.position.z = -W / 2 + wallT / 2;
      group.add(back);

      const innerCore = new THREE.Mesh(new THREE.BoxGeometry(L - 0.01, Math.max(0.04, H - wallT * 2), Math.max(0.04, W - wallT * 2)), cavityMat);
      innerCore.position.y = centerY;
      group.add(innerCore);

      const fShape = new THREE.Shape();
      const fw = W / 2 + flangeOut;
      const fh = H / 2 + flangeOut;
      fShape.moveTo(-fw, -fh);
      fShape.lineTo(fw, -fh);
      fShape.lineTo(fw, fh);
      fShape.lineTo(-fw, fh);
      fShape.closePath();
      const hole = new THREE.Path();
      hole.moveTo(-W / 2 + wallT, -H / 2 + wallT);
      hole.lineTo(W / 2 - wallT, -H / 2 + wallT);
      hole.lineTo(W / 2 - wallT, H / 2 - wallT);
      hole.lineTo(-W / 2 + wallT, H / 2 - wallT);
      hole.closePath();
      fShape.holes.push(hole);
      const fGeo = new THREE.ExtrudeGeometry(fShape, { depth: flangeT, bevelEnabled: false });
      fGeo.rotateY(Math.PI / 2);

      for (const endX of [-L / 2, L / 2 - flangeT]) {
        const flange = new THREE.Mesh(fGeo, this.chromeMat);
        flange.position.set(endX, centerY, 0);
        group.add(flange);
      }
      return;
    }

    // Pipa silinder bulat (diameter = W)
    const radius = Math.max(0.1, W * 0.5);
    const flangeOut = Math.max(0.048, radius * 0.24);
    const centerY = radius + flangeOut + 0.02;

    const outerGeo = new THREE.CylinderGeometry(radius, radius, L, 36, 1, true);
    outerGeo.rotateZ(Math.PI / 2);
    const outer = new THREE.Mesh(outerGeo, primaryMat);
    outer.position.y = centerY;
    group.add(outer);

    const innerGeo = new THREE.CylinderGeometry(Math.max(0.06, radius - wallT), Math.max(0.06, radius - wallT), L, 36, 1, true);
    innerGeo.rotateZ(Math.PI / 2);
    const innerMat = cavityMat.clone();
    innerMat.side = THREE.BackSide;
    const inner = new THREE.Mesh(innerGeo, innerMat);
    inner.position.y = centerY;
    group.add(inner);

    const flangeShape = new THREE.Shape();
    flangeShape.absarc(0, 0, radius + flangeOut, 0, Math.PI * 2, false);
    const hole = new THREE.Path();
    hole.absarc(0, 0, Math.max(0.06, radius - wallT), 0, Math.PI * 2, true);
    flangeShape.holes.push(hole);
    const flangeGeo = new THREE.ExtrudeGeometry(flangeShape, { depth: flangeT, bevelEnabled: false, curveSegments: 36 });
    flangeGeo.rotateY(Math.PI / 2);

    const boltGeo = new THREE.CylinderGeometry(0.0085, 0.0085, flangeT + 0.016, 6);
    boltGeo.rotateZ(Math.PI / 2);
    const boltRadius = radius + flangeOut * 0.56;
    const boltCount = Math.min(20, Math.max(8, components?.boltPerFlange || 8));

    for (const endX of [-L / 2, L / 2 - flangeT]) {
      const flange = new THREE.Mesh(flangeGeo, this.chromeMat);
      flange.position.set(endX, centerY, 0);
      group.add(flange);

      for (let i = 0; i < boltCount; i++) {
        const a = (i / boltCount) * Math.PI * 2;
        const bolt = new THREE.Mesh(boltGeo, this.panelDarkMat);
        bolt.position.set(endX + flangeT / 2, centerY + Math.sin(a) * boltRadius, Math.cos(a) * boltRadius);
        group.add(bolt);
      }
    }
  }

  buildDrinkingOutlet(group, { L, W, H, variantId, components, primaryMat, cavityMat }) {
    const tapCount = components?.tapCount || 3;

    // M05: Varian kabinet berdiri lengkap backsplash & basin
    if (variantId === 'standing-cabinet') {
      const basinY = H * 0.72;
      const backH = H - basinY;
      const backT = 0.09;
      const cab = new THREE.Mesh(new THREE.BoxGeometry(L, basinY, W), primaryMat);
      cab.position.y = basinY / 2;
      group.add(cab);
      const back = new THREE.Mesh(new THREE.BoxGeometry(L, backH, backT), primaryMat);
      back.position.set(0, basinY + backH / 2, -W / 2 + backT / 2);
      group.add(back);
      const basin = new THREE.Mesh(new THREE.BoxGeometry(L - 0.1, 0.02, W - backT - 0.08), cavityMat);
      basin.position.set(0, basinY + 0.008, backT / 2);
      group.add(basin);
      for (let i = 0; i < tapCount; i++) {
        const tx = -L / 2 + (L / (tapCount + 1)) * (i + 1);
        const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.1, 14), this.chromeMat);
        spout.rotation.x = Math.PI / 2;
        spout.position.set(tx, basinY + backH * 0.52, -W / 2 + backT + 0.05);
        group.add(spout);
        const lever = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.05, 0.01), this.accentIndicatorMat);
        lever.position.set(tx, basinY + backH * 0.4, -W / 2 + backT + 0.06);
        group.add(lever);
      }
      return;
    }

    // Varian manifold dinding + mangkuk kerucut
    const pipeR = Math.max(0.048, Math.min(0.07, H * 0.055));
    const pipeY = H * 0.42;
    const wallZ = -W * 0.25;

    const manifold = new THREE.Mesh(new THREE.CylinderGeometry(pipeR, pipeR, L, 24), primaryMat);
    manifold.rotation.z = Math.PI / 2;
    manifold.position.set(0, pipeY, wallZ + 0.14);
    group.add(manifold);

    const capGeo = new THREE.CylinderGeometry(pipeR * 1.03, pipeR * 1.03, 0.018, 24);
    capGeo.rotateZ(Math.PI / 2);
    for (const sx of [-1, 1]) {
      const cap = new THREE.Mesh(capGeo, this.chromeMat);
      cap.position.set(sx * (L / 2), pipeY, wallZ + 0.14);
      group.add(cap);
    }

    const flangeGeo = new THREE.CylinderGeometry(pipeR * 1.5, pipeR * 1.5, 0.018, 24);
    flangeGeo.rotateX(Math.PI / 2);
    for (const bx of [-L * 0.36, 0, L * 0.36]) {
      const brk = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.14, 16), primaryMat);
      brk.rotation.x = Math.PI / 2;
      brk.position.set(bx, pipeY, wallZ + 0.07);
      group.add(brk);
      const wallFlange = new THREE.Mesh(flangeGeo, this.chromeMat);
      wallFlange.position.set(bx, pipeY, wallZ);
      group.add(wallFlange);
    }

    const bowlProfile = [
      new THREE.Vector2(0.032, 0),
      new THREE.Vector2(0.04, 0.02),
      new THREE.Vector2(0.115, 0.075),
      new THREE.Vector2(0.128, 0.088),
      new THREE.Vector2(0.118, 0.092),
      new THREE.Vector2(0.038, 0.026),
    ];
    const bowlGeo = new THREE.LatheGeometry(bowlProfile, 28);
    const maxBowlW = Math.min(0.128, (L / (tapCount + 0.8)) * 0.42);
    const bowlScale = maxBowlW / 0.128;

    for (let i = 0; i < tapCount; i++) {
      const tx = -L / 2 + (L / (tapCount + 1)) * (i + 1);
      const neckH = 0.15;
      const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, neckH, 20), primaryMat);
      neck.position.set(tx, pipeY + neckH / 2, wallZ + 0.14);
      group.add(neck);

      const bowl = new THREE.Mesh(bowlGeo, primaryMat);
      bowl.scale.set(bowlScale, bowlScale, bowlScale);
      bowl.position.set(tx, pipeY + neckH - 0.008, wallZ + 0.14);
      group.add(bowl);

      const drain = new THREE.Mesh(new THREE.CylinderGeometry(0.022 * bowlScale, 0.022 * bowlScale, 0.016, 16), cavityMat);
      drain.position.set(tx, pipeY + neckH + 0.015, wallZ + 0.14);
      group.add(drain);

      const riser = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.011, 0.14, 14), this.chromeMat);
      riser.position.set(tx + 0.085 * bowlScale, pipeY + neckH + 0.12, wallZ + 0.14);
      riser.rotation.z = 0.18;
      group.add(riser);

      const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.075, 14), this.chromeMat);
      spout.position.set(tx + 0.045 * bowlScale, pipeY + neckH + 0.17, wallZ + 0.14);
      spout.rotation.z = 1.02;
      group.add(spout);

      const pushBtn = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.018, 16), this.accentIndicatorMat);
      pushBtn.position.set(tx + 0.1 * bowlScale, pipeY + neckH + 0.09, wallZ + 0.14);
      group.add(pushBtn);
    }
  }

  buildCustomMachine(group, { L, W, H, primaryMat, cavityMat }) {
    const wheelR = 0.065;
    const wheelH = wheelR * 2 + 0.04;
    const deckY = Math.max(0.62, H * 0.48);
    const frameL = L * 0.72;
    const frameW = W * 0.74;
    const frameX = -L * 0.1;

    const legSpan = Math.max(0.24, deckY - wheelH);
    const postGeo = new THREE.BoxGeometry(0.044, legSpan, 0.044);
    const wheelGeo = new THREE.CylinderGeometry(wheelR, wheelR, 0.036, 20);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const px = frameX + sx * (frameL / 2 - 0.04);
        const pz = sz * (frameW / 2 - 0.04);
        const post = new THREE.Mesh(postGeo, primaryMat);
        post.position.set(px, wheelH + legSpan / 2, pz);
        group.add(post);

        const fork = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.06, 0.056), this.chromeMat);
        fork.position.set(px, wheelR + 0.05, pz);
        group.add(fork);

        const wheel = new THREE.Mesh(wheelGeo, this.redWheelMat);
        wheel.rotation.x = Math.PI / 2;
        wheel.position.set(px, wheelR, pz);
        group.add(wheel);
      }
    }

    const deckFrame = new THREE.Mesh(new THREE.BoxGeometry(frameL, 0.045, frameW), primaryMat);
    deckFrame.position.set(frameX, deckY, 0);
    group.add(deckFrame);
    const lowFrame = new THREE.Mesh(new THREE.BoxGeometry(frameL - 0.04, 0.036, frameW - 0.04), primaryMat);
    lowFrame.position.set(frameX, wheelH + 0.08, 0);
    group.add(lowFrame);

    const tankR = Math.min(0.24, frameW * 0.36);
    const tankH = Math.max(0.24, H * 0.2);
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(tankR, tankR, tankH, 28), primaryMat);
    tank.position.set(frameX - frameL * 0.22, deckY + tankH / 2 + 0.022, 0);
    group.add(tank);
    const tankLid = new THREE.Mesh(new THREE.CylinderGeometry(tankR + 0.012, tankR + 0.012, 0.018, 28), this.chromeMat);
    tankLid.position.set(frameX - frameL * 0.22, deckY + tankH + 0.025, 0);
    group.add(tankLid);

    const mastH = Math.max(0.45, H - deckY);
    const mastX = frameX + frameL * 0.24;
    const mast = new THREE.Mesh(new THREE.BoxGeometry(0.05, mastH, 0.05), primaryMat);
    mast.position.set(mastX, deckY + mastH / 2, 0);
    group.add(mast);

    const hopTopR = Math.min(0.26, frameW * 0.38);
    const hopBotR = 0.055;
    const hopH = Math.max(0.44, H * 0.44);
    const hopX = L * 0.28;
    const hopY = deckY + hopH / 2 + 0.08;
    const hopper = new THREE.Mesh(new THREE.CylinderGeometry(hopTopR, hopBotR, hopH, 32), primaryMat);
    hopper.position.set(hopX, hopY, 0);
    group.add(hopper);
    const hopRim = new THREE.Mesh(new THREE.CylinderGeometry(hopTopR + 0.015, hopTopR + 0.015, 0.024, 32), this.chromeMat);
    hopRim.position.set(hopX, hopY + hopH / 2, 0);
    group.add(hopRim);

    // Lengan penyambung horizontal dari tiang mast ke hopper agar struktur terhubung kokoh
    const armLen = Math.max(0.08, Math.abs(hopX - mastX));
    const arm = new THREE.Mesh(new THREE.BoxGeometry(armLen, 0.04, 0.04), primaryMat);
    arm.position.set((mastX + hopX) / 2, deckY + hopH * 0.55, 0);
    group.add(arm);

    const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.028, 0.16, 16), this.chromeMat);
    spout.position.set(hopX, deckY, 0);
    group.add(spout);

    const ctrl = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.16, 0.16), cavityMat);
    ctrl.position.set(frameX + frameL * 0.14, deckY + 0.11, 0);
    group.add(ctrl);
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.12, 0.09), this.chromeMat);
    guard.position.set(frameX + frameL * 0.26, deckY - 0.06, frameW * 0.34);
    group.add(guard);
    const eStop = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.02, 16), this.accentIndicatorMat);
    eStop.rotation.x = Math.PI / 2;
    eStop.position.set(frameX + frameL * 0.14, deckY + 0.11, 0.088);
    group.add(eStop);
  }

  buildDimensionGuides(L, W, H) {
    if (this.dimGroup) {
      this.scene.remove(this.dimGroup);
      this.dimGroup.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
        if (o.material) o.material.dispose();
      });
    }

    const g = new THREE.Group();
    const lineMat = new THREE.LineBasicMaterial({ color: 0xc94e16 });
    const offset = Math.max(0.08, Math.min(0.18, Math.min(L, W) * 0.16));

    const pPts = [new THREE.Vector3(-L / 2, 0.005, W / 2 + offset), new THREE.Vector3(L / 2, 0.005, W / 2 + offset)];
    g.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pPts), lineMat));

    const wPts = [new THREE.Vector3(L / 2 + offset, 0.005, -W / 2), new THREE.Vector3(L / 2 + offset, 0.005, W / 2)];
    g.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(wPts), lineMat));

    const hPts = [new THREE.Vector3(-L / 2 - offset, 0, -W / 2), new THREE.Vector3(-L / 2 - offset, H, -W / 2)];
    g.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(hPts), lineMat));

    this.dimGroup = g;
    this.scene.add(g);
  }

  /**
   * V01: Hitung jarak kamera tepat dari bounding box dunia `productGroup` terhadap vFov DAN hFov
   * ditambah margin aman untuk tombol kontrol, sehingga Blade 1200x250x25 maupun Mesin 4000x2200x2400
   * tidak pernah terpotong tepi layar tanpa perlu menekan Reset.
   */
  fitCameraToGroup(group, { preserveDirection = false } = {}) {
    group.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(group);
    if (box.isEmpty()) return;

    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());
    const sphere = box.getBoundingSphere(new THREE.Sphere());
    const radius = Math.max(sphere.radius, 0.12);

    const vFov = THREE.MathUtils.degToRad(this.camera.fov);
    const aspect = Math.max(0.5, this.camera.aspect || 1.6);
    const hFov = 2 * Math.atan(Math.tan(vFov / 2) * aspect);

    const distV = radius / Math.sin(vFov / 2);
    const distH = radius / Math.sin(hFov / 2);
    const fitDist = Math.max(distV, distH) * 1.18;

    const dir = new THREE.Vector3(0.72, 0.48, 0.85).normalize();
    if (preserveDirection) {
      const currentOffset = this.camera.position.clone().sub(this.controls.target);
      if (currentOffset.lengthSq() > 1e-4) {
        dir.copy(currentOffset.normalize());
      }
    }

    this.camera.near = Math.max(0.01, fitDist / 100);
    this.camera.far = Math.max(40, fitDist * 10 + Math.max(size.x, size.y, size.z) * 4);
    this.camera.updateProjectionMatrix();

    this.controls.minDistance = Math.max(0.15, radius * 0.65);
    this.controls.maxDistance = Math.max(12, fitDist * 3.5);
    this.isUpdatingControls = true;
    this.controls.target.copy(center);
    this.camera.position.copy(center).addScaledVector(dir, fitDist);
    this.controls.update();
    this.isUpdatingControls = false;
    this.requestRender();
  }

  fitToScreen() {
    if (this.productGroup) {
      this.fitCameraToGroup(this.productGroup, { preserveDirection: true });
    }
  }

  resetCamera() {
    this.userHasOrbited = false;
    if (this.productGroup) {
      this.fitCameraToGroup(this.productGroup, { preserveDirection: false });
    }
  }

  requestRender() {
    if (this.disposed || !this.renderer || document.hidden) return;
    this.needsRender = true;
    if (!this.rafId) {
      this.rafId = requestAnimationFrame(() => this.renderFrame());
    }
  }

  renderFrame() {
    this.rafId = null;
    if (this.disposed || !this.renderer || document.hidden) return;
    if (!this.container.clientWidth || !this.container.clientHeight) return;
    const prevPos = this.camera.position.clone();
    this.isUpdatingControls = true;
    this.controls.update();
    this.isUpdatingControls = false;
    this.renderer.render(this.scene, this.camera);
    if (this.camera.position.distanceToSquared(prevPos) > 1e-6) {
      this.rafId = requestAnimationFrame(() => this.renderFrame());
    }
  }

  clearProductGroup() {
    if (this.productGroup) {
      this.scene.remove(this.productGroup);
      this.productGroup.traverse((obj) => {
        if (obj.geometry) obj.geometry.dispose();
      });
      this.productGroup = null;
    }
    if (this.activeDynamicMaterials) {
      for (const m of this.activeDynamicMaterials) m.dispose();
      this.activeDynamicMaterials = null;
    }
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    if (this.rafId) cancelAnimationFrame(this.rafId);
    if (this.resizeObserver) this.resizeObserver.disconnect();
    if (this.onVisibilityChange) document.removeEventListener('visibilitychange', this.onVisibilityChange);
    this.clearProductGroup();
    if (this.dimGroup) {
      this.scene.remove(this.dimGroup);
      this.dimGroup.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
        if (o.material) o.material.dispose();
      });
    }
    Object.values(this.textures).forEach((t) => t.dispose());
    this.chromeMat?.dispose();
    this.glassMat?.dispose();
    this.redWheelMat?.dispose();
    this.rubberMat?.dispose();
    this.panelDarkMat?.dispose();
    this.accentIndicatorMat?.dispose();
    this.envRenderTarget?.dispose();
    this.controls?.dispose();
    this.renderer?.dispose();
  }
}
