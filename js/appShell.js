/**
 * js/appShell.js
 * Összeköti a catalog.json menüt, a Dombor és Litofán módokat, a külső/belső átmérőjű 3D keretet,
 * a pontos számbeviteli mezőket (csúszkával szinkronizálva), a 2D előnézeteket, a 3D renderelőt
 * és a bináris STL exportot.
 */

import { ThreeViewport } from "./threeViewport.js";
import { Preview2DPanel } from "./preview2D.js";
import { buildStudioModelData } from "./modelBuilder.js";
import { exportSolidModelToBinarySTL } from "./stlExporter.js";
import { getLanguage, setLanguage, applyTranslationsToDOM, t } from "./i18n.js";

function getShapeLabel(shapeId) {
  return t(`shape.${shapeId}`);
}

function getCategoryLabel(catId) {
  return t(`cat.${catId}`);
}

class StudioAppShell {
  constructor() {
    this.catalog = null;
    this.viewport = null;
    this.preview2D = null;
    this.sourceImg = null;
    this.isUserImage = false;
    this.latestModelData = null;

    this.state = {
      mode: "emboss", // "emboss" | "lithophane"
      shapeId: "circle",
      widthMm: 80,
      heightMm: 80,
      innerMarginPx: 14,
      zoomPct: 100,
      offsetXPct: 0,
      offsetYPct: 0,
      flipHorizontal: false,
      contrast: 1.05,
      gamma: 1.0,
      edgeSmoothStrength: 0.45,
      resolution: 320,
      // 3D keret paraméterek (külső és belső átmérő mm-ben)
      frameEnabled: true,
      frameOuterDiameterMm: 86,
      frameInnerDiameterMm: 76,
      frameInnerCornerRadiusPct: 20,
      frameEdgeBowPct: 0,
      // Dombor paraméterek: alapértelmezetten SÖTÉT kiemelkedő + KÉTOLDALAS tükrözve
      baseThicknessMm: 1.8,
      reliefDepthMm: 2.2,
      twoSided: true,
      mirrorBack: true,
      invertRelief: false,
      materialPreset: "pla_white",
      // Litofán paraméterek
      minThicknessMm: 0.8,
      maxThicknessMm: 3.2,
      backlit: true
    };
  }

  async init() {
    const vpContainer = document.getElementById("threeViewportContainer");
    this.viewport = new ThreeViewport(vpContainer);

    const panelContainer = document.getElementById("modePanelContainer");
    this.preview2D = new Preview2DPanel(panelContainer);

    const langSelect = document.getElementById("langSelect");
    if (langSelect) {
      langSelect.value = getLanguage();
    }
    applyTranslationsToDOM(document);
    this.bindShellChrome();
    await this.loadCatalog();
    this.renderInspector();

    const demoImg = this.createDemoArt();
    this.sourceImg = demoImg;
    this.isUserImage = false;
    this.preview2D.setSourceImage(demoImg, false);
    this.rebuildAndRender();
  }

  async loadCatalog() {
    try {
      const resp = await fetch("./catalog.json");
      this.catalog = await resp.json();
    } catch (_) {
      this.catalog = { categories: [] };
    }
    this.renderCatalog("");
  }

  bindShellChrome() {
    const menuBtn = document.getElementById("menuToggleBtn");
    const collapseBtn = document.getElementById("collapseSidebarBtn");
    const sidebar = document.getElementById("catalogSidebar");
    const backdrop = document.getElementById("mobileBackdrop");
    const searchInput = document.getElementById("catalogSearchInput");
    const toggleInspectorBtn = document.getElementById("toggleInspectorBtn");
    const inspectorPane = document.getElementById("inspectorPane");
    const uploadInput = document.getElementById("imageUploadInput");
    const langSelect = document.getElementById("langSelect");
    const profileBtn = document.getElementById("profileBtn");
    const profileDialog = document.getElementById("profileDialog");
    const closeProfileBtn = document.getElementById("closeProfileBtn");

    langSelect?.addEventListener("change", (e) => {
      setLanguage(e.target.value);
      this.renderCatalog(searchInput?.value || "");
      this.renderInspector();
      this.updateHeaderBadges();
      const statusEl = document.getElementById("imageStatusText");
      if (statusEl && !this.isUserImage) {
        statusEl.textContent = t("ui.noImageLoaded");
      }
    });

    menuBtn?.addEventListener("click", () => {
      if (window.innerWidth <= 900) {
        sidebar?.classList.toggle("is-mobile-open");
        backdrop?.classList.toggle("is-visible");
      } else {
        sidebar?.classList.toggle("is-collapsed");
      }
    });

    collapseBtn?.addEventListener("click", () => {
      sidebar?.classList.toggle("is-collapsed");
    });

    backdrop?.addEventListener("click", () => {
      sidebar?.classList.remove("is-mobile-open");
      backdrop?.classList.remove("is-visible");
    });

    searchInput?.addEventListener("input", (e) => {
      this.renderCatalog(e.target.value || "");
    });

    toggleInspectorBtn?.addEventListener("click", () => {
      inspectorPane?.classList.toggle("is-hidden-panel");
    });

    uploadInput?.addEventListener("change", async (e) => {
      const file = e.target?.files?.[0];
      if (!file) return;
      const img = await this.fileToImage(file);
      if (!img) return;
      this.sourceImg = img;
      this.isUserImage = true;

      const statusEl = document.getElementById("imageStatusText");
      if (statusEl) {
        statusEl.textContent = `${file.name} (${img.naturalWidth}×${img.naturalHeight}px)`;
      }

      this.preview2D.setSourceImage(img, true);
      this.rebuildAndRender();
    });

    profileBtn?.addEventListener("click", () => {
      const body = document.getElementById("profileModalBody");
      if (body) {
        body.innerHTML = `
          <p><strong>${t("profile.activeMode")}:</strong> ${this.state.mode === "lithophane" ? t("profile.modeLitho") : t("profile.modeEmbossTwoSided")}</p>
          <p><strong>${t("profile.frame")}:</strong> ${this.state.frameEnabled ? t("profile.frameOn", { outer: this.state.frameOuterDiameterMm, inner: this.state.frameInnerDiameterMm }) : t("profile.frameOff")}</p>
          <p><strong>${t("profile.shape")}:</strong> ${getShapeLabel(this.state.shapeId)}</p>
        `;
      }
      profileDialog?.showModal();
    });

    closeProfileBtn?.addEventListener("click", () => profileDialog?.close());
  }

  renderCatalog(queryText) {
    const container = document.getElementById("catalogListContainer");
    if (!container || !this.catalog) return;

    const q = queryText.trim().toLowerCase();
    container.innerHTML = "";

    for (const cat of this.catalog.categories || []) {
      const matchingItems = (cat.items || []).filter((item) => {
        if (!q) return true;
        const label = this.getItemLabel(item.id, item.labelKey).toLowerCase();
        const tags = (item.tags || []).join(" ").toLowerCase();
        return label.includes(q) || tags.includes(q) || item.id.includes(q);
      });

      if (matchingItems.length === 0) continue;

      const catEl = document.createElement("div");
      catEl.className = "menu-category is-open";

      const headerBtn = document.createElement("button");
      headerBtn.type = "button";
      headerBtn.className = "menu-category-header";
      headerBtn.innerHTML = `<span>${getCategoryLabel(cat.id)}</span><span>▾</span>`;
      headerBtn.addEventListener("click", () => {
        catEl.classList.toggle("is-open");
      });

      const itemsWrap = document.createElement("div");
      itemsWrap.className = "menu-category-items";

      for (const item of matchingItems) {
        const btn = document.createElement("button");
        btn.type = "button";
        const isActive =
          (cat.id === "generators" && item.id === this.state.mode) ||
          (cat.id !== "generators" && item.id === this.state.shapeId);
        btn.className = `menu-item${isActive ? " is-active" : ""}`;
        const label = this.getItemLabel(item.id, item.labelKey);
        btn.innerHTML = `<span>${label}</span>${item.plan === "pro" ? '<span class="badge-pro">PRO</span>' : ""}`;

        btn.addEventListener("click", () => {
          if (cat.id === "generators") {
            this.state.mode = item.id === "lithophane" ? "lithophane" : "emboss";
          } else {
            this.state.shapeId = item.id;
          }
          this.updateHeaderBadges();
          this.renderCatalog(queryText);
          this.renderInspector();
          this.rebuildAndRender();

          if (window.innerWidth <= 900) {
            document.getElementById("catalogSidebar")?.classList.remove("is-mobile-open");
            document.getElementById("mobileBackdrop")?.classList.remove("is-visible");
          }
        });

        itemsWrap.appendChild(btn);
      }

      catEl.appendChild(headerBtn);
      catEl.appendChild(itemsWrap);
      container.appendChild(catEl);
    }

    this.updateHeaderBadges();
  }

  getItemLabel(id, fallbackKey) {
    if (id === "emboss") return t("tool.emboss");
    if (id === "lithophane") return t("tool.lithophane");
    return t(`shape.${id}`) || fallbackKey || id;
  }

  updateHeaderBadges() {
    const modeBadge = document.getElementById("activeModeBadge");
    if (modeBadge) {
      modeBadge.textContent = this.state.mode === "lithophane" ? t("badge.lithophane") : t("badge.emboss");
    }
    const shapeEl = document.getElementById("activeShapeLabel");
    if (shapeEl) {
      shapeEl.textContent = getShapeLabel(this.state.shapeId);
    }
  }

  /**
   * Csúszka + pontos számbeviteli mező (input[type="number"]) páros HTML generálása.
   */
  renderPairedParam({ idBase, label, unit = "", min, max, step = 1, value, decimals = 0 }) {
    const formatted = decimals > 0 ? Number(value).toFixed(decimals) : String(Math.round(Number(value)));
    return `
      <div class="param-field">
        <div class="param-header-row">
          <span>${label}</span>
          <span><strong id="lbl_${idBase}">${formatted}</strong>${unit ? ` ${unit}` : ""}</span>
        </div>
        <div class="param-controls-row">
          <input id="rng_${idBase}" type="range" min="${min}" max="${max}" step="${step}" value="${value}" />
          <input id="num_${idBase}" class="param-num-input" type="number" min="${min}" max="${max}" step="${step}" value="${formatted}" aria-label="${label}" />
        </div>
      </div>
    `;
  }

  renderInspector() {
    const container = document.getElementById("modePanelContainer");
    if (!container) return;

    const existing2D = container.querySelector("#restored2dPreviews");
    container.innerHTML = "";
    if (existing2D) {
      container.appendChild(existing2D);
    } else {
      this.preview2D = new Preview2DPanel(container);
      this.preview2D.setSourceImage(this.sourceImg, this.isUserImage);
    }

    const modeCard = document.createElement("div");
    modeCard.className = "control-group";
    modeCard.innerHTML = `
      <h4>${t("group.modeSize")}</h4>
      <label class="param-field">
        <span>${t("param.mode")}</span>
        <select id="ctrlModeSelect">
          <option value="emboss" ${this.state.mode === "emboss" ? "selected" : ""}>${t("modeOpt.emboss")}</option>
          <option value="lithophane" ${this.state.mode === "lithophane" ? "selected" : ""}>${t("modeOpt.lithophane")}</option>
        </select>
      </label>
      ${this.renderPairedParam({ idBase: "widthMm", label: t("param.widthMm"), unit: "mm", min: 20, max: 240, step: 1, value: this.state.widthMm })}
      ${this.renderPairedParam({ idBase: "heightMm", label: t("param.heightMm"), unit: "mm", min: 20, max: 240, step: 1, value: this.state.heightMm })}
      ${this.renderPairedParam({ idBase: "innerMarginPx", label: t("param.innerMarginPx"), unit: "px", min: 0, max: 80, step: 1, value: this.state.innerMarginPx })}
    `;

    const frameCard = document.createElement("div");
    frameCard.className = "control-group";
    frameCard.innerHTML = `
      <h4>${t("group.frame")}</h4>
      <label class="checkbox-row">
        <input id="ctrlFrameEnabled" type="checkbox" ${this.state.frameEnabled ? "checked" : ""} />
        <span>${t("param.frameEnabled")}</span>
      </label>
      ${this.renderPairedParam({ idBase: "frameOuterDia", label: t("param.frameOuterDia"), unit: "mm", min: 15, max: 260, step: 0.5, value: this.state.frameOuterDiameterMm, decimals: 1 })}
      ${this.renderPairedParam({ idBase: "frameInnerDia", label: t("param.frameInnerDia"), unit: "mm", min: 10, max: 250, step: 0.5, value: this.state.frameInnerDiameterMm, decimals: 1 })}
      ${this.renderPairedParam({ idBase: "frameInnerCorner", label: t("param.frameInnerCorner"), unit: "%", min: 0, max: 100, step: 1, value: this.state.frameInnerCornerRadiusPct })}
      ${this.renderPairedParam({ idBase: "frameEdgeBow", label: t("param.frameEdgeBow"), unit: "%", min: -100, max: 100, step: 1, value: this.state.frameEdgeBowPct })}
    `;

    const specificCard = document.createElement("div");
    specificCard.className = "control-group";

    if (this.state.mode === "lithophane") {
      specificCard.innerHTML = `
        <h4>${t("group.litho")}</h4>
        ${this.renderPairedParam({ idBase: "minThick", label: t("param.minThick"), unit: "mm", min: 0.4, max: 2.5, step: 0.1, value: this.state.minThicknessMm, decimals: 1 })}
        ${this.renderPairedParam({ idBase: "maxThick", label: t("param.maxThick"), unit: "mm", min: 1.2, max: 6.0, step: 0.1, value: this.state.maxThicknessMm, decimals: 1 })}
        <label class="checkbox-row">
          <input id="ctrlBacklit" type="checkbox" ${this.state.backlit ? "checked" : ""} />
          <span>${t("param.backlit")}</span>
        </label>
      `;
    } else {
      specificCard.innerHTML = `
        <h4>${t("group.emboss")}</h4>
        ${this.renderPairedParam({ idBase: "baseThick", label: t("param.baseThick"), unit: "mm", min: 0.6, max: 8.0, step: 0.1, value: this.state.baseThicknessMm, decimals: 1 })}
        ${this.renderPairedParam({ idBase: "reliefDepth", label: t("param.reliefDepth"), unit: "mm", min: 0.2, max: 6.0, step: 0.1, value: this.state.reliefDepthMm, decimals: 1 })}
        <label class="checkbox-row">
          <input id="ctrlTwoSided" type="checkbox" ${this.state.twoSided ? "checked" : ""} />
          <span>${t("param.twoSided")}</span>
        </label>
        <label class="checkbox-row">
          <input id="ctrlMirrorBack" type="checkbox" ${this.state.mirrorBack ? "checked" : ""} />
          <span>${t("param.mirrorBack")}</span>
        </label>
        <label class="checkbox-row">
          <input id="ctrlInvertRelief" type="checkbox" ${this.state.invertRelief ? "checked" : ""} />
          <span>${t("param.invertRelief")}</span>
        </label>
        <label class="param-field">
          <span>${t("param.material")}</span>
          <select id="ctrlMaterial">
            <option value="pla_white" ${this.state.materialPreset === "pla_white" ? "selected" : ""}>${t("mat.pla_white")}</option>
            <option value="silk_white" ${this.state.materialPreset === "silk_white" ? "selected" : ""}>${t("mat.silk_white")}</option>
            <option value="gold" ${this.state.materialPreset === "gold" ? "selected" : ""}>${t("mat.gold")}</option>
            <option value="bronze" ${this.state.materialPreset === "bronze" ? "selected" : ""}>${t("mat.bronze")}</option>
            <option value="marble" ${this.state.materialPreset === "marble" ? "selected" : ""}>${t("mat.marble")}</option>
          </select>
        </label>
      `;
    }

    const extraCard = document.createElement("div");
    extraCard.className = "control-group";
    extraCard.innerHTML = `
      <h4>${t("group.extra")}</h4>
      ${this.renderPairedParam({ idBase: "zoomPct", label: t("param.zoomPct"), unit: "%", min: 50, max: 300, step: 5, value: this.state.zoomPct })}
      ${this.renderPairedParam({ idBase: "offsetX", label: t("param.offsetX"), unit: "%", min: -100, max: 100, step: 1, value: this.state.offsetXPct })}
      ${this.renderPairedParam({ idBase: "offsetY", label: t("param.offsetY"), unit: "%", min: -100, max: 100, step: 1, value: this.state.offsetYPct })}
      ${this.renderPairedParam({ idBase: "smoothPct", label: t("param.smoothPct"), unit: "%", min: 0, max: 100, step: 5, value: Math.round(this.state.edgeSmoothStrength * 100) })}
      <label class="checkbox-row">
        <input id="ctrlFlipH" type="checkbox" ${this.state.flipHorizontal ? "checked" : ""} />
        <span>${t("param.flipH")}</span>
      </label>
      <button type="button" id="ctrlExportStlBtn" class="btn-export-stl">${t("btn.exportStl")}</button>
    `;

    container.appendChild(modeCard);
    container.appendChild(frameCard);
    container.appendChild(specificCard);
    container.appendChild(extraCard);

    this.bindInspectorEvents();
    this.preview2D.render();
  }

  bindInspectorEvents() {
    document.getElementById("ctrlModeSelect")?.addEventListener("change", (e) => {
      this.state.mode = e.target.value;
      this.updateHeaderBadges();
      this.renderInspector();
      this.rebuildAndRender();
    });

    this.bindPaired({ idBase: "widthMm", min: 20, max: 240, decimals: 0, onValue: (v) => { this.state.widthMm = v; } });
    this.bindPaired({ idBase: "heightMm", min: 20, max: 240, decimals: 0, onValue: (v) => { this.state.heightMm = v; } });
    this.bindPaired({
      idBase: "innerMarginPx",
      min: 0,
      max: 80,
      decimals: 0,
      onValue: (v) => {
        this.state.innerMarginPx = v;
        this.preview2D.updateSettings({ innerMarginPx: v });
      }
    });

    document.getElementById("ctrlFrameEnabled")?.addEventListener("change", (e) => {
      this.state.frameEnabled = Boolean(e.target.checked);
      this.rebuildAndRender();
    });

    this.bindPaired({
      idBase: "frameOuterDia",
      min: 15,
      max: 260,
      decimals: 1,
      onValue: (v) => {
        this.state.frameOuterDiameterMm = v;
        if (this.state.frameInnerDiameterMm >= v) {
          this.state.frameInnerDiameterMm = Math.max(10, Number((v - 4).toFixed(1)));
          const innerRng = document.getElementById("rng_frameInnerDia");
          const innerNum = document.getElementById("num_frameInnerDia");
          const innerLbl = document.getElementById("lbl_frameInnerDia");
          if (innerRng) innerRng.value = String(this.state.frameInnerDiameterMm);
          if (innerNum) innerNum.value = this.state.frameInnerDiameterMm.toFixed(1);
          if (innerLbl) innerLbl.textContent = this.state.frameInnerDiameterMm.toFixed(1);
        }
      }
    });

    this.bindPaired({
      idBase: "frameInnerCorner",
      min: 0,
      max: 100,
      decimals: 0,
      onValue: (v) => { this.state.frameInnerCornerRadiusPct = v; }
    });

    this.bindPaired({
      idBase: "frameEdgeBow",
      min: -100,
      max: 100,
      decimals: 0,
      onValue: (v) => { this.state.frameEdgeBowPct = v; }
    });

    this.bindPaired({
      idBase: "frameInnerDia",
      min: 10,
      max: 250,
      decimals: 1,
      onValue: (v) => {
        this.state.frameInnerDiameterMm = v;
        if (this.state.frameOuterDiameterMm <= v) {
          this.state.frameOuterDiameterMm = Number((v + 4).toFixed(1));
          const outerRng = document.getElementById("rng_frameOuterDia");
          const outerNum = document.getElementById("num_frameOuterDia");
          const outerLbl = document.getElementById("lbl_frameOuterDia");
          if (outerRng) outerRng.value = String(this.state.frameOuterDiameterMm);
          if (outerNum) outerNum.value = this.state.frameOuterDiameterMm.toFixed(1);
          if (outerLbl) outerLbl.textContent = this.state.frameOuterDiameterMm.toFixed(1);
        }
      }
    });

    this.bindPaired({ idBase: "baseThick", min: 0.6, max: 8.0, decimals: 1, onValue: (v) => { this.state.baseThicknessMm = v; } });
    this.bindPaired({ idBase: "reliefDepth", min: 0.2, max: 6.0, decimals: 1, onValue: (v) => { this.state.reliefDepthMm = v; } });

    document.getElementById("ctrlTwoSided")?.addEventListener("change", (e) => {
      this.state.twoSided = Boolean(e.target.checked);
      this.rebuildAndRender();
    });

    document.getElementById("ctrlMirrorBack")?.addEventListener("change", (e) => {
      this.state.mirrorBack = Boolean(e.target.checked);
      this.rebuildAndRender();
    });

    document.getElementById("ctrlInvertRelief")?.addEventListener("change", (e) => {
      this.state.invertRelief = Boolean(e.target.checked);
      this.rebuildAndRender();
    });

    document.getElementById("ctrlMaterial")?.addEventListener("change", (e) => {
      this.state.materialPreset = e.target.value;
      this.rebuildAndRender();
    });

    this.bindPaired({ idBase: "minThick", min: 0.4, max: 2.5, decimals: 1, onValue: (v) => { this.state.minThicknessMm = v; } });
    this.bindPaired({ idBase: "maxThick", min: 1.2, max: 6.0, decimals: 1, onValue: (v) => { this.state.maxThicknessMm = v; } });

    document.getElementById("ctrlBacklit")?.addEventListener("change", (e) => {
      this.state.backlit = Boolean(e.target.checked);
      this.rebuildAndRender();
    });

    this.bindPaired({
      idBase: "zoomPct",
      min: 50,
      max: 300,
      decimals: 0,
      onValue: (v) => {
        this.state.zoomPct = v;
        this.preview2D.updateSettings({ zoomPct: v });
      }
    });

    this.bindPaired({
      idBase: "offsetX",
      min: -100,
      max: 100,
      decimals: 0,
      onValue: (v) => {
        this.state.offsetXPct = v;
        this.preview2D.updateSettings({ offsetXPct: v });
      }
    });

    this.bindPaired({
      idBase: "offsetY",
      min: -100,
      max: 100,
      decimals: 0,
      onValue: (v) => {
        this.state.offsetYPct = v;
        this.preview2D.updateSettings({ offsetYPct: v });
      }
    });

    this.bindPaired({
      idBase: "smoothPct",
      min: 0,
      max: 100,
      decimals: 0,
      onValue: (v) => {
        this.state.edgeSmoothStrength = Math.max(0, Math.min(1, v / 100));
      }
    });

    document.getElementById("ctrlFlipH")?.addEventListener("change", (e) => {
      this.state.flipHorizontal = Boolean(e.target.checked);
      this.preview2D.updateSettings({ flipHorizontal: this.state.flipHorizontal });
      this.rebuildAndRender();
    });

    document.getElementById("ctrlExportStlBtn")?.addEventListener("click", () => {
      if (!this.latestModelData) return;
      const name = `${this.state.mode}_${this.state.shapeId}_${Math.round(this.latestModelData.widthMm)}x${Math.round(this.latestModelData.heightMm)}mm.stl`;
      exportSolidModelToBinarySTL(this.latestModelData, name);
    });
  }

  /**
   * Szinkronban tartja a range csúszkát és a number beviteli mezőt.
   */
  bindPaired({ idBase, min, max, decimals = 0, onValue }) {
    const rng = document.getElementById(`rng_${idBase}`);
    const num = document.getElementById(`num_${idBase}`);
    const lbl = document.getElementById(`lbl_${idBase}`);
    if (!rng || !num) return;

    const clampAndFormat = (raw) => {
      const parsed = Number(raw);
      if (!Number.isFinite(parsed)) return null;
      const clamped = Math.max(min, Math.min(max, parsed));
      const factor = Math.pow(10, decimals);
      const rounded = Math.round(clamped * factor) / factor;
      return {
        numVal: rounded,
        textVal: decimals > 0 ? rounded.toFixed(decimals) : String(Math.round(rounded))
      };
    };

    rng.addEventListener("input", (e) => {
      const res = clampAndFormat(e.target.value);
      if (!res) return;
      num.value = res.textVal;
      if (lbl) lbl.textContent = res.textVal;
      onValue(res.numVal);
      this.rebuildAndRender();
    });

    num.addEventListener("change", (e) => {
      const res = clampAndFormat(e.target.value);
      if (!res) return;
      num.value = res.textVal;
      rng.value = String(res.numVal);
      if (lbl) lbl.textContent = res.textVal;
      onValue(res.numVal);
      this.rebuildAndRender();
    });
  }

  rebuildAndRender() {
    if (!this.sourceImg) return;
    if (this._rebuildRaf) cancelAnimationFrame(this._rebuildRaf);
    this._rebuildRaf = requestAnimationFrame(() => {
      this._rebuildRaf = null;
      this._performRebuildAndRender();
    });
  }

  _performRebuildAndRender() {
    if (!this.sourceImg) return;
    this.preview2D?.updateSettings({
      shapeId: this.state.shapeId,
      innerMarginPx: this.state.innerMarginPx,
      zoomPct: this.state.zoomPct,
      offsetXPct: this.state.offsetXPct,
      offsetYPct: this.state.offsetYPct,
      flipHorizontal: this.state.flipHorizontal
    });

    this.latestModelData = buildStudioModelData(this.sourceImg, this.state);
    this.viewport?.updateSolidMesh(this.latestModelData, this.state.materialPreset, this.state.backlit);
  }

  createDemoArt() {
    const c = document.createElement("canvas");
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext("2d");

    ctx.fillStyle = "#f1f5f9";
    ctx.fillRect(0, 0, 256, 256);

    ctx.strokeStyle = "#1e293b";
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(128, 128, 84, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = "#0f172a";
    ctx.beginPath();
    ctx.arc(128, 128, 34, 0, Math.PI * 2);
    ctx.fill();

    return c;
  }

  fileToImage(file) {
    return new Promise((resolve) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        URL.revokeObjectURL(url);
        resolve(img);
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        resolve(null);
      };
      img.src = url;
    });
  }
}

const studioApp = new StudioAppShell();
window.studioApp = studioApp;

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", () => studioApp.init());
} else {
  studioApp.init();
}
