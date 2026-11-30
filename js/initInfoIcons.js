/* ============================================================================
 * FÁJL ÖSSZEFOGLALÓ (HU):
 * Tartalmazza az `initInfoIcons` függvényt, amely létrehozza és beköti a
 * beállítások melletti `(i)` súgóikonokat és felugró buborékokat.
 * ============================================================================ */
import { closeAllInfoPopovers } from './closeAllInfoPopovers.js';

export function initInfoIcons() {
  document.querySelectorAll('.info-wrap').forEach((wrap) => {
    const desc = wrap.getAttribute('data-info') || '';
    const rec = wrap.getAttribute('data-rec') || '';
    const btn = document.createElement('button');
    btn.type = 'button'; btn.className = 'info-btn';
    btn.setAttribute('aria-label', 'Beállítás információ és ajánlott érték');
    btn.setAttribute('aria-expanded', 'false'); btn.textContent = 'i';

    const pop = document.createElement('div');
    pop.className = 'info-popover'; pop.setAttribute('role', 'tooltip');
    pop.innerHTML = `<div>${desc}</div>${rec ? `<div class="info-rec">Ajánlott: ${rec}</div>` : ''}`;

    wrap.appendChild(btn); wrap.appendChild(pop);
    btn.addEventListener('click', (e) => {
      e.preventDefault(); e.stopPropagation();
      const alreadyOpen = wrap.classList.contains('is-open');
      closeAllInfoPopovers();
      if (!alreadyOpen) { wrap.classList.add('is-open'); btn.setAttribute('aria-expanded', 'true'); }
    });
  });

  document.addEventListener('click', (e) => { if (!e.target.closest('.info-wrap')) closeAllInfoPopovers(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeAllInfoPopovers(); });
}