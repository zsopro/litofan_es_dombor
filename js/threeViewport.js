/**
 * js/threeViewport.js
 * Asztali és mobil Three.js / WebGL előnézeti renderelő.
 * Kezeli a desktop Chrome/Edge ANGLE/EGL/GPU hibákat, több WebGL inicializálási
 * módot és tiszta 2D magasságtér-előnézeti tartalékot (fallback) biztosít, ha az adott
 * számítógépes böngészőben nincs elérhető WebGL driver/kontextus.
 */

import * as THREE from "three";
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
    this.lastHeightData = null;
    this.lastMaterialPreset = "pla_white";
    this._rafId = null;
    this._failureReason = "";

    this.init();
  }

  init() {
    if (!this.containerEl) return;
    const width = Math.max(1, this.containerEl.clientWidth || 640);
    const height = Math.max(1, this.containerEl.clientHeight || 400);

    const renderer = this.createResilientRenderer(width, height);
    if (!renderer) {
      this.webglAvailable = false;
      this.renderFallbackView();
      this.bindFallbackResize();
      return;
    }

    this.webglAvailable = true;
    this.renderer = renderer;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x11151d);

    this.camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 2000);
    this.camera.position.set(0, -145, 115);

    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;

    const dom = this.renderer.domElement;
    dom.style.touchAction = "none";
    dom.style.display = "block";
    dom.style.width = "100%";
    dom.style.height = "100%";

    dom.addEventListener("webglcontextlost", (event) => {
      event.preventDefault();
      this.webglAvailable = false;
      this._failureReason = "WebGL kontextus megszakadt (context lost).";
      this.renderFallbackView();
    }, false);

    this.containerEl.innerHTML = "";
    this.containerEl.appendChild(dom);

    this.controls = new OrbitControls(this.camera, dom);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.enableZoom = true;
    this.controls.enableRotate = true;
    this.controls.enablePan = true;
    this.controls.zoomSpeed = 1.15;
    this.controls.minDistance = 20;
    this.controls.maxDistance = 600;

    this.setupLighting();
    this.meshGroup = new THREE.Group();
    this.scene.add(this.meshGroup);

    if (this.lastHeightData) {
      this.updateEmbossMesh(this.lastHeightData, this.lastMaterialPreset);
    }

    this.bindTouchPinchFallback();
    this.bindResize();
    this.animate();
  }

  /**
   * Több lépcsős WebGL inicializálás: különböző kontextus-opciókkal és canvas-példányokkal
   * próbálkozik, hogy elkerülje az ANGLE/EGL driver-hibákat ahol lehetséges.
   */
  createResilientRenderer(width, height) {
    const contextOptionsList = [
      { antialias: true, powerPreference: "default", failIfMajorPerformanceCaveat: false, preserveDrawingBuffer: true, alpha: false },
      { antialias: false, powerPreference: "low-power", failIfMajorPerformanceCaveat: false, preserveDrawingBuffer: true, alpha: false },
      { antialias: false, powerPreference: "high-performance", failIfMajorPerformanceCaveat: false, preserveDrawingBuffer: false, alpha: false }
    ];

    const contextTypes = ["webgl2", "webgl", "experimental-webgl"];

    for (const opts of contextOptionsList) {
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;

      for (const ctxType of contextTypes) {
        try {
          const gl = canvas.getContext(ctxType, opts);
          if (!gl) continue;

          const renderer = new THREE.WebGLRenderer({
            canvas,
            context: gl,
            antialias: opts.antialias,
            powerPreference: opts.powerPreference,
            preserveDrawingBuffer: opts.preserveDrawingBuffer,
            alpha: opts.alpha
          });

          if (renderer.getContext()) {
            return renderer;
          }
        } catch (err) {
          this._failureReason = err?.message || String(err);
        }
      }
    }

    // Végső próbálkozás közvetlenül a Three.js WebGLRenderer konstruktorral
    try {
      const fallbackRenderer = new THREE.WebGLRenderer({
        antialias: false,
        powerPreference: "low-power",
        failIfMajorPerformanceCaveat: false
      });
      if (fallbackRenderer.getContext()) {
        return fallbackRenderer;
      }
    } catch (err) {
      this._failureReason = err?.message || "FEATURE_FAILURE_EGL_NO_CONFIG / WebGL driver nem elérhető";
    }

    return null;
  }

  renderFallbackView() {
    this.containerEl.innerHTML = `
      <div style="
        width:100%;height:100%;display:flex;flex-direction:column;align-items:center;
        justify-content:center;padding:16px;text-align:center;gap:10px;
        background:radial-gradient(circle at center,#182030 0%,#0f131b 100%);color:#e2e8f0;
      ">
        <div style="font-size:0.95rem;font-weight:600;color:#93c5fd;">
          3D WebGL előnézet ezen a számítógépes böngészőn nem indítható el
        </div>
        <div style="font-size:0.8rem;max-width:520px;line-height:1.45;color:#9aa6bc;">
          A böngésző GPU / ANGLE rétege nem tudott WebGL kontextust létrehozni (gyakori ok: letiltott hardveres gyorsítás,
          régi/hiányzó GPU driver vagy böngésző ANGLE beállítás). A beállítások, az alakzatok és az
          <strong>STL letöltés</strong> teljes értékűen működik.
        </div>
        <canvas id="fallbackReliefCanvas" width="320" height="210" style="
          border:1px solid #283246;border-radius:10px;background:#11151d;max-width:100%;
        "></canvas>
        <div style="display:flex;flex-wrap:wrap;gap:8px;justify-content:center;margin-top:2px;">
          <button type="button" id="retryWebglBtn" style="
            padding:6px 12px;border-radius:7px;border:1px solid #3b82f6;
            background:rgba(59,130,246,0.2);color:#dbeafe;font-size:0.78rem;cursor:pointer;
          ">WebGL újrapróbálása</button>
        </div>
      </div>
    `;

    const retryBtn = this.containerEl.querySelector("#retryWebglBtn");
    retryBtn?.addEventListener("click", () => {
      this.init();
    });

    this.drawFallback2DPreview();
  }

  drawFallback2DPreview() {
    const canvas = this.containerEl?.querySelector("#fallbackReliefCanvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    if (!this.lastHeightData) {
      ctx.fillStyle = "#9aa6bc";
      ctx.font = "12px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("Magasságtér előnézet betöltése...", canvas.width / 2, canvas.height / 2);
      return;
    }

    const { cols, rows, grid, mask } = this.lastHeightData;
    if (!cols || !rows || !grid) return;

    let minV = Infinity, maxV = -Infinity;
    for (let i = 0; i < grid.length; i++) {
      if (mask && !mask[i]) continue;
      if (grid[i] < minV) minV = grid[i];
      if (grid[i] > maxV) maxV = grid[i];
    }
    const span = Math.max(0.001, maxV - minV);

    const img = ctx.createImageData(canvas.width, canvas.height);
    for (let py = 0; py < canvas.height; py++) {
      const r = Math.min(rows - 1, Math.floor((py / canvas.height) * rows));
      for (let px = 0; px < canvas.width; px++) {
        const c = Math.min(cols - 1, Math.floor((px / canvas.width) * cols));
        const idx = (rows - 1 - r) * cols + c;
        const pIdx = (py * canvas.width + px) * 4;
        if (mask && !mask[idx]) {
          img.data[pIdx] = 17;
          img.data[pIdx + 1] = 21;
          img.data[pIdx + 2] = 29;
          img.data[pIdx + 3] = 255;
        } else {
          const norm = Math.max(0, Math.min(1, (grid[idx] - minV) / span));
          const shade = Math.round(55 + norm * 185);
          img.data[pIdx] = shade;
          img.data[pIdx + 1] = Math.min(255, shade + 10);
          img.data[pIdx + 2] = Math.min(255, shade + 24);
          img.data[pIdx + 3] = 255;
        }
      }
    }
    ctx.putImageData(img, 0, 0);
  }

  setupLighting() {
    const ambient = new THREE.AmbientLight(0xdbe7ff, 0.55);
    this.scene.add(ambient);

    const keyLight = new THREE.DirectionalLight(0xffffff, 1.55);
    keyLight.position.set(95, -110, 160);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(2048, 2048);
    this.scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x8ab4f8, 0.75);
    rimLight.position.set(-110, 90, 95);
    this.scene.add(rimLight);

    const gridHelper = new THREE.GridHelper(220, 22, 0x2c3648, 0x1c2330);
    gridHelper.rotation.x = Math.PI / 2;
    this.scene.add(gridHelper);
  }

  bindTouchPinchFallback() {
    if (!this.renderer?.domElement) return;
    let initialPinchDist = null;
    const dom = this.renderer.domElement;

    dom.addEventListener("touchstart", (e) => {
      if (e.touches.length === 2) {
        const dx = e.touches[0].clientX - e.touches[1].clientX;
        const dy = e.touches[0].clientY - e.touches[1].clientY;
        initialPinchDist = Math.hypot(dx, dy);
      }
    }, { passive: true });

    dom.addEventListener("touchmove", (e) => {
      if (e.touches.length === 2 && initialPinchDist) {
        const dx = e.touches[0].clientX - e.touches[1].clientX;
        const dy = e.touches[0].clientY - e.touches[1].clientY;
        const dist = Math.hypot(dx, dy);
        if (dist > 0) {
          const scale = initialPinchDist / dist;
          const offset = this.camera.position.clone().sub(this.controls.target);
          const nextLen = Math.max(
            this.controls.minDistance,
            Math.min(this.controls.maxDistance, offset.length() * scale)
          );
          offset.setLength(nextLen);
          this.camera.position.copy(this.controls.target).add(offset);
          this.controls.update();
          initialPinchDist = dist;
        }
      }
    }, { passive: true });

    dom.addEventListener("touchend", () => {
      initialPinchDist = null;
    }, { passive: true });
  }

  updateEmbossMesh(heightDataObj, materialPreset = "pla_white") {
    this.lastHeightData = heightDataObj;
    this.lastMaterialPreset = materialPreset;

    if (!this.webglAvailable || !this.scene || !this.meshGroup) {
      this.drawFallback2DPreview();
      return;
    }

    while (this.meshGroup.children.length > 0) {
      const child = this.meshGroup.children[0];
      child.geometry?.dispose();
      child.material?.dispose();
      this.meshGroup.remove(child);
    }

    const { cols, rows, grid, mask, widthMm, heightMm } = heightDataObj;
    const stepX = widthMm / Math.max(1, cols - 1);
    const stepY = heightMm / Math.max(1, rows - 1);
    const halfW = widthMm / 2;
    const halfH = heightMm / 2;

    const positions = [];
    const indices = [];
    const vertexMap = new Int32Array(cols * rows).fill(-1);

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const idx = r * cols + c;
        if (!mask[idx]) continue;
        const x = -halfW + c * stepX;
        const y = -halfH + r * stepY;
        const zTop = grid[idx];

        const topVertIndex = positions.length / 3;
        positions.push(x, y, zTop);
        vertexMap[idx] = topVertIndex;
      }
    }

    for (let r = 0; r < rows - 1; r++) {
      for (let c = 0; c < cols - 1; c++) {
        const i00 = r * cols + c;
        const i10 = r * cols + (c + 1);
        const i01 = (r + 1) * cols + c;
        const i11 = (r + 1) * cols + (c + 1);

        const v00 = vertexMap[i00];
        const v10 = vertexMap[i10];
        const v01 = vertexMap[i01];
        const v11 = vertexMap[i11];

        if (v00 !== -1 && v10 !== -1 && v01 !== -1 && v11 !== -1) {
          indices.push(v00, v10, v11, v00, v11, v01);
        }
      }
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();

    const material = this.createMaterial(materialPreset);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    this.meshGroup.add(mesh);
  }

  createMaterial(preset) {
    switch (preset) {
      case "silk_gold":
        return new THREE.MeshStandardMaterial({ color: 0xe5b84b, roughness: 0.28, metalness: 0.45 });
      case "matte_stone":
        return new THREE.MeshStandardMaterial({ color: 0xc8ccd4, roughness: 0.85, metalness: 0.05 });
      case "resin_slate":
        return new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.35, metalness: 0.2 });
      case "pla_white":
      default:
        return new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.45, metalness: 0.08 });
    }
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

  bindFallbackResize() {
    window.addEventListener("resize", () => {
      if (!this.webglAvailable) {
        this.drawFallback2DPreview();
      }
    });
  }

  animate() {
    if (!this.webglAvailable || !this.renderer || !this.scene || !this.camera) return;
    this._rafId = requestAnimationFrame(() => this.animate());
    this.controls?.update();
    this.renderer.render(this.scene, this.camera);
  }
}
