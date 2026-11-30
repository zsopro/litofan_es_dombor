/* ============================================================================
 * FÁJL ÖSSZEFOGLALÓ (HU):
 * Tartalmazza a `printBackingImage` függvényt, amely elindítja a tükrözött
 * színes háttérkép azonnali nyomtatását.
 * ============================================================================ */
export function printBackingImage(ctxState) {
  const { loadedImage, els } = ctxState;
  if (!loadedImage) return;
  els.printArea.innerHTML = '';
  const img = document.createElement('img');
  img.src = els.backingCanvas.toDataURL('image/png');
  img.alt = 'Színes háttér nyomat';
  els.printArea.appendChild(img);
  window.print();
}