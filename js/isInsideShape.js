/* ============================================================================
 * FÁJL ÖSSZEFOGLALÓ (HU):
 * Tartalmazza az `isInsideShape` függvényt, amely normalizált [-0.5, 0.5]
 * koordinátákban ellenőrzi, hogy egy pont az alakzaton belül van-e.
 * ============================================================================ */
export function isInsideShape(uNorm, vNorm, outline) {
  if (outline === 'circle') return (uNorm / 0.5) ** 2 + (vNorm / 0.5) ** 2 <= 1.0;
  if (outline === 'triangle') {
    const y01 = vNorm + 0.5;
    if (y01 < 0 || y01 > 1) return false;
    return Math.abs(uNorm) <= 0.5 * (1.0 - y01);
  }
  if (outline === 'parallelogram') {
    const skew = vNorm * 0.35;
    return Math.abs(uNorm - skew) <= 0.36 && Math.abs(vNorm) <= 0.45;
  }
  if (outline === 'hexagon') {
    const ax = Math.abs(uNorm) / 0.5, ay = Math.abs(vNorm) / 0.5;
    return ay <= 0.866 && ax + ay * 0.577 <= 1.0;
  }
  return Math.abs(uNorm) <= 0.5 && Math.abs(vNorm) <= 0.5;
}