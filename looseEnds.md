# Loose ends

Smaller things left open by finished work. Kept up to date with each change; bigger features are in STATUS.md's Planned list.

## To do (user list, 2026-11-11)
- Reminder for the user (2026-11-12): in testdata/türkartenleser-2.mmk delete "montage block wand mirrored" (it was made before copies got their own tool bodies, so it shares the original's and does not build), then mirror, move and join again.

## Lines and polygons
- What follows a changed side moves along rigidly; a polygon's last point stays, so the side before it takes up the change. A shape closed in another way than that (its last side meant to stay at an angle, say) can shift differently than wanted. Only sides changed through a formula do this: dragging a point moves that point.
- A typed sweep angle of an arc is used once (its diameter stays). `cad.line` and `cad.polygon` take plain points, no side formulas. Decided (user, 2026-11-13): a typed angle (or formula) stays with the arc, its ends follow it.
- A turned polygon following a parameter turns around its new middle, so it can shift a little. Decided (user, 2026-11-13): it keeps its reference point (the diamond in its card) when the parameter changes.
- A tangent line starts on a sketch circle, arc or bezier side, or a body's round edge: not on a rounded rectangle's corner or a body's elliptic or spline edge. A line ends tangent (Ctrl, `tangentTo`) only from a corner in the plane, not when it started tangent too: none tangent to two curves. It holds while drawing, no lasting link to the curve. In the one-line and polygon modes, not bezier or arc. A typed angle no tangent of a short arc runs at is ignored. Decided (user, 2026-11-13): add rounded rectangle corners and a body's elliptic and spline edges as tangent starts.

- 3D lines: no point handles to drag yet (move them as a whole). A typed length or angle without an axis lock puts the point on the plane (measured on it). A line started in 3D and switched to bezier or arc mode is kept flat. A 3D line's own points snap only on the plane while drawing it; sketch Offset, Mirror and laser / DXF export use its plane projection. A click on a snap off the plane in one-line mode keeps the mesh point (no time to move it onto the real geometry). To talk through with the wire tool (user, 2026-11-13).

## Wire tool (planned, decided 2026-11-08)
- After the 3D sweep: two face clicks, a round wire between them, solved in 3D (stiffness, min bend radius, gravity always world -Z, also inside a turned group; it rests on bodies only, no floor; starts taut). Colours in turn: red, black, blue, white, yellow, green, orange, … (about 10 bright ones), then red again, shiny. Ends follow their bodies (re-solved). Plug ends: a hidden part of the wire, changed only in the wire tool; both ends plugs: the length typed includes them. Can't reach: the target as a red ghost, the closest reachable as the solid. Drag an end to move it, the middle to add a guide. No default keys; a clash-check button. A clicked wire: its centre line's length (plugs included) in the Info panel.

## Cut and sections
- Coming apart: bodies sharing steps by a link stay whole (a piece step would go to every linked copy). A boolean's pieces keep its tool bodies, shared: moving a tool reshapes all of them. If an edit later changes how many pieces there are or their order, a Piece step can point at another piece or none (it then shows an error). The `cad.boolean` and Python cuts do not split.
- A custom section's turn axis shows while it is picked and while the pointer is on its Turn ° row; × beside Set axis turns it around its own line again.
- An extra view's Look at a face takes a face clicked in that view, or one Alt-picked in the main view; a click there ignores the main view's section (it may land on a part cut away in the main view).
- Explode (extra views only): sketches, work planes and images stay where they are (also in its live render); with the view's section on, dragging the slider rebuilds that section once a frame (one rebuild is still slow with many bodies).
- An extra view's section has the axis sliders only: no custom (face) sections there, since extra views pick nothing. The extra views' Section view drawer is remembered open or closed for all of them together.

## Pattern
- In a sketch the copies are plain shapes: editing the original later does not change them. Around a line lying in the sketch's plane turns around its start point. Decided (user, 2026-11-13): sketch pattern copies follow their original (a pattern step in the sketch).

## Thread
- A cosmetic thread is not in STEP or STL (it is not geometry). A linked copy's own thread steps still show the old card (its fields do not resize the hole). A face not pulled from a circle (a revolve, a sphere, a STEP or mesh body) is not resized. A circle's Ø written as a formula keeps it, the change added (`$d + 0.3`).

## Measuring
- A drawing tool's snap onto a free-form body edge (a spline, say) is very close but not exact: it uses the circle through the mesh points next to it. Round edges come out exact to the view's number precision.
- While a long build runs, a picked point waits up to 1.5 s for the solid, then takes the mesh's point (the Distance measure shows it with ~).

## Interference and clearance
- A body that cannot grow by the clearance has no zone in the view, and on a joint's way only its overlaps count (no clearance there). Decided (user, 2026-11-13): its row says so ("checked without clearance: it could not grow by it").
- "From 30°" comes from steps (hinges 3°, sliders 1 mm, at most 60: a revolve's whole turn 6°), so the start can be up to a step late. The sweep: flat faces sliding are exact; curved bodies and hinges also stand at each step (3°, 1 mm, at most 60), so a wall thinner than a step could slip past a curved part only if that part is thinner than a step too, and a cut along a joint has ridges of hundredths of a mm. A long slider (over 60 mm) has bigger steps. Big curved files: not timed.
- Deleting a body that makes a linked cut removes the cut. A and B cutting each other is refused with the usual build error.
- Large documents on Everything can take a while, and the worker builds nothing meanwhile (Stop ends it between two tests; one long boolean or a slow grow still has to finish first). Not measured on big files. Decided (user, 2026-11-13): the check gets its own worker, so building goes on and Stop ends it at once.
- Assumed for the sphere's ways: three points give the smallest ball (three alone do not fix one), four the exact one. "Three planes and a centre or diameter": after the third plane, the pointer sets where its centre lies (snaps count) or a typed Ø sets the size. A sphere is plain numbers afterwards: it does not follow the points or planes. `cad.sphere_through` takes 2, 3 or 4 points, `cad.sphere_planes` three planes and a Ø.

## Finger joint
- Bodies that are not boxes and meet only along an edge (no shared face) are refused; boxes meeting so still work. "The thinner one" behind a shared face is measured to its nearest flat back face over that face (by boxes), else to its farthest point.
- One Fingers count for all joints of a batch gives short joints the same number of tiny fingers (Finger length avoids it). Decided (user, 2026-11-13): the count is for the longest joint; shorter ones get proportionally fewer fingers (at least 3), the same finger size.

## Laser export
- Seen from the face: a round face that turns away from the view part way counts only its seen part for cylinders and spheres; a torus or spline face doing that is left out (where no other face covers it the outline can come out a little small). Green lines come only where flat faces of the body as modelled meet, not at fillets or chamfers.
- The sheet is rows of boxes, not nested tightly, with no size limit (user, 2026-11-13: no laser bed size).
- Wanted later (user, 2026-11-13), here and in the Unwrap export: true arcs in the outlines (not mesh polylines), a seam allowance, glue tabs.
- Fitting pieces together: only the bodies in the panel's list count, and only flat sides along the cut face's rim; a miter (two sides each lying on the other) cuts both back, leaving a gap at the corner. A piece makes room only for laser parts after their own sides are settled (two passes, not repeated). Every body is built three times for it (export time not measured on big files).

## Unwrap export
- The key drawing: with many pieces the numbers beside a view go on in more columns further out (from the view's top again), their lines crossing the inner columns; a face hidden in its view (behind another body, inside a hollow one) gets a dotted circle and line, still pointing at where it lies; the key is black, as the names (kept so, user 2026-11-13): laser software has to skip it like them.
- A face stretching more flat than the panel's Max stretch (5 % first, empty: never) is cut into gores: 2, 4, 8 … 32 bands along one surface parameter (u or v), cut exactly along it, each its own piece (gores join nothing, not even each other). The fewest pieces under it win, or near the least stretch reached where more bands hardly help: the mesh's own error stays (the sample disc's rounded rim: 47 % → 7.4 % in 2 bands each; a ball: 16 gores, 2.2 %; the Hasi shell: 9 → 29 pieces, 37 % → 6.3 %). Not yet: seams drawn by hand, relaxing lengths after LSCM (ARAP). Decided (user, 2026-11-13): relaxing after LSCM (ARAP) first, hand-drawn seams later.
- Hollow bodies (a closed cavity: a shell besides the outer one, told apart by size) unwrap their inside first (user's choice), Outside / Inside / Both in their row. A body open like a cup has one shell: its inside always comes along.
- Outlines are polylines from the mesh (0.05 mm off the true edge at most), not arcs; no seam allowance, no glue flaps, no grain direction. Arcs, seam allowance and glue tabs are wanted later (user, 2026-11-13; also for the laser).
- 8 or more bodies: asked first, then all rows start switched off; a body is unwrapped once switched on.
- Faces flattened with stretch join a neighbour only where their shared edge still matches within 0.05 mm + 0.5 % of its length; otherwise they come out as pieces of their own.
- The overlap check tries only outline segments sharing a cell of a grid over both nets (boxes first); each face's placed outline is kept between joins. Joining nets (`nets`, Node, 2026-11-13): a plate with 16 × 16 holes and pockets, 774 faces, 3.0 s → 0.11 s; 306 faces 0.33 s → 0.03 s. Before that, Hasi.f3z's worst body, a Raspberry Pi of 119 pieces, took 6.7 s from click to result, building it included (a one-piece body there: 3 s); not timed again in the app since.

## Shell
- When OpenCascade's shell fails or is broken (some lofts), the body less its inside `t` in is used (`hollowedByOffset`): only flat open faces open that way, and a wall slanted at an open face keeps a lip there of the thickness times its slope.

## Coat
- Growing fills holes and cuts back concave rounds smaller than the thickness only where they are plain cylinders: torus corners, spheres and spline rounds smaller than it can still make it fail. The montage block in testdata/türkartenleser 4.mmk (the case reported 2026-11-12) was not tried again in the app: it builds only there.
- A concave round is cut back over its whole length along its axis: one whose ends are cut at an angle can lose a sliver beside them before growing.
- Excluding a flat face removes what grew out of it over the face's own box and a margin; where another part of the body rises right beside that face, its coat there can get cut too.
- Only flat faces can be excluded. Meshes cannot be coated. Decided (user, 2026-11-13): curved faces can be excluded too; meshes stay uncoated.
- Attach: a group as one of its objects moving by itself takes the others along (by its own origin, else when all its bodies moved as one). The anchor only shows where it is: Rotate still asks for its point. Joint swap (⇅ in a joint's panel) keeps the motion between the two, so the whole assembly can shift when the joint is not at 0. Rotate around the anchor: the user wants to try it first, ask again later.

## Curves
- Sketch areas closed by lines come from OpenCascade's splitter on the true curves, fuzzy within 1e-3 mm: a line ending up to 1e-3 mm short of a curve still closes its area. Picked areas are joined as solids, not flat.
- Moving a point holds tangents through arcs (`tangentsHeld`), with exceptions: an arc turned almost straight or doubling back loses it there, a chain ending back at the moved point cannot close smoothly, a bezier's handle turns and stops there, and dragging a bezier's handles does not reach an arc beyond.
- The sketch shows a curved polygon's corner radius only on the extruded body, as with straight polygons.

## Extrude
- A round face pulled: T (to object) makes it reach the point clicked (its radius: the point's distance from the axis); D measures the size itself. Several round faces pulled at once: the typed size is the first one's, the others move by the same offset (as wanted, user 2026-11-13).
- A round edge picked (Alt-click) and E: the face just past its centre along its axis pulls (a cylinder's end, a blind hole's floor), picked as faces are: Enter or a drag starts the pull. A hole through has none: its circle then pulls at once from the flat face beside it (as if drawn there: a new sketch each time, join / cut / new body as a drawn shape), and Extrude starts again after; no flat face beside it: "Nothing to pull along this edge". An edge of a rounded corner or a half rim counts too, if its points lie on one circle.
- Seen once by hand (2026-11-08): "Extrude: memory access out of bounds" (a WebAssembly error out of the kernel). Steps to reproduce unknown yet.

## Combining shapes
- Fillets and chamfers on picked edges now run before the next join or cut after them (2026-11-12): older files whose picked finish came before a cut that should have been rounded along keep that cut sharp now (only rules round later cuts). The broken-solid note has not been seen yet on a real file: the one case found (testdata/türkartenleser.mmk, a chamfer after holes) no longer breaks. Each step's check costs a little per build (not timed on big bodies; a body of one step, as an imported STEP part, is not checked).
- History rows should all open their step's tool (user, 2026-11-07: no editing in the right column but the main L W H / X Y Z fields). Done for Thread, Bulge, Draft and Finger joint; Extrude, Cut / Join, Push, Shell, Coat, Revolve, Loft, Sweep, Mirror, Split, Piece, Sphere and Fillets still show their card below the row: their tools have no edit mode for an existing step yet. Decided (user, 2026-11-13): all of them in one go, and every edit of an existing step uses the floating panels (as the tools do), not cards.
- Not built yet: a face pulled on a body offers no New body (its Push step joins or cuts by the direction). Decided (user, 2026-11-13): offer it, the same Join / Cut / New body switch as for drawn shapes.
- Not built yet: clicking a face selects only extrusion and boolean steps; Push, revolve and the other steps only from Object history. Decided (user, 2026-11-13): a clicked face picks the step that made it, whatever kind.
- Not built yet: the laser and SVG / DXF outlines leave fillets out, so a body rounded by fillets cuts with sharp corners (they should take the upright edges' fillets along). Decided (user, 2026-11-13): match the model: corners filleted on the model are cut round (rim fillets change nothing in the cut).
- A body's right-click in the list offers Duplicate, Show alone, Hide and Delete besides Fold / Unfold / Break links; in the view a right-click keeps its face menu (Look at this face) and the Fold items.
- Folded tool bodies count as tool bodies wherever those are told apart (`ownersOf`): Interference, Select all, the exports and the view skip them; `cad.measure` gives every body, tool bodies and folded ones too (as before).

## View
- Size labels (drawing, pulling, pushing a face) move off the view's own controls (view cube, breadcrumb, buttons) the shortest way that still fits; where none fits they stay under it. The turn label (∠) and the move label at the pointer do the same; the move fields sit at the top, beside the view cube.
- The file name in the top bar cannot show the file's full path on hover: browsers give only the name (File System Access), a desktop wrapper could. Decided (user, 2026-11-13): show the last folder name where the browser gives one; a file picked alone comes with no folder at all, so this works only for designs opened through a folder (to check what the browser allows).
- After the view cube was dragged over the top or bottom, the camera stays upside down until a cube side, a corner, Home or orbiting the view itself (it glides upright first; not tried in the app); the view's own orbit stops at the poles (kept so, user 2026-11-13; only the cube goes over the top).
- Dragging a body or sketch shapes opens the move fields at the first step; an image's open only on letting go (its fields have no gizmo for the drag to write). Decided (user, 2026-11-13): images match: their fields open at the first step and follow the drag.
- Field of view as a setting (user, 2026-11-13; pushed back): the 3D view and renders each their own, a snap tick at today's 35° (about a 38 mm lens on full frame), ideally set as a focal length on a sensor size (a small built-in list of sensors, or a public database such as Lensfun or openMVG's sensor list: a new dependency, to research first).

## Renders
- A glowing body lights the 3D view from its middle (a long strip like a ball; kept so by choice, user 2026-11-13: more lights would slow the view); renders light from a row of lamps along its length (up to 8). In renders a glowing body casts no shadow (so its light gets out).
- "See in live render" cuts the live picture to the render's Aspect (dark bars beside it); an Aspect changed while it is open re-renders it; the live view's own Live render button shows the whole view.
- Before its first render, a render's thumbnail is the view in its Aspect: a narrower one cut at the sides, a wider one with empty sides (the render shows more there).
- The Photo sphere dropdown on each render does not belong there. Decided (user, 2026-11-13): the background and photo sphere are one setting per design (its 3D view and renders); changing it also makes it the default for new designs, while designs made before keep their own.
- A render saved from a live view gets its preview as thumbnail; its camera is the live view's at its size on screen.

## Copy and paste between tabs
- Pasted in another tab: its tool bodies, the sketches it is pulled from and the parameters it uses come along; what else it points to stays behind and its step shows an error (a sketch's body face it lies on). Joints come along when their parent and moving parts are all pasted (also Duplicate). Units are not converted (mm either way, the fields show the other unit). Copied in an older version of the app: refused.

## Moving the view without a button
- The command box now opens when Space is let go, not when pressed. Space-pan and -orbit only reach a view while the pointer is over its canvas and no field has the focus. The trackpad mode is a setting since browsers cannot tell a trackpad from a mouse wheel; with it on a mouse wheel pans too. Shift + swipe was not tried on a real trackpad (macOS may swap Shift + scrolling to sideways, which would turn orbit up / down into left / right).

## File menu
- Open recent shows file names; two of the same name show when each was last opened or saved (the old list, kept without dates, was dropped once). Firefox and Safari cannot open files again by themselves, so Open recent stays greyed there. New, Open, Open recent and a dropped design ask first when the design on screen has unsaved changes (Save / Discard them / Cancel). The File menu takes ↑ / ↓, → into Open recent and ← back. Tested in Chromium with the open picker stubbed (files in the browser's own storage), not with files on disk.

## Versions
- Versions are kept per save, up to 50, autosave one every 5 minutes; a design never saved has none. A double-click names one (Enter keeps it, empty: none; in the file's versions.json); × on a row deletes one (written at once when the file has a handle, else with the next save). A version shown replaces what is on screen, so its tool panels and selection reset.

## Terminal
- A script's result waits while a mouse button or finger is down (a drag), then lands; a drawing tool between clicks (no button down) is not held off.
- `cad.measure` knows bodies as built when the run began: a shape changed in the same run is measured as it was. Boxes of something turned in the run are the turned box's box. It only gets its numbers if the run's text contains the word measure, so a helper function loaded from elsewhere would not.
- `cad.move` on a group without its own origin moves its bodies and its sketches on base or fixed planes no body is made from; a sketch on a work plane stays.

## Imports
- Native CAD files (cadmpeg): Hasi.f3z comes in where Fusion's own STEP export puts it (all 320 of its solids within 0.01 mm, the linked Raspberry Pi included, 2026-11-12), with its groups named. It brings 15 solids more than Fusion's export (a 105 × 78 × 165 mm block, bars and pads), and one tiny Pi part sits 0.5 mm off; cadmpeg reads no body visibility from Hasi (none hidden), so they come in shown. Solids without a name in the file (the Pi's, most of Hasi's) take their group's name. Sketches, features and parameters are dropped (STEP has none). Up came out right on Hasi (checked by hand, 2026-11-11; nothing is turned). NX and Creo .prt give no geometry at cadmpeg's level. Its worker stops once no file waits (started again for the next). No test runs it (needs a Worker). Parts the file marks hidden come in hidden (2026-11-14): cadmpeg writes them into its STEP as INVISIBILITY, which the STEP reader takes (any STEP file's); seen on testdata/test.f3z (3 of 123 solids). cadmpeg reads body visibility from Fusion files (`body_visibilities`); whether other formats' hidden parts reach its STEP is not checked (no such test files).
- One colour or one texture per part: several vertex colours become their average, see-through (a GLB's blended alpha) becomes a See-through material of the file. Above 200 parts they merge by colour and texture, as bodies each would be too heavy. A texture is kept as the picture only, its tint (a colour factor, an OBJ's `Kd`) is not. A SketchUp texture's colorize is drawn into its picture (2026-11-14, `colorize` in src/io/mesh.ts, in the browser only): tint gives each pixel the material's hue and saturation, shift moves hue, saturation and lightness by how far the colour lies from the picture's average; that is our reading, not checked against SketchUp, and no test covers it (openskp's writer cannot write a colorized material, and Node has no canvas). Its see-through comes along, as for plain SketchUp colours. A 3MF's textures load as pictures in the browser and are drawn anew, as a GLB's (JPEG when all its textures are); no test runs that (three's 3MF reader needs the browser's DOMParser; checked in headless Chrome, 2026-11-14). An OBJ's .mtl counts only when dropped or picked with it: opened through Open… alone it stays one body. A GLB's texture is drawn anew: a JPEG one stays JPEG (quality 0.92), others PNG. A textured material on a body without texture coordinates (not imported) repeats every 12 mm. Big textures make the design file big, as pictures do. An all-white file counts as having no colours. STL, and OBJ without its .mtl, stay one body.

## Speed
- Drawing over big STEP assemblies (testdata/LIO test with lights.mmk, 364 bodies; 2026-11-13, headless Chrome 1600×1000, the rectangle tool, pointermove handlers timed): body edges and corners now come only from bodies near the pointer (`bodiesNear`). Away from the model a move went from ~80 ms (median) to ~16 ms; over the model, where most bodies' boxes overlap, from ~80 ms to ~22 ms (p90 ~165 → ~95 ms). The first look at curved edges' tops (`roundSeg`) no longer searches each path piece (`farthestOnPath` takes the cubic's top directly): the slowest single move over the model went from ~0.66–0.7 s to ~0.19 s, the same snaps (2026-11-13). The per-move snap work in the dense middle (up to ~15,700 edges, ~120,000 segments, ~25,000 snap points near the pointer) is cut too (2026-11-13): body edges, corners and round centres are kept in the world per body while it stays put, each line's segments kept on screen while the camera stays (a line whose screen box lies farther than the snap distance is skipped whole), body edges' snap points kept per edge while its A split stays, and `onBodyEdge` skips bodies whose box lies beyond its reach. Over the dense middle (x 700–850, y 425–625, every 5 px) a move went from ~27 ms median, ~38 ms mean, p90 ~82 ms, max ~160–200 ms to ~15.5 ms, ~18 ms, ~25 ms, ~70–85 ms, on both passes; the snap part (`point`) from ~23 to ~5.4 ms a move; the same snaps at every position. A tool hint no longer redraws the UI (2026-11-13): `hint()` only updates the note, and only when its text changed (over the model a move ~40-46 → ~20-23 ms before the snap work above was cut). The two were measured apart, not together.
- Reading and meshing a 15 MB STEP file (7,948 faces, about 7.7 s per copy) takes the worker's memory up to 1.9 GB; a few times that size could hit the browser's WebAssembly limit. Not caused by keeping solids; the copy or the mesh step is where to look first.
- Rebuilding a body leaves some memory behind in the worker even when its shape is deleted; dropping the mesh first reduced this. Over very long sessions it could add up.
- A fillet or chamfer too big for some edges still takes 1-2 s on testdata/blowout.mmk's candle holder (2026-11-09): every trial of the size search takes the result's tight box (`sound` in `finish`), slow on the bulge's spline face. Decided (user, 2026-11-13): the quick box for the tries, the tight one only for the final size; checked against the old code.
- Measured against the 50-60 fps goal (2026-11-10, headless Chrome at 2x, 2400×1350): LIO and blowout orbit at 60 fps in Shaded, Lines and with Soft shadows; a click on LIO (2026-11-13, 1600×1000 at 2x, pointerdown to the next frame painted): a list row ~11 ms median, p90 ~60 ms (was ~23-40 / ~70-100 ms), a body in the view ~12-16 ms median (was ~22-43 ms). A selection no longer rebuilds the left list (its rows' mark changes in place; layout and style per click ~17 → ~6.5 ms). What is left: the view's redraw (outlines, ~20 ms), and the right panel and bars, rebuilt on every render, also once per frame in which kernel boxes arrive (a few per click). Dragging bodies and editing sketches not measured yet.
- A live render view keeps the GPU busy for its whole render (~80 s on LIO at 468×810); it pauses while the main camera moves, but other extra views still turn at 15-30 fps meanwhile.
- A live render view keeps its tracer's scene (BVH) while the model stays (2026-11-13): a restart for its camera or picture size reuses it, orbiting on LIO with no main thread task over 50 ms (was ~1.1 s each). A changed model (geometry, looks, placements, images, light, haze, background) and the first render still build it on the main thread (~1.1 s on LIO, the UI frozen meanwhile): a moved body could refit instead, three-mesh-bvh's worker could build it off the main thread. Each live view holds one WebGL context more while it is on; the render queue builds its own scene per render. Decided (user, 2026-11-13): build it in a worker (three-mesh-bvh's).
- Geometry workers (2026-11-12): exact numbers of a big STEP body are slow, ~4 ms per face or edge (LIO's biggest, 411 faces and 1413 edges: 7.8 s); they pause between faces and edges, but its tight box (`AddOptimal`, ~2 s there) is one step that cannot, so a drag right after a STEP import waits up to that long in that worker. A saved design brings its STEP bodies' meshes and exact numbers along (2026-11-14), so opening skips this; a body shown from the file reads its STEP file only once something asks its solid (measuring a point or edge, a check, a tight box when turned): the first such ask on a big one waits for the read (LIO's biggest ~1.5 s), and an edit of it then shows no reading bar. The file grows by the meshes: LIO 3.5 → 15.2 MB.
- Exports, the print check, the laser preview, the key and unwrap run in the worker that built most of their bodies: the others' STEP files it reads again. Areas still run in the first worker.
- Many linked copies (2026-11-12, testdata "1000 linked candles.mmk"): the view draws each copy on its own (1000 draw calls; orbiting not measured); an InstancedMesh per linked group would cut that. Decided (user, 2026-11-13): measure orbiting first; build instancing only if it misses 50-60 fps.
- A single big body is the floor of opening (LIO's biggest: 3.5 s to read and mesh, whatever the worker count). replicad ships a multi-threaded OpenCascade build (`replicad-opencascadejs/multi`) that could split one body's work over cores; it needs cross-origin isolation (COOP/COEP headers on the dev server and wherever it is hosted), and whether reading STEP and meshing gain from it is untested.


## Assumed, change if wrong
Answers assumed where a request left a question open.

- Dialogs and panels close with one icon (`closeButton` in src/ui/icons.ts): Settings, Materials, Renders. × buttons on list rows and cards delete things and stay as they are.
- "Edit material…" beside the material list uses the materials icon, the same as the top bar's button.
- An image's rotate button turns it right away with the pointer, as Rotate does for bodies; the Turn field stays typed from 0 each time, because images store no turn value of their own.
- A tool body listed in another group than its body: moving that whole group moves the tool alone and so reshapes the cut, and moving a group holding only the body leaves the tool behind. Moving the body itself takes the tool along.
- A tool body in a group turned differently from its body's: going along with the body is not tested there. Decided (user, 2026-11-13): test it, fix what the test shows.
- Deleting a tool body removes its cut too, also when it is listed elsewhere, since the cut is built from it. Keeping the cut would need a Flatten step (see CAD goals).
- Dragging a tool body right under its owner, or among that owner's other tool bodies, lists it under the owner again; anywhere else lists it there.
- Tab goes through on line / on edge / a point along it only before anything is drawn; while drawing Tab keeps its other uses (a size's other field, a line's angle), so the nearest wins there.
- The list's boolean colours reuse the joint's two colours: the body it cuts as "stays", tool bodies as "moves".
- A tool body's eye: off hides it until selected, on shows its red outlines at all times. Only tool bodies listed elsewhere have it; those under their body keep just the red icon.
- A joint's sweep shows in see-through orange for the bodies being checked. Interference and clearance are one tool: Clearance 0 is interference. A row's Cut A | Cut B | Ignore control shows on the row the pointer is on, or the part clicked in the view; Ignore lasts while the panel is open.

## Pull on a body
- Pull on a body: Cut is offered when the pulled solid shares volume with the body (mesh test, shrunk a hair along the pull). Shrunk a hair across it too (toward its middle), so one only touching sideways does not count; a strongly concave shape can still touch there.

## View modes
- Lines and All lines: a section shows its cut copies shaded, and the extra views beside the main one draw Lines as classic hidden lines (each body hiding the others too).

## Group origins
- Inside a group's own origin a base plane seen from behind still draws into that plane's sketch (the sketch from behind is a fixed plane, which would not move with the group).
- A group origin change pins the group's free base-plane sketches as fixed planes: they no longer follow when the group moves later. Decided (user, 2026-11-13): keep them in the group: a fixed plane in the group's own coordinates, so they move and turn with it later.

## Not tried in the app yet (2026-11-13)
- Delete on picked faces of a fillet or chamfer the view does not tell as its parts: the step that made them goes (`stepAt`); only typechecked; tried in the app (2026-11-13) only on faces the view tells as finish parts ("Del leaves this edge out": works).
- T and D into a sphere's Ø (three planes). (Tried 2026-11-13 in headless Chrome: Upright to group with its cube, the switches in the command box, the entangle icon in Rotate, Unwrap of Cut block, the Mirror tool on Cut block, Open with a STEP file, a live render view's Save, Align origins' turn, the live render cut to a 1:1 Aspect.)

## Found by hand (2026-11-07 / 08, user-observed, not reproduced)
- The candle's chamfer itself was not timed (no way to build a document in Node yet); what changed is that its 7 linked copies no longer build it again.
- An example script saved in this browser before 2026-11-09 keeps that copy (also a broken one); only later saves store just what differs.
- Sketch export: the list's right-click and the sketch card's export button. Decided (user, 2026-11-13): also the view's right-click on a sketch shape.
- Closing a polygon inside sketch mode (Line tool, polygon mode, three corners, click the start) leaves sketch mode; it should stay flat and the tool go on (checklist: "Closed inside sketch mode"). Not reproduced (2026-11-08, headless Chrome, sample sketch "Plate outline": it stayed in the sketch, the tool went on); the exact steps are needed.
- Negative sizes: H turns positive (the body moved) only for a body's own extrude on a base plane, not linked and not reaching back; from a sketch, a face or linked it still grows the other way and shows −40. Scrubbing (no final step on letting go): L / W stop above 0, H goes on below 0 as before; only typed values flip. Decided (user, 2026-11-13): flip everywhere: H always shows positive and the extrude's direction flips instead, also from a sketch, a face or a linked copy.
- Command box (Space): app actions only, by choice (user, 2026-11-13: no Python lines, no API commands with arguments, no button); no aliases beyond the names and hints ("split" finds Cut through its hint). Settings → Hotkeys lists it.

## Bug reports
- Only the dev server saves reports into the project; online (a built app) a report downloads as a ZIP for the user to send. Online reports are a future goal (user, 2026-11-13): then as GitHub issues (comment, screenshots and the design attached), asking before the design is sent.
- The first picture is the 3D view only (no panels); the whole tab needs the browser's share prompt (+ Screenshot). A picture of the page without a prompt would need a library (html2canvas: a new dependency, not approved).
- Typed text shows only as a field's value when it changes; keys typed into a field do not, except Enter, Esc, Tab and shortcuts.
