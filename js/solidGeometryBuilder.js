/**
 * js/solidGeometryBuilder.js
 * 3D szilárdtest-háló generátor:
 * - Egyetlen középponti csúcspont (r = 0), elfajult poláris csúcsok nélkül.
 * - Konstans falvastagságú (offsetelt) belső keretkontúr a külső keretkontúr mentén.
 * - Belső keret sarok-lekerekítés (0..100%) és élközép-görbítés / torzítás (-100..+100%).
 */

import * as THREE from "three";
import { isPointInShape } from "./shapeMask.js";

function sampleGridBilinear(grid, cols, rows, widthMm, heightMm, x, y) {
  const halfW = Math.max(1e-3, widthMm / 2);
  const halfH = Math.max(1e-3, heightMm / 2);
  const u = ((x + halfW) / (halfW * 2)) * (cols - 1);
  const v = ((y + halfH) / (halfH * 2)) * (rows - 1);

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
  let hi = 1.42;

  if (!isPointInShape(shapeId, 0, 0)) {
    let best = 0.05;
    for (let step = 1; step <= 120; step++) {
      const r = (step / 120) * 1.35;
      if (isPointInShape(shapeId, cosT * r, sinT * r)) {
        best = r;
      }
    }
    return Math.max(0.05, best);
  }

  for (let i = 0; i < 28; i++) {
    const mid = (lo + hi) * 0.5;
    if (isPointInShape(shapeId, cosT * mid, sinT * mid)) {
      lo = mid;
    } else {
      hi = mid;
    }
  }
  return Math.max(0.05, Math.min(1.414, lo));
}

function smoothClosedContour(xs, ys, passes = 2) {
  const n = xs.length - 1;
  let curX = xs.slice();
  let curY = ys.slice();
  for (let p = 0; p < passes; p++) {
    const nextX = new Float32Array(n + 1);
    const nextY = new Float32Array(n + 1);
    for (let i = 0; i < n; i++) {
      const prev = (i - 1 + n) % n;
      const next = (i + 1) % n;
      nextX[i] = curX[prev] * 0.25 + curX[i] * 0.5 + curX[next] * 0.25;
      nextY[i] = curY[prev] * 0.25 + curY[i] * 0.5 + curY[next] * 0.25;
    }
    nextX[n] = nextX[0];
    nextY[n] = nextY[0];
    curX = nextX;
    curY = nextY;
  }
  return { xs: curX, ys: curY };
}

/**
 * Alkalmazza a belső keret sarok-lekerekítését (0..100%) és az élek középpontjának
 * ívelését / torzítását (-100..+100%) a zárt belső kontúron.
 */
function shapeInnerContour(rawX, rawY, wallThicknessMm, cornerRadiusPct, edgeBowPct) {
  const n = rawX.length - 1;
  const cornerAmt = Math.max(0, Math.min(1, (Number(cornerRadiusPct) || 0) / 100));
  const bowAmt = Math.max(-1, Math.min(1, (Number(edgeBowPct) || 0) / 100));

  // Alap eltolás állandó falvastagsággal a sugár mentén
  let xs = new Float32Array(n + 1);
  let ys = new Float32Array(n + 1);

  for (let i = 0; i <= n; i++) {
    const ox = rawX[i];
    const oy = rawY[i];
    const len = Math.hypot(ox, oy) || 1;
    const targetLen = Math.max(len * 0.15, len - wallThicknessMm);
    const scale = targetLen / len;
    xs[i] = ox * scale;
    ys[i] = oy * scale;
  }

  // Sarok-lekerekítés: a sarkok (ahol a szomszédos pontokhoz képest nagyobb a törésszög/távolság)
  // lágyabb ívet kapnak, míg 0%-nál élesebb sarkok maradnak.
  if (cornerAmt > 0.001) {
    const passes = Math.max(1, Math.round(1 + cornerAmt * 8));
    const smoothed = smoothClosedContour(xs, ys, passes);
    xs = smoothed.xs;
    ys = smoothed.ys;
  }

  // Élközép-görbítés: minden él/szektor közepén (ahol a pont távolabb van a középponttól az átlaghoz képest,
  // vagy a szög-szektor közepén) behúzza vagy kitolja a belső élt.
  if (Math.abs(bowAmt) > 0.001) {
    const bowedX = new Float32Array(n + 1);
    const bowedY = new Float32Array(n + 1);
    const maxBowMm = Math.max(2.0, wallThicknessMm * 1.4);

    for (let i = 0; i < n; i++) {
      const x = xs[i];
      const y = ys[i];
      const theta = (i / n) * Math.PI * 2;
      // 4 oldalú / szimmetrikus élközép súly: oldalfelezőknél maximum (1), sarkoknál/átlóknál 0
      const edgeMidWeight = Math.pow(Math.abs(Math.cos(2 * theta)), 1.35);
      const r = Math.hypot(x, y) || 1;
      const ux = x / r;
      const uy = y / r;
      // Pozitív érték kifelé/tágítva (vagy befelé) görbíti az él közepét
      const delta = bowAmt * maxBowMm * edgeMidWeight;
      bowedX[i] = x + ux * delta;
      bowedY[i] = y + uy * delta;
    }
    bowedX[n] = bowedX[0];
    bowedY[n] = bowedY[0];
    xs = bowedX;
    ys = bowedY;
  }

  return { xs, ys };
}

export function buildSmoothSolidMeshArrays(modelData) {
  const {
    cols, rows, widthMm, heightMm, artWidthMm, artHeightMm, frontZ, backZ,
    frameEnabled, frameOuterDiameterMm, frameInnerDiameterMm,
    frameInnerCornerRadiusPct = 20, frameEdgeBowPct = 0,
    twoSided, baseThicknessMm, reliefDepthMm, mode, minLithoMm, maxLithoMm, shapeId
  } = modelData;

  const segs = 360;
  const radialSteps = 96;

  const hasFrame = Boolean(frameEnabled);
  const outerRx = hasFrame ? (frameOuterDiameterMm / 2) : (widthMm / 2);
  const outerRy = hasFrame ? (frameOuterDiameterMm / 2) : (heightMm / 2);

  const wallThicknessMm = hasFrame
    ? Math.max(0.8, (frameOuterDiameterMm - frameInnerDiameterMm) / 2)
    : 0;

  const sampleW = artWidthMm || (hasFrame ? frameInnerDiameterMm : widthMm);
  const sampleH = artHeightMm || (hasFrame ? frameInnerDiameterMm : heightMm);

  const halfCore = (Number(baseThicknessMm) || 1.8) / 2;
  const relDepth = Number(reliefDepthMm) || 2.2;
  const frameTopZ = mode === "lithophane"
    ? Math.max(Number(maxLithoMm) || 3.2, (Number(minLithoMm) || 0.8) + 1.2)
    : halfCore + relDepth * 1.15;
  const frameBotZ = mode === "lithophane" ? 0 : (twoSided ? -frameTopZ : 0);

  const rawOuterX = new Float32Array(segs + 1);
  const rawOuterY = new Float32Array(segs + 1);

  for (let s = 0; s <= segs; s++) {
    const theta = (s / segs) * Math.PI * 2;
    const cosT = Math.cos(theta);
    const sinT = Math.sin(theta);

    const r = findBoundaryRadius(shapeId || "circle", cosT, sinT);
    rawOuterX[s] = cosT * r * outerRx;
    rawOuterY[s] = sinT * r * outerRy;
  }

  const { xs: outerPtsX, ys: outerPtsY } = smoothClosedContour(rawOuterX, rawOuterY, 2);
  const { xs: innerPtsX, ys: innerPtsY } = hasFrame
    ? shapeInnerContour(outerPtsX, outerPtsY, wallThicknessMm, frameInnerCornerRadiusPct, frameEdgeBowPct)
    : { xs: outerPtsX, ys: outerPtsY };

  const innerRings = radialSteps;
  const frameRings = hasFrame ? 8 : 0;
  const totalRings = hasFrame ? (innerRings + 1 + frameRings) : radialSteps;

  const positions = [];
  const indices = [];

  const cZTop = sampleGridBilinear(frontZ, cols, rows, sampleW, sampleH, 0, 0);
  const cZBot = sampleGridBilinear(backZ, cols, rows, sampleW, sampleH, 0, 0);
  positions.push(0, 0, cZTop);
  positions.push(0, 0, cZBot);
  const centerTopV = 0;
  const centerBotV = 1;

  const ringBaseOffset = 2;
  const topV = (k, s) => ringBaseOffset + ((k - 1) * (segs + 1) + s) * 2;
  const botV = (k, s) => topV(k, s) + 1;

  for (let k = 1; k <= totalRings; k++) {
    for (let s = 0; s <= segs; s++) {
      let x, y, zTop, zBot;

      if (!hasFrame) {
        const t = k / radialSteps;
        x = outerPtsX[s] * t;
        y = outerPtsY[s] * t;
        zTop = sampleGridBilinear(frontZ, cols, rows, sampleW, sampleH, x, y);
        zBot = sampleGridBilinear(backZ, cols, rows, sampleW, sampleH, x, y);
      } else if (k <= innerRings) {
        const t = k / innerRings;
        x = innerPtsX[s] * t;
        y = innerPtsY[s] * t;
        zTop = sampleGridBilinear(frontZ, cols, rows, sampleW, sampleH, x, y);
        zBot = sampleGridBilinear(backZ, cols, rows, sampleW, sampleH, x, y);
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

  for (let s = 0; s < segs; s++) {
    const t1 = topV(1, s);
    const t2 = topV(1, s + 1);
    indices.push(centerTopV, t2, t1);

    const b1 = botV(1, s);
    const b2 = botV(1, s + 1);
    indices.push(centerBotV, b1, b2);
  }

  for (let k = 1; k < totalRings; k++) {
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
