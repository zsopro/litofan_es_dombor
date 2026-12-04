 /**
 * js/stlExporter.js
 * Bináris STL export a felépített 3D modellrácsból (frontZ, backZ, mask).
 */

export function exportSolidModelToBinarySTL(modelData, filename = "model.stl") {
  if (!modelData) return;
  const { cols, rows, widthMm, heightMm, mask, frontZ, backZ } = modelData;
  const stepX = widthMm / Math.max(1, cols - 1);
  const stepY = heightMm / Math.max(1, rows - 1);
  const halfW = widthMm / 2;
  const halfH = heightMm / 2;

  const triangles = [];
  const pushTri = (a, b, c) => {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy;
    let ny = uz * vx - ux * vz;
    let nz = ux * vy - uy * vx;
    const len = Math.hypot(nx, ny, nz) || 1;
    nx /= len; ny /= len; nz /= len;
    triangles.push([nx, ny, nz, a, b, c]);
  };

  const ptTop = (r, c) => {
    const idx = r * cols + c;
    return [-halfW + c * stepX, -halfH + r * stepY, frontZ[idx]];
  };
  const ptBot = (r, c) => {
    const idx = r * cols + c;
    return [-halfW + c * stepX, -halfH + r * stepY, backZ[idx]];
  };
  const isIn = (r, c) => r >= 0 && r < rows && c >= 0 && c < cols && mask[r * cols + c] === 1;

  for (let r = 0; r < rows - 1; r++) {
    for (let c = 0; c < cols - 1; c++) {
      const i00 = r * cols + c;
      const i10 = r * cols + (c + 1);
      const i01 = (r + 1) * cols + c;
      const i11 = (r + 1) * cols + (c + 1);
      if (!mask[i00] || !mask[i10] || !mask[i01] || !mask[i11]) continue;

      const t00 = ptTop(r, c), t10 = ptTop(r, c + 1), t01 = ptTop(r + 1, c), t11 = ptTop(r + 1, c + 1);
      pushTri(t00, t10, t11);
      pushTri(t00, t11, t01);

      const b00 = ptBot(r, c), b10 = ptBot(r, c + 1), b01 = ptBot(r + 1, c), b11 = ptBot(r + 1, c + 1);
      pushTri(b00, b11, b10);
      pushTri(b00, b01, b11);

      if (!isIn(r - 1, c) || !isIn(r - 1, c + 1)) {
        pushTri(b00, b10, t10);
        pushTri(b00, t10, t00);
      }
      if (!isIn(r + 2, c) || !isIn(r + 2, c + 1)) {
        pushTri(b11, b01, t01);
        pushTri(b11, t01, t11);
      }
      if (!isIn(r, c - 1) || !isIn(r + 1, c - 1)) {
        pushTri(b01, b00, t00);
        pushTri(b01, t00, t01);
      }
      if (!isIn(r, c + 2) || !isIn(r + 1, c + 2)) {
        pushTri(b10, b11, t11);
        pushTri(b10, t11, t10);
      }
    }
  }

  const bufLen = 84 + triangles.length * 50;
  const buffer = new ArrayBuffer(bufLen);
  const view = new DataView(buffer);
  view.setUint32(80, triangles.length, true);

  let offset = 84;
  for (const tri of triangles) {
    const [nx, ny, nz, a, b, c] = tri;
    const vals = [nx, ny, nz, a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]];
    for (let i = 0; i < vals.length; i++) {
      view.setFloat32(offset, vals[i], true);
      offset += 4;
    }
    view.setUint16(offset, 0, true);
    offset += 2;
  }

  const blob = new Blob([buffer], { type: "application/octet-stream" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}















/** OLD
 * js/stlExporter.js
 * Vízhatlan (manifold) bináris STL export a felépített 3D szilárdtestből
 * (felső + alsó felület + külső peremfalak), Dombor és Litofán módhoz egyaránt.
 */

/*export function exportSolidModelToBinarySTL(modelData, filename = "model.stl") {
  if (!modelData || !modelData.frontZ || !modelData.backZ || !modelData.mask) return;

  const { cols, rows, widthMm, heightMm, mask, frontZ, backZ } = modelData;
  const stepX = widthMm / Math.max(1, cols - 1);
  const stepY = heightMm / Math.max(1, rows - 1);
  const halfW = widthMm / 2;
  const halfH = heightMm / 2;

  const triangles = [];
  const pushTri = (a, b, c) => {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy;
    let ny = uz * vx - ux * vz;
    let nz = ux * vy - uy * vx;
    const len = Math.hypot(nx, ny, nz) || 1;
    nx /= len; ny /= len; nz /= len;
    triangles.push({ n: [nx, ny, nz], a, b, c });
  };

  const isIn = (r, c) => r >= 0 && r < rows && c >= 0 && c < cols && mask[r * cols + c] === 1;
  const topPt = (r, c) => [-halfW + c * stepX, -halfH + r * stepY, frontZ[r * cols + c]];
  const botPt = (r, c) => [-halfW + c * stepX, -halfH + r * stepY, backZ[r * cols + c]];

  for (let r = 0; r < rows - 1; r++) {
    for (let c = 0; c < cols - 1; c++) {
      if (!isIn(r, c) || !isIn(r, c + 1) || !isIn(r + 1, c) || !isIn(r + 1, c + 1)) {
        continue;
      }

      const t00 = topPt(r, c), t10 = topPt(r, c + 1), t01 = topPt(r + 1, c), t11 = topPt(r + 1, c + 1);
      pushTri(t00, t10, t11);
      pushTri(t00, t11, t01);

      const b00 = botPt(r, c), b10 = botPt(r, c + 1), b01 = botPt(r + 1, c), b11 = botPt(r + 1, c + 1);
      pushTri(b00, b11, b10);
      pushTri(b00, b01, b11);

      if (!isIn(r - 1, c) || !isIn(r - 1, c + 1)) {
        pushTri(b00, b10, t10);
        pushTri(b00, t10, t00);
      }
      if (!isIn(r + 2, c) || !isIn(r + 2, c + 1)) {
        pushTri(b11, b01, t01);
        pushTri(b11, t01, t11);
      }
      if (!isIn(r, c - 1) || !isIn(r + 1, c - 1)) {
        pushTri(b01, b00, t00);
        pushTri(b01, t00, t01);
      }
      if (!isIn(r, c + 2) || !isIn(r + 1, c + 2)) {
        pushTri(b10, b11, t11);
        pushTri(b10, t11, t10);
      }
    }
  }

  const buffer = new ArrayBuffer(84 + triangles.length * 50);
  const view = new DataView(buffer);
  view.setUint32(80, triangles.length, true);

  let offset = 84;
  for (const tri of triangles) {
    view.setFloat32(offset, tri.n[0], true);
    view.setFloat32(offset + 4, tri.n[1], true);
    view.setFloat32(offset + 8, tri.n[2], true);
    const pts = [tri.a, tri.b, tri.c];
    for (let i = 0; i < 3; i++) {
      const pOff = offset + 12 + i * 12;
      view.setFloat32(pOff, pts[i][0], true);
      view.setFloat32(pOff + 4, pts[i][1], true);
      view.setFloat32(pOff + 8, pts[i][2], true);
    }
    view.setUint16(offset + 48, 0, true);
    offset += 50;
  }

  const blob = new Blob([buffer], { type: "application/sla" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}*/
