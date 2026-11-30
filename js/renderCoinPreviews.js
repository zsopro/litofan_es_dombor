/* ============================================================================
 * FÁJL ÖSSZEFOGLALÓ (HU):
 * Tartalmazza a `renderCoinPreviews` függvényt, amely kirajzolja az érme
 * dombormű és maszk előnézetét, valamint a kétoldalas 3D hálót.
 * ============================================================================ */
import { buildCoinReliefGrid } from './buildCoinReliefGrid.js';
import { computeLitLighting } from './computeLitLighting.js';

export function renderCoinPreviews(ctxState, updateBadgesFn, renderActive3DFn) {
  const { els, loadedImage } = ctxState;
  updateBadgesFn();
  if (!loadedImage) { renderActive3DFn(); return; }

  const coinData = buildCoinReliefGrid(ctxState, 140);
  const { resolution, rawRes, R, heightNorm, inside, canvasRect, newW, newH, xOffset, yOffset, diameterMm } = coinData;

  els.coinReliefCanvas.width = resolution; els.coinReliefCanvas.height = resolution;
  const rCtx = els.coinReliefCanvas.getContext('2d');
  const rImg = rCtx.createImageData(resolution, resolution);

  els.coinMaskCanvas.width = resolution; els.coinMaskCanvas.height = resolution;
  const mCtx = els.coinMaskCanvas.getContext('2d');
  const mImg = mCtx.createImageData(resolution, resolution);

  for (let idx = 0; idx < resolution * resolution; idx++) {
    const p = idx * 4;
    if (!inside[idx]) {
      rImg.data[p] = 11; rImg.data[p + 1] = 18; rImg.data[p + 2] = 32; rImg.data[p + 3] = 255;
      mImg.data[p] = 11; mImg.data[p + 1] = 18; mImg.data[p + 2] = 32; mImg.data[p + 3] = 255;
      continue;
    }
    const v = Math.round(heightNorm[idx] * 255);
    rImg.data[p] = v; rImg.data[p + 1] = Math.round(v * 0.88); rImg.data[p + 2] = Math.round(v * 0.65); rImg.data[p + 3] = 255;
    const g = Math.min(255, Math.max(0, Math.round(canvasRect[idx])));
    mImg.data[p] = g; mImg.data[p + 1] = g; mImg.data[p + 2] = g; mImg.data[p + 3] = 255;
  }
  rCtx.putImageData(rImg, 0, 0);
  mCtx.putImageData(mImg, 0, 0);

  mCtx.strokeStyle = 'rgba(245, 158, 11, 0.75)';
  mCtx.lineWidth = Math.max(1, resolution / 220);
  mCtx.strokeRect(xOffset + 0.5, yOffset + 0.5, newW, newH);
  mCtx.strokeStyle = 'rgba(56, 189, 248, 0.7)';
  mCtx.beginPath(); mCtx.arc(R, R, R * 0.99, 0, Math.PI * 2); mCtx.stroke();

  const step = Math.max(1, Math.ceil(resolution / 50));
  const pN = Math.max(12, Math.ceil(resolution / step));
  const halfBase = coinData.baseThicknessMm / 2.0;
  const topG = new Array(pN * pN), botG = new Array(pN * pN);
  const toneG = new Float32Array(pN * pN), actG = new Uint8Array(pN * pN);

  for (let r = 0; r < pN; r++) {
    const sr = Math.min(resolution - 1, r * step);
    const ny = (sr - R) / R;
    const yMm = -(sr - R) * (diameterMm / resolution);
    for (let c = 0; c < pN; c++) {
      const sc = Math.min(resolution - 1, c * step);
      const nx = (sc - R) / R;
      const xMm = (sc - R) * (diameterMm / resolution);
      const idx = sr * resolution + sc;
      const isIn = nx * nx + ny * ny <= 1.0 ? 1 : 0;
      const hVal = isIn ? heightNorm[idx] : 0.0;
      const zDisp = halfBase + hVal * coinData.reliefDepthMm;
      const gIdx = r * pN + c;
      topG[gIdx] = [xMm, yMm, zDisp]; botG[gIdx] = [xMm, yMm, -zDisp];
      toneG[gIdx] = hVal; actG[gIdx] = isIn;
    }
  }

  const faces = [];
  for (let r = 0; r < pN - 1; r++) {
    for (let c = 0; c < pN - 1; c++) {
      const i00 = r * pN + c, i10 = r * pN + (c + 1), i11 = (r + 1) * pN + (c + 1), i01 = (r + 1) * pN + c;
      if (actG[i00] && actG[i10] && actG[i11] && actG[i01]) {
        const tAvg = (toneG[i00] + toneG[i10] + toneG[i11] + toneG[i01]) * 0.25;
        const tPts = [topG[i00], topG[i10], topG[i11], topG[i01]];
        const bPts = [botG[i00], botG[i10], botG[i11], botG[i01]];
        faces.push({ pts: tPts, shade: computeLitLighting(tPts, tAvg) });
        faces.push({ pts: bPts, shade: 0.24 + tAvg * 0.22 });
      }
      for (const [a, b] of [[i00, i10], [i10, i11], [i11, i01], [i01, i00]]) {
        if (actG[a] !== actG[b]) {
          const sPts = [topG[a], topG[b], botG[b], botG[a]];
          faces.push({ pts: sPts, shade: computeLitLighting(sPts, 0.72) });
        }
      }
    }
  }

  ctxState.coinPreviewMesh = { faces, maxDim: Math.max(diameterMm, 12), isColor: false };
  const estTris = rawRes * rawRes * 4;
  els.coinStatsBadge.textContent = `${rawRes}×${rawRes} · ~${estTris.toLocaleString('hu-HU')} háromszög`;
  if (ctxState.currentOperation === 'coin') {
    els.meshStats.textContent = `Érme Ø ${diameterMm.toFixed(1)} mm · ~${estTris.toLocaleString('hu-HU')} háromszög`;
    renderActive3DFn();
  }
}