/* ============================================================================
 * FÁJL ÖSSZEFOGLALÓ (HU):
 * Tartalmazza a `syncHeightFromWidth` függvényt, amely képarány-megtartás
 * mellett kiszámolja a magasságot a szélességből.
 * ============================================================================ */
export function syncHeightFromWidth(ctxState) {
  const { els, loadedImage } = ctxState;
  if (!loadedImage || !els.lockAspect.checked) return;
  const w = parseFloat(els.widthMm.value) || 100;
  els.heightMm.value = String(Math.max(10, Math.round(w * (loadedImage.naturalHeight / loadedImage.naturalWidth) * 10) / 10));
}