/* ============================================================================
 * FÁJL ÖSSZEFOGLALÓ (HU):
 * Tartalmazza a `signedDistToShapeMm` függvényt, amely bármely 2D (mm) pont
 * előjeles távolságát számolja ki a kiválasztott alakzattól (kör/poligon).
 * ============================================================================ */
import { distToPolygon } from './distToPolygon.js';
import { getShapePolygonMm } from './getShapePolygonMm.js';

export function signedDistToShapeMm(xMm, yMm, w, h, outline) {
  if (outline === 'circle') {
    const rx = Math.max(1e-6, w / 2), ry = Math.max(1e-6, h / 2);
    const nx = xMm / rx, ny = yMm / ry;
    const rNorm = Math.hypot(nx, ny);
    if (rNorm < 1e-9) return -Math.min(rx, ry);
    // Vetített pont az ellipszis/kör peremén
    const bx = (nx / rNorm) * rx, by = (ny / rNorm) * ry;
    return Math.hypot(xMm, yMm) - Math.hypot(bx, by);
  }
  return distToPolygon(xMm, yMm, getShapePolygonMm(w, h, outline));
}