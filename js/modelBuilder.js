/**
 * js/modelBuilder.js
 * Tiszta magasságtér- (frontZ, backZ) generálás a belső képhez:
 * - A frontZ és backZ rács kizárólag a belső dombormű / litofán magasságát tartalmazza
 *   (a 3D keretet a solidGeometryBuilder építi fel külön, éles, fűrészfog-mentes lépcsővel),
 *   így a belső határnál a bilineáris mintavételezés soha nem keveri össze a keret és a kép magasságát.
 */

export function buildStudioModelData(imgEl, state) {
  const res = Math.max(128, Math.min(512, Math.round(state.resolution || 320)));
  const widthMm = Math.max(15, Number(state.widthMm) || 80);
  const heightMm = Math.max(15, Number(state.heightMm) || 80);

  const frameEnabled = Boolean(state.frameEnabled ?? true);
  const frameInnerDiameterMm = Math.max(10, Number(state.frameInnerDiameterMm ?? Math.min(widthMm, heightMm)));
  const frameOuterDiameterMm = Math.max(frameInnerDiameterMm + 0.5, Number(state.frameOuterDiameterMm ?? (frameInnerDiameterMm + 8)));

  const totalWidthMm = frameEnabled ? Math.max(widthMm, frameOuterDiameterMm) : widthMm;
  const totalHeightMm = frameEnabled ? Math.max(heightMm, frameOuterDiameterMm) : heightMm;

  // A belső képhez használt aktív befoglaló méret (mm)
  const artWidthMm = frameEnabled ? frameInnerDiameterMm : widthMm;
  const artHeightMm = frameEnabled ? frameInnerDiameterMm : heightMm;

  const aspect = artWidthMm / Math.max(1, artHeightMm);
  const cols = aspect >= 1 ? res : Math.max(64, Math.round(res * aspect));
  const rows = aspect >= 1 ? Math.max(64, Math.round(res / aspect)) : res;

  const workCanvas = document.createElement("canvas");
  workCanvas.width = cols;
  workCanvas.height = rows;
  const ctx = workCanvas.getContext("2d", { willReadFrequently: true });

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, cols, rows);

  const marginRatio = Math.max(0, Math.min(0.42, (Number(state.innerMarginPx) || 0) / 280));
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
  const dx = (cols - drawW) / 2 + panX;
  const dy = (rows - drawH) / 2 + panY;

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

  const lumGrid = new Float32Array(n);
  const contrast = Number(state.contrast ?? 1.05);
  const gamma = Math.max(0.2, Number(state.gamma ?? 1.0));
  const shapeId = state.shapeId || "circle";

  for (let r = 0; r < rows; r++) {
    const srcY = rows - 1 - r;
    for (let c = 0; c < cols; c++) {
      const idx = r * cols + c;
      const pIdx = (srcY * cols + c) * 4;

      let l = (0.299 * rgba[pIdx] + 0.587 * rgba[pIdx + 1] + 0.114 * rgba[pIdx + 2]) / 255;
      l = (l - 0.5) * contrast + 0.5;
      l = Math.max(0, Math.min(1, l));
      l = Math.pow(l, 1 / gamma);
      lumGrid[idx] = l;
    }
  }

  const smoothStrength = Math.max(0, Math.min(1, Number(state.edgeSmoothStrength ?? 0.45)));
  const smoothedLum = smoothGridFull(lumGrid, cols, rows, smoothStrength);

  const baseThicknessMm = Math.max(0.6, Number(state.baseThicknessMm) || 1.8);
  const reliefDepthMm = Math.max(0.2, Number(state.reliefDepthMm) || 2.2);
  const twoSided = state.mode === "emboss" ? Boolean(state.twoSided ?? true) : false;
  const mirrorBack = state.mode === "emboss" ? Boolean(state.mirrorBack ?? true) : false;
  const invertRelief = Boolean(state.invertRelief ?? false);

  const minLithoMm = Math.max(0.4, Number(state.minThicknessMm) || 0.8);
  const maxLithoMm = Math.max(minLithoMm + 0.2, Number(state.maxThicknessMm) || 3.2);

  const frontZ = new Float32Array(n);
  const backZ = new Float32Array(n);
  const thicknessGrid = new Float32Array(n);
  const fullMask = new Uint8Array(n).fill(1);

  const halfCore = baseThicknessMm / 2;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const idx = r * cols + c;
      const lFront = smoothedLum[idx];
      const heightFactorFront = invertRelief ? lFront : (1.0 - lFront);

      if (state.mode === "lithophane") {
        const lithoThick = minLithoMm + (1.0 - lFront) * (maxLithoMm - minLithoMm);
        frontZ[idx] = lithoThick;
        backZ[idx] = 0;
        thicknessGrid[idx] = lithoThick;
      } else {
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

  const heightSmooth = Math.min(0.65, smoothStrength * 0.75);
  const finalFrontZ = smoothGridFull(frontZ, cols, rows, heightSmooth);
  const finalBackZ = smoothGridFull(backZ, cols, rows, heightSmooth);

  return {
    mode: state.mode,
    shapeId,
    cols,
    rows,
    widthMm: totalWidthMm,
    heightMm: totalHeightMm,
    artWidthMm,
    artHeightMm,
    mask: fullMask,
    lumGrid: smoothedLum,
    frontZ: finalFrontZ,
    backZ: finalBackZ,
    thicknessGrid,
    frameEnabled,
    frameOuterDiameterMm,
    frameInnerDiameterMm,
    twoSided,
    mirrorBack,
    invertRelief,
    baseThicknessMm,
    reliefDepthMm,
    minLithoMm,
    maxLithoMm
  };
}

function smoothGridFull(src, cols, rows, strength) {
  if (strength <= 0.001) return src;
  const out = new Float32Array(src.length);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const idx = r * cols + c;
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











/**  OLD
 * js/modelBuilder.js
 * Felépíti a pontos magasságtér-, keret- és vastagságrácsot Dombor és Litofán módhoz:
 * - Külső átmérő (frameOuterDiameterMm) és belső átmérő (frameInnerDiameterMm) alapján
 *   minden alakzat körül generálható a 3D keret (mindkét módban: Dombor és Litofán).
 * - Dombor módban alapértelmezetten a SÖTÉT részek emelkednek ki (invertRelief: false),
 *   valódi anyagvastagsággal (alaplap + kétoldali ±Z domborulat, hátoldalon tükrözve).
 * - Litofán módban a sötét részek vastagabbak, a világosak vékonyabbak (minThicknessMm..maxThicknessMm).
 */

/*import { isPointInShape } from "./shapeMask.js";

export function buildStudioModelData(imgEl, state) {
  const res = Math.max(64, Math.min(420, Math.round(state.resolution || 240)));
  const widthMm = Math.max(15, Number(state.widthMm) || 80);
  const heightMm = Math.max(15, Number(state.heightMm) || 80);

  // Keret átmérők (mm): külső és belső átmérő a választott alakzat köré
  const frameEnabled = Boolean(state.frameEnabled ?? true);
  const frameInnerDiameterMm = Math.max(10, Number(state.frameInnerDiameterMm ?? Math.min(widthMm, heightMm)));
  const frameOuterDiameterMm = Math.max(frameInnerDiameterMm + 0.5, Number(state.frameOuterDiameterMm ?? (frameInnerDiameterMm + 8)));

  // A teljes befoglaló méretet igazítjuk, ha a keret külső átmérője nagyobb
  const totalWidthMm = frameEnabled ? Math.max(widthMm, frameOuterDiameterMm) : widthMm;
  const totalHeightMm = frameEnabled ? Math.max(heightMm, frameOuterDiameterMm) : heightMm;

  const aspect = totalWidthMm / Math.max(1, totalHeightMm);
  const cols = aspect >= 1 ? res : Math.max(32, Math.round(res * aspect));
  const rows = aspect >= 1 ? Math.max(32, Math.round(res / aspect)) : res;

  const workCanvas = document.createElement("canvas");
  workCanvas.width = cols;
  workCanvas.height = rows;
  const ctx = workCanvas.getContext("2d", { willReadFrequently: true });

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, cols, rows);

  // Belső belső-átmérő / margó arány a belső képhez
  const innerDiameterScale = Math.min(1.0, frameInnerDiameterMm / Math.max(1, frameOuterDiameterMm));
  const marginRatio = Math.max(0, Math.min(0.42, (Number(state.innerMarginPx) || 0) / 280));
  const zoom = Math.max(0.5, Math.min(3.0, (Number(state.zoomPct) || 100) / 100));
  const panX = ((Number(state.offsetXPct) || 0) / 100) * cols;
  const panY = ((Number(state.offsetYPct) || 0) / 100) * rows;

  const padX = cols * marginRatio;
  const padY = rows * marginRatio;
  const innerW = Math.max(6, (cols - padX * 2) * innerDiameterScale);
  const innerH = Math.max(6, (rows - padY * 2) * innerDiameterScale);

  const imgW = imgEl.naturalWidth || imgEl.width || 1;
  const imgH = imgEl.naturalHeight || imgEl.height || 1;
  const baseScale = Math.min(innerW / imgW, innerH / imgH) * zoom;
  const drawW = imgW * baseScale;
  const drawH = imgH * baseScale;
  const dx = (cols - drawW) / 2 + panX;
  const dy = (rows - drawH) / 2 + panY;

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

  const lumGrid = new Float32Array(n);
  const bodyMask = new Uint8Array(n);
  const frameMask = new Uint8Array(n);

  const cx = (cols - 1) / 2;
  const cy = (rows - 1) / 2;

  // Belső alakzat sugara és külső keret sugara pixelben
  const outerScale = frameEnabled ? 1.0 : innerDiameterScale;
  const outerRx = Math.max(3, ((cols - padX * 2) / 2) * outerScale);
  const outerRy = Math.max(3, ((rows - padY * 2) / 2) * outerScale);

  const innerRx = Math.max(2, ((cols - padX * 2) / 2) * innerDiameterScale);
  const innerRy = Math.max(2, ((rows - padY * 2) / 2) * innerDiameterScale);

  const contrast = Number(state.contrast ?? 1.05);
  const gamma = Math.max(0.2, Number(state.gamma ?? 1.0));
  const shapeId = state.shapeId || "circle";

  for (let r = 0; r < rows; r++) {
    const srcY = rows - 1 - r;
    const yNormFromCenter = (rows - 1 - srcY) - cy;
    for (let c = 0; c < cols; c++) {
      const idx = r * cols + c;
      const pIdx = (srcY * cols + c) * 4;

      const xFromCenter = c - cx;

      const insideInner = isPointInShape(shapeId, xFromCenter / innerRx, yNormFromCenter / innerRy);
      const insideOuter = isPointInShape(shapeId, xFromCenter / outerRx, yNormFromCenter / outerRy);

      const isFrame = frameEnabled && insideOuter && !insideInner;
      frameMask[idx] = isFrame ? 1 : 0;
      bodyMask[idx] = insideOuter ? 1 : 0;

      let l = (0.299 * rgba[pIdx] + 0.587 * rgba[pIdx + 1] + 0.114 * rgba[pIdx + 2]) / 255;
      l = (l - 0.5) * contrast + 0.5;
      l = Math.max(0, Math.min(1, l));
      l = Math.pow(l, 1 / gamma);
      lumGrid[idx] = l;
    }
  }

  const smoothStrength = Math.max(0, Math.min(1, Number(state.edgeSmoothStrength ?? 0.45)));
  const smoothedLum = smoothLuminanceGrid(lumGrid, bodyMask, cols, rows, smoothStrength);

  const baseThicknessMm = Math.max(0.6, Number(state.baseThicknessMm) || 1.8);
  const reliefDepthMm = Math.max(0.2, Number(state.reliefDepthMm) || 2.2);
  const twoSided = state.mode === "emboss" ? Boolean(state.twoSided ?? true) : false;
  const mirrorBack = state.mode === "emboss" ? Boolean(state.mirrorBack ?? true) : false;
  const invertRelief = Boolean(state.invertRelief ?? false); // alap: sötét kiemelkedő

  const minLithoMm = Math.max(0.4, Number(state.minThicknessMm) || 0.8);
  const maxLithoMm = Math.max(minLithoMm + 0.2, Number(state.maxThicknessMm) || 3.2);

  const frontZ = new Float32Array(n);
  const backZ = new Float32Array(n);
  const thicknessGrid = new Float32Array(n);

  const halfCore = baseThicknessMm / 2;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const idx = r * cols + c;
      if (!bodyMask[idx]) {
        frontZ[idx] = halfCore;
        backZ[idx] = twoSided ? -halfCore : 0;
        thicknessGrid[idx] = baseThicknessMm;
        continue;
      }

      if (frameMask[idx]) {
        // Keret sáv: külső és belső átmérő közötti határozott, tiszta perem
        if (state.mode === "lithophane") {
          const frameThick = Math.max(maxLithoMm, minLithoMm + 1.2);
          frontZ[idx] = frameThick;
          backZ[idx] = 0;
          thicknessGrid[idx] = frameThick;
        } else {
          const frameHeight = halfCore + reliefDepthMm * 1.15;
          frontZ[idx] = frameHeight;
          backZ[idx] = twoSided ? -frameHeight : 0;
          thicknessGrid[idx] = twoSided ? frameHeight * 2 : frameHeight;
        }
        continue;
      }

      const lFront = smoothedLum[idx];
      const heightFactorFront = invertRelief ? lFront : (1.0 - lFront);

      if (state.mode === "lithophane") {
        const lithoThick = minLithoMm + (1.0 - lFront) * (maxLithoMm - minLithoMm);
        frontZ[idx] = lithoThick;
        backZ[idx] = 0;
        thicknessGrid[idx] = lithoThick;
      } else {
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
    shapeId,
    cols,
    rows,
    widthMm: totalWidthMm,
    heightMm: totalHeightMm,
    mask: bodyMask,
    frameMask,
    lumGrid: smoothedLum,
    frontZ,
    backZ,
    thicknessGrid,
    frameEnabled,
    frameOuterDiameterMm,
    frameInnerDiameterMm,
    twoSided,
    mirrorBack,
    invertRelief,
    baseThicknessMm,
    reliefDepthMm,
    minLithoMm,
    maxLithoMm
  };
}




function smoothGrid(src, mask, cols, rows, strength) {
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

function smoothLuminanceGrid(src, mask, cols, rows, strength) {
  return smoothGrid(src, mask, cols, rows, strength);
}

function smoothHeightGrid(src, mask, cols, rows, strength) {
  return smoothGrid(src, mask, cols, rows, strength);
}*/
