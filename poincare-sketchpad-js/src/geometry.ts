import {
  EPSILON, footOfPerpendicular, geodesicArc, geodesicCircleIntersection, geodesicGeodesicIntersection,
  hyperbolicDistance, hyperbolicMidpoint, idealPoints, interpolateOnArc, isInsideDisk, perpendicularGeodesic,
  circleCircleIntersectionPoint, reflectThroughGeodesic, tangentAtPoint, clampToDisk,
} from "./hyperbolic";
import type { GeodesicData } from "./hyperbolic";
import type { Computed, FreeValues, Kind, Meta, ObjectDef, SemiFreeGeodesicType } from "./types";

export function kindOf(type: ObjectDef["type"]): Kind {
  switch (type) {
    case "Line": case "Ray": case "Segment": case "PerpendicularLine": return "geodesic";
    case "Circle": return "circle";
    case "Angle": return "angle";
    case "Region": return "region";
    default: return "point";
  }
}

const point = (x: number, y: number): Computed => ({ defined: true, kind: "point", x, y });

function geodesic(
  geoType: "line" | "ray" | "segment", x1: number, y1: number, x2: number, y2: number, arc = geodesicArc(x1, y1, x2, y2),
): Computed {
  const [ix1, iy1, ix2, iy2] = idealPoints(x1, y1, x2, y2, arc);
  return { defined: true, kind: "geodesic", geoType, x1, y1, x2, y2, ...arc, ix1, iy1, ix2, iy2 };
}

type Lookup = (id: number) => Computed | undefined;

function computeObject(o: ObjectDef, free: number[] | undefined, get: Lookup): Computed {
  const pt = (id: number) => {
    const c = get(id);
    return c?.defined && c.kind === "point" ? c : undefined;
  };
  const geo = (id: number) => {
    const c = get(id);
    return c?.defined && c.kind === "geodesic" ? c : undefined;
  };
  const circ = (id: number) => {
    const c = get(id);
    return c?.defined && c.kind === "circle" ? c : undefined;
  };
  const undef: Computed = { defined: false, kind: kindOf(o.type) };

  switch (o.type) {
    case "FreePoint":
      return point(free?.[0] ?? o.x, free?.[1] ?? o.y);
    case "FreePointOnLine":
    case "FreePointOnRay":
    case "FreePointOnSegment": {
      const g = geo(o.parent);
      if (!g) return undef;
      const t = free?.[0] ?? o.t;
      const [x, y] = interpolateOnArc(t, ...semiFreeSpan(o.type, g), g);
      return o.type === "FreePointOnSegment" || isInsideDisk(x, y) ? point(x, y) : undef;
    }
    case "FreePointOnCircle": {
      const k = circ(o.parent);
      if (!k) return undef;
      const theta = free?.[0] ?? o.theta;
      const x = k.cx + k.r * Math.cos(theta);
      const y = k.cy + k.r * Math.sin(theta);
      return isInsideDisk(x, y) ? point(x, y) : undef;
    }
    case "Midpoint": {
      const a = pt(o.parents[0]);
      const b = pt(o.parents[1]);
      return a && b ? point(...hyperbolicMidpoint(a.x, a.y, b.x, b.y)) : undef;
    }
    case "ReflectionPoint": {
      const p = pt(o.parents[0]);
      const g = geo(o.parents[1]);
      if (!p || !g) return undef;
      const [x, y] = reflectThroughGeodesic(p.x, p.y, g, g.x1, g.y1, g.x2, g.y2);
      return isInsideDisk(x, y) ? point(x, y) : undef;
    }
    case "Line":
    case "Ray":
    case "Segment": {
      const a = pt(o.parents[0]);
      const b = pt(o.parents[1]);
      if (!a || !b || Math.hypot(a.x - b.x, a.y - b.y) < EPSILON) return undef;
      return geodesic(o.type === "Line" ? "line" : o.type === "Ray" ? "ray" : "segment", a.x, a.y, b.x, b.y);
    }
    case "PerpendicularLine": {
      const p = pt(o.parents[0]);
      const g = geo(o.parents[1]);
      if (!p || !g) return undef;
      const [fx, fy] = footOfPerpendicular(p.x, p.y, g.x1, g.y1, g.x2, g.y2, g);
      if (Math.hypot(p.x - fx, p.y - fy) < EPSILON) {
        // The point is on the parent: the second defining point must differ, so step along the perpendicular.
        const arc = perpendicularGeodesic(p.x, p.y, g.x1, g.y1, g.x2, g.y2, g);
        const [tx, ty] = tangentAtPoint(p.x, p.y, g.x1, g.y1, g.x2, g.y2, g);
        const [qx, qy] = clampToDisk(p.x + 0.1 * -ty, p.y + 0.1 * tx);
        return geodesic("line", p.x, p.y, qx, qy, arc);
      }
      return geodesic("line", p.x, p.y, fx, fy);
    }
    case "Circle": {
      const a = pt(o.parents[0]);
      const b = pt(o.parents[1]);
      if (!a || !b) return undef;
      const hr = hyperbolicDistance(a.x, a.y, b.x, b.y);
      if (hr < EPSILON) return undef;
      const cNormSq = a.x * a.x + a.y * a.y;
      const t = Math.tanh(hr / 2);
      const denom = 1 - cNormSq * t * t;
      if (Math.abs(denom) < EPSILON) return undef;
      const scale = (1 - t * t) / denom;
      const r = (t * (1 - cNormSq)) / denom;
      return r <= 0 ? undef : { defined: true, kind: "circle", cx: a.x * scale, cy: a.y * scale, r };
    }
    case "Angle": {
      const a = pt(o.parents[0]);
      const v = pt(o.parents[1]);
      const e = pt(o.parents[2]);
      if (!a || !v || !e) return undef;
      const ta = tangentAtPoint(v.x, v.y, v.x, v.y, a.x, a.y, geodesicArc(v.x, v.y, a.x, a.y));
      const tc = tangentAtPoint(v.x, v.y, v.x, v.y, e.x, e.y, geodesicArc(v.x, v.y, e.x, e.y));
      const start = Math.atan2(ta[1], ta[0]);
      let sweep = Math.atan2(tc[1], tc[0]) - start;
      while (sweep >= 0) sweep -= 2 * Math.PI;
      while (sweep < -2 * Math.PI) sweep += 2 * Math.PI;
      return { defined: true, kind: "angle", vx: v.x, vy: v.y, start, sweep };
    }
    case "Region": {
      const points: [number, number][] = [];
      for (const id of o.pointIds) {
        const p = pt(id);
        if (!p) return undef;
        points.push([p.x, p.y]);
      }
      return points.length >= 3 ? { defined: true, kind: "region", points } : undef;
    }
    case "GeodesicGeodesicIntersection": {
      const g1 = geo(o.parents[0]);
      const g2 = geo(o.parents[1]);
      const p = g1 && g2 && geodesicGeodesicIntersection(g1, g2);
      return p ? point(p[0], p[1]) : undef;
    }
    case "GeodesicCircleIntersection": {
      const g = geo(o.parents[0]);
      const k = circ(o.parents[1]);
      const p = g && k && geodesicCircleIntersection(g, k, o.sign);
      return p ? point(p[0], p[1]) : undef;
    }
    case "CircleCircleIntersection": {
      const k1 = circ(o.parents[0]);
      const k2 = circ(o.parents[1]);
      const p = k1 && k2 && circleCircleIntersectionPoint(k1, k2, o.sign);
      return p ? point(p[0], p[1]) : undef;
    }
  }
}

/**
 * Computes every object from the free data, in ascending id order.
 * `free` holds the current values; objects missing from it use their saved values.
 */
export function computeAll(objects: ObjectDef[], free?: FreeValues): Computed[] {
  const byId = new Map<number, Computed>();
  return objects.map((o) => {
    const c = computeObject(o, free?.get(o.id), (id) => byId.get(id));
    byId.set(o.id, c);
    return c;
  });
}

/**
 * Recomputes, in place, the objects with an id of at least `fromId` (a dragged point and everything after it,
 * like the app's propagateFrom). `computed` must be the result of computeAll for the same `objects`.
 */
export function recomputeFrom(objects: ObjectDef[], computed: Computed[], fromId: number, free?: FreeValues): void {
  const byId = new Map<number, Computed>();
  objects.forEach((o, i) => byId.set(o.id, computed[i]));
  objects.forEach((o, i) => {
    if (o.id < fromId) return;
    computed[i] = computeObject(o, free?.get(o.id), (id) => byId.get(id));
    byId.set(o.id, computed[i]);
  });
}

/** Where an object's label is anchored, in model coordinates (the app's getObjectAnchor). */
export function labelAnchor(c: Computed, meta: Meta): [number, number] | null {
  if (!c.defined) return null;
  switch (c.kind) {
    case "point": return [c.x, c.y];
    case "geodesic": {
      const t = meta.labelAnchorT ?? (c.geoType === "ray" ? 0 : 0.5);
      return c.geoType === "line"
        ? interpolateOnArc(t, c.ix1, c.iy1, c.ix2, c.iy2, c)
        : c.geoType === "ray"
          ? interpolateOnArc(t, c.x1, c.y1, c.ix2, c.iy2, c)
          : interpolateOnArc(t, c.x1, c.y1, c.x2, c.y2, c);
    }
    case "circle": {
      const a = meta.labelAnchorAngle ?? Math.PI / 2;
      return [c.cx + c.r * Math.cos(a), c.cy + c.r * Math.sin(a)];
    }
    case "angle": return [c.vx, c.vy];
    case "region": {
      let x = 0;
      let y = 0;
      for (const p of c.points) { x += p[0]; y += p[1]; }
      return [x / c.points.length, y / c.points.length];
    }
  }
}

type Span = [number, number, number, number];

/** The two ends of the part of a geodesic that is drawn. */
export function geodesicSpan(g: GeodesicData): Span {
  return g.geoType === "line" ? [g.ix1, g.iy1, g.ix2, g.iy2]
    : g.geoType === "ray" ? [g.x1, g.y1, g.ix2, g.iy2]
      : [g.x1, g.y1, g.x2, g.y2];
}

/**
 * The ends that a semi-free point's `t` runs between. As in the app, they follow the point's own type, not the
 * parent's: a construction applied to another kind of geodesic can pair, say, a FreePointOnLine with a Segment.
 */
export function semiFreeSpan(type: SemiFreeGeodesicType, g: GeodesicData): Span {
  return type === "FreePointOnLine" ? [g.ix1, g.iy1, g.ix2, g.iy2]
    : type === "FreePointOnRay" ? [g.x1, g.y1, g.ix2, g.iy2]
      : [g.x1, g.y1, g.x2, g.y2];
}
