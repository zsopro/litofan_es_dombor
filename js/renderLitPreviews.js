/* ============================================================================
 * FÁJL ÖSSZEFOGLALÓ (HU):
 * Tartalmazza a `renderLitPreviews` függvényt, amely frissíti a litofán
 * átvilágítási és magasságtérkép előnézeteit, valamint a 3D mintát.
 * ============================================================================ */
import { buildThicknessGrid } from './buildThicknessGrid.js';
import { updateColorPalette } from './updateColorPalette.js';
import { renderColorBackingCanvas } from './renderColorBackingCanvas.js';
import { buildPreview3DMesh } from './buildPreview3DMesh.js';

export function renderLitPreviews(ctxState, updateBadgesFn, renderActive3DFn, setStatusFn) {
  const { els, loadedImage } = ctxState;
  updateBadgesFn();
  if (!loadedImage) { renderActive3DFn(); return; }

  try {
    const { cols, rows, rawCols, fullRows, widthMm, heightMm, thicknessMm, insideMap, colorMap, minT, maxT } =
      buildThicknessGrid(ctxState, 160);

    els.heightCanvas.width = cols; els.heightCanvas.height = rows;
    const hCtx = els.heightCanvas.getContext('2d');
    const hImg = hCtx.createImageData(cols, rows);

    els.litCanvas.width = cols; els.litCanvas.height = rows;
    const lCtx = els.litCanvas.getContext('2d');
    const lImg = lCtx.createImageData(cols, rows);

    const span = Math.max(0.001, maxT - minT);
    for (let i = 0; i < thicknessMm.length; i++) {
      const p = i * 4;
      if (!insideMap[i]) {
        hImg.data[p] = 11; hImg.data[p + 1] = 18; hImg.data[p + 2] = 32; hImg.data[p + 3] = 255;
        lImg.data[p] = 11; lImg.data[p + 1] = 18; lImg.data[p + 2] = 32; lImg.data[p + 3] = 255;
        continue;
      }
      const norm = Math.min(1, Math.max(0, (thicknessMm[i] - minT) / span));
      const gVal = Math.round(norm * 255);
      hImg.data[p] = gVal; hImg.data[p + 1] = gVal; hImg.data[p + 2] = gVal; hImg.data[p + 3] = 255;

      const trans = Math.exp(-1.35 * norm);
      lImg.data[p] = Math.min(255, Math.round(trans * 255));
      lImg.data[p + 1] = Math.min(255, Math.round(trans * 244));
      lImg.data[p + 2] = Math.min(255, Math.round(trans * 220));
      lImg.data[p + 3] = 255;
    }
    hCtx.putImageData(hImg, 0, 0);
    lCtx.putImageData(lImg, 0, 0);

    if (els.colorMode.value === 'color') updateColorPalette(els.colorSwatches, colorMap, insideMap);
    else if (els.colorMode.value === 'color_bg') renderColorBackingCanvas(els, cols, rows, colorMap, insideMap);

    ctxState.previewMesh = buildPreview3DMesh(ctxState, cols, rows, widthMm, heightMm, thicknessMm, colorMap, minT, maxT);
    if (ctxState.currentOperation === 'lit') {
      els.meshStats.textContent = `${rawCols}×${fullRows} STL rács · ~${(rawCols * fullRows * 4).toLocaleString('hu-HU')} háromszög`;
      renderActive3DFn();
    }
  } catch (err) {
    setStatusFn(`Litofán előnézeti hiba: ${err.message}`, 'err');
  }
}