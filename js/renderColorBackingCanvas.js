/* ============================================================================
 * FÁJL ÖSSZEFOGLALÓ (HU):
 * Tartalmazza a `renderColorBackingCanvas` függvényt, amely a hátoldali
 * illesztéshez tükrözött színes háttérképet rajzolja ki a `backingCanvas`
 * vászonra.
 * ============================================================================ */
export function renderColorBackingCanvas(els, cols, rows, colorMap, insideMap) {
  const bCanvas = els.backingCanvas;
  bCanvas.width = cols; bCanvas.height = rows;
  const bCtx = bCanvas.getContext('2d');
  const bImg = bCtx.createImageData(cols, rows);
  const flipHoriz = !els.mirrorX.checked;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const srcC = flipHoriz ? cols - 1 - c : c;
      const srcI = r * cols + srcC;
      const dstP = (r * cols + c) * 4;
      if (!insideMap[srcI]) {
        bImg.data[dstP] = 255; bImg.data[dstP + 1] = 255; bImg.data[dstP + 2] = 255; bImg.data[dstP + 3] = 255;
        continue;
      }
      bImg.data[dstP] = colorMap[srcI * 3];
      bImg.data[dstP + 1] = colorMap[srcI * 3 + 1];
      bImg.data[dstP + 2] = colorMap[srcI * 3 + 2];
      bImg.data[dstP + 3] = 255;
    }
  }
  bCtx.putImageData(bImg, 0, 0);
  els.downloadBackingBtn.disabled = false;
  els.printBackingBtn.disabled = false;
}