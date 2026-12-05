import type { GeodesicData } from "./hyperbolic";

export type ColorName = "black" | "brown" | "green" | "purple" | "red" | "yellow";
export type SizeName = "small" | "medium" | "large";
export type StrokeStyleName = "solid" | "dashed";
export type ThicknessName = "thin" | "normal" | "thick";

export interface Meta {
  visible: boolean;
  label: string | null;
  labelVisible: boolean;
  labelOffsetX: number;
  labelOffsetY: number;
  labelAnchorAngle: number | null;
  labelAnchorT: number | null;
  isLocked: boolean;
  color: ColorName;
  size: SizeName;
  strokeStyle: StrokeStyleName;
  strokeThickness: ThicknessName;
}

interface Base {
  id: number;
  meta: Meta;
}

export type TwoParentType =
  | "Midpoint"
  | "ReflectionPoint"
  | "Line"
  | "Ray"
  | "Segment"
  | "PerpendicularLine"
  | "Circle"
  | "GeodesicGeodesicIntersection";

export type SemiFreeGeodesicType = "FreePointOnLine" | "FreePointOnRay" | "FreePointOnSegment";

/** A parsed and validated object. Only free data is stored; everything else is computed. */
export type ObjectDef = Base &
  (
    | { type: "FreePoint"; x: number; y: number }
    | { type: SemiFreeGeodesicType; parent: number; t: number }
    | { type: "FreePointOnCircle"; parent: number; theta: number }
    | { type: TwoParentType; parents: [number, number] }
    | { type: "GeodesicCircleIntersection" | "CircleCircleIntersection"; parents: [number, number]; sign: number }
    | { type: "Angle"; parents: [number, number, number] }
    | { type: "Region"; pointIds: number[] }
  );

/** A parsed diagram: objects in ascending id order. */
export interface Diagram {
  objects: ObjectDef[];
}

export type Kind = "point" | "geodesic" | "circle" | "angle" | "region";

/**
 * The result of computing one object from the current free data.
 * Geodesic: (x1,y1) and (x2,y2) are its defining points; cx, cy, r the Euclidean circle (NaN for a diameter);
 * (ix1,iy1) and (ix2,iy2) the ideal endpoints, ordered ideal1, p1, p2, ideal2.
 * Circle: Euclidean centre and radius. Angle: sweep is in [-2pi, 0), clockwise, in model (y-up) coordinates.
 */
export type Computed =
  | { defined: false; kind: Kind }
  | { defined: true; kind: "point"; x: number; y: number }
  | ({ defined: true; kind: "geodesic" } & GeodesicData)
  | { defined: true; kind: "circle"; cx: number; cy: number; r: number }
  | { defined: true; kind: "angle"; vx: number; vy: number; start: number; sweep: number }
  | { defined: true; kind: "region"; points: [number, number][] };

/** Free data per free object id: [x, y] for FreePoint, [t] for points on a geodesic, [theta] on a circle. */
export type FreeValues = Map<number, number[]>;

export interface Options {
  width?: number;
  height?: number;
  interactive?: boolean;
  grid?: boolean;
  background?: string;
  alt?: string;
}
