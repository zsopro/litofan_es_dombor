/* ============================================================================
 * FÁJL ÖSSZEFOGLALÓ (HU):
 * Tartalmazza a `syncRangeFromNum` függvényt, amely a számmező értékét
 * érvényesíti és frissíti a csúszkát.
 * ============================================================================ */
import { formatPairNum } from './formatPairNum.js';

export function syncRangeFromNum(pair, clampOnCommit = false) {
  const raw = pair.num.value.replace(',', '.').trim();
  if (raw === '' || raw === '-') return;
  const parsed = parseFloat(raw);
  if (Number.isNaN(parsed)) return;
  const clamped = Math.min(parseFloat(pair.range.max), Math.max(parseFloat(pair.range.min), parsed));
  pair.range.value = String(clamped);
  if (clampOnCommit) pair.num.value = formatPairNum(clamped, pair.decimals);
}