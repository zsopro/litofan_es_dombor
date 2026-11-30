/* ============================================================================
 * FÁJL ÖSSZEFOGLALÓ (HU):
 * Tartalmazza a `formatPairNum` függvényt, amely a csúszka-számmező párok
 * értékeit a megadott tizedesjegy-számmal formázza.
 * ============================================================================ */
export function formatPairNum(val, decimals) {
  return decimals === 0 ? String(Math.round(val)) : val.toFixed(decimals);
}