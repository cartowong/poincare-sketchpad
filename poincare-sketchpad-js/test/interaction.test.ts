import { beforeEach, describe, expect, it, vi } from "vitest";
import { dragValues } from "../src/drag";
import { DISK_CLAMP } from "../src/hyperbolic";
import { computeAll } from "../src/geometry";
import { attr, drag, hits, mount, pointer, px, R } from "./dom";
import { fp, load, obj } from "./helpers";

beforeEach(() => {
  document.body.replaceChildren();
  // Not every DOM implementation has pointer capture; the real one is tested in browsers.
  if (!("setPointerCapture" in Element.prototype)) {
    Object.defineProperty(Element.prototype, "setPointerCapture", { value: vi.fn(), configurable: true });
  }
});

const interactive = { width: 200, interactive: true };
const modelOf = (c: { x: number; y: number }) => Math.hypot(c.x, c.y);

describe("dragging a free point", () => {
  const scene = [fp(0, -0.5, 0), fp(1, 0.2, 0), obj(2, "Midpoint", [0, 1]), obj(3, "Segment", [0, 1])];

  it("moves the point and everything built from it, in place", () => {
    const { div, svg } = mount(scene, {}, interactive);
    const dots = () => [...svg().querySelectorAll("g[clip-path] > circle")];
    const before = dots();
    drag(hits(div)[0], ...px(-0.3, 0.4));
    expect(dots()).toEqual(before); // the same elements, updated
    expect([attr(dots()[0], "cx"), attr(dots()[0], "cy")]).toEqual(px(-0.3, 0.4).map((n) => Number(n.toFixed(2))));
    // Midpoint of (-0.3, 0.4) and (0.2, 0): checked against the library's own geometry.
    const mid = computeAll(load([fp(0, -0.3, 0.4), fp(1, 0.2, 0), obj(2, "Midpoint", [0, 1])]).diagram.objects)[2];
    if (!mid.defined || mid.kind !== "point") throw new Error("undefined");
    expect(attr(dots()[2], "cx")).toBeCloseTo(px(mid.x, mid.y)[0], 1);
    expect(svg().querySelector("g[clip-path] > path")!.getAttribute("d")!.startsWith(`M ${px(-0.3, 0.4)[0].toFixed(2)}`)).toBe(true);
  });

  it("emits change with the new model position while dragging", () => {
    const { div, changes } = mount(scene, {}, interactive);
    drag(hits(div)[0], ...px(-0.3, 0.4), true);
    pointer(hits(div)[0], "pointermove", ...px(-0.2, 0.3));
    expect(changes).toHaveLength(2);
    expect(changes[0].id).toBe(0);
    expect(changes[0].x).toBeCloseTo(-0.3, 6);
    expect(changes[1].y).toBeCloseTo(0.3, 6);
  });

  it("clamps at the disk limit and slides along it when the pointer leaves the disk", () => {
    const { div, changes } = mount(scene, {}, interactive);
    drag(hits(div)[0], 100 + 500, 100, true);
    pointer(hits(div)[0], "pointermove", 100 + 400, 100 - 400);
    const [first, second] = changes;
    expect(modelOf(first)).toBeCloseTo(DISK_CLAMP, 9);
    expect(first.y).toBeCloseTo(0, 9);
    expect(modelOf(second)).toBeCloseTo(DISK_CLAMP, 9);
    expect(second.y / second.x).toBeCloseTo(1, 6); // 45 degrees: it did not freeze
  });

  it("ignores pointer moves when no drag has started or after release, and secondary buttons", () => {
    const { div, changes } = mount(scene, {}, interactive);
    pointer(hits(div)[0], "pointermove", 10, 10);
    pointer(hits(div)[0], "pointerdown", 0, 0, { button: 2 });
    pointer(hits(div)[0], "pointermove", 10, 10);
    drag(hits(div)[0], ...px(0, 0.5));
    pointer(hits(div)[0], "pointermove", 70, 70);
    expect(changes).toHaveLength(1);
  });

  it("keeps two simultaneous pointers independent", () => {
    const { div, changes } = mount(scene, {}, interactive);
    const [a, b] = hits(div);
    pointer(a, "pointerdown", ...px(-0.5, 0), { id: 1 });
    pointer(b, "pointerdown", ...px(0.2, 0), { id: 2 });
    pointer(a, "pointerup", 0, 0, { id: 1 });
    pointer(b, "pointermove", ...px(0.3, 0.1), { id: 2 });
    pointer(b, "pointermove", ...px(0.9, 0.1), { id: 1 });
    expect(changes.map((c) => c.id)).toEqual([1]);
  });
});

describe("hit areas", () => {
  const objects = [fp(0, 0, 0), fp(1, 0.5, 0), fp(2, 0.2, 0.2), fp(3, -0.5, 0), obj(4, "Midpoint", [0, 1]), obj(5, "Segment", [0, 1]),
    obj(6, "FreePointOnSegment", [5], { t: 0.5 }), obj(7, "Segment", [0, 0]), obj(8, "FreePointOnSegment", [7], { t: 0.5 })];
  const meta = { 1: { visible: false }, 2: { isLocked: true } };

  it("has one invisible 12px grab target per visible, unlocked, defined free point, and none when static", () => {
    const { div, svg } = mount(objects, meta, interactive);
    const circles = hits(div);
    // Ids 0, 3, 6 and 8; 1 is hidden, 2 locked and 4 not free. Id 8's parent is undefined, so its target is not shown.
    expect(circles).toHaveLength(4);
    expect(circles.map((c) => c.getAttribute("display"))).toEqual([null, null, null, "none"]);
    for (const c of circles) {
      expect(c.getAttribute("r")).toBe("12");
      expect(c.getAttribute("fill")).toBe("transparent");
      expect(c.style.cursor).toBe("grab");
      expect(c.style.touchAction).toBe("none");
    }
    // touch-action is on the hit areas only, so the page still scrolls elsewhere.
    expect(svg().outerHTML.split("touch-action").length - 1).toBe(4);
    const staticSvg = mount(objects, meta, { width: 200 }).svg();
    expect(staticSvg.querySelector("circle[r='12']")).toBeNull();
  });
});

describe("dragging a point on a geodesic or circle", () => {
  const base = [fp(0, -0.5, 0.2), fp(1, 0.4, 0.3)];
  const on = (type: string, t = 0.5) => [...base, obj(2, type === "Segment" ? "Segment" : type, [0, 1]), obj(3, `FreePointOn${type}`, [2], { t })];
  const point = (computed: ReturnType<typeof computeAll>, i: number) => {
    const c = computed[i];
    if (!c.defined || c.kind !== "point") throw new Error("undefined");
    return c;
  };

  it("projects the pointer onto the parent's arc, in screen space", () => {
    const { div, svg } = mount(on("Segment"), {}, interactive);
    drag(hits(div)[2], ...px(0, 0.9)); // far from the arc: the nearest point of the arc, not the pointer
    const dot = svg().querySelectorAll("g[clip-path] > circle")[2];
    const { diagram } = load(on("Segment"));
    const g = computeAll(diagram.objects)[2];
    if (!g.defined || g.kind !== "geodesic") throw new Error("undefined");
    const [x, y] = [(attr(dot, "cx") - 100) / R, (100 - attr(dot, "cy")) / R];
    expect(Math.hypot(x - g.cx, y - g.cy)).toBeCloseTo(g.r, 3); // on the parent's Euclidean circle
    // Radial projection from the circle's centre towards the pointer.
    const k = Math.hypot(0 - g.cx, 0.9 - g.cy);
    expect(x).toBeCloseTo(g.cx + (g.r * (0 - g.cx)) / k, 2);
  });

  it("stores the app's parameter t, within the segment's and ray's range", () => {
    const seg = load(on("Segment")).diagram.objects;
    const parent = (id: number) => computeAll(seg)[seg.findIndex((o) => o.id === id)];
    const o = seg[3];
    expect(dragValues(o, parent, -5, -5)).toEqual([0]); // before the start
    expect(dragValues(o, parent, 5, 5)).toEqual([1]); // past the end
    const mid = dragValues(o, parent, 0, 0.3)![0];
    expect(mid).toBeGreaterThan(0);
    expect(mid).toBeLessThan(1);
    const g = computeAll(seg)[2];
    const p = point(computeAll(seg, new Map([[3, [mid]]])), 3);
    if (!g.defined || g.kind !== "geodesic") throw new Error("undefined");
    expect(Math.hypot(p.x - g.cx, p.y - g.cy)).toBeCloseTo(g.r, 9);
    const ray = load(on("Ray")).diagram.objects;
    const rayParent = (id: number) => computeAll(ray)[ray.findIndex((o2) => o2.id === id)];
    expect(dragValues(ray[3], rayParent, -0.9, 0.1)).toEqual([0]); // behind the ray's start
  });

  it("stops a point on a line at the near-boundary limit", () => {
    for (const geo of ["Line", "Ray"]) {
      const objects = load(on(geo)).diagram.objects;
      const parent = (id: number) => computeAll(objects)[objects.findIndex((o) => o.id === id)];
      const t = dragValues(objects[3], parent, 0.95, 0.5)![0];
      const p = point(computeAll(objects, new Map([[3, [t]]])), 3);
      expect(modelOf(p)).toBeGreaterThan(0.999999);
      expect(modelOf(p)).toBeLessThan(1);
      expect(t).toBeLessThanOrEqual(1);
    }
    const objects = load(on("Line")).diagram.objects;
    const parent = (id: number) => computeAll(objects)[objects.findIndex((o) => o.id === id)];
    const t = dragValues(objects[3], parent, -0.95, 0.35)![0];
    expect(modelOf(point(computeAll(objects, new Map([[3, [t]]])), 3))).toBeGreaterThan(0.999999);
    // A line through the centre (a diameter) too.
    const diam = load([fp(0, -0.2, 0), fp(1, 0.3, 0), obj(2, "Line", [0, 1]), obj(3, "FreePointOnLine", [2], { t: 0.5 })]).diagram.objects;
    const dp = (id: number) => computeAll(diam)[diam.findIndex((o) => o.id === id)];
    const td = dragValues(diam[3], dp, 3, 0)![0];
    expect(modelOf(point(computeAll(diam, new Map([[3, [td]]])), 3))).toBeGreaterThan(0.999999);
  });

  it("moves a point on a circle to the pointer's angle, and ignores moves if the parent is undefined", () => {
    const objects = load([fp(0, 0.1, 0), fp(1, 0.4, 0), obj(2, "Circle", [0, 1]), obj(3, "FreePointOnCircle", [2], { theta: 0 })]).diagram.objects;
    const computed = computeAll(objects);
    const c = computed[2];
    if (!c.defined || c.kind !== "circle") throw new Error("undefined");
    const parent = (id: number) => computed[objects.findIndex((o) => o.id === id)];
    const [theta] = dragValues(objects[3], parent, c.cx, c.cy + 5)!;
    expect(theta).toBeCloseTo(Math.PI / 2, 9);
    expect(dragValues(objects[3], () => ({ defined: false, kind: "circle" }), 0, 0)).toBeNull();
  });

  it("makes the dependent objects follow in the SVG and reports the semi-free point's position", () => {
    const { div, svg, changes } = mount([...on("Segment"), obj(4, "Midpoint", [0, 3])], {}, interactive);
    const dots = () => [...svg().querySelectorAll("g[clip-path] > circle")];
    const before = dots().map((d) => d.getAttribute("cx"));
    drag(hits(div)[2], ...px(0.2, 0.6));
    const after = dots().map((d) => d.getAttribute("cx"));
    expect(after[2]).not.toBe(before[2]);
    expect(after[3]).not.toBe(before[3]);
    expect(changes).toHaveLength(1);
    expect(changes[0].id).toBe(3);
    const [x, y] = [(attr(dots()[2], "cx") - 100) / R, (100 - attr(dots()[2], "cy")) / R];
    expect(changes[0].x).toBeCloseTo(x, 2);
    expect(changes[0].y).toBeCloseTo(y, 2);
  });
});

describe("reset", () => {
  it("restores the saved positions", () => {
    const { div, svg, view } = mount([fp(0, 0.2, 0.2), fp(1, 0.5, 0.5), obj(2, "Midpoint", [0, 1])], {}, interactive);
    const dot = () => svg().querySelector("g[clip-path] > circle")!;
    const saved = [attr(dot(), "cx"), attr(dot(), "cy")];
    drag(hits(div)[0], ...px(-0.5, -0.5));
    expect([attr(dot(), "cx"), attr(dot(), "cy")]).not.toEqual(saved);
    view.reset();
    expect([attr(dot(), "cx"), attr(dot(), "cy")]).toEqual(saved);
  });
});

describe("a semi-free point whose type differs from its parent's", () => {
  it.each(["Line", "Ray", "Segment"])("stays put when pressed where it is, on a %s", (parentType) => {
    for (const type of ["FreePointOnLine", "FreePointOnRay", "FreePointOnSegment"]) {
      const { diagram, computed } = load([fp(0, -0.3, 0.2), fp(1, 0.4, 0.3), obj(2, parentType, [0, 1]), obj(3, type, [2], { t: 0.4 })]);
      const at = computed[3];
      if (!at.defined || at.kind !== "point") throw new Error("undefined");
      const values = dragValues(diagram.objects[3], (id) => computed[id], at.x, at.y);
      expect(values![0], `${type} on ${parentType}`).toBeCloseTo(0.4, 9);
    }
  });
});
