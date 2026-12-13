# poincare-sketchpad-js — Specification

The agreed design for a JavaScript library that renders Poincaré Sketchpad diagram files on web pages. Paths starting with `src/` or `docs/` refer to the main project at the repository root; other paths are relative to `poincare-sketchpad-js/`.

**Status: implemented (2026-12-05); not yet released or published.** The values and rules that the design left to be read from the app's source are now written into this document, with their sources.

The library is the sister of `euclid-sketchpad-js` (in the Euclid Sketchpad repository). Its code is copied and adapted from there, not shared: no common package and no dependency between the two.

## 1. Scope

**In scope (v1)**

- Read a diagram JSON file saved by the app and draw it as inline SVG.
- Static mode, and an interactive mode where free and semi-free points can be dragged and all dependent objects follow.
- All 17 object types and all per-object styles.
- A `<poincare-diagram>` custom element and a small imperative JS API.

**Out of scope (v1)**

- Editing, creating objects, selection, hover highlights, undo.
- Any reader-driven change of view: no Möbius translation or rotation of the disk, no pan, no zoom.
- A fixed non-identity view chosen by the page author (`center` / `rotate` attributes). Deferred.
- Cropping to part of the disk (`bounds`). Deferred.
- Measurements (the app shows them only in its sidebar table).
- Construction files as a separate input kind.
- Keyboard dragging of points.
- A React wrapper, dark-mode adaptation, polyfills for old browsers.
- Publishing to npm and cutting a release. The first effort ends at build, tests, demo page and CI.

## 2. Project

| Decision | Value |
|---|---|
| Location | `poincare-sketchpad-js/` in the main repository |
| Relationship to the app | No shared code and no shared build. Shared data only (§11). |
| Language | TypeScript, zero runtime dependencies |
| Build | esbuild |
| Tests | Vitest with happy-dom |
| Outputs | `dist/poincare-sketchpad.min.js` (classic script, global `PoincareSketchpad`), an ESM build `dist/poincare-sketchpad.js`, and `.d.ts` types |
| Target | ES2020, current evergreen browsers, no polyfills |
| npm package | `poincare-sketchpad-js` |
| Names | ASCII only (no `é`), matching the app's `APP_NAME` |
| License | MIT (the app is GPL v3) |
| Version | Independent of the app, starting at 1.0.0 |
| Release | Tags `js-v<version>`; minified file attached to the GitHub Release; `npm publish` run by hand. Not part of the first effort. |
| CI | A new `.github/workflows/js.yml` runs `npm test` and `npm run build`. Path filters: JS-only changes skip the Gradle workflow (`ci.yml`), app-only changes skip the JS job. Changes to shared fixtures run both. |
| Demo | A page under `docs/poincare-sketchpad-js/` on the GitHub Pages site showing a static and an interactive diagram. A built copy of the minified file is committed there. |
| Docs | Own `README.md`, `docs/SPEC.md`, `docs/HANDOFF.md`. The root `README.md`, `docs/HANDOFF.md` and the Pages landing page each get a short pointer to the library and its demo. |

## 3. Public interface

### 3.1 Custom element

```html
<poincare-diagram src="triangle.json" width="400" interactive></poincare-diagram>
```

| Attribute | Type | Meaning |
|---|---|---|
| `src` | URL | Diagram JSON, fetched. |
| `width`, `height` | CSS pixels | Maximum side of the square (§6). |
| `interactive` | boolean | Enables dragging. Static is the default. |
| `grid` | boolean | Draws the hyperbolic grid (§7.6). Off by default. |
| `background` | CSS colour | Fills the disk only, not the square's corners. Transparent by default. |
| `alt` | text | Becomes the SVG `<title>`; the SVG has `role="img"`. |

- Inline data: a child `<script type="application/json">` is used when `src` is absent.
- The element renders inside a shadow DOM so host-page CSS cannot restyle the diagram.
- Changing an attribute re-renders.
- Method: `reset()` restores the saved point positions.
- Events: `load` (rendered), `change` (during a drag, `detail = { id, x, y }` in model coordinates, for semi-free points too), `error` (`detail = { message }`).

There is no `bounds` attribute and no boundary-colour attribute in v1.

### 3.2 JS API

```ts
PoincareSketchpad.render(target: Element, diagram: object | string, options?: {
  width?: number; height?: number; interactive?: boolean;
  grid?: boolean; background?: string; alt?: string;
}): { reset(): void; destroy(): void }
```

### 3.3 Errors

On a fetch failure, malformed JSON, failed validation (§5) or unknown content, the element:

1. shows a small visible inline message in place of the diagram,
2. fires an `error` event,
3. logs the details to the console.

## 4. File format (as the app writes it)

Source of truth: `src/main/kotlin/poincaresketchpad/persistence/DiagramSerializer.kt`.

```json
{
  "appName": "PoincareSketchpad",
  "version": "2.0.0",
  "model": "poincare",
  "viewport": { "centerX": 0.0, "centerY": 0.0 },
  "objects": [ { "id": 0, "type": "FreePoint", "x": 0.25, "y": -0.4 }, … ],
  "metadata": { "0": { "label": "A", "labelVisible": true, … }, … }
}
```

- **Coordinates are model coordinates** in the open unit disk, y pointing up. The renderer flips y.
- **Only free data is stored.** Everything else is recomputed from parent IDs.
- **The app saves its view** (`viewport`, the Möbius point `a` shown at the disk's centre) in diagram files. The library reads the file without error and ignores the field: it renders in the file's own coordinates (identity view), so a web embed differs from the app's export when the saved view is not `(0, 0)`. Applying the view is a possible later feature.
- The app writes with `encodeDefaults = true`, so fields are normally present, but the reader must still apply the defaults below (older files, hand-written fixtures).
- Unknown JSON keys are ignored.

### 4.1 Object fields

`id` (int), `type` (string), `parentIds` (default `[]`), and optional `x`, `y`, `t`, `theta`, `sign`, `pointIds`.

Missing-value fallbacks: `x`/`y` → 0; `t` → 0 (0.5 for `FreePointOnSegment`); `theta` → 0; `sign` → 1.

Objects are processed in ascending `id` order (the app sorts by id on load).

### 4.2 Metadata fields

| Field | Default |
|---|---|
| `visible` | `true` |
| `label` | `null` |
| `labelVisible` | `false` |
| `labelOffsetX` | `10` |
| `labelOffsetY` | `-10` |
| `labelAnchorAngle` | `null` |
| `labelAnchorT` | `null` |
| `isLocked` | `false` |
| `color`, `size`, `strokeStyle`, `strokeThickness` | `null` → the per-category default: Point black / medium; Geodesic and Circle black / solid / normal; Angle green / medium; Region yellow (`model/StyleSettings.kt`). Colours are `black #000000`, `brown #795548`, `green #4CAF50`, `purple #9C27B0`, `red #F44336`, `yellow #FFEB3B` (`model/StyleUtils.kt`). |

`inMeasurementTable` and `isInput` are ignored. An object with no metadata entry at all gets all defaults, and its colour is black for every type, as in the app: loading creates a plain `ObjectMetadata` (colour black) for each object, and `DiagramSerializer.deserialize` overwrites it, using `defaultColorForType` for a null colour, only when the file has an entry. The category colours above apply only when the entry exists with a null colour.

**Locked means hidden.** The app's renderer and hit-tester skip locked objects entirely (`visible && !isLocked`). The library does the same: a locked object is neither drawn nor draggable.

## 5. Validation

The library carries one constant: the major version it reads (`2` for library 1.0.0). Like the app, it does not check the minor version.

| Condition | Result |
|---|---|
| `appName` or `version` missing, or `version` not parseable | Error |
| `appName !== "PoincareSketchpad"` | Error |
| `model` missing or not `"poincare"` | Error |
| Major version differs from the supported major | Error |
| Same major, any minor | Render |
| Unknown object `type`, or unknown `color`/`size`/`strokeStyle`/`strokeThickness` value | Error, whatever the version |

## 6. Frame and sizing

### 6.1 Frame

The frame is always the whole unit disk, shown in a square. It is never fitted to the objects and never changes.

The disk is inset by 2% of the square's side on every side, so the boundary stroke is never cut and labels near the edge have a little room.

### 6.2 Size

- **Only `width`, or only `height`:** that value is the square's side.
- **Both:** the smaller wins.
- **Neither:** the square fills its container's width.

The sizes are maximums: the SVG shrinks with a narrower container and stays square.

### 6.3 Constant pixel sizes

Geometry scales with the rendered size. Point radii, stroke widths, dash lengths, angle arc radii, label offsets and label font size stay at their fixed CSS pixel values, wherever the object sits in the disk (no hyperbolic scaling of marks, as in the app). The renderer therefore tracks the element's actual rendered size and redraws on resize.

## 7. Rendering

Match the app's export (`src/main/kotlin/poincaresketchpad/export/ExportRenderer.kt`, with `SvgExportCanvas.kt` as the SVG reference). Output need not be byte-identical.

### 7.1 Transform

With side `S` and disk radius in pixels `R = S · (0.5 − 0.02)`: `px = S/2 + x · R`, `py = S/2 − y · R`.

### 7.2 Pass order

Background (disk fill), grid, then: 1. Regions 2. Angles 3. Geodesics and circles 4. Points 5. Labels. The boundary circle is a 1px `#808080` stroke, drawn above the grid and unclipped. This is the library's own choice: the app's export draws no boundary (a white disk on `#E8E8E8`, no stroke), but a transparent page needs a visible edge.

Within a pass, ascending id. Objects that are hidden, locked or undefined are skipped.

### 7.3 Style values

From `model/StyleUtils.kt` and `export/ExportRenderer.kt`:

| Item | Value |
|---|---|
| Point radius (small / medium / large) | 3 / 4 / 6 px, filled, no outline |
| Angle arc radius | 20 / 25 / 30 px |
| Stroke width (thin / normal / thick) | 1 / 2 / 3 px |
| Dashed stroke | `stroke-dasharray` 6 4 |
| Region | fill at 0.3 opacity, no stroke |
| Angle | fill at 0.3 opacity, 1px stroke at 0.7 opacity, same colour |
| Label | 12px, black |

### 7.4 Geodesics, circles and clipping

- All geometry (passes 1–4 and the grid) is clipped to the disk. Labels are not clipped: they may extend past the boundary circle up to the edge of the SVG.
- A geodesic is an arc of a Euclidean circle orthogonal to the boundary, or a diameter. Lines run between their two ideal endpoints, rays from their endpoint to one ideal endpoint, segments between their two points.
- Line and ray ends are drawn exactly as the app's export draws them, with no arrowheads and no end marks: a plain stroke (`ExportRenderer.drawGeodesic`).
- A hyperbolic circle is drawn as its Euclidean circle (shifted centre).
- A geodesic whose two defining points coincide is not drawn.
- Region edges are geodesic arcs. Mind the app's arc-direction rule: `sweepFlag = sweep < 0` (see the root `docs/HANDOFF.md`).

### 7.5 Angles

The sector is centred on the vertex, bounded by the tangent directions of the two geodesic sides, with a negative (clockwise) sweep as in `geometry/Angle.kt`.

The library computes the correct arc itself. The app's PNG and PDF output is the visual reference for angles.

### 7.6 Labels

Drawn when `labelVisible` and `label` is non-null, in the page's system font at 12px, black (`ExportRenderer.FONT_SIZE`, `LABEL`). Anchors (`getObjectAnchor`): a point at itself; a geodesic at the parameter `labelAnchorT`, default 0 for a ray and 0.5 otherwise, interpolated along the arc between the drawn ends (ideal points for a line, the point and the ideal point for a ray, the two points for a segment); a circle at angle `labelAnchorAngle`, default pi/2, on its Euclidean circle; an angle at its vertex; a region at the mean of its vertices.

Label offsets are raw screen-pixel deltas with no y-inversion and no baseline compensation: `x = px(anchor) + labelOffsetX`, `y = py(anchor) + labelOffsetY`. (This differs from the Euclid library.) Labels follow their anchors during a drag.

### 7.7 Grid

Only with the `grid` attribute: the app's concentric hyperbolic circles plus radial diameters, in the identity view, beneath everything, as `ExportRenderer.drawGrid` draws it: circles centred on the disk's centre at hyperbolic radii 1, 2, 3, ... (Euclidean radius `tanh(n/2)`, `HyperbolicUtils.hyperbolicRadiusToEuclidean`) for as long as that is below 1 (38 circles in double precision), and 6 diameters 30 degrees apart. Colour `#d9d9d9`, width 0.5px.

## 8. Geometry

Reimplements `src/main/kotlin/poincaresketchpad/geometry/`; see also `docs/GEOMETRY.md`.

**The JS geometry reuses the app's exact tolerances and branch rules**, because parity tests only stay tight if degenerate cases branch identically. In particular:

- the near-diameter threshold for geodesics,
- `EPSILON = 1e-10`, `DISK_CLAMP = 1 − 1e-7` and the disk-interior filter for intersections,
- geodesic–geodesic intersection has no `sign` (at most one point inside the disk),
- geodesic–circle and circle–circle `sign` selection as the app does it (`assignSignAlong` for geodesic–circle: dot product from the midpoint of the two candidates along the chord direction),
- foot of perpendicular = hyperbolic midpoint of the point and its reflection through the geodesic (Euclidean shortcut only for diameters),
- `PerpendicularLine` stores a distinct second point when the input point lies on the parent geodesic,
- `FreePointOn*` parameterisation (`t`, `theta`) exactly as in `geometry/Point.kt`.

### 8.1 Object types

`FreePoint`, `FreePointOnLine`, `FreePointOnRay`, `FreePointOnSegment`, `FreePointOnCircle`, `Midpoint`, `ReflectionPoint`, `Line`, `Ray`, `Segment`, `PerpendicularLine`, `Circle`, `Angle`, `Region`, `GeodesicGeodesicIntersection`, `GeodesicCircleIntersection`, `CircleCircleIntersection`.

Parents and data per type are as in `DiagramSerializer.deserializeObject`. The rule for each, as implemented in `src/geometry.ts`:

- **Points.** `FreePoint` at (x, y). `FreePointOnLine` / `Ray` / `Segment` at `t` along the parent's drawn span (ideal to ideal, point to ideal, point to point; linear on a diameter, angular on an arc); a point on a line or ray is undefined if it falls outside the disk limit. `FreePointOnCircle` at angle `theta` on the Euclidean circle, undefined outside the disk limit. `Midpoint` is the hyperbolic midpoint. `ReflectionPoint` is the reflection of the point through the geodesic (inversion in its circle, or a mirror for a diameter), undefined outside the disk limit.
- **Geodesics.** `Line`, `Ray`, `Segment` through two points; undefined if the points are within `EPSILON`. `PerpendicularLine` through the point and the foot of the perpendicular; when the point is on the parent, the second point is `pointOnPerpendicularAt`: the point `0.5·n` (`n` the normal to the parent's tangent) on the diameter through the origin, mapped back by the Möbius map that takes the point to the origin, so the line is exactly orthogonal.
- **`Circle`.** Centre point and a point on it; hyperbolic radius `d`, Euclidean radius `tanh(d/2)(1-|c|^2)/(1-|c|^2 tanh^2(d/2))`, centre `c(1-tanh^2)/(1-|c|^2 tanh^2)`; undefined if `d` or the denominator is below `EPSILON`.
- **`Angle`.** Parents (arm A, vertex, arm C). Start is the direction of the tangent to the side towards A, and the sweep runs clockwise (in y-up coordinates) to the tangent towards C, in [-2 pi, 0).
- **`Region`.** At least 3 defined vertices.
- **Intersections.** Geodesic-geodesic: the one interior intersection of the two Euclidean circles or lines, if any; undefined if the geodesics are parallel or meet only outside the disk limit. Geodesic-circle and circle-circle: the two Euclidean intersections inside the disk limit, picked by `sign` (`assignSignAlong` for geodesic-circle).

Range checks in intersections. The app tests, for an intersection with a ray or segment, whether the point lies on the ray or segment (`IntersectionUtils.isOnRay` / `isOnSegment`), using the unclamped parameter (`unclampedParameterOnArc`): `t >= -EPSILON` for a ray, and also `t <= 1 + EPSILON` for a segment. The JS does the same. (`parameterOnArc` itself clamps to [0, 1] on an arc and is used for points on a ray or segment.)

### 8.2 Undefined objects

Each object has a runtime `defined` flag. An object with an undefined parent is undefined. Undefined objects are not drawn and reappear when the geometry allows. There is no continuity tracking, exactly as in the app.

## 9. Interaction

Enabled by `interactive`. Dragging points is the only interaction.

- **Draggable:** `FreePoint`, `FreePointOnLine`, `FreePointOnRay`, `FreePointOnSegment`, `FreePointOnCircle`, when visible, unlocked and defined.
- **Input:** Pointer Events, with pointer capture, so mouse, touch and pen all work. `touch-action: none` applies only to the point hit areas, so the page still scrolls elsewhere.
- **Affordance:** a grab cursor and an invisible hit circle of about 12px radius. No visible change to the diagram.
- **Free point:** the pointer position is converted to model coordinates and clamped to a Euclidean radius just under 1, using the app's own limit (`HyperbolicUtils.clampToDisk`, `DISK_CLAMP`). When the pointer leaves the disk the point slides along the limit; it does not freeze.
- **Semi-free point:** the pointer position is projected, in screen space, onto the parent's Euclidean arc (or diameter, or circle), then converted to the app's parameter (`t` or `theta`). Segment and ray points stay within their own range; line points stop at the same near-boundary limit as free points.
- **Recomputation:** after each move, every object with a higher id is recomputed in id order, then the SVG elements are updated in place.
- **`reset()`** restores the saved `x`, `y`, `t` and `theta` values.

## 10. Accessibility

`role="img"` and a `<title>` from `alt`. Keyboard dragging is deferred.

## 11. Testing and shared data

- **Fixtures:** `fixtures/` holds diagram JSON files. `demo.json` is copied from the author's local `custom/diagrams/demo.json`. Small hand-written fixtures cover what it lacks, so that together they exercise every object type: all three intersection kinds, midpoint, perpendicular line, reflection point, points on a line, ray, segment and circle, angles, regions, and styles.
- **Goldens:** `fixtures/golden/`. One Kotlin test under `src/test/kotlin/poincaresketchpad/` loads each fixture and computes every object's coordinates and defined flag. It runs with the normal test suite and compares against the checked-in golden JSON; it rewrites the goldens only with `-PupdateGoldens` (the flag the export snapshot tests already use). The JS tests load the same fixtures and compare within a tight tolerance. This is the only link between the two projects, and it is data, not code.
- **Unit tests:** validation, defaults, sizing rules, disk clipping, branch selection, drag clamping and projection, element behaviour.
- **Manual test:** the demo page.

## 12. Order of work

Done on branch `feature/poincare-sketchpad-js`, since merged into `main`: this spec, scaffold, parse and validation, geometry with the Kotlin golden test, scene and SVG rendering, the custom element, dragging, demo page, CI, docs.
