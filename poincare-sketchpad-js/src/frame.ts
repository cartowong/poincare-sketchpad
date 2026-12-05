import type { Options } from "./types";

/** The disk is inset by 2% of the square's side, so the boundary stroke is never cut. */
const INSET = 0.02;

/** The side of the square in CSS pixels. `available` is the container's width (0 or undefined if unknown). */
export function squareSide(opts: Pick<Options, "width" | "height">, available?: number): number {
  const { width, height } = opts;
  const side = width && height ? Math.min(width, height) : width ?? height ?? (available || 300);
  return available && available < side ? available : side;
}

/** Maps model coordinates (unit disk, y up) to pixels in a square of the given side. */
export interface View {
  side: number;
  /** The disk's radius in pixels. */
  radius: number;
  tx(x: number): number;
  ty(y: number): number;
  fromPixel(px: number, py: number): [number, number];
}

export function makeView(side: number): View {
  const radius = side * (0.5 - INSET);
  return {
    side,
    radius,
    tx: (x) => side / 2 + x * radius,
    ty: (y) => side / 2 - y * radius,
    fromPixel: (px, py) => [(px - side / 2) / radius, (side / 2 - py) / radius],
  };
}
