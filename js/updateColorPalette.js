/* ============================================================================
 * FÁJL ÖSSZEFOGLALÓ (HU):
 * Tartalmazza az `updateColorPalette` függvényt, amely a színes litofán módhoz
 * megjeleníti a kép fő színeit és a javasolt alapszíneket.
 * ============================================================================ */
export function updateColorPalette(swatchContainer, colorMap, insideMap) {
  const buckets = new Map();
  for (let i = 0; i < insideMap.length; i++) {
    if (!insideMap[i]) continue;
    const qr = Math.min(255, Math.round(colorMap[i * 3] / 32) * 32);
    const qg = Math.min(255, Math.round(colorMap[i * 3 + 1] / 32) * 32);
    const qb = Math.min(255, Math.round(colorMap[i * 3 + 2] / 32) * 32);
    const key = `${qr},${qg},${qb}`;
    buckets.set(key, (buckets.get(key) || 0) + 1);
  }
  const sorted = Array.from(buckets.entries()).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([rgb]) => {
    const [r, g, b] = rgb.split(',').map(Number);
    const hex = '#' + [r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('').toUpperCase();
    return { label: `Kép szín ${hex}`, hex, css: `rgb(${r}, ${g}, ${b})` };
  });
  const filaments = [
    { label: 'Fehér (alap litofán)', hex: '#F8FAFC', css: 'rgb(248, 250, 252)' },
    { label: 'Cián (C)', hex: '#00AEEF', css: 'rgb(0, 174, 239)' },
    { label: 'Bíbor (M)', hex: '#EC008C', css: 'rgb(236, 0, 140)' },
    { label: 'Sárga (Y)', hex: '#FFF200', css: 'rgb(255, 242, 0)' },
  ];
  swatchContainer.innerHTML = [...filaments, ...sorted]
    .map((item) => `<span class="swatch-item"><span class="swatch-box" style="background:${item.css}"></span>${item.label} (${item.hex})</span>`)
    .join('');
}