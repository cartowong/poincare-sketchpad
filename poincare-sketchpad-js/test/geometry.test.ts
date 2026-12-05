import { describe, expect, it } from "vitest";
import { computeAll, labelAnchor, recomputeFrom } from "../src/geometry";
import { parseDiagram } from "../src/parse";
import type { Computed } from "../src/types";
import { file, fp, load, obj, point } from "./helpers";

const near = (a: number | undefined, b: number, digits = 9) => expect(a).toBeCloseTo(b, digits);

describe("geodesics", () => {
  it("is a diameter through the origin, an arc orthogonal to the unit circle elsewhere", () => {
    const { computed } = load([fp(0, 0, 0), fp(1, 0.5, 0), fp(2, 0.3, 0.4), fp(3, -0.4, 0.3), obj(4, "Line", [0, 1]), obj(5, "Line", [2, 3])]);
    const dia = computed[4];
    const arc = computed[5];
    expect(dia).toMatchObject({ defined: true, kind: "geodesic", isDiameter: true });
    expect(dia.defined && dia.kind === "geodesic" && Number.isNaN(dia.cx)).toBe(true);
    if (!arc.defined || arc.kind !== "geodesic") throw new Error("arc undefined");
    expect(arc.isDiameter).toBe(false);
    near(arc.cx * arc.cx + arc.cy * arc.cy, arc.r * arc.r + 1);
  });

  it("is a diameter for two points collinear with the origin even when neither is the origin", () => {
    const { computed } = load([fp(0, 0.2, 0.2), fp(1, -0.5, -0.5), obj(2, "Segment", [0, 1])]);
    expect(computed[2]).toMatchObject({ defined: true, isDiameter: true, geoType: "segment" });
  });

  it("is undefined for coincident points, and so are its dependents", () => {
    const { computed } = load([
      fp(0, 0.3, 0.1), fp(1, 0.3, 0.1), obj(2, "Line", [0, 1]), obj(3, "Midpoint", [2, 0]),
      obj(4, "FreePointOnLine", [2], { t: 0.5 }), obj(5, "Circle", [0, 1]), obj(6, "FreePointOnCircle", [5], { theta: 0 }),
    ]);
    expect(computed.slice(2).map((c) => c.defined)).toEqual([false, false, false, false, false]);
  });

  it("keeps the type of each kind of geodesic", () => {
    const { computed } = load([fp(0, 0.1, 0.2), fp(1, 0.4, -0.3), obj(2, "Line", [0, 1]), obj(3, "Ray", [0, 1]), obj(4, "Segment", [0, 1]), obj(5, "PerpendicularLine", [0, 2])]);
    expect(computed.slice(2).map((c) => c.defined && c.kind === "geodesic" && c.geoType)).toEqual(["line", "ray", "segment", "line"]);
  });
});

describe("free points on geodesics and circles", () => {
  it("places a point on a line, a ray and a segment by its parameter", () => {
    const { computed } = load([
      fp(0, 0, 0), fp(1, 0.5, 0), obj(2, "Segment", [0, 1]), obj(3, "Ray", [0, 1]), obj(4, "Line", [0, 1]),
      obj(5, "FreePointOnSegment", [2], { t: 0.5 }), obj(6, "FreePointOnRay", [3], { t: 0.5 }), obj(7, "FreePointOnLine", [4], { t: 0.75 }),
    ]);
    expect(point(computed[5])).toEqual([0.25, 0]);
    expect(point(computed[6])).toEqual([0.5, 0]); // halfway from the endpoint to the ideal point (1, 0)
    expect(point(computed[7])).toEqual([0.5, 0]); // three quarters of the way from (-1, 0) to (1, 0)
  });

  it("is undefined on a line when it reaches the boundary, but never on a segment", () => {
    const { computed } = load([
      fp(0, 0.3, 0.1), fp(1, 0.4, -0.3), obj(2, "Line", [0, 1]), obj(3, "FreePointOnLine", [2], { t: 1 }),
      obj(4, "Segment", [0, 1]), obj(5, "FreePointOnSegment", [4], { t: 3 }),
    ]);
    expect(computed[3].defined).toBe(false);
    expect(computed[5].defined).toBe(true);
  });

  it("follows the circle by angle", () => {
    const { computed } = load([fp(0, 0, 0), fp(1, 0.5, 0), obj(2, "Circle", [0, 1]), obj(3, "FreePointOnCircle", [2], { theta: Math.PI / 2 })]);
    const [x, y] = point(computed[3])!;
    near(x, 0);
    near(y, Math.tanh(hyperbolicHalf(0.5)));
  });
});

/** Half the hyperbolic distance from the origin to a point at Euclidean radius r. */
const hyperbolicHalf = (r: number) => Math.atanh(r);

describe("circles", () => {
  it("is centred at the origin with the Euclidean radius of its radius point", () => {
    const { computed } = load([fp(0, 0, 0), fp(1, 0.5, 0), obj(2, "Circle", [0, 1])]);
    const c = computed[2];
    if (!c.defined || c.kind !== "circle") throw new Error("circle undefined");
    near(c.cx, 0);
    near(c.r, 0.5);
  });

  it("shifts its centre away from the origin when it is not centred there", () => {
    const { computed } = load([fp(0, 0.4, 0), fp(1, 0.6, 0), obj(2, "Circle", [0, 1])]);
    const c = computed[2];
    if (!c.defined || c.kind !== "circle") throw new Error("circle undefined");
    expect(c.cx).toBeGreaterThan(0);
    expect(c.cx).toBeLessThan(0.4); // the Euclidean centre is nearer the origin than the hyperbolic one
    near(c.cx + c.r, 0.6); // the radius point is on its right edge
  });
});

describe("midpoint, reflection and perpendicular", () => {
  it("takes the hyperbolic midpoint", () => {
    const { computed } = load([fp(0, -0.5, 0), fp(1, 0.5, 0), obj(2, "Midpoint", [0, 1]), fp(3, 0, 0), fp(4, 0.6, 0), obj(5, "Midpoint", [3, 4])]);
    const [x, y] = point(computed[2])!;
    near(x, 0);
    near(y, 0);
    near(point(computed[5])![0], Math.tanh(Math.atanh(0.6) / 2));
  });

  it("reflects through a diameter and through an arc", () => {
    const { computed } = load([
      fp(0, 0, 0), fp(1, 0.5, 0), obj(2, "Line", [0, 1]), fp(3, 0.3, 0.4), obj(4, "ReflectionPoint", [3, 2]),
      fp(5, 0.5, 0.5), fp(6, 0.5, -0.5), obj(7, "Line", [5, 6]), fp(8, 0.2, 0), obj(9, "ReflectionPoint", [8, 7]),
    ]);
    const [x, y] = point(computed[4])!;
    near(x, 0.3);
    near(y, -0.4);
    const [rx, ry] = point(computed[9])!;
    near(ry, 0);
    expect(rx).toBeGreaterThan(0.5); // across the arc, on the far side from the origin
  });

  it("makes a perpendicular through the foot when the point is off the parent", () => {
    const { computed } = load([fp(0, 0, 0), fp(1, 0.5, 0), obj(2, "Line", [0, 1]), fp(3, 0.3, 0.4), obj(4, "PerpendicularLine", [3, 2])]);
    const p = computed[4];
    if (!p.defined || p.kind !== "geodesic") throw new Error("perpendicular undefined");
    expect([p.x1, p.y1]).toEqual([0.3, 0.4]);
    near(p.x2, 0.3); // the foot on the x axis
    near(p.y2, 0);
  });

  it("keeps the second point distinct when the point lies on the parent", () => {
    const { computed } = load([
      fp(0, 0.5, 0.5), fp(1, 0.5, -0.5), obj(2, "Line", [0, 1]), obj(3, "FreePointOnSegment", [2], { t: 0.4 }),
      obj(4, "PerpendicularLine", [3, 2]), fp(5, 0, 0), fp(6, 0.5, 0), obj(7, "Line", [5, 6]), obj(8, "FreePointOnLine", [7], { t: 0.7 }),
      obj(9, "PerpendicularLine", [8, 7]),
    ]);
    for (const i of [4, 9]) {
      const p = computed[i];
      if (!p.defined || p.kind !== "geodesic") throw new Error(`perpendicular ${i} undefined`);
      expect(Math.hypot(p.x1 - p.x2, p.y1 - p.y2)).toBeGreaterThan(0.05);
    }
  });
});

describe("intersections", () => {
  it("meets two diameters at the origin and has no point for a diameter and itself", () => {
    const { computed } = load([
      fp(0, 0, 0), fp(1, 0.5, 0), fp(2, 0.3, 0.7), obj(3, "Line", [0, 1]), obj(4, "Line", [0, 2]),
      obj(5, "GeodesicGeodesicIntersection", [3, 4]), obj(6, "GeodesicGeodesicIntersection", [3, 3]),
    ]);
    expect(point(computed[5])).toEqual([0, 0]);
    expect(computed[6].defined).toBe(false);
  });

  it("drops an intersection outside the disk", () => {
    const { computed } = load([
      fp(0, 0.5, 0.5), fp(1, 0.5, -0.5), fp(2, 0.7, 0.6), fp(3, 0.7, -0.6),
      obj(4, "Line", [0, 1]), obj(5, "Line", [2, 3]), obj(6, "GeodesicGeodesicIntersection", [4, 5]),
    ]);
    expect(computed[6].defined).toBe(false);
  });

  it("limits a ray and a segment to their own extent on a diameter", () => {
    const { computed } = load([
      fp(0, 0.3, 0), fp(1, 0.8, 0), fp(2, 0, 0), fp(3, 0, 0.5),
      obj(4, "Ray", [0, 1]), obj(5, "Ray", [0, 2]), obj(6, "Line", [2, 3]),
      obj(7, "GeodesicGeodesicIntersection", [4, 6]), obj(8, "GeodesicGeodesicIntersection", [5, 6]),
      obj(9, "Segment", [0, 1]), obj(10, "GeodesicGeodesicIntersection", [9, 6]),
    ]);
    expect(computed[7].defined).toBe(false); // the ray points away from the origin
    expect(computed[8].defined).toBe(true);
    expect(computed[10].defined).toBe(false); // the segment stops short of the origin
  });

  it("picks the geodesic-circle point by direction along the geodesic", () => {
    const { computed } = load([
      fp(0, 0, 0), fp(1, 0.9, 0), fp(2, 0.5, 0), obj(3, "Line", [0, 1]), obj(4, "Circle", [0, 2]),
      obj(5, "GeodesicCircleIntersection", [3, 4], { sign: 1 }), obj(6, "GeodesicCircleIntersection", [3, 4], { sign: -1 }),
      obj(7, "Line", [1, 0]), obj(8, "GeodesicCircleIntersection", [7, 4], { sign: 1 }),
    ]);
    near(point(computed[5])![0], 0.5);
    near(point(computed[6])![0], -0.5);
    near(point(computed[8])![0], -0.5); // the line runs the other way
  });

  it("falls back to the first candidate when the sign matches neither, and is undefined for a miss", () => {
    const { computed } = load([
      fp(0, 0, 0), fp(1, 0.9, 0), fp(2, 0.5, 0), obj(3, "Line", [0, 1]), obj(4, "Circle", [0, 2]),
      obj(5, "GeodesicCircleIntersection", [3, 4], { sign: 0 }),
      fp(6, 0.1, 0.8), fp(7, -0.1, 0.8), obj(8, "Line", [6, 7]), obj(9, "GeodesicCircleIntersection", [8, 4], { sign: 1 }),
    ]);
    expect(computed[5].defined).toBe(true);
    expect(computed[9].defined).toBe(false);
  });

  it("picks the circle-circle point by side of the centre line", () => {
    const { computed } = load([
      fp(0, 0, 0), fp(1, 0.5, 0), fp(2, 0.4, 0), fp(3, 0.8, 0), obj(4, "Circle", [0, 1]), obj(5, "Circle", [2, 3]),
      obj(6, "CircleCircleIntersection", [4, 5], { sign: 1 }), obj(7, "CircleCircleIntersection", [4, 5], { sign: -1 }),
    ]);
    const [, up] = point(computed[7])!;
    const [, down] = point(computed[6])!;
    expect(up).toBeGreaterThan(0);
    expect(down).toBeLessThan(0);
  });

  it("is undefined for circles that do not meet, and undefined objects spread to dependents", () => {
    const { computed } = load([
      fp(0, 0, 0), fp(1, 0.2, 0), fp(2, 0.6, 0), fp(3, 0.7, 0), obj(4, "Circle", [0, 1]), obj(5, "Circle", [2, 3]),
      obj(6, "CircleCircleIntersection", [4, 5], { sign: 1 }), obj(7, "Midpoint", [6, 0]), obj(8, "Line", [7, 0]),
      obj(9, "Angle", [6, 0, 1]), obj(10, "Region", [], { pointIds: [0, 1, 6] }),
    ]);
    expect(computed.slice(6).map((c) => c.defined)).toEqual([false, false, false, false, false]);
  });
});

describe("angles and regions", () => {
  it("sweeps clockwise from the first side to the second", () => {
    const { computed } = load([fp(0, 0.5, 0), fp(1, 0, 0), fp(2, 0, 0.5), obj(3, "Angle", [0, 1, 2]), obj(4, "Angle", [2, 1, 0])]);
    const a = computed[3];
    const b = computed[4];
    if (!a.defined || a.kind !== "angle" || !b.defined || b.kind !== "angle") throw new Error("angle undefined");
    near(a.start, 0);
    near(a.sweep, -1.5 * Math.PI);
    near(b.start, Math.PI / 2);
    near(b.sweep, -Math.PI / 2);
  });

  it("needs three defined vertices for a region", () => {
    const { computed } = load([
      fp(0, 0.1, 0.1), fp(1, 0.4, 0.1), fp(2, 0.2, 0.5), obj(3, "Region", [], { pointIds: [0, 1, 2] }),
      obj(4, "Region", [], { pointIds: [0, 1] }), obj(5, "Region", [], { pointIds: [0, 1, 3] }), obj(6, "Region", [], { pointIds: [0, 1, 99] }),
    ]);
    expect(computed.slice(3).map((c) => c.defined)).toEqual([true, false, false, false]);
    expect(computed[3]).toMatchObject({ points: [[0.1, 0.1], [0.4, 0.1], [0.2, 0.5]] });
  });
});

describe("recomputation", () => {
  const diagram = parseDiagram(file([
    fp(0, 0.1, 0.2), fp(1, 0.4, -0.3), fp(2, -0.3, -0.2), obj(3, "Line", [0, 1]), obj(4, "Midpoint", [0, 1]),
    obj(5, "Segment", [4, 2]), obj(6, "FreePointOnSegment", [5], { t: 0.5 }), obj(7, "Circle", [2, 6]),
  ]));

  it("uses free values instead of the saved ones", () => {
    const moved = computeAll(diagram.objects, new Map([[0, [0.3, 0.3]]]));
    expect(point(moved[0])).toEqual([0.3, 0.3]);
    expect(moved[4]).not.toEqual(computeAll(diagram.objects)[4]);
  });

  it("recomputing from an id matches a full recomputation and leaves earlier objects alone", () => {
    const computed = computeAll(diagram.objects);
    const before: Computed[] = [...computed];
    const free = new Map([[1, [0.2, 0.5]]]);
    recomputeFrom(diagram.objects, computed, 1, free);
    expect(computed).toEqual(computeAll(diagram.objects, free));
    expect(computed[0]).toBe(before[0]);
  });

  it("moves a semi-free point's dependents with its parameter", () => {
    const computed = computeAll(diagram.objects);
    recomputeFrom(diagram.objects, computed, 6, new Map([[6, [0.9]]]));
    expect(computed[6]).toEqual(computeAll(diagram.objects, new Map([[6, [0.9]]]))[6]);
    expect(computed[7]).toEqual(computeAll(diagram.objects, new Map([[6, [0.9]]]))[7]);
  });
});

describe("label anchors", () => {
  it("anchors points, geodesics, circles, angles and regions as the app does", () => {
    const { diagram, computed } = load([
      fp(0, 0, 0), fp(1, 0.5, 0), obj(2, "Segment", [0, 1]), obj(3, "Ray", [0, 1]), obj(4, "Line", [0, 1]),
      obj(5, "Circle", [0, 1]), obj(6, "Angle", [1, 0, 1]), obj(7, "Region", [], { pointIds: [0, 1, 1] }),
    ]);
    const anchor = (i: number) => labelAnchor(computed[i], diagram.objects[i].meta)!;
    expect(anchor(1)).toEqual([0.5, 0]);
    near(anchor(2)[0], 0.25);
    near(anchor(3)[0], 0); // a ray is anchored at its endpoint by default
    near(anchor(4)[0], 0); // the middle of the line between its ideal points
    near(anchor(5)[1], 0.5); // top of the circle
    expect(anchor(6)).toEqual([0, 0]);
    near(anchor(7)[0], 1 / 3 * 1);
  });

  it("has no anchor when undefined", () => {
    const { diagram, computed } = load([fp(0, 0, 0), obj(1, "Line", [0, 0])]);
    expect(labelAnchor(computed[1], diagram.objects[1].meta)).toBeNull();
  });
});
