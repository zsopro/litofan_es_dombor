/* ============================================================================
 * FÁJL ÖSSZEFOGLALÓ (HU):
 * Tartalmazza a `buildThicknessGrid` függvényt, amely a képből és a
 * beállításokból előállítja a litofán vastagságrácsát (mm).
 * ============================================================================ */
import { isInsideShape } from './isInsideShape.js';
import { smoothGrid } from './smoothGrid.js';

export function buildThicknessGrid(ctxState, maxPreviewCols = null) {
  const { els, loadedImage } = ctxState;
  const widthMm = Math.max(10, parseFloat(els.widthMm.value) || 100);
  const heightMm = Math.max(10, parseFloat(els.heightMm.value) || 75);
  const rawCols = Math.max(40, Math.min(450, parseInt(els.gridCols.value, 10) || 220));
  const cols = maxPreviewCols ? Math.min(rawCols, maxPreviewCols) : rawCols;
  const rows = Math.max(20, Math.min(450, Math.round(cols * (heightMm / widthMm))));

  // Pozícionálás és közelítés
  const offsetXPct = (parseFloat(els.imgOffsetX.value) || 0) / 100;
  const offsetYPct = (parseFloat(els.imgOffsetY.value) || 0) / 100;
  const zoomFactor = Math.max(1.0, (parseFloat(els.imgZoom.value) || 100) / 100);
  const dxPx = Math.round(offsetXPct * cols * zoomFactor);
  const dyPx = Math.round(-offsetYPct * rows * zoomFactor);
  const drawW = cols * zoomFactor, drawH = rows * zoomFactor;

  const tempCanvas = document.createElement('canvas');
  tempCanvas.width = cols; tempCanvas.height = rows;
  const tctx = tempCanvas.getContext('2d', { willReadFrequently: true });
  tctx.fillStyle = '#808080';
  tctx.fillRect(0, 0, cols, rows);

  tctx.save();
  tctx.translate(cols / 2 + dxPx, rows / 2 + dyPx);
  if (els.mirrorX.checked) tctx.scale(-1, 1);
  tctx.drawImage(loadedImage, -drawW / 2, -drawH / 2, drawW, drawH);
  tctx.restore();

  const imgData = tctx.getImageData(0, 0, cols, rows).data;
  const gamma = parseFloat(els.gamma.value);
  const contrast = parseFloat(els.contrast.value);
  const isStandard = els.reliefMode.value === 'standard';
  const outline = els.shapeOutline.value;

  let normMap = new Float32Array(cols * rows);
  const insideMap = new Uint8Array(cols * rows);
  const colorMap = new Uint8ClampedArray(cols * rows * 3);

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const i = r * cols + c;
      const uNorm = c / (cols - 1) - 0.5;
      const vNorm = 0.5 - r / (rows - 1);
      const inside = isInsideShape(uNorm, vNorm, outline) ? 1 : 0;
      insideMap[i] = inside;
      const idx = i * 4;
      colorMap[i * 3] = imgData[idx]; colorMap[i * 3 + 1] = imgData[idx + 1]; colorMap[i * 3 + 2] = imgData[idx + 2];

      let lum = (0.299 * imgData[idx] + 0.587 * imgData[idx + 1] + 0.114 * imgData[idx + 2]) / 255;
      lum = (lum - 0.5) * contrast + 0.5;
      lum = Math.min(1, Math.max(0, lum));
      lum = Math.pow(lum, gamma);
      normMap[i] = inside ? (isStandard ? 1.0 - lum : lum) : 0.0;
    }
  }

  normMap = smoothGrid(normMap, cols, rows, parseFloat(els.smoothRadius.value));
  const minT = parseFloat(els.minThick.value);
  let maxT = parseFloat(els.maxThick.value);
  if (maxT < minT + 0.1) maxT = minT + 0.1;

  const thicknessMm = new Float32Array(cols * rows);
  for (let i = 0; i < normMap.length; i++) {
    thicknessMm[i] = insideMap[i] ? minT + normMap[i] * (maxT - minT) : 0.0;
  }

  const fullRows = Math.max(20, Math.min(450, Math.round(rawCols * (heightMm / widthMm))));
  return { cols, rows, rawCols, fullRows, widthMm, heightMm, thicknessMm, insideMap, colorMap, minT, maxT, outline };
}