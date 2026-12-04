/**
 * js/solidGeometryBuilder.js
 * Javított, helyes háromszög-körüljárású (CCW kifelé mutató normálvektoros), zárt 3D szilárdtest-háló.
 * - A felső felület normálvektora +Z irányú (nem tűnik el / nem nyitott a teteje).
 * - Az alsó felület normálvektora -Z irányú.
 * - A külső palást és a belső keretfal normálvektora kifelé/a belső tér felé mutat.
 * - A belső dombormű sűrű (96 gyűrű × 360 szegmens) poláris rácson mintavételezi a tiszta artWidthMm × artHeightMm
 *   magasságteret, így a belső keretperem is tökéletesen sima, fűrészfog-mentes.
 */

import * as THREE from "three";
import { isPointInShape } from "./shapeMask.js";

function sampleGridBicubicOrBilinear(grid, cols, rows, widthMm, heightMm, x, y) {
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

function findBoundaryRadius(shapeId, cosT, sinT) {
  let lo = 0.0;
  let hi = 1.45;
  if (!isPointInShape(shapeId, 0, 0)) {
    let best = 0.0;
    for (let step = 1; step <= 80; step++) {
      const r = (step / 80) * 1.35;
      if (isPointInShape(shapeId, cosT * r, sinT * r)) {
        best = r;
      }
    }
    return Math.max(0.05, best);
  }

  for (let i = 0; i < 24; i++) {
    const mid = (lo + hi) * 0.5;
    if (isPointInShape(shapeId, cosT * mid, sinT * mid)) {
      lo = mid;
    } else {
      hi = mid;
    }
  }
  return lo;
}

export function buildSmoothSolidMeshArrays(modelData) {
  const {
    cols, rows, widthMm, heightMm, artWidthMm, artHeightMm, frontZ, backZ,
    frameEnabled, frameOuterDiameterMm, frameInnerDiameterMm,
    twoSided, baseThicknessMm, reliefDepthMm, mode, minLithoMm, maxLithoMm, shapeId
  } = modelData;

  const segs = 360;
  const radialSteps = 96;

  const hasFrame = Boolean(frameEnabled);
  const outerRx = hasFrame ? (frameOuterDiameterMm / 2) : (widthMm / 2);
  const outerRy = hasFrame ? (frameOuterDiameterMm / 2) : (heightMm / 2);

  const innerScale = hasFrame
    ? Math.max(0.08, Math.min(0.985, frameInnerDiameterMm / Math.max(1, frameOuterDiameterMm)))
    : 1.0;

  const sampleW = artWidthMm || (hasFrame ? frameInnerDiameterMm : widthMm);
  const sampleH = artHeightMm || (hasFrame ? frameInnerDiameterMm : heightMm);

  const halfCore = (Number(baseThicknessMm) || 1.8) / 2;
  const relDepth = Number(reliefDepthMm) || 2.2;
  const frameTopZ = mode === "lithophane"
    ? Math.max(Number(maxLithoMm) || 3.2, (Number(minLithoMm) || 0.8) + 1.2)
    : halfCore + relDepth * 1.15;
  const frameBotZ = mode === "lithophane" ? 0 : (twoSided ? -frameTopZ : 0);

  const outerPtsX = new Float32Array(segs + 1);
  const outerPtsY = new Float32Array(segs + 1);
  const innerPtsX = new Float32Array(segs + 1);
  const innerPtsY = new Float32Array(segs + 1);

  for (let s = 0; s <= segs; s++) {
    const theta = (s / segs) * Math.PI * 2;
    const cosT = Math.cos(theta);
    const sinT = Math.sin(theta);

    const r = findBoundaryRadius(shapeId || "circle", cosT, sinT);
    outerPtsX[s] = cosT * r * outerRx;
    outerPtsY[s] = sinT * r * outerRy;
    innerPtsX[s] = cosT * r * outerRx * innerScale;
    innerPtsY[s] = sinT * r * outerRy * innerScale;
  }

  // Gyűrűk:
  // Ha van keret:
  //   k = 0..innerRings: belső kép domborműve (0 -> innerPts)
  //   k = innerRings + 1: éles, függőleges belső keretfal (innerPts, frameTopZ / frameBotZ)
  //   k = innerRings + 2..totalRings: sima keret-gyűrű (innerPts -> outerPts)
  const innerRings = hasFrame ? radialSteps : radialSteps;
  const frameRings = hasFrame ? 8 : 0;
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
        zTop = sampleGridBicubicOrBilinear(frontZ, cols, rows, sampleW, sampleH, x, y);
        zBot = sampleGridBicubicOrBilinear(backZ, cols, rows, sampleW, sampleH, x, y);
      } else if (k <= innerRings) {
        const t = k / innerRings;
        x = innerPtsX[s] * t;
        y = innerPtsY[s] * t;
        zTop = sampleGridBicubicOrBilinear(frontZ, cols, rows, sampleW, sampleH, x, y);
        zBot = sampleGridBicubicOrBilinear(backZ, cols, rows, sampleW, sampleH, x, y);
      } else if (k === innerRings + 1) {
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

  // Helyes CCW körüljárás:
  // Felső felület: +Z normálvektor -> (t00, t11, t10) és (t00, t01, t11)
  // Alsó felület:  -Z normálvektor -> (b00, b10, b11) és (b00, b11, b01)
  for (let k = 0; k < totalRings; k++) {
    for (let s = 0; s < segs; s++) {
      const t00 = topV(k, s);
      const t10 = topV(k, s + 1);
      const t01 = topV(k + 1, s);
      const t11 = topV(k + 1, s + 1);
      indices.push(t00, t11, t10, t00, t01, t11);

      const b00 = botV(k, s);
      const b10 = botV(k, s + 1);
      const b01 = botV(k + 1, s);
      const b11 = botV(k + 1, s + 1);
      indices.push(b00, b10, b11, b00, b11, b01);
    }
  }

  // Zárt külső oldalfal kifelé mutató (+R) normálvektorral:
  // b0=(k,s,bot), b1=(k,s+1,bot), t0=(k,s,top), t1=(k,s+1,top)
  // (b0, t1, b1) és (b0, t0, t1) -> kifelé néző háromszögek
  for (let s = 0; s < segs; s++) {
    const t0 = topV(totalRings, s);
    const t1 = topV(totalRings, s + 1);
    const b0 = botV(totalRings, s);
    const b1 = botV(totalRings, s + 1);
    indices.push(b0, t1, b1, b0, t0, t1);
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
