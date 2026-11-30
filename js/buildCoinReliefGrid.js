/* ============================================================================
 * FÁJL ÖSSZEFOGLALÓ (HU):
 * Tartalmazza a `buildCoinReliefGrid` függvényt, amely a képből kör alakú
 * érme/medál domborművet készít margózással, háttér-kiegyenlítéssel és
 * szegélygyűrűvel.
 * ============================================================================ */
import { percentileSorted } from './percentileSorted.js';
import { gaussianSmooth2D } from './gaussianSmooth2D.js';

export function buildCoinReliefGrid(ctxState, maxPreviewRes = null) {
  const { els, loadedImage } = ctxState;
  const diameterMm = Math.max(15, parseFloat(els.coinDiameter.value) || 60.0);
  const baseThicknessMm = Math.max(0.4, parseFloat(els.coinBaseThick.value) || 2.4);
  const reliefDepthMm = Math.max(0.1, parseFloat(els.coinReliefDepth.value) || 1.8);
  const rawRes = Math.max(60, Math.min(340, parseInt(els.coinResolution.value, 10) || 180));
  const resolution = maxPreviewRes ? Math.min(rawRes, maxPreviewRes) : rawRes;

  const marginFactor = Math.min(1.0, Math.max(0.2, parseFloat(els.coinMarginFactor.value) || 0.82));
  const rimInner = Math.max(0.0, Math.min(0.99, parseFloat(els.coinRimInner.value) || 0.80));
  const rimOuter = Math.max(rimInner, Math.min(1.0, parseFloat(els.coinRimOuter.value) || 0.99));
  const rimBoost = Math.max(0.0, Math.min(1.5, parseFloat(els.coinRimBoost.value) || 0.72));
  const engraved = els.coinReliefSign.value === 'engraved';

  const w = loadedImage.naturalWidth, h = loadedImage.naturalHeight, R = resolution / 2;
  const effectiveRes = Math.max(16, Math.round(resolution * marginFactor));
  let newW, newH;
  if (w > h) { newW = effectiveRes; newH = Math.max(8, Math.round(h * (effectiveRes / w))); }
  else { newH = effectiveRes; newW = Math.max(8, Math.round(w * (effectiveRes / h))); }

  const srcCanvas = document.createElement('canvas');
  srcCanvas.width = newW; srcCanvas.height = newH;
  const sctx = srcCanvas.getContext('2d', { willReadFrequently: true });
  sctx.drawImage(loadedImage, 0, 0, newW, newH);
  const sData = sctx.getImageData(0, 0, newW, newH).data;

  const grayVals = new Float32Array(newW * newH);
  for (let i = 0; i < newW * newH; i++) {
    const p = i * 4;
    let g = 0.299 * sData[p] + 0.587 * sData[p + 1] + 0.114 * sData[p + 2];
    if (engraved) g = 255 - g;
    grayVals[i] = g;
  }

  const medianImg = percentileSorted(grayVals, 50);
  const rect = new Float32Array(resolution * resolution);
  rect.fill(medianImg);
  const xOffset = Math.floor((resolution - newW) / 2);
  const yOffset = Math.floor((resolution - newH) / 2);
  for (let y = 0; y < newH; y++) {
    for (let x = 0; x < newW; x++) rect[(yOffset + y) * resolution + (xOffset + x)] = grayVals[y * newW + x];
  }

  const inside = new Uint8Array(resolution * resolution);
  const rNormGrid = new Float32Array(resolution * resolution);
  const insidePixels = [];
  for (let i = 0; i < resolution; i++) {
    const ny = (i - R) / R;
    for (let j = 0; j < resolution; j++) {
      const nx = (j - R) / R;
      const dSq = nx * nx + ny * ny;
      const idx = i * resolution + j;
      rNormGrid[idx] = Math.sqrt(dSq);
      if (dSq <= 1.0) { inside[idx] = 1; insidePixels.push(rect[idx]); }
    }
  }

  const medianInside = percentileSorted(insidePixels, 50);
  const bgTrend = gaussianSmooth2D(rect, resolution, resolution, resolution * 0.12);
  const reliefRaw = new Float32Array(resolution * resolution);
  for (let idx = 0; idx < reliefRaw.length; idx++) {
    reliefRaw[idx] = (rect[idx] - bgTrend[idx]) * 0.65 + (rect[idx] - medianInside) * 0.35;
  }
  const reliefSmooth = gaussianSmooth2D(reliefRaw, resolution, resolution, 0.8);
  const insideReliefVals = [];
  for (let idx = 0; idx < reliefSmooth.length; idx++) if (inside[idx]) insideReliefVals.push(reliefSmooth[idx]);

  const rMin = percentileSorted(insideReliefVals, 2);
  const rMax = percentileSorted(insideReliefVals, 98);
  const denom = rMax - rMin + 1e-6;

  const heightNorm = new Float32Array(resolution * resolution);
  for (let idx = 0; idx < heightNorm.length; idx++) {
    if (!inside[idx]) { heightNorm[idx] = 0.0; continue; }
    let hVal = Math.min(1.0, Math.max(0.0, (reliefSmooth[idx] - rMin) / denom));
    const rn = rNormGrid[idx];
    if (rn >= rimInner && rn <= rimOuter) hVal = Math.max(hVal, rimBoost);
    heightNorm[idx] = hVal;
  }

  return { resolution, rawRes, R, diameterMm, baseThicknessMm, reliefDepthMm, heightNorm, inside, canvasRect: rect, newW, newH, xOffset, yOffset };
}