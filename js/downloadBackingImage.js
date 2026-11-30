/* ============================================================================
 * FÁJL ÖSSZEFOGLALÓ (HU):
 * Tartalmazza a `downloadBackingImage` függvényt, amely a `backingCanvas`
 * tartalmát PNG fájlként letölti.
 * ============================================================================ */
export function downloadBackingImage(ctxState) {
  const { loadedImage, sourceFileName, els } = ctxState;
  if (!loadedImage) return;
  const link = document.createElement('a');
  link.download = `${sourceFileName || 'kep'}_szines_hatter_tukrozott.png`;
  link.href = els.backingCanvas.toDataURL('image/png');
  document.body.appendChild(link);
  link.click();
  link.remove();
}