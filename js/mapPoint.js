/* ============================================================================
 * FÁJL ÖSSZEFOGLALÓ (HU):
 * Tartalmazza a `mapPoint` függvényt, amely a síkbeli (u, v, z) pontot síklapos
 * vagy hengeresen ívelt 3D térbeli ponttá alakítja.
 * ============================================================================ */
export function mapPoint(uNorm, vNorm, zVal, params) {
  if (params.shapeMode === 'curved') {
    const angleRad = (params.curveAngle * Math.PI) / 180;
    const radius = params.totalW / Math.max(0.1, angleRad);
    const theta = uNorm * angleRad;
    const r = radius + zVal;
    return [r * Math.sin(theta), vNorm * params.totalH, r * Math.cos(theta) - radius];
  }
  return [uNorm * params.totalW, vNorm * params.totalH, zVal];
}