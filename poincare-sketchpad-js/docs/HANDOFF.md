# poincare-sketchpad-js — Handoff Document

**Date:** 2026-12-05
**Branch:** `feature/poincare-sketchpad-js`

## Current State

- **Stage:** implemented, not yet released. Everything in `docs/SPEC.md` is built; the release step is pending.
- **Build:** `npm test` (Vitest with happy-dom) and `npm run build` (typecheck, `.d.ts`, `dist/poincare-sketchpad.min.js` as a classic script with global `PoincareSketchpad`, and an ESM build) pass. Runtime dependencies: none.
- **Source:** `parse.ts` (validation and defaults), `hyperbolic.ts` and `geometry.ts` (the app's math, object computation, label anchors), `frame.ts` (square sizing, pixel mapping) and `drag.ts` (drag rules) are DOM-free. `scene.ts` builds the SVG once and updates it in place, `view.ts` owns resize tracking and pointer dragging, `element.ts` defines `<poincare-diagram>` lazily, `index.ts` exports `render()`.
- **Tests:** unit tests per module plus DOM tests for the SVG, dragging and the element, and `test/parity.test.ts`, which compares every `fixtures/*.json` with its golden in `fixtures/golden/` within 1e-9. The goldens are written by the app's Kotlin test `JsGoldenTest` (`-PupdateGoldens` regenerates them).
- **Demo:** `../docs/poincare-sketchpad-js/index.html` (static and interactive diagram, `demo.json`, and a built copy of the minified file). Refresh the copy with `npm run update-demo`. Linked from the landing page `../docs/index.html`.
- **CI:** `.github/workflows/js.yml` runs `npm ci`, `npm test`, `npm run build`.
- **npm:** nothing is published; the name has not been checked.

## Next Steps

1. Release 1.0.0: run `npm run update-demo` and commit the refreshed copy, tag `js-v1.0.0`, attach `dist/poincare-sketchpad.min.js` to the GitHub Release, `npm publish` by hand, then remove the "not yet released" note from `README.md`.
2. Keyboard dragging (deferred, not designed).

## Design Notes

- **Why a custom element and not React:** a React component would make every static page load React.
- **Why reimplement the geometry:** the file stores only free data plus parent IDs. Nothing computed is saved. Tolerances and branch rules are copied from the app so the goldens match.
- **The frame is the whole disk.** The file stores no viewport (the app's Mobius view is session state), so the library draws the identity view.
- **SVG arc flags.** Model y points up and the screen y down, so a model counter-clockwise sweep is SVG `sweep-flag` 0 and a clockwise one is 1 (`sweepFlag = sweep < 0`). Angle sectors use this too, which the app's own SVG export does not (see the root `docs/HANDOFF.md`). Tests recover the arc from the emitted path using the SVG rules and check it.
- **Dragging.** A semi-free point's parameter comes from the app's `parameterOnArc` applied to the pointer's model position, which is the same as projecting onto the parent's Euclidean circle or diameter in screen space (the pixel-to-model map is a similarity). Points on a line or ray that would pass the `DISK_CLAMP` limit stop where the geodesic reaches it (found by bisection).
- **Version policy differs from the app on purpose.** The library also looks at the minor version, to warn when a file is newer than it understands, and fails on unknown object types or style values rather than drawing a wrong picture.
- **MIT, as the app.** The library shares no code with the app.

## Known Issues / Gaps

- The boundary circle (`#808080`, 1px) is the library's own addition; the app's export draws none.
- Label text metrics vary by platform font, as they do in the app.
- Keyboard dragging is not designed yet.
- `render()` throws a `DiagramError` on an invalid diagram (the spec defines the inline error message only for the element).
- Changing any attribute on `<poincare-diagram>` re-renders from the saved positions, so dragged points snap back.
- The grid has 38 concentric circles, most within a few pixels of the boundary, because the app's export draws one per hyperbolic unit until the radius reaches 1.
- Verified visually only by a headless Chrome screenshot of the static and interactive demo diagrams. Dragging, touch and pen are covered by unit tests (happy-dom) only, not tried in a real browser. In particular, `touch-action: none` on SVG hit circles is not reliable in every browser (WebKit especially), so a touch drag may scroll the page instead: try the demo on iOS before a release.
- Arc-shaped rays and segments are not range-checked in intersections, reproducing the app (see `docs/SPEC.md` section 8).
