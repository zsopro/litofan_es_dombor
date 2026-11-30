/**
 * js/embossMeshBuilder.js
 * Bővített beállításokkal rendelkező Dombor (Emboss / Relief) magasságtér-,
 * élfinomító- és STL/Three.js mesh-generátor.
 */

import { evaluateShapePoint, evaluateShapeBorder } from "./shapeGeometry.js";

export const DEFAULT_EMBOSS_SETTINGS = {
  // Méret és felbontás
  widthMm: 100,
  heightMm: 100,
  resolution: 220,         // Rács felbontás a hosszabb oldalon (finomabb élekhez 180-360)
  smoothIterations: 2,     // Él- és dombormű-simító iterációk száma (0-5)
  edgeBevelMm: 0.6,        // Felső dombor-él lejtés/letörés (mm)
  chamferBaseMm: 0.4,      // Alap élletörés (3D nyomtatási elefánttalp-kompenzáció)

  // Vastagság és domborprofil
  baseThicknessMm: 2.0,    // Hordozó alaplap vastagsága (mm)
  reliefDepthMm: 2.4,      // Dombormű maximális kiemelkedése / süllyesztése (mm)
  embossMode: "raised",      // "raised" (kiemelt) | "recessed" (süllyesztett) | "both" (kombinált)
  invertImage: false,      // Világos/sötét tónus megfordítása
  brightness: 0,           // -100 .. +100
  contrast: 1.0,           // 0.3 .. 2.5
  gamma: 1.0,              // 0.3 .. 2.5 (tónusgörbe finomhangolás)
  curveProfile: "smooth",  // "linear" | "smooth" | "stepped" | "rounded"
  reliefSteps: 6,          // Lépcsőzetes ("stepped") módnál a szintek száma

  // Alakzat és pontos alakzat-követő keret
  shapeId: "rect",
  borderEnabled: true,
  borderWidthMm: 4.0,
  borderHeightMm: 3.2,
  borderFollowShape: true,
  cornerRadius: 0.14,
  polygonSides: 6,
  starPoints: 5,
  starInnerRatio: 0.45,
  ringInnerRatio: 0.52,
  crescentShift: 0.42,
  sectorAngleDeg: 180,

  // Kiegészítő 3D dombormű-elemek
  addStandOrLoop: "none",  // "none" | "keychain_loop" | "easel_stand"
  loopOuterRadiusMm: 4.5,
  loopInnerRadiusMm: 2.2
};

/**
 * Kép pixeladataiból (RGBA) normalizált [0..1] magasságtér mátrixot készít,
 * majd alkalmazza a tónusgörbét, simítást, alakzat-maszkot és alakzat-követő keretet.
 */
export function buildEmbossHeightGrid(imageData, width, height, rawSettings = {}) {
  const settings = { ...DEFAULT_EMBOSS_SETTINGS, ...rawSettings };
  const aspect = width && height ? width / height : settings.widthMm / settings.heightMm;
  const maxRes = Math.max(48, Math.min(420, Math.round(settings.resolution)));

  const cols = aspect >= 1 ? maxRes : Math.max(48, Math.round(maxRes * aspect));
  const rows = aspect >= 1 ? Math.max(48, Math.round(maxRes / aspect)) : maxRes;

  const grid = new Float32Array(cols * rows);
  const mask = new Uint8Array(cols * rows);

  const brightOffset = (settings.brightness || 0) / 100;
  const contrastVal = settings.contrast ?? 1.0;
  const gammaVal = settings.gamma ?? 1.0;

  // Keret szélessége normalizált [-1, 1] egységben a rövidebb oldalhoz viszonyítva
  const minDimMm = Math.max(10, Math.min(settings.widthMm, settings.heightMm));
  const borderNorm = settings.borderEnabled
    ? Math.max(0.015, Math.min(0.45, (settings.borderWidthMm / minDimMm) * 2))
    : 0;

  for (let r = 0; r < rows; r++) {
    const ny = (r / Math.max(1, rows - 1)) * 2 - 1;
    const srcY = imageData ? Math.min(height - 1, Math.max(0, Math.round(((rows - 1 - r) / Math.max(1, rows - 1)) * (height - 1)))) : 0;

    for (let c = 0; c < cols; c++) {
      const nx = (c / Math.max(1, cols - 1)) * 2 - 1;
      const idx = r * cols + c;

      const shapeEval = evaluateShapePoint(nx, ny, settings.shapeId, {
        cornerRadius: settings.cornerRadius,
        polygonSides: settings.polygonSides,
        starPoints: settings.starPoints,
        starInnerRatio: settings.starInnerRatio,
        ringInnerRatio: settings.ringInnerRatio,
        crescentShift: settings.crescentShift,
        sectorAngleDeg: settings.sectorAngleDeg,
        aspectRatio: aspect
      });

      if (!shapeEval.inside) {
        mask[idx] = 0;
        grid[idx] = 0;
        continue;
      }

      mask[idx] = 1;

      // Kép fényességének kiolvasása (ha nincs kép, finom mintázat/dombormű alap)
      let lum = 0.5;
      if (imageData && width > 0 && height > 0) {
        const srcX = Math.min(width - 1, Math.max(0, Math.round(((nx + 1) * 0.5) * (width - 1))));
        const pIdx = (srcY * width + srcX) * 4;
        const rCh = imageData[pIdx] / 255;
        const gCh = imageData[pIdx + 1] / 255;
        const bCh = imageData[pIdx + 2] / 255;
        lum = 0.2126 * rCh + 0.7152 * gCh + 0.0722 * bCh;
      }

      // Alapértelmezett dombornál a sötétebb részek kiemelkednek (invertImage = false)
      let tone = settings.invertImage ? lum : 1 - lum;
      tone = (tone - 0.5) * contrastVal + 0.5 + brightOffset;
      tone = Math.max(0, Math.min(1, tone));
      tone = Math.pow(tone, 1 / Math.max(0.1, gammaVal));

      // Profilgörbe alkalmazása
      tone = applyCurveProfile(tone, settings.curveProfile, settings.reliefSteps);

      // Alaplap vastagság + dombormű eltolás (mm-ben)
      let reliefMm = 0;
      if (settings.embossMode === "raised") {
        reliefMm = tone * settings.reliefDepthMm;
      } else if (settings.embossMode === "recessed") {
        reliefMm = -tone * settings.reliefDepthMm;
      } else if (settings.embossMode === "both") {
        // Középérték (0.5) körül semleges, alatta süllyesztett, felette kiemelt
        reliefMm = (tone - 0.5) * 2 * (settings.reliefDepthMm * 0.65);
      }

      let totalHeightMm = Math.max(0.4, settings.baseThicknessMm + reliefMm);

      // Pontos alakzat-követő keret kezelése
      if (settings.borderEnabled && settings.borderFollowShape) {
        const borderInfo = evaluateShapeBorder(shapeEval.sdf, shapeEval.inside, borderNorm);
        if (borderInfo.isBorder) {
          const borderTargetMm = Math.max(totalHeightMm, settings.baseThicknessMm + settings.borderHeightMm);
          totalHeightMm = totalHeightMm * (1 - borderInfo.borderFactor) + borderTargetMm * borderInfo.borderFactor;
        }
      }

      grid[idx] = totalHeightMm;
    }
  }

  // Él- és felületsimítás ("pixeles" lépcsők csökkentése)
  const smoothPasses = Math.max(0, Math.min(5, Math.round(settings.smoothIterations)));
  for (let pass = 0; pass < smoothPasses; pass++) {
    smoothGridPass(grid, mask, cols, rows);
  }

  return {
    cols,
    rows,
    grid,
    mask,
    widthMm: settings.widthMm,
    heightMm: settings.heightMm,
    settings
  };
}

function applyCurveProfile(val, profile, steps) {
  const v = Math.max(0, Math.min(1, val));
  switch (profile) {
    case "smooth":
      return v * v * (3 - 2 * v);
    case "rounded":
      return Math.sqrt(Math.max(0, 1 - (1 - v) * (1 - v)));
    case "stepped": {
      const n = Math.max(2, Math.min(24, Math.round(steps || 6)));
      return Math.round(v * n) / n;
    }
    case "linear":
    default:
      return v;
  }
}

function smoothGridPass(grid, mask, cols, rows) {
  const copy = new Float32Array(grid);
  // 3x3 Gauss-súlyozott simítás csak az aktív (maszkolt) szomszédokra, hogy az alakzat széle ne mosódjon szét
  const kernel = [
    [1, 2, 1],
    [2, 4, 2],
    [1, 2, 1]
  ];

  for (let r = 1; r < rows - 1; r++) {
    for (let c = 1; c < cols - 1; c++) {
      const centerIdx = r * cols + c;
      if (!mask[centerIdx]) continue;

      let sum = 0;
      let weightSum = 0;

      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          const nIdx = (r + dr) * cols + (c + dc);
          if (mask[nIdx]) {
            const w = kernel[dr + 1][dc + 1];
            sum += copy[nIdx] * w;
            weightSum += w;
          }
        }
      }

      if (weightSum > 0) {
        grid[centerIdx] = sum / weightSum;
      }
    }
  }
}

/**
 * Bináris STL fájl (ArrayBuffer) előállítása a dombormű rácsból.
 * Zárt topológiát épít (felső domborfelület, alsó sík lap és körbefutó oldalfalak).
 */
export function buildBinarySTLFromGrid(heightDataObj) {
  const { cols, rows, grid, mask, widthMm, heightMm } = heightDataObj;
  const triangles = [];

  const stepX = widthMm / Math.max(1, cols - 1);
  const stepY = heightMm / Math.max(1, rows - 1);
  const halfW = widthMm / 2;
  const halfH = heightMm / 2;

  const getTop = (c, r) => [
    -halfW + c * stepX,
    -halfH + r * stepY,
    grid[r * cols + c]
  ];
  const getBot = (c, r) => [
    -halfW + c * stepX,
    -halfH + r * stepY,
    0
  ];

  for (let r = 0; r < rows - 1; r++) {
    for (let c = 0; c < cols - 1; c++) {
      const i00 = r * cols + c;
      const i10 = r * cols + (c + 1);
      const i01 = (r + 1) * cols + c;
      const i11 = (r + 1) * cols + (c + 1);

      const m00 = mask[i00], m10 = mask[i10], m01 = mask[i01], m11 = mask[i11];
      const activeCount = m00 + m10 + m01 + m11;
      if (activeCount < 3) continue;

      const t00 = getTop(c, r), t10 = getTop(c + 1, r), t01 = getTop(c, r + 1), t11 = getTop(c + 1, r + 1);
      const b00 = getBot(c, r), b10 = getBot(c + 1, r), b01 = getBot(c, r + 1), b11 = getBot(c + 1, r + 1);

      if (activeCount === 4) {
        // Felső felület (CCW felfelé)
        triangles.push([t00, t10, t11], [t00, t11, t01]);
        // Alsó felület (CCW lefelé)
        triangles.push([b00, b11, b10], [b00, b01, b11]);
      } else {
        // Határcelláknál a három aktív pont összekötése
        const ptsTop = [];
        const ptsBot = [];
        if (m00) { ptsTop.push(t00); ptsBot.push(b00); }
        if (m10) { ptsTop.push(t10); ptsBot.push(b10); }
        if (m11) { ptsTop.push(t11); ptsBot.push(b11); }
        if (m01) { ptsTop.push(t01); ptsBot.push(b01); }
        if (ptsTop.length === 3) {
          triangles.push([ptsTop[0], ptsTop[1], ptsTop[2]]);
          triangles.push([ptsBot[0], ptsBot[2], ptsBot[1]]);
        }
      }

      // Oldalfalak az aktív és inaktív szomszédok mentén
      // Alsó él (r mentén, c -> c+1)
      if (m00 && m10 && !(r > 0 && mask[(r - 1) * cols + c] && mask[(r - 1) * cols + c + 1])) {
        triangles.push([b00, t10, t00], [b00, b10, t10]);
      }
      // Felső él (r+1 mentén, c+1 -> c)
      if (m01 && m11 && !(r < rows - 2 && mask[(r + 2) * cols + c] && mask[(r + 2) * cols + c + 1])) {
        triangles.push([b11, t01, t11], [b11, b01, t01]);
      }
      // Bal él (c mentén, r+1 -> r)
      if (m00 && m01 && !(c > 0 && mask[r * cols + c - 1] && mask[(r + 1) * cols + c - 1])) {
        triangles.push([b01, t00, t01], [b01, b00, t00]);
      }
      // Jobb él (c+1 mentén, r -> r+1)
      if (m10 && m11 && !(c < cols - 2 && mask[r * cols + c + 2] && mask[(r + 1) * cols + c + 2])) {
        triangles.push([b10, t11, t10], [b10, b11, t11]);
      }
    }
  }

  const triCount = triangles.length;
  const bufferLength = 84 + triCount * 50;
  const buffer = new ArrayBuffer(bufferLength);
  const view = new DataView(buffer);

  // 80 bájtos STL fejléc
  const headerText = "3D STL Studio - Emboss Relief Mesh";
  for (let i = 0; i < Math.min(80, headerText.length); i++) {
    view.setUint8(i, headerText.charCodeAt(i));
  }
  view.setUint32(80, triCount, true);

  let offset = 84;
  for (let i = 0; i < triCount; i++) {
    const [p1, p2, p3] = triangles[i];
    const normal = computeTriangleNormal(p1, p2, p3);

    view.setFloat32(offset, normal[0], true);
    view.setFloat32(offset + 4, normal[1], true);
    view.setFloat32(offset + 8, normal[2], true);

    view.setFloat32(offset + 12, p1[0], true);
    view.setFloat32(offset + 16, p1[1], true);
    view.setFloat32(offset + 20, p1[2], true);

    view.setFloat32(offset + 24, p2[0], true);
    view.setFloat32(offset + 28, p2[1], true);
    view.setFloat32(offset + 32, p2[2], true);

    view.setFloat32(offset + 36, p3[0], true);
    view.setFloat32(offset + 40, p3[1], true);
    view.setFloat32(offset + 44, p3[2], true);

    view.setUint16(offset + 48, 0, true);
    offset += 50;
  }

  return buffer;
}

function computeTriangleNormal(a, b, c) {
  const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
  const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
  let nx = uy * vz - uz * vy;
  let ny = uz * vx - ux * vz;
  let nz = ux * vy - uy * vx;
  const len = Math.hypot(nx, ny, nz) || 1;
  return [nx / len, ny / len, nz / len];
}
