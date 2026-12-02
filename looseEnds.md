# Loose ends

Only what is still open: limits of finished work, things not tried yet, ideas waiting. Done work goes to STATUS.md (decisions kept so: its "Left aside on purpose"; failed tries: "Tried and dropped"; numbers: "Speed, measured"). The goal is an empty file: a loose end that comes up is fixed right away where it can be; what still has to stay is listed here, never left unmentioned.

## Paramount: the way forward (user, 2026-11-17; to clarify, not now)
- **Floating panels stay clear of the action (user, 2026-11-21).** Many floating panels and windows (value panels, the page's floating panel, notes, labels at the pointer, drawers) float over the screen and sometimes cover what the user wants to see. Each should keep clear of where the action happens now (the pointer, the object worked on, what a tool previews), moving aside instead of covering it.
- **Delete any face ("Delete Face"), waiting for the user's go (2026-11-17).** Picked faces deleted, the neighbours grown over the gap (bosses, ribs, pockets, slots, countersinks, fillets): OpenCascade's `BRepAlgoAPI_Defeaturing` does it, but the build replicad ships (replicad-opencascadejs 1.1.0) lacks it (only booleans, the splitter, offsets, drafts, MakeFilling). Plan: rebuild replicad's OpenCascade package with that class added (Emscripten in Docker, about an hour), the .wasm kept in the repo instead of from npm (a dependency change: needs the OK); then Del on picked faces adds a "Faces deleted" step on any body, baked too. Without it: only case by case (holes filled today; countersinks, bosses could follow).
- **Fold and Bake: keep both apart, or make them one tool?** Fold takes a tool body out of the list into its body's boolean step; nothing is lost, Unfold lists it again, the steps still rebuild. Bake turns a body's steps into one stored solid and deletes its tool bodies nothing else uses; nothing rebuilds or can fail any more, only Undo brings the steps back; Rebake does the same again (the Baked step and later ones into one). Open: what each one is for the user, whether one tool can cover both (Bake that keeps the steps folded away, say), and how to explain it in the app.
- **"Drawn is drawn" as the new default (Option 2)?** Why: reconstructed from the 50 autosaves of hasi kinda works.mmk (2026-11-16): 4 h of work (12:10–16:06) thrown away and started over; one sketch pulled into 8 bodies, each a separate boolean step (shell front: 21 boolean steps, 27 tool bodies in the file); sketches on faces broke when their body went (four at once at 15:26); a sketch on shell front's own face joined into shell front, moved to a fixed plane 19 min later; fillets and threads taken out again; tool bodies outside the hinge's group missed their cut; two pasted bodies pointing to a sketch not in the file. What hurts is links nobody asked for (sketch → body, face → sketch, tool body → boolean), not parametric itself. The steps:
  1. A pull copies the shapes into its step (an `own` source, as Unlink makes): the sketch is only a drawing aid afterwards; editing or deleting it changes nothing.
  2. A pull from any sketch can join or cut the body it touches, not only from a sketch on that body's face: an extrude step with mode `cut` / `add` in that body, no tool body, no boolean step, nothing to group or keep with a joint (today only face sketches do, STATUS "Combining shapes"; elsewhere a pull makes a new body).
  3. A sketch drawn on a face keeps its plane as a fixed position (no body or step id), so it cannot break.
  4. Bake: done (2026-11-17).
  5. Real booleans between real bodies stay linked: a part cutting its own hole with clearance (hasi's electronics board, `linked` with `grow`), where parametric pays off.
  Lost: changing a sketch no longer changes the body; instead a step's own outline is edited in place (today only the sizes of one shape, `ownShapeFields`, so that needs building). Suggested order: 2, 1, 3. Weighed against: keeping everything and only fixing bugs (little work, the confusing model stays) and fully direct modelling without steps (simplest model, a new file format and much rework, no fillets that follow later cuts).

## To do (user list)
- A tool that fails must never delete the object (user, 2026-11-17): only its step goes, the body stays as it was, a red message says why. Shell does so since 4974676 ("Shell left out: …"); a fillet or chamfer that fails still deletes the object. Check every tool that adds a step: fillet, chamfer, coat, shell inside a boolean's tool body, thread, draft, push, bulge, finger joint, pattern, mirror, and booleans.
- Reference for later (2026-11-16): testdata/references/general-dimensioning.png, a general dimensioning example: dimensions from a datum (termination symbols: a small circle at the datum), centre lines, "32 crs" (centres), auxiliary dimensions in brackets "(55)", negative values "-10" from the datum.
- Reminder for the user (2026-11-12): in testdata/türkartenleser-2.mmk delete "montage block wand mirrored" (made before copies got their own tool bodies, so it does not build), then mirror, move and join again.

## Lines and polygons
- What follows a changed side moves along rigidly; a polygon's last point stays, so the side before it takes up the change. A shape meant to close differently (its last side at a fixed angle) can shift otherwise than wanted. Only sides changed through a formula; dragging a point moves that point.
- Mirroring drops typed angles, an arc's sweep too. `cad.line` and `cad.polygon` take plain points, no side formulas.
- Tangent lines: none tangent to two curves (a line ends tangent only from a corner in the plane); no lasting link to the curve; not in bezier or arc mode; a typed angle no tangent of a short arc runs at is ignored. A body's elliptic or spline edge only on an exact body lying in the plane.
- 3D lines: no point handles yet; a typed length or angle without an axis lock lands on the plane; switched to bezier or arc mode they stay flat; their own points snap only on the plane while drawing; sketch Offset, Mirror and laser / DXF use their plane projection; in one-line mode a click on a snap off the plane keeps the mesh point. To talk through with the wire tool (user, 2026-11-13).

## Cut and sections
- **Section caps flood the whole view (2026-12-02, seen by a browser check, testdata/HASI FINAL FINAL FIANL.mmk).** Opened as saved (section box on, X and Y narrowed, Section 1 off), the hatched cut-face cap covers the entire viewport, brown from above, dark from below, not only the cut faces. Hiding all 23 shown bodies at once leaves it; switching the box's three axes off clears it. So a body the caps still take (hidden in the document, a tool body, or a stale cap not rebuilt on hiding) marks the stencil everywhere: an open or inside-out mesh, or one far larger than its parts. To do: find the body (hide by groups and halve), then make caps skip what is not a closed solid or rebuild on visibility changes.
- **Bug (crucial, breaks models; 2026-11-16, bug report 2026-11-16T10-49-03 "the upper left corner is not cut", hasi.mmk):** a cut silently leaves a piece standing where the cutter's curve runs flat along a flat side of the body: a sketch point and both its bezier handles on that side's line (there: Sketch 4's right line, the point (42, −46.98) with handles at x = 42, the shell's side at x = 42). The curve stays within OpenCascade's tolerance (1e-7 mm) of the side for about 0.3 mm, so the side is never split there and the corner between that touch and the next is taken as outside the cutter; no error, the body just keeps the corner. Reproduced in a kernel test (shell rectangle 84 × 136.5 minus the ring: 332573 mm³ instead of ~324399). Not the cause: the cutter (exact, tolerances 1e-7) or tolerances in general. Tried, all the same wrong result: fuzzy 1e-7 … 0.05, glue modes, OBB, not parallel, common instead of cut, imprinting the cutter's edges first, OpenCascade 1.2.1 (newest, tried outside the project), `btolx`/`ShapeFix_Face` (that forum case was loose vertex tolerances, ours are 1e-7). Works: the cutter moved 1e-6 mm, or the handles off the line (only the point touching), or the side moved (the user made the rectangle larger). Open options: after each cut test points just inside the result's faces against the cutter's mesh and, only when one lies inside, redo the cut with the cutter moved 1e-6 mm (else warn on the body); or only the warning. Not decided.
  - Second case (2026-11-16, bug report 2026-11-16T18-38-24 "weird super thin shape", hasi kinda works.mmk): shell front cut by the speaker grown 2.5 mm, then by Body 345, whose sketch has arcs coaxial with the speaker. The cut keeps the grown speaker's front disc (y 3.37) as a skin with nothing in front, the solid still passes BRepCheck, and 24 cm³ of the body are lost; it also split off four 0.03 mm³ crumbs. Other grows (2.45 … 2.55) or the cut's order change nothing; the speaker moved 0.01 mm sideways (off the shared axis) gives the right, single solid. Fixed in that file only (speaker x 0.01).
- **Damaged baked solid (2026-11-18, bug report "last bool did weird things", HASI FINAL FINAL.mmk):** shell back FINAL's baked step is damaged around x −35…−30, y 30.5…32.5, z 97…103 (two faces of zero area; an old Ø4.5 hole whose dome touches the back face): OpenCascade's volume is 263 mm³ less than its mesh's (111118 vs 111381), and every boolean there comes out wrong (the screwdriver clearance pin: 0 to 78 mm³ cut for about 104, or an inside-out solid). Booleans now refuse with an error there instead. Open: no healing in this OpenCascade build (no ShapeFix); a bake could compare the solid's volume with its mesh's and warn; rebaking from the unbaked steps (hasi new repaired.mmk, the 3 mm fillet at 2.6 mm) may avoid the damage.
- Coming apart: bodies sharing steps by a link stay whole. A boolean's pieces share its tool bodies: moving a tool reshapes all of them. If an edit changes how many pieces there are or their order, a Piece step can point at another piece or none (it shows an error). `cad.boolean` and Python cuts do not split.
  - **Pull on a split body's face wipes its siblings' pieces (2026-11-25, bug report "again: extrude - the piece is gone", fuse holders.mmk; fixed in that file only).** walls 1 … 16 are one Sketch 8 pull each (a grid of 6 mm wall strips inside an outer rectangle), cut apart by splits and Piece steps. Pull −6 on walls 1's top face, then walls 2's, edited the shared sketch: the dividers under them got 6 mm shorter, but the outer rectangle eed7e7f9 (whose top edge lay in the same face) too. Every area is inside that rectangle, so the whole top cross wall (y 153…159) vanished: walls 6 and 11 (piece 3 of 4) and everything fingered to them failed. Fixed by giving the rectangle back its height (y 0, h 300+2*9.2696); walls 1 stays 6 mm shorter, walls 2 does not (its top 6 mm is the corner where it crosses the top wall, which no other body takes). Open: a pull on a split body's face should only move what makes that body (or make an own step), never shapes that bound other bodies' areas; and a Piece step that loses its piece could say which edit took it.

## Rotate and the angle control
- Reminder for the user (2026-11-14): sweeps and lofts now move by their own position and turn; in hugelshofen spiegelschrank.mmk "spout" had both changed while it stayed on its sketches, so it now sits off by them: set its Position and Rotation to 0 (or move it where it belongs).

## Scale
- Bodies scale only evenly: per axis needs `BRepBuilderAPI_GTransform`, missing from replicad-opencascadejs 1.1.0 like Delete Face's class (the same rebuild would bring both; 2026-11-24).
- A sketch on a face of a scaled (or mirrored) body keeps the face's place before the step: cap and side frames come from the extrusion, not from steps after it.
- Sketch shapes scale in their plane only: the plane itself (a base plane's offset), a 3D line's heights and a group's free sketches stay; typed expressions and side sizes become plain numbers. No Copy option, no key (toolbar and command box only).

## Pattern
- A group patterned (2026-11-20): its bodies are placed by their own positions; sketches in it no body is made from stay where the original's are. Rotate (and the move command) still turn or move a group with its own origin by that origin, which a body pulled from a sketch fixed in the world (a work plane) does not follow: there it stays put.
- Sketch pattern copies cannot be cut loose (only by deleting the original); typing into a copy or dragging it is undone at once. A second pattern of the same shapes needs them selected with another shape (else the first pattern opens). Copies carry no side formulas. Around a line in the sketch's plane turns around its start point.

## Thread
- A cosmetic thread is not in STEP or STL. A linked copy's own thread step opening its panel: not tried.

## Measuring
- A drawing tool's snap onto a free-form body edge (a spline) is close but not exact: the circle through the mesh points next to it.
- While a long build runs, a picked point waits up to 1.5 s for the solid, then takes the mesh's point (shown with ~).

## Interference and clearance
- A body that cannot grow by the clearance has no zone in the view, and on a joint's way only its overlaps count (no clearance there); the panel names it and each of its rows says "checked without clearance".
- "From 30°": the first step that hits (hinges 3°, at most 60: a revolve's whole turn 6°; sliders 1 mm however long), then searched between it and the step before (halving) down to 0.1° / 0.1 mm; a part thin enough to pass wholly between two steps and gone again is not searched for (no start shown: "on its way"). The sweep: flat faces sliding are exact; curved bodies and hinges also stand at each step (3°, at most 60; 1 mm), so a wall thinner than a step could slip past a curved part only if that part is thinner than a step too, and a cut along a joint has ridges of hundredths of a mm. A long slider takes as many steps as it has mm (each a test against every body near its way). Big curved files: not timed.
- A pair whose boolean OpenCascade fails at (seen on LIO: a USB plug against a 784-face shell body) counts as nothing found; the panel says how many pairs could not be checked.
- A and B cutting each other is refused with the usual build error.
- Speed on testdata/LIO test with lights.mmk (355 STEP bodies, Everything): the first check at clearance 0 waits for its longest boolean (one touching pair, 11 s alone); above 0 for the slowest single grow or distance (LIO: a grow that fails after about 100 s, a distance of two big STEP bodies about 70 s).
- Above clearance 0, whether a few borderline STEP bodies can grow (LIO at 0.5 mm: Body164, Body255, Body266; at 2 mm 1706–1710 rows) differs from one check to the next (OpenCascade's offset; why is not traced: growing from a fresh copy of the solid and booleans that leave their inputs alone did not change it). Their rows then say "checked without clearance" or not; at clearance 0 the rows stay the same (seen over many runs).

## Finger joint
- Bodies that are not boxes and meet only along an edge (no shared face) are refused. "The thinner one" behind a shared face is measured to its nearest flat back face over that face (by boxes), else to its farthest point.
- A batch's shorter joints get their finger count from the overlap boxes' longest sides (mesh boxes, not the kernel's slanted edge).

## Drawings
- A label's elbow dragged on the page (its handle) has no angle readout yet; Shift snaps it to the angle step already (the Label tool's second click shows the angle). Paper overlays have no text labels to show it with.
- Not tried by hand yet (2026-11-14; headless: auto views of Cut block and Plate, moving with alignment, corner scale, typed scale, hidden lines, a text, a line drawn on the paper, PDF opened by Ghostscript at A3. 2026-11-15, the Drawings tab: selecting two drawings, an object hidden in them, locking, a new body showing only in the unlocked ones, the small title block).
- Views are built anew from the bodies' steps in the worker for every change of them (as the key drawing is): slow for big STEP designs; imported meshes are left out of views.
- The title block editor draws only straight lines, texts and pictures (no rectangles or arcs; pictures are not left in DXF exports).
- Texts: DXF keeps their places and sizes, not their font, face or colour. An added font is one file: its bold and italic are drawn (stroked, slanted), not its own bold or italic files. In PDFs, letters the built-in fonts lack take a font of this computer (Local Font Access: Chromium only, the browser asks once); refused, or no such font has them: ? (a font added to the design for those texts works everywhere). The whole font file is embedded (no subsetting: big CJK fonts make big PDFs).
- Dimensions (2026-11-15): a linear one keeps the points it was made on (picture mm): when the model changes size it still measures between them (round ones follow their circle). Snaps only to line ends, corners, straight sides' middles and circle centres / quadrants: no edge picked as a whole, no angles, no dimensions on turned drawings. Nothing keeps dimensions from overlapping each other or the drawing. Tried headless only (front width and height, the M16 nut's thread, a chain, a cumulative series, Tab to R, a drag).
- Cut faces are hatched also where other parts lie in front of them (angled views of several parts). Touching parts are told by their cut faces' boxes, so two parts whose boxes touch without their faces touching (an L around a block) also get different hatching.

## Laser export
- A round face turning away from the view: tori, splines, cones and other rounds by their mesh, so where one makes the outline it is a polyline up to ~0.015 mm off. Where OpenCascade breaks fusing those (a torus cut at a slant) they are left out (the outline too small there) and that body takes 7–35 s instead of ~1 s. Green lines come only where flat faces as modelled meet, not at fillets or chamfers.

## Unwrap export
- Seams drawn by hand: not yet. Gores join nothing, not even each other. The examples measured before ARAP (the sample disc's rim, the Hasi shell) are not measured again.
- With many pieces the key's numbers go on in more columns further out, their lines crossing the inner ones; a face hidden in its view gets a dotted circle and line.
- Outlines are polylines from the mesh (0.05 mm off at most); no grain direction. A body open like a cup has one shell: its inside always comes along.

## Shell
- When OpenCascade's shell fails or is broken (some lofts), the body less its inside `t` in is used (`hollowedByOffset`): only flat open faces open that way, each through the inside of the body mirrored across it, so the opening ends flush along slanted walls (2026-11-14). An open face whose plane the body reaches past, or shares with another of its faces, still opens straight and keeps a lip there of the thickness times a slanted wall's slope. The last way (`rolled`, the body within `t` of its faces) opens any face, but a wall meeting an open face at a blunt angle ends square to itself there, a small notch short of the open face's plane.
- Walls exactly half as thick as a part of the body (0.5 mm on 1 mm walls) leave a cavity of no thickness: OpenCascade fails, "try thinner ones".
- The rolled ball fails on bodies with many small rounds: its fuse of many touching parts loses some (checked and refused), and past 60 parts it is not tried (it took a minute or more). A 60 × 40 × 10 plate with two holes, a rounded pocket and every edge filleted 1 mm does not shell at 2 mm nor coat at 1 mm or more (stress set, 2026-11-14).
- STEP parts often do not shell (2026-11-14 stress set, LIO: the stepped LED ring, the sockel, alu ring, Body163, Main switch): OpenCascade's inner offset comes back broken and the rolled ball fails or is not tried. Where they do (the bevel ring and magnet at 0.5 mm, the screw), checking the walls against the original body with a boolean wrongly finds them outside it (likely the deep copy's faces against the original's), so those results are unconfirmed beyond volume and box.


## Coat
- Growing fills holes and dents (a round face closed by one flat rim) and cuts concave rounds of at most the thickness back to their corner (`hollowFill`, 2026-11-14): cylinders, tori across their tube, spheres and other rounds, the last two by the planes touching them at their corners, other rounds recognised by how they bend at their middle; again up to 3 times, as one cut back can leave another (a torus corner leaves the round it turned along). Left as they are, so growing can still fail there: a torus bending in only along its turn (a convex round turning round a concave corner, as a pocket's rim filleted after its corners) and a tube groove (half way round or more).
- The montage block ("montage block wand" in testdata/türkartenleser 4.mmk, also montage-coat-stuck.mmk) coats Round at 1 and 4 mm since 2026-11-14 (part by part, `roundByParts`: 9 parts, 14-16 s in Node with the whole-body try first), but not Sharp, at 1 or 4 mm. Sharp does not distribute over a join (a part's corner inside another sticks out), and OpenCascade's sharp offset fails on its block itself: the countersinks of its vertical holes reach 0.25 mm past the edge of its 14 mm chamfer, so their cones cut into that face in slivers; at 4 mm its holes fill and leave conical dents whose sharp coat keeps a pointed pit. Its round bosses (r 10) touch the block's side x = -25 exactly where the split cuts, which left a face 37 µm wide (the split is now left out for those parts as float noise).
- Round coats grow part by part only when the whole body fails; sharp ones never. A part whose own coat fails (as the montage block's Sharp) fails the whole; parts are not cut smaller. A finish after the last join must be on picked edges (a rule as "all" picks other edges part by part) and is found within a box 2 × its size + 1 mm round its edges, checked by volume.
- A filled hole (radius up to the thickness) is not exact for Round: the true round coat keeps a dimple over each hole mouth, as deep as the thickness less √(thickness² − radius²) (a 6 mm hole coated 4 mm: 1.35 mm); filled, it is flat. Sharp over a square mouth is exact. Filled dents the same.
- Whether a coat works can depend on the machine's speed: grown whole, the costlier ways are skipped once the first offset took over 5 s (`offsetSolid`; Shell's inside too); the montage block's Round 1 mm failed once under load for that. Its part coats' fuse in one go comes out empty now and then (after a Sharp try in the same worker); joined one by one instead it takes 26 s, near the 30 s worker stop.
- Shell and Coat share one engine since 2026-11-14 (`offsetSolid`). Stress set then: 387 of 600 work (389 before; the lost ones were wrong before, as below, or a shelled LIO screw's round coat whose cavity now must shrink round); the plate with holes, pockets and fillets now shells at 2 and 5 mm, but takes 20-60 s (in the app the 30 s worker stop ends the 5 mm ones), and the whole set runs a quarter longer. A bent sweep's round coat at 5 and 20 mm fails since its corner's ridge gets its tube (as the loft below). In one Node process, OpenCascade's WebAssembly memory can break after several 60 s coats that fail (the Hasi encasing at 20 mm): later builds there then fail with "table index is out of bounds"; each worker in the app is fresh after a stop.
- Round coats of the loft from a square to a circle (stress set) are refused since 2026-11-14: its side faces meet at 60° ridges, which now get their tubes, and the 36 parts then do not fuse; before, the ridges passed as smooth and the coat came out dented along them unnoticed. A shell then coat of the slanted split box is refused for the same honesty: its inside, shrunk sharp, has grooves, and the old way rounded them sharp.
- Sharp corners have no way of their own once OpenCascade's offset fails on a body with ridges (the rolled ball makes round ones): a loft from a square to a circle coats round but not sharp (stress set, 2026-11-14).
- A shell or coat still running after 30 s has its worker stopped (the body shows an error); not yet watched: a shell or coat inside a boolean's tool body, and exports, prints, laser and unwrap, which build anew (a stuck one would hang that tool).
- The Hasi encasing (testdata/hasi on its head.mmk, STEP) neither shells nor coats: it carries a sliver face 0.00039 mm across near -46.1, 0, -11.1; sewn shut its volume changes by 31 mm³, so that is refused, and OpenCascade's offset fails with it.
- A concave round is cut back between it and its corner on its side of its flat neighbours (2026-11-14): an end cut at an angle by a flat face keeps what lies beyond. A cylinder's cut back runs along its axis and a torus', sphere's or other round's along its normals at its edges, so one ending at an angle on a curved face can lose a sliver beside it (a cylinder) or keep one (the others) before growing.
- Excluding the biggest flat face of a sharp 1 mm coat fails on 6 of the 32 stress forms (2026-11-14; boxes with vertical fillets and a chamfered top, a threaded rod, STEP rings): `withoutGrownOf` cuts it, but the coat comes out broken, which is now refused with a note (on main alone: "this face cannot be excluded"); before `withoutGrownOf` these worked.
- Excluding a face, flat or curved, removes exactly what grew out of it (`withoutGrownOf`, 2026-11-14): the layer over its surface, cut apart along the surfaces of the grown faces beside its own grown face, run on as far as they go. A spline surface does not run on past itself: where the grown face beside it is a spline, the cut can reach past it into that face's coat. Where its grown face is shared with another face's (two faces in one plane whose coats meet), that one loses its coat too; a face whose grown face is gone (narrower than the coat) excludes nothing. Tested on a cube's top, an L's step, a rounded block's side and a cylinder's side. Meshes cannot be coated (and stay so).
- Attach: a group as one of its objects moving by itself takes the others along (by its own origin, else when all its bodies moved as one). The anchor only shows where it is: Rotate still asks for its point. Joint swap (⇅ in a joint's panel) keeps the motion between the two, so the whole assembly can shift when the joint is not at 0. Rotate around the anchor: the user wants to try it first, ask again later.

## Curves
- Sketch areas come from OpenCascade's splitter, fuzzy within 1e-3 mm: a line ending up to 1e-3 mm short of a curve still closes its area. Picked areas are joined as solids, not flat.
- Moving a point holds tangents through arcs (`tangentsHeld`) except: an arc turned almost straight or doubling back, a chain ending back at the moved point, a bezier's handle (it turns and stops there), dragging a bezier's handles (does not reach an arc beyond).
- A curved polygon's corner radius shows only on the extruded body, not in the sketch.

## Extrude
- Seen once by hand (2026-11-08): "Extrude: memory access out of bounds" (a WebAssembly error out of the kernel). Steps to reproduce unknown.

## Bake
- A sketch on a baked body's face goes onto a fixed plane in the body's group: a body a joint moves by itself (not through its group) leaves the sketch behind, as does moving the body by its own position. A `body` frame for fixed planes would keep them on it.
- Not tried in the app yet (2026-11-17; headless: the STEP round trip of shell front and shell left of hasi kinda works.mmk).

## Combining shapes
- Fillets and chamfers on picked edges run before the next join or cut after them (2026-11-12): older files whose picked finish came before such a cut keep that cut sharp. The broken-solid note has not been seen on a real file yet; each step's check is not timed on big bodies.
- History step panels: Push, Shell, Split, Loft, Sweep, Mirror and Piece only typechecked (the sample has none of those steps). Loft and Sweep keep their shapes (picked again only by a new one); a revolve of a body's own shapes has no pointer turn.
- A face pulled into a New body: only flat faces pulled alone; a face whose outline the kernel cannot read is left out.
- A clicked face's step by its surface: a step whose faces lie on surfaces an earlier step had gives them to the earlier one. Cones, tori and free-form faces count by their box (not bound in the kernel's bindings). Bodies over 2000 faces, one-step bodies and a linked copy's own steps are not followed.

## View
- The file name in the top bar cannot show its folder (File System Access gives none); a desktop wrapper could.
- After the view cube went over the top, the camera glides upright on a cube side, corner, Home or orbit: not tried in the app.
- The line view types with a section: Important lines hide edges behind other bodies as Visible lines do (the cut copies have no per-body depth pass, `ownLines`); creases are not drawn in the cut.
- All lines: the ground grid draws over the edges (they test no depth, so they write none).

## Copy and paste between tabs
- Pasted in another tab, what it points to beyond its tool bodies, sketches and parameters stays behind (its step shows an error). Units are not converted. Copied in an older version: refused.

## Moving the view without a button
- Shift + swipe not tried on a real trackpad (macOS may turn Shift + scrolling sideways).

## File menu
- Firefox and Safari cannot open files again by themselves: Open recent stays greyed there. Tested in Chromium with the open picker stubbed, not with files on disk.
- Autosave on a file opened from disk (2026-11-14): a note asks for a click to allow writing (the browser grants a picked file read only); not tried in a real browser (headless files are always writable).

## Terminal
- A drawing tool between clicks (no button down) does not hold off a script's result.
- `cad.measure` knows bodies as built when the run began; a box of something turned in the run is the turned box's box; it only gets numbers when the run's text contains the word measure.

## Imports
- cadmpeg: Hasi.f3z brings 15 solids more than Fusion's export (a block, bars and pads) and one tiny Pi part sits 0.5 mm off. NX and Creo .prt give no geometry. No test runs it (needs a Worker). Whether other formats' hidden parts reach its STEP is not checked.
- One colour or texture per part (vertex colours averaged); above 200 parts they merge by colour and texture. A texture's tint (colour factor, OBJ `Kd`) is not kept. SketchUp colorize is our reading, not checked against SketchUp, no test. 3MF textures: no test (needs DOMParser). An OBJ's .mtl counts only when dropped or picked with it. A textured material on a body without texture coordinates repeats every 12 mm. Big textures make big files.

## Speed
- Dragging a drawing on a page (fuse hunt 2, 2026-11-20): ~100 ms per move after the fix below, about a third each the model's update, the page laid out again (`show`, `pageOf`) and the paper redrawn (`setPaper`); a drag could skip the model's update until let go.
- Dragging bodies and editing sketches: not measured yet.
- Creases on LIO: worked out on the main thread; the first time some single steps take 0.1–0.5 s (search trees of 40k–110k triangle meshes, a few heavy pairs: screws in their holes), so the view stutters a few times in those ~6 s. A worker would take them off.
- A click on LIO: the view's redraw (outlines, ~20 ms) and the right panel and bars, rebuilt on every render (also when kernel boxes arrive).
- A live render keeps the GPU busy for its whole render (~80 s on LIO); other extra views turn at 15–30 fps meanwhile. A moved body could refit the BVH instead of a rebuild. Each live view holds one WebGL context more.
- OpenCascade keeps ~70 KB per boolean (200 rebuilds of the ZOO's box: worker 100 → 344 MB); replicad's translate, rotate and extrude leave small handles. A big idle worker could be made anew, its bodies sent again (not built).
- One solid of thousands of faces still meshes all its faces' data at once.
- A big STEP body's tight box (`AddOptimal`, ~2 s on LIO's biggest) cannot pause, so a drag right after a STEP import waits up to that long; the first ask for a body shown from the file waits for its STEP read (~1.5 s), with no reading bar.
- A fillet touching a spline face is still slow (a side bulge ~60 s): the fillet trials themselves.
- Areas run in the first worker; exports, print check, laser preview, key and unwrap read other workers' STEP files again.
- A single big body is the floor of opening (LIO's biggest 3.5 s). replicad's multi-threaded OpenCascade (`replicad-opencascadejs/multi`, needs COOP/COEP headers) is untested.

## Assumed, change if wrong
Answers assumed where a request left a question open.

- Sphere's ways: three points give the smallest ball (three alone do not fix one), four the exact one. "Three planes and a centre or diameter": after the third plane, the pointer sets where its centre lies (snaps count) or a typed Ø sets the size. A sphere is plain numbers afterwards: it does not follow the points or planes. `cad.sphere_through` takes 2, 3 or 4 points, `cad.sphere_planes` three planes and a Ø.
- Dialogs and panels close with one icon (`closeButton` in src/ui/icons.ts): Settings, Materials, Renders. × buttons on list rows and cards delete things and stay as they are.
- "Edit material…" beside the material list uses the materials icon, the same as the top bar's button.
- An image's rotate button turns it right away with the pointer, as Rotate does for bodies; the Turn field stays typed from 0 each time, because images store no turn value of their own.
- A tool body listed in another group than its body: moving that whole group moves the tool alone and so reshapes the cut, and moving a group holding only the body leaves the tool behind. Moving the body itself takes the tool along.
- A tool body in a group turned differently from its body's goes along by the same move in the world (tried 2026-11-13 through Python: before, a 90° turned group sent it sideways).
- Deleting a tool body removes its cut too, also when it is listed elsewhere, since the cut is built from it. Keeping the cut would need a Flatten step (see CAD goals).
- Dragging a tool body right under its owner, or among that owner's other tool bodies, lists it under the owner again; anywhere else lists it there.
- Tab goes through on line / on edge / a point along it only before anything is drawn; while drawing Tab keeps its other uses (a size's other field, a line's angle), so the nearest wins there.
- A work plane selected alone shows its green grips (as its panel does) and stays green with a stronger fill, not selection blue: the user asked for the look of drawing it.
- The list's boolean colours reuse the joint's two colours: the body it cuts as "stays", tool bodies as "moves".
- A tool body's eye: off hides it until selected, on shows its red outlines at all times. Only tool bodies listed elsewhere have it; those under their body keep just the red icon.
- A joint's sweep shows in see-through orange for the bodies being checked. Interference and clearance are one tool: Clearance 0 is interference. A row's Cut A | Cut B | Ignore control shows on the row the pointer is on, or the part clicked in the view; Ignore lasts while the panel is open.

## Pull on a body
- Cut is offered when the pulled solid shares volume with the body (mesh test, shrunk a hair along and across the pull); a strongly concave shape can still touch there.

## Group origins
- Inside a group's own origin a base plane seen from behind still draws into that plane's sketch (a fixed plane would not move with the group).

## Not tried in the app yet
- Delete on picked fillet or chamfer faces the view does not tell as its parts (`stepAt`): only typechecked.
- T and D into a sphere's Ø (three planes).
- The candle's chamfer was not timed on its own.

## Found by hand, not reproduced
- Closing a polygon inside sketch mode left sketch mode (checklist: "Closed inside sketch mode"); not reproduced on 2026-11-08; the exact steps are needed.

## Bug reports
- Open from bug reports of 2026-11-16 to 18 (folders lost 2026-11-20; their designs were hasi.mmk, hasi new.mmk, HASI FINAL FINAL (FIANL).mmk):
  - "Piece: this piece is gone" on shell back FINAL 2 still failed on 2026-11-20. Likely: the cut split the baked shell into two pieces, the hidden other one ("shell back FINAL", piece 0) a sliver without volume; since 2026-11-18 12:04 booleans leave such slivers out, so only one piece is left and index 1 is gone. The sliver's volume not confirmed.
  - "Warning: 1 face has been skipped due to null triangulation" in the console on a 3D print export (shell left 2, hasi.mmk); that design now shows several "the cut came out wrong" errors on shell left 2's cuts.
  - Not checked again (no error on 2026-11-20, geometry and timing not checked headless): a chamfer on shell back 2 took about 5 minutes; Body 361 showed an open face after a cut; a body joined to "m12 thread!" stopped short of the threads instead of overlapping; a cut by "lip correction" showed no loading bar, did nothing and its tool body went (folded).
  - "Fix my object at that edge": the damaged corner of shell back FINAL's baked step (see Cut and sections, "Damaged baked solid"); needs the current file, not the copy of 2026-11-18.
  - "Those orange 3D markers stay around" (2026-11-16): its folder stays in bug-reports/; the user specifies it later.
- Online (a built app, no dev server) a report downloads as a ZIP (2026-11-20): it does not reach the repository (an issue) or a mail by itself.
- The first picture is the 3D view only; the whole tab needs the browser's share prompt (a picture without it would need html2canvas: not approved).
- Typed text shows only as a field's value when it changes; keys typed into a field do not, except Enter, Esc, Tab and shortcuts.

## From the checklist sweep (2026-12-02, browser checks)
- **Inside a turned group: the move gizmo, drags and their steps, X / Y / Z fields, To object and point to point go along its axes** (checklist sweep 2026-12-02, round 2): Zoo Turned group (rx20 ry30 rz40), Turned box selected. Along the group's axes and correct: X/Y/Z fields (10 each -> position 10,10,10, world moves = the group's orthonormal axes), the gizmo's X spoke drag (position 0 -> 24,0,0, whole steps), dragging the body along group Y (-> 24,38,0), point to point (fields 21.9952,-25.2137,-0.7312 = exact group-axes difference; corner lands on the target). Wrong 1: To object (X field, T, a sharp target box's corner, snapped 'corner'): the box moved 25.5442 along group X so its +X side sits at group x 45.54, the corner is at 67.54: 22 mm short. extentAlong (src/main.ts ~2152) projects the corners of the world axis-aligned box (viewer.measure box) onto the turned axis, wider than the turned box (AABB half 41.99 vs true 20 along it); viewer.boxAlong would give the tight span. Wrong 2: the drag label beside the pointer shows the world X part, not the group-axis distance: field 10/16/24 while the label reads X 6.6341/10.6146/15.9219 mm (= value x 0.6634); applyDrag (src/viewer/viewer.ts ~6727) formats d.by.getComponent(axis) of the world vector instead of inAxes(d.by). Expected: To object's side reaches the corner; label = the field value.
- **T on a round edge or face, in: a position field, drawing a circle, a pull, a move field: the value lands on the true curve** (checklist sweep 2026-12-02, round 2): Cylinder d 20. GOOD: body position X/Y fields, T on the round top edge (4 angles) and on the round side face (4 spots, angled view): X and Y from the same pixel give r = 10.0000 (+-5e-5, the 4 decimals); circle drawn from the top centre, T on the edge: d 20mm; first move field (M, T, edge): exact. FAIL 1 (sizes rounded): T in drawing/pulling puts host.lengthText = toFixed(2) into the size (main.ts:7773), so the value is not on the true curve: cylinder d 20.1234, circle from its centre + T on its edge -> d "20.12mm" (not 20.1234); pulls went in as 6.02 / 7.99 / 8.77 / 4.8 mm (true 6.0182 / 7.9864 / 8.7715 / 4.8022). The position/move fields keep 4 decimals. FAIL 2 (move, second axis): box 5x5x5 at (30,30). M, T on the edge point (7.9864, 6.0182) fills X -19.5137 (exact); Tab to Y, T on the same point: the preview box, already moved in X, has its own corner under the pointer, the snap says "corner" (the moving selection itself) and Y gets -21.5015 instead of -21.4818 (0.02 mm off). Same the other way round (Y first, then X -19.5231 instead of -19.5137).
- **fuse hunt 2, Shadows: half as dark as before; the acrylic tube unshaded, the end caps and inside parts shaded through it** (checklist sweep 2026-12-02): fuse hunt 2: 21 bodies fail to build ('its picked areas are no longer closed by their lines'): POM-c endkappe B (+ mirrored + pattern copies), Body 8/19/20. Its Fuse Assembly shaded view has no end caps, its POM-c endkappe page is empty. fuse hunt CRAP builds all 209. Shadow darkness/tube part not judgeable
