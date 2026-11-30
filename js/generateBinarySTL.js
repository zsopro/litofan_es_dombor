/* ============================================================================
 * FÁJL ÖSSZEFOGLALÓ (HU):
 * Tartalmazza a `generateBinarySTL` függvényt, amely vízhatlan bináris STL
 * fájlt épít és tölt le a litofán beállításokból.
 * ============================================================================ */
import { buildThicknessGrid } from './buildThicknessGrid.js';
import { signedDistToShapeMm } from './signedDistToShapeMm.js';
import { mapPoint } from './mapPoint.js';

export function generateBinarySTL(ctxState, setStatusFn) {
  const { els, loadedImage, sourceFileName } = ctxState;
  if (!loadedImage) return;
  els.generateBtn.disabled = true;
  setStatusFn('3D háló (STL) építése folyamatban...');

  setTimeout(() => {
    try {
      const { cols, rows, widthMm, heightMm, thicknessMm, minT } = buildThicknessGrid(ctxState, null);
      const borderMm = Math.max(0, parseFloat(els.borderMm.value) || 0);
      const borderH = Math.max(0.5, parseFloat(els.borderHeightMm.value) || 3.6);
      const shapeMode = els.shapeMode.value;
      const curveAngle = parseFloat(els.curveAngle.value) || 60;
      const outline = els.shapeOutline.value;
      const totalW = widthMm + borderMm * 2, totalH = heightMm + borderMm * 2;
      const extraCols = borderMm > 0 ? Math.max(12, Math.round((borderMm / widthMm) * cols * 2)) : 0;
      const extraRows = borderMm > 0 ? Math.max(12, Math.round((borderMm / heightMm) * rows * 2)) : 0;
      const gCols = cols + extraCols, gRows = rows + extraRows;
      const zTop = new Float32Array(gCols * gRows), active = new Uint8Array(gCols * gRows);

      for (let r = 0; r < gRows; r++) {
        for (let c = 0; c < gCols; c++) {
          const u = c / (gCols - 1) - 0.5, v = 0.5 - r / (gRows - 1);
          const xMm = u * totalW, yMm = v * totalH;
          const distMm = signedDistToShapeMm(xMm, yMm, widthMm, heightMm, outline);
          const idx = r * gCols + c;
          if (distMm <= 0.0) {
            const ic = Math.min(cols - 1, Math.max(0, Math.round((xMm / widthMm + 0.5) * (cols - 1))));
            const ir = Math.min(rows - 1, Math.max(0, Math.round((0.5 - yMm / heightMm) * (rows - 1))));
            zTop[idx] = thicknessMm[ir * cols + ic] || minT; active[idx] = 1;
          } else if (borderMm > 0 && distMm <= borderMm) {
            zTop[idx] = borderH; active[idx] = 1;
          }
        }
      }

      const params = { totalW, totalH, shapeMode, curveAngle };
      const getTopPt = (r, c) => mapPoint(c / (gCols - 1) - 0.5, 0.5 - r / (gRows - 1), zTop[r * gCols + c], params);
      const getBotPt = (r, c) => mapPoint(c / (gCols - 1) - 0.5, 0.5 - r / (gRows - 1), 0.0, params);

      const tris = [];
      const pushTri = (a, b, c) => tris.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
      const pushQuad = (p00, p10, p11, p01, flip = false) => {
        if (!flip) { pushTri(p00, p10, p11); pushTri(p00, p11, p01); }
        else { pushTri(p00, p11, p10); pushTri(p00, p01, p11); }
      };

      for (let r = 0; r < gRows - 1; r++) {
        for (let c = 0; c < gCols - 1; c++) {
          const i00 = r * gCols + c, i10 = r * gCols + (c + 1), i11 = (r + 1) * gCols + (c + 1), i01 = (r + 1) * gCols + c;
          if (active[i00] && active[i10] && active[i11] && active[i01]) {
            pushQuad(getTopPt(r, c), getTopPt(r, c + 1), getTopPt(r + 1, c + 1), getTopPt(r + 1, c), false);
            pushQuad(getBotPt(r, c), getBotPt(r, c + 1), getBotPt(r + 1, c + 1), getBotPt(r + 1, c), true);
          }
          if (active[i00] && !active[i10] && active[i01]) pushQuad(getTopPt(r, c), getTopPt(r + 1, c), getBotPt(r + 1, c), getBotPt(r, c), false);
          if (!active[i00] && active[i10] && active[i11]) pushQuad(getTopPt(r, c + 1), getTopPt(r + 1, c + 1), getBotPt(r + 1, c + 1), getBotPt(r, c + 1), true);
          if (active[i00] && active[i10] && !active[i01]) pushQuad(getTopPt(r, c), getTopPt(r, c + 1), getBotPt(r, c + 1), getBotPt(r, c), true);
          if (!active[i01] && active[i11] && active[i10]) pushQuad(getTopPt(r + 1, c + 1), getTopPt(r + 1, c), getBotPt(r + 1, c), getBotPt(r + 1, c + 1), true);
        }
      }

      for (let c = 0; c < gCols - 1; c++) {
        if (active[c] && active[c + 1]) pushQuad(getTopPt(0, c), getTopPt(0, c + 1), getBotPt(0, c + 1), getBotPt(0, c), true);
        const lr = gRows - 1;
        if (active[lr * gCols + c] && active[lr * gCols + c + 1]) pushQuad(getTopPt(lr, c), getTopPt(lr, c + 1), getBotPt(lr, c + 1), getBotPt(lr, c), false);
      }
      for (let r = 0; r < gRows - 1; r++) {
        if (active[r * gCols] && active[(r + 1) * gCols]) pushQuad(getTopPt(r, 0), getTopPt(r + 1, 0), getBotPt(r + 1, 0), getBotPt(r, 0), false);
        const lc = gCols - 1;
        if (active[r * gCols + lc] && active[(r + 1) * gCols + lc]) pushQuad(getTopPt(r, lc), getTopPt(r + 1, lc), getBotPt(r + 1, lc), getBotPt(r, lc), true);
      }

      const triCount = tris.length / 9, bufferSize = 84 + triCount * 50;
      const buffer = new ArrayBuffer(bufferSize), view = new DataView(buffer);
      const header = 'Lithophane STL generated in browser';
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
      a.download = `${sourceFileName || 'litofan'}_${outline}_${Math.round(totalW)}x${Math.round(totalH)}mm_litofan.stl`;
      document.body.appendChild(a); a.click(); a.remove();
      URL.revokeObjectURL(url);
      setStatusFn(`Kész! Letöltve: ${a.download} (${triCount.toLocaleString('hu-HU')} háromszög, ${(bufferSize / (1024 * 1024)).toFixed(2)} MB)`, 'ok');
    } catch (err) {
      setStatusFn(`Hiba történt az STL generálásakor: ${err.message}`, 'err');
    } finally {
      els.generateBtn.disabled = false;
    }
  }, 30);
}