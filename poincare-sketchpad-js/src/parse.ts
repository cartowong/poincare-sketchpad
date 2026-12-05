import type { ColorName, Diagram, Meta, ObjectDef, SizeName, StrokeStyleName, ThicknessName } from "./types";

/** The newest file format this library understands. */
export const SUPPORTED_MAJOR = 1;
export const SUPPORTED_MINOR = 7;
const APP_NAME = "PoincareSketchpad";

export class DiagramError extends Error {}

const COLORS: readonly ColorName[] = ["black", "brown", "green", "purple", "red", "yellow"];
const SIZES: readonly SizeName[] = ["small", "medium", "large"];
const STROKE_STYLES: readonly StrokeStyleName[] = ["solid", "dashed"];
const THICKNESSES: readonly ThicknessName[] = ["thin", "normal", "thick"];

type Rec = Record<string, unknown>;

function fail(message: string): never {
  throw new DiagramError(message);
}

function isRec(v: unknown): v is Rec {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function optNumber(r: Rec, key: string, where: string): number | undefined {
  const v = r[key];
  if (v === undefined || v === null) return undefined;
  if (typeof v !== "number" || !Number.isFinite(v)) fail(`${where}: "${key}" must be a number.`);
  return v;
}

function optBool(r: Rec, key: string, where: string, dflt: boolean): boolean {
  const v = r[key];
  if (v === undefined || v === null) return dflt;
  if (typeof v !== "boolean") fail(`${where}: "${key}" must be true or false.`);
  return v;
}

function oneOf<T extends string>(r: Rec, key: string, allowed: readonly T[], dflt: T, where: string): T {
  const v = r[key];
  if (v === undefined || v === null) return dflt;
  if (typeof v !== "string" || !(allowed as readonly string[]).includes(v)) {
    fail(`${where}: unknown ${key} ${JSON.stringify(v)}. Update the library.`);
  }
  return v as T;
}

/**
 * As the app reads it: a missing metadata entry leaves every style at the plain default (black);
 * an entry with no colour gets the category colour (green angles, yellow regions).
 */
function parseMeta(raw: unknown, type: string, id: number): Meta {
  const where = `Metadata of object ${id}`;
  const r: Rec = raw === undefined ? {} : isRec(raw) ? raw : fail(`${where} must be an object.`);
  const label = r.label;
  if (label !== undefined && label !== null && typeof label !== "string") fail(`${where}: "label" must be text.`);
  const categoryColor = raw === undefined ? "black" : type === "Angle" ? "green" : type === "Region" ? "yellow" : "black";
  return {
    visible: optBool(r, "visible", where, true),
    label: (label as string | null | undefined) ?? null,
    labelVisible: optBool(r, "labelVisible", where, false),
    labelOffsetX: optNumber(r, "labelOffsetX", where) ?? 10,
    labelOffsetY: optNumber(r, "labelOffsetY", where) ?? -10,
    labelAnchorAngle: optNumber(r, "labelAnchorAngle", where) ?? null,
    labelAnchorT: optNumber(r, "labelAnchorT", where) ?? null,
    isLocked: optBool(r, "isLocked", where, false),
    color: oneOf(r, "color", COLORS, categoryColor, where),
    size: oneOf(r, "size", SIZES, "medium", where),
    strokeStyle: oneOf(r, "strokeStyle", STROKE_STYLES, "solid", where),
    strokeThickness: oneOf(r, "strokeThickness", THICKNESSES, "normal", where),
  };
}

const TWO_PARENT = [
  "Midpoint", "ReflectionPoint", "Line", "Ray", "Segment", "PerpendicularLine", "Circle",
  "GeodesicGeodesicIntersection",
];

const isIntList = (v: unknown): v is number[] =>
  Array.isArray(v) && v.every((p) => typeof p === "number" && Number.isInteger(p));

function parseObject(raw: unknown, metadata: Rec): ObjectDef {
  if (!isRec(raw)) fail("Each entry of \"objects\" must be an object.");
  const id = raw.id;
  if (typeof id !== "number" || !Number.isInteger(id)) fail('Every object needs an integer "id".');
  const type = raw.type;
  if (typeof type !== "string") fail(`Object ${id} has no "type".`);
  const where = `Object ${id} (${type})`;
  const meta = parseMeta(metadata[String(id)], type, id);

  const parentIds = raw.parentIds ?? [];
  if (!isIntList(parentIds)) fail(`${where}: "parentIds" must be a list of integers.`);
  const need = (n: number): number[] => {
    if (parentIds.length < n) fail(`${where} needs ${n} parent${n > 1 ? "s" : ""}.`);
    return parentIds;
  };
  const base = { id, meta };

  switch (type) {
    case "FreePoint":
      return { ...base, type, x: optNumber(raw, "x", where) ?? 0, y: optNumber(raw, "y", where) ?? 0 };
    case "FreePointOnLine":
    case "FreePointOnRay":
    case "FreePointOnSegment":
      return {
        ...base, type, parent: need(1)[0],
        t: optNumber(raw, "t", where) ?? (type === "FreePointOnSegment" ? 0.5 : 0),
      };
    case "FreePointOnCircle":
      return { ...base, type, parent: need(1)[0], theta: optNumber(raw, "theta", where) ?? 0 };
    case "GeodesicCircleIntersection":
    case "CircleCircleIntersection": {
      const p = need(2);
      const sign = optNumber(raw, "sign", where) ?? 1;
      if (!Number.isInteger(sign)) fail(`${where}: "sign" must be an integer.`);
      return { ...base, type, parents: [p[0], p[1]], sign };
    }
    case "Angle": {
      const p = need(3);
      return { ...base, type, parents: [p[0], p[1], p[2]] };
    }
    case "Region": {
      const ids = raw.pointIds ?? [];
      if (!isIntList(ids)) fail(`${where}: "pointIds" must be a list of integers.`);
      return { ...base, type, pointIds: ids };
    }
    default:
      if (TWO_PARENT.includes(type)) {
        const p = need(2);
        return { ...base, type: type as "Midpoint", parents: [p[0], p[1]] };
      }
      return fail(`${where}: unknown object type "${type}". Update the library.`);
  }
}

function parseVersion(v: unknown): [number, number] {
  const m = typeof v === "string" ? /^(\d+)(?:\.(\d+))?/.exec(v) : null;
  if (!m) fail(`The file's version ${JSON.stringify(v)} cannot be read.`);
  return [Number(m[1]), Number(m[2] ?? 0)];
}

/** Parses and validates a diagram file. Throws DiagramError; warns on a newer minor version. */
export function parseDiagram(input: unknown): Diagram {
  let data = input;
  if (typeof input === "string") {
    try {
      data = JSON.parse(input);
    } catch (e) {
      throw new DiagramError(`The diagram is not valid JSON (${(e as Error).message}).`);
    }
  }
  const notOurs = "This file is not a Poincare Sketchpad file.";
  if (!isRec(data) || data.appName !== APP_NAME) fail(notOurs);
  if (data.model !== "poincare") fail(`This file uses the ${JSON.stringify(data.model)} model, not "poincare".`);
  const [major, minor] = parseVersion(data.version);
  if (major !== SUPPORTED_MAJOR) {
    fail(`This file was saved with version ${data.version}, but this library reads ${SUPPORTED_MAJOR}.x files.`);
  }
  if (minor > SUPPORTED_MINOR) {
    console.warn(
      `poincare-sketchpad: file version ${data.version} is newer than ${SUPPORTED_MAJOR}.${SUPPORTED_MINOR}; rendering anyway.`,
    );
  }
  if (!Array.isArray(data.objects)) fail('The file has no "objects" list.');
  const metadata = data.metadata === undefined || data.metadata === null ? {} : data.metadata;
  if (!isRec(metadata)) fail('"metadata" must be an object.');

  const objects = data.objects.map((o) => parseObject(o, metadata)).sort((a, b) => a.id - b.id);
  for (let i = 1; i < objects.length; i++) {
    if (objects[i].id === objects[i - 1].id) fail(`Object id ${objects[i].id} appears twice.`);
  }
  return { objects };
}
