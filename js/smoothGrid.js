/* ============================================================================
 * FÁJL ÖSSZEFOGLALÓ (HU):
 * Tartalmazza a `smoothGrid` függvényt, amely a felhasználói simítási
 * sugár alapján hívja meg a 2D Gauss-simítást.
 * ============================================================================ */
import { gaussianSmooth2D } from './gaussianSmooth2D.js';

export function smoothGrid(data, cols, rows, radius) {
  if (radius <= 0.05) return data;
  const passes = Math.max(1, Math.min(3, Math.ceil(radius)));
  return gaussianSmooth2D(data, cols, rows, radius * (0.75 + passes * 0.15));
}