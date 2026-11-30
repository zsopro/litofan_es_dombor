/* ============================================================================
 * FÁJL ÖSSZEFOGLALÓ (HU):
 * Tartalmazza a `gaussianSmooth2D` függvényt, amely szeparábilis 2D Gauss-
 * simítást hajt végre egy lebegőpontos rácsadatokon.
 * ============================================================================ */
export function gaussianSmooth2D(data, cols, rows, sigma) {
  if (sigma <= 0.05) return new Float32Array(data);
  const radius = Math.max(1, Math.min(20, Math.ceil(sigma * 2.5)));
  const kernel = new Float32Array(radius * 2 + 1);
  let kSum = 0;
  // 1D Gauss-kernel felépítése és normalizálása
  for (let k = -radius; k <= radius; k++) {
    const w = Math.exp(-(k * k) / (2 * sigma * sigma));
    kernel[k + radius] = w;
    kSum += w;
  }
  for (let i = 0; i < kernel.length; i++) kernel[i] /= kSum;

  const temp = new Float32Array(data.length);
  // Vízszintes simítás
  for (let r = 0; r < rows; r++) {
    const rowOff = r * cols;
    for (let c = 0; c < cols; c++) {
      let acc = 0;
      for (let k = -radius; k <= radius; k++) {
        const cc = Math.min(cols - 1, Math.max(0, c + k));
        acc += data[rowOff + cc] * kernel[k + radius];
      }
      temp[rowOff + c] = acc;
    }
  }

  const out = new Float32Array(data.length);
  // Függőleges simítás
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      let acc = 0;
      for (let k = -radius; k <= radius; k++) {
        const rr = Math.min(rows - 1, Math.max(0, r + k));
        acc += temp[rr * cols + c] * kernel[k + radius];
      }
      out[r * cols + c] = acc;
    }
  }
  return out;
}