import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render } from "../src/index";
import { attr, drag, px } from "./dom";
import { file, fp, obj } from "./helpers";

const triangle = file([fp(0, -0.5, 0.2), fp(1, 0.4, 0.3), fp(2, 0.1, -0.6), obj(3, "Segment", [0, 1]), obj(4, "Midpoint", [0, 1])],
  { 0: { label: "A", labelVisible: true } });

type El = HTMLElement & { reset(): void };

function make(attrs: Record<string, string> = {}, inner = ""): El {
  const el = document.createElement("poincare-diagram") as El;
  for (const k in attrs) el.setAttribute(k, attrs[k]);
  el.innerHTML = inner;
  return el;
}

const inline = (data: unknown) => `<script type="application/json">${JSON.stringify(data)}</script>`;
const svgOf = (el: Element) => el.shadowRoot!.querySelector("svg")!;
const dots = (el: Element) => [...svgOf(el).querySelectorAll("g[clip-path] > circle")];
const settled = (el: Element) =>
  new Promise<Event>((resolve) => {
    el.addEventListener("load", resolve, { once: true });
    el.addEventListener("error", resolve, { once: true });
  });

/** Attaches the element and waits for its first load or error. */
async function mount(el: El): Promise<Event> {
  const done = settled(el);
  document.body.append(el);
  return done;
}

function stubFetch(body: string, status = 200) {
  const fetchMock = vi.fn(async () => new Response(body, { status }));
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

beforeEach(() => {
  document.body.replaceChildren();
  vi.spyOn(console, "error").mockImplementation(() => {});
  if (!("setPointerCapture" in Element.prototype)) {
    Object.defineProperty(Element.prototype, "setPointerCapture", { value: vi.fn(), configurable: true });
  }
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("loading", () => {
  it("is registered as <poincare-diagram>, with a shadow root", () => {
    expect(customElements.get("poincare-diagram")).toBeDefined();
    const el = make();
    document.body.append(el);
    expect(el.shadowRoot).not.toBeNull();
  });

  it("fetches src and renders into its shadow DOM, then fires load", async () => {
    const fetchMock = stubFetch(JSON.stringify(triangle));
    const el = make({ src: "triangle.json", width: "300" });
    const event = await mount(el);
    expect(event.type).toBe("load");
    expect(fetchMock).toHaveBeenCalledWith("triangle.json");
    expect(svgOf(el).getAttribute("width")).toBe("300");
    expect(svgOf(el).getAttribute("role")).toBe("img");
    expect(el.querySelector("svg")).toBeNull(); // nothing leaks into the light DOM
  });

  it("uses an inline JSON script when src is absent", async () => {
    const el = make({ width: "300" }, inline(triangle));
    expect((await mount(el)).type).toBe("load");
    expect(dots(el)).toHaveLength(4);
  });

  it("prefers src over inline data", async () => {
    stubFetch(JSON.stringify(file([fp(0, 0.1, 0.1)])));
    const el = make({ src: "x.json" }, inline(triangle));
    await mount(el);
    expect(dots(el)).toHaveLength(1);
  });

  it("fetches again when src changes", async () => {
    const fetchMock = stubFetch(JSON.stringify(triangle));
    const el = make({ src: "a.json" });
    await mount(el);
    const done = settled(el);
    el.setAttribute("src", "b.json");
    await done;
    expect(fetchMock).toHaveBeenLastCalledWith("b.json");
  });
});

describe("errors", () => {
  async function expectError(el: El, message: RegExp) {
    const event = (await mount(el)) as CustomEvent;
    expect(event.type).toBe("error");
    expect(event.detail.message).toMatch(message);
    const box = el.shadowRoot!.querySelector('[role="alert"]')!;
    expect(box.textContent).toMatch(message);
    expect(svgOf(el)).toBeNull();
    expect(console.error).toHaveBeenCalled();
  }

  it("shows a message, fires error and logs on a fetch failure", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => { throw new TypeError("Failed to fetch"); }));
    await expectError(make({ src: "x.json" }), /Failed to fetch/);
  });

  it("reports an HTTP error status", async () => {
    stubFetch("nope", 404);
    await expectError(make({ src: "missing.json" }), /404/);
  });

  it("reports malformed JSON", async () => {
    stubFetch("{not json");
    await expectError(make({ src: "x.json" }), /not valid JSON/);
  });

  it("reports a failed validation, a wrong model and an unknown object type", async () => {
    stubFetch(JSON.stringify({ ...triangle, appName: "Other" }));
    await expectError(make({ src: "x.json" }), /not a Poincare Sketchpad file/);
    stubFetch(JSON.stringify({ ...triangle, model: "euclidean" }));
    await expectError(make({ src: "x.json" }), /model|Poincare/i);
    stubFetch(JSON.stringify(file([{ id: 0, type: "Spiral" }])));
    await expectError(make({ src: "x.json" }), /Spiral/);
  });

  it("reports a missing src and inline script", async () => {
    await expectError(make(), /src/);
  });

  it("does not touch the page when the diagram is bad", async () => {
    stubFetch("[]");
    const el = make({ src: "x.json" });
    await mount(el);
    expect(document.body.querySelector("svg")).toBeNull();
  });
});

describe("attributes", () => {
  async function ready(attrs: Record<string, string>) {
    const el = make(attrs, inline(triangle));
    await mount(el);
    return el;
  }
  const rerender = async (el: El, change: () => void) => {
    const done = settled(el);
    change();
    await done;
  };

  it("sizes the square from width and height, the smaller winning", async () => {
    const size = (el: El) => [svgOf(el).getAttribute("width"), svgOf(el).getAttribute("height")];
    expect(size(await ready({ width: "400" }))).toEqual(["400", "400"]);
    expect(size(await ready({ height: "250" }))).toEqual(["250", "250"]);
    expect(size(await ready({ width: "400", height: "250" }))).toEqual(["250", "250"]);
  });

  it("insets the disk by 2% and flips y", async () => {
    const el = await ready({ width: "500" });
    expect([attr(dots(el)[0], "cx"), attr(dots(el)[0], "cy")]).toEqual([250 - 0.5 * 240, 250 - 0.2 * 240]);
  });

  it("re-renders when an attribute changes", async () => {
    const el = await ready({ width: "200" });
    await rerender(el, () => el.setAttribute("width", "400"));
    expect(svgOf(el).getAttribute("width")).toBe("400");
    await rerender(el, () => el.setAttribute("grid", ""));
    expect(svgOf(el).querySelector("g[stroke='#d9d9d9'] line")).not.toBeNull();
    await rerender(el, () => el.setAttribute("background", "white"));
    expect(svgOf(el).querySelector("circle[fill='white']")).not.toBeNull();
    await rerender(el, () => el.setAttribute("alt", "A triangle"));
    expect(svgOf(el).querySelector("title")!.textContent).toBe("A triangle");
    await rerender(el, () => el.removeAttribute("grid"));
    expect(svgOf(el).querySelector("g[stroke='#d9d9d9']")).toBeNull();
  });

  it("coalesces several attribute changes into one render", async () => {
    const el = await ready({ width: "200" });
    const loads = vi.fn();
    el.addEventListener("load", loads);
    const done = settled(el);
    el.setAttribute("width", "300");
    el.setAttribute("grid", "");
    el.setAttribute("alt", "x");
    await done;
    await new Promise((r) => setTimeout(r, 0));
    expect(loads).toHaveBeenCalledTimes(1);
  });

  it("interactive toggles dragging", async () => {
    const el = await ready({ width: "200" });
    expect(svgOf(el).querySelectorAll("circle[r='12']")).toHaveLength(0);
    await rerender(el, () => el.setAttribute("interactive", ""));
    expect(svgOf(el).querySelectorAll("circle[r='12']").length).toBeGreaterThan(0);
    await rerender(el, () => el.removeAttribute("interactive"));
    expect(svgOf(el).querySelectorAll("circle[r='12']")).toHaveLength(0);
  });

  it("ignores a width that is not a positive number", async () => {
    const el = await ready({ width: "wide" });
    expect(svgOf(el).getAttribute("width")).toBe("300"); // no size and no layout: the 300px fallback
  });
});

describe("interaction events", () => {
  it("fires change with { id, x, y } while dragging, and reset() restores the saved positions", async () => {
    const el = make({ width: "200", interactive: "" }, inline(triangle));
    await mount(el);
    const changes: { id: number; x: number; y: number }[] = [];
    el.addEventListener("change", (e) => changes.push((e as CustomEvent).detail));
    const hitCircles = [...el.shadowRoot!.querySelectorAll<SVGCircleElement>("circle[r='12']")];
    const saved = [attr(dots(el)[0], "cx"), attr(dots(el)[0], "cy")];
    drag(hitCircles[0], ...px(0.1, 0.1));
    expect(changes).toHaveLength(1);
    expect(changes[0].id).toBe(0);
    expect(changes[0].x).toBeCloseTo(0.1, 6);
    expect(changes[0].y).toBeCloseTo(0.1, 6);
    expect([attr(dots(el)[0], "cx"), attr(dots(el)[0], "cy")]).toEqual([109.6, 90.4]);
    el.reset();
    expect([attr(dots(el)[0], "cx"), attr(dots(el)[0], "cy")]).toEqual(saved);
  });

  it("reset() before anything is loaded does nothing", () => {
    expect(() => make().reset()).not.toThrow();
  });
});

describe("lifecycle", () => {
  it("renders again when re-attached, and cleans up when removed", async () => {
    const el = make({ width: "200" }, inline(triangle));
    await mount(el);
    el.remove();
    expect(svgOf(el)).toBeNull();
    expect((await mount(el)).type).toBe("load");
    expect(svgOf(el)).not.toBeNull();
  });
});

describe("render()", () => {
  it("draws into any element, accepts an object or a string, and returns reset and destroy", () => {
    const target = document.createElement("div");
    document.body.append(target);
    const handle = render(target, triangle, { width: 200, interactive: true, alt: "t" });
    expect(target.querySelector("svg title")!.textContent).toBe("t");
    const hit = target.querySelector<SVGCircleElement>("circle[r='12']")!;
    const dot = () => target.querySelector("g[clip-path] > circle")!;
    const saved = attr(dot(), "cx");
    drag(hit, ...px(0.3, 0.3));
    expect(attr(dot(), "cx")).not.toBe(saved);
    handle.reset();
    expect(attr(dot(), "cx")).toBe(saved);
    handle.destroy();
    expect(target.querySelector("svg")).toBeNull();
    expect(() => render(target, JSON.stringify(triangle))).not.toThrow();
    expect(() => render(target, "{nope")).toThrow(/JSON/);
  });
});
