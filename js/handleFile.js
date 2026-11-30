/* ============================================================================
 * FÁJL ÖSSZEFOGLALÓ (HU):
 * Tartalmazza a `handleFile` függvényt, amely ellenőrzi és beolvassa a
 * kiválasztott vagy behúzott képfájlt, beállítja az ajánlott alapértékeket,
 * és elindítja az előnézetet.
 * ============================================================================ */
export function handleFile(ctxState, file, deps) {
  const { els } = ctxState;
  const { setStatus, applyRecommendedDefaultsOnLoad, formatPairNum, scheduleRender } = deps;

  if (!file) { setStatus(els.statusBox, 'Nem érkezett fájl.', 'err'); return; }
  const isImageByMime = file.type && file.type.startsWith('image/');
  const isImageByExt = /\.(jpe?g|png|webp|gif|bmp)$/i.test(file.name || '');
  if (!isImageByMime && !isImageByExt) {
    setStatus(els.statusBox, `Nem támogatott fájltípus: ${file.name || 'ismeretlen'}`, 'err');
    return;
  }

  setStatus(els.statusBox, `Kép beolvasása: ${file.name}...`);
  const cleanBase = (file.name || 'dombormu').replace(/\.[^/.]+$/, '').replace(/[^a-zA-Z0-9_-]/g, '_');

  const reader = new FileReader();
  reader.onerror = () => setStatus(els.statusBox, 'Hiba történt a fájl beolvasásakor.', 'err');
  reader.onload = (e) => {
    const img = new Image();
    img.onerror = () => setStatus(els.statusBox, 'A böngésző nem tudta dekódolni ezt a képfájlt.', 'err');
    img.onload = () => {
      if (!img.naturalWidth || !img.naturalHeight) { setStatus(els.statusBox, 'Érvénytelen képméret.', 'err'); return; }
      ctxState.loadedImage = img;
      ctxState.sourceFileName = cleanBase;
      els.selectedFileName.textContent = file.name;
      els.selectedFileName.className = 'file-name-loaded';
      applyRecommendedDefaultsOnLoad(ctxState, img, formatPairNum);
      els.generateBtn.disabled = false;
      els.generateCoinBtn.disabled = false;
      scheduleRender();
      setStatus(els.statusBox, `Betöltve: ${file.name} (${img.naturalWidth}×${img.naturalHeight} px) — alapértelmezett ajánlott beállítások beállítva.`, 'ok');
    };
    img.src = e.target.result;
  };
  reader.readAsDataURL(file);
}