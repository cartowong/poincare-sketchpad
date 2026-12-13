// Pure Poincare-disk math, ported line for line from the app's HyperbolicUtils.kt and IntersectionUtils.kt.
// Tolerances and branch rules are deliberate copies: parity with the app depends on them.

export const EPSILON = 1e-10;
export const DISK_CLAMP = 1 - 1e-7;

export type Pt = [number, number];

/** A geodesic's Euclidean circle. A diameter has no circle: its centre and radius are NaN. */
export interface Arc {
  cx: number;
  cy: number;
  r: number;
  isDiameter: boolean;
}

/** The slice of a computed geodesic that the helpers below read. */
export interface GeodesicData extends Arc {
  geoType: "line" | "ray" | "segment";
  x1: number; y1: number; x2: number; y2: number;
  ix1: number; iy1: number; ix2: number; iy2: number;
}

export interface CircleData {
  cx: number;
  cy: number;
  r: number;
}

const clamp = (v: number, lo: number, hi: number) => Math.min(Math.max(v, lo), hi);

function wrapPi(d: number): number {
  while (d < -Math.PI) d += 2 * Math.PI;
  while (d > Math.PI) d -= 2 * Math.PI;
  return d;
}

function complexDiv(ar: number, ai: number, br: number, bi: number): Pt {
  const denom = br * br + bi * bi;
  if (denom < EPSILON * EPSILON) return [NaN, NaN];
  return [(ar * br + ai * bi) / denom, (ai * br - ar * bi) / denom];
}

/** T(z) = (z - a) / (1 - conj(a) z), which sends a to the origin. */
function mobiusTransform(zr: number, zi: number, ar: number, ai: number): Pt {
  return complexDiv(zr - ar, zi - ai, 1 - (ar * zr + ai * zi), -(-ai * zr + ar * zi));
}

function mobiusInverse(wr: number, wi: number, ar: number, ai: number): Pt {
  return complexDiv(wr + ar, wi + ai, 1 + (ar * wr + ai * wi), -ai * wr + ar * wi);
}

export function hyperbolicDistance(x1: number, y1: number, x2: number, y2: number): number {
  const num = Math.hypot(x1 - x2, y1 - y2);
  const denom = Math.hypot(1 - (x1 * x2 + y1 * y2), -(x1 * y2 - y1 * x2));
  if (denom < EPSILON) return Number.MAX_VALUE;
  return 2 * Math.atanh(clamp(num / denom, 0, 1 - EPSILON));
}

export function geodesicArc(x1: number, y1: number, x2: number, y2: number): Arc {
  const diameter: Arc = { cx: NaN, cy: NaN, r: NaN, isDiameter: true };
  if (Math.abs(x1 * y2 - y1 * x2) < EPSILON) return diameter;
  const n1sq = x1 * x1 + y1 * y1;
  if (n1sq < EPSILON * EPSILON) return diameter;
  // Circle through p1, p2 and p1 inverted in the unit circle.
  const cx = x1 / n1sq;
  const cy = y1 / n1sq;
  const d = 2 * (x1 * (y2 - cy) + x2 * (cy - y1) + cx * (y1 - y2));
  if (Math.abs(d) < EPSILON) return diameter;
  const aSq = x1 * x1 + y1 * y1;
  const bSq = x2 * x2 + y2 * y2;
  const cSq = cx * cx + cy * cy;
  const centerX = (aSq * (y2 - cy) + bSq * (cy - y1) + cSq * (y1 - y2)) / d;
  const centerY = (aSq * (cx - x2) + bSq * (x1 - cx) + cSq * (x2 - x1)) / d;
  return { cx: centerX, cy: centerY, r: Math.hypot(x1 - centerX, y1 - centerY), isDiameter: false };
}

/** The two points where the geodesic meets the unit circle, ordered ideal1, p1, p2, ideal2. */
export function idealPoints(x1: number, y1: number, x2: number, y2: number, arc: Arc): [number, number, number, number] {
  if (arc.isDiameter) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy);
    if (len < EPSILON) {
      const l = Math.hypot(x1, y1);
      if (l < EPSILON) return [1, 0, -1, 0];
      return [x1 / l, y1 / l, -x1 / l, -y1 / l];
    }
    return [-dx / len, -dy / len, dx / len, dy / len];
  }

  const { cx, cy, r } = arc;
  const d = Math.hypot(cx, cy);
  if (d < EPSILON) return [1, 0, -1, 0];
  const ex = cx / d;
  const ey = cy / d;
  const a = (d * d + 1 - r * r) / (2 * d);
  const hSq = 1 - a * a;
  if (hSq < 0) return [NaN, NaN, NaN, NaN];
  const h = Math.sqrt(Math.max(hSq, 0));
  const mx = a * ex;
  const my = a * ey;
  const px = -ey * h;
  const py = ex * h;
  const ix1 = mx + px, iy1 = my + py;
  const ix2 = mx - px, iy2 = my - py;

  const ang1 = Math.atan2(iy1 - cy, ix1 - cx);
  const ang2 = Math.atan2(iy2 - cy, ix2 - cx);
  const angP1 = Math.atan2(y1 - cy, x1 - cx);
  const angP2 = Math.atan2(y2 - cy, x2 - cx);
  const p1ToP2 = wrapPi(angP2 - angP1);
  const i1ToP1 = wrapPi(angP1 - ang1);
  const p2ToI2 = wrapPi(ang2 - angP2);
  return i1ToP1 * p1ToP2 >= 0 && p2ToI2 * p1ToP2 >= 0 ? [ix1, iy1, ix2, iy2] : [ix2, iy2, ix1, iy1];
}

/** Unit tangent of the geodesic at p, pointing from p1 toward p2. */
export function tangentAtPoint(px: number, py: number, p1x: number, p1y: number, p2x: number, p2y: number, arc: Arc): Pt {
  if (arc.isDiameter) {
    const dx = p2x - p1x;
    const dy = p2y - p1y;
    const len = Math.hypot(dx, dy);
    return len < EPSILON ? [1, 0] : [dx / len, dy / len];
  }
  const rx = px - arc.cx;
  const ry = py - arc.cy;
  const len = Math.hypot(ry, rx);
  if (len < EPSILON) return [1, 0];
  const ntx = -ry / len;
  const nty = rx / len;
  const diff = wrapPi(Math.atan2(p2y - arc.cy, p2x - arc.cx) - Math.atan2(py - arc.cy, px - arc.cx));
  return diff >= 0 ? [ntx, nty] : [-ntx, -nty];
}

export function reflectThroughGeodesic(
  px: number, py: number, arc: Arc, p1x: number, p1y: number, p2x: number, p2y: number,
): Pt {
  if (arc.isDiameter) {
    const dx = p2x - p1x;
    const dy = p2y - p1y;
    const len = Math.hypot(dx, dy);
    if (len < EPSILON) return [px, py];
    const ux = dx / len;
    const uy = dy / len;
    const dot = px * ux + py * uy;
    return [2 * dot * ux - px, 2 * dot * uy - py];
  }
  const dx = px - arc.cx;
  const dy = py - arc.cy;
  const distSq = dx * dx + dy * dy;
  if (distSq < EPSILON * EPSILON) return [px, py];
  const scale = (arc.r * arc.r) / distSq;
  return [arc.cx + dx * scale, arc.cy + dy * scale];
}

export function hyperbolicMidpoint(x1: number, y1: number, x2: number, y2: number): Pt {
  const [qr, qi] = mobiusTransform(x2, y2, x1, y1);
  const qAbs = Math.hypot(qr, qi);
  if (qAbs < EPSILON) return [x1, y1];
  const mAbs = Math.tanh(Math.atanh(Math.min(qAbs, DISK_CLAMP)) / 2);
  return mobiusInverse((qr * mAbs) / qAbs, (qi * mAbs) / qAbs, x1, y1);
}

export function clampToDisk(x: number, y: number, maxRadius = DISK_CLAMP): Pt {
  const r = Math.hypot(x, y);
  return r >= maxRadius ? [(x * maxRadius) / r, (y * maxRadius) / r] : [x, y];
}

export function isInsideDisk(x: number, y: number, maxRadius = DISK_CLAMP): boolean {
  return x * x + y * y < maxRadius * maxRadius;
}

/** The foot of the perpendicular from p: the hyperbolic midpoint of p and its reflection (a plain projection for diameters). */
export function footOfPerpendicular(
  px: number, py: number, p1x: number, p1y: number, p2x: number, p2y: number, arc: Arc,
): Pt {
  if (arc.isDiameter) {
    const dx = p2x - p1x;
    const dy = p2y - p1y;
    const len = Math.hypot(dx, dy);
    if (len < EPSILON) return [p1x, p1y];
    const ux = dx / len;
    const uy = dy / len;
    const dot = px * ux + py * uy;
    return [dot * ux, dot * uy];
  }
  const [rx, ry] = reflectThroughGeodesic(px, py, arc, p1x, p1y, p2x, p2y);
  return hyperbolicMidpoint(px, py, rx, ry);
}

/** The point at parameter t between start and end: linear on a diameter, angular on an arc (the shorter way round). */
export function interpolateOnArc(
  t: number, startX: number, startY: number, endX: number, endY: number, arc: Arc,
): Pt {
  if (arc.isDiameter) return [startX + t * (endX - startX), startY + t * (endY - startY)];
  const startAngle = Math.atan2(startY - arc.cy, startX - arc.cx);
  const sweep = wrapPi(Math.atan2(endY - arc.cy, endX - arc.cx) - startAngle);
  const angle = startAngle + t * sweep;
  return [arc.cx + arc.r * Math.cos(angle), arc.cy + arc.r * Math.sin(angle)];
}

/**
 * The parameter of p between start and end. Unclamped on a diameter, clamped to [0, 1] on an arc,
 * exactly as the app does it.
 */
export function parameterOnArc(
  px: number, py: number, startX: number, startY: number, endX: number, endY: number, arc: Arc,
): number {
  const t = unclampedParameterOnArc(px, py, startX, startY, endX, endY, arc);
  return arc.isDiameter ? t : clamp(t, 0, 1);
}

/**
 * Like parameterOnArc, but never clamped: t < 0 is before start and t > 1 is past end. Used to test
 * whether a point lies within a ray or segment. The part of a geodesic's circle inside the disk spans
 * less than PI as seen from the circle's center, so for points in the closed disk the angles never wrap.
 */
export function unclampedParameterOnArc(
  px: number, py: number, startX: number, startY: number, endX: number, endY: number, arc: Arc,
): number {
  if (arc.isDiameter) {
    const dx = endX - startX;
    const dy = endY - startY;
    const len = dx * dx + dy * dy;
    if (len < EPSILON) return 0.5;
    return ((px - startX) * dx + (py - startY) * dy) / len;
  }
  const startAngle = Math.atan2(startY - arc.cy, startX - arc.cx);
  const sweep = wrapPi(Math.atan2(endY - arc.cy, endX - arc.cx) - startAngle);
  if (Math.abs(sweep) < EPSILON) return 0.5;
  const pSweep = wrapPi(Math.atan2(py - arc.cy, px - arc.cx) - startAngle);
  return pSweep / sweep;
}

/** The geodesic through p perpendicular to the geodesic (p1, p2, arc), as the app builds it. */
export function perpendicularGeodesic(
  px: number, py: number, p1x: number, p1y: number, p2x: number, p2y: number, arc: Arc,
): Arc {
  const [footX, footY] = footOfPerpendicular(px, py, p1x, p1y, p2x, p2y, arc);
  if (Math.hypot(px - footX, py - footY) < EPSILON) {
    const [qx, qy] = pointOnPerpendicularAt(px, py, p1x, p1y, p2x, p2y, arc);
    return geodesicArc(px, py, qx, qy);
  }
  return geodesicArc(px, py, footX, footY);
}

/**
 * A point other than p on the geodesic crossing (p1, p2, arc) at right angles at p, where p lies on it.
 * The Möbius map taking p to the origin keeps directions at p, so the perpendicular becomes the
 * diameter along the normal; a point on it maps back onto the exact perpendicular.
 */
export function pointOnPerpendicularAt(
  px: number, py: number, p1x: number, p1y: number, p2x: number, p2y: number, arc: Arc,
): Pt {
  const [tx, ty] = tangentAtPoint(px, py, p1x, p1y, p2x, p2y, arc);
  return mobiusInverse(-0.5 * ty, 0.5 * tx, px, py);
}

// --- Euclidean intersection, then the disk filter ---

export function circleCircleIntersection(c1: CircleData, c2: CircleData): Pt[] {
  const dx = c2.cx - c1.cx;
  const dy = c2.cy - c1.cy;
  const d = Math.hypot(dx, dy);
  if (d < EPSILON) return [];
  if (d > c1.r + c2.r + EPSILON) return [];
  if (d < Math.abs(c1.r - c2.r) - EPSILON) return [];
  const a = (c1.r * c1.r - c2.r * c2.r + d * d) / (2 * d);
  const hSq = c1.r * c1.r - a * a;
  if (hSq < -EPSILON) return [];
  const h = Math.sqrt(Math.max(hSq, 0));
  const mx = c1.cx + (a * dx) / d;
  const my = c1.cy + (a * dy) / d;
  if (h < EPSILON) return [[mx, my]];
  const px = (-dy * h) / d;
  const py = (dx * h) / d;
  return [[mx + px, my + py], [mx - px, my - py]];
}

export function lineCircleIntersection(
  lx1: number, ly1: number, lx2: number, ly2: number, c: CircleData,
): Pt[] {
  const dx = lx2 - lx1;
  const dy = ly2 - ly1;
  const fx = lx1 - c.cx;
  const fy = ly1 - c.cy;
  const a = dx * dx + dy * dy;
  const b = 2 * (fx * dx + fy * dy);
  const cc = fx * fx + fy * fy - c.r * c.r;
  let disc = b * b - 4 * a * cc;
  if (disc < -EPSILON) return [];
  disc = Math.max(disc, 0);
  const root = Math.sqrt(disc);
  const t1 = (-b - root) / (2 * a);
  const t2 = (-b + root) / (2 * a);
  const out: Pt[] = [[lx1 + t1 * dx, ly1 + t1 * dy]];
  if (Math.abs(t1 - t2) > EPSILON) out.push([lx1 + t2 * dx, ly1 + t2 * dy]);
  return out;
}

export function lineLineIntersection(
  x1: number, y1: number, x2: number, y2: number, x3: number, y3: number, x4: number, y4: number,
): Pt | null {
  const d1x = x2 - x1, d1y = y2 - y1;
  const d2x = x4 - x3, d2y = y4 - y3;
  const cross = d1x * d2y - d1y * d2x;
  if (Math.abs(cross) < EPSILON) return null;
  const t = ((x3 - x1) * d2y - (y3 - y1) * d2x) / cross;
  return [x1 + t * d1x, y1 + t * d1y];
}

function filterToDisk(candidates: Pt[]): Pt[] {
  const lim = (1 - 1e-7) * (1 - 1e-7);
  return candidates.filter(([x, y]) => x * x + y * y < lim);
}

function isOnGeodesic(px: number, py: number, g: GeodesicData): boolean {
  if (g.geoType === "line") return true;
  if (g.geoType === "ray") {
    if (g.isDiameter) return (g.x2 - g.x1) * (px - g.x1) + (g.y2 - g.y1) * (py - g.y1) >= -EPSILON;
    return unclampedParameterOnArc(px, py, g.x1, g.y1, g.ix2, g.iy2, g) >= -EPSILON;
  }
  const t = unclampedParameterOnArc(px, py, g.x1, g.y1, g.x2, g.y2, g);
  return t >= -EPSILON && t <= 1 + EPSILON;
}

export function geodesicGeodesicIntersection(g1: GeodesicData, g2: GeodesicData): Pt | null {
  let candidates: Pt[];
  if (g1.isDiameter && g2.isDiameter) {
    const p = lineLineIntersection(g1.x1, g1.y1, g1.x2, g1.y2, g2.x1, g2.y1, g2.x2, g2.y2);
    candidates = p ? [p] : [];
  } else if (g1.isDiameter) {
    candidates = lineCircleIntersection(g1.x1, g1.y1, g1.x2, g1.y2, g2);
  } else if (g2.isDiameter) {
    candidates = lineCircleIntersection(g2.x1, g2.y1, g2.x2, g2.y2, g1);
  } else {
    candidates = circleCircleIntersection(g1, g2);
  }
  return filterToDisk(candidates).find(([x, y]) => isOnGeodesic(x, y, g1) && isOnGeodesic(x, y, g2)) ?? null;
}

export function geodesicCircleIntersection(g: GeodesicData, c: CircleData, sign: number): Pt | null {
  const candidates = g.isDiameter
    ? lineCircleIntersection(g.x1, g.y1, g.x2, g.y2, c)
    : circleCircleIntersection(g, c);
  const onArc = filterToDisk(candidates).filter(([x, y]) => isOnGeodesic(x, y, g));
  if (onArc.length === 0) return null;
  if (onArc.length === 1) return onArc[0];
  // Both points lie on the geodesic, so a cross product is degenerate: take the dot product
  // along the chord direction, from the midpoint of the two.
  const midX = (onArc[0][0] + onArc[1][0]) / 2;
  const midY = (onArc[0][1] + onArc[1][1]) / 2;
  const dirX = g.x2 - g.x1;
  const dirY = g.y2 - g.y1;
  return onArc.find(([x, y]) => ((x - midX) * dirX + (y - midY) * dirY >= 0 ? 1 : -1) === sign) ?? onArc[0];
}

export function circleCircleIntersectionPoint(c1: CircleData, c2: CircleData, sign: number): Pt | null {
  const inDisk = filterToDisk(circleCircleIntersection(c1, c2));
  if (inDisk.length === 0) return null;
  if (inDisk.length === 1) return inDisk[0];
  const refDx = c2.cx - c1.cx;
  const refDy = c2.cy - c1.cy;
  return inDisk.find(([x, y]) => ((x - c1.cx) * refDy - (y - c1.cy) * refDx >= 0 ? 1 : -1) === sign) ?? inDisk[0];
}
