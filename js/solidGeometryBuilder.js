/**
 * js/solidGeometryBuilder.js
 * Egységes, sima peremű 3D szilárdtest-háló építő (Three.js nézethez és bináris STL exporthoz).
 * Minden alakzathoz sugárirányú (szög szerinti) pontos határpont-kereséssel állítja elő
 * a belső és külső kontúrt, így a kör, szív, csillag, sokszögek, félkör, gyűrű, félhold és
 * a külső/belső átmérőjű 3D keret is fűrészfog-mentesen jelenik meg ÉS kerül bele az STL-be.
 */

import * as THREE from "three";
import { isPointInShape } from "./shapeMask.js";

function sampleGridBilinear(grid, cols, rows, widthMm, heightMm, x, y) {
  const halfW = widthMm / 2;
  const halfH = heightMm / 2;
  const u = ((x + halfW) / Math.max(1e-6, widthMm)) * (cols - 1);
  const v = ((y + halfH) / Math.max(1e-6, heightMm)) * (rows - 1);

  const c0 = Math.max(0, Math.min(cols - 1, Math.floor(u)));
  const r0 = Math.max(0, Math.min(rows - 1, Math.floor(v)));
  const c1 = Math.min(cols - 1, c0 + 1);
  const r1 = Math.min(rows - 1, r0 + 1);

  const fc = Math.max(0, Math.min(1, u - c0));
  const fr = Math.max(0, Math.min(1, v - r0));

  const v00 = grid[r0 * cols + c0];
  const v10 = grid[r0 * cols + c1];
  const v01 = grid[r1 * cols + c0];
  const v11 = grid[r1 * cols + c1];

  const top = v00 * (1 - fc) + v10 * fc;
  const bot = v01 * (1 - fc) + v11 * fc;
  return top * (1 - fr) + bot * fr;
}

/**
 * Megkeresi a normalizált sugárt (0..1.45) az adott theta szög irányában,
 * ahol az isPointInShape(shapeId, cos(theta)*r*sx, sin(theta)*r*sy) még igaz.
 */
function findBoundaryRadius(shapeId, cosT, sinT, sx = 1, sy = 1) {
  let lo = 0.0;
  let hi = 1.45;
  // Ha a középpont (0,0) kívül esik (pl. gyűrű/ring), keressük meg a legkülső befoglaló határt
  if (!isPointInShape(shapeId, 0, 0)) {
    let best = 0.0;
    for (let step = 1; step <= 64; step++) {
      const r = (step / 64) * 1.35;
      if (isPointInShape(shapeId, cosT * r * sx, sinT * r * sy)) {
        best = r;
      }
    }
    return Math.max(0.05, best);
  }

  for (let i = 0; i < 22; i++) {
    const mid = (lo + hi) * 0.5;
    if (isPointInShape(shapeId, cosT * mid * sx, sinT * mid * sy)) {
      lo = mid;
    } else {
      hi = mid;
    }
  }
  return lo;
}

export function buildSmoothSolidMeshArrays(modelData) {
  const {
    cols, rows, widthMm, heightMm, frontZ, backZ,
    frameEnabled, frameOuterDiameterMm, frameInnerDiameterMm,
    twoSided, baseThicknessMm, reliefDepthMm, mode, minLithoMm, maxLithoMm, shapeId
  } = modelData;

  const segs = 320;
  const radialSteps = 36;

  const hasFrame = Boolean(frameEnabled);
  const outerRx = hasFrame ? (frameOuterDiameterMm / 2) : (widthMm / 2);
  const outerRy = hasFrame ? (frameOuterDiameterMm / 2) : (heightMm / 2);

  const innerScale = hasFrame
    ? Math.max(0.08, Math.min(0.98, frameInnerDiameterMm / Math.max(1, frameOuterDiameterMm)))
    : 1.0;

  const halfCore = (Number(baseThicknessMm) || 1.8) / 2;
  const relDepth = Number(reliefDepthMm) || 2.2;
  const frameTopZ = mode === "lithophane"
    ? Math.max(Number(maxLithoMm) || 3.2, (Number(minLithoMm) || 0.8) + 1.2)
    : halfCore + relDepth * 1.15;
  const frameBotZ = mode === "lithophane" ? 0 : (twoSided ? -frameTopZ : 0);

  // Előre kiszámítjuk minden s szöghez a külső és belső határ x, y koordinátáit
  const outerPtsX = new Float32Array(segs + 1);
  const outerPtsY = new Float32Array(segs + 1);
  const innerPtsX = new Float32Array(segs + 1);
  const innerPtsY = new Float32Array(segs + 1);

  for (let s = 0; s <= segs; s++) {
    const theta = (s / segs) * Math.PI * 2;
    const cosT = Math.cos(theta);
    const sinT = Math.sin(theta);

    const rOut = findBoundaryRadius(shapeId || "circle", cosT, sinT, 1, 1);
    outerPtsX[s] = cosT * rOut * outerRx;
    outerPtsY[s] = sinT * rOut * outerRy;

    const rIn = findBoundaryRadius(shapeId || "circle", cosT, sinT, 1, 1);
    innerPtsX[s] = cosT * rIn * outerRx * innerScale;
    innerPtsY[s] = sinT * rIn * outerRy * innerScale;
  }

  // Gyűrűk felépítése:
  // Ha van keret:
  //   k = 0..innerRings: belső dombormű/litofán lemez (0 -> innerPts)
  //   k = innerRings + 1: belső keretfal teteje (zTop = frameTopZ, zBot = frameBotZ)
  //   k = innerRings + 2..totalRings: keretsáv (innerPts -> outerPts)
  // Ha nincs keret:
  //   k = 0..radialSteps: teljes alakzat (0 -> outerPts)
  const innerRings = hasFrame ? Math.max(12, Math.round(radialSteps * 0.65)) : radialSteps;
  const frameRings = hasFrame ? 10 : 0;
  const totalRings = hasFrame ? (innerRings + 1 + frameRings) : radialSteps;

  const positions = [];
  const indices = [];

  const topV = (k, s) => (k * (segs + 1) + s) * 2;
  const botV = (k, s) => topV(k, s) + 1;

  for (let k = 0; k <= totalRings; k++) {
    for (let s = 0; s <= segs; s++) {
      let x, y, zTop, zBot;

      if (!hasFrame) {
        const t = k / radialSteps;
        x = outerPtsX[s] * t;
        y = outerPtsY[s] * t;
        zTop = sampleGridBilinear(frontZ, cols, rows, widthMm, heightMm, x, y);
        zBot = sampleGridBilinear(backZ, cols, rows, widthMm, heightMm, x, y);
      } else if (k <= innerRings) {
        const t = k / innerRings;
        x = innerPtsX[s] * t;
        y = innerPtsY[s] * t;
        zTop = sampleGridBilinear(frontZ, cols, rows, widthMm, heightMm, x, y);
        zBot = sampleGridBilinear(backZ, cols, rows, widthMm, heightMm, x, y);
      } else if (k === innerRings + 1) {
        // Belső keretperem lépcső (ugyanaz az XY, de felemelkedik a keret magasságára)
        x = innerPtsX[s];
        y = innerPtsY[s];
        zTop = frameTopZ;
        zBot = frameBotZ;
      } else {
        const ft = (k - (innerRings + 1)) / frameRings;
        x = innerPtsX[s] * (1 - ft) + outerPtsX[s] * ft;
        y = innerPtsY[s] * (1 - ft) + outerPtsY[s] * ft;
        zTop = frameTopZ;
        zBot = frameBotZ;
      }

      positions.push(x, y, zTop);
      positions.push(x, y, zBot);
    }
  }

  for (let k = 0; k < totalRings; k++) {
    for (let s = 0; s < segs; s++) {
      const t00 = topV(k, s);
      const t10 = topV(k, s + 1);
      const t01 = topV(k + 1, s);
      const t11 = topV(k + 1, s + 1);
      indices.push(t00, t10, t11, t00, t11, t01);

      const b00 = botV(k, s);
      const b10 = botV(k, s + 1);
      const b01 = botV(k + 1, s);
      const b11 = botV(k + 1, s + 1);
      indices.push(b00, b11, b10, b00, b01, b11);
    }
  }

  // Zárt külső oldalfal (k = totalRings)
  for (let s = 0; s < segs; s++) {
    const t0 = topV(totalRings, s);
    const t1 = topV(totalRings, s + 1);
    const b0 = botV(totalRings, s);
    const b1 = botV(totalRings, s + 1);
    indices.push(b0, b1, t1, b0, t1, t0);
  }

  return { positions, indices };
}

export function buildSmoothThreeGeometry(modelData) {
  const { positions, indices } = buildSmoothSolidMeshArrays(modelData);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}
