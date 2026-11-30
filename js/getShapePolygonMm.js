/* ============================================================================
 * FÁJL ÖSSZEFOGLALÓ (HU):
 * Tartalmazza a `getShapePolygonMm` függvényt, amely a kiválasztott alakzat
 * milliméteres csúcspontjait állítja elő szélesség és magasság alapján.
 * ============================================================================ */
export function getShapePolygonMm(w, h, outline) {
  const hw = w / 2, hh = h / 2;
  if (outline === 'triangle') return [[-hw, -hh], [hw, -hh], [0, hh]];
  if (outline === 'parallelogram') {
    const skew = w * 0.175, hSkew = h * 0.45, halfBase = w * 0.36;
    return [[-halfBase - skew, -hSkew], [halfBase - skew, -hSkew], [halfBase + skew, hSkew], [-halfBase + skew, hSkew]];
  }
  if (outline === 'hexagon') {
    const rx = hw, ry = hh * 0.866;
    return [[0, ry], [rx, ry * 0.5], [rx, -ry * 0.5], [0, -ry], [-rx, -ry * 0.5], [-rx, ry * 0.5]];
  }
  return [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]];
}