/* ============================================================================
 * FÁJL ÖSSZEFOGLALÓ (HU):
 * Tartalmazza a `renderActive3D` függvényt, amely az aktuális mód alapján
 * frissíti a litofán vagy az érme/medál 3D előnézeti vásznát.
 * ============================================================================ */
import { draw3DMeshToCanvas } from './draw3DMeshToCanvas.js';

export function renderActive3D(ctxState) {
  const { els, currentOperation, previewMesh, coinPreviewMesh, cam } = ctxState;
  if (currentOperation === 'coin') draw3DMeshToCanvas(els.coin3dCanvas, coinPreviewMesh, cam, true);
  else draw3DMeshToCanvas(els.stlCanvas, previewMesh, cam, false);
}