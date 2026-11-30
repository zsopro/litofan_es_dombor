/* ============================================================================
 * FÁJL ÖSSZEFOGLALÓ (HU):
 * Tartalmazza a `closeAllInfoPopovers` függvényt, amely bezárja az összes
 * nyitott `(i)` információs buborékot.
 * ============================================================================ */
export function closeAllInfoPopovers() {
  document.querySelectorAll('.info-wrap.is-open').forEach((w) => {
    w.classList.remove('is-open');
    const b = w.querySelector('.info-btn');
    if (b) b.setAttribute('aria-expanded', 'false');
  });
}