# Poincaré Sketchpad — Handoff Document

**Date:** 2026-12-12
**Branch:** `release/2.0.0`

## Current State

- **Build:** `./gradlew build` succeeds. `./gradlew test` passes all 120 tests.
- **Code:** All source files for all 10 phases are written (geometry, model, persistence, UI, export). The app has not been manually tested via `./gradlew run` yet.
- **Git:** `.claude/` is gitignored (except `.claude/skills/`).
- **Spec:** `docs/SPEC.md` and `docs/GEOMETRY.md` describe the full application design.
- **Docs:** `README.md` and `docs/` product website (GitHub Pages) are present.
- **Planned site pages:** Getting Started and Download pages, modelled on Euclid Sketchpad's. Plans in `docs/GETTING_STARTED.md` (page text, 15 screenshots to capture, open questions) and `docs/DOWNLOAD_PAGE.md` (Download page and the shared navigation); stage diagrams in `docs/getting-started/`. Screenshots not captured, pages not built.
- **Version:** 2.0.0 (the view is saved in diagram files and drawn in all exports; 1.x files are rejected). Design in `docs/VIEWPORT_DESIGN.md` (implemented 2026-12-12). 1.10.0 added View → Recenter, replacing the Transformation menu and the Space gestures; plan in `docs/RECENTER_PLAN.md`.
- **Sub-project `poincare-sketchpad-js`:** a TypeScript library that shows saved diagrams on web pages as inline SVG (`<poincare-diagram>`, static or with draggable points), sister of `euclid-sketchpad-js`. Implemented, not yet released: see `poincare-sketchpad-js/README.md`, its `docs/SPEC.md` and `docs/HANDOFF.md`; demo page in `docs/poincare-sketchpad-js/`. It shares only data with the app: fixtures and goldens in `poincare-sketchpad-js/fixtures/`, written by `JsGoldenTest`.
- **CI/CD:** GitHub Actions workflows in `.github/workflows/` — `ci.yml` runs the Gradle tests on PRs and skips PRs that only touch `poincare-sketchpad-js/` (except its `fixtures/`, which the golden test reads); `js.yml` runs the library's `npm test` and `npm run build` on PRs that touch `poincare-sketchpad-js/`; `release.yml` builds DMG and MSI installers on `v*` tag push and creates a GitHub Release.

## Package Structure

```
src/main/kotlin/poincaresketchpad/
  Main.kt                          # APP_NAME, APP_VERSION, entry point
  geometry/                        # Pure math (no JavaFX)
    GeometricObject.kt             # Sealed interface (no distanceFrom)
    HyperbolicUtils.kt             # Core hyperbolic math (~380 lines)
    Point.kt                       # PointLike, FreePoint, FreePointOn*, Midpoint, ReflectionPoint
    Geodesic.kt                    # GeodesicLike, Line, Ray, Segment, PerpendicularLine
    Circle.kt                      # Hyperbolic circle with Euclidean representation
    Intersection.kt                # GeodesicGeodesic, GeodesicCircle, CircleCircle intersections
    IntersectionUtils.kt           # Euclidean intersection algorithms + disk filtering
    Angle.kt                       # Tangent-based angle computation
    Region.kt                      # Gauss-Bonnet area
    MeasurementUtils.kt            # Hyperbolic measurement formulas
  model/
    ObjectMetadata.kt              # Per-object mutable state (incl. style fields) + getObjectAnchor
    GeometricObjectManager.kt      # Object map, add/remove/move/propagate/snapshot, styleSettings
    StyleSettings.kt               # Application-level default styles per object category
    StyleUtils.kt                  # Shared color/size/thickness maps
    UndoManager.kt                 # Snapshot-based undo/redo
    ConstructionRecorder.kt        # Recording lifecycle
    ConstructionApplicator.kt      # Apply constructions with ID remapping
  persistence/
    DiagramSerializer.kt           # JSON serialization with model:"poincare" validation
    ConstructionSerializer.kt      # Construction save/load
  ui/
    Tool.kt, Toolbar.kt            # Tool interface and toolbar
    ToolUtils.kt                   # resolveOrCreatePoint, constructIntersection
    PointTool.kt                   # Point creation tool
    SelectionTool.kt               # Selection and drag tool
    GeodesicTool.kt                # Line/Ray/Segment tool with arc previews
    CircleTool.kt                  # Circle tool
    AngleTool.kt                   # Three-click angle tool
    RegionTool.kt                  # Multi-click polygon tool
    LabelTool.kt                   # Label assignment and drag tool
    DiskCanvasPane.kt              # Main canvas (disk rendering, viewport, apply/transform modes)
    GeometryRenderer.kt            # 5-pass renderer (regions, angles, geodesics, points, labels)
    HitTester.kt                   # Screen-pixel hit-testing with intersection cache
    Sidebar.kt                     # Object list, constructions table, measurements table
    SketchpadApp.kt                # Full app shell with menus
  export/
    ExportDialog.kt                # Canvas/Custom export dialog (PNG/SVG/PDF)
    ExportRenderer.kt              # Shared export walker (grid + 5 passes); returns warnings
    ExportCanvas.kt                # Internal drawing interface, PathSegment, PageGeometry
    PngExportCanvas.kt             # JavaFX scene graph + Node.snapshot backend
    SvgExportCanvas.kt             # Manual SVG XML backend
    PdfExportCanvas.kt             # Apache PDFBox backend (Béziers, DejaVu Sans labels)
    HeadlessExportApp.kt           # CLI --export mode

src/test/kotlin/poincaresketchpad/
  geometry/
    HyperbolicUtilsTest.kt         # 27 tests
    GeodesicTest.kt                # 7 tests
    CircleTest.kt                  # 4 tests
    IntersectionTest.kt            # 8 tests
    MeasurementUtilsTest.kt        # 5 tests
    JsGoldenTest.kt                # 5 tests (goldens for poincare-sketchpad-js; -PupdateGoldens rewrites)
  model/
    GeometricObjectManagerTest.kt  # 6 tests
    UndoManagerTest.kt             # 5 tests
  persistence/
    DiagramSerializerTest.kt       # 13 tests (incl. saved view, version rules)
    ConstructionSerializerTest.kt  # 6 tests (no viewport in constructions, 1.x rejected)
  ui/
    PreviewViewportTest.kt         # 7 tests (previews and grid in a recentered view)
    RecenterTest.kt                # 8 tests (recenter mode on DiskCanvasPane, hit-testing in a recentered view, view-changed flag)
  export/
    ExportRendererSnapshotTest.kt  # 11 tests (PNG/SVG goldens in src/test/resources/export-golden/, one recentered view; recentered grid has no straight lines)
    PdfExportTest.kt               # 6 tests (parse back with PDFBox)
    HeadlessExportTest.kt          # 1 test (headless export draws the file's saved view)
    ExportNumberFormatTest.kt      # 1 test (SVG numbers ignore the system locale)

src/main/resources/fonts/DejaVuSans.ttf  # PDF label font (DejaVu Fonts 2.37)
```

## Architecture Notes

- **Sister project to EuclideanSketchpad.** Same technology stack (Kotlin, JavaFX, Gradle, kotlinx.serialization, AtlantaFX). Parallel folder structure. Separate Git repository.
- **Poincare disk model.** All geometry lives in the open unit disk `{z : |z| < 1}`. Geodesics are arcs of Euclidean circles orthogonal to the boundary (or diameters). Hyperbolic circles are Euclidean circles with shifted centers.
- **No `distanceFrom` on geometry objects.** Hit-testing is done entirely in screen-pixel space by the UI layer, not by the geometry classes. This avoids the metric distortion problem near the boundary.
- **The view is a single point `a`, not a pan/zoom.** `DiskCanvasPane.viewportA` holds it; every model point is drawn at the Möbius translation `T(z) = (z - a) / (1 - conj(a) z)`. There is no view rotation and no scroll-wheel zoom — the disk auto-fills available space. The view never touches model coordinates or undo history; it is saved in diagram files and drawn by exports.
- **The view is saved and exported (2.0.0).** `SerializedDiagram.viewport` (`centerX`, `centerY`) is required in diagram files and omitted (`@EncodeDefault(NEVER)`, null) in construction files. `DiagramSerializer.validate` rejects a missing viewport or one with `x² + y² ≥ 1` before the caller clears the diagram; `deserialize` returns the view and `SketchpadApp` Open applies it with `DiskCanvasPane.loadViewport`. `DiskCanvasPane.viewChanged` is set only when `a` changes value (not by resize) and is cleared by Save (`markViewSaved`), Open and New (`loadViewport`); the close and `confirmUnsaved` prompts check it next to `undoManager.hasUnsavedChanges()`. It is not part of undo. `ExportSettings.viewportA` carries the view: `ExportRenderer` passes every point, geodesic, circle, region vertex, angle vertex, label anchor and the grid through `T` with the same math as the canvas (`HyperbolicUtils.mobiusTransform`, `euclideanCircle`, `mobiusRotationAt`), and with `a = (0, 0)` the output is byte-identical to 1.10.0. Headless export (`HeadlessExportApp.exportAll`) uses the saved view. `poincare-sketchpad-js` reads and ignores `viewport`, so an embed differs from the export when the saved view is not `(0, 0)`.
- **Recenter mode.** View → Recenter calls `DiskCanvasPane.enterRecenterMode()`: it runs the active tool's `onEscapePressed` (so no half-built object survives), shows the hint on the shared `hintLabel`, sets a crosshair cursor, and ignores tool, hover, and right-click handling. A click inside the disk sets `viewportA = screenToModel(click)` (absolute, not composed) and ends the mode; the drag and release of that same press are swallowed, or the selection tool would move selected points; Esc also ends it. `SketchpadApp` disables the menu item while apply mode is active (via `onModeChanged`, now fired only by apply mode); starting apply mode leaves recenter mode. Reset View and File → New set `a` back to the origin; File → Open sets it to the file's saved view.
- **`GeodesicLike` replaces `LinearLike`.** Geodesic objects store their Euclidean arc representation (center, radius, isDiameter) in addition to defining points.
- **All intersections reduce to Euclidean circle-circle/line-circle.** Since geodesics and hyperbolic circles are both Euclidean circles (or lines) in the Poincare model, intersection algorithms use Euclidean math then filter to the disk interior.
- **Range checks on rays and segments use `unclampedParameterOnArc`.** `IntersectionUtils.isOnRay` / `isOnSegment` decide whether an intersection candidate lies within a ray or segment. They must use `HyperbolicUtils.unclampedParameterOnArc`, not `parameterOnArc`: the latter clamps to [0, 1] on arcs (points on a ray or segment, and label anchors, rely on that), so a range check on it never rejects. The unclamped ratio is safe because the in-disk part of a geodesic's circle spans less than π from the circle's center, so the angle differences never wrap. `poincare-sketchpad-js` mirrors this.
- **Geodesic-geodesic intersection needs no `sign` field.** Two distinct geodesics intersect in at most one point inside the disk.
- **Geodesic-circle sign disambiguation uses dot product.** Both intersection points lie on the geodesic, so cross-product disambiguation is degenerate. Uses `assignSignAlong` (dot product from midpoint of the two candidates along the chord direction) instead.
- **Serialization includes `"model": "poincare"`.** Files without this field or with a different model are rejected. Json config uses `encodeDefaults = true` to ensure the model field is always serialized.
- **UI-facing app name uses the diacritic: "Poincaré Sketchpad".** The `APP_NAME` constant (`"PoincareSketchpad"`) is ASCII-only for serialization compatibility. All user-visible strings (window title, About dialog, error messages) use `"Poincaré"` with the Unicode escape `\u00E9`. The macOS app bundle file stays `Poincare Sketchpad.app` (`imageName`): jpackage's DMG layout script cannot find a volume with a non-ASCII name, so an accented `imageName` loses the Applications shortcut. The menu bar name (`--mac-package-name`, CFBundleName) is "Poincaré Sketchpad".
- **Three built-in constructions** (no Parallel Line): Midpoint, Perpendicular Line, Reflection Point.
- **Grid is concentric hyperbolic circles + radial diameters**, not a square grid. Follows the Mobius viewport transform.
- **Model-space angles = JavaFX angles.** The Y-flip from model→screen and the `atan2` negation for JavaFX cancel out. Never negate model-space `atan2` results when passing to JavaFX `Arc`. This was the root cause of several rendering bugs.
- **Angle sweep is negative (CW).** `sweepAngleRadians` is in [-2π, 0) — clockwise from tangent-to-A to tangent-to-C. `measureDegrees()` negates it to return a positive value.
- **Label offsets are raw screen-pixel deltas, not y-inverted.** `labelOffsetX/Y` are added directly to the anchor's screen position: `text.x = sx + offsetX`, `text.y = sy + offsetY`. The default `offsetY = -10.0` means 10px UP in screen coords. The EuclideanSketchpad version uses `scaleY = -1.0` on text and a corresponding `baselineShift` in export, but PoincareSketchpad renders text directly in screen coords with no flip — so no negation or baseline compensation is needed anywhere. The LabelTool must use `modelToScreen` (with Möbius viewport); there is no per-axis version, because the view transform mixes x and y. Tool previews go through the `GeometryRenderer.createPreview*` helpers for the same reason.
- **`ArcTo` sweep flag is `sweep < 0`, not `sweep > 0`.** When building region paths with `ArcTo` elements, the model-space sweep sign does not directly map to `sweepFlag`. The SVG/JavaFX `ArcTo` uses sweep flag + large arc flag to select among 4 candidate arcs (2 circles × 2 arcs each). `sweepFlag = sweep < 0` selects the correct orthogonal circle. The `ExportRenderer` had this right; `GeometryRenderer` had it inverted. Segments avoid this issue entirely because `createScreenArc` uses `Arc` with an explicit center.
- **`PerpendicularLine` must store distinct `x1,y1` and `x2,y2`.** The renderer (`renderGeodesic`) early-returns when the two defining points are coincident. When the input point lies on the parent geodesic, the foot of perpendicular equals the point, so `recompute()` must override `x2,y2` with a distinct point along the perpendicular direction. Without this, the perpendicular line is invisible (both committed and in preview).
- **`footOfPerpendicular` uses reflect + hyperbolic midpoint.** The foot of perpendicular from P to a geodesic G is the hyperbolic midpoint of P and its reflection through G (via circle inversion). A previous implementation incorrectly used the Euclidean nearest point on the arc circle, which is NOT the hyperbolic perpendicular foot. The Euclidean shortcut only works for diameters (handled separately).
- **LabelTool click-vs-drag detection.** `hitTestLabel` runs before the general `hitTest`, so label text intercepts clicks on the underlying object. For angles and regions, the label text overlaps the only clickable area (arc sector / polygon interior). The fix: track mouse displacement and treat sub-threshold (< 3px) presses on a label as a click (toggle visibility) rather than a drag.

- **Per-object styling.** Each object has `color`, `size`, `strokeStyle`, `strokeThickness` fields in `ObjectMetadata`. `StyleSettings` holds application-level defaults per category (Point, Geodesic, Circle, Angle, Region), applied automatically in `addObject()`. The Style menu is dual-purpose: when objects of the matching category are selected, it applies the style change to those objects' `ObjectMetadata` (with undo checkpoint and re-render); when nothing matching is selected, it updates the `StyleSettings` default for newly created objects. Right-click context menu also changes styles on selected objects. Styles serialize in diagram JSON with nullable fields for backward compat. Construction files strip styles. `StyleUtils` provides shared color/size/thickness mappings used by both `GeometryRenderer` and `ExportRenderer`.

- **Export walker.** `ExportRenderer` walks the diagram once (background, disk clip, grid, 5 object passes) and draws through the internal `ExportCanvas` interface; `PngExportCanvas`, `SvgExportCanvas`, and `PdfExportCanvas` are the backends. Arc primitives (`sector`, `PathSegment.ArcTo`) carry center/radius/startAngle/sweep in the y-up convention (point at t is `(cx + r cos t, cy - r sin t)` in screen coords). The PDF backend applies a page-level y-flip + crop-offset transform so walker coordinates map 1:1 to points, converts arcs to ≤ 90° Béziers, and embeds a DejaVu Sans subset; unsupported label characters become `?` and `ExportRenderer.export` returns warnings (shown in a GUI alert / printed headless). PNG and SVG output is locked by golden tests: after an intentional rendering change, regenerate with `./gradlew test --tests '*ExportRendererSnapshotTest*' -PupdateGoldens` and review the diff. The test JVM pins `prism.order=sw` because GPU and software pipelines antialias differently, and PNG goldens are rendered with labels hidden because label glyphs rasterize differently per OS (label placement is pinned by the SVG goldens). CI runs the tests on macOS and Windows.
- **Backspace deletes through a scene key handler, not an accelerator.** The Delete menu item's accelerator is the Delete key (a menu item holds only one). A `KEY_PRESSED` handler (not a filter) on the scene in `SketchpadApp` fires the same menu item on plain Backspace, skipping it when a `TextInputControl` has focus so text editing keeps the key. `MenuItem.fire()` ignores the disabled state, so the handler also checks `deleteItem.isDisable`.

## Known Issues / Gaps

- **CI path filters vs branch protection.** If branch protection on `main` requires the Gradle `test` check, a PR that only touches `poincare-sketchpad-js/` will wait on it forever, because `ci.yml` skips such PRs. Not a problem now: `main` had no branch protection or rulesets on 2026-12-10. Remember it before making the check required.
- **Perpendicular at a point on its parent is slightly off.** When the point lies on the parent geodesic, `HyperbolicUtils.perpendicularGeodesic` returns the geodesic through `p` and `p + 0.1·n` (`n` the Euclidean normal), which is not exactly orthogonal to the parent (a tangent dot product of about 0.07 in a test case, where 0 is orthogonal). Canvas, export and `poincare-sketchpad-js` agree on this curve, so fixing it means changing both and regenerating the JS goldens. Present since before 2.0.0.
- **Compiler warnings.** A few unused parameter and name-shadowing warnings exist (HyperbolicUtils, ExportRenderer, GeometryRenderer, Sidebar). Non-blocking.
- **Custom export not manually tested.** The rectangular crop, scale slider, overlay, and aspect ratio lock have been implemented but not yet verified via `./gradlew run`.
- **Label drag not manually verified.** The Y-sign and viewport bugs have been fixed in code but not yet confirmed via `./gradlew run`.
- **PDF export GUI path not manually verified.** The PDF radio, `*.pdf` filter, and missing-glyph warning alert have not been exercised via `./gradlew run`. Headless and jpackage app-image export were verified.
- **ESC handling relies on canvas focus.** `DiskCanvasPane` calls `requestFocus()` when entering apply mode and recenter mode. If a future mode entry path bypasses this, ESC won't reach the canvas's key handler. The "Cancel Recording" menu item has no accelerator — recording cancellation is handled via `onEscapeFallthrough` as the lowest-priority ESC handler.
