// Preview 3D PBR Realistis Parametrik (Three.js WebGL)
// Menggunakan RoomEnvironment studio reflection, tekstur brushed stainless prosedural,
// ACESFilmicToneMapping, OrbitControls, dan on-demand rendering hemat GPU.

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
    // Guratan brushed stainless searah horizontal halus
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
    this.lastGeometryKey = null;
    this.lastFinishId = null;
    this.rebuildCount = 0;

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

    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    this.scene = new THREE.Scene();
    if (transparentBg) {
      this.renderer.setClearColor(0x000000, 0);
      this.scene.background = null;
    } else {
      this.scene.background = new THREE.Color(0xeef3f7);
    }

    // Environment studio prosedural (penting agar permukaan chrome/stainless memantul realistis)
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envRenderTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this.envRenderTarget.texture;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(34, 16 / 10, 0.05, 40);
    this.camera.position.set(2.35, 1.55, 2.55);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.minDistance = 0.5;
    this.controls.maxDistance = 9.0;
    this.controls.maxPolarAngle = Math.PI * 0.49;
    this.controls.addEventListener('change', () => this.requestRender());

    // Pencahayaan 3 titik studio industri
    const keyLight = new THREE.DirectionalLight(0xffffff, 2.2);
    keyLight.position.set(3.8, 5.6, 3.2);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 0.5;
    keyLight.shadow.camera.far = 16;
    const d = 3.2;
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

    // Lantai studio shadow catcher + grid kalibrasi sangat tipis
    const floorGeo = new THREE.PlaneGeometry(14, 14);
    const floorMat = new THREE.ShadowMaterial({ opacity: transparentBg ? 0.19 : 0.16 });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.scene.add(floor);

    if (showGrid) {
      const grid = new THREE.GridHelper(6, 24, 0x9fb2c2, 0xcad6e0);
      grid.position.y = 0.001;
      grid.material.opacity = 0.42;
      grid.material.transparent = true;
      this.scene.add(grid);
    }

    // Pre-generate procedural surface maps
    this.textures.hairline = createSurfaceTexture('hairline');
    this.textures.satin = createSurfaceTexture('satin');
    this.textures.grain = createSurfaceTexture('grain');

    // Material bantu konstan (krom mirror untuk kran/bevel, karet hitam untuk kaki/roda, panel gelap)
    this.chromeMat = new THREE.MeshPhysicalMaterial({
      color: 0xf4f7fb,
      metalness: 1.0,
      roughness: 0.045,
      clearcoat: 1.0,
      clearcoatRoughness: 0.03,
      envMapIntensity: 1.85,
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
    this.handleResize();
  }

  handleResize() {
    if (this.disposed || !this.renderer) return;
    const w = Math.max(240, this.container.clientWidth);
    const h = Math.max(220, this.container.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
    this.requestRender();
  }

  buildPrimaryMaterial(finishId) {
    const fin = FINISHES[finishId] || FINISHES.hairline;
    const p = fin.pbr;
    const mapTex = p.brushed !== 'none' ? this.textures[p.brushed] : null;
    const mat = new THREE.MeshPhysicalMaterial({
      color: p.color,
      metalness: p.metalness,
      roughness: p.roughness,
      clearcoat: p.clearcoat,
      clearcoatRoughness: p.clearcoatRoughness,
      envMapIntensity: p.envMapIntensity,
    });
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

  updateModel({ product, lengthMm, widthMm, heightMm, thicknessMm, finishId, components = null, geometryKey = null }) {
    if (this.disposed || !this.renderer) return;
    const nextKey = geometryKey || [product.id, lengthMm, widthMm, heightMm, thicknessMm].join('|');
    if (this.productGroup && this.lastGeometryKey === nextKey) {
      this.updateFinishOnly(finishId);
      return;
    }

    this.clearProductGroup();
    this.rebuildCount += 1;
    this.lastGeometryKey = nextKey;
    this.lastFinishId = finishId;
    const resolvedComponents = components || computeComponentList({ product, lengthMm, widthMm, heightMm, thicknessMm });

    const group = new THREE.Group();
    const primaryMat = this.buildPrimaryMaterial(finishId);
    // Inner stainless sedikit lebih gelap untuk kesan kedalaman rongga
    const cavityMat = primaryMat.clone();
    cavityMat.color.multiplyScalar(0.76);
    cavityMat.roughness = Math.min(1, primaryMat.roughness + 0.08);
    this.activeDynamicMaterials = [primaryMat, cavityMat];

    // Skala real-world 1 unit Three.js = 1 meter, lalu normalisasi skala untuk Blade kecil agar nyaman dilihat
    const isSmall = product.geometry === 'blade-plate';
    const unitScale = isSmall ? 3.4 : 1.0;
    const L = (lengthMm / 1000) * unitScale;
    const W = (widthMm / 1000) * unitScale;
    const H = (heightMm / 1000) * unitScale;
    const t = Math.max(0.006, (thicknessMm / 1000) * unitScale * 2.2);

    switch (product.geometry) {
      case 'open-box':
        this.buildBainMarie(group, { L, W, H, t, lengthMm, components: resolvedComponents, primaryMat, cavityMat });
        break;
      case 'trough-bin':
        this.buildBakUrai(group, { L, W, H, t, components: resolvedComponents, primaryMat, cavityMat });
        break;
      case 'blade-plate':
        this.buildBladeCustom(group, { L, W, H, lengthMm, components: resolvedComponents, primaryMat });
        break;
      case 'duct-channel':
        this.buildDucting(group, { L, W, H, t, components: resolvedComponents, primaryMat, cavityMat });
        break;
      case 'outlet-station':
        this.buildDrinkingOutlet(group, { L, W, H, lengthMm, components: resolvedComponents, primaryMat, cavityMat });
        break;
      case 'machine-enclosure':
      default:
        this.buildCustomMachine(group, { L, W, H, primaryMat, cavityMat });
        break;
    }

    // Aktifkan shadow pada semua mesh produk
    group.traverse((obj) => {
      if (obj.isMesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
      }
    });

    this.productGroup = group;
    this.scene.add(group);

    // Tambah garis dimensi lantai tipis (P dan L)
    this.buildDimensionGuides(L, W, isSmall ? W : H);

    // Reframe kamera otomatis saat ganti jenis produk
    if (this.lastProductId !== product.id) {
      this.lastProductId = product.id;
      this.fitCameraToGroup(group);
    }

    this.requestRender();
  }

  buildBainMarie(group, { L, W, H, components, primaryMat, cavityMat }) {
    const legH = H * 0.56;
    const bodyH = H - legH;
    const bodyY = legH + bodyH / 2;

    // Bodi atas Bain Marie
    const body = new THREE.Mesh(new THREE.BoxGeometry(L, bodyH, W), primaryMat);
    body.position.y = bodyY;
    group.add(body);

    // Bibir top-plate sedikit lebih lebar
    const topLip = new THREE.Mesh(new THREE.BoxGeometry(L + 0.025, 0.024, W + 0.025), primaryMat);
    topLip.position.y = H - 0.012;
    group.add(topLip);

    // Slot panci GN dari Single Source of Truth specEngine (100% identik dengan Blueprint 2D: T04)
    const panCount = components?.panCount || 4;
    const padX = Math.min(0.09, L * 0.08);
    const gap = 0.032;
    const panW = (L - padX * 2 - gap * (panCount - 1)) / panCount;
    const panD = W * 0.72;

    for (let i = 0; i < panCount; i++) {
      const px = -L / 2 + padX + panW / 2 + i * (panW + gap);
      // Rim panci krom menonjol tipis
      const rim = new THREE.Mesh(new THREE.BoxGeometry(panW + 0.014, 0.014, panD + 0.014), this.chromeMat);
      rim.position.set(px, H + 0.005, 0);
      group.add(rim);
      // Cekungan dalam panci
      const well = new THREE.Mesh(new THREE.BoxGeometry(panW - 0.012, 0.018, panD - 0.012), cavityMat);
      well.position.set(px, H + 0.006, 0);
      group.add(well);
    }

    // 4 Kaki pipa tubular stainless + sepatu karet adjuster
    const legR = Math.min(0.024, Math.min(L, W) * 0.04);
    const lx = L / 2 - 0.06;
    const lz = W / 2 - 0.06;
    const legGeo = new THREE.CylinderGeometry(legR, legR, legH, 20);
    const footGeo = new THREE.CylinderGeometry(legR * 1.18, legR * 1.18, 0.025, 16);

    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const leg = new THREE.Mesh(legGeo, this.chromeMat);
        leg.position.set(sx * lx, legH / 2, sz * lz);
        group.add(leg);

        const foot = new THREE.Mesh(footGeo, this.rubberMat);
        foot.position.set(sx * lx, 0.0125, sz * lz);
        group.add(foot);
      }
    }

    // Rak bawah (undershelf)
    const shelf = new THREE.Mesh(new THREE.BoxGeometry(L - 0.08, 0.022, W - 0.08), primaryMat);
    shelf.position.y = Math.max(0.16, legH * 0.34);
    group.add(shelf);

    // Panel kontrol thermostat di depan
    const panelW = Math.min(0.24, L * 0.22);
    const panelH = Math.min(0.12, bodyH * 0.42);
    const panel = new THREE.Mesh(new THREE.BoxGeometry(panelW, panelH, 0.014), this.panelDarkMat);
    panel.position.set(-L * 0.3, bodyY, W / 2 + 0.007);
    group.add(panel);

    const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.016, 18), this.chromeMat);
    knob.rotation.x = Math.PI / 2;
    knob.position.set(-L * 0.3 - panelW * 0.2, bodyY, W / 2 + 0.018);
    group.add(knob);

    const pilot = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.012, 14), this.accentIndicatorMat);
    pilot.rotation.x = Math.PI / 2;
    pilot.position.set(-L * 0.3 + panelW * 0.22, bodyY, W / 2 + 0.016);
    group.add(pilot);
  }

  buildBakUrai(group, { L, W, H, t, primaryMat, cavityMat }) {
    const wheelH = 0.11;
    const legH = Math.max(0.22, H * 0.34);
    const binH = Math.max(0.24, H - legH);
    const binBottomY = legH;
    const wallT = Math.max(0.018, t);

    // Dasar bak + 4 dinding berongga sehingga bagian dalam bak terlihat nyata
    const bottom = new THREE.Mesh(new THREE.BoxGeometry(L, wallT, W), cavityMat);
    bottom.position.y = binBottomY + wallT / 2;
    group.add(bottom);

    const frontWall = new THREE.Mesh(new THREE.BoxGeometry(L, binH, wallT), primaryMat);
    frontWall.position.set(0, binBottomY + binH / 2, W / 2 - wallT / 2);
    group.add(frontWall);

    const backWall = new THREE.Mesh(new THREE.BoxGeometry(L, binH, wallT), primaryMat);
    backWall.position.set(0, binBottomY + binH / 2, -W / 2 + wallT / 2);
    group.add(backWall);

    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(wallT, binH, W - wallT * 2), primaryMat);
    leftWall.position.set(-L / 2 + wallT / 2, binBottomY + binH / 2, 0);
    group.add(leftWall);

    const rightWall = new THREE.Mesh(new THREE.BoxGeometry(wallT, binH, W - wallT * 2), primaryMat);
    rightWall.position.set(L / 2 - wallT / 2, binBottomY + binH / 2, 0);
    group.add(rightWall);

    // Lipatan bibir atas (rolled top flange)
    const rimT = 0.026;
    const rimF = new THREE.Mesh(new THREE.BoxGeometry(L + rimT * 2, 0.02, rimT * 1.4), this.chromeMat);
    rimF.position.set(0, H, W / 2);
    group.add(rimF);
    const rimB = rimF.clone();
    rimB.position.z = -W / 2;
    group.add(rimB);
    const rimL = new THREE.Mesh(new THREE.BoxGeometry(rimT * 1.4, 0.02, W + rimT * 2), this.chromeMat);
    rimL.position.set(-L / 2, H, 0);
    group.add(rimL);
    const rimR = rimL.clone();
    rimR.position.x = L / 2;
    group.add(rimR);

    // Rangka kaki siku + 4 roda kastor heavy duty
    const legSpan = Math.max(0.08, legH - wheelH);
    const lx = L / 2 - 0.08;
    const lz = W / 2 - 0.08;
    const postGeo = new THREE.BoxGeometry(0.045, legSpan, 0.045);
    const wheelGeo = new THREE.CylinderGeometry(0.045, 0.045, 0.032, 20);

    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const post = new THREE.Mesh(postGeo, primaryMat);
        post.position.set(sx * lx, wheelH + legSpan / 2, sz * lz);
        group.add(post);

        const fork = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.05, 0.046), this.chromeMat);
        fork.position.set(sx * lx, 0.075, sz * lz);
        group.add(fork);

        const wheel = new THREE.Mesh(wheelGeo, this.rubberMat);
        wheel.rotation.x = Math.PI / 2;
        wheel.position.set(sx * lx, 0.045, sz * lz);
        group.add(wheel);
      }
    }

    // Palang penguat bawah
    const brace1 = new THREE.Mesh(new THREE.BoxGeometry(L - 0.14, 0.032, 0.032), primaryMat);
    brace1.position.set(0, wheelH + 0.04, lz);
    group.add(brace1);
    const brace2 = brace1.clone();
    brace2.position.z = -lz;
    group.add(brace2);
  }

  buildBladeCustom(group, { L, W, H, components, primaryMat }) {
    // Bilah diposisikan sedikit miring di atas stand penyangga agar sisi bevel & lubang terlihat tajam
    const bladeThick = Math.max(0.018, H * 1.4);
    const bodyWidth = W * 0.76;
    const bevelWidth = W * 0.24;

    const bladeAssembly = new THREE.Group();

    // Badan bilah utama (hardened steel)
    const mainSlab = new THREE.Mesh(new THREE.BoxGeometry(L, bladeThick, bodyWidth), primaryMat);
    mainSlab.position.z = -bevelWidth / 2;
    bladeAssembly.add(mainSlab);

    // Sisi bevel mata pisau (geometri wedge krom mengilap tajam)
    const bevelShape = new THREE.Shape();
    bevelShape.moveTo(0, -bladeThick / 2);
    bevelShape.lineTo(bevelWidth, -bladeThick / 2);
    bevelShape.lineTo(bevelWidth, -bladeThick / 2 + 0.002);
    bevelShape.lineTo(0, bladeThick / 2);
    bevelShape.closePath();

    const bevelGeo = new THREE.ExtrudeGeometry(bevelShape, {
      depth: L,
      bevelEnabled: false,
    });
    bevelGeo.rotateY(Math.PI / 2);
    bevelGeo.translate(-L / 2, 0, bodyWidth / 2 - bevelWidth / 2);
    const bevelMesh = new THREE.Mesh(bevelGeo, this.chromeMat);
    bladeAssembly.add(bevelMesh);

    // Lubang mounting countersunk sinkron 100% dengan specEngine & Blueprint 2D
    const holeCount = components?.holeCount || 3;
    const holeR = Math.min(0.024, W * 0.13);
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

    // Angkat sedikit di atas dua blok dudukan inspeksi
    bladeAssembly.position.y = Math.max(0.08, W * 0.32);
    bladeAssembly.rotation.x = 0.24;
    group.add(bladeAssembly);

    const cradleGeo = new THREE.BoxGeometry(0.04, Math.max(0.06, W * 0.25), W * 0.45);
    const c1 = new THREE.Mesh(cradleGeo, this.rubberMat);
    c1.position.set(-L * 0.3, Math.max(0.03, W * 0.125), 0);
    group.add(c1);
    const c2 = c1.clone();
    c2.position.x = L * 0.3;
    group.add(c2);
  }

  buildDucting(group, { L, W, H, t, primaryMat, cavityMat }) {
    const wallT = Math.max(0.014, t);
    const flangeT = 0.022;
    const flangeOut = 0.045;
    const centerY = H / 2 + flangeOut;

    // 4 dinding saluran berongga (bisa dilihat tembus dari kedua ujung)
    const top = new THREE.Mesh(new THREE.BoxGeometry(L, wallT, W), primaryMat);
    top.position.y = centerY + H / 2 - wallT / 2;
    group.add(top);

    const bot = new THREE.Mesh(new THREE.BoxGeometry(L, wallT, W), primaryMat);
    bot.position.y = centerY - H / 2 + wallT / 2;
    group.add(bot);

    const sideF = new THREE.Mesh(new THREE.BoxGeometry(L, H - wallT * 2, wallT), primaryMat);
    sideF.position.set(0, centerY, W / 2 - wallT / 2);
    group.add(sideF);

    const sideB = sideF.clone();
    sideB.position.z = -W / 2 + wallT / 2;
    group.add(sideB);

    // Lapisan dalam tipis agar rongga terlihat berbayang alami
    const innerTop = new THREE.Mesh(new THREE.BoxGeometry(L - 0.02, 0.004, W - wallT * 2), cavityMat);
    innerTop.position.y = centerY + H / 2 - wallT - 0.002;
    group.add(innerTop);

    // Flange siku + baut krom di kedua ujung ducting
    for (const endX of [-L / 2 + flangeT / 2, L / 2 - flangeT / 2]) {
      const fTop = new THREE.Mesh(new THREE.BoxGeometry(flangeT, flangeOut, W + flangeOut * 2), this.chromeMat);
      fTop.position.set(endX, centerY + H / 2 + flangeOut / 2, 0);
      group.add(fTop);

      const fBot = fTop.clone();
      fBot.position.y = centerY - H / 2 - flangeOut / 2;
      group.add(fBot);

      const fLeft = new THREE.Mesh(new THREE.BoxGeometry(flangeT, H, flangeOut), this.chromeMat);
      fLeft.position.set(endX, centerY, W / 2 + flangeOut / 2);
      group.add(fLeft);

      const fRight = fLeft.clone();
      fRight.position.z = -W / 2 - flangeOut / 2;
      group.add(fRight);

      // 4 baut sudut di tiap flange
      const boltGeo = new THREE.CylinderGeometry(0.009, 0.009, flangeT + 0.016, 6);
      boltGeo.rotateZ(Math.PI / 2);
      for (const sy of [-1, 1]) {
        for (const sz of [-1, 1]) {
          const bolt = new THREE.Mesh(boltGeo, this.panelDarkMat);
          bolt.position.set(endX, centerY + sy * (H / 2 + flangeOut * 0.55), sz * (W / 2 + flangeOut * 0.55));
          group.add(bolt);
        }
      }
    }
  }

  buildDrinkingOutlet(group, { L, W, H, components, primaryMat, cavityMat }) {
    const basinY = H * 0.72;
    const backH = H - basinY;

    // Kabinet bawah stainless
    const cabinet = new THREE.Mesh(new THREE.BoxGeometry(L, basinY, W), primaryMat);
    cabinet.position.y = basinY / 2;
    group.add(cabinet);

    // Plinth bawah gelap
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(L - 0.04, 0.06, W - 0.04), this.rubberMat);
    plinth.position.y = 0.03;
    group.add(plinth);

    // Backsplash belakang
    const backT = Math.max(0.06, W * 0.14);
    const backsplash = new THREE.Mesh(new THREE.BoxGeometry(L, backH, backT), primaryMat);
    backsplash.position.set(0, basinY + backH / 2, -W / 2 + backT / 2);
    group.add(backsplash);

    // Cekungan basin & grate drainase krom
    const basin = new THREE.Mesh(new THREE.BoxGeometry(L - 0.08, 0.02, W - backT - 0.06), cavityMat);
    basin.position.set(0, basinY + 0.006, backT / 2);
    group.add(basin);

    const drain = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.022, 18), this.chromeMat);
    drain.position.set(0, basinY + 0.008, backT / 2);
    group.add(drain);

    // Kran push-tap dari Single Source of Truth specEngine (identik dengan Blueprint 2D: T04)
    const tapCount = components?.tapCount || 3;
    for (let i = 0; i < tapCount; i++) {
      const tx = -L / 2 + (L / (tapCount + 1)) * (i + 1);
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.03, 16), this.chromeMat);
      base.rotation.x = Math.PI / 2;
      base.position.set(tx, basinY + backH * 0.56, -W / 2 + backT + 0.015);
      group.add(base);

      const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.09, 14), this.chromeMat);
      spout.rotation.x = Math.PI / 2;
      spout.position.set(tx, basinY + backH * 0.56, -W / 2 + backT + 0.065);
      group.add(spout);

      const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.007, 0.045, 14), this.chromeMat);
      nozzle.position.set(tx, basinY + backH * 0.56 - 0.022, -W / 2 + backT + 0.105);
      group.add(nozzle);

      const lever = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.055, 0.008), this.accentIndicatorMat);
      lever.position.set(tx, basinY + backH * 0.42, -W / 2 + backT + 0.07);
      group.add(lever);
    }
  }

  buildCustomMachine(group, { L, W, H, primaryMat, cavityMat }) {
    const baseH = 0.09;
    const bodyH = H * 0.64;
    const hopperH = H - baseH - bodyH;

    // Rangka alas baja heavy duty
    const skid = new THREE.Mesh(new THREE.BoxGeometry(L + 0.04, baseH, W + 0.04), this.panelDarkMat);
    skid.position.y = baseH / 2;
    group.add(skid);

    // Enclosure utama mesin
    const cabinet = new THREE.Mesh(new THREE.BoxGeometry(L, bodyH, W), primaryMat);
    cabinet.position.y = baseH + bodyH / 2;
    group.add(cabinet);

    // Pintu servis & gagang krom
    const door = new THREE.Mesh(new THREE.BoxGeometry(L * 0.46, bodyH * 0.74, 0.014), cavityMat);
    door.position.set(L * 0.18, baseH + bodyH * 0.5, W / 2 + 0.008);
    group.add(door);

    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.14, 0.032), this.chromeMat);
    handle.position.set(L * 0.36, baseH + bodyH * 0.52, W / 2 + 0.022);
    group.add(handle);

    // Panel kontrol industri + tombol start/stop
    const ctrlW = Math.min(0.32, L * 0.28);
    const ctrlH = Math.min(0.42, bodyH * 0.54);
    const ctrl = new THREE.Mesh(new THREE.BoxGeometry(ctrlW, ctrlH, 0.08), this.panelDarkMat);
    ctrl.position.set(-L * 0.28, baseH + bodyH * 0.58, W / 2 + 0.04);
    group.add(ctrl);

    const screen = new THREE.Mesh(new THREE.BoxGeometry(ctrlW * 0.72, ctrlH * 0.34, 0.01), this.chromeMat);
    screen.position.set(-L * 0.28, baseH + bodyH * 0.66, W / 2 + 0.082);
    group.add(screen);

    const eStop = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.028, 18), this.accentIndicatorMat);
    eStop.rotation.x = Math.PI / 2;
    eStop.position.set(-L * 0.28, baseH + bodyH * 0.48, W / 2 + 0.09);
    group.add(eStop);

    // Corong hopper atas (piramida terbalik)
    const hopperR = Math.min(L, W) * 0.44;
    const hopper = new THREE.Mesh(
      new THREE.CylinderGeometry(hopperR, hopperR * 0.42, Math.max(0.18, hopperH), 4),
      primaryMat,
    );
    hopper.rotation.y = Math.PI / 4;
    hopper.position.y = baseH + bodyH + Math.max(0.18, hopperH) / 2;
    group.add(hopper);

    // Motor penggerak silinder di samping
    const motorR = Math.min(0.16, bodyH * 0.22);
    const motor = new THREE.Mesh(new THREE.CylinderGeometry(motorR, motorR, 0.32, 22), this.panelDarkMat);
    motor.rotation.z = Math.PI / 2;
    motor.position.set(L / 2 + 0.16, baseH + bodyH * 0.35, 0);
    group.add(motor);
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
    const offset = 0.14;

    // Garis panjang P (sumbu X)
    const pPts = [
      new THREE.Vector3(-L / 2, 0.005, W / 2 + offset),
      new THREE.Vector3(L / 2, 0.005, W / 2 + offset),
    ];
    g.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pPts), lineMat));

    // Garis lebar L (sumbu Z)
    const wPts = [
      new THREE.Vector3(L / 2 + offset, 0.005, -W / 2),
      new THREE.Vector3(L / 2 + offset, 0.005, W / 2),
    ];
    g.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(wPts), lineMat));

    // Garis tinggi T (sumbu Y)
    const hPts = [
      new THREE.Vector3(-L / 2 - offset, 0, -W / 2),
      new THREE.Vector3(-L / 2 - offset, H, -W / 2),
    ];
    g.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(hPts), lineMat));

    this.dimGroup = g;
    this.scene.add(g);
  }

  fitCameraToGroup(group) {
    const box = new THREE.Box3().setFromObject(group);
    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());
    const maxDim = Math.max(size.x, size.y, size.z, 0.45);
    const fovRad = (this.camera.fov * Math.PI) / 180;
    const dist = (maxDim / (2 * Math.tan(fovRad / 2))) * 1.62;

    this.controls.target.copy(center);
    this.camera.position.set(center.x + dist * 0.72, center.y + dist * 0.48, center.z + dist * 0.85);
    this.controls.update();
    this.requestRender();
  }

  resetCamera() {
    if (this.productGroup) {
      this.fitCameraToGroup(this.productGroup);
    }
  }

  requestRender() {
    if (this.disposed || !this.renderer) return;
    this.needsRender = true;
    if (!this.rafId) {
      this.rafId = requestAnimationFrame(() => this.renderFrame());
    }
  }

  renderFrame() {
    this.rafId = null;
    if (this.disposed || !this.renderer) return;
    const moved = this.controls.update();
    this.renderer.render(this.scene, this.camera);
    if (moved) {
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
    this.rubberMat?.dispose();
    this.panelDarkMat?.dispose();
    this.accentIndicatorMat?.dispose();
    this.envRenderTarget?.dispose();
    this.controls?.dispose();
    this.renderer?.dispose();
  }
}
