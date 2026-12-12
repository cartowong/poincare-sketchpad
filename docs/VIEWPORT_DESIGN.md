# Poincaré Sketchpad 2.0.0: Saved and Exported View Design

**Status:** Agreed 2026-12-12, not yet implemented.

## Concepts

- **The view** is one point `a` inside the unit disk, applied as the Möbius map `T(z) = (z − a)/(1 − ā z)`. It is the model point shown at the disk's centre.
- **The default view** is `a = (0, 0)`, the identity.
- The view never changes the geometry's model coordinates.

## View menu

- **No changes.** It keeps Show/Hide Grid, Recenter, Reset View and the table toggles.
- Recenter mode, its hint and the ESC order all work as they do in 1.10.0.

## Changing the view

- As in 1.10.0, only Recenter and Reset View change `a`. There is no zoom or pan. Resizing the window keeps `a`.
- The view is **not part of undo/redo**.
- A separate **view-changed flag** is set only when `a` actually changes value. For example, Reset View when the view is already `(0, 0)` does not set it. Save, Open and New clear it. While it is set, the app asks about unsaved changes on close, Open and New.

## Open and New

- **Open** applies the file's view.
- **New** resets to `(0, 0)`.

## File format

- **Version:** `APP_VERSION` becomes `"2.0.0"`. There is no separate schema field, so the major version is the schema version. The rule is still that the major number must match exactly, so 2.0 rejects 1.x diagram and construction files.
- **The view in diagram files** is a required field, always written:

  ```json
  "viewport": { "centerX": 0.0, "centerY": 0.0 }
  ```

- **These diagram files are rejected as invalid**, with the check made before the current diagram is cleared:
  - a diagram file without `viewport`;
  - a diagram file with `centerX² + centerY² ≥ 1`.
- **Construction files never contain `viewport`.** The field is left out entirely, not written as `null`, even though `encodeDefaults = true`. They carry `version` 2.0.0.

## Export

- **All exports draw what the canvas shows.** That covers Canvas, Custom and headless export. Each object is passed through `T`, and the page still frames the whole disk.
- **The Custom scale slider** still zooms toward the disk centre, which is now the point you recentered on.
- **Headless `--export`** uses the file's saved view.
- **With the view at `(0, 0)`, the output is the same as in 1.10.0**, so the existing goldens stay valid.

## JSON files in the project (all become 2.0.0)

| Files | Change |
|---|---|
| `docs/getting-started/*.json` (9 files) | Version 2.0.0 and the default view. Screenshots not retaken |
| `docs/poincare-sketchpad-js/demo.json` | Version 2.0.0 and the default view |
| `poincare-sketchpad-js/fixtures/*.json` | Version 2.0.0 and the default view. The golden files stay as they are |
| `custom/diagrams/demo.json` (gitignored) | Version 2.0.0 and the default view, upgraded on disk only, not committed |
| `custom/constructions/*.json` (gitignored, 5 files) | Version 2.0.0 only, no view, upgraded on disk only, not committed |

## poincare-sketchpad-js (part of this same change)

- `SUPPORTED_MAJOR` changes from 1 to 2, so the library rejects 1.x files.
- It reads `viewport` without error and ignores it, drawing the identity view.
- Because of that, a web embed will look different from the app's export when the saved view is not `(0, 0)`. Applying the Möbius view in the library is a possible later feature.
- The library stays at 1.0.0, since it has never been released. Its README, SPEC and HANDOFF get matching updates.
- The demo bundle under `docs/poincare-sketchpad-js/` is rebuilt.

## Tests

- **Serializer tests:**
  - the saved view round-trips unchanged;
  - a missing `viewport` is rejected;
  - a centre on or outside the boundary is rejected;
  - constructions do not contain `viewport`;
  - 1.x files are rejected;
  - 2.x files of any minor version are accepted.
- **Export:** a golden file for a recentered view in SVG, PNG and PDF, and a test that headless export uses the saved view.
- **View-changed flag:** set only on a real change, and cleared by Save, Open and New.
- **JS:** the version tests are updated for major 2. Both test suites have to pass.

## Docs

- **`docs/SPEC.md`:**
  - the display and view section;
  - the undo note on recentering;
  - §8.5 View Menu;
  - the export section ("Exports ignore the view" and the scale slider);
  - the file format and version sections.
- **`docs/GETTING_STARTED.md`** and its HTML page are edited together, to say the view is saved and exported.
- **`README.md`** and **`docs/index.html`** lose "(view only)" from the Recenter feature line.
- **`docs/CHANGELOG.md`** gets a 2.0.0 entry that calls out the breaking change: 1.x files no longer open.
- **`docs/HANDOFF.md`** is brought up to date.
- **`docs/RECENTER_PLAN.md`** stays as it is, as a historical record.
