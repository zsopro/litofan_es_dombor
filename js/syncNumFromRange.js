/* ============================================================================
 * FÁJL ÖSSZEFOGLALÓ (HU):
 * Tartalmazza a `syncNumFromRange` függvényt, amely a csúszka változásakor
 * frissíti a hozzá tartozó számmezőt.
 * ============================================================================ */
import { formatPairNum } from './formatPairNum.js';

export function syncNumFromRange(pair) {
  const val = parseFloat(pair.range.value);
  if (document.activeElement !== pair.num) pair.num.value = formatPairNum(val, pair.decimals);
}