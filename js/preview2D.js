/**
 * js/preview2D.js
 * Visszaállítja a 2D-s előnézeti kártyákat (beimportált eredeti kép + belső margóval és
 * választott alakzat maszkkal ellátott 2D kép) a beállítási panel vagy a munkaterület alatt.
 */

import { isPointInShape } from "./shapeMask.js";\nimport { t, applyTranslationsToDOM } from "./i18n.js";

export class Preview2DPanel {
  constructor(hostEl) {
    this.hostEl = hostEl;
    this.imgEl = null;
    this.maskCanvas = null;
    this.sourceImg = null;
    this.settings = {
      shapeId: "circle",
      innerMarginPx: 14,
      zoomPct: 100,
      offsetXPct: 0,
      offsetYPct: 0,
      flipHorizontal: false
    };
    this.mount();
  }

  mount() {
    if (!this.hostEl) return;
    let box = this.hostEl.querySelector("#restored2dPreviews");
    if (!box) {
      box = document.createElement("div");
      box.id = "restored2dPreviews";
      box.className = "control-group";
      box.innerHTML = `
        <h4 data-i18n="preview2d.title">2D előnézetek (Eredeti &amp; Maszk)</h4>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
          <div style="display:flex;flex-direction:column;gap:4px;">
            <span style="font-size:0.72rem;color:#9aa6bc;" data-i18n="preview2d.original">Eredeti kép</span>'
            <div style="background:#0c0f14;border:1px solid #283246;border-radius:8px;aspect-ratio:1/1;display:flex;align-items:center;justify-content:center;overflow:hidden;">
              <img id="restoredOriginalImg" alt="Eredeti kép" style="max-width:100%;max-height:100%;object-fit:contain;display:none;" />
              <span id="restoredOriginalEmpty" style="font-size:0.7rem;color:#64748b;padding:4px;text-align:center;" data-i18n="preview2d.empty">Alap minta</span>
            </div>
          </div>
          <div style="display:flex;flex-direction:column;gap:4px;">
            <span style="font-size:0.72rem;color:#9aa6bc;" data-i18n="preview2d.masked">Belső margó + alakzat maszk</span>
            <div style="background:#0c0f14;border:1px solid #283246;border-radius:8px;aspect-ratio:1/1;display:flex;align-items:center;justify-content:center;overflow:hidden;">
              <canvas id="restoredMaskCanvas" width="160" height="160" style="width:100%;height:100%;object-fit:contain;"></canvas>
            </div>
          </div>
        </div>
      `;
      this.hostEl.prepend(box);
    }

    this.imgEl = box.querySelector("#restoredOriginalImg");
    this.emptyEl = box.querySelector("#restoredOriginalEmpty");
    this.maskCanvas = box.querySelector("#restoredMaskCanvas");
    applyTranslationsToDOM(box);\n    this.render();\n  }
  }

  setSourceImage(imgEl, isUserUploaded = true) {
    this.sourceImg = imgEl;
    if (this.imgEl && this.emptyEl) {
      if (imgEl && isUserUploaded) {
        const c = document.createElement("canvas");
        c.width = imgEl.naturalWidth || imgEl.width || 128;
        c.height = imgEl.naturalHeight || imgEl.height || 128;
        c.getContext("2d").drawImage(imgEl, 0, 0);
        this.imgEl.src = c.toDataURL("image/png");
        this.imgEl.style.display = "block";
        this.emptyEl.style.display = "none";
      } else {
        this.imgEl.removeAttribute("src");
        this.imgEl.style.display = "none";
        this.emptyEl.style.display = "block";
      }
    }
    applyTranslationsToDOM(box);\n    this.render();\n  }
  }

  updateSettings(next) {
    this.settings = { ...this.settings, ...next };\n    if (this.hostEl) applyTranslationsToDOM(this.hostEl);\n    this.render();
    applyTranslationsToDOM(box);\n    this.render();\n  }
  }

  render() {
    if (!this.maskCanvas) return;
    const ctx = this.maskCanvas.getContext("2d");
    const w = this.maskCanvas.width;
    const h = this.maskCanvas.height;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = "#0c0f14";
    ctx.fillRect(0, 0, w, h);

    const pad = Math.max(4, Math.min(w * 0.35, Number(this.settings.innerMarginPx) || 0));
    const innerX = pad;
    const innerY = pad;
    const innerW = Math.max(8, w - pad * 2);
    const innerH = Math.max(8, h - pad * 2);

    // Belső margó keretvonal
    ctx.strokeStyle = "rgba(148, 163, 184, 0.3)";
    ctx.setLineDash([3, 3]);
    ctx.strokeRect(innerX, innerY, innerW, innerH);
    ctx.setLineDash([]);

    if (!this.sourceImg) return;

    const offCanvas = document.createElement("canvas");
    offCanvas.width = w;
    offCanvas.height = h;
    const octx = offCanvas.getContext("2d");

    const zoom = Math.max(0.5, Math.min(3.0, (Number(this.settings.zoomPct) || 100) / 100));
    const panX = ((Number(this.settings.offsetXPct) || 0) / 100) * innerW;
    const panY = ((Number(this.settings.offsetYPct) || 0) / 100) * innerH;

    const iw = this.sourceImg.naturalWidth || this.sourceImg.width || 1;
    const ih = this.sourceImg.naturalHeight || this.sourceImg.height || 1;
    const scale = Math.min(innerW / iw, innerH / ih) * zoom;
    const dw = iw * scale;
    const dh = ih * scale;
    const dx = innerX + (innerW - dw) / 2 + panX;
    const dy = innerY + (innerH - dh) / 2 + panY;

    octx.save();
    if (this.settings.flipHorizontal) {
      octx.translate(w, 0);
      octx.scale(-1, 1);
      octx.drawImage(this.sourceImg, w - dx - dw, dy, dw, dh);
    } else {
      octx.drawImage(this.sourceImg, dx, dy, dw, dh);
    }
    octx.restore();

    const imgData = octx.getImageData(0, 0, w, h);
    const data = imgData.data;
    const cx = innerX + innerW / 2;
    const cy = innerY + innerH / 2;
    const rx = innerW / 2;
    const ry = innerH / 2;

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const nx = (x - cx) / rx;
        const ny = (y - cy) / ry;
        const inside = isPointInShape(this.settings.shapeId || "circle", nx, ny);
        const p = (y * w + x) * 4;
        if (!inside) {
          data[p] = 16;
          data[p + 1] = 22;
          data[p + 2] = 34;
          data[p + 3] = 255;
        }
      }
    }

    ctx.putImageData(imgData, 0, 0);

    // Finom körvonal a maszk szélén
    ctx.strokeStyle = "#60a5fa";
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    let started = false;
    for (let y = 0; y < h; y += 2) {
      for (let x = 0; x < w; x += 2) {
        const nx = (x - cx) / rx;
        const ny = (y - cy) / ry;
        if (isPointInShape(this.settings.shapeId || "circle", nx, ny)) {
          if (!started) {
            ctx.moveTo(x, y);
            started = true;
          } else {
            ctx.lineTo(x, y);
          }
        }
      }
    }
    ctx.stroke();
  }
}
