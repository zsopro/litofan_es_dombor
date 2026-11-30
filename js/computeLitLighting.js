/* ============================================================================
 * FÁJL ÖSSZEFOGLALÓ (HU):
 * Tartalmazza a `computeLitLighting` függvényt, amely egy 3D lap normálvektora
 * és egy irányított fényforrás alapján kiszámítja a fényértéket.
 * ============================================================================ */
export function computeLitLighting(pts, fallbackTone) {
  const a = pts[0], b = pts[1], c = pts[2];
  const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
  const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
  let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
  const len = Math.hypot(nx, ny, nz) || 1;
  nx /= len; ny /= len; nz /= len;
  const diff = Math.max(0, nx * -0.38 + ny * 0.52 + nz * 0.76);
  const spec = Math.pow(diff, 14) * 0.22;
  return Math.min(1.15, 0.24 + diff * 0.72 + fallbackTone * 0.14 + spec);
}