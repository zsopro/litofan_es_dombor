/* ============================================================================
 * FÁJL ÖSSZEFOGLALÓ (HU):
 * Tartalmazza a `setStatus` függvényt, amely frissíti az alsó státuszüzenet
 * szövegét és állapot-osztályát.
 * ============================================================================ */
export function setStatus(statusBox, msg, state = '') {
  statusBox.textContent = msg;
  statusBox.className = 'status' + (state ? ` ${state}` : '');
}