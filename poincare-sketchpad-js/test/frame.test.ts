import { describe, expect, it } from "vitest";
import { makeView, squareSide } from "../src/frame";

describe("squareSide", () => {
  it("uses the only given dimension", () => {
    expect(squareSide({ width: 400 })).toBe(400);
    expect(squareSide({ height: 250 })).toBe(250);
  });
  it("uses the smaller of width and height when both are given", () => {
    expect(squareSide({ width: 400, height: 250 })).toBe(250);
    expect(squareSide({ width: 200, height: 250 })).toBe(200);
  });
  it("fills the container's width when neither is given, with a fallback", () => {
    expect(squareSide({}, 350)).toBe(350);
    expect(squareSide({})).toBe(300);
    expect(squareSide({}, 0)).toBe(300);
  });
  it("treats sizes as maximums: a narrower container shrinks the square", () => {
    expect(squareSide({ width: 400 }, 250)).toBe(250);
    expect(squareSide({ width: 400 }, 600)).toBe(400);
  });
});

describe("makeView", () => {
  it("insets the disk by 2% of the side and flips y", () => {
    const v = makeView(500);
    expect(v.radius).toBe(240);
    expect([v.tx(0), v.ty(0)]).toEqual([250, 250]);
    expect([v.tx(1), v.ty(1)]).toEqual([490, 10]);
    expect([v.tx(-1), v.ty(-1)]).toEqual([10, 490]);
  });
  it("converts pixels back to model coordinates", () => {
    const v = makeView(500);
    expect(v.fromPixel(490, 10)).toEqual([1, 1]);
    const [x, y] = v.fromPixel(v.tx(0.3), v.ty(-0.6));
    expect([x, y].map((n) => Math.round(n * 1e9) / 1e9)).toEqual([0.3, -0.6]);
  });
});
