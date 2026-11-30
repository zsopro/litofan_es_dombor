/* ============================================================================
 * FÁJL ÖSSZEFOGLALÓ (HU):
 * Tartalmazza az `applyRecommendedDefaultsOnLoad` függvényt, amely új kép
 * betöltésekor visszaállítja az ajánlott alapértékeket.
 * ============================================================================ */
export function applyRecommendedDefaultsOnLoad(ctxState, img, formatPairNumFn) {
  const { els, sliderNumPairs } = ctxState;
  els.widthMm.value = '100';
  els.lockAspect.checked = true;
  els.heightMm.value = String(Math.max(15, Math.round(100 * (img.naturalHeight / img.naturalWidth) * 10) / 10));
  els.minThick.value = '0.8'; els.maxThick.value = '3.2';
  els.borderMm.value = '3.0'; els.borderHeightMm.value = '3.6';
  els.colorMode.value = 'bw'; els.reliefMode.value = 'standard';
  els.imgOffsetX.value = '0'; els.imgOffsetY.value = '0'; els.imgZoom.value = '100';
  els.gamma.value = '1.0'; els.contrast.value = '1.0'; els.smoothRadius.value = '1.0';
  els.mirrorX.checked = false; els.shapeOutline.value = 'rect';
  els.gridCols.value = '220'; els.shapeMode.value = 'flat'; els.curveAngle.value = '60';
  els.coinDiameter.value = '60'; els.coinBaseThick.value = '2.4'; els.coinReliefDepth.value = '1.8';
  els.coinResolution.value = '180'; els.coinMarginFactor.value = '0.82';
  els.coinRimInner.value = '0.80'; els.coinRimOuter.value = '0.99'; els.coinRimBoost.value = '0.72';
  els.coinReliefSign.value = 'raised'; els.coinMirrorBack.checked = false;

  sliderNumPairs.forEach((pair) => {
    pair.num.value = formatPairNumFn(parseFloat(pair.range.value), pair.decimals);
  });
}