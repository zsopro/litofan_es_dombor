/**
 * js/shapeMask.js
 * 2D alakzat-ellenőrzés (normalizált koordinátákon) a katalógus alakzataihoz:
 * rect, rect_rounded, circle, oval, triangle, rhombus, trapezoid,
 * pentagon, hexagon, heptagon, octagon, dodecagon, semicircle, ring,
 * crescent, star_5, star_multi, heart, cross, arrow, banner, cylinder, cone, sphere, pyramid.
 */

export function isPointInShape(shapeId, nx, ny) {
  // nx és ny normalizált értékek [-1, 1] tartományban (0,0 a középpont)
  switch (shapeId) {
    case "circle": {
      return nx * nx + ny * ny <= 1.0;
    }
    case "oval": {
      return (nx * nx) / 1.0 + (ny * ny) / 0.72 <= 1.0;
    }
    case "rect_rounded": {
      const ax = Math.abs(nx);
      const ay = Math.abs(ny);
      if (ax > 1.0 || ay > 1.0) return false;
      const r = 0.24;
      if (ax <= 1.0 - r || ay <= 1.0 - r) return true;
      const dx = ax - (1.0 - r);
      const dy = ay - (1.0 - r);
      return dx * dx + dy * dy <= r * r;
    }
    case "triangle": {
      if (ny < -0.85 || ny > 0.85) return false;
      const t = (ny + 0.85) / 1.7; // 0 alul, 1 felül
      const halfSpan = Math.max(0.02, 0.92 * (1.0 - t));
      return Math.abs(nx) <= halfSpan;
    }
    case "rhombus": {
      return Math.abs(nx) + Math.abs(ny) <= 1.0;
    }
    case "trapezoid": {
      if (Math.abs(ny) > 0.85) return false;
      const t = (ny + 0.85) / 1.7;
      const halfSpan = 0.52 + 0.42 * t;
      return Math.abs(nx) <= halfSpan;
    }
    case "pentagon":
      return isRegularPolygon(5, nx, ny, 0.92);
    case "hexagon":
      return isRegularPolygon(6, nx, ny, 0.92);
    case "heptagon":
      return isRegularPolygon(7, nx, ny, 0.92);
    case "octagon":
      return isRegularPolygon(8, nx, ny, 0.92);
    case "dodecagon":
      return isRegularPolygon(12, nx, ny, 0.92);
    case "semicircle": {
      if (ny < -0.1) return false;
      return nx * nx + ny * ny <= 0.96;
    }
    case "ring": {
      const d2 = nx * nx + ny * ny;
      return d2 <= 1.0 && d2 >= 0.34;
    }
    case "crescent": {
      const outer = nx * nx + ny * ny <= 0.96;
      const inner = (nx - 0.36) * (nx - 0.36) + (ny - 0.08) * (ny - 0.08) < 0.56;
      return outer && !inner;
    }
    case "star_5":
      return isStarShape(5, nx, ny, 0.95, 0.42);
    case "star_multi":
      return isStarShape(8, nx, ny, 0.95, 0.48);
    case "heart": {
      // Klasszikus szív görbe egyenlet
      const x = nx * 1.15;
      const y = ny * 1.15 + 0.22;
      const x2 = x * x;
      const y2 = y * y;
      const a = x2 + y2 - 1.0;
      return (a * a * a - x2 * y2 * y) <= 0.0;
    }
    case "cross": {
      const armW = 0.34;
      const armL = 0.92;
      return (Math.abs(nx) <= armW && Math.abs(ny) <= armL) ||
             (Math.abs(ny) <= armW && Math.abs(nx) <= armL);
    }
    case "arrow": {
      if (Math.abs(ny) <= 0.26 && nx >= -0.9 && nx <= 0.25) return true;
      if (nx > 0.15 && nx <= 0.95) {
        const span = ((0.95 - nx) / 0.8) * 0.72;
        return Math.abs(ny) <= span;
      }
      return false;
    }
    case "banner": {
      if (Math.abs(ny) > 0.58 || Math.abs(nx) > 0.96) return false;
      if (Math.abs(nx) <= 0.68) return true;
      const notch = (Math.abs(nx) - 0.68) / 0.28;
      return Math.abs(ny) <= 0.58 * (1.0 - notch * 0.45);
    }
    case "cylinder":
    case "sphere": {
      return nx * nx + ny * ny <= 0.96;
    }
    case "cone":
    case "pyramid": {
      if (ny < -0.85 || ny > 0.85) return false;
      const t = (ny + 0.85) / 1.7;
      const halfSpan = Math.max(0.05, 0.92 * (1.0 - t));
      return Math.abs(nx) <= halfSpan;
    }
    case "rect":
    default:
      return Math.abs(nx) <= 1.0 && Math.abs(ny) <= 1.0;
  }
}

function isRegularPolygon(sides, nx, ny, radius) {
  const r = Math.hypot(nx, ny);
  if (r > radius * 1.05) return false;
  let angle = Math.atan2(ny, nx) + Math.PI / 2;
  const sector = (Math.PI * 2) / sides;
  angle = ((angle % sector) + sector) % sector - sector / 2;
  const apothem = radius * Math.cos(Math.PI / sides);
  return r * Math.cos(angle) <= apothem;
}

function isStarShape(points, nx, ny, outerR, innerR) {
  const r = Math.hypot(nx, ny);
  if (r > outerR) return false;
  let angle = Math.atan2(ny, nx) + Math.PI / 2;
  const step = Math.PI / points;
  angle = ((angle % (step * 2)) + step * 2) % (step * 2);
  const localAngle = angle > step ? step * 2 - angle : angle;
  // Lineáris interpoláció az innerR és outerR között
  const t = Math.min(1, localAngle / step);
  const maxR = innerR * (1 - t) + outerR * t;
  return r <= maxR;
}
