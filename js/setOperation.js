/* ============================================================================
 * FÁJL ÖSSZEFOGLALÓ (HU):
 * Tartalmazza a `setOperation` függvényt, amely átvált a Litofán és az
 * Érme / Medál mód között.
 * ============================================================================ */
export function setOperation(ctxState, op, renderActiveViewFn) {
  const { els } = ctxState;
  ctxState.currentOperation = op === 'coin' ? 'coin' : 'lit';
  const isCoin = ctxState.currentOperation === 'coin';

  els.activeOpBadge.textContent = isCoin ? 'Érme / Medál' : 'Litofán';
  els.opChoiceLit.classList.toggle('active-lit', !isCoin);
  els.opChoiceCoin.classList.toggle('active-coin', isCoin);
  els.pageTabLit.classList.toggle('active', !isCoin);
  els.pageTabLit.classList.remove('coin-tab');
  els.pageTabCoin.classList.toggle('active', isCoin);
  els.pageTabCoin.classList.toggle('coin-tab', isCoin);

  els.litControls.style.display = isCoin ? 'none' : 'block';
  els.coinControls.style.display = isCoin ? 'block' : 'none';
  els.litPage.style.display = isCoin ? 'none' : 'block';
  els.coinPage.style.display = isCoin ? 'block' : 'none';

  renderActiveViewFn();
}