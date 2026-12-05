import { clampToDisk, interpolateOnArc, isInsideDisk, parameterOnArc } from "./hyperbolic";
import { semiFreeSpan } from "./geometry";
import type { Computed, ObjectDef } from "./types";

const clamp = (v: number, lo: number, hi: number) => Math.min(Math.max(v, lo), hi);

/**
 * The new free values for a draggable point moved towards the model position (mx, my), or null if the move
 * must be ignored. Free points are clamped to the disk limit; points on a geodesic or circle are projected onto
 * their parent, as the app does (`updateParameterFromPosition`), and kept inside the disk limit.
 * `parent` returns the computed parent.
 */
export function dragValues(
  o: ObjectDef, parent: (id: number) => Computed | undefined, mx: number, my: number,
): number[] | null {
  switch (o.type) {
    case "FreePoint":
      return clampToDisk(mx, my);
    case "FreePointOnLine":
    case "FreePointOnRay":
    case "FreePointOnSegment": {
      const g = parent(o.parent);
      if (!g?.defined || g.kind !== "geodesic") return null;
      const [x1, y1, x2, y2] = semiFreeSpan(o.type, g);
      const t = clamp(parameterOnArc(mx, my, x1, y1, x2, y2, g), 0, 1);
      const [x, y] = interpolateOnArc(t, x1, y1, x2, y2, g);
      if (o.type === "FreePointOnSegment" || isInsideDisk(x, y)) return [t];
      // Past the near-boundary limit: stop where the geodesic reaches it. The valid parameters form an interval
      // around a point known to be inside: the start of a ray, the point of a line nearest the origin.
      let inside = 0;
      if (o.type === "FreePointOnLine") {
        const k = 1 - g.r / Math.hypot(g.cx, g.cy);
        const [nx, ny] = g.isDiameter ? [0, 0] : [g.cx * k, g.cy * k];
        inside = parameterOnArc(nx, ny, x1, y1, x2, y2, g);
      }
      let outside = t;
      for (let i = 0; i < 50; i++) {
        const mid = (inside + outside) / 2;
        if (isInsideDisk(...interpolateOnArc(mid, x1, y1, x2, y2, g))) inside = mid;
        else outside = mid;
      }
      return [inside];
    }
    case "FreePointOnCircle": {
      const c = parent(o.parent);
      if (!c?.defined || c.kind !== "circle") return null;
      const theta = Math.atan2(my - c.cy, mx - c.cx);
      return isInsideDisk(c.cx + c.r * Math.cos(theta), c.cy + c.r * Math.sin(theta)) ? [theta] : null;
    }
    default:
      return null;
  }
}
