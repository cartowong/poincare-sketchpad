# poincare-sketchpad-js

Show diagrams made with [Poincaré Sketchpad](https://cartowong.github.io/poincare-sketchpad/) on any web page. Load one script, add one tag, and point it at the `.json` file the app saved. Diagrams can be static pictures or interactive: readers drag the free points and the whole construction follows.

> **Status: implemented, not yet released or published.** The library works and is tested, but no release exists yet, so the CDN and npm instructions below do not work yet. Try it on the [demo page](https://cartowong.github.io/poincare-sketchpad/poincare-sketchpad-js/index.html). See [docs/SPEC.md](docs/SPEC.md) for the full design and [docs/HANDOFF.md](docs/HANDOFF.md) for the current state.

- No framework and no dependencies: one minified JavaScript file.
- Works in plain HTML, in Markdown-generated sites, and inside React, Vue or Svelte.
- Renders crisp SVG at any size, with the same colours, dashes, thicknesses and labels as the app's export.

## Quick start

```html
<script src="https://cdn.jsdelivr.net/npm/poincare-sketchpad-js@1/dist/poincare-sketchpad.min.js"></script>

<!-- A static picture, 400 pixels wide. -->
<poincare-diagram src="triangle.json" width="400"></poincare-diagram>

<!-- The same diagram, with draggable points. -->
<poincare-diagram src="triangle.json" width="400" interactive></poincare-diagram>
```

The script tag can go anywhere on the page, and one script serves any number of diagrams.

## Installing

**From a CDN.** Use the script tag above. `@1` follows the latest 1.x release; pin an exact version (`@1.0.0`) if you prefer.

**Self-hosted.** Download `poincare-sketchpad.min.js` from the [Releases](https://github.com/cartowong/poincare-sketchpad/releases) page (tags named `js-v...`), put it next to your pages, and load it with a script tag.

**With a bundler.**

```bash
npm install poincare-sketchpad-js
```

```js
import "poincare-sketchpad-js";                 // registers <poincare-diagram>
import { render } from "poincare-sketchpad-js"; // optional JS API
```

TypeScript type definitions are included.

## The `<poincare-diagram>` element

| Attribute | Meaning |
|---|---|
| `src` | URL of a diagram `.json` file saved by Poincaré Sketchpad. |
| `width` | Maximum side of the square, in CSS pixels. |
| `height` | Maximum side of the square, in CSS pixels. |
| `interactive` | Present: free and semi-free points can be dragged. Absent: a static picture. |
| `grid` | Present: draw the hyperbolic grid (concentric circles and radial diameters), like the app's export option. |
| `background` | A CSS colour that fills the disk only. The default is transparent. |
| `alt` | A text description for screen readers. |

### Sizing

The diagram is always the whole unit disk, shown in a square with a 2% margin.

- **Only `width`, or only `height`:** that value is the side of the square.
- **Both:** the smaller one wins.
- **Neither:** the square fills the width of its container.

The sizes are maximums. On a narrow screen the diagram shrinks to fit its container and stays square. Points, line thicknesses, angle arcs and label text keep the same pixel size however large or small the diagram is drawn.

### Inline diagrams

Instead of `src`, you can put the JSON inside the element. Use this when the page is opened straight from disk (`file://`), where browsers block loading a separate file.

```html
<poincare-diagram width="400" interactive>
  <script type="application/json">
    { "appName": "PoincareSketchpad", "version": "2.0.0", "model": "poincare", "objects": [ ... ], "metadata": { ... } }
  </script>
</poincare-diagram>
```

### Interactive diagrams

With `interactive`, readers can drag:

- free points, anywhere inside the disk (a point dragged past the edge slides along it);
- points on a line, ray, segment or circle, along that object.

Everything built from those points is recomputed as they move, exactly as in the app. An object that stops existing disappears, and comes back when the geometry allows. Hidden and locked objects are neither drawn nor draggable, as in the app.

Dragging works with mouse, touch and pen. The page still scrolls everywhere except on a point. There is no pan, zoom or rotation of the disk.

### Methods and events

```js
const diagram = document.querySelector("poincare-diagram");

diagram.reset();   // put every point back where the file saved it

diagram.addEventListener("load",   () => { /* rendered */ });
diagram.addEventListener("change", (e) => { /* e.detail = { id, x, y } in model coordinates while a point is dragged */ });
diagram.addEventListener("error",  (e) => { /* e.detail.message */ });
```

## JavaScript API

```js
const response = await fetch("triangle.json");
const diagram = PoincareSketchpad.render(
  document.getElementById("target"),   // any element
  await response.json(),               // a parsed object or a JSON string
  { width: 400, interactive: true, grid: false, background: "white", alt: "A triangle" }
);

diagram.reset();
diagram.destroy();
```

The options mirror the element's attributes. `render` throws a `DiagramError` if the diagram is invalid.

## File compatibility

The library reads the `appName`, `version` and `model` fields that Poincaré Sketchpad writes into every diagram.

| File | Result |
|---|---|
| `appName` is not `PoincareSketchpad`, or `model` is not `poincare` | Error. |
| Different major version | Error. |
| Same major version, any minor version | Rendered. If the file uses an object type or style the library does not know, it is an error: update the library. |

Version 1.0.0 reads files saved by Poincaré Sketchpad 2.x. The app saves its view (`viewport`) in the file; the library ignores it and draws the default view, so a diagram can look different here than in the app's export when the saved view is not the default.

## What is drawn

- All 17 object types: points, lines, rays, segments, circles, angles, regions, intersections and the built-in constructions.
- Per-object colour, point size, dashed or solid stroke, stroke thickness, angle arc size, and translucent region and angle fills.
- Visible labels, at the positions chosen in the app, in the page's system font.
- Hidden and locked objects are not drawn.
- A thin grey boundary circle. The app's export has none, but a web page needs it to show where the disk ends.

Not drawn: measurements (the app shows them only in its side table) and the app's selection or hover highlights.

## Troubleshooting

When a diagram cannot be shown, a short message appears in its place, an `error` event fires, and the details go to the browser console.

- **Nothing loads when I open the page from disk.** Browsers block `src` loading on `file://` pages. Serve the folder with a local web server, or use an [inline diagram](#inline-diagrams).
- **The diagram loads from another site but fails.** That site must allow cross-origin requests (CORS), or host the `.json` file alongside your page.

## Browser support

Current versions of Chrome, Edge, Firefox and Safari. No polyfills are included.

## Developing

```bash
npm install
npm test            # unit tests and parity tests against the app's geometry
npm run build       # typecheck, .d.ts, dist/poincare-sketchpad.min.js and the ESM build
npm run update-demo # build and copy the minified file to ../docs/poincare-sketchpad-js/
```

The library shares no code with the Kotlin app. It shares only data: fixture diagrams and golden coordinates, described in [docs/SPEC.md](docs/SPEC.md).

## License

[MIT](LICENSE). The Poincaré Sketchpad application itself is licensed separately under GPL v3.
