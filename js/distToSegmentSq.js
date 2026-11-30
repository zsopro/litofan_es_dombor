/* ============================================================================
 * FÁJL ÖSSZEFOGLALÓ (HU):
 * Tartalmazza a `distToSegmentSq` függvényt, amely egy 2D pont és egy szakasz
 * közötti távolság négyzetét számolja ki.
 * ============================================================================ */
export function distToSegmentSq(px, py, ax, ay, bx, by) {
  const vx = bx - ax, vy = by - ay;
  const wx = px - ax, wy = py - ay;
  // Szakasz hosszának négyzete
  const lenSq = vx * vx + vy * vy;
  // Vetületi paraméter [0, 1] között
  let t = lenSq > 1e-9 ? (wx * vx + wy * vy) / lenSq : 0;
  t = Math.max(0, Math.min(1, t));
  const dx = px - (ax + t * vx), dy = py - (ay + t * vy);
  return dx * dx + dy * dy;
}