/* ============================================================================
 * FÁJL ÖSSZEFOGLALÓ (HU):
 * Tartalmazza a `syncWidthFromHeight` függvényt, amely képarány-megtartás
 * mellett kiszámolja a szélességet a magasságból.
 * ============================================================================ */
export function syncWidthFromHeight(ctxState) {
  const { els, loadedImage } = ctxState;
  if (!loadedImage || !els.lockAspect.checked) return;
  const h = parseFloat(els.heightMm.value) || 75;
  els.widthMm.value = String(Math.max(10, Math.round(h * (loadedImage.naturalWidth / loadedImage.naturalHeight) * 10) / 10));
}