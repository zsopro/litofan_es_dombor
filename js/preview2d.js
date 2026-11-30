/**
 * js/preview2D.js
 * Visszaállítja a 2D-s előnézeti panelokat az oldalon:
 * 1) A beimportált eredeti kép
 * 2) A belső margóval illesztett kép és a kör alakú medál maszkja
 *
 * Ha a HTML-ben nincsenek fix ID-k, automatikusan létrehozza őket a legalkalmasabb
 * előnézeti vagy vezérlő konténerben, hogy mindig láthatók legyenek a 3D nézet mellett.
 */

export class Preview2DPanel {
  constructor(options = {}) {
    this.hostEl = options.hostEl || null;
    this.originalImgEl = null;
    this.originalStatusEl = null;
    this.processedCanvasEl = null;
    this.processedStatusEl = null;
    this.lastImage = null;
    this.lastSettings = {
      innerMarginPx: 14,
      shape: "circle", // "circle" | "rounded" | "square"
      invertMask: false,
      featherPx: 2
    };

    this.ensureDom();
  }

  ensureDom() {
    this.originalImgEl =
      document.getElementById("originalImagePreview") ||
      document.querySelector("[data-preview='original']");

    this.processedCanvasEl =
      document.getElementById("processedMaskCanvas") ||
      document.querySelector("[data-preview='processed-mask']");

    if (this.originalImgEl && this.processedCanvasEl) {
      this.originalStatusEl = document.getElementById("originalImageStatus");
      this.processedStatusEl = document.getElementById("processedMaskStatus");
      return;
    }

    let container =
      this.hostEl ||
      document.getElementById("preview2dPanel") ||
      document.querySelector(".preview-2d-panel") ||
      document.querySelector("[data-2d-previews]");

    if (!container) {
      container = document.createElement("section");
      container.id = "preview2dPanel";
      container.setAttribute("aria-label", "2D képek és medál maszk előnézet");
      container.style.cssText = [
        "display:grid",
        "grid-template-columns:repeat(auto-fit,minmax(220px,1fr))",
        "gap:12px",
        "margin:12px 0",
        "padding:12px",
        "border:1px solid #283246",
        "border-radius:12px",
        "background:#11151d",
        "color:#e2e8f0"
      ].join(";");

      const viewportAnchor =
        document.getElementById("viewportContainer") ||
        document.getElementById("threeViewport") ||
        document.querySelector("[data-viewport]");

      if (viewportAnchor && viewportAnchor.parentNode) {
        viewportAnchor.parentNode.insertBefore(container, viewportAnchor.nextSibling);
      } else {
        document.body.appendChild(container);
      }
    }

    container.innerHTML = `
      <div style="display:flex;flex-direction:column;gap:8px;padding:10px;border:1px solid #222b3d;border-radius:10px;background:#0d1118;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
          <strong style="font-size:0.85rem;color:#93c5fd;">Eredeti kép</strong>
          <span id="originalImageStatus" style="font-size:0.75rem;color:#9aa6bc;">Nincs kép</span>
        </div>
        <div style="position:relative;width:100%;aspect-ratio:4/3;border-radius:8px;overflow:hidden;background:#161c28;display:flex;align-items:center;justify-content:center;">
          <img id="originalImagePreview" alt="Beimportált eredeti kép" style="max-width:100%;max-height:100%;object-fit:contain;display:none;" />
          <span id="originalPlaceholderText" style="font-size:0.78rem;color:#7b879e;padding:8px;text-align:center;">
            Tölts be egy képet az eredeti kép megtekintéséhez.
          </span>
        </div>
      </div>

      <div style="display:flex;flex-direction:column;gap:8px;padding:10px;border:1px solid #222b3d;border-radius:10px;background:#0d1118;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
          <strong style="font-size:0.85rem;color:#93c5fd;">Belső margó és kör alakú medál maszk</strong>
          <span id="processedMaskStatus" style="font-size:0.75rem;color:#9aa6bc;">Alapállapot</span>
        </div>
        <div style="position:relative;width:100%;aspect-ratio:4/3;border-radius:8px;overflow:hidden;background:#161c28;display:flex;align-items:center;justify-content:center;">
          <canvas id="processedMaskCanvas" width="320" height="240" style="max-width:100%;max-height:100%;object-fit:contain;display:block;"></canvas>
        </div>
      </div>
    `;

    this.originalImgEl = container.querySelector("#originalImagePreview");
    this.originalStatusEl = container.querySelector("#originalImageStatus");
    this.processedCanvasEl = container.querySelector("#processedMaskCanvas");
    this.processedStatusEl = container.querySelector("#processedMaskStatus");

    this.renderProcessedMask();
  }

  /**
   * Beállítja a beimportált eredeti képet (HTMLImageElement, HTMLCanvasElement, ImageBitmap,
   * Blob/File vagy dataURL/URL string).
   */
  async setOriginalImage(source, settings = null) {
    this.ensureDom();
    if (settings && typeof settings === "object") {
      this.lastSettings = { ...this.lastSettings, ...settings };
    }

    if (!source) {
      this.lastImage = null;
      if (this.originalImgEl) {
        this.originalImgEl.removeAttribute("src");
        this.originalImgEl.style.display = "none";
      }
      const ph = document.getElementById("originalPlaceholderText");
      if (ph) ph.style.display = "block";
      if (this.originalStatusEl) this.originalStatusEl.textContent = "Nincs kép";
      this.renderProcessedMask();
      return;
    }

    let imgEl = null;
    let objectUrlToRevoke = null;

    if (source instanceof HTMLImageElement) {
      imgEl = source;
    } else if (typeof source === "string") {
      imgEl = await this._loadImageFromUrl(source);
    } else if (source instanceof Blob || (typeof File !== "undefined" && source instanceof File)) {
      objectUrlToRevoke = URL.createObjectURL(source);
      imgEl = await this._loadImageFromUrl(objectUrlToRevoke);
    } else if (typeof ImageBitmap !== "undefined" && source instanceof ImageBitmap) {
      const c = document.createElement("canvas");
      c.width = source.width;
      c.height = source.height;
      c.getContext("2d").drawImage(source, 0, 0);
      imgEl = await this._loadImageFromUrl(c.toDataURL("image/png"));
    } else if (source instanceof HTMLCanvasElement) {
      imgEl = await this._loadImageFromUrl(source.toDataURL("image/png"));
    }

    if (objectUrlToRevoke) {
      setTimeout(() => URL.revokeObjectURL(objectUrlToRevoke), 4000);
    }

    if (!imgEl) return;

    this.lastImage = imgEl;

    if (this.originalImgEl) {
      this.originalImgEl.src = imgEl.currentSrc || imgEl.src;
      this.originalImgEl.style.display = "block";
    }
    const ph = document.getElementById("originalPlaceholderText");
    if (ph) ph.style.display = "none";
    if (this.originalStatusEl) {
      this.originalStatusEl.textContent = `${imgEl.naturalWidth || imgEl.width}×${imgEl.naturalHeight || imgEl.height} px`;
    }

    this.renderProcessedMask();
  }

  updateSettings(settings = {}) {
    this.lastSettings = { ...this.lastSettings, ...settings };
    this.renderProcessedMask();
  }

  /**
   * Kirajzolja a belső margóval illesztett képet és a kör alakú medál maszkot.
   * Külön figyel a tiszta élekre (edge-aware simítás / maszk-szél).
   */
  renderProcessedMask() {
    this.ensureDom();
    const canvas = this.processedCanvasEl;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const w = canvas.width || 320;
    const h = canvas.height || 240;
    ctx.clearRect(0, 0, w, h);

    // Sötét háttér
    ctx.fillStyle = "#11151d";
    ctx.fillRect(0, 0, w, h);

    const { innerMarginPx, shape, featherPx } = this.lastSettings;
    const pad = Math.max(4, Math.min(Math.min(w, h) * 0.35, Number(innerMarginPx) || 14));
    const innerX = pad;
    const innerY = pad;
    const innerW = Math.max(10, w - pad * 2);
    const innerH = Math.max(10, h - pad * 2);

    ctx.save();
    this._applyMedalClipPath(ctx, innerX, innerY, innerW, innerH, shape);
    ctx.clip();

    if (this.lastImage) {
      // Kép illesztése a belső margón belül aránytartóan ("cover" vagy "contain" a medálhoz)
      const imgW = this.lastImage.naturalWidth || this.lastImage.width || 1;
      const imgH = this.lastImage.naturalHeight || this.lastImage.height || 1;
      const scale = Math.max(innerW / imgW, innerH / imgH);
      const drawW = imgW * scale;
      const drawH = imgH * scale;
      const dx = innerX + (innerW - drawW) / 2;
      const dy = innerY + (innerH - drawH) / 2;

      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(this.lastImage, dx, dy, drawW, drawH);
    } else {
      ctx.fillStyle = "#1e2738";
      ctx.fillRect(innerX, innerY, innerW, innerH);
      ctx.fillStyle = "#9aa6bc";
      ctx.font = "12px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("Medál maszk előnézet", w / 2, h / 2);
    }

    ctx.restore();

    // Finom, tiszta szélkontúr (medál perem és belső margó jelzés)
    ctx.save();
    if (featherPx > 0) {
      ctx.shadowColor = "rgba(147, 197, 253, 0.25)";
      ctx.shadowBlur = Math.min(8, featherPx * 2);
    }
    ctx.strokeStyle = "#60a5fa";
    ctx.lineWidth = 1.5;
    this._applyMedalClipPath(ctx, innerX, innerY, innerW, innerH, shape);
    ctx.stroke();
    ctx.restore();

    // Belső margó keretvonal (halvány referencia)
    ctx.save();
    ctx.strokeStyle = "rgba(148, 163, 184, 0.28)";
    ctx.setLineDash([4, 4]);
    ctx.lineWidth = 1;
    ctx.strokeRect(innerX, innerY, innerW, innerH);
    ctx.restore();

    if (this.processedStatusEl) {
      const shapeLabel = shape === "circle" ? "Kör medál" : shape === "rounded" ? "Lekerekített" : "Négyzet";
      this.processedStatusEl.textContent = `${shapeLabel} · Margó: ${Math.round(pad)}px`;
    }
  }

  _applyMedalClipPath(ctx, x, y, w, h, shape) {
    ctx.beginPath();
    if (shape === "circle") {
      const cx = x + w / 2;
      const cy = y + h / 2;
      const r = Math.min(w, h) / 2;
      ctx.arc(cx, cy, Math.max(2, r), 0, Math.PI * 2);
    } else if (shape === "rounded") {
      const radius = Math.min(w, h) * 0.16;
      ctx.roundRect(x, y, w, h, radius);
    } else {
      ctx.rect(x, y, w, h);
    }
    ctx.closePath();
  }

  _loadImageFromUrl(url) {
    return new Promise((resolve) => {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = url;
    });
  }
}
