/* ============================================================================
 * FÁJL ÖSSZEFOGLALÓ (HU):
 * Tartalmazza a `distToPolygon` függvényt, amely előjeles 2D távolságot
 * számol egy pont és egy zárt sokszög között (belül negatív, kívül pozitív).
 * ============================================================================ */
import { distToSegmentSq } from './distToSegmentSq.js';

export function distToPolygon(px, py, poly) {
  let inside = false;
  let minDistSq = Infinity;
  // Ray-casting pont-a-poligonban teszt + legközelebbi él távolsága
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    const dy = yj - yi;
    const intersect = ((yi > py) !== (yj > py)) &&
      px < ((xj - xi) * (py - yi)) / (Math.abs(dy) < 1e-12 ? (dy >= 0 ? 1e-12 : -1e-12) : dy) + xi;
    if (intersect) inside = !inside;
    const dSq = distToSegmentSq(px, py, xi, yi, xj, yj);
    if (dSq < minDistSq) minDistSq = dSq;
  }
  const d = Math.sqrt(minDistSq);
  return inside ? -d : d;
}