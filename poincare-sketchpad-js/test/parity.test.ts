import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { computeAll } from "../src/geometry";
import { parseDiagram } from "../src/parse";
import type { Computed } from "../src/types";

// Fixtures and goldens are shared data: the app's Kotlin test (JsGoldenTest) writes the goldens from the app's own geometry.
const FIXTURES = join(dirname(fileURLToPath(import.meta.url)), "..", "fixtures");
const TOLERANCE = 1e-9;

interface GoldenObject {
  id: number;
  type: string;
  defined: boolean;
  kind: string;
  [field: string]: unknown;
}

function expected(c: Computed): Record<string, unknown> {
  if (!c.defined) return {};
  const { defined: _defined, kind: _kind, ...fields } = c;
  if ("geoType" in fields) delete (fields as { geoType?: string }).geoType; // checked against the type name below
  return fields;
}

// The golden stores NaN as null.
function expectClose(actual: unknown, golden: unknown, where: string) {
  if (golden === null) {
    expect(actual, where).toBeNaN();
  } else if (typeof golden === "number") {
    expect(Math.abs((actual as number) - golden), `${where}: ${actual} vs ${golden}`).toBeLessThanOrEqual(TOLERANCE);
  } else if (Array.isArray(golden)) {
    expect((actual as unknown[]).length, `${where} length`).toBe(golden.length);
    golden.forEach((g, i) => expectClose((actual as unknown[])[i], g, `${where}[${i}]`));
  } else {
    expect(actual, where).toEqual(golden);
  }
}

const names = readdirSync(FIXTURES).filter((f) => f.endsWith(".json")).sort();

describe("parity with the app's geometry", () => {
  it("finds fixtures to compare", () => {
    expect(names.length).toBeGreaterThan(0);
  });

  it.each(names)("%s matches its golden within 1e-9", (name) => {
    const diagram = parseDiagram(readFileSync(join(FIXTURES, name), "utf8"));
    const computed = computeAll(diagram.objects);
    const golden: { objects: GoldenObject[] } = JSON.parse(readFileSync(join(FIXTURES, "golden", name), "utf8"));

    expect(golden.objects.map((o) => o.id)).toEqual(diagram.objects.map((o) => o.id));
    golden.objects.forEach((g, i) => {
      const c = computed[i];
      const where = `${name} object ${g.id} (${g.type})`;
      expect(c.defined, `${where} defined`).toBe(g.defined);
      expect(c.kind, `${where} kind`).toBe(g.kind);
      if (c.defined && c.kind === "geodesic") {
        expect(c.geoType, `${where} geoType`).toBe(g.type === "PerpendicularLine" ? "line" : g.type.toLowerCase());
      }
      const want = expected(c);
      const { id: _id, type: _type, defined: _defined, kind: _kind, ...fields } = g;
      expect(Object.keys(want).sort(), `${where} fields`).toEqual(Object.keys(fields).sort());
      for (const key in fields) expectClose(want[key], fields[key], `${where}.${key}`);
    });
  });
});
