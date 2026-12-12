import { computeAll } from "../src/geometry";
import { parseDiagram } from "../src/parse";
import type { Computed, Diagram } from "../src/types";

export type Raw = Record<string, unknown>;

/** A diagram file as the app writes it. */
export function file(objects: Raw[], metadata: Record<string, Raw> = {}, extra: Raw = {}): Raw {
  return { appName: "PoincareSketchpad", version: "2.0.0", model: "poincare", viewport: { centerX: 0, centerY: 0 }, objects, metadata, ...extra };
}

export const fp = (id: number, x: number, y: number): Raw => ({ id, type: "FreePoint", x, y });
export const obj = (id: number, type: string, parentIds: number[], extra: Raw = {}): Raw => ({
  id, type, parentIds, ...extra,
});

export function load(objects: Raw[], metadata: Record<string, Raw> = {}): { diagram: Diagram; computed: Computed[] } {
  const diagram = parseDiagram(file(objects, metadata));
  return { diagram, computed: computeAll(diagram.objects) };
}

export function point(c: Computed): [number, number] | undefined {
  return c.defined && c.kind === "point" ? [c.x, c.y] : undefined;
}
