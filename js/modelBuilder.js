/**
 * js/modelBuilder.js
 * Felépíti a pontos magasságtér- és vastagságrácsot a Dombor és Litofán módokhoz:
 * - Dombor módban alapértelmezetten a SÖTÉT részek emelkednek ki (invertRelief: false -> sötét = magasabb),
 *   valódi anyagvastagsággal (alaplap + kétoldali ±Z domborulat, hátoldalon tükrözve).
 * - Litofán módban változó falvastagságot állít elő (minThicknessMm..maxThicknessMm)
 *   és támogatja a sík / ívelt geometria paramétereket.
 */

import { isPointInShape } from "./shapeMask.js";

export function buildStudioModelData(imgEl, state) {
  const res = Math.max(48, Math.min(260, Math.round(state.resolution || 140)));
  const widthMm = Math.max(15, Number(state.widthMm) || 80);
  const heightMm = Math.max(15, Number(state.heightMm) || 80);
  const aspect = widthMm / Math.max(1, heightMm);

  const cols = aspect >= 1 ? res : Math.max(32, Math.round(res * aspect));
  const rows = aspect >= 1 ? Math.max(32, Math.round(res / aspect)) : res;

  const workCanvas = document.createElement("canvas");
  workCanvas.width = cols;
  workCanvas.height = rows;
  const ctx = workCanvas.getContext("2d", { willReadFrequently: true });

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, cols, rows);

  // Belső margó aránya (0..35%)
  const marginRatio = Math.max(0, Math.min(0.35, (Number(state.innerMarginPx) || 0) / 280));
  const zoom = Math.max(0.5, Math.min(3.0, (Number(state.zoomPct) || 100) / 100));
  const panX = ((Number(state.offsetXPct) || 0) / 100) * cols;
  const panY = ((Number(state.offsetYPct) || 0) / 100) * rows;

  const padX = cols * marginRatio;
  const padY = rows * marginRatio;
  const innerW = Math.max(6, cols - padX * 2);
  const innerH = Math.max(6, rows - padY * 2);

  const imgW = imgEl.naturalWidth || imgEl.width || 1;
  const imgH = imgEl.naturalHeight || imgEl.height || 1;
  const baseScale = Math.min(innerW / imgW, innerH / imgH) * zoom;
  const drawW = imgW * baseScale;
  const drawH = imgH * baseScale;
  const dx = padX + (innerW - drawW) / 2 + panX;
  const dy = padY + (innerH - drawH) / 2 + panY;

  ctx.save();
  if (state.flipHorizontal) {
    ctx.translate(cols, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(imgEl, cols - dx - drawW, dy, drawW, drawH);
  } else {
    ctx.drawImage(imgEl, dx, dy, drawW, drawH);
  }
  ctx.restore();

  const rgba = ctx.getImageData(0, 0, cols, rows).data;
  const n = cols * rows;

  // Luminancia rács [0..1], ahol 0 = sötét, 1 = világos
  const lumGrid = new Float32Array(n);
  const mask = new Uint8Array(n);

  const cx = (cols - 1) / 2;
  const cy = (rows - 1) / 2;
  const rx = Math.max(2, innerW / 2);
  const ry = Math.max(2, innerH / 2);

  const contrast = Number(state.contrast ?? 1.0);
  const gamma = Math.max(0.2, Number(state.gamma ?? 1.0));

  for (let r = 0; r < rows; r++) {
    // 3D-ben r=0 alul van, canvasban srcY=rows-1 alul van
    const srcY = rows - 1 - r;
    for (let c = 0; c < cols; c++) {
      const idx = r * cols + c;
      const pIdx = (srcY * cols + c) * 4;

      const nx = (c - cx) / rx;
      const ny = ((rows - 1 - srcY) - cy) / ry;
      const inside = isPointInShape(state.shapeId || "circle", nx, ny) ? 1 : 0;
      mask[idx] = inside;

      let l = (0.299 * rgba[pIdx] + 0.587 * rgba[pIdx + 1] + 0.114 * rgba[pIdx + 2]) / 255;
      // Kontraszt és gamma korrekció
      l = (l - 0.5) * contrast + 0.5;
      l = Math.max(0, Math.min(1, l));
      l = Math.pow(l, 1 / gamma);
      lumGrid[idx] = l;
    }
  }

  // Finom szél- és felületsimítás (edgeSmoothStrength: 0..1)
  const smoothStrength = Math.max(0, Math.min(1, Number(state.edgeSmoothStrength ?? 0.45)));
  const smoothedLum = smoothLuminanceGrid(lumGrid, mask, cols, rows, smoothStrength);

  const baseThicknessMm = Math.max(0.6, Number(state.baseThicknessMm) || 1.8);
  const reliefDepthMm = Math.max(0.2, Number(state.reliefDepthMm) || 2.4);
  const twoSided = state.mode === "emboss" ? Boolean(state.twoSided ?? true) : false;
  const mirrorBack = state.mode === "emboss" ? Boolean(state.mirrorBack ?? true) : false;
  // Dombor módban alapértelmezetten a SÖTÉT részek emelkednek ki (darkFactor = 1 - lum)
  const invertRelief = Boolean(state.invertRelief ?? false);

  const minLithoMm = Math.max(0.4, Number(state.minThicknessMm) || 0.8);
  const maxLithoMm = Math.max(minLithoMm + 0.2, Number(state.maxThicknessMm) || 3.2);

  // Front (felső, +Z) és Back (alsó, -Z) magasságrácsok
  const frontZ = new Float32Array(n);
  const backZ = new Float32Array(n);
  const thicknessGrid = new Float32Array(n);

  const halfCore = baseThicknessMm / 2;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const idx = r * cols + c;
      if (!mask[idx]) {
        frontZ[idx] = halfCore;
        backZ[idx] = twoSided ? -halfCore : 0;
        thicknessGrid[idx] = twoSided ? baseThicknessMm : baseThicknessMm;
        continue;
      }

      const lFront = smoothedLum[idx];
      // Sötét = 1.0 kiemelkedés alapértelmezettként; ha invertRelief igaz, akkor világos = 1.0
      const heightFactorFront = invertRelief ? lFront : (1.0 - lFront);

      if (state.mode === "lithophane") {
        // Litofán: sötét (alacsony lum) = vastagabb, világos (magas lum) = vékonyabb
        const lithoThick = minLithoMm + (1.0 - lFront) * (maxLithoMm - minLithoMm);
        frontZ[idx] = lithoThick;
        backZ[idx] = 0;
        thicknessGrid[idx] = lithoThick;
      } else {
        // Dombor (medál / érme) mód: valódi anyagvastagság a központi mag köré építve
        const embossFront = heightFactorFront * reliefDepthMm;
        frontZ[idx] = halfCore + embossFront;

        if (twoSided) {
          const backC = mirrorBack ? (cols - 1 - c) : c;
          const backIdx = r * cols + backC;
          const lBack = smoothedLum[backIdx];
          const heightFactorBack = invertRelief ? lBack : (1.0 - lBack);
          const embossBack = heightFactorBack * reliefDepthMm;
          backZ[idx] = -(halfCore + embossBack);
          thicknessGrid[idx] = baseThicknessMm + embossFront + embossBack;
        } else {
          backZ[idx] = 0;
          thicknessGrid[idx] = halfCore + embossFront;
        }
      }
    }
  }

  return {
    mode: state.mode,
    shapeId: state.shapeId || "circle",
    cols,
    rows,
    widthMm,
    heightMm,
    mask,
    lumGrid: smoothedLum,
    frontZ,
    backZ,
    thicknessGrid,
    twoSided,
    mirrorBack,
    invertRelief,
    baseThicknessMm,
    reliefDepthMm,
    minLithoMm,
    maxLithoMm
  };
}

function smoothLuminanceGrid(src, mask, cols, rows, strength) {
  if (strength <= 0.001) return src;
  const out = new Float32Array(src.length);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const idx = r * cols + c;
      if (!mask[idx]) {
        out[idx] = src[idx];
        continue;
      }
      let sum = src[idx] * 4;
      let wSum = 4;
      for (let dr = -1; dr <= 1; dr++) {
        const nr = r + dr;
        if (nr < 0 || nr >= rows) continue;
        for (let dc = -1; dc <= 1; dc++) {
          if (dr === 0 && dc === 0) continue;
          const nc = c + dc;
          if (nc < 0 || nc >= cols) continue;
          const nIdx = nr * cols + nc;
          if (!mask[nIdx]) continue;
          const w = (dr === 0 || dc === 0) ? 2 : 1;
          sum += src[nIdx] * w;
          wSum += w;
        }
      }
      const avg = sum / wSum;
      out[idx] = src[idx] * (1 - strength) + avg * strength;
    }
  }
  return out;
}