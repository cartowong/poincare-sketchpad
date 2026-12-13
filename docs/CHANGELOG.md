# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/), and this project adheres to [Semantic Versioning](https://semver.org/).

## [Unreleased] - 2026-12-13

### Added

- Getting Started page on the website: draw, measure, recenter, export and record an equilateral triangle, with screenshots and live diagrams
- Download page on the website, with first-launch steps for macOS

### Changed

- The website's home page has a navigation bar shared with the new pages, and its Support link opens the support page

## [2.0.1] - 2026-12-12

### Changed

- Updated the app screenshot in the README and on the website

### Fixed

- A perpendicular line built at a point on its parent line now meets the parent at exactly 90°; before, it was a few degrees off. `poincare-sketchpad-js` draws the corrected line too

## [2.0.0] - 2026-12-12

### Added

- Diagram files save the view (the point shown at the center of the disk), and **File → Open** applies it. **File → New** resets it
- All exports (Canvas, Custom and headless `--export`) draw the view you see on the canvas; the Custom scale slider zooms toward the point you recentered on. Headless export uses the view saved in the file
- Changing the view counts as an unsaved change: the app asks before closing, **File → Open** and **File → New**. The view is still not part of undo/redo

### Changed

- **Breaking: files from 1.x no longer open.** The diagram file format now requires a `viewport`, so the major version changes: 2.0 rejects 1.x diagram and construction files, and 1.x rejects 2.0 files. Diagram files without a `viewport`, or with one on or outside the disk boundary, are rejected as invalid. To reuse an older file, add `"viewport": {"centerX": 0.0, "centerY": 0.0}` to a diagram and set `"version"` to `"2.0.0"` (construction files need only the version)
- **Breaking:** `poincare-sketchpad-js` accepts only major version 2 files
- `poincare-sketchpad-js` reads the saved `viewport` and ignores it, so a web embed shows the default view
- The macOS menu bar shows the app name as "Poincaré Sketchpad", with the accent

## [1.10.0] - 2026-12-11

### Added

- **View → Recenter** brings any point to the center of the disk. It changes only the view: model coordinates, undo history, exports, and saved files are untouched

### Changed

- The grid is on by default, and the Export dialog's "Include grid" checkbox starts checked. File → New and File → Open leave the grid as it is
- **View → Reset View** returns the view to the original center

### Removed

- The Transformation menu (Möbius and Rotation); use View → Recenter to look at another part of the plane
- The Space+Click and Space+Drag view gestures

## [1.9.0] - 2026-12-10

### Added

- **View → Reset View** undoes Space-click and Space-drag view moves
- `LICENSE` file with the GNU General Public License v3.0; the README named the wrong license

### Changed

- `poincare-sketchpad-js` no longer checks the minor version of a diagram file: any file from the same major version is accepted without a console warning

### Fixed

- **File → New** and **File → Open** reset the view and clear the selection
- The toolbar, side panes, and all menus that can change the diagram (with their keyboard shortcuts) are disabled during a transformation; using them could corrupt the undo history. The Transformation menu is also disabled while a construction is being applied
- The Object List and Measurements tables are refreshed after a transformation
- Circle and angle previews shown while applying a construction appear in the right place
- The grid is drawn correctly after the view is moved
- SVG export writes decimal points on systems that use decimal commas
- Previews of the point, line, ray, segment, circle, angle and region tools appear in the right place after the view is moved with Space-click or Space-drag, and the region tool closes the polygon at the first point as drawn on screen
- Angles in exported SVG files are drawn as arcs centered on the vertex, matching PNG and PDF

## [1.8.0] - 2026-12-06

### Added

- Backspace deletes the selected objects, like the Delete key. The key labeled "delete" on Mac keyboards sends Backspace, so it previously did nothing
- Product website: the hero diagram is a live, interactive `poincare-sketchpad-js` figure with a key naming each part of the construction; the app screenshot moves to its own section, and the key samples are drawn in hyperbolic shapes

## [1.7.1] - 2026-12-05

### Added

- `poincare-sketchpad-js`, a companion TypeScript library that shows saved diagrams on web pages as inline SVG, static or with draggable points (`<poincare-diagram>` element and `PoincareSketchpad.render`), with a demo page on the product website. Not yet published to npm
- `JsGoldenTest`, which writes and checks the geometry goldens the library's tests compare against
- CI workflow `js.yml` for the library; the Gradle workflow now skips library-only pull requests

### Fixed

- Rays and segments drawn as arcs no longer intersect lines, circles, and other geodesics beyond their endpoints (they were treated as full lines; only those through the disk center were checked). Saved diagrams that contain such an out-of-range intersection point will show it as undefined
- `poincare-sketchpad-js` has the same fix, and the demo page's bundled copy is refreshed

## [1.7.0] - 2026-11-26

### Added

- PDF export: a third Format option (PDF) in the Export dialog and in headless export, which now writes 6 files. Output is a single vector page of exactly W×H points with the same crop and transparent-background behavior as SVG
- PDF labels use the bundled DejaVu Sans font, embedded as a subset; characters the font cannot display are replaced with `?` and the export shows a warning
- PDF metadata: title is the output file name, creator is "Poincaré Sketchpad" and the app version
- Apache PDFBox 3.0.8 dependency and DejaVu Fonts license in `THIRD_PARTY_NOTICES`

### Changed

- Export rendering refactored into a shared walker (`ExportCanvas`) with PNG, SVG, and PDF backends, guarded by golden snapshot tests for PNG and SVG
- Product webpage cross-references Riemann Sketchpad

## [1.6.0] - 2026-11-14

### Changed

- Style menu now applies to selected objects: when objects of the matching category are selected, style changes modify those objects instead of updating defaults

## [1.5.0] - 2026-11-08

### Changed

- Menu bar order: File, Action, Construction, Style, Transformation, View, About (Style and Transformation now precede View)

## [1.4.0] - 2026-11-08

### Changed

- Delete action shortcut changed from Cmd+D to the Delete key

## [1.3.0] - 2026-11-08

### Added

- Per-object styling: color, size, stroke style, and stroke thickness properties on `ObjectMetadata`
- Style menu (between View and Transformation) with sub-menus for Point, Geodesic, Circle, Angle, and Region default styles
- Right-click context menu on canvas and object list table to change styles of same-type selected objects
- `StyleSettings` class for application-level default styles applied to newly created objects
- Color palette: black, brown, green, purple, red, yellow
- Point size options: small (3px), medium (4px), large (6px)
- Angle arc radius options: small (20px), medium (25px), large (30px)
- Stroke thickness options: thin (1px), normal (2px), thick (3px)
- Dashed stroke style option (6px dash, 4px gap)
- Style fields (`color`, `size`, `strokeStyle`, `strokeThickness`) in serialized metadata with backward-compatible defaults
- Backward compatibility: old files without style fields load with type-aware color defaults (green for angles, yellow for regions)

## [1.2.0] - 2026-11-08

### Changed

- Implement modifier-click selection behavior: plain click single-selects (deselects all others), Cmd/Ctrl+click toggles without affecting other selections. Applies to both canvas (SelectionTool) and Object List table (Sidebar)
- Update Euclidean Sketchpad link to Euclid Sketchpad in README

## [1.1.0] - 2026-11-08

### Changed

- UI-facing app name now uses the diacritic mark: "Poincaré Sketchpad" (window title, About dialog, error messages)
- Selection behavior: plain click now selects only the clicked object (deselecting all others). Modifier+click (Cmd on macOS, Ctrl on others) toggles selection without affecting other objects. Applies to both canvas and Object List table

## [1.0.2] - 2026-11-07

### Fixed

- `footOfPerpendicular()` now uses the correct hyperbolic construction (reflect + hyperbolic midpoint) instead of an incorrect Euclidean nearest-point-on-circle projection, fixing PerpendicularLine foot placement and ensuring circles through the foot are tangent to the geodesic

## [1.0.1] - 2026-11-07

### Fixed

- ESC key now cancels construction apply mode (canvas requests focus on entering apply mode)
- ESC key now cancels transformation mode (canvas requests focus on entering transformation mode)
- Removed Escape accelerator from "Cancel Recording" menu item to prevent it from intercepting ESC when higher-priority handlers (apply mode, transformation mode, tool cancel) should take precedence

## [1.0.0] - 2026-11-07

### Changed

- Gradle project version now extracted from `APP_VERSION` in Main.kt instead of being hardcoded

### Added

- Poincare disk model geometry engine (geodesics, circles, intersections, angles, regions)
- 9 construction tools: Select, Point, Segment, Ray, Line, Circle, Angle, Region, Label
- Snapshot-based undo/redo system
- Custom construction recording, saving, loading, and applying with preview
- 3 built-in constructions: Midpoint, Perpendicular Line, Reflection Point
- Möbius translation and rotation transformations with live preview
- Object list, measurements table, and custom constructions table sidebars
- PNG and SVG export (Canvas and Custom methods) with headless CLI mode
- Custom export with rectangular crop, aspect ratio lock, and scale slider
- Export overlay on canvas showing crop region with letterbox and scale label
- Hyperbolic grid (concentric circles + radial lines), toggleable via View menu
- JSON serialization for diagrams and constructions with model validation
- README, product website for GitHub Pages (landing page, privacy policy, support)
- GitHub Actions CI (test on PR) and release workflow (DMG + MSI on tag push)
- Application specification (spec/SPEC.md) and geometry engine specification (spec/GEOMETRY.md)
