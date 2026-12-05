import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { computeAll } from "../src/geometry";
import { geodesicArc } from "../src/hyperbolic";
import { fp, load, obj } from "./helpers";
import { attr, mount, px, R } from "./dom";

const svgOf = (objects: ReturnType<typeof fp>[], meta: Record<string, Record<string, unknown>> = {}, opts = {}) =>
  mount(objects, meta, { width: 200, ...opts }).svg();

type P = [number, number];

/** Reads absolute M/L/A/Z path data into the arcs and lines it draws. */
function parsePath(d: string) {
  const tokens = d.match(/[MLAZ]|-?\d+(\.\d+)?/g)!;
  const out: { cmd: string; args: number[] }[] = [];
  const n = { M: 2, L: 2, A: 7, Z: 0 } as Record<string, number>;
  for (let i = 0; i < tokens.length;) {
    const cmd = tokens[i++];
    out.push({ cmd, args: tokens.slice(i, i + n[cmd]).map(Number) });
    i += n[cmd];
  }
  return out;
}

/**
 * The points an SVG arc from `from` to `to` passes through, found by the SVG rules: of the two circles of
 * radius r through both ends, take the one for which going from `from` to `to` in the sweep direction
 * (sweep-flag 1 = increasing screen angle, i.e. clockwise on screen) is a large arc exactly when large-arc is 1.
 */
function arcPoints(from: P, [r, , , large, sweep, x, y]: number[]): { center: P; points: P[] } {
  const mid: P = [(from[0] + x) / 2, (from[1] + y) / 2];
  const dx = x - from[0];
  const dy = y - from[1];
  const d = Math.hypot(dx, dy);
  const h = Math.sqrt(Math.max(r * r - (d * d) / 4, 0));
  for (const s of [1, -1]) {
    const c: P = [mid[0] - (s * h * dy) / d, mid[1] + (s * h * dx) / d];
    const a1 = Math.atan2(from[1] - c[1], from[0] - c[0]);
    const a2 = Math.atan2(y - c[1], x - c[0]);
    let delta = sweep ? a2 - a1 : a1 - a2;
    while (delta < 0) delta += 2 * Math.PI;
    if ((delta > Math.PI) !== (large === 1)) continue;
    const points: P[] = [];
    for (let i = 0; i <= 20; i++) {
      const a = a1 + (sweep ? 1 : -1) * (delta * i) / 20;
      points.push([c[0] + r * Math.cos(a), c[1] + r * Math.sin(a)]);
    }
    return { center: c, points };
  }
  throw new Error("no arc");
}

const near = (a: number, b: number, tol = 0.02) => expect(Math.abs(a - b)).toBeLessThan(tol);
const dist = (a: P, b: P) => Math.hypot(a[0] - b[0], a[1] - b[1]);

describe("structure", () => {
  const a = fp(0, -0.5, 0.2);
  const b = fp(1, 0.4, 0.3);
  const c = fp(2, 0.1, -0.6);
  const all = [
    a, b, c, obj(3, "Segment", [0, 1]), obj(4, "Circle", [0, 1]), obj(5, "Angle", [0, 2, 1]),
    obj(6, "Region", [], { pointIds: [0, 1, 2] }),
  ];

  it("draws the disk with a role, a title, a clip path, and passes in order, labels unclipped", () => {
    const svg = svgOf(all, { 0: { label: "A", labelVisible: true } }, { alt: "Hello", grid: true, background: "#eee" });
    expect(svg.getAttribute("role")).toBe("img");
    expect(svg.querySelector("title")!.textContent).toBe("Hello");
    const clipped = svg.querySelector("g[clip-path]")!;
    const id = clipped.getAttribute("clip-path")!.slice(5, -1);
    const clipCircle = svg.querySelector(`clipPath[id='${id}'] circle`)!;
    expect([attr(clipCircle, "cx"), attr(clipCircle, "cy"), attr(clipCircle, "r")]).toEqual([100, 100, 96]);
    // Grid first, then regions, angles, geodesics and circles, points.
    const kinds = [...clipped.children].map((e) => `${e.tagName}${e.getAttribute("fill-opacity") ?? ""}`);
    expect(kinds).toEqual(["g", "path0.3", "path0.3", "path", "circle", "circle", "circle", "circle"]);
    expect([...clipped.children][2].getAttribute("stroke-opacity")).toBe("0.7"); // the angle
    const text = svg.querySelector("text")!;
    expect(clipped.contains(text)).toBe(false);
    expect(attr(svg.querySelector("circle[fill='#eee']"), "r")).toBe(96);
  });

  it("gives every diagram its own clip id", () => {
    const ids = [svgOf(all), svgOf(all)].map((s) => s.querySelector("clipPath")!.id);
    expect(ids[0]).not.toBe(ids[1]);
  });

  it("draws the app's grid: concentric circles at whole hyperbolic distances and six diameters", () => {
    const grid = svgOf(all, {}, { grid: true }).querySelector("g[clip-path] > g")!;
    const circles = [...grid.querySelectorAll("circle")].map((e) => attr(e, "r"));
    expect(circles[0]).toBeCloseTo(96 * Math.tanh(0.5), 1);
    expect(circles[1]).toBeCloseTo(96 * Math.tanh(1), 1);
    expect(circles.length).toBeGreaterThan(30);
    expect(grid.querySelectorAll("line")).toHaveLength(6);
    expect(grid.getAttribute("stroke")).toBe("#d9d9d9");
    expect(grid.getAttribute("stroke-width")).toBe("0.5");
  });

  it("skips hidden, locked and undefined objects, and invisible labels", () => {
    const svg = svgOf(
      [a, b, c, obj(3, "Segment", [0, 0]), obj(4, "Segment", [0, 1])],
      { 0: { visible: false }, 1: { isLocked: true }, 2: { label: "C", labelVisible: false } },
    );
    // A hidden or locked parent is still computed, so the second segment is drawn; the first has coincident ends.
    const paths = svg.querySelectorAll("path");
    expect(paths).toHaveLength(2);
    expect([...paths].map((p) => p.getAttribute("display"))).toEqual(["none", null]);
    expect(svg.querySelectorAll("g[clip-path] > circle")).toHaveLength(1);
    expect(svg.querySelector("text")).toBeNull();
  });

  it("renders no NaN for the demo diagram, with every pass present", () => {
    const text = readFileSync(join(dirname(fileURLToPath(import.meta.url)), "..", "fixtures", "demo.json"), "utf8");
    const { div } = mount(JSON.parse(text).objects, JSON.parse(text).metadata, { width: 500, grid: true });
    const html = div.innerHTML;
    expect(html).not.toMatch(/NaN|undefined|Infinity/);
    expect(div.querySelectorAll("path").length).toBeGreaterThan(5);
    expect(div.querySelectorAll("g[clip-path] > circle").length).toBeGreaterThan(3);
  });
});

describe("constant pixel sizes", () => {
  const objects = [fp(0, 0.5, 0), fp(1, 0, 0.5), obj(2, "Segment", [0, 1]), obj(3, "Angle", [0, 1, 0])];
  const meta = { 0: { size: "large", label: "A", labelVisible: true }, 2: { strokeThickness: "thick", strokeStyle: "dashed", color: "red" } };

  it("keeps radii, stroke widths, dashes and the label offset fixed while positions scale", () => {
    const [small, big] = [200, 400].map((width) => mount(objects, meta, { width }).svg());
    for (const svg of [small, big]) {
      expect(svg.querySelector("g[clip-path] > circle")!.getAttribute("r")).toBe("6");
      const seg = svg.querySelector("path[stroke='#F44336']")!;
      expect(seg.getAttribute("stroke-width")).toBe("3");
      expect(seg.getAttribute("stroke-dasharray")).toBe("6 4");
      expect(svg.querySelector("text")!.getAttribute("font-size")).toBe("12");
    }
    const at = (svg: SVGSVGElement) => attr(svg.querySelector("g[clip-path] > circle"), "cx");
    expect(at(small)).toBe(148);
    expect(at(big)).toBe(296);
    const label = (svg: SVGSVGElement) => [attr(svg.querySelector("text"), "x") - at(svg), attr(svg.querySelector("text"), "y")];
    expect(label(small)).toEqual([10, 100 - 10]);
    expect(label(big)[0]).toBe(10); // raw screen offset, not scaled
    expect(label(big)[1]).toBe(200 - 10);
  });

  it("uses the app's colours and per-category defaults", () => {
    const objects = [fp(0, 0, 0), fp(1, 0.5, 0), fp(2, 0, 0.5), obj(3, "Region", [], { pointIds: [0, 1, 2] }), obj(4, "Segment", [0, 1])];
    const svg = svgOf(objects, { 0: {}, 3: {}, 4: {} }); // entries exist, colours are null: the category defaults
    const [region, seg] = svg.querySelectorAll("path");
    expect(region.getAttribute("fill")).toBe("#FFEB3B");
    expect([seg.getAttribute("stroke"), seg.getAttribute("stroke-width"), seg.getAttribute("stroke-dasharray")]).toEqual(["#000000", "2", null]);
    expect(svg.querySelector("g[clip-path] > circle")!.getAttribute("r")).toBe("4");
    // With no metadata entry at all, every type is black.
    expect(svgOf(objects).querySelector("path")!.getAttribute("fill")).toBe("#000000");
  });
});

describe("geodesics", () => {
  const A: P = [-0.3, 0.2];
  const B: P = [0.4, 0.35];
  const objects = [fp(0, ...A), fp(1, ...B), obj(2, "Segment", [0, 1]), obj(3, "Line", [0, 1]), obj(4, "Ray", [0, 1])];

  /** Checks the path is the arc of the orthogonal circle inside the disk, from `from` to `to` (model coordinates). */
  function expectArcInDisk(d: string, from: P, to: P, through: [P, P] = [from, to]) {
    const [move, arc] = parsePath(d);
    const start: P = [move.args[0], move.args[1]];
    near(dist(start, px(...from)), 0);
    near(dist([arc.args[5], arc.args[6]], px(...to)), 0);
    const { center, points } = arcPoints(start, arc.args);
    const g = geodesicArc(...through[0], ...through[1]);
    near(dist(center, px(g.cx, g.cy)), 0);
    near(arc.args[0], g.r * R);
    // Orthogonal to the boundary: the circle meets the disk's edge at right angles.
    near(dist(center, [100, 100]) ** 2, R ** 2 + arc.args[0] ** 2, 2);
    for (const p of points) expect(dist(p, [100, 100])).toBeLessThanOrEqual(R + 0.05);
    const m = points[10];
    expect(dist(m, [100, 100])).toBeLessThan(R);
  }

  it("draws a segment as the arc inside the disk between its two points", () => {
    const svg = svgOf(objects);
    expectArcInDisk(svg.querySelectorAll("g[clip-path] > path")[0].getAttribute("d")!, A, B);
  });

  it("draws lines to the ideal endpoints and rays from the point to one, with no arrowheads", () => {
    const { computed } = load(objects);
    const line = computed[3];
    const ray = computed[4];
    if (!line.defined || line.kind !== "geodesic" || !ray.defined || ray.kind !== "geodesic") throw new Error("undefined");
    const paths = [...svgOf(objects).querySelectorAll("g[clip-path] > path")];
    expectArcInDisk(paths[1].getAttribute("d")!, [line.ix1, line.iy1], [line.ix2, line.iy2], [A, B]);
    expectArcInDisk(paths[2].getAttribute("d")!, A, [ray.ix2, ray.iy2], [A, B]);
    expect(svgOf(objects).querySelectorAll("polygon, marker")).toHaveLength(0);
  });

  it("draws the arc the right way round whichever way the points are ordered", () => {
    const flipped = [fp(0, ...B), fp(1, ...A), obj(2, "Segment", [0, 1])];
    expectArcInDisk(svgOf(flipped).querySelector("g[clip-path] > path")!.getAttribute("d")!, B, A);
  });

  it("draws a diameter as a straight line, and does not draw coincident points", () => {
    const svg = svgOf([fp(0, -0.3, 0), fp(1, 0.4, 0), fp(2, 0.4, 0), obj(3, "Segment", [0, 1]), obj(4, "Segment", [1, 2])]);
    const paths = svg.querySelectorAll("g[clip-path] > path");
    expect(paths[0].getAttribute("d")).toBe("M 71.20 100.00 L 138.40 100.00");
    expect(paths[1].getAttribute("display")).toBe("none");
  });

  it("draws a hyperbolic circle as its Euclidean circle", () => {
    const [c] = computeAll(load([fp(0, 0.3, 0), fp(1, 0.6, 0), obj(2, "Circle", [0, 1])]).diagram.objects).slice(2);
    if (!c.defined || c.kind !== "circle") throw new Error("undefined");
    const el = svgOf([fp(0, 0.3, 0), fp(1, 0.6, 0), obj(2, "Circle", [0, 1])]).querySelectorAll("g[clip-path] > circle")[0];
    expect([attr(el, "cx"), attr(el, "cy"), attr(el, "r")].map(Math.round)).toEqual(
      [px(c.cx, c.cy)[0], px(c.cx, c.cy)[1], c.r * R].map(Math.round));
  });
});

describe("regions", () => {
  it("draws each edge as the geodesic arc between its vertices", () => {
    const V: P[] = [[-0.5, -0.3], [0.6, -0.2], [0.1, 0.7]];
    const svg = svgOf([...V.map((v, i) => fp(i, ...v)), obj(3, "Region", [], { pointIds: [0, 1, 2] })]);
    const path = svg.querySelector("g[clip-path] > path")!;
    expect(path.getAttribute("fill")).toBe("#000000");
    expect(path.getAttribute("fill-opacity")).toBe("0.3");
    expect(path.getAttribute("stroke")).toBe("none");
    const cmds = parsePath(path.getAttribute("d")!);
    expect(cmds.map((c) => c.cmd).join("")).toBe("MAAAZ");
    let cur: P = [cmds[0].args[0], cmds[0].args[1]];
    V.forEach((from, i) => {
      const to = V[(i + 1) % 3];
      const arc = cmds[i + 1].args;
      const { center, points } = arcPoints(cur, arc);
      const g = geodesicArc(...from, ...to);
      near(dist(center, px(g.cx, g.cy)), 0); // on the orthogonal circle, not the mirrored one
      expect(dist(points[10], [100, 100])).toBeLessThan(R);
      cur = [arc[5], arc[6]];
    });
  });

  it("draws an edge through the centre as a straight line", () => {
    const svg = svgOf([fp(0, -0.5, 0), fp(1, 0.5, 0), fp(2, 0, 0.5), obj(3, "Region", [], { pointIds: [0, 1, 2] })]);
    expect(parsePath(svg.querySelector("g[clip-path] > path")!.getAttribute("d")!).map((c) => c.cmd).join("")).toBe("MLAAZ");
  });
});

describe("angles", () => {
  /** Model-space bearing of a pixel from the vertex pixel (y up). */
  const bearing = (p: P, v: P) => Math.atan2(v[1] - p[1], p[0] - v[0]);
  const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

  function sector(objects: ReturnType<typeof fp>[], vertex: P, size = 25) {
    const d = svgOf(objects).querySelector("g[clip-path] > path[stroke-opacity]")!.getAttribute("d")!;
    const cmds = parsePath(d);
    const v = px(...vertex);
    expect(cmds.map((c) => c.cmd).join("")).toBe("MLAAZ");
    let cur: P = [cmds[1].args[0], cmds[1].args[1]];
    const points: P[] = [cur];
    for (const arc of cmds.slice(2, 4)) {
      const a = arcPoints(cur, arc.args);
      near(dist(a.center, v), 0);
      expect(arc.args[0]).toBe(size);
      points.push(...a.points);
      cur = [arc.args[5], arc.args[6]];
    }
    return { points, v };
  }

  /** The bearings of the samples, and the total signed turn from the first to the last (steps must all be clockwise). */
  function turn(points: P[], v: P): { first: number; total: number } {
    const angles = points.map((p) => bearing(p, v));
    let total = 0;
    for (let i = 1; i < angles.length; i++) {
      const step = wrap(angles[i] - angles[i - 1]);
      expect(step).toBeLessThanOrEqual(1e-6);
      total += step;
    }
    return { first: angles[0], total };
  }

  it("is a clockwise sector centred on the vertex between the two tangent directions", () => {
    // Vertex at the centre, sides along +x and +y: clockwise from +x to +y is the 270 degree sweep through -y and -x.
    const { points, v } = sector([fp(0, 0.5, 0), fp(1, 0, 0), fp(2, 0, 0.5), obj(3, "Angle", [0, 1, 2])], [0, 0]);
    for (const p of points) near(dist(p, v), 25, 0.05);
    const { first, total } = turn(points, v);
    near(first, 0, 1e-3);
    near(total, -1.5 * Math.PI, 1e-3);
  });

  it("follows the computed start and sweep for an off-centre vertex with curved sides", () => {
    const objects = [fp(0, 0.6, 0.1), fp(1, 0.2, -0.3), fp(2, -0.1, 0.5), obj(3, "Angle", [0, 1, 2])];
    const c = computeAll(load(objects).diagram.objects)[3];
    if (!c.defined || c.kind !== "angle") throw new Error("undefined");
    const { points, v } = sector(objects, [0.2, -0.3], 25);
    for (const p of points) near(dist(p, v), 25, 0.05);
    const { first, total } = turn(points, v);
    near(wrap(first - c.start), 0, 1e-3);
    near(total, c.sweep, 1e-3);
  });

  it("uses the arc radius of the angle's size", () => {
    const { points, v } = sector(
      [fp(0, 0.5, 0), fp(1, 0, 0), fp(2, 0, 0.5), obj(3, "Angle", [0, 1, 2])].map((o) => o), [0, 0], 25);
    near(dist(points[3], v), 25, 0.05);
    const small = svgOf([fp(0, 0.5, 0), fp(1, 0, 0), fp(2, 0, 0.5), obj(3, "Angle", [0, 1, 2])], { 3: { size: "small" } });
    expect(parsePath(small.querySelector("g[clip-path] > path[stroke-opacity]")!.getAttribute("d")!)[2].args[0]).toBe(20);
  });
});
