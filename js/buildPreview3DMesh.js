/* ============================================================================
 * FÁJL ÖSSZEFOGLALÓ (HU):
 * Tartalmazza a `buildPreview3DMesh` függvényt, amely a litofán vastagság-
 * rácsból és keretből felépíti a 3D előnézeti lapokat.
 * ============================================================================ */
import { signedDistToShapeMm } from './signedDistToShapeMm.js';
import { mapPoint } from './mapPoint.js';
import { computeLitLighting } from './computeLitLighting.js';

export function buildPreview3DMesh(ctxState, cols, rows, widthMm, heightMm, thicknessMm, colorMap, minT, maxT) {
  const { els } = ctxState;
  const borderMm = Math.max(0, parseFloat(els.borderMm.value) || 0);
  const borderH = Math.max(0.5, parseFloat(els.borderHeightMm.value) || 3.6);
  const shapeMode = els.shapeMode.value;
  const curveAngle = parseFloat(els.curveAngle.value) || 60;
  const outline = els.shapeOutline.value;
  const isColorMode = els.colorMode.value === 'color';

  const step = Math.max(1, Math.ceil(cols / 50));
  const pCols = Math.max(12, Math.ceil(cols / step)), pRows = Math.max(12, Math.ceil(rows / step));
  const totalW = widthMm + borderMm * 2, totalH = heightMm + borderMm * 2;
  const gCols = pCols + (borderMm > 0 ? 12 : 0), gRows = pRows + (borderMm > 0 ? 12 : 0);
  const params = { totalW, totalH, shapeMode, curveAngle };

  const refMax = Math.max(maxT, borderH, minT + 0.1), refMin = Math.min(minT, borderH);
  const span = Math.max(0.001, refMax - refMin);

  const topGrid = new Array(gRows * gCols), botGrid = new Array(gRows * gCols);
  const toneGrid = new Float32Array(gRows * gCols), rgbGrid = new Uint8ClampedArray(gRows * gCols * 3);
  const activeGrid = new Uint8Array(gRows * gCols);

  for (let r = 0; r < gRows; r++) {
    for (let c = 0; c < gCols; c++) {
      const u = c / (gCols - 1) - 0.5, v = 0.5 - r / (gRows - 1);
      const xMm = u * totalW, yMm = v * totalH;
      const distMm = signedDistToShapeMm(xMm, yMm, widthMm, heightMm, outline);
      let zVal = 0.0, tone = 0.5, active = 0, cr = 210, cg = 225, cb = 240;

      if (distMm <= 0.0) {
        const ic = Math.min(cols - 1, Math.max(0, Math.round((xMm / widthMm + 0.5) * (cols - 1))));
        const ir = Math.min(rows - 1, Math.max(0, Math.round((0.5 - yMm / heightMm) * (rows - 1))));
        const srcIdx = ir * cols + ic;
        zVal = thicknessMm[srcIdx] || minT;
        tone = Math.min(1, Math.max(0, (zVal - refMin) / span));
        cr = colorMap[srcIdx * 3]; cg = colorMap[srcIdx * 3 + 1]; cb = colorMap[srcIdx * 3 + 2];
        active = 1;
      } else if (borderMm > 0 && distMm <= borderMm) {
        zVal = borderH; tone = 0.85; cr = 215; cg = 228; cb = 242; active = 1;
      }

      const gIdx = r * gCols + c;
      topGrid[gIdx] = mapPoint(u, v, zVal, params); botGrid[gIdx] = mapPoint(u, v, 0.0, params);
      toneGrid[gIdx] = tone; rgbGrid[gIdx * 3] = cr; rgbGrid[gIdx * 3 + 1] = cg; rgbGrid[gIdx * 3 + 2] = cb;
      activeGrid[gIdx] = active;
    }
  }

  const avgRgb = (indices) => {
    let sr = 0, sg = 0, sb = 0;
    for (const idx of indices) { sr += rgbGrid[idx * 3]; sg += rgbGrid[idx * 3 + 1]; sb += rgbGrid[idx * 3 + 2]; }
    const n = indices.length || 1;
    return [Math.round(sr / n), Math.round(sg / n), Math.round(sb / n)];
  };

  const faces = [];
  for (let r = 0; r < gRows - 1; r++) {
    for (let c = 0; c < gCols - 1; c++) {
      const i00 = r * gCols + c, i10 = r * gCols + (c + 1), i11 = (r + 1) * gCols + (c + 1), i01 = (r + 1) * gCols + c;
      if (activeGrid[i00] && activeGrid[i10] && activeGrid[i11] && activeGrid[i01]) {
        const avgTone = (toneGrid[i00] + toneGrid[i10] + toneGrid[i11] + toneGrid[i01]) * 0.25;
        const rgb = avgRgb([i00, i10, i11, i01]);
        const tPts = [topGrid[i00], topGrid[i10], topGrid[i11], topGrid[i01]];
        const bPts = [botGrid[i00], botGrid[i10], botGrid[i11], botGrid[i01]];
        faces.push({ pts: tPts, shade: computeLitLighting(tPts, avgTone), rgb });
        faces.push({ pts: bPts, shade: 0.22 + avgTone * 0.12, rgb });
      }
      for (const [a, b] of [[i00, i10], [i10, i11], [i11, i01], [i01, i00]]) {
        if (activeGrid[a] !== activeGrid[b]) {
          const sPts = [topGrid[a], topGrid[b], botGrid[b], botGrid[a]];
          faces.push({ pts: sPts, shade: computeLitLighting(sPts, 0.7), rgb: avgRgb([a, b]) });
        }
      }
    }
  }

  for (let c = 0; c < gCols - 1; c++) {
    if (activeGrid[c] && activeGrid[c + 1]) {
      const p = [topGrid[c], topGrid[c + 1], botGrid[c + 1], botGrid[c]];
      faces.push({ pts: p, shade: computeLitLighting(p, 0.7), rgb: avgRgb([c, c + 1]) });
    }
    const lr = (gRows - 1) * gCols;
    if (activeGrid[lr + c] && activeGrid[lr + c + 1]) {
      const p = [topGrid[lr + c], topGrid[lr + c + 1], botGrid[lr + c + 1], botGrid[lr + c]];
      faces.push({ pts: p, shade: computeLitLighting(p, 0.7), rgb: avgRgb([lr + c, lr + c + 1]) });
    }
  }

  for (let r = 0; r < gRows - 1; r++) {
    const i0 = r * gCols, i1 = (r + 1) * gCols;
    if (activeGrid[i0] && activeGrid[i1]) {
      const p = [topGrid[i0], topGrid[i1], botGrid[i1], botGrid[i0]];
      faces.push({ pts: p, shade: computeLitLighting(p, 0.7), rgb: avgRgb([i0, i1]) });
    }
    const rc0 = r * gCols + (gCols - 1), rc1 = (r + 1) * gCols + (gCols - 1);
    if (activeGrid[rc0] && activeGrid[rc1]) {
      const p = [topGrid[rc0], topGrid[rc1], botGrid[rc1], botGrid[rc0]];
      faces.push({ pts: p, shade: computeLitLighting(p, 0.7), rgb: avgRgb([rc0, rc1]) });
    }
  }

  return { faces, maxDim: Math.max(totalW, totalH, 10), isColor: isColorMode };
}