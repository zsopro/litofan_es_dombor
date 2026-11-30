/* ============================================================================
 * FÁJL ÖSSZEFOGLALÓ (HU):
 * Tartalmazza a `percentileSorted` függvényt, amely lineáris interpolációval
 * számolja ki egy numerikus tömb adott percentilis (0–100%) értékét.
 * ============================================================================ */
export function percentileSorted(arr, p) {
  if (!arr || !arr.length) return 0;
  const sorted = Float32Array.from(arr).sort();
  const idx = Math.min(sorted.length - 1, Math.max(0, (p / 100) * (sorted.length - 1)));
  const lo = Math.floor(idx), hi = Math.ceil(idx);
  if (lo === hi) return sorted[lo];
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (idx - lo);
}