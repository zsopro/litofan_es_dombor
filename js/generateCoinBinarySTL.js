/* ============================================================================
 * FÁJL ÖSSZEFOGLALÓ (HU):
 * Tartalmazza a `generateCoinBinarySTL` függvényt, amely kétoldalas (+Z és -Z)
 * érme/medál dombormű STL modellt generál és tölt le.
 * ============================================================================ */
import { buildCoinReliefGrid } from './buildCoinReliefGrid.js';

export function generateCoinBinarySTL(ctxState, setStatusFn) {
  const { els, loadedImage, sourceFileName } = ctxState;
  if (!loadedImage) return;
  els.generateCoinBtn.disabled = true;
  setStatusFn('Kétoldalas érme / medál STL háló építése folyamatban...');

  setTimeout(() => {
    try {
      const { resolution, R, diameterMm, baseThicknessMm, reliefDepthMm, heightNorm, inside } =
        buildCoinReliefGrid(ctxState, null);
      const mirrorBack = els.coinMirrorBack.checked;
      const halfBase = baseThicknessMm / 2.0, scale = diameterMm / 2.0 / R;
      const X = new Float32Array(resolution * resolution), Y = new Float32Array(resolution * resolution);
      const zTop = new Float32Array(resolution * resolution), zBot = new Float32Array(resolution * resolution);

      for (let i = 0; i < resolution; i++) {
        const yVal = -(i - R) * scale;
        for (let j = 0; j < resolution; j++) {
          const xVal = (j - R) * scale, idx = i * resolution + j;
          X[idx] = xVal; Y[idx] = yVal;
          const hFront = heightNorm[idx];
          const hBack = heightNorm[i * resolution + (mirrorBack ? resolution - 1 - j : j)];
          zTop[idx] = halfBase + hFront * reliefDepthMm;
          zBot[idx] = -(halfBase + hBack * reliefDepthMm);
        }
      }

      const tris = [];
      const addTri = (p1, p2, p3) => tris.push(p1[0], p1[1], p1[2], p2[0], p2[1], p2[2], p3[0], p3[1], p3[2]);
      const addQuad = (p00, p10, p11, p01, flip = false) => {
        if (!flip) { addTri(p00, p10, p11); addTri(p00, p11, p01); }
        else { addTri(p00, p11, p10); addTri(p00, p01, p11); }
      };
      const isIn = (r, c) => (r >= 0 && r < resolution && c >= 0 && c < resolution ? inside[r * resolution + c] : 0);

      for (let i = 0; i < resolution - 1; i++) {
        for (let j = 0; j < resolution - 1; j++) {
          const idx00 = i * resolution + j, idx10 = i * resolution + (j + 1), idx11 = (i + 1) * resolution + (j + 1), idx01 = (i + 1) * resolution + j;
          if (inside[idx00] && inside[idx10] && inside[idx11] && inside[idx01]) {
            addQuad([X[idx00], Y[idx00], zTop[idx00]], [X[idx10], Y[idx10], zTop[idx10]], [X[idx11], Y[idx11], zTop[idx11]], [X[idx01], Y[idx01], zTop[idx01]], false);
            addQuad([X[idx00], Y[idx00], zBot[idx00]], [X[idx10], Y[idx10], zBot[idx10]], [X[idx11], Y[idx11], zBot[idx11]], [X[idx01], Y[idx01], zBot[idx01]], true);
            const edges = [
              [i === 0 || !isIn(i - 1, j) || !isIn(i - 1, j + 1), idx00, idx10],
              [i + 2 >= resolution || !isIn(i + 2, j) || !isIn(i + 2, j + 1), idx11, idx01],
              [j === 0 || !isIn(i, j - 1) || !isIn(i + 1, j - 1), idx01, idx00],
              [j + 2 >= resolution || !isIn(i, j + 2) || !isIn(i + 1, j + 2), idx10, idx11],
            ];
            for (const [isEdge, a, b] of edges) {
              if (isEdge) addQuad([X[a], Y[a], zTop[a]], [X[b], Y[b], zTop[b]], [X[b], Y[b], zBot[b]], [X[a], Y[a], zBot[a]], true);
            }
          }
        }
      }

      const triCount = tris.length / 9, bufferSize = 84 + triCount * 50;
      const buffer = new ArrayBuffer(bufferSize), view = new DataView(buffer);
      const header = 'Double-sided Coin Relief STL';
      for (let i = 0; i < Math.min(80, header.length); i++) view.setUint8(i, header.charCodeAt(i));
      view.setUint32(80, triCount, true);

      let off = 84;
      for (let t = 0; t < triCount; t++) {
        const b = t * 9;
        const ax = tris[b], ay = tris[b + 1], az = tris[b + 2], bx = tris[b + 3], by = tris[b + 4], bz = tris[b + 5], cx = tris[b + 6], cy = tris[b + 7], cz = tris[b + 8];
        const ux = bx - ax, uy = by - ay, uz = bz - az, vx = cx - ax, vy = cy - ay, vz = cz - az;
        let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
        const len = Math.hypot(nx, ny, nz) || 1;
        nx /= len; ny /= len; nz /= len;
        view.setFloat32(off, nx, true); view.setFloat32(off + 4, ny, true); view.setFloat32(off + 8, nz, true);
        view.setFloat32(off + 12, ax, true); view.setFloat32(off + 16, ay, true); view.setFloat32(off + 20, az, true);
        view.setFloat32(off + 24, bx, true); view.setFloat32(off + 28, by, true); view.setFloat32(off + 32, bz, true);
        view.setFloat32(off + 36, cx, true); view.setFloat32(off + 40, cy, true); view.setFloat32(off + 44, cz, true);
        view.setUint16(off + 48, 0, true);
        off += 50;
      }

      const blob = new Blob([buffer], { type: 'application/octet-stream' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${sourceFileName || 'erme'}_${Math.round(diameterMm)}mm_ketoldalas.stl`;
      document.body.appendChild(a); a.click(); a.remove();
      URL.revokeObjectURL(url);
      setStatusFn(`Kész! Letöltve: ${a.download} (${triCount.toLocaleString('hu-HU')} háromszög, ${(bufferSize / (1024 * 1024)).toFixed(2)} MB)`, 'ok');
    } catch (err) {
      setStatusFn(`Hiba történt az érme STL generálásakor: ${err.message}`, 'err');
    } finally {
      els.generateCoinBtn.disabled = false;
    }
  }, 30);
}