# Getting Started — content draft

This is the source text and asset list for a planned "Getting Started" page on the product website, modelled on the Getting Started page of Euclid Sketchpad (`euclid-sketchpad` repository, `docs/GETTING_STARTED.md` and `docs/getting-started/index.html`). The page will be `docs/getting-started/index.html`; once it is built from this text, change both together.

**Status**

- Text: drafted on 2026-12-06 and checked against the source code (`ui/SketchpadApp.kt`, `ui/DiskCanvasPane.kt`, `ui/Sidebar.kt`, `ui/*Tool.kt`, `export/ExportDialog.kt`) and `docs/SPEC.md`. It has not been followed click by click in the running app.
- Stage diagrams: written to `docs/getting-started/` (see [Stage files](#stage-files)). Every file opens through `DiagramSerializer.deserialize`, renders through the headless export, and renders through `poincare-sketchpad-js` without warnings. The numbers quoted in the text were computed with the app's own `MeasurementUtils`.
- Screenshots: **not captured yet.** 15 are needed, listed under [Capturing the screenshots](#capturing-the-screenshots), to be saved in `docs/images/getting-started/`.
- Page: **not built yet.** See [Notes for the design session](#notes-for-the-design-session) and `docs/DOWNLOAD_PAGE.md` for the site-wide navigation that comes with it.

**Conventions for the page**

- Screenshots are macOS, no window shadow, grid off, no annotations baked in. The window is at its opening size, 1440×720. If they are taken on a non-Retina display they are 1×; the page then shows each image at its pixel size or smaller, never enlarged (as on the Euclid page).
- Each `[Screenshot: …]` line marks where an image goes; the text after the file name is its alt text.
- Each `[Live diagram: …]` line marks a `<poincare-diagram>` figure loaded from a stage file.
- Tip boxes are marked `> **Tip**`.
- UI names are bold and spelled exactly as in the app.
- **Product name:** the website writes **Poincare Sketchpad**, without the accent (decided 2026-12-06). The app keeps "Poincaré Sketchpad" in its window title and About menu; the page does not quote those. The mathematical terms keep their accent: "Poincaré disk".

---

## Page text

# Getting started

In about ten minutes you will draw an equilateral triangle with the construction from the first proposition of Euclid's *Elements*, inside the Poincaré disk. The construction still works, but the triangle comes out different: its angles add up to less than 180°. You will measure it, move it with a Möbius transformation, save it, and turn it into a construction you can reuse.

If you have not installed Poincare Sketchpad yet, [download it](../download/index.html) first. Shortcuts on this page are written for macOS; on Windows, use Ctrl in place of ⌘.

## The window

[Screenshot: `01-window.png` — The Poincare Sketchpad window with a finished triangle in the disk and all three tables filled in.]

Markers for this screenshot (added by the page design as an overlay):

1. **Menu bar** — File, Action, Construction, Style, Transformation, View, About.
2. **Toolbar** — the nine drawing tools.
3. **Canvas** — the white disk, where you draw.
4. **Object List** — every object in the diagram, one per row.
5. **Custom Constructions** — constructions you have loaded.
6. **Measurements** — lengths, angles and areas you have asked for.

The tools, from left to right, are **Select**, **Point**, **Segment**, **Ray**, **Line**, **Circle**, **Angle**, **Region** and **Label**. Hover over a button to see its name.

[Screenshot: `02-toolbar.png` — The toolbar with its nine tool buttons.]

The white disk is the whole hyperbolic plane. Its edge is infinitely far away: nothing can be placed on it or beyond it, and a click on the gray area outside the disk does nothing. Near the edge, short distances on screen are long distances in the plane.

## 1. Draw an equilateral triangle

Start with a segment.

1. Click **Point**, then click two places in the lower half of the disk, side by side, about a third of the disk apart.
2. Click **Label**, then click the left point and the right point. They are named A and B.
3. Click **Segment**. Click A, then B.

[Screenshot: `03-segment.png` — Points A and B joined by a segment that bends slightly upward.]

The segment bends. In the Poincaré disk the shortest path between two points is an arc of a circle that meets the edge of the disk at right angles. Only a segment on a line through the center of the disk is drawn straight.

**Ray** and **Line** work the same way as **Segment**: two clicks. A line runs from edge to edge; a ray starts at the first point and runs to the edge.

Now draw two circles, each centered on one end of the segment and passing through the other.

4. Click **Circle**. Click A (the center), then B (a point on the circle).
5. Click B, then A.

Look at where A sits in its circle: below and to the left of the middle, toward the edge of the disk. The circle is the set of points at the same distance from A, and distances grow toward the edge, so the circle reaches less far on that side.

The circles cross at two places. Each crossing is a point you can build on.

6. Click **Point** and move the pointer to the upper crossing. A gray dot appears when you are close enough. Click it.
7. Click **Label**, then click the new point. It is named C.

[Screenshot: `04-intersection.png` — Two overlapping circles with a gray dot under the pointer at their upper crossing.]

8. Click **Segment**. Click A, then C. Click B, then C.
9. Side AC now runs through the label A. Click **Label** and drag the label A to the left of the point.

[Screenshot: `05-triangle.png` — Triangle ABC, with curved sides, drawn inside two overlapping circles.]

All three sides are radii of equal circles, so the triangle is equilateral. Euclid's argument never uses parallel lines, so it holds in the hyperbolic plane too. The triangle also stays equilateral:

10. Click **Select** and drag A or B.

The circles, point C and the triangle follow. C cannot be dragged, because it is defined by the circles. Try it here:

[Live diagram: `docs/getting-started/stage-3-triangle.json`, interactive, background white, with a Reset button. Alt text: Triangle ABC inside two overlapping circles in the Poincaré disk; points A and B can be dragged.]

> **Tip — getting around.** There is no zoom: the disk always fills the canvas. Hold Space and click a point to bring it to the middle of the view, or hold Space and drag to turn the disk. This changes only your view, not the diagram. **Action → Undo** (⌘Z) takes back the last step, and Esc cancels a shape you have started.

> **Tip — points that slide.** Click a line or a circle with the **Point** tool to make a point that stays on it and can be dragged along it. The other tools do not attach to lines and circles this way; they snap only to existing points and crossings.

## 2. Tidy up

The circles have done their job. Hide them.

1. Click **Select**. Click one circle, then hold ⌘ and click the other.
2. Choose **Action → Hide** (⌘I).

[Screenshot: `06-hidden.png` — Triangle ABC with the circles hidden.]

Hide, do not delete. A hidden object is still part of the construction, so C is still where the circles cross. **Action → Delete** (or press Delete) removes an object together with everything built from it: deleting a circle would take C and two sides of the triangle with it.

Next, make the triangle stand out.

3. Click one side, then hold ⌘ and click the other two.
4. Right-click the canvas. Choose **Color → Red**.
5. Right-click again. Choose **Stroke Thickness → Thick**.

[Screenshot: `07-style-menu.png` — Three selected sides of the triangle with the right-click menu open on Color.]

The right-click menu appears when everything selected is the same kind of object. The **Style** menu offers the same choices, under **Point**, **Geodesic**, **Circle**, **Angle** and **Region**; segments, rays and lines are all geodesics.

> **Tip.** With nothing selected, the **Style** menu sets the style for objects you draw from then on.

## 3. The Object List

The table on the left lists every object in the diagram. Each row shows the object's **ID**, its **Type**, the IDs of its **Parents** (the objects it was built from), and its **Label**.

- Click a row to select the object on the canvas. Hold ⌘ to select several.
- Untick **Show** to hide an object.
- Tick **Show hidden objects** above the table to list hidden objects again. Tick an object's **Show** box to bring it back.
- Double-click a **Label** cell to rename the object.
- Click **X** in the **Del** column to delete an object and everything built from it.

[Screenshot: `08-object-list.png` — The Object List with "Show hidden objects" ticked; the two circle rows have their Show boxes unticked.]

## 4. Measure

First give the triangle an interior and mark its three angles.

1. Click **Region**. Click A, B and C, then click A again to close the shape.
2. Click **Angle**. Click A, then B, then C. This marks angle ABC, with B as the vertex.
3. Mark the other two angles the same way: click B, C, A, then click C, A, B.

Now measure.

4. Click **Select**. Click a side, then hold ⌘ and click the other two sides, the three angle marks, and the inside of the triangle.
5. Choose **Action → Measure** (⌘M).

The **Measurements** table on the right shows the length of each side, each angle in degrees, and the area. The three sides are equal, 1.45 each, and so are the three angles: 46.1°.

[Screenshot: `09-measure.png` — The filled triangle with three angle marks, beside the Measurements table showing three lengths of 1.45, three angles of 46.1° and an area of 0.73.]

Add up the angles: 138.4°, short of 180° by 41.6°. Every triangle in the hyperbolic plane falls short of 180°, and the shortfall, measured in radians, is the triangle's area: 41.6° is 0.73 radians, the area in the table.

6. Drag B away from A. The sides grow, the angles shrink, and the area grows. The area can never pass π (3.14), however large the triangle.

You can also measure a circle, which gives its circumference. Each circle you drew has radius 1.45 and circumference 12.71; on a flat plane it would be 9.13.

> **Tip.** An angle is measured clockwise from the first point you click to the third. If you see 313.9° where you expected 46.1°, click the points in the opposite order.

## 5. Move the whole picture

The center of the disk is not a special place in the hyperbolic plane. A Möbius transformation moves the whole plane, keeping every length and every angle.

1. Choose **Transformation → Möbius**. A hint at the bottom of the canvas reads "Möbius: click inside the disk to set point a".
2. Move the pointer around the disk. The diagram follows: the point under the pointer would be moved to the center, and everything else with it.
3. Click up and to the right of the center, about a third of the way to the edge.

[Screenshot: `10-mobius.png` — The disk during a Möbius transformation: the pointer up and to the right of the center, the triangle moved down and to the left, smaller and lopsided, and the hint "Möbius: click inside the disk to set point a".]

The triangle now looks smaller and lopsided, but the **Measurements** table still shows 1.45, 46.1° and 0.73. It is the same triangle in a different place. Try it here: drag A or B, and watch how the shape changes near the edge.

[Live diagram: `docs/getting-started/stage-6-moved.json`, interactive, background white, with a Reset button. Alt text: The measured triangle ABC moved toward the lower left edge of the disk; points A and B can be dragged.]

**Transformation → Rotation** turns the diagram about the center of the disk, by the angle of the point you click: a point straight to the right of the center leaves the diagram where it is. Press Esc before you click to cancel a transformation.

4. Choose **Action → Undo** (⌘Z) to put the triangle back.

> **Tip.** Space-clicking (see "getting around") moves only your view; a transformation moves the diagram itself. A transformation is saved with the diagram and appears in exports; the view is not.

## 6. Save and export

1. Choose **File → Save** (⌘S) and pick a name. The diagram is saved as a `.json` file.
2. Open it again at any time with **File → Open** (⌘O).

The file stores the construction, labels, styles and measurements. It does not store the view.

To use the diagram in a document or on a web page, export it as a picture.

3. Choose **File → Export** (⌘E).
4. Under **Method**, choose **Canvas**. Under **Format**, choose **PNG**.
5. Click **Export** and pick a name.

[Screenshot: `11-export.png` — The Export window with Canvas and PNG selected.]

**Canvas** exports the whole disk at the size it has on screen; **Diameter** shows that size in pixels. **Custom** lets you set the **Width** and **Height** of the picture and a **Scale**: below 100% it shows only the middle of the disk, framed in orange on the canvas while the window is open. Choose **SVG** or **PDF** for a picture that stays sharp at any size. Under **Options**, **Transparent background** and **Include grid** do what they say.

## 7. Constructions

A construction is a recipe: you give it a few objects and it builds the rest.

### Use a built-in construction

The **Construction** menu has three: **Midpoint**, **Perpendicular Line** and **Reflection Point**. There is no Parallel Line: in the hyperbolic plane, through a point off a line pass infinitely many lines that never meet it.

1. Choose **Construction → Midpoint**. A hint at the bottom of the canvas asks for the first input.
2. Click A.
3. Move the pointer to B. An orange preview shows the midpoint. Click B.

[Screenshot: `12-midpoint.png` — The pointer over B, an orange preview point halfway along AB, and the hint "Input 2: select a Point".]

**Perpendicular Line** and **Reflection Point** ask for a point and then a geodesic: a segment, ray or line.

### Record your own

You built the triangle by hand. Record those steps once and the app can repeat them from any two points.

1. Save your diagram, then choose **File → New** (⌘N).
2. Click **Point** and place two points.
3. Choose **Construction → Start Recording** (⌘R). An orange border appears around the canvas, with the banner "Recording Construction". The two points are the inputs of your construction.
4. Build the triangle as before: the segment, the two circles, the point where they cross, and the other two sides.
5. Hide the two circles.

[Screenshot: `13-recording.png` — The canvas with an orange border and the banner "Recording Construction", with the triangle partly built.]

6. Choose **Construction → Save Recording** (⌘⇧S). Name the file `equilateralTriangle`. The file name becomes the construction's name.

> **Tip.** When you start recording, every visible point, line and circle becomes an input. Hide anything that should not be one before you start.

> **Tip.** While recording, Esc cancels a shape you have started. Pressed when there is nothing to cancel, it cancels the recording itself.

### Apply it

1. Choose **Construction → Load Construction** (⌘L) and pick `equilateralTriangle.json`. It appears in the **Custom Constructions** table.

[Screenshot: `14-constructions-table.png` — The Custom Constructions table with one row, equilateralTriangle, taking "Point, Point" as inputs.]

2. Click **Point** and place two new points.
3. Click **Apply** in the table. Click the first new point, then move to the second. An orange preview shows the triangle. Click.

[Screenshot: `15-applied.png` — Two equilateral triangles in the disk, the second one built by the construction.]

The circles you hid while recording stay hidden in the result. Click the two points in the other order and the triangle appears on the other side of the segment.

Loaded constructions are not remembered when you quit. Keep them in one folder and load them all at once with **Construction → Load from Folder...** (⌘⇧L). **Construction → Unload All** (⌘U) empties the table.

## Where next

- Questions or problems: the [support page](../support/index.html).
- New versions and what changed: [releases](https://github.com/cartowong/poincare-sketchpad/releases) and the [changelog](https://github.com/cartowong/poincare-sketchpad/blob/main/docs/CHANGELOG.md).
- Put your diagrams on a web page, with draggable points: see the [poincare-sketchpad-js demo](../poincare-sketchpad-js/index.html).
- The same tools on a flat plane and on a sphere: [Euclid Sketchpad](https://cartowong.github.io/euclid-sketchpad/) and [Riemann Sketchpad](https://cartowong.github.io/riemann-sketchpad/).

---

## Stage files

All in `docs/getting-started/`. Each is a diagram the app can open with **File → Open**, so any screenshot can be retaken from a known state. Coordinates are model coordinates in the unit disk (x to the right, y up).

| File | State | Used for |
|---|---|---|
| `stage-1-segment.json` | A, B labelled, segment AB | `03-segment.png`, live figure option |
| `stage-2-circles.json` | plus both circles | `04-intersection.png` (hover the upper crossing with **Point**) |
| `stage-3-triangle.json` | plus C and sides AC, BC; label A moved to the left | `05-triangle.png`, the first live diagram |
| `stage-3b-hidden.json` | circles hidden | `06-hidden.png`, `07-style-menu.png` |
| `stage-4-tidy.json` | plus sides red and thick | `08-object-list.png` |
| `stage-5-measured.json` | plus region, angles ABC, BCA, CAB and seven measurements | `01-window.png`, `02-toolbar.png`, `09-measure.png`, `10-mobius.png`, `11-export.png`, `12-midpoint.png` |
| `stage-6-moved.json` | `stage-5` after **Transformation → Möbius** with a = 0.3 + 0.3i | the second live diagram; the state `10-mobius.png` previews |
| `recording-start.json` | two unlabelled points | `13-recording.png` (start recording, build part of the triangle) |
| `equilateralTriangle.json` | the recorded construction (a construction file, not a diagram) | `14-constructions-table.png` (load it) |
| `stage-7-applied.json` | two triangles: the recorded one and one applied | `15-applied.png` |

**Numbers** (computed with the app's `MeasurementUtils`; the text quotes the rounded values the table shows):

- A = (−0.32, −0.30), B = (0.32, −0.30). C, the upper crossing (`CircleCircleIntersection`, sign −1), = (0, 0.29942).
- Each side: 1.453557 (table: **1.45**).
- Each angle: 46.1417° (table: **46.1°**); the sum is 138.4252°, the reverse click order gives 313.9°.
- Area of the region: 0.725617 (table: **0.73**), equal to π minus the angle sum in radians.
- Each circle: hyperbolic radius 1.453557, circumference 12.706391 (**12.71**), against 2π × 1.4536 = 9.13 on a flat plane. Drawn as the Euclidean circle with center (∓0.2123, −0.1990) and radius 0.5418.
- `stage-6-moved.json`: the free points mapped by T(z) = (z − a)/(1 − āz), a = 0.3 + 0.3i, rounded to 6 decimals: A = (−0.520193, −0.508534), B = (−0.089690, −0.586839). All seven measurements agree with stage 5 to five decimals.
- Recording points: (−0.55, −0.35) and (−0.15, −0.45). Applying the construction to them in that order puts C at (−0.327, 0.032); in the other order, at (−0.446, −0.629), on the other side of the segment.
- `stage-7-applied.json`: the second triangle is built on (−0.05, 0.20) and (0.45, 0.05); its C is at (0.342, 0.470).

The files were written by a script and contain only the fields that differ from the defaults, plus `"model": "poincare"` (required). A file saved by the app from the same state lists more fields. Their `version` is `1.7.0`, not the app's current version: the app opens any 1.x file, and `poincare-sketchpad-js` 1.0.0 renders files up to 1.7 without a console warning. The label of A carries `labelOffsetX: -20, labelOffsetY: 4` (screen pixels) from stage 3 on, the result of step 9 of section 1; all other labels keep the default offset (10, −10).

## Capturing the screenshots

Captured by hand on macOS. Save each file under `docs/images/getting-started/` with the name given.

**Before you start**

- Launch the app with `./gradlew run` (or the installed app) and leave the window at its opening size, 1440×720. Keep the grid off (**View → Show Grid** is the label when it is off).
- Do not hold Space on the canvas during the session. The view (Space-click, Space-drag) is not reset by **File → Open** or **File → New**, and there is no menu item to reset it; if it moves, quit and relaunch.
- To load a stage file, **File → Open** (⌘O) and pick it from `docs/getting-started/`. If the app asks about unsaved changes, click OK; nothing in this session needs saving.
- The disk is about 536 pixels across at the opening size (the canvas column is 40% of the window, less a 20-pixel margin on each side). "Canvas" below means the square around the disk; crop to the disk with a few pixels of gray around it, as the Euclid page cropped to the diagram.

**How to capture**

- **Whole window, no shadow:** press ⌘⇧4, then Space, then hold Option and click the window. This does not work for the Export window: macOS captures it together with the main window, so capture it as a part of the screen instead.
- **Part of the window:** press ⌘⇧4 and drag over the area.
- **A shot with an open menu, a hover or a live preview:** press ⌘⇧5, choose "Capture Selected Portion", set a 5-second timer under Options, and enable "Show Mouse Pointer" for shots 4, 10 and 12. Set up the menu or hover while the timer runs.

| # | File | Open | Then | Capture |
|---|---|---|---|---|
| 1 | `01-window.png` | `stage-5-measured.json` | **Construction → Load Construction**, pick `equilateralTriangle.json` | Whole window |
| 2 | `02-toolbar.png` | same | – | The toolbar row (nine buttons) |
| 3 | `03-segment.png` | `stage-1-segment.json` | – | Canvas |
| 4 | `04-intersection.png` | `stage-2-circles.json` | Click **Point**, hover the upper crossing until the gray dot shows | Canvas, with pointer |
| 5 | `05-triangle.png` | `stage-3-triangle.json` | – | Canvas |
| 6 | `06-hidden.png` | `stage-3b-hidden.json` | – | Canvas |
| 7 | `07-style-menu.png` | `stage-3b-hidden.json` | **Select**; click one side, ⌘-click the other two; right-click inside the triangle; hover **Color** so its submenu opens | Canvas with the open menu |
| 8 | `08-object-list.png` | `stage-4-tidy.json` | Tick **Show hidden objects** | Object List pane, including the checkbox |
| 9 | `09-measure.png` | `stage-5-measured.json` | – | Canvas and the Measurements table together (drag from the disk's left edge to the right pane's right edge) |
| 10 | `10-mobius.png` | `stage-5-measured.json` | **Transformation → Möbius**; hover up and to the right of the center, about a third of the way to the edge (roughly 80 px right and 80 px up from the center), until the triangle sits in the lower left. Do not click; press Esc afterwards | Canvas including the hint line, with pointer |
| 11 | `11-export.png` | `stage-5-measured.json` | **File → Export**; **Canvas** and **PNG** are the defaults, check they are selected | The Export window (drag over it); click **Cancel** afterwards |
| 12 | `12-midpoint.png` | `stage-5-measured.json` | **Construction → Midpoint**, click A, hover B until the orange point appears | Canvas including the hint line, with pointer |
| 13 | `13-recording.png` | `recording-start.json` | **Construction → Start Recording**; with **Segment** click the left point then the right; with **Circle** click left then right, then right then left | Canvas including the orange border and banner |
| 14 | `14-constructions-table.png` | any | **Construction → Load Construction**, pick `equilateralTriangle.json` | Custom Constructions pane |
| 15 | `15-applied.png` | `stage-7-applied.json` | – | Canvas |

After shot 13, choose **Construction → Cancel Recording** (or press Esc with no tool action in progress) so nothing is saved. After shot 10, press Esc so the diagram is restored; if it was clicked by mistake, **Action → Undo**.

For shot 10, the preview state at a = 0.3 + 0.3i is exactly `stage-6-moved.json`; open that file and compare if unsure where to hover. The Measurements table does not refresh during the preview, so it is left out of this shot.

## Open questions

Things the draft could not confirm from the code, to check while capturing or before the page ships:

- That following sections 1–7 click by click gives the states in the stage files. In particular that dragging a label with **Label** works (the handoff lists label drag as not manually verified) and where step 9 puts it.
App bugs that touch this page are recorded in `docs/HANDOFF.md` under Known Issues / Gaps, each with the page change its fix needs: SVG angle sectors (section 6 recommends SVG), no way to reset the view (the "getting around" tip and the capture rule against Space), the intersection dot after moving the view, transformation mode not locking the UI, and tables not refreshed after a transformation (section 5).

## Notes for the design session

- Reuse the Euclid page's structure: `docs/getting-started/index.html` in the Euclid repository (intro, "The window" figure with six numbered markers, then two tracks: steps on the left, a pinned stage on the right with `data-fig` beats; below 900 px the stage un-pins). Copy `site.css`, `site.js` and `fonts/` from there; see `docs/DOWNLOAD_PAGE.md` for what to rename.
- `<poincare-diagram>` has no `bounds` attribute: it always shows the whole disk in a square. Euclid's live figures set `bounds` and a per-figure aspect ratio (`--ar`); here every live figure is square (`--ar:1`), and the page CSS selectors for `euclid-diagram` become `poincare-diagram`. The library draws a thin boundary circle; use `background="white"` as the home page does.
- Live figures: the text marks two (`stage-3-triangle.json`, `stage-6-moved.json`). Every stage file renders in the library, so the design can pair a live figure with each step group as the Euclid page does (stages 1, 2, 3, 3b, 4, 5, 6, 7). Measurements are not drawn by the library, so a live figure next to section 4 shows the shapes only.
- `01-window.png` needs six numbered markers as an overlay (listed under "The window").
- Section 5 (Möbius) has no Euclid counterpart. Its live figure is the best place on the page to show the hyperbolic behavior: dragging a point near the edge.
- Toolbar icons are available at `src/main/resources/icons/*.png` (24×24) if the page wants them inline next to tool names.
- The current home page footer links "Support" to GitHub issues, although `docs/support/index.html` exists. The new pages link to the support page, like Euclid's.
