/* ============================================================================
 * FÁJL ÖSSZEFOGLALÓ (HU):
 * Tartalmazza az `updateBadges` függvényt, amely frissíti a felületi
 * jelvényeket, panelek láthatóságát és a csúszka-számmező párokat.
 * ============================================================================ */
import { syncNumFromRange } from './syncNumFromRange.js';

export function updateBadges(ctxState) {
  const { els, sliderNumPairs } = ctxState;
  const minV = parseFloat(els.minThick.value);
  let maxV = parseFloat(els.maxThick.value);
  if (maxV < minV + 0.1) maxV = minV + 0.1;
  const bMm = parseFloat(els.borderMm.value), bH = parseFloat(els.borderHeightMm.value);
  const mode = els.colorMode.value;
  const diam = parseFloat(els.coinDiameter.value) || 60, relDepth = parseFloat(els.coinReliefDepth.value) || 1.8;

  sliderNumPairs.forEach((pair) => syncNumFromRange(pair));
  els.curveGroup.style.display = els.shapeMode.value === 'curved' ? 'block' : 'none';
  els.colorPalettePanel.style.display = mode === 'color' ? 'block' : 'none';
  els.colorBgPanel.style.display = mode === 'color_bg' ? 'block' : 'none';

  els.thickRangeBadge.textContent = `${minV.toFixed(2)}–${maxV.toFixed(2)} mm`;
  els.heightHint.textContent = `Vastagság: ${minV.toFixed(2)}–${maxV.toFixed(2)} mm · Keret: ${bMm.toFixed(1)} mm széles, ${bH.toFixed(1)} mm vastag.`;
  els.borderInfoBadge.textContent = `Keret: ${bMm.toFixed(1)} / ${bH.toFixed(1)} mm`;
  els.coinDimBadge.textContent = `Ø ${diam.toFixed(1)} mm`;
  els.coinReliefBadge.textContent = `${relDepth.toFixed(2)} mm / oldal`;
}