/**
 * js/embossPanel.js
 * A Dombor (Emboss) mód kibővített beállítási panelje a future.md alapján:
 * - Alakzat és pontos alakzat-követő keret
 * - Dombormű mód (kiemelt / süllyesztett / kombinált), mélység, alapvastagság
 * - Felbontás és élfinomítás (simítási iterációk, tónusgörbe, kontraszt, fényerő, gamma)
 * - STL export és anyagelőnézet választó
 */

import { DEFAULT_EMBOSS_SETTINGS, buildEmbossHeightGrid, buildBinarySTLFromGrid } from "./embossMeshBuilder.js";

export class EmbossPanel {
  constructor({ containerEl, viewport, i18n, initialShapeId = "rect" }) {
    this.containerEl = containerEl;
    this.viewport = viewport;
    this.i18n = i18n;
    this.settings = { ...DEFAULT_EMBOSS_SETTINGS, shapeId: initialShapeId };
    this.imageData = null;
    this.imgWidth = 0;
    this.imgHeight = 0;
    this.lastGridData = null;
  }

  setShape(shapeId) {
    this.settings.shapeId = shapeId;
    const shapeSelect = this.containerEl?.querySelector("[data-emboss-field='shapeId']");
    if (shapeSelect) shapeSelect.value = shapeId;
    this.rebuild();
  }

  setImage(imgElement) {
    if (!imgElement) {
      this.imageData = null;
      this.imgWidth = 0;
      this.imgHeight = 0;
      this.rebuild();
      return;
    }
    const maxSample = 512;
    const scale = Math.min(1, maxSample / Math.max(imgElement.naturalWidth || 1, imgElement.naturalHeight || 1));
    const w = Math.max(32, Math.round((imgElement.naturalWidth || 256) * scale));
    const h = Math.max(32, Math.round((imgElement.naturalHeight || 256) * scale));

    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    ctx.drawImage(imgElement, 0, 0, w, h);
    this.imageData = ctx.getImageData(0, 0, w, h).data;
    this.imgWidth = w;
    this.imgHeight = h;
    this.rebuild();
  }

  render() {
    const t = (k) => this.i18n?.t ? this.i18n.t(k) : k;
    this.containerEl.innerHTML = `
      <div class="emboss-controls">
        <div class="control-group">
          <h4>${t("emboss.group.relief")}</h4>
          <label>${t("emboss.mode")}
            <select data-emboss-field="embossMode">
              <option value="raised">${t("emboss.mode.raised")}</option>
              <option value="recessed">${t("emboss.mode.recessed")}</option>
              <option value="both">${t("emboss.mode.both")}</option>
            </select>
          </label>
          <label>${t("emboss.baseThickness")} (<span data-val="baseThicknessMm">${this.settings.baseThicknessMm}</span> mm)
            <input type="range" min="0.8" max="10" step="0.2" value="${this.settings.baseThicknessMm}" data-emboss-field="baseThicknessMm">
          </label>
          <label>${t("emboss.reliefDepth")} (<span data-val="reliefDepthMm">${this.settings.reliefDepthMm}</span> mm)
            <input type="range" min="0.2" max="10" step="0.1" value="${this.settings.reliefDepthMm}" data-emboss-field="reliefDepthMm">
          </label>
          <label>${t("emboss.curveProfile")}
            <select data-emboss-field="curveProfile">
              <option value="smooth">${t("emboss.curve.smooth")}</option>
              <option value="linear">${t("emboss.curve.linear")}</option>
              <option value="rounded">${t("emboss.curve.rounded")}</option>
              <option value="stepped">${t("emboss.curve.stepped")}</option>
            </select>
          </label>
        </div>

        <div class="control-group">
          <h4>${t("emboss.group.edgeAndResolution")}</h4>
          <label>${t("emboss.resolution")} (<span data-val="resolution">${this.settings.resolution}</span>)
            <input type="range" min="64" max="360" step="8" value="${this.settings.resolution}" data-emboss-field="resolution">
          </label>
          <label>${t("emboss.smoothIterations")} (<span data-val="smoothIterations">${this.settings.smoothIterations}</span>)
            <input type="range" min="0" max="5" step="1" value="${this.settings.smoothIterations}" data-emboss-field="smoothIterations">
          </label>
          <label>${t("emboss.brightness")} (<span data-val="brightness">${this.settings.brightness}</span>)
            <input type="range" min="-80" max="80" step="2" value="${this.settings.brightness}" data-emboss-field="brightness">
          </label>
          <label>${t("emboss.contrast")} (<span data-val="contrast">${this.settings.contrast}</span>)
            <input type="range" min="0.4" max="2.2" step="0.05" value="${this.settings.contrast}" data-emboss-field="contrast">
          </label>
          <label>${t("emboss.gamma")} (<span data-val="gamma">${this.settings.gamma}</span>)
            <input type="range" min="0.4" max="2.2" step="0.05" value="${this.settings.gamma}" data-emboss-field="gamma">
          </label>
          <label class="checkbox-row">
            <input type="checkbox" ${this.settings.invertImage ? "checked" : ""} data-emboss-field="invertImage">
            <span>${t("emboss.invertTone")}</span>
          </label>
        </div>

        <div class="control-group">
          <h4>${t("emboss.group.shapeAndBorder")}</h4>
          <label>${t("emboss.widthMm")} (<span data-val="widthMm">${this.settings.widthMm}</span> mm)
            <input type="range" min="20" max="260" step="1" value="${this.settings.widthMm}" data-emboss-field="widthMm">
          </label>
          <label>${t("emboss.heightMm")} (<span data-val="heightMm">${this.settings.heightMm}</span> mm)
            <input type="range" min="20" max="260" step="1" value="${this.settings.heightMm}" data-emboss-field="heightMm">
          </label>
          <label class="checkbox-row">
            <input type="checkbox" ${this.settings.borderEnabled ? "checked" : ""} data-emboss-field="borderEnabled">
            <span>${t("emboss.borderEnabled")}</span>
          </label>
          <label class="checkbox-row">
            <input type="checkbox" ${this.settings.borderFollowShape ? "checked" : ""} data-emboss-field="borderFollowShape">
            <span>${t("emboss.borderFollowShape")}</span>
          </label>
          <label>${t("emboss.borderWidthMm")} (<span data-val="borderWidthMm">${this.settings.borderWidthMm}</span> mm)
            <input type="range" min="1" max="25" step="0.5" value="${this.settings.borderWidthMm}" data-emboss-field="borderWidthMm">
          </label>
          <label>${t("emboss.borderHeightMm")} (<span data-val="borderHeightMm">${this.settings.borderHeightMm}</span> mm)
            <input type="range" min="0.5" max="12" step="0.2" value="${this.settings.borderHeightMm}" data-emboss-field="borderHeightMm">
          </label>
          <label>${t("emboss.material")}
            <select data-material-preset>
              <option value="pla_white">${t("mat.pla_white")}</option>
              <option value="silk_gold">${t("mat.silk_gold")}</option>
              <option value="matte_stone">${t("mat.matte_stone")}</option>
              <option value="resin_slate">${t("mat.resin_slate")}</option>
            </select>
          </label>
        </div>

        <div class="control-actions">
          <button type="button" class="btn-export-stl" data-action="export-emboss-stl">${t("emboss.exportStl")}</button>
        </div>
      </div>
    `;

    this.bindEvents();
    this.rebuild();
  }

  bindEvents() {
    this.containerEl.querySelectorAll("[data-emboss-field]").forEach((el) => {
      const field = el.getAttribute("data-emboss-field");
      const handler = () => {
        if (el.type === "checkbox") {
          this.settings[field] = el.checked;
        } else if (el.tagName === "SELECT") {
          this.settings[field] = el.value;
        } else {
          this.settings[field] = parseFloat(el.value);
        }
        const labelVal = this.containerEl.querySelector(`[data-val='${field}']`);
        if (labelVal) labelVal.textContent = String(this.settings[field]);
        this.rebuild();
      };
      el.addEventListener("input", handler);
      el.addEventListener("change", handler);
    });

    const matSelect = this.containerEl.querySelector("[data-material-preset]");
    matSelect?.addEventListener("change", () => this.rebuild());

    const exportBtn = this.containerEl.querySelector("[data-action='export-emboss-stl']");
    exportBtn?.addEventListener("click", () => this.downloadSTL());
  }

  rebuild() {
    if (!this.viewport) return;
    const matPreset = this.containerEl.querySelector("[data-material-preset]")?.value || "pla_white";
    this.lastGridData = buildEmbossHeightGrid(this.imageData, this.imgWidth, this.imgHeight, this.settings);
    this.viewport.updateEmbossMesh(this.lastGridData, matPreset);
  }

  downloadSTL() {
    if (!this.lastGridData) {
      this.lastGridData = buildEmbossHeightGrid(this.imageData, this.imgWidth, this.imgHeight, this.settings);
    }
    const buffer = buildBinarySTLFromGrid(this.lastGridData);
    const blob = new Blob([buffer], { type: "application/octet-stream" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `dombor_${this.settings.shapeId}_${this.settings.widthMm}mm.stl`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}
