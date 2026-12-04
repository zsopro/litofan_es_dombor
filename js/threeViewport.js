/**
 * js/threeViewport.js
 * Valódi térfogatú 3D renderelő Dombor és Litofán módhoz.
 * Körkörös/íves alakzatoknál és kereteknél sugárirányú (poláris) szegmentált hálót épít
 * a fűrészfogas négyzetrács-lépcsők megszüntetésére, bilineáris magasságmintavételezéssel.
 */

import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";

const RADIAL_SHAPES = new Set(["circle", "oval", "ring", "semicircle", "cylinder", "sphere", "cone"]);

export class ThreeViewport {
  constructor(containerEl) {
    this.containerEl = containerEl;
    this.webglAvailable = false;
    this.scene = null;
    this.camera = null;
    this.renderer = null;
    this.controls = null;
    this.meshGroup = null;
    this.backLight = null;
    this.lastModelData = null;
    this.lastMaterialPreset = "pla_white";
    this.lastBacklit = true;
    this._initialized = false;

    if (document.readyState === "complete") {
      requestAnimationFrame(() => this.init());
    } else {
      window.addEventListener("load", () => {
        requestAnimationFrame(() => this.init());
      }, { once: true });
    }
  }

  init() {
    if (this._initialized || !this.containerEl) return;
    this._initialized = true;

    const width = Math.max(1, this.containerEl.clientWidth || 640);
    const height = Math.max(1, this.containerEl.clientHeight || 420);

    const renderer = this.createRendererSafe(width, height);
    if (!renderer) {
      this.webglAvailable = false;
      this.renderFallback2D();
      return;
    }

    this.webglAvailable = true;
    this.renderer = renderer;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x101520);

    this.camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 2000);
    this.camera.position.set(0, -135, 95);

    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = true;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;

    const dom = this.renderer.domElement;
    dom.style.display = "block";
    dom.style.width = "100%";
    dom.style.height = "100%";
    dom.style.touchAction = "none";

    dom.addEventListener("webglcontextlost", (e) => {
      e.preventDefault();
      this.webglAvailable = false;
      this.renderFallback2D();
    });

    this.containerEl.innerHTML = "";
    this.containerEl.appendChild(dom);

    this.controls = new OrbitControls(this.camera, dom);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.minDistance = 20;
    this.controls.maxDistance = 550;

    this.setupLighting();
    this.meshGroup = new THREE.Group();
    this.scene.add(this.meshGroup);

    if (this.lastModelData) {
      this.updateSolidMesh(this.lastModelData, this.lastMaterialPreset, this.lastBacklit);
    }

    this.bindResize();
    this.animate();
  }

  createRendererSafe(width, height) {
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;

    const opts = {
      antialias: true,
      failIfMajorPerformanceCaveat: false,
      powerPreference: "default"
    };

    try {
      const gl =
        canvas.getContext("webgl2", opts) ||
        canvas.getContext("webgl", opts) ||
        canvas.getContext("experimental-webgl", opts);
      if (!gl) return null;

      const renderer = new THREE.WebGLRenderer({
        canvas,
        context: gl,
        antialias: true,
        powerPreference: "default"
      });
      return renderer && renderer.getContext() ? renderer : null;
    } catch (_) {
      return null;
    }
  }

  setupLighting() {
    const ambient = new THREE.AmbientLight(0xdbe7ff, 0.55);
    this.scene.add(ambient);

    const keyLight = new THREE.DirectionalLight(0xffffff, 1.55);
    keyLight.position.set(85, -105, 145);
    keyLight.castShadow = true;
    this.scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x93c5fd, 0.85);
    rimLight.position.set(-95, 95, -90);
    this.scene.add(rimLight);

    this.backLight = new THREE.PointLight(0xfff4d6, 1.8, 260);
    this.backLight.position.set(0, 0, -45);
    this.scene.add(this.backLight);

    const grid = new THREE.GridHelper(180, 18, 0x2c3648, 0x1a2230);
    grid.rotation.x = Math.PI / 2;
    this.scene.add(grid);
  }

  sampleGridBilinear(grid, cols, rows, widthMm, heightMm, x, y) {
    const halfW = widthMm / 2;
    const halfH = heightMm / 2;
    const u = ((x + halfW) / Math.max(1e-6, widthMm)) * (cols - 1);
    const v = ((y + halfH) / Math.max(1e-6, heightMm)) * (rows - 1);

    const c0 = Math.max(0, Math.min(cols - 1, Math.floor(u)));
    const r0 = Math.max(0, Math.min(rows - 1, Math.floor(v)));
    const c1 = Math.min(cols - 1, c0 + 1);
    const r1 = Math.min(rows - 1, r0 + 1);

    const fc = Math.max(0, Math.min(1, u - c0));
    const fr = Math.max(0, Math.min(1, v - r0));

    const v00 = grid[r0 * cols + c0];
    const v10 = grid[r0 * cols + c1];
    const v01 = grid[r1 * cols + c0];
    const v11 = grid[r1 * cols + c1];

    const top = v00 * (1 - fc) + v10 * fc;
    const bot = v01 * (1 - fc) + v11 * fc;
    return top * (1 - fr) + bot * fr;
  }

  buildRadialSmoothGeometry(modelData) {
    const {
      cols, rows, widthMm, heightMm, frontZ, backZ,
      frameEnabled, frameOuterDiameterMm, frameInnerDiameterMm,
      twoSided, baseThicknessMm, reliefDepthMm, mode, minLithoMm, maxLithoMm, shapeId
    } = modelData;

    const segs = 224;
    const rings = 44;

    const hasFrame = Boolean(frameEnabled);
    const outerRx = hasFrame ? (frameOuterDiameterMm / 2) : (widthMm / 2);
    const outerRy = hasFrame ? (frameOuterDiameterMm / 2) : (heightMm / 2);
    const ovalScaleY = shapeId === "oval" ? 0.72 : 1.0;

    const innerScale = hasFrame
      ? Math.max(0.05, Math.min(0.98, frameInnerDiameterMm / Math.max(1, frameOuterDiameterMm)))
      : 1.0;

    const halfCore = (Number(baseThicknessMm) || 1.8) / 2;
    const relDepth = Number(reliefDepthMm) || 2.2;
    const frameTopZ = mode === "lithophane"
      ? Math.max(Number(maxLithoMm) || 3.2, (Number(minLithoMm) || 0.8) + 1.2)
      : halfCore + relDepth * 1.15;
    const frameBotZ = mode === "lithophane" ? 0 : (twoSided ? -frameTopZ : 0);

    const positions = [];
    const indices = [];

    // Every ring k in [0..rings] has (segs + 1) vertices around angle
    // Top ring indices: topIdx(k, s) = (k * (segs + 1) + s) * 2
    // Bot ring indices: botIdx(k, s) = topIdx(k, s) + 1
    const topV = (k, s) => (k * (segs + 1) + s) * 2;
    const botV = (k, s) => topV(k, s) + 1;

    for (let k = 0; k <= rings; k++) {
      const t = k / rings; // 0 = center/inner, 1 = outer perimeter
      for (let s = 0; s <= segs; s++) {
        const theta = (s / segs) * Math.PI * 2;
        const cosT = Math.cos(theta);
        const sinT = Math.sin(theta);

        let x, y, zTop, zBot;
        if (hasFrame) {
          // 0..0.82: inner artwork disk, 0.82..0.86: inner step, 0.86..1.0: smooth outer frame ring
          if (t <= 0.82) {
            const rt = (t / 0.82) * innerScale;
            x = cosT * outerRx * rt;
            y = sinT * outerRy * rt * ovalScaleY;
            zTop = this.sampleGridBilinear(frontZ, cols, rows, widthMm, heightMm, x, y);
            zBot = this.sampleGridBilinear(backZ, cols, rows, widthMm, heightMm, x, y);
          } else if (t <= 0.86) {
            const st = (t - 0.82) / 0.04;
            x = cosT * outerRx * innerScale;
            y = sinT * outerRy * innerScale * ovalScaleY;
            const innerZTop = this.sampleGridBilinear(frontZ, cols, rows, widthMm, heightMm, x, y);
            const innerZBot = this.sampleGridBilinear(backZ, cols, rows, widthMm, heightMm, x, y);
            zTop = innerZTop * (1 - st) + frameTopZ * st;
            zBot = innerZBot * (1 - st) + frameBotZ * st;
          } else {
            const ft = (t - 0.86) / 0.14;
            const rFrac = innerScale + ft * (1.0 - innerScale);
            x = cosT * outerRx * rFrac;
            y = sinT * outerRy * rFrac * ovalScaleY;
            zTop = frameTopZ;
            zBot = frameBotZ;
          }
        } else {
          x = cosT * outerRx * t;
          y = sinT * outerRy * t * ovalScaleY;
          zTop = this.sampleGridBilinear(frontZ, cols, rows, widthMm, heightMm, x, y);
          zBot = this.sampleGridBilinear(backZ, cols, rows, widthMm, heightMm, x, y);
        }

        positions.push(x, y, zTop);
        positions.push(x, y, zBot);
      }
    }

    for (let k = 0; k < rings; k++) {
      for (let s = 0; s < segs; s++) {
        const t00 = topV(k, s);
        const t10 = topV(k, s + 1);
        const t01 = topV(k + 1, s);
        const t11 = topV(k + 1, s + 1);
        indices.push(t00, t10, t11, t00, t11, t01);

        const b00 = botV(k, s);
        const b10 = botV(k, s + 1);
        const b01 = botV(k + 1, s);
        const b11 = botV(k + 1, s + 1);
        indices.push(b00, b11, b10, b00, b01, b11);
      }
    }

    // Smooth outer cylindrical/elliptical rim wall along k = rings
    const kRim = rings;
    for (let s = 0; s < segs; s++) {
      const t0 = topV(kRim, s);
      const t1 = topV(kRim, s + 1);
      const b0 = botV(kRim, s);
      const b1 = botV(kRim, s + 1);
      indices.push(b0, b1, t1, b0, t1, t0);
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    return geometry;
  }

  updateSolidMesh(modelData, materialPreset = "pla_white", backlit = true) {
    this.lastModelData = modelData;
    this.lastMaterialPreset = materialPreset;
    this.lastBacklit = backlit;

    if (!this.webglAvailable || !this.scene || !this.meshGroup) {
      if (!this._initialized) return;
      this.renderFallback2D();
      return;
    }

    while (this.meshGroup.children.length > 0) {
      const child = this.meshGroup.children[0];
      child.geometry?.dispose();
      child.material?.dispose();
      this.meshGroup.remove(child);
    }

    if (this.backLight) {
      this.backLight.intensity = (modelData.mode === "lithophane" && backlit) ? 3.2 : 0.6;
    }

    let geometry;
    if (RADIAL_SHAPES.has(modelData.shapeId)) {
      geometry = this.buildRadialSmoothGeometry(modelData);
    } else {
      const { cols, rows, widthMm, heightMm, mask, frontZ, backZ } = modelData;
      const stepX = widthMm / Math.max(1, cols - 1);
      const stepY = heightMm / Math.max(1, rows - 1);
      const halfW = widthMm / 2;
      const halfH = heightMm / 2;

      const positions = [];
      const indices = [];

      const topMap = new Int32Array(cols * rows).fill(-1);
      const botMap = new Int32Array(cols * rows).fill(-1);

      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const idx = r * cols + c;
          if (!mask[idx]) continue;

          const x = -halfW + c * stepX;
          const y = -halfH + r * stepY;

          topMap[idx] = positions.length / 3;
          positions.push(x, y, frontZ[idx]);

          botMap[idx] = positions.length / 3;
          positions.push(x, y, backZ[idx]);
        }
      }

      const isIn = (r, c) => r >= 0 && r < rows && c >= 0 && c < cols && mask[r * cols + c] === 1;

      for (let r = 0; r < rows - 1; r++) {
        for (let c = 0; c < cols - 1; c++) {
          const i00 = r * cols + c;
          const i10 = r * cols + (c + 1);
          const i01 = (r + 1) * cols + c;
          const i11 = (r + 1) * cols + (c + 1);

          if (!mask[i00] || !mask[i10] || !mask[i01] || !mask[i11]) continue;

          const t00 = topMap[i00], t10 = topMap[i10], t01 = topMap[i01], t11 = topMap[i11];
          indices.push(t00, t10, t11, t00, t11, t01);

          const b00 = botMap[i00], b10 = botMap[i10], b01 = botMap[i01], b11 = botMap[i11];
          indices.push(b00, b11, b10, b00, b01, b11);

          if (!isIn(r - 1, c) || !isIn(r - 1, c + 1)) {
            indices.push(b00, b10, t10, b00, t10, t00);
          }
          if (!isIn(r + 2, c) || !isIn(r + 2, c + 1)) {
            indices.push(b11, b01, t01, b11, t01, t11);
          }
          if (!isIn(r, c - 1) || !isIn(r + 1, c - 1)) {
            indices.push(b01, b00, t00, b01, t00, t01);
          }
          if (!isIn(r, c + 2) || !isIn(r + 1, c + 2)) {
            indices.push(b10, b11, t11, b10, t11, t10);
          }
        }
      }

      geometry = new THREE.BufferGeometry();
      geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
      geometry.setIndex(indices);
      geometry.computeVertexNormals();
    }

    const material = this.createMaterial(modelData.mode, materialPreset, backlit);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    this.meshGroup.add(mesh);
  }

  createMaterial(mode, preset, backlit) {
    if (mode === "lithophane") {
      return new THREE.MeshStandardMaterial({
        color: 0xf8fafc,
        roughness: 0.35,
        metalness: 0.02,
        emissive: backlit ? new THREE.Color(0xfff1cc) : new THREE.Color(0x000000),
        emissiveIntensity: backlit ? 0.32 : 0.0
      });
    }

    switch (preset) {
      case "silk_white":
        return new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.24, metalness: 0.25 });
      case "gold":
        return new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.28, metalness: 0.55 });
      case "marble":
        return new THREE.MeshStandardMaterial({ color: 0xdbe2ec, roughness: 0.72, metalness: 0.05 });
      case "bronze":
        return new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.32, metalness: 0.5 });
      case "pla_white":
      default:
        return new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.45, metalness: 0.08 });
    }
  }

  renderFallback2D() {
    this.containerEl.innerHTML = `
      <div style="width:100%;height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;padding:14px;text-align:center;color:#cbd5e1;">
        <div style="font-size:0.9rem;font-weight:600;color:#93c5fd;">WebGL nem érhető el ezen a böngészőn (2D vastagságtér előnézet)</div>
        <canvas id="fallbackThicknessCanvas" width="300" height="200" style="border:1px solid #283246;border-radius:8px;max-width:100%;"></canvas>
      </div>
    `;
    const canvas = this.containerEl.querySelector("#fallbackThicknessCanvas");
    if (!canvas || !this.lastModelData) return;
    const ctx = canvas.getContext("2d");
    const { cols, rows, mask, thicknessGrid } = this.lastModelData;
    let maxT = 0.01;
    for (let i = 0; i < thicknessGrid.length; i++) {
      if (mask[i] && thicknessGrid[i] > maxT) maxT = thicknessGrid[i];
    }
    const img = ctx.createImageData(canvas.width, canvas.height);
    for (let py = 0; py < canvas.height; py++) {
      const r = Math.min(rows - 1, Math.floor((py / canvas.height) * rows));
      for (let px = 0; px < canvas.width; px++) {
        const c = Math.min(cols - 1, Math.floor((px / canvas.width) * cols));
        const idx = (rows - 1 - r) * cols + c;
        const p = (py * canvas.width + px) * 4;
        if (!mask[idx]) {
          img.data[p] = 16; img.data[p + 1] = 21; img.data[p + 2] = 32; img.data[p + 3] = 255;
        } else {
          const v = Math.round(60 + (thicknessGrid[idx] / maxT) * 180);
          img.data[p] = v; img.data[p + 1] = v; img.data[p + 2] = Math.min(255, v + 18); img.data[p + 3] = 255;
        }
      }
    }
    ctx.putImageData(img, 0, 0);
  }

  bindResize() {
    if (!this.renderer || !this.camera) return;
    window.addEventListener("resize", () => {
      const w = Math.max(1, this.containerEl.clientWidth);
      const h = Math.max(1, this.containerEl.clientHeight);
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h);
    });
  }

  animate() {
    if (!this.webglAvailable || !this.renderer || !this.scene || !this.camera) return;
    requestAnimationFrame(() => this.animate());
    this.controls?.update();
    this.renderer.render(this.scene, this.camera);
  }
}





















/**  OLD
 * js/threeViewport.js
 * Valódi térfogatú 3D renderelő Dombor és Litofán módhoz, a teljes oldalbetöltés (window load)
 * után történő biztonságos méretlekéréssel, hogy ne keletkezzen korai elrendezés-figyelmeztetés.
 */

/*import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";

export class ThreeViewport {
  constructor(containerEl) {
    this.containerEl = containerEl;
    this.webglAvailable = false;
    this.scene = null;
    this.camera = null;
    this.renderer = null;
    this.controls = null;
    this.meshGroup = null;
    this.backLight = null;
    this.lastModelData = null;
    this.lastMaterialPreset = "pla_white";
    this.lastBacklit = true;
    this._initialized = false;

    if (document.readyState === "complete") {
      requestAnimationFrame(() => this.init());
    } else {
      window.addEventListener("load", () => {
        requestAnimationFrame(() => this.init());
      }, { once: true });
    }
  }

  init() {
    if (this._initialized || !this.containerEl) return;
    this._initialized = true;

    const width = Math.max(1, this.containerEl.clientWidth || 640);
    const height = Math.max(1, this.containerEl.clientHeight || 420);

    const renderer = this.createRendererSafe(width, height);
    if (!renderer) {
      this.webglAvailable = false;
      this.renderFallback2D();
      return;
    }

    this.webglAvailable = true;
    this.renderer = renderer;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x101520);

    this.camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 2000);
    this.camera.position.set(0, -135, 95);

    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = true;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;

    const dom = this.renderer.domElement;
    dom.style.display = "block";
    dom.style.width = "100%";
    dom.style.height = "100%";
    dom.style.touchAction = "none";

    dom.addEventListener("webglcontextlost", (e) => {
      e.preventDefault();
      this.webglAvailable = false;
      this.renderFallback2D();
    });

    this.containerEl.innerHTML = "";
    this.containerEl.appendChild(dom);

    this.controls = new OrbitControls(this.camera, dom);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.minDistance = 20;
    this.controls.maxDistance = 550;

    this.setupLighting();
    this.meshGroup = new THREE.Group();
    this.scene.add(this.meshGroup);

    if (this.lastModelData) {
      this.updateSolidMesh(this.lastModelData, this.lastMaterialPreset, this.lastBacklit);
    }

    this.bindResize();
    this.animate();
  }

  createRendererSafe(width, height) {
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;

    const opts = {
      antialias: false,
      failIfMajorPerformanceCaveat: false,
      powerPreference: "default"
    };

    try {
      const gl =
        canvas.getContext("webgl2", opts) ||
        canvas.getContext("webgl", opts) ||
        canvas.getContext("experimental-webgl", opts);
      if (!gl) return null;

      const renderer = new THREE.WebGLRenderer({
        canvas,
        context: gl,
        antialias: false,
        powerPreference: "default"
      });
      return renderer && renderer.getContext() ? renderer : null;
    } catch (_) {
      return null;
    }
  }

  setupLighting() {
    const ambient = new THREE.AmbientLight(0xdbe7ff, 0.55);
    this.scene.add(ambient);

    const keyLight = new THREE.DirectionalLight(0xffffff, 1.55);
    keyLight.position.set(85, -105, 145);
    keyLight.castShadow = true;
    this.scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x93c5fd, 0.85);
    rimLight.position.set(-95, 95, -90);
    this.scene.add(rimLight);

    this.backLight = new THREE.PointLight(0xfff4d6, 1.8, 260);
    this.backLight.position.set(0, 0, -45);
    this.scene.add(this.backLight);

    const grid = new THREE.GridHelper(180, 18, 0x2c3648, 0x1a2230);
    grid.rotation.x = Math.PI / 2;
    this.scene.add(grid);
  }

  updateSolidMesh(modelData, materialPreset = "pla_white", backlit = true) {
    this.lastModelData = modelData;
    this.lastMaterialPreset = materialPreset;
    this.lastBacklit = backlit;

    if (!this.webglAvailable || !this.scene || !this.meshGroup) {
      if (!this._initialized) return;
      this.renderFallback2D();
      return;
    }

    while (this.meshGroup.children.length > 0) {
      const child = this.meshGroup.children[0];
      child.geometry?.dispose();
      child.material?.dispose();
      this.meshGroup.remove(child);
    }

    if (this.backLight) {
      this.backLight.intensity = (modelData.mode === "lithophane" && backlit) ? 3.2 : 0.6;
    }

    const { cols, rows, widthMm, heightMm, mask, frontZ, backZ } = modelData;
    const stepX = widthMm / Math.max(1, cols - 1);
    const stepY = heightMm / Math.max(1, rows - 1);
    const halfW = widthMm / 2;
    const halfH = heightMm / 2;

    const positions = [];
    const indices = [];

    const topMap = new Int32Array(cols * rows).fill(-1);
    const botMap = new Int32Array(cols * rows).fill(-1);

    const hasMask = (r, c) => r >= 0 && r < rows && c >= 0 && c < cols && mask[r * cols + c] === 1;

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const idx = r * cols + c;
        if (!mask[idx]) continue;

        let x = -halfW + c * stepX;
        let y = -halfH + r * stepY;

        // Ha a rács-csúcs határvonalon van (nem minden szomszédos cella maszkos), finoman simítjuk az XY pozíciót
        const n0 = hasMask(r - 1, c - 1);
        const n1 = hasMask(r - 1, c);
        const n2 = hasMask(r, c - 1);
        const n3 = hasMask(r, c);
        const countIn = (n0 ? 1 : 0) + (n1 ? 1 : 0) + (n2 ? 1 : 0) + (n3 ? 1 : 0);

        if (countIn > 0 && countIn < 4) {
          let sx = 0, sy = 0, sw = 0;
          for (let dr = -1; dr <= 1; dr++) {
            const nr = r + dr;
            if (nr < 0 || nr >= rows) continue;
            for (let dc = -1; dc <= 1; dc++) {
              const nc = c + dc;
              if (nc < 0 || nc >= cols) continue;
              if (mask[nr * cols + nc]) {
                const w = (dr === 0 && dc === 0) ? 2 : 1;
                sx += (-halfW + nc * stepX) * w;
                sy += (-halfH + nr * stepY) * w;
                sw += w;
              }
            }
          }
          if (sw > 0) {
            x = x * 0.45 + (sx / sw) * 0.55;
            y = y * 0.45 + (sy / sw) * 0.55;
          }
        }

        topMap[idx] = positions.length / 3;
        positions.push(x, y, frontZ[idx]);

        botMap[idx] = positions.length / 3;
        positions.push(x, y, backZ[idx]);
      }
    }

    const isIn = (r, c) => r >= 0 && r < rows && c >= 0 && c < cols && mask[r * cols + c] === 1;

    for (let r = 0; r < rows - 1; r++) {
      for (let c = 0; c < cols - 1; c++) {
        const i00 = r * cols + c;
        const i10 = r * cols + (c + 1);
        const i01 = (r + 1) * cols + c;
        const i11 = (r + 1) * cols + (c + 1);

        if (!mask[i00] || !mask[i10] || !mask[i01] || !mask[i11]) continue;

        const t00 = topMap[i00], t10 = topMap[i10], t01 = topMap[i01], t11 = topMap[i11];
        indices.push(t00, t10, t11, t00, t11, t01);

        const b00 = botMap[i00], b10 = botMap[i10], b01 = botMap[i01], b11 = botMap[i11];
        indices.push(b00, b11, b10, b00, b01, b11);

        if (!isIn(r - 1, c) || !isIn(r - 1, c + 1)) {
          indices.push(b00, b10, t10, b00, t10, t00);
        }
        if (!isIn(r + 2, c) || !isIn(r + 2, c + 1)) {
          indices.push(b11, b01, t01, b11, t01, t11);
        }
        if (!isIn(r, c - 1) || !isIn(r + 1, c - 1)) {
          indices.push(b01, b00, t00, b01, t00, t01);
        }
        if (!isIn(r, c + 2) || !isIn(r + 1, c + 2)) {
          indices.push(b10, b11, t11, b10, t11, t10);
        }
      }
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();

    const material = this.createMaterial(modelData.mode, materialPreset, backlit);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    this.meshGroup.add(mesh);
  }

  createMaterial(mode, preset, backlit) {
    if (mode === "lithophane") {
      return new THREE.MeshStandardMaterial({
        color: 0xf8fafc,
        roughness: 0.35,
        metalness: 0.02,
        emissive: backlit ? new THREE.Color(0xfff1cc) : new THREE.Color(0x000000),
        emissiveIntensity: backlit ? 0.32 : 0.0
      });
    }

    switch (preset) {
      case "silk_white":
        return new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.24, metalness: 0.25 });
      case "gold":
        return new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.28, metalness: 0.55 });
      case "marble":
        return new THREE.MeshStandardMaterial({ color: 0xdbe2ec, roughness: 0.72, metalness: 0.05 });
      case "bronze":
        return new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.32, metalness: 0.5 });
      case "pla_white":
      default:
        return new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.45, metalness: 0.08 });
    }
  }

  renderFallback2D() {
    this.containerEl.innerHTML = `
      <div style="width:100%;height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;padding:14px;text-align:center;color:#cbd5e1;">
        <div style="font-size:0.9rem;font-weight:600;color:#93c5fd;">WebGL nem érhető el ezen a böngészőn (2D vastagságtér előnézet)</div>
        <canvas id="fallbackThicknessCanvas" width="300" height="200" style="border:1px solid #283246;border-radius:8px;max-width:100%;"></canvas>
      </div>
    `;
    const canvas = this.containerEl.querySelector("#fallbackThicknessCanvas");
    if (!canvas || !this.lastModelData) return;
    const ctx = canvas.getContext("2d");
    const { cols, rows, mask, thicknessGrid } = this.lastModelData;
    let maxT = 0.01;
    for (let i = 0; i < thicknessGrid.length; i++) {
      if (mask[i] && thicknessGrid[i] > maxT) maxT = thicknessGrid[i];
    }
    const img = ctx.createImageData(canvas.width, canvas.height);
    for (let py = 0; py < canvas.height; py++) {
      const r = Math.min(rows - 1, Math.floor((py / canvas.height) * rows));
      for (let px = 0; px < canvas.width; px++) {
        const c = Math.min(cols - 1, Math.floor((px / canvas.width) * cols));
        const idx = (rows - 1 - r) * cols + c;
        const p = (py * canvas.width + px) * 4;
        if (!mask[idx]) {
          img.data[p] = 16; img.data[p + 1] = 21; img.data[p + 2] = 32; img.data[p + 3] = 255;
        } else {
          const v = Math.round(60 + (thicknessGrid[idx] / maxT) * 180);
          img.data[p] = v; img.data[p + 1] = v; img.data[p + 2] = Math.min(255, v + 18); img.data[p + 3] = 255;
        }
      }
    }
    ctx.putImageData(img, 0, 0);
  }

  bindResize() {
    if (!this.renderer || !this.camera) return;
    window.addEventListener("resize", () => {
      const w = Math.max(1, this.containerEl.clientWidth);
      const h = Math.max(1, this.containerEl.clientHeight);
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h);
    });
  }

  animate() {
    if (!this.webglAvailable || !this.renderer || !this.scene || !this.camera) return;
    requestAnimationFrame(() => this.animate());
    this.controls?.update();
    this.renderer.render(this.scene, this.camera);
  }
}*/
