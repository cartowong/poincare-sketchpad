# Plan: Recenter view, remove transformations, grid on by default

Agreed on 2026-12-11. Status: not yet implemented.

## 1. Grid on by default

- The canvas grid is on at launch; the View menu item reads "Hide Grid".
- The Export dialog's "Include grid" checkbox is also on by default.
- Headless `--export` keeps drawing no grid (it produces the goldens and fixtures).
- File → New and File → Open leave the grid's current state alone.

## 2. Remove the Transformation menu

- Delete the Transformation menu and everything behind it: `TransformationMode`, enter/cancel/commit/apply/preview code, the transform snapshot.
- Delete the transformation menu lock in `SketchpadApp` (`lockedMenus`, `disabledBeforeTransform`); keep `onModeChanged` only if apply mode still needs it.
- Keep the Möbius helpers in `HyperbolicUtils`; the view uses them.
- Remove Space+Click and Space+Drag entirely (`spaceHeld`, drag-rotation state, the handlers). There is no view rotation any more.

## 3. View → Recenter (above Reset View)

- The view is a single point `a`: the view transform is the Möbius translation `T(z) = (z - a) / (1 - conj(a) z)`. `viewportTheta` is removed everywhere (canvas, `HitTester`, grid, previews).
- Choosing Recenter cancels any unfinished tool work, then enters recenter mode:
  - hint below the canvas (same style as the apply-mode hint): "Recenter: click the point to move to the center (Esc to cancel)";
  - crosshair cursor, no live preview, tool previews suppressed;
  - a click outside the disk is ignored and the mode stays;
  - a click inside the disk sets `a` to the model point under the cursor (absolute, not composed with the old view), so that point is drawn at the disk center. No hit-test is involved;
  - Esc cancels.
- Recenter works during construction recording, is disabled during apply mode, has no keyboard shortcut. Choosing it again while in recenter mode does nothing.
- Reset View sets `a` back to the origin.
- Only the view changes: model coordinates, undo history and the saved file are untouched. Exports and saved diagrams ignore the view.

## Docs and tests

- SPEC: remove §8.5 and §13; update §4.5 hint, §4.6 grid default, the View menu table, export defaults; state that exports and files ignore the view.
- README and `docs/index.html`: replace the Transformations bullet with "Recenter view — bring any point to the center of the disk (view only)".
- `docs/GETTING_STARTED.md`: rewrite the Möbius step and the "getting around" tip around Recenter; drop `stage-6-moved.json`; screenshot 10 shows the Recenter hint; drop the "do not hold Space" note.
- CHANGELOG: an Unreleased section (Removed: Transformation menu, Space gestures; Added: View → Recenter; Changed: grid on by default). No version bump.
- Tests: adapt `PreviewViewportTest` to the single-point view; add tests that Recenter puts the clicked point at the screen center and that hit-testing finds objects in a recentered view.
- The user updates the screenshot image afterwards.
