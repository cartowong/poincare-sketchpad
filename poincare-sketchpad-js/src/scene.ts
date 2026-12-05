import type { View } from "./frame";
import { geodesicSpan, kindOf, labelAnchor } from "./geometry";
import { geodesicArc, type Arc } from "./hyperbolic";
import type { Computed, Diagram, Meta, ObjectDef, Options } from "./types";

const SVG_NS = "http://www.w3.org/2000/svg";
// Values of the app's export (model/StyleUtils.kt, export/ExportRenderer.kt).
const COLORS = {
  black: "#000000", brown: "#795548", green: "#4CAF50", purple: "#9C27B0", red: "#F44336", yellow: "#FFEB3B",
};
const POINT_RADIUS = { small: 3, medium: 4, large: 6 };
const ANGLE_RADIUS = { small: 20, medium: 25, large: 30 };
const STROKE_WIDTH = { thin: 1, normal: 2, thick: 3 };
const FONT_SIZE = 12;
const GRID_COLOR = "#d9d9d9";
/** The app draws no boundary stroke (white disk on grey); a page needs one to show where the disk ends. */
const BOUNDARY_COLOR = "#808080";
export const HIT_RADIUS = 12;

const f = (n: number) => n.toFixed(2);
let clipCounter = 0;

function el<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number> = {}) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const k in attrs) node.setAttribute(k, String(attrs[k]));
  return node;
}

export const isDraggable = (o: ObjectDef): boolean =>
  (o.type === "FreePoint" || o.type.startsWith("FreePointOn")) && o.meta.visible && !o.meta.isLocked;

export interface Scene {
  svg: SVGSVGElement;
  /** Moves the elements to match freshly computed geometry. */
  update(computed: Computed[]): void;
  /** Invisible grab targets, by object id (only when interactive). */
  hits: Map<number, SVGCircleElement>;
}

type Updater = (c: Computed) => void;

function show(node: Element, visible: boolean) {
  if (visible) node.removeAttribute("display");
  else node.setAttribute("display", "none");
}

function strokeAttrs(meta: Meta) {
  const a: Record<string, string | number> = {
    stroke: COLORS[meta.color], "stroke-width": STROKE_WIDTH[meta.strokeThickness], fill: "none",
  };
  if (meta.strokeStyle === "dashed") a["stroke-dasharray"] = "6 4";
  return a;
}

/**
 * SVG arc of a circle on screen, from `start` through `sweep` radians (model angles, y up). On screen a
 * positive (counter-clockwise) sweep is SVG sweep-flag 0 and a negative one is 1.
 */
function arcPath(cx: number, cy: number, r: number, start: number, sweep: number): string {
  const end = start + sweep;
  return `A ${f(r)} ${f(r)} 0 ${Math.abs(sweep) > Math.PI ? 1 : 0} ${sweep < 0 ? 1 : 0} ` +
    `${f(cx + r * Math.cos(end))} ${f(cy - r * Math.sin(end))}`;
}

/** The geodesic from model point a to model point b: the shorter way round its Euclidean circle, or a line. */
function geodesicTo(view: View, g: Arc, ax: number, ay: number, bx: number, by: number): string {
  const end = `${f(view.tx(bx))} ${f(view.ty(by))}`;
  if (g.isDiameter) return `L ${end}`;
  const d = Math.atan2(by - g.cy, bx - g.cx) - Math.atan2(ay - g.cy, ax - g.cx);
  const sweep = Math.atan2(Math.sin(d), Math.cos(d));
  const r = f(g.r * view.radius);
  return `A ${r} ${r} 0 0 ${sweep < 0 ? 1 : 0} ${end}`;
}

const moveTo = (view: View, x: number, y: number) => `M ${f(view.tx(x))} ${f(view.ty(y))}`;

function buildGrid(view: View): SVGGElement {
  const g = el("g", { fill: "none", stroke: GRID_COLOR, "stroke-width": 0.5 });
  const c = view.side / 2;
  // Circles at whole hyperbolic distances from the centre, then 6 diameters 30 degrees apart.
  for (let n = 1; ; n++) {
    const r = Math.tanh(n / 2);
    if (r >= 1) break;
    g.append(el("circle", { cx: c, cy: c, r: f(r * view.radius) }));
  }
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 6;
    g.append(el("line", {
      x1: f(view.tx(Math.cos(a))), y1: f(view.ty(Math.sin(a))), x2: f(view.tx(-Math.cos(a))), y2: f(view.ty(-Math.sin(a))),
    }));
  }
  return g;
}

function regionNode(o: ObjectDef, view: View): [Element, Updater] {
  const node = el("path", { fill: COLORS[o.meta.color], "fill-opacity": 0.3, stroke: "none" });
  return [node, (c) => {
    const ok = c.defined && c.kind === "region";
    show(node, ok);
    if (!ok || c.kind !== "region") return;
    const n = c.points.length;
    // Each edge is a geodesic arc from one vertex to the next.
    const edges = c.points.map(([x, y], i) => {
      const [nx, ny] = c.points[(i + 1) % n];
      return geodesicTo(view, geodesicArc(x, y, nx, ny), x, y, nx, ny);
    });
    node.setAttribute("d", `${moveTo(view, c.points[0][0], c.points[0][1])} ${edges.join(" ")} Z`);
  }];
}

function angleNode(o: ObjectDef, view: View): [Element, Updater] {
  const color = COLORS[o.meta.color];
  const r = ANGLE_RADIUS[o.meta.size];
  const node = el("path", {
    fill: color, "fill-opacity": 0.3, stroke: color, "stroke-opacity": 0.7, "stroke-width": 1,
  });
  return [node, (c) => {
    show(node, c.defined);
    if (!c.defined || c.kind !== "angle") return;
    const cx = view.tx(c.vx);
    const cy = view.ty(c.vy);
    // Two half arcs, so a full 360 degree sweep still draws.
    const half = c.sweep / 2;
    node.setAttribute("d",
      `M ${f(cx)} ${f(cy)} L ${f(cx + r * Math.cos(c.start))} ${f(cy - r * Math.sin(c.start))} ` +
      `${arcPath(cx, cy, r, c.start, half)} ${arcPath(cx, cy, r, c.start + half, half)} Z`);
  }];
}

function geodesicNode(o: ObjectDef, view: View): [Element, Updater] {
  const node = el("path", strokeAttrs(o.meta));
  return [node, (c) => {
    show(node, c.defined);
    if (!c.defined || c.kind !== "geodesic") return;
    const [x1, y1, x2, y2] = geodesicSpan(c);
    node.setAttribute("d", `${moveTo(view, x1, y1)} ${geodesicTo(view, c, x1, y1, x2, y2)}`);
  }];
}

function circleNode(o: ObjectDef, view: View): [Element, Updater] {
  const node = el("circle", strokeAttrs(o.meta));
  return [node, (c) => {
    show(node, c.defined);
    if (!c.defined || c.kind !== "circle") return;
    node.setAttribute("cx", f(view.tx(c.cx)));
    node.setAttribute("cy", f(view.ty(c.cy)));
    node.setAttribute("r", f(c.r * view.radius));
  }];
}

/** Builds the SVG for a diagram at a given view. Call `update` to fill in (and later move) the geometry. */
export function buildScene(diagram: Diagram, view: View, opts: Options): Scene {
  const svg = el("svg", {
    xmlns: SVG_NS, width: view.side, height: view.side, viewBox: `0 0 ${view.side} ${view.side}`, role: "img",
  });
  svg.style.display = "block";
  if (opts.alt) {
    const title = el("title");
    title.textContent = opts.alt;
    svg.append(title);
  }
  const clipId = `poincare-disk-${++clipCounter}`;
  const disk = { cx: f(view.side / 2), cy: f(view.side / 2), r: f(view.radius) };
  const clip = el("clipPath", { id: clipId });
  clip.append(el("circle", disk));
  const defs = el("defs");
  defs.append(clip);
  svg.append(defs);
  if (opts.background) svg.append(el("circle", { ...disk, fill: opts.background }));

  const clipped = el("g", { "clip-path": `url(#${clipId})` });
  svg.append(clipped);
  if (opts.grid) clipped.append(buildGrid(view));
  svg.append(el("circle", { ...disk, fill: "none", stroke: BOUNDARY_COLOR, "stroke-width": 1 }));

  const shown = diagram.objects.map((o, i) => ({ o, i })).filter(({ o }) => o.meta.visible && !o.meta.isLocked);
  const updaters: [number, Updater][] = [];
  const layer = (
    parent: Element, filter: (o: ObjectDef) => boolean, build: (o: ObjectDef) => [Element, Updater] | null,
  ) => {
    for (const { o, i } of shown) {
      const built = filter(o) ? build(o) : null;
      if (!built) continue;
      parent.append(built[0]);
      updaters.push([i, built[1]]);
    }
  };

  layer(clipped, (o) => o.type === "Region", (o) => regionNode(o, view));
  layer(clipped, (o) => o.type === "Angle", (o) => angleNode(o, view));
  layer(clipped, (o) => kindOf(o.type) === "geodesic" || o.type === "Circle",
    (o) => (o.type === "Circle" ? circleNode(o, view) : geodesicNode(o, view)));
  layer(clipped, (o) => kindOf(o.type) === "point", (o) => {
    const node = el("circle", { r: POINT_RADIUS[o.meta.size], fill: COLORS[o.meta.color] });
    return [node, (c) => {
      show(node, c.defined);
      if (c.defined && c.kind === "point") {
        node.setAttribute("cx", f(view.tx(c.x)));
        node.setAttribute("cy", f(view.ty(c.y)));
      }
    }];
  });
  layer(svg, (o) => o.meta.labelVisible && o.meta.label !== null, (o) => {
    const node = el("text", { "font-size": FONT_SIZE, "font-family": "system-ui, sans-serif", fill: "black" });
    node.textContent = o.meta.label;
    return [node, (c) => {
      const a = labelAnchor(c, o.meta);
      show(node, a !== null);
      if (!a) return;
      node.setAttribute("x", f(view.tx(a[0]) + o.meta.labelOffsetX));
      node.setAttribute("y", f(view.ty(a[1]) + o.meta.labelOffsetY));
    }];
  });

  const hits = new Map<number, SVGCircleElement>();
  if (opts.interactive) {
    const g = el("g");
    layer(g, isDraggable, (o) => {
      const hit = el("circle", { r: HIT_RADIUS, fill: "transparent" });
      hit.style.cursor = "grab";
      hit.style.touchAction = "none";
      hits.set(o.id, hit);
      return [hit, (c) => {
        show(hit, c.defined);
        if (c.defined && c.kind === "point") {
          hit.setAttribute("cx", f(view.tx(c.x)));
          hit.setAttribute("cy", f(view.ty(c.y)));
        }
      }];
    });
    svg.append(g);
  }

  return { svg, hits, update: (computed) => updaters.forEach(([i, u]) => u(computed[i])) };
}
