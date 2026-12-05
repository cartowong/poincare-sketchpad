import { afterEach, describe, expect, it, vi } from "vitest";
import { DiagramError, parseDiagram } from "../src/parse";
import { file, fp, obj } from "./helpers";

afterEach(() => vi.restoreAllMocks());

describe("validation", () => {
  const ok = file([fp(0, 1, 2)]);

  it.each([
    ["not JSON", "{oops", /not valid JSON/],
    ["not an object", "[]", /not a Poincare Sketchpad file/],
    ["appName missing", { ...ok, appName: undefined }, /not a Poincare Sketchpad file/],
    ["other appName", { ...ok, appName: "EuclidSketchpad" }, /not a Poincare Sketchpad file/],
    ["version missing", { ...ok, version: undefined }, /version/],
    ["version unparseable", { ...ok, version: "one" }, /version/],
    ["model missing", { ...ok, model: undefined }, /model/],
    ["other model", { ...ok, model: "euclidean" }, /"euclidean" model/],
    ["different major (newer)", { ...ok, version: "2.0.0" }, /2\.0\.0/],
    ["different major (older)", { ...ok, version: "0.9.0" }, /0\.9\.0/],
    ["unknown object type", file([{ id: 0, type: "Hyperbola" }]), /unknown object type "Hyperbola"/],
    ["unknown colour", file([fp(0, 0, 0)], { 0: { color: "pink" } }), /unknown color "pink"/],
    ["unknown size", file([fp(0, 0, 0)], { 0: { size: "huge" } }), /unknown size/],
    ["unknown stroke style", file([fp(0, 0, 0)], { 0: { strokeStyle: "dotted" } }), /unknown strokeStyle/],
    ["unknown thickness", file([fp(0, 0, 0)], { 0: { strokeThickness: "bold" } }), /unknown strokeThickness/],
    ["missing parents", file([fp(0, 0, 0), obj(1, "Line", [0])]), /needs 2 parents/],
    ["duplicate id", file([fp(0, 0, 0), fp(0, 1, 1)]), /twice/],
    ["wrong field type", file([{ id: 0, type: "FreePoint", x: "3" }]), /"x" must be a number/],
    ["fractional sign", file([obj(0, "CircleCircleIntersection", [1, 2], { sign: 0.5 })]), /"sign" must be an integer/],
  ])("rejects %s", (_name, input, message) => {
    const input2 = typeof input === "string" ? input : JSON.parse(JSON.stringify(input));
    expect(() => parseDiagram(input2)).toThrow(DiagramError);
    expect(() => parseDiagram(input2)).toThrow(message);
  });

  it("accepts the same major with an older or equal minor, without a warning", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(parseDiagram({ ...ok, version: "1.7.0" }).objects).toHaveLength(1);
    expect(parseDiagram({ ...ok, version: "1.0.0" }).objects).toHaveLength(1);
    expect(parseDiagram({ ...ok, version: "1.3.4" }).objects).toHaveLength(1);
    expect(warn).not.toHaveBeenCalled();
  });

  it("renders a newer minor version with a console warning", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(parseDiagram({ ...ok, version: "1.8.0" }).objects).toHaveLength(1);
    expect(warn).toHaveBeenCalledOnce();
  });

  it("rejects an unknown style value even in a newer minor version", () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const bad = file([fp(0, 0, 0)], { 0: { color: "teal" } }, { version: "1.9.0" });
    expect(() => parseDiagram(bad)).toThrow(/teal/);
  });

  it("accepts a JSON string and a parsed object alike", () => {
    expect(parseDiagram(JSON.stringify(ok))).toEqual(parseDiagram(ok));
  });
});

describe("objects", () => {
  it("sorts by id", () => {
    const d = parseDiagram(file([fp(5, 0, 0), fp(2, 0, 0), fp(9, 0, 0)]));
    expect(d.objects.map((o) => o.id)).toEqual([2, 5, 9]);
  });

  it("applies the app's fallbacks for missing and null values", () => {
    const d = parseDiagram(file([
      { id: 0, type: "FreePoint" },
      { id: 1, type: "FreePointOnLine", parentIds: [5], x: null, t: null },
      { id: 2, type: "FreePointOnSegment", parentIds: [5] },
      { id: 3, type: "FreePointOnCircle", parentIds: [5] },
      { id: 4, type: "GeodesicCircleIntersection", parentIds: [5, 6], sign: null },
      { id: 7, type: "Region" },
    ]));
    expect(d.objects).toMatchObject([
      { x: 0, y: 0 }, { t: 0 }, { t: 0.5 }, { theta: 0 }, { sign: 1 }, { pointIds: [] },
    ]);
  });

  it("ignores unknown keys", () => {
    const d = parseDiagram(file([{ id: 0, type: "FreePoint", x: 1, y: 2, extra: true }], {}, { more: 1 }));
    expect(d.objects).toHaveLength(1);
  });
});

describe("metadata", () => {
  it("fills the defaults of an entry with no fields, with the category colour", () => {
    const d = parseDiagram(file([fp(0, 0, 0), obj(1, "Angle", [0, 0, 0]), obj(2, "Region", [])], { 0: {}, 1: {}, 2: {} }));
    expect(d.objects[0].meta).toEqual({
      visible: true, label: null, labelVisible: false, labelOffsetX: 10, labelOffsetY: -10,
      labelAnchorAngle: null, labelAnchorT: null, isLocked: false,
      color: "black", size: "medium", strokeStyle: "solid", strokeThickness: "normal",
    });
    expect(d.objects[1].meta.color).toBe("green");
    expect(d.objects[2].meta.color).toBe("yellow");
  });

  it("gives an object with no entry the plain defaults, as the app does", () => {
    const d = parseDiagram(file([obj(0, "Angle", [1, 1, 1])]));
    expect(d.objects[0].meta.color).toBe("black");
  });

  it("reads explicit values and treats null like missing", () => {
    const d = parseDiagram(file([fp(0, 0, 0)], {
      0: { visible: false, label: "A", labelVisible: true, labelOffsetX: -3, labelOffsetY: 4, labelAnchorT: 0.2,
        isLocked: true, color: "red", size: "large", strokeStyle: "dashed", strokeThickness: "thick",
        inMeasurementTable: true, isInput: true, labelAnchorAngle: null },
    }));
    expect(d.objects[0].meta).toEqual({
      visible: false, label: "A", labelVisible: true, labelOffsetX: -3, labelOffsetY: 4,
      labelAnchorAngle: null, labelAnchorT: 0.2, isLocked: true,
      color: "red", size: "large", strokeStyle: "dashed", strokeThickness: "thick",
    });
  });
});
