/**
 * js/shapeGeometry.js
 * Alakzat-geometria (SDF / poligon / 2D-3D maszk) és pontos alakzat-követő keret számítás.
 * Támogatja a litofán és dombor módoknál a közös alakzat- és keretkezelést.
 */

export const SUPPORTED_SHAPES = [
  "rect", "rect_rounded", "circle", "oval", "triangle", "rhombus", "trapezoid",
  "pentagon", "hexagon", "heptagon", "octagon", "dodecagon",
  "semicircle", "ring", "crescent",
  "star_5", "star_multi", "heart", "cross", "arrow", "banner",
  "cylinder", "cone", "sphere", "pyramid"
];

/**
 * Normalizált [-1, 1] tartományú pont (nx, ny) kiértékelése az adott alakzathoz.
 * Visszatér:
 *  - inside: boolean (a modell testén belül van-e)
 *  - edgeDistance: number (0 a határon, negatív belül, pozitív kívül - mm-ben vagy normalizált egységben)
 */
export function evaluateShapePoint(nx, ny, shapeId = "rect", params = {}) {
  const cornerRadius = Math.max(0, Math.min(0.45, params.cornerRadius ?? 0.14));
  const polygonSides = Math.max(3, Math.min(24, Math.round(params.polygonSides ?? 6)));
  const starPoints = Math.max(4, Math.min(16, Math.round(params.starPoints ?? 5)));
  const starInnerRatio = Math.max(0.2, Math.min(0.85, params.starInnerRatio ?? 0.45));
  const ringInnerRatio = Math.max(0.15, Math.min(0.85, params.ringInnerRatio ?? 0.52));
  const crescentShift = Math.max(0.15, Math.min(0.8, params.crescentShift ?? 0.42));
  const sectorAngleDeg = Math.max(30, Math.min(360, params.sectorAngleDeg ?? 180));
  const aspectRatio = Math.max(0.4, Math.min(2.5, params.aspectRatio ?? 1.0));

  // Képarány-kompenzáció kör / poligon / szimbólum típusoknál, hogy torzítás nélkül maradjanak
  const x = shapeId === "rect" || shapeId === "rect_rounded" || shapeId === "oval"
    ? nx
    : nx * Math.max(1, aspectRatio);
  const y = shapeId === "rect" || shapeId === "rect_rounded" || shapeId === "oval"
    ? ny
    : ny * Math.max(1, 1 / aspectRatio);

  switch (shapeId) {
    case "circle": {
      const r = Math.hypot(nx, ny);
      return { inside: r <= 1.0, sdf: r - 1.0 };
    }
    case "oval": {
      const r = Math.hypot(nx, ny);
      return { inside: r <= 1.0, sdf: r - 1.0 };
    }
    case "rect": {
      const dx = Math.abs(nx) - 1.0;
      const dy = Math.abs(ny) - 1.0;
      const outside = Math.hypot(Math.max(dx, 0), Math.max(dy, 0));
      const insideDist = Math.min(Math.max(dx, dy), 0);
      return { inside: dx <= 0 && dy <= 0, sdf: outside + insideDist };
    }
    case "rect_rounded": {
      const rad = cornerRadius;
      const b = 1.0 - rad;
      const qx = Math.abs(nx) - b;
      const qy = Math.abs(ny) - b;
      const dist = Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - rad;
      return { inside: dist <= 0, sdf: dist };
    }
    case "triangle": {
      // Egyenlő oldalú / csúcsával felfelé mutató háromszög [-1, 1] befoglalóban
      const p0 = [0, 0.95];
      const p1 = [-0.92, -0.85];
      const p2 = [0.92, -0.85];
      const d = pointInOrDistToTriangle(x, y, p0, p1, p2);
      return { inside: d <= 0, sdf: d };
    }
    case "rhombus": {
      const d = (Math.abs(x) + Math.abs(y) - 1.0) * 0.7071;
      return { inside: Math.abs(x) + Math.abs(y) <= 1.0, sdf: d };
    }
    case "trapezoid": {
      const h = 0.88;
      if (Math.abs(y) > h) {
        return { inside: false, sdf: Math.abs(y) - h };
      }
      const t = (y + h) / (2 * h); // 0 alul, 1 felül
      const halfW = 0.95 - t * 0.35; // szűkül felfelé
      const sdf = Math.max(Math.abs(x) - halfW, Math.abs(y) - h);
      return { inside: sdf <= 0, sdf };
    }
    case "pentagon":
    case "hexagon":
    case "heptagon":
    case "octagon":
    case "dodecagon": {
      const sidesMap = {
        pentagon: 5,
        hexagon: 6,
        heptagon: 7,
        octagon: 8,
        dodecagon: 12
      };
      const n = sidesMap[shapeId] || polygonSides;
      const poly = buildRegularPolygon(n, 0.95);
      const d = signedDistancePolygon(x, y, poly);
      return { inside: d <= 0, sdf: d };
    }
    case "semicircle": {
      const r = Math.hypot(x, y + 0.35);
      const maxR = 1.25;
      const halfSpan = (sectorAngleDeg * Math.PI) / 360;
      const angleFromUp = Math.abs(Math.atan2(x, y + 0.35));
      const radialSdf = r - maxR;
      const angularSdf = (angleFromUp - halfSpan) * Math.max(r, 0.25);
      const sdf = Math.max(radialSdf, angularSdf);
      return { inside: sdf <= 0, sdf };
    }
    case "ring": {
      const r = Math.hypot(x, y);
      const outerR = 0.98;
      const innerR = ringInnerRatio * outerR;
      const sdf = Math.max(r - outerR, innerR - r);
      return { inside: sdf <= 0, sdf };
    }
    case "crescent": {
      const r1 = Math.hypot(x, y) - 0.96;
      const r2 = Math.hypot(x - crescentShift, y + crescentShift * 0.25) - 0.82;
      const sdf = Math.max(r1, -r2);
      return { inside: sdf <= 0, sdf };
    }
    case "star_5":
    case "star_multi": {
      const pts = shapeId === "star_5" ? 5 : starPoints;
      const starPoly = buildStarPolygon(pts, 0.98, 0.98 * starInnerRatio);
      const d = signedDistancePolygon(x, y, starPoly);
      return { inside: d <= 0, sdf: d };
    }
    case "heart": {
      // Klasszikus szív implicit egyenlet
      const hx = x * 1.05;
      const hy = (y + 0.15) * 1.08;
      const a = hx * hx + hy * hy - 0.55;
      const val = a * a * a - hx * hx * hy * hy * hy;
      const inside = val <= 0;
      // Közelítő SDF a sima keret- és élátmenethez
      const sdf = inside ? Math.max(-0.25, val * 0.35) : Math.min(0.45, Math.max(0.02, val * 0.35));
      return { inside, sdf };
    }
    case "cross": {
      const arm = 0.34;
      const len = 0.94;
      const dVert = Math.max(Math.abs(x) - arm, Math.abs(y) - len);
      const dHoriz = Math.max(Math.abs(x) - len, Math.abs(y) - arm);
      const sdf = Math.min(dVert, dHoriz);
      return { inside: sdf <= 0, sdf };
    }
    case "arrow": {
      const poly = [
        [-0.85, -0.28],
        [0.12, -0.28],
        [0.12, -0.68],
        [0.92, 0.0],
        [0.12, 0.68],
        [0.12, 0.28],
        [-0.85, 0.28]
      ];
      const d = signedDistancePolygon(x, y, poly);
      return { inside: d <= 0, sdf: d };
    }
    case "banner": {
      const poly = [
        [-0.95, -0.52],
        [0.95, -0.52],
        [0.72, 0.0],
        [0.95, 0.52],
        [-0.95, 0.52],
        [-0.72, 0.0]
      ];
      const d = signedDistancePolygon(x, y, poly);
      return { inside: d <= 0, sdf: d };
    }
    case "cylinder":
    case "cone":
    case "sphere":
    case "pyramid": {
      // Síkmetszeti / dombor-hordozó profil az adott térbeli test alapvető körvonalához
      if (shapeId === "cone" || shapeId === "pyramid") {
        const halfW = 0.95 * (1 - Math.max(0, Math.min(1, (y + 0.9) / 1.8)) * 0.85);
        const sdf = Math.max(Math.abs(x) - halfW, Math.abs(y) - 0.9);
        return { inside: sdf <= 0, sdf };
      }
      const r = Math.hypot(x, y);
      return { inside: r <= 0.96, sdf: r - 0.96 };
    }
    default: {
      const sdf = Math.max(Math.abs(nx) - 1.0, Math.abs(ny) - 1.0);
      return { inside: sdf <= 0, sdf };
    }
  }
}

/**
 * Pontos alakzat-követő keret kiértékelés.
 * A keret az alakzat belső peremétől `borderWidthNorm` szélességben húzódik befelé (sdf <= 0 és sdf >= -borderWidthNorm).
 */
export function evaluateShapeBorder(sdf, inside, borderWidthNorm = 0.08) {
  if (!inside || borderWidthNorm <= 0) {
    return { isBorder: false, borderFactor: 0 };
  }
  const distFromEdge = -sdf; // pozitív érték a belső tér felé haladva
  if (distFromEdge <= borderWidthNorm) {
    // Lágy élátmenet a keret belső szélén
    const t = Math.max(0, Math.min(1, 1 - distFromEdge / borderWidthNorm));
    const smooth = t * t * (3 - 2 * t);
    return { isBorder: true, borderFactor: smooth };
  }
  return { isBorder: false, borderFactor: 0 };
}

function buildRegularPolygon(sides, radius) {
  const pts = [];
  for (let i = 0; i < sides; i++) {
    const angle = -Math.PI / 2 + (i * 2 * Math.PI) / sides;
    pts.push([Math.cos(angle) * radius, Math.sin(angle) * radius]);
  }
  return pts;
}

function buildStarPolygon(pointsCount, outerRadius, innerRadius) {
  const pts = [];
  const total = pointsCount * 2;
  for (let i = 0; i < total; i++) {
    const r = i % 2 === 0 ? outerRadius : innerRadius;
    const angle = -Math.PI / 2 + (i * Math.PI) / pointsCount;
    pts.push([Math.cos(angle) * r, Math.sin(angle) * r]);
  }
  return pts;
}

function pointInOrDistToTriangle(px, py, a, b, c) {
  return signedDistancePolygon(px, py, [a, b, c]);
}

function signedDistancePolygon(px, py, poly) {
  const n = poly.length;
  let inside = false;
  let minDistSq = Infinity;

  for (let i = 0, j = n - 1; i < n; j = i++) {
    const xi = poly[i][0], yi = poly[i][1];
    const xj = poly[j][0], yj = poly[j][1];

    const intersect = ((yi > py) !== (yj > py)) &&
      (px < ((xj - xi) * (py - yi)) / ((yj - yi) || 1e-9) + xi);
    if (intersect) inside = !inside;

    const dx = xj - xi;
    const dy = yj - yi;
    const lenSq = dx * dx + dy * dy || 1e-9;
    let t = ((px - xi) * dx + (py - yi) * dy) / lenSq;
    t = Math.max(0, Math.min(1, t));
    const projX = xi + t * dx;
    const projY = yi + t * dy;
    const distSq = (px - projX) ** 2 + (py - projY) ** 2;
    if (distSq < minDistSq) minDistSq = distSq;
  }

  const dist = Math.sqrt(minDistSq);
  return inside ? -dist : dist;
}
