/**
 * js/threeViewport.js
 * Three.js alapú 3D előnézeti renderelő simított normálokkal, választható anyaggal/megvilágítással
 * és mobilbarát kétujjas nagyítással (pinch-to-zoom) + egyujjas forgatással.
 */

import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";

export class ThreeViewport {
  constructor(containerEl) {
    this.containerEl = containerEl;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x11151d);

    const width = Math.max(1, containerEl.clientWidth);
    const height = Math.max(1, containerEl.clientHeight);

    this.camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 2000);
    this.camera.position.set(0, -145, 115);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: "high-performance"
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2.5));
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;

    // Mobil érintéses gesztusok (pinch zoom + drag orbit) támogatása a nézeten
    this.renderer.domElement.style.touchAction = "none";
    containerEl.innerHTML = "";
    containerEl.appendChild(this.renderer.domElement);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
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

    this.bindTouchPinchFallback();
    this.bindResize();
    this.animate();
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

  /**
   * Kétujjas nagyítás (pinch-to-zoom) finomhangolása mobil böngészőkhöz.
   */
  bindTouchPinchFallback() {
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

  /**
   * Magasságtér rácsból simított normálvektorú Three.js BufferGeometry-t épít és jelenít meg.
   */
  updateEmbossMesh(heightDataObj, materialPreset = "pla_white") {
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

    // Csak a maszk alatti aktív rácspontokhoz hozunk létre felső és alsó csúcsot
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
    // Simított felszín-normálok a "pixeles" facet-hatás csökkentésére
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
    window.addEventListener("resize", () => {
      const w = Math.max(1, this.containerEl.clientWidth);
      const h = Math.max(1, this.containerEl.clientHeight);
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h);
    });
  }

  animate() {
    requestAnimationFrame(() => this.animate());
    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  }
}
