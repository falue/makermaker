# Things to check by hand

Commits to check, newest first, one line each (every commit that changes what you can see adds its title on top, under its day); the old list is the Backlog at the end. Test files: `node scripts/make-test-lamp.mjs` writes testdata/desk-lamp.mmk; the sample (npm run dev) has the named test bodies. Failures go to [looseEnds.md](looseEnds.md); a passed item is marked `[x]` and stays where it is. Since 2026-12-02 open items are checked by the browser checks (`npm run e2e`, marked "(e2e)" when passed); only those ending "— needs you: …" are for a person (search for "needs you").

## For a guided (voice) QA session

1. One small test at a time, slowly, naming the tool, the mode and exactly where to click, press, drag or type; wait for the answer. "Repeat" repeats the same test with pauses; asked for the goal, explain it.
2. This list is the specification: do not invent behaviour or tests. An exploratory check is not a failure just because nothing changed. A request for new behaviour goes to looseEnds.md only, not here.
3. An item passes only when all of it was confirmed: mark it `[x]` in place. Partly confirmed: split it in place into an `[x]` line for what passed and a `[ ]` line for what is open. Obsolete (the tester says so): mark it `[x]` and end it with "(obsolete)".
4. A failure: leave the item `[ ]` with "(fails, see looseEnds)", add to looseEnds.md what was done, seen and expected (user-observed, not reproduced).
5. Write both files about every six tests, or when asked or stopping; say so only once written. Short replies: pass / fail in one sentence, then the next test.

## Commits to check

### 2026-12-02
- [ ] View layout in HASI v4: open a sketch, Rectangle, Circle, Line one after the other: their mode rows cover nothing; the mode note shows under the row; Ortho/Persp/cog/+ View bottom left ride up and down with the Section view drawer; the cog's panel opens upward; Move (M) and Rotate panels at the top sit under the crumb row (79c9e38) (e2e: view-top-row checks rect + drawer)
- [ ] Project curves: a cylinder cut at a slant, a sketch on the ground, P, click the slanted face: its outline a smooth ellipse with few points (not a chain of 180); a hole seen from the side (sketch on XZ): its rim one straight line; Offset (O) on the projected ellipse: a smooth outline too (6822f53)
- [ ] Sketch Offset icon: in a sketch the Offset button shows a square inside a rounded square, not the shell's U; same place, O still works (bc46d56)
- [ ] ⌘D again: select a body, M, type 20 in X, Copy on, Enter; ⌘D ⌘D: two more copies 20 mm apart in a row. Rotate a body 30° around Z, ⌘D: it turns 30° more; with Copy: a ring grows. Nothing moved yet (reload), ⌘D: Duplicate as before (1fbe11e)
- [ ] Laser colours: File → for the laser, a 3 mm, a 1 mm, an 8 mm and a 4 mm board, Export SVG: cuts blue, cyan, red, magenta; names and the key drawing orange (its folds dashed); slanted parts' lines green; the DXF in a CAD app: layers CUT_3MM, CUT_1MM, CUT_8MM, CUT_4MM (a0b8ffb) — needs you: the laser software reads the colours
- [ ] Design dropped on a drawing page: drag a .mmk onto a page: it opens (or asks, as in the 3D view), it is not placed as a picture; a PNG still lands on the page (a52ad3a)
- [ ] Export panels scroll: File → for the laser with many bodies: the list scrolls, the title and Export stay in sight (e885150)
- [ ] Section slider marks: hover the 0 mark: "X 0: the design's zero point"; the middle mark: "The middle of the objects" (1d3bfe2)
- [x] Drawing a rectangle: the first press no longer throws an error (423a9d4) (e2e)
- [ ] One file, one tab: open a design in tab A; open the same file in tab B: a big dialog in B; Close this tab: B closes (or shows a new design and says to switch), A's title flashes; again in B, Take over: A shows a dialog "taken over" and lets it go (unsaved changes there stay as untitled); a new tab no longer reopens the last design while another tab has it; two files of the same name in different folders: no dialog (b461f44)
- [x] GLB import: parts keep their names as written, spaces too (cc9593e) (e2e)
- [ ] Pattern moves as a whole: a body, Pattern around (Linked off), join the copies into it, move it: all fingers move with it, none swing round; a body with an around pattern (not joined), move only the original outward: the ring gets bigger as before; move all of them: the ring moves along (241eae3)
- [ ] Online bug report into a folder: online (Chrome), ⌘B, Send: a folder picker asks, pick makermaker/bug-reports: a folder <time>-<comment>/ with report.md, shots, design.mmk appears there; the next report goes there without asking (after a reload: one permission click); cancel the picker: the ZIP downloads as before (bd49bec) — needs you: OS folder picker and permission prompt
- [ ] Export during the 3D print check: File → 3D print, click Export while rows still say "checking …": the panel closes, "Checking the bodies for 3D printing" shows at the top, then the file saves / downloads by itself (7e974c4)
- [x] Flat drag angle lock, sketch shape: free; Shift 45° with ticks; A then Shift: 30°; typed 15 goes 15 the way dragged (b9b5386) (e2e)
- [ ] Flat drag angle lock, picture and page: drag a picture on a plane, and an item on a drawing page: free, Shift locks to the angle step (b9b5386). Note: A pressed while Shift is held is Shift A (coarser): press A before holding Shift
- [x] Gizmo lets clicks through: a press in its circle off the arrows starts no move, one on an arrow does (e7764a2) (e2e)
- [ ] Gizmo while aiming: open the move fields, To object (T), click a body behind the gizmo: it is picked (e7764a2)
- [ ] Dropdown stays open during a build: a body, + Fillets and chamfers…, at once open its edges dropdown: it stays open while the fillet builds; choose one: it applies, the panel updates; open it and click elsewhere: the panel updates then (636f796)
- [ ] Boolean keys: two bodies selected, `.` joins, `-` cuts the first by the second, `:` (Shift + .) intersects; nothing selected: the key starts picking, click two, Enter; typing -5 or 3.2 while pulling still types; the Boolean buttons' tooltips show the keys (23d3147)
- [ ] Paste in place: select a body, ⌘C, ⌘⇧V: a copy right on top of it (move it to see both), ⌘V still 5 mm aside; shapes in a sketch the same; also in the Space command box as "Paste in place" (d624e59)
- [x] Sketch pattern plain: select shapes in a sketch, Pattern, grid 3 pcs: copies appear; change the original's size afterwards: the copies stay as they are (55a2268) (e2e)
- [x] Bake linked pattern: a body with a linked pattern (Linked on), right-click the original, Bake: the original and every copy are their own rows in the list, each its own solid (19549b8) (e2e)
- [x] Extrude target lit, drawn shape: a circle drawn on a body's top face and pulled: the body outlined orange for Join, not after Alt to New body (0bfc6fb) (e2e)
- [ ] Extrude target lit, Extrude tool: draw a shape on a body's face, Extrude it (E); while pulling the body is outlined orange for Join and Cut, not for New body (tap Alt to step through) (0bfc6fb)
- [x] Pattern keeps the list folded: Pattern a group (or a grid without Linked): the new groups / "Grid" show folded in the list; clicking bodies to pick them for Pattern unfolds nothing (067c84b) (e2e)
- [x] Base planes small: nothing selected, New sketch: the three orange planes at the origin are a bit bigger than the origin axes, stay that size on screen while zooming, and clicks beside them reach faces or empty space (5872896) (e2e)
- [x] Shapes drag free: in a sketch drag a shape: it moves freely in the plane; hold Shift while dragging: it moves along X or Y only; a picture on a plane the same (025296a) (e2e)
- [ ] Round face sized by Extrude: E, click a cylinder's side (Body 344 in HASI v4), pull, type 3.2, Enter: its Ø changes, no "No outline found on that face"; a flat end face with Alt to New body still makes a new body (0529283)
- [ ] Join onto linked copies asks: HASI v4, select Body 355 (6× pattern) then holder, Join: a dialog asks; Enter: holder keeps the result with all 6 tabs in it, no ring of holders; "Into all 6" gives the old ring; Cut is not asked (de7a340)
- [ ] Construction shape in picked areas: HASI v4, "Ball 329 3" and Body 361 build again, no "a shape of a picked area is gone"; Body 361 looks as before the circle became a construction line (e0ea9e5)

### 2026-11-25
- [ ] Bad sketch value named: type `$nope` as a circle diameter in a sketch that an extrusion uses: the body's error says "Sketch N has a value that does not work: unknown name …", not "its sketch was deleted"; fix the value: it builds again (6ddf564)
- [ ] Baked finger partners build: the walls file from the bug report (walls 1, 2, 7, 12, floor): no "STEP file could not be read"; bake a body that gives fingers to another: the other still builds (9c43f6e)
- [ ] Body pattern by a parameter: ZOO "Peg 1" with copies: change $pegs to 6, then 2: pegs come and go, 6 mm apart; select a peg, Pattern: Change pattern shows `$pegs`; move Peg 1: the others follow; type `$n` as Count in a new Around pattern of a body, change $n: copies come and go (fb0626f)
- [ ] Rotate with a parameter: a body, R, Z axis, type `$a` as the angle, Enter: Position panel Rotate Z shows `$a` (or `30 + $a`); change $a: it turns; turning around X of a turned body keeps expressions as `$x + 12.5` (9c0dfcf)
- [ ] Scale by a parameter: a 40 mm body, Scale, type `$w` in mm mode, Enter; change $w: the body follows; its Scale step's panel shows the factor `($w + 0mm) / 40mm`, editable; ZOO "Scaled 150 %" still 150 % (f4f867d)
- [ ] Sketch pattern by parameters: shapes in a sketch, Pattern, X pcs `$n`, gap `$g`, Enter; change $n: copies come and go; select a copy, Pattern: Change pattern shows `$n` / `$g` (also with Overall on) (3e1f91e)
- [ ] Hints follow the hotkeys: in Settings → Hotkeys rebind Confirm (Enter) and the Precise role (Ctrl → Alt); start Extrude, a rectangle, Rotate: their hints and the footer show the new keys; toolbar tooltips (Extrude, Move, Undo …) and the command box too; a dialog's × says Close (Esc or the new key); Reset to defaults: all back. Scrub a field label: the footer says Shift coarse, Ctrl fine (518daee)
- [ ] Hints show the bound keys: the ruler button by To object says "L: Distance measure", pull size labels show the target T and ruler L; rebind To object in Settings → Hotkeys: the hints (Shell, Cut, Thread, Bulge, Work plane, joint limits) follow (c72b642)
- [ ] Move (M) with `$fuse` typed in X: the body's Position X shows `$fuse` (or `25 + $fuse`, `$x + $fuse`); change $fuse: it follows. Same with Copy checked, and for a group with a custom origin. Plain numbers typed still give plain numbers (f0d5384)
- [ ] fuse holders.mmk (fuse hunt 2): change $fuse or $pufferCondensed or $steg: the columns and bridges shift along X and keep touching (positions rewritten as parameters)
- [ ] Parameters: with $fuseDia, type `fusedia 8` in the new-parameter field + Enter: $fuseDia becomes 8 (no second one) and its field has the focus; `fusedia` alone + Enter: just focuses it (2565091)
- [ ] Type `$` in any value field (Objects tab open): the left column shows Parameters; leave the field: Objects again; click into the Parameters list meanwhile: it stays (d0d0214)
- [ ] Parameters in any case: with $fuseDia, type `$fusedia` or `$FUSEDIA` in a value: it takes $fuseDia's value; `$fu` + Tab completes it; adding `$FuseDia` in the list says it exists (552f881)

### 2026-11-24
- [ ] Scale (edit bar after Rotate): a body scales evenly from its middle or a clicked corner, % and mm, Esc puts it back; sketch shapes per axis with the chain off (circles become ellipses); ZOO "Scaled 150 %: block with a hole" step panel (5a9c7ae)

### 2026-11-21
- [ ] Drawings: a selected dimension's end point dragged follows the pointer smoothly, the value changing live; near a point of the drawing it snaps (777653f) — needs you: smoothness of drag feel
- [ ] Drawings: Ø and R dimensions look and behave as labels: value on a shelf, leader bending round texts and values, ISO triangle / SIA lines; drag the value: the elbow moves with it (1def54b)
- [ ] Drawing a rectangle: the size field being typed into has a grey ring round its blue border (light and dark mode), the other field's text is grey (c798580)
- [ ] Label: a leader never runs through its own text, another text or a dimension's value; past a drawing it crosses as few lines as it can; dimension lines may be crossed (8fbfdf7)
- [ ] Drawings: with shadows, rods passing through a cap no longer show through its front (fuse hunt CRAP: Fuse Assembly page) (701cb7f)
- [x] Extrude: the M5 rod's end face pulled as a new body: a new body, the rod unchanged, no "No outline found" (909256c) (duplicate: newer: "Round face sized by Extrude" covers flat end New body)
- [ ] Dimension tool: a click on a line between its points, or on empty space inside a straight drawing, takes that point (it moves with the drawing); a fillet's end point picked lights no orange circle; a circle shows orange only with the pointer on its line (4a04da9)
- [ ] Drawings: clicking a shaded drawing (anywhere in its box) selects the drawing; Tab there selects its squircle, Tab again the drawing; Tab over a dimension on a drawing steps dimension → drawing (155af2d)
- [ ] Hotkeys: 1 Line, 2 Rectangle, 3 Circle, 4 Polygon, 5 Sphere, R Rotate, L Distance measure, O Offset; on a page D Dimension, T Text (again: Label); tooltips and hints show these keys (4bb1ec5)
- [ ] Sketch: a rectangle selected, a point picked on its reference diamond: the blue arrow is thick (2.5 px) (04db1a3)
- [ ] Drawings: a selected dimension's gap handles (hover its extension line), its value's own place and a label's elbow are blue; measured points, tips and snap points orange (f527c85)
- [ ] Handles and snap points one size (9 px) everywhere: sketch, 3D snapping, measure, move grips, paper rings and corners (11b0ba6)
- [ ] Drawings: a section plane set with several drawings (or none) selected: each other drawing gets its section line once, one click selects and Del removes it (b8c4936)
- [ ] Drawings list: rename a drawing by clicking its name again, by double-click, or Rename… in its right-click menu (several: counting on); emptied it shows its made-up name again (f9ea506)
- [ ] Page and drawing panels: Decimals and Dimension style each on a row of their own (e4a8316)
- [ ] Label: switching a page between ISO 129-1 and SIA 400 keeps every leader's way; ISO tips are filled triangles, SIA tips two lines (494fa3c)
- [ ] Label: a leader bending round something runs 10 mm straight out of the text line and 10 mm straight into the arrow, the arc between without kinks (30b20da)
- [ ] Drawings saved with the file: save, open again: the pages' drawings show at once (no "Drawing … objects" loader); a model changed meanwhile: those drawn anew (69288fb)
- [x] Label: a leader bending round something meets its straight part without a kink (51b34e4) (duplicate: newer: "Label: a leader bending round something runs 10 mm")
- [ ] Drawings: turning an angled drawing by its blue point shows the model shaded on the paper at once, smoothly; let go, the exact drawing replaces it where it was (dimensions come back) (1fa991d) — needs you: smoothness while turning
- [x] Drawings: turning an angled drawing by its blue point follows quicker; let go, its thin inner edges and see-through lines come back (1e854b6) (duplicate: newer: "Drawings: turning an angled drawing by its blue point shows")
- [ ] Drawings: with shadows, the lightest face of each drawing is pure white (827143f)
- [ ] Drawings: the squircle behind shadows half as dark (cfcbbc1)
- [ ] Drawings: the squircle behind shadows: click where it shows (not on the drawing) selects it, drag moves, a corner sizes it (Alt: from the middle), Del removes, the drawing's Squircle switch brings it back; it is 25 % smaller than before (404f15b)
- [ ] Drawings: a drawing with Shadows on sits on a light grey squircle (tall thin, long skinny, large parts; PDF and SVG too) (5d22395)
- [ ] Drawings: a selected linear dimension's points each have a handle; dragged, it snaps to another point and the dimension measures to it (a chain's shared point moves both); the gap handle shows only with the pointer on its extension line (383cfaf)
- [ ] Drawings: a body is fully see-through only with its material's See-through slider all the way right; a little less: what lies behind it shows dark grey, not black (1b47eb1)

### 2026-11-20
- [ ] Dimension tool: an arc (fillet, slot end) turns orange only with the pointer near the arc itself, not on the rest of its circle (4c09164)
- [ ] Drawings: a label's elbow handle dragged with Shift turns its leader to the angle step (b21221c)
- [ ] Drawings: a dimension's value dragged snaps onto the line its own place's baseline runs along, horizontal and vertical (a guide shows it) (20285dc)
- [ ] Drawings: a label being typed shows its arrow; a right-aligned label's field grows leftwards from where the text lands (7d387de)
- [ ] Label tool: its leader's angle shown as a line's, Shift turns it to the angle step (85f0de2)
- [ ] Drawings: a chain's dimensions each get their value drag, extension-line handles and value rings; an extension line's start snaps back to its usual gap (810d228)
- [ ] Drawings: a dimension's floating panel as compact as the tools' value panels (8aee0f7)
- [ ] Label: icon a filled arrow, its line to a shelf, a T on it; two clicks (tip, elbow), the text beside the elbow away from the tip; selected: a ring at the elbow, dragged the text follows
- [ ] Dimension selected: a ring where its number belongs; the number dragged near it snaps back
- [x] Text tool, Label: icon an arrow with a plain T; clicks: arrow tip, elbow, text start; the text on a line through the elbow, 2 mm clear, right-aligned when left of it; a leader bending round something runs 10 mm straight first (obsolete: label icon/clicks replaced: "Label: icon a filled arrow... two clicks")
- [x] Dimension: picked only near its lines or on its number (not in the empty box around it); one linear dimension selected: a ring at each extension line's start, dragged along it the line starts further off or nearer (obsolete: rings replaced by hover gap handles (Drawings: selected linear dimension 383cfaf))
- [x] Text tool, Label: its arrow filled (ISO 129-1); a dimension's floating panel on one line (duplicate: newer: "Label: switching a page between ISO 129-1" and "compact" panel)
- [ ] Drawings: select a dimension, drag its number: the number moves by itself (the dimension stays); undo puts it back
- [x] A drawing with Shadows turned by its blue point: no shadows while turning, back once let go (532d4e0) (obsolete: STATUS.md:403 now shaded meshes while turning (1fa991d))
- [ ] Export dialog: a format switch, its hint changing with it, a real checkbox Only …, an Export button (Enter); one object exported: the file named after it
- [ ] Stacked pages: 80 mm apart; zoomed out, pages wholly in view at full strength; pan or zoom onto one other page alone: it opens; a click on a see-through page or a page row in the tab: centred and fitted
- [ ] fuse hunt 2, Shadows: half as dark as before; the acrylic tube unshaded, the end caps and inside parts shaded through it
- [x] Drawings with several pages: all lie one above the other (zoom out), the others see-through (75 %); a click on one opens it (duplicate: newer: "Stacked pages: 80 mm apart")
- [ ] Drawings tab: Save to at the bottom right above PDF / DXF / SVG and Export; Export as tall as those (08198eb)
- [ ] Drawing with Hidden lines on: dashed lines lying on each other show as one dashed line (no near-solid stripes)
- [ ] Section view drawer on a drawing: a notch at the objects' middle per axis; a handle dragged near it snaps there (a click on the notch puts the nearest handle there)
- [ ] Drawing selected, Shadows on: its faces shaded grey (light from the top left), lines over them; PDF and SVG show it too
- [x] Export (top bar): a small dialog, STEP / OBJ / STL / 3MF, with Only the selected when something is; the last format is first (Enter) (duplicate: newer: "Export dialog: a format switch")
- [ ] OBJ export (dialog or the 3D print panel): one .obj and its .mtl, bodies named and coloured; opens upright (Y up) in Blender — needs you: needs Blender
- [ ] Drawings: a chamfered / filleted part: its contour 0.35, the chamfer and fillet lines inside it thin (0.25); two parts overlapping: the front one's outline stays 0.35
- [x] Drawings: edges thinner (0.35), cut outlines still 0.7 (b8ba043) (duplicate: newer: "Drawings: a chamfered / filleted part: its contour 0.35")
- [ ] Saved design, first PDF export: the top bar says what to pick; pick the document's folder: PDF in ./drawings; pick another folder: PDF there (and Save to shows it) (c8c2b6f) — needs you: OS folder picker
- [ ] Small title block (now 140 × 10): the customer small at the title cell's top right (where its label was), a Created by cell, Scale and Sheet narrower
- [ ] Drawings: a plain cylinder (fuse hunt tube) shows no line along its side (b870631)
- [ ] Drawings: select drawings / texts on a page, Align (X / Y min, middle, max, distribute, middle on first): they line up by their boxes, a drawing with its dimensions, which move along
- [ ] Drawings, fuse hunt: what is inside the glass tube shows through it (black: glass is under 25 % opaque); a 60 % opaque material: lines behind it mid grey
- [ ] Drawings: a section's cut faces are outlined thicker than the other edges (d95e52e)
- [ ] Drawings: name a drawing (its panel's head, typed in place): its section lines on the other drawings show that name; empty: the letter again
- [ ] Drawings: copy a drawing with automatic dimensions, paste, drag it: its dimensions stay with it (3fb3595)
- [ ] Drawing selected: Remove dimensions beside Automatic dimensions takes all of its dimensions away (0eb98e6)
- [ ] Drawing selected, Objects displayed: a group's arrow (or name) opens it, its contents get their own eyes
- [ ] fuse hunt 2, Drawings: dragging a drawing follows the pointer (was ~6 s per move); selecting bodies in the 3D view quick too — needs you: speed perception, fuse hunt 2 not in testdata
- [x] Export STEP with Plate selected: a dialog "Export Plate, or the full document?"; Enter / Export Plate: only Plate; Export full document: all shown bodies; Esc: nothing; nothing selected: exports at once as before (5b6016b) (obsolete: "full document" dialog gone; Export dialog Only checkbox (main.ts:9144))
- [ ] ⌘-click a group's eye (or right-click → Show alone): only its contents show; again: all back
- [ ] Pattern a group with Linked on: the copies fold under the original group, its link mark shows them (530ea44)
- [ ] Copy a design with Save to set into another folder, open the copy, render: it asks for the copy's folder once, renders land beside the copy (not the original's folder) — needs you: OS folder picker for copy
- [ ] New sketch (S), nothing selected: three orange base planes at the origin; a click on one starts a sketch on that base plane; Esc removes them
- [ ] fuse hunt 2: grid pattern of the group Fuse: the copies spread out (also check the Y spacing of the rows) (4e437c8)
- [ ] fuse hunt 2, Sketch 5 (circles touching): E extrudes its circles and the hexagon again
- [ ] Save a design, laser / unwrap / 3D print / drawings export: Save to row; first export asks for the document's folder once, files land in ./laser etc.; Settings → Export renames the folders — needs you: OS folder picker on first export
- [ ] Title block Customer: type a long name while autosave runs: nothing gets overwritten (17303b2)
- [ ] Brackets: "(" before 44+22 gives (44+22 without ), before a space or at the end ( ) (d75eb02)
- [ ] Real fog slider: the whole width now spans what its first fifth did (07d0aee)
- [ ] Mirror a body: three orange middle planes show; a click on one mirrors across it; Esc removes them (2e94d6d)
- [ ] Mirror with Copy off: the body itself is mirrored (one step in its history); sketch shapes mirrored in place (ec94d85)
- [ ] Drawings: a cropped section keeps its outermost upright lines (fuse hunt: the plates' lobes) (4a5a31e)
- [ ] Draw on a sketch another body was pulled from and moved (Fuse at Z 42), pull it: the new body stays on the sketch (a3d264c)
- [ ] View cube: click Right, then turn: no side stays missing (ec40ff3)
- [ ] Select a group, Duplicate / ⌘C ⌘V / Pattern: copies of the whole group, as groups (addebaf)
- [ ] Shift-click all rows of a group: the group gets selected (89d25fe)
- [ ] Select a body with linked copies under it, Del: all of them go (f196a84)
- [ ] New parameter: type "fudi 2", Enter: $fudi = 2 (e7425e5)
- [ ] Light: a fresh browser's sun follows the camera; the material previews lit from the camera side (90abfb2)
- [ ] Space box: type 2*$ply: "= 8 mm" in grey after it, the list says "Enter copies 8" and shows $ply with its value; type $ alone: all parameters listed, a click writes one in; Enter (or ⌘C / Ctrl+C) copies 8, paste it somewhere; a command name still finds commands (ed73b29)
- [ ] Drawings: the top bar says "Drawing 3 objects…" while drawings are worked out (", adding auto measurements" for new ones) (52ad919)
- [ ] Exports: the key drawing's dotted circles and lines are one dotted line each (SVG and DXF); a DXF page's hidden lines dashed, own dotted pens dotted (20ef818)
- [ ] Toolbar: rectangle, circle, polygon, line, sphere on: its modes beside the button, the one in use marked; a click picks one (caf17ec)
- [ ] Render queue: no bar over the right panel; a ring around Render nice fills, its tooltip "nn % · k/n images" (1860646)
- [ ] Align: three bodies, hover a choice: the preview holds still (56902d5)
- [ ] Versions: double-click Now, type a name, Enter: a version by that name below Now (d440166)
- [ ] Mark text in the Info box, ⌘C: the text is copied (not the body); click the view, ⌘C copies the body again (43e76fa)
- [ ] Alt-pick edges of a body, + Fillets and chamfers… in its card: the fillet is on those edges (3ba2c82)
- [ ] Sketch offset: Round rounds a sharp rectangle's corners outside, Sharp keeps them sharp (829ba93)
- [ ] Laser: bodies on their own: no key; a group's bodies: key; unwrap: Max stretch only when a body stretches (1452c55)
- [x] Bug report online again: the button, ⌘B, command and hotkey row everywhere; without the dev server it downloads as one ZIP (8e1ccb9) (duplicate: newer: "Online bug report into a folder")

### 2026-11-19
- [ ] ZOO 7-segment block: a 12 mm wall around it; all seven slots go through the POM-C, the top right one empty; the six red LEDs 0.5 mm below the top (cad6031)
- [ ] ZOO, Default materials: 7-segment block (POM-C, black) with a red glowing "6" set flush into it, read from the front (aecc607)
- [ ] Live render view open, MDF sheet selected: Turn overlay (or Place overlay): the live render starts again with the new turn at once, without moving anything (a402177)
- [ ] Turn overlay button on the MDF sheet, the Birch plywood sheet, the Brushed plate: six clicks give six different looks (grain across, then the top picture on the next pair of faces), the seventh is the first again; on the Brushed disc three, rings on each pair of faces (965ad2d)

### 2026-11-18
- [ ] Glass, dirty (ZOO: Dirty glass pane): in the 3D view still clear, its fingerprints, scratches and dust faintly visible; MDF sheet's sides twice as dark; material previews all with the grid walls (6558dd3)
- [x] MDF sheet, Birch plywood sheet: the overlay's turn button moves the top picture and the dark sides / plies onto the next pair of faces, three times back; Overlay list says "Stone with veins, layered" (288a4bd) (duplicate: newer: "Turn overlay button on the MDF sheet")
- [ ] ZOO: the material pieces in two groups, Default materials and Own materials, the own ones apart to the right (b76395f)
- [ ] Versions: pick one: Restore this version is blue, as tall as other buttons; hovering a version says "Preview this version" (8c81ee8)
- [ ] HASI FINAL FINAL: Cut shell back FINAL with lip correction: after 3 s the top bar says "Creating shell back FINAL… n s", after about 1–2 minutes the lip is cut off its back (the first time; undo/redo then fast) (7bda8bf)
- [ ] HASI FINAL FINAL: delete "shell back FINAL überbleisbsel...?" (it now shows the whole shell); cut shell back FINAL with "more space wo wires": one body, no " 2"; the screwdriver clearance cut there: undone with a red note "the cut came out wrong (OpenCascade; the body may be damaged there)" (d50b99d)
- [x] HASI FINAL FINAL: select shell back FINAL, then lip correction, Boolean → Cut: one body, the lip cut off its back (takes about half a minute); a boolean that fails is undone with a red note, no " 2" / " 3" bodies (8548302, 8b2bdd4) (duplicate: newer: "HASI FINAL FINAL: Cut shell back FINAL with lip")
- [ ] Save after a bug report: a kept version's long texts kept with it (f6783a5) · check: report a bug, then save
- [ ] Materials dialog: open it twice (also after a reload): the list pictures, library ones with pictures too, are there at once; a material never seen before gets its small picture before the big one finishes; the big picture of a material looked at before shows finished at once (same light) (4cfe2ca) — needs you: timing perception of picture loading
- [x] Overlay list: Flakes and scales, Veins, layered, Pitted, cloudy, Faint clouds, fingerprints, Woven; standard materials named "<material>, colour, special" and sorted in each chapter (2ff954d) (obsolete: overlay renamed "Stone with veins, layered" (materials.ts:36))
- [ ] ZOO: MDF sheet's speckle clear, its sides darker; Birch plywood sheet's edges show plies, its rings catch the light; Concrete block not washed out; Splotched block (red) smudged, not glossy patches; Fingerprinted block (dark blue) shows your fingerprints and scratches; Fabric sheet a grey weave (2ff954d)
- [x] Materials dialog, nothing selected: a click on a standard material shows it, its values greyed; Copy to In this file makes "<name> copy" and edits it; with a body selected that has the standard one, the copy is given to it; Copy to My library asks for the folder if none is set. Opening the dialog again traces no pictures already seen (ae98155)
- [x] Overlays: the list names looks (Woodgrain, Fingerprints, scratches, dust …); a new material of your own colour with Woodgrain or Fingerprints keeps its colour, the Strength slider fades the overlay; Old steel block (ZOO) looks like bare used steel; MaterialX export and import of such a material comes back the same (904bfc8)
- [x] Materials: chapters Translucent and Light sources; POM-C black, radial on the POM-C disc (ZOO) (904bfc8)
- [x] View options (cog): Light… opens Settings at Light, 3D view; in Settings, Light: scrolling keeps the 3D view / Rendering tabs on top (52d7475)
- [x] A block given Brushed aluminium, radial: Turn moves the rings top → front → side → top, the straight grooves on the others; no straight streaks under the rings (8fd46fb)
- [x] Materials dialog: no Reach slider; a glow of 5 % (LED) lights about 6 cm around, a stronger one or a bigger body farther. Mill scale and the brushed aluminiums look the same in renders as in the 3D view. A material with "Renders use the same settings" off: Export, then Import gives it back with its Rendering look (e542337)
- [x] Materials dialog, My library: Choose a folder (once; remembered after a reload, maybe one click on "Open <folder>" to allow it again); the save button of a material of this file puts it there (notice), it shows under My library; in another design a click on it gives it to the selection with its overlay; Library folder picks another; a .zip of MaterialX dropped into the folder by hand shows too (4db416a)
- [x] Materials dialog, Export: a .zip (materials.mtlx and pictures) when a material has an overlay, a .mtlx otherwise; Import that .zip into another file: the materials come back with their overlays and strengths (built-in overlays as themselves, own ones listed in Overlay under the material's name); Import also takes a .mtlx picked together with its pictures, and a downloaded MaterialX zip (e.g. ambientCG); a missing picture is named in the notice (f6f034b)

### 2026-11-17
- [ ] One body with an overlay (Brushed disc, Birch plywood sheet) selected: two buttons beside its material list; place: hover faces, the body shows the overlay laid there (disc: rings move onto the face pointed at), click keeps it; turn: grain / grooves a quarter turn; both in the command box; undo puts it back (e834733)
- [ ] Dirty glass pane: fingerprint patches, scratches and dust specks, mostly clean between; Overlay lists Splotches and Dirt for any material; Steel mill scale dark blue-grey and metallic in renders, not pale stone; lowering a scanned material's overlay strength keeps its colour (9a4eb01)
- [ ] ZOO: Birch plywood sheet (pale grain), MDF sheet (even brown), Slate tile (dark blue-grey), Concrete block, Dirty glass pane (smudges matte and grey on clear glass), in the 3D view and a nice render; Overlay offers them for any material (4f4c3b5)
- [ ] Materials dialog: Overlay lists the scans, Brushed, Brushed with rings, the grids; Strength slider beside it changes it live (also on the Rendering tab); ZOO: Brushed plate straight grooves, Brushed disc rings on top and grooves on its edge, Mill scale block dark blue-grey and blotchy, POM-C block lightly brushed; in renders mill scale and brushed toned down (c155251)
- [ ] ZOO, Old brass / Old steel blocks: small pits and scratches glint when the view turns, in the 3D view and in a nice render; Brushed plate and disc: deeper grooves, more scratches catching light; the overall look as before (0c4c00f) — needs you: glints while turning the view: visual taste judgement
- [ ] Extra views (beside the main view and popped out): Steel, Brass, the brushed aluminiums look as bright as in the main view, not nearly black (9592f09)
- [ ] A nice render of the Brushed plate and the Radial brushed disc: the plate's grooves and the disc's rings show (68411d2)
- [ ] ZOO: Old brass block, Old steel block, Brushed plate, Radial brushed disc: brass patchy, steel worn grey, the plate's fine grooves up close, the disc's highlight a line outward that turns with the view; the same four in a nice render (no stretched highlight there, the grooves only); other materials look as before (40b4028) — needs you: highlight turning with the view, look as before: visual judgement
- [ ] A render with several versions, its dialog: click one, it shows large; click the large picture: the next version, after the last the first again; a render with one version: nothing happens (fc56083)
- [ ] Renders panel: Snapshot and Render nicely half the row each, same height; renders without a box, under each picture its grey title and icon buttons (Use view, Render again / Cancel / Save now, delete) on one line (66f765c)
- [ ] Renders panel: Snapshot and Render nicely side by side; each render: picture with its version count top right, a title with only its date (or Snapshot · date, Not rendered yet, Rendering n %), buttons Use view, Render again (Cancel / Save now while rendering), Delete; no Live render in the dialog; change Aspect while it renders and Render again: the running one stops, the new one renders, no two at once (581ed55)
- [x] Snapshot with a group's object selected (x-ray): the PNG shows the x-ray as on screen, and the view keeps it after; in Visible lines: lines as on screen; in sketch mode the sketch's lines are in the PNG, outside sketch mode no sketches (56dfade)
- [x] Renders panel: Render this view + Snapshot on top, the cog shows Save to / Background / Light / help; each render is its picture (×n versions, progress along its bottom while rendering) and one line with Render again (Cancel, Save now while rendering) and delete; a click on a picture opens it with Aspect, Render again, Use view, Live render, delete and its versions (9fa35ef) (obsolete: 'Render this view' button and Live render in dialog gone; now 'Render nicely' (panels.ts:1675))
- [ ] A saved design that never chose Save to: Render this view asks once for the document's folder, then every version lands in ./renderings; cancelled: Downloads, asked again next time; Save to shows ./renderings; Downloads chosen stays Downloads (9fa35ef) — needs you: OS folder picker for renderings folder
- [ ] Renders panel, Save to with a picked folder that was moved or deleted: it says "… missing, pick again"; open the list and choose that entry: the folder picker opens; cancelled: it still says missing (1e14bc4) — needs you: OS folder picker, moved/deleted folder
- [ ] Gradient background, a live render view tilted up or down: the plain view while turning, the render while it grows and the finished render all show the same background; a nice render in the Renders panel too (61f7067)
- [ ] A live render view: let go after turning: the render fades in over the plain view in about 0.3 s; start turning: it is gone at once (8780c26) — needs you: fade-in timing of ~0.3 s
- [ ] A live render view: drag its view cube: the plain view shows, no render meanwhile, as when orbiting; let go: the render starts at once; click a cube side: it glides with the plain view, renders once there (6860f78)
- [ ] A live render view: turn it: the plain 3D view (its visual style) shows at once instead of the last render; let go: the render replaces it with its first pass (53d8d49)
- [x] A live render view: orbit, pan and zoom it (also with the cube): the plain 3D view shows the whole time, no render picture comes back meanwhile; let go: about 0.3 s later the render starts and its first image replaces the plain view, no black or white flash (5db157f) (duplicate: of 'A live render view: turn it'; 0.3 s delay gone (settle 150, end restarts at 0))
- [ ] Main view's top left: the new-window icon after + View opens a new 3D view in a window of its own (as big as the main view); + View there adds more; closing the app closes it (4497705)
- [ ] Picked areas follow their shapes: extrude one half of a rect a line splits, then shrink the rect in a few steps: the half stays, smaller; pick two areas lines close in one extrude, then change the sketch so one of them is no longer closed (and no area lies in the same shapes): that one is left out, red dot on the step, a red note in the top bar, the other still builds (61e1604, db49b71) — needs you: picks a scene: two areas, then unclosing one; complex sketch editing
- [ ] Four views (main window, and a pop-out with four): drag the left column's row border: the right one stays; drag it near the right one: it snaps in line (e02849e)
- [ ] In a pop-out window: hold Space and move the mouse over a view: it pans; with Shift it orbits; letting go there opens nothing; in the main window Space still pans its views and a tap opens the command box (d079dbd)
- [ ] Extra view bar: "read only" in grey italics in its middle; a view under ~480 px wide leaves it out and the right buttons still sit right (b16fb37)
- [ ] Extra views (main window, pop-out, a right-click Look at this face in new view): no 3D / Top / … list in the bar; the view cube shows in every one and turns it (47a1a6c)
- [ ] Extra view (also in a pop-out window): a click on the cog opens a menu of the visual styles and Live render under it, the one shown in blue; picking one sets it, a click elsewhere closes it (e2e194f, 541ea1d)
- [ ] Extra view: Ortho | Persp, cog, (+ View), side; the cog's panel offers the visual styles and Live render (picking a style leaves the live render); swap and pop out look alike; a pop-out window with one view has no pop out, with two both have it; tooltips there look as in the app and no tooltip starts with "Click:" (0305fbe, 6c58a45)
- [ ] hasi with Autosave on: fold groups, toggle eyes, switch tabs quickly: no click waits; the file still saves ("Autosaved …") and reopens with its bodies, versions and folds (f7a2886, 9b0b9e9) — needs you: autosave needs file handle (save picker); feel of no waiting
- [x] hasi new repaired: Body 345 and cable mngmnt build again (Sketch 34's rect shrunk from 30 to 5.2 tall); shrink a rect a line splits after extruding one half: the extrude keeps that half, smaller (5f50d20) (e2e, rebuilt: the rect shrunk by a parameter)
- [ ] Project in a sketch: double-click a hole's rim or a rounded outline's edge: the whole rim / outline comes as one shape; a box's straight edge: the outline of the face under the pointer; one undo removes it all; a single click still projects one edge (8c8ff80)
- [x] Extra view bar, wide and narrow (4 views in a small popped-out window): one row Ortho | Persp, (+ View), side, style, Live render icon … ⇄, pop out, × at the right; narrow, the right part drops under and stays right; the Live render icon lights blue and shows status and Save while on; ⇄ still marks Ortho / Persp right (1c9cc9b) (obsolete: style list and Live render icon left the bar for the cog menu (viewer.ts:5918))
- [ ] In a popped-out window: click a view cube side, Fit, Home, and fling the cube: the camera glides there once and stops (d0bc81d)
- [ ] In a popped-out window with two views: the pop-out icon (as in the main window) moves one into a new window; popping out the last one closes the old window (be0f913)
- [ ] Section view: click the grey dot (0) on an axis' slider, main view and an extra view: the nearest handle jumps there and the cut lies at 0 (216640a)
- [ ] Export a big body as STL / 3MF / STEP, a laser sheet, an unwrap with its key, and drawing pages as PDF: the top bar shows "Exporting …" with its loader until the file comes (0539f7a) — needs you: exports open OS save picker (showSaveFilePicker)
- [x] hasi new repaired, shell back 2 2: its fillet (3 mm, held at 2.625) builds in about 2 minutes, not 3; changing something and back builds in seconds to a minute, not 10 minutes (1b80fbb) (dropped: build timing of an old shell file that is gone)
- [ ] 3D print export with a big body: while its row says "checking …", Export is greyed out and Enter does nothing; once checked, both export (a4e2fa6)
- [ ] A popped-out view's bar: + View after Ortho | Persp adds a view in that window (side by side, then a 2 × 2 grid, borders draggable); × on one closes just it, on the last one closes the window; closing the window closes all of them (59ec398)
- [ ] Extrude on, click a body's face twice quickly without moving: nothing changes (the pull waits, Esc drops it); move the mouse and click: it pulls as before; draw a rectangle and click twice at once: no pull either (c4c8fdb)
- [ ] + View, then the pop-out icon beside × in its bar: the view leaves the main window and opens in a new window as it was (camera, style, section); it follows every edit, its cube, Fit, Home and Look at a face work there; × or closing the window ends it; reloading or closing the app closes it too; with the app window fully covered by it, it still follows edits (68e1bfc)
- [ ] Draw a sketch on a tool body's face (folded into a cut), pull a body from it, Bake the cut body: the sketch stays where it was ("On a fixed plane"), the pulled body still builds; same when deleting a body with a sketch on its face (f03e250)
- [ ] Object history: a step that fails (or is left out, or leaves a broken solid) has a red dot on the timeline at its left; hovering the row says why; the others stay grey (the selected one blue) (b568eaf)
- [ ] A modelled thread that cannot be cut: the body stays visible (hole at its size), the thread step's card says "its groove could not be cut … try Pilot"; Bake says a step is left out (e4249e7)
- [x] restored hasi: shell front with Cut 2 (INIU Powerbank 2, coated 1 mm): the powerbank's room is cut, no "broken solid" note; other cuts and joins still look as before (d8100f3) (e2e, rebuilt: two coated powerbank cuts)
- [ ] Bake a body: the loader says "…: checking…" before "Baked …"; the body looks the same afterwards (d1184a4)
- [ ] Object list, last row inside an open group: drag an object anywhere into the empty room under the rows (down to the column's bottom, no outline): it moves to the very end, outside any group, and stays where it is in the view (0816800, d82e5a5, 214cbe2)
- [ ] Regular polygon, mode "centre to a side's middle": type 40, Enter: the made polygon is 40 across the flats (its Ø across the corners is larger) (5dcd5e6)
- [x] Regular polygon, mode "centre to a side's middle": the Ø label shows the size across the flats (side middle to opposite side middle); typing 40 makes it 40 across the flats (e01492f) (duplicate: of 'Regular polygon, mode "centre to a side's middle": type 40')
- [ ] hasi kinda works (speaker fixed), shell front's bottom: the second "Hole filled" no longer leaves a cylinder sticking out under the shell; the trough is filled flush with the curved bottom (a58191f) — needs you: file 'hasi kinda works' not in testdata
- [ ] Joints box: drag a joint's slider, type a Now value, play and pause: ⌘Z undoes the last modelling step, not the joint's position, and the joint stays where it is; ⌘⇧Z the same (6f53611)
- [ ] Alt-click a hole's wall (baked shell front, or any body), Del (or ⌫): the hole is gone, "Hole filled" in Object history; two holes picked with Shift-Alt: both, one undo step; a fillet's face picked: Del still removes the fillet (e7f5c98)
- [ ] Baked shell front: Alt-click a hole's wall, E (or E, then click the wall): the size label shows Ø; type 5, Enter: the hole is Ø 5, a Diameter step in Object history (its panel: Ø, was …); a blind hole widened keeps its floor; a shaft pulled out gets thicker (182ceed)
- [ ] Export shell front (hasi kinda works (speaker fixed)) as STL and as 3MF: the slicer reports at most a few dozen non-manifold edges (the 16 mm fillet's sliver), not 162; shell left: none (21ffd48) — needs you: slicer reports non-manifold edges; file not in testdata
- [ ] Rebake shell front (with its M3 thread): the top bar shows a loader "Baking shell front: waiting for it to build…", then "Baking shell front…", until "Baked …" (a23cce5)
- [x] Modelled M3 thread in shell front: builds in about 20 s (was about a minute), looks the same, no stray edges round it (3c37a7a) (dropped: build timing of an old shell file that is gone)
- [x] Bodies "screw 1", "screw 2", "screw 4" in a group: copy screw 1 (⌘C ⌘V, Duplicate or Copy in the move fields): the copy is "screw 3", the next one "screw 5"; a "screw 1" in another group may stay so; "Bracket" copied: "Bracket 2"; ⌘X ⌘V keeps the name (05199f0)
- [ ] Open Report a bug, press ⌘R: the browser asks before leaving; again after + Screenshot (put aside); sent or closed, a saved design reloads at once (620dbc9)
- [ ] Origin (target icon, right column after Thread): select screw 1, click it, click the screw's round edge (centre): the axes preview shows there, after the click nothing moves; its card's Position now shows that point; type X 0: the screw's centre goes to X 0; × by Rotation: Position shows its place again; nothing selected: it asks for a body (8234261)
- [ ] The edit bar has no Bake button any more (after Thread); the body card's Bake / Rebake, a body's right-click Bake and Bake in the command box (Space) still bake (9f4811e)
- [ ] Section view drawer: a box before X, Y and Z; cut along Z, untick Z: the whole model again, the Z slider faint, the handles where they were; tick: the same cut back (adf3a71)
- [ ] Origin snap: Distance measure or Move's T near 0, 0, 0: snaps, named "origin"; drawing on a face sketch away from 0, 0, 0: "origin 0, 0, 0" (or "… below") snaps (6ef393c)
- [x] Right-click a list row (body, group, sketch, work plane, picture, page) → Rename… : its name field opens in place. Select 3 bodies, right-click one → Rename… : a dialog; type "Leg 1", Enter: Leg 1, Leg 2, Leg 3 top to bottom; "Side A" → A, B, C; "Shelf" → all Shelf (bd7068c)
- [ ] Reload (⌘R) on a saved design while a body builds ("Creating geometry"), the browser asks before leaving; a tool waiting for a click alone does not ask; idle and saved: it reloads at once; 95f27c1 (355e0bf)
- [ ] Shell a small body with walls too thick (e.g. 20 mm on a 10 mm cube), Enter: the shell goes, the body stays, a red message "Shell left out: …"; a wall that fits stays (4974676)
- [ ] Body card: a Bake button under Dimensions (a body without sizes: beside its step button); after baking, the Dimensions row shows only Rebake, no "Baked…"; add a fillet, Rebake: one Baked step again (2ba3253)
- [ ] Boolean tool (join, cut, intersect): the tool bodies do not show up in the list, only as the step in Object history; Unfold there lists one again; Duplicate a body with cuts: the copy's tool bodies are folded too (ad48ad3)
- [x] Bake shell front: its tool bodies vanish from the list (none appear as objects), the electronics part it cuts with clearance stays, the other pieces still cut; Undo brings the tools back (2990400) (e2e, rebuilt: shell, electronics with a coat as clearance, a hole)
- [x] Bake button in the right edit bar after Thread (faint steps → block icon): with a body selected it bakes it, with none it asks for a click; Space → Bake still one entry (3bf8ec9) (obsolete: edit bar Bake button removed (later item 'The edit bar has no Bake button'))
- [ ] Bake: right-click a body → Bake (or Space → Bake, or nothing selected then click a body): it turns into one Baked step, looks the same, tool bodies only it used are hidden but listed, a sketch on its face stays where it was; Undo brings the steps back (fa08372)

### 2026-11-16
- [ ] Thread: the hole or shaft fits the thread wherever it came from (c1d9b97) · check: hasi, shell left 2's M12 now shows its thread; a thread in a hole cut by another body, Pilot and Modelled; a thread on a too thick shaft — needs you: shell left 2 not in testdata hasi file
- [x] Kernel: a change redoes only the steps from it on; pieces, copies and tool bodies build shared first steps once (d9972d9, 7baeafa) · check: hasi, change shell left 2's last push (about half the time, the thread is most of it); split a body into pieces (the pieces come fast); fillets, mirrors and threads still look right (dropped: build timing of an old shell file that is gone)
- [ ] Split into pieces: the pieces cut with the original's tool bodies instead of copies of all of them (377c6a5) · check: split a body with cuts, move a piece: its cuts go along; delete the original: the pieces keep theirs
- [ ] A push through a thin floor no longer leaves a face missing (b56b6a8) · check: hasi, shell left 2 is closed again — needs you: shell left 2 not in testdata hasi file
- [ ] Extrusions and revolves leave out a shape deleted from their sketch instead of failing (faada22) · check: hasi, Body 345 to 351 build again; delete a hole circle in a sketch: the hole goes, the body still follows the sketch
- [ ] Sketch mode: deleting shapes that bodies pull from leaves those bodies their own copy instead of breaking them (3b17a25) · check: delete a pulled rectangle in its sketch, the body stays; Undo brings the link back
- [ ] Sketch mode: Project (P): faces, edges and points of bodies clicked become shapes in the sketch (ca38e2e) · check: a straight edge, a round edge facing the sketch and a tilted one, a face with a hole, a corner, Alt-picked edges then P
- [ ] Joints: moving one builds nothing new, tool bodies count as with every joint at 0 (90f2dac) · check: hasi.mmk, Hinge 1 from 0 to 180: shell right keeps its cut and fillet, no rebuild wait
- [ ] Move preview: a joint's moving parts go along only with its whole parent (33b8b8e) · check: hasi.mmk, move the Raspberry Pi group (the other shell stays), then the whole shell group (it goes along)
- [ ] Kernel: an OpenCascade crash on a step is said plainly, its own words ("null function") in brackets (282c29f) — needs you: needs a real OpenCascade crash to provoke
- [ ] Sketch mode: the bodies a sketch changes keep their shape while it is open and build once it is left (a7896f4) · check: also Undo inside the sketch, and an outline left open while editing
- [ ] Object list: a file without saved folds, a new design and the start design open with all groups folded (671be9f)
- [ ] Object list folds kept in the file and back on opening or reloading; with autosave on a fold is saved quietly (bbd8707) · check: fold groups in hasi.mmk, reload the page
- [ ] Kernel: a worker OpenCascade crashed in ("null function") is replaced and its bodies built again (6c8fd91) · check: hasi, shell left builds without the old fillets — needs you: needs a real worker crash; shell left not in testdata
- [ ] Materials: Air is now called Ghost (1852342)
- [ ] See-through goes all the way to clear in the 3D view: Air shows only its edges (60f4b00) · check: Glass and Glass frosted still look right
- [x] Materials: Air, a standard transparent material as clear as one gets (27e8218) (obsolete: Air renamed Ghost (1852342, materials.ts:129))
- [ ] Sketch: a dragged point or curve handle snaps to anything "to object" does, onto the sketch's plane, marked and named, A / Shift A (9c43277) · check: a bezier handle onto a body corner off the plane
- [ ] Sketch: a line's curve handles stay while the pointer follows the thin line out to them (2c920ae) · check: a bezier's handle far off the curve, an arc's centre
- [ ] Object list: only the fold arrows unfold in the list (a row click only selects); a pick in the 3D view unfolds a group and folds out a body's sketches, tool bodies and copies (83006c1) · check: hover in 3D unfolds nothing
- [ ] Object list: right-click on a joint icon asks to delete the joint (210c78f)
- [ ] Joints: a body a joint moves goes along with it also when pulled from a sketch fixed in the world (dc73f68) · check: hasi, Hinge 1 slider: both shells and their electronics move together

- [ ] Floating panel: scrubbing a label or picking a colour keeps the text typed in place; a line's width scrubs; the panel sits below a tool's hint; a group in the Drawings tab has an eye (25cd9ec)
- [ ] Page lines on screen as thick as on paper (mm, zooming with the page, as dashes and dots); dash-dot: the dashed line's dash, the dotted line's dot and spacing, its dots shown on screen too (10c72eb)
- [ ] Pages: the title block snaps when dragged (drawings, paper edges, border); the border is snapped to also when it is switched off (ed026be)
- [ ] Bug report hidden online: the button, ⌘B, its command and its hotkey row only on the dev server (12ee508) · check: in a built app (npm run build + preview) none of the four show; in dev all work — needs you: needs a production build + preview, outside run.mjs dev server
- [ ] Pages: a drawing's place fields show once its lines come in; a broken drawing can be cropped (and keeps its frame when objects are shown or hidden) (0e15115)
- [ ] Floating panels on pages: a text is styled only while typed in place (its whole look in a panel over the page: font, size, line height, colour, B I U, highlight, align, wrap; frame and padding their own row; selected letters: theirs, font and size too); dimensions, lines and section lines show their options there; the right column keeps place and size (0e2fd10)
- [ ] Pages: a linear scale (page setting): a bar per scale of its straight drawings, stacked above the title block, moved as one, Del removes it (a203094)
- [ ] Pages: each drawing an eye in the Drawings tab (V on the page too); + New page beside the filter makes an empty page; a text's H at least what its lines take, its frame padding its own; L / H instead of L / W; one box round a selected group; Tab between model corners on an angled drawing: another plane; { typed with Alt completes too (9fa0fe2)
- [ ] Pages: a drawing resized by a corner keeps the corner across (Alt: its middle); one item moved snaps to the paper's edges and border too; the pointer shows crop, scale and turn; a turned drawing's box stays until let go; showing or hiding objects keeps a drawing's place and frame; {scale} lists every straight drawing's scale; {date} in a format set in Settings (YYYY MM. DD.); Customer on the small title block (66ad7f3)
- [ ] Dimensions picked by the line nearest (one under a selected one can be picked), within 12 px; an arc's middle taken by the Dimension tool lights its circle too (1728704)
- [ ] SVG export well-formed: quotes in attributes escaped (a font family broke it, Illustrator: STEX); embedded fonts named by their own name too; pictures by xlink:href (6b83ce3) — needs you: Illustrator opening the SVG; export via save picker
- [ ] Drawings tab: a page's groups listed as groups, folding, a click selects all in it (e4f18bc)
- [ ] Pages: Cmd C, X and V copy, cut and paste what is selected (drawings with their dimensions and section lines, texts, pictures, groups); Cmd V on a page no longer also runs the model's paste (b50db2c)
- [ ] Texts: typing { writes {} and offers the page's variables, $ the parameters (arrows, Enter or Tab, Esc), in the panel and typing on the paper (89d7659)
- [ ] Pages: Backspace in a text's field types instead of deleting the text; a wrapped text's box is as wide as it wraps (L grows it too); Objects displayed n/N in a drawing's settings (4627fa2)
- [ ] ZOO lever: the small boss's top edge rounded R2 with its dimension, the slot's 36 between its ends (6dd5b48)
- [ ] Dimension tool: a point taken at circles' middle or on a circle's line lights those circles orange too (109fc29)
- [ ] Corner radii reach their full size: R half a slot's width makes exact half circles (no 5 um short straight), so the slot measures 36, not 36.01 (0b92270)
- [x] Text style bar: font, colour, bold, italic and underline go to the letters selected in the text (a part can have its own font), else the whole text; the font list shows the page font once (ef8dc7e) (duplicate: of 'Floating panels on pages: a text is styled only while typed in place')
- [ ] Groups on pages: Cmd G groups what is selected on a page, a click selects the whole group, Shift Cmd G ungroups (9e5764e)
- [x] Texts on pages: L sets the width they wrap at, not their size; W follows their lines (29e7fce) (obsolete: text W replaced: later item says 'L / H instead of L / W' (9fa0fe2))
- [ ] Title block values: one typed goes on to the pages after it that had the same; a page's own value stays (5bc66fb)
- [ ] Bold without a bold face (osifont, added fonts): its letters stroked twice as wide as before, alike on screen, in PDF and SVG (b8b7656) — needs you: PDF and SVG exports via save picker; stroke look
- [ ] Page font: texts and dimensions on pages default to osifont (ISO 3098, shipped, embedded in PDF and SVG); this computer's page font in Settings (20160c2)
- [ ] ZOO lever page: its section line made as section lines are, the detail's line back and clear of the drawings, a framed note in several looks (a0d1cc6)
- [ ] Section lines: a drawing given a section marks it on the other drawings seeing it edge on (dash-dot, thick ends, arrows, letters), following the section, deleted on their own; dash-dot lines on pages; Del works while a slider keeps the focus (7343506)
- [ ] Texts: {documentName} (the file's name without .mmk) and {lastSaved} fill in, in any case (fff629e)
- [ ] Angled drawings: an arc (a rounded edge) stays an arc, so its dimension starts as R and snaps only along it; circles in pieces still count as whole (491f8e7)
- [ ] Rich texts: parts of a text bold, italic, underlined, coloured or highlighted as in a word processor; texts get a line height, a border and a background (off, 3 mm out); the style bar in three rows (5087637)
- [ ] ZOO: a lever and its drawing page showing sections, breaks, detail, hidden lines, every dimension kind, a label, notes and a filled title block (1a01ae0)
- [ ] Placing on a page: reference diamond with X / Y and L / W for drawings, texts, pictures, dimensions and the title block (its size fixed); a line drawn on a page gets its shape fields (cf479a3)
- [ ] Break views: a band dragged across a long drawing is cut out, Z break lines mark it, dimensions keep the true length (0324840)
- [ ] Dimension styles: ISO 129-1 (filled arrows; the default) and SIA 400, set per computer, document, page, drawing and dimension; decimals get a per-computer default too (9de2887)
- [ ] Editing a text, title block value or dimension in place: the field lies exactly over it (font, size, face, turn), outlined (3abdff5)
- [ ] Drawings: crop by dragging a selected box's edge; Space + drag pans what a drawing (or detail) shows within its frame (6cb6927)
- [ ] Angled drawings: dimensions snap to edge middles too, their extension lines along a model axis (in the plane measured); circles there take a true Ø or R (a22299b)
- [ ] Pages: drawn shapes drag freely (no move fields or axis wheel) (2474e76)
- [ ] Pages: pasted pictures and text land on the page; the unload warning set both ways (b652686)
- [ ] Drawings: the title block drags anywhere; the title block chosen last is the one new pages and designs get; a page of one object is named after it (fcee750)
- [ ] Labels: the leader follows the pointer while placed; a selected label's tip drags; a tip on a drawing moves with it (9cee36c)
- [ ] Round dimensions: inside a circle a leader to its rim (no line across); a thread's text edit starts from its size (a254957)
- [ ] Detail tool: the second circle sized on the page with its scale shown (Shift: standard ones), the line from the first circle's edge; its own circle can be hidden (49f89f6)
- [ ] Drawings: everything selected moves together; Shift held makes dimensions slanted (Tab only Ø / R); the Dimension tool lets a dimension be selected where nothing snaps (43025fa)
- [ ] Drawings: a page of all objects laid out by all of them (not the selection); automatic dimensions only from points on the drawing's lines (no far arc centres: the 1492 bug); an ended drawing tool draws nothing more; angle values clear of their arc (99ceaf7)
- [ ] Detail lines and label leaders bow round what lies between (round arcs) (5886d71)
- [ ] Detail tool: a circle over a drawing, a second where it shows again bigger, joined by a line; drawing tools on a page draw only on the paper (433f78b)
- [ ] Dimension tool: Angle mode (two lines, then where the arc goes) (dbeaae9)
- [ ] Text tool: Label mode (an arrow, then its text on a line); modes switch as the line tool's (76b597c)
- [ ] Perspective drawings: curves drawn exactly from their model edges (no coarse polygons) (198f3da)
- [ ] Title block values: the one under the pointer outlined, an empty one too (to double-click) (f9ca2fb)
- [ ] Dimensions: their own text, edited by a double-click or the Text tool; {value} the measurement, sums and parameters worked out (9c05091)
- [ ] Hole dimensions: inside the circle across it where they fit, else close outside clear of the drawing's lines; a value inside on the line through the centre (27047f9)
- [ ] Drawings: their seen straight edges are snap lines for drawing tools (guides across drawings) (8339e66)
- [ ] Drawings: Border in the page settings; the drawing button makes a page only when there is none (of all objects); drawings named after their objects; a selected dimension's own lines orange (9916a9c)
- [ ] Drawings: each view moves and scales on its own (snaps in line, guides); scale shown while dragged, Shift for standard ones; exact selection box; orange grips; no automatic dimensions on angled views (988ba57)
- [ ] Drawings: snap corners only where a drawing has lines (no stray far dimension); one focus outline on a title block value field (d83caa8)

### 2026-11-15

- [ ] Title blocks edited on a page of their own with every page tool (drawing tools, Text tool, pictures); pictures on any page; the old editor dialog gone (2c0e2e1)
- [ ] Page lines: width, colour, dashed or dotted, arrowheads (Line panel); on screen, PDF and SVG (1f27f1b)
- [ ] Paper: grips, snap points and the turning point as squircles, as everywhere (8bd376f)
- [ ] Dimensions: values turned along slanted lines; chain and cumulative: points first, then the line placed (click or drag), slanted with Tab; a series moves as one (Alt picks one) (9ee9a78)
- [ ] Dimensions: decimal places per document (Settings), page, drawing and dimension (af389cf)
- [ ] Drawings: the Text tool snaps and shows guides as the drawing tools (it is one now); dimensions' lines and texts' outlines are snap lines for drawing tools (d2d04a7)
- [ ] Drawings: automatic dimensions on every new drawing (each its own); the button re-adds them: Automatic dimensions (fda9376)
- [ ] Dimensions: a vertical one's ticks from top left to bottom right (fd9a238)
- [ ] Dimension tool: snaps to the model's 3D corners; on turned and angled drawings it measures their true distance (32f3fc9)
- [ ] Drawings: ticks half as long and twice as thick, dimension lines past the extension lines; grips keep their size at any zoom; long texts never cut off; Main sizes for selected drawings (e5916ae)
- [ ] Drawings: where bodies overlap or touch, the line where one runs into another is drawn (general fuse before hidden line removal) (33faad4)
- [ ] Dimension tool: modes switch as the line tool's (button again or Alt, Shift + Alt back, a note top left, the mode kept) (b672050)
- [ ] Drawings: the turning point shows a view orbit icon of its own (not the rocket's) (c397537)
- [ ] Text tool: a text cursor, stays on after a text is typed; a text's new size, font or face keeps its top left (d2d23d0)
- [ ] Drawings: the turning point bigger, the orbit icon white in it (328db66)
- [ ] Drawing scale: the standard scales behind an arrow in the field, any other still typed (de8ebda)
- [ ] Dimensions: extension lines 4 mm off the feature (314c728)
- [ ] Drawings: new drawings label their holes (Ø, threads as M-size); vertical dimension values turned, reading upwards on the left; extension lines 2 mm off the feature (d68938b)
- [x] Drawings: new drawings get their main sizes by themselves (width and height, each axis once per page); dimensions snap to arcs' quadrants (efafa3a) (duplicate: main sizes replaced by newer 'Drawings: automatic dimensions on every new drawing')
- [ ] PDF: every letter — design fonts embedded by glyph, a font of this computer for letters the built-in ones lack, € and quotes in WinAnsi (79fb2cf) — needs you: PDF glyph embedding and system font fallback need a PDF viewer
- [ ] Moving a group takes its sketches on work planes along (across the plane: onto a fixed plane) (7a15f26)
- [ ] Shapes' reference points saved in the file; an unturned polygon keeps a chosen one when its sides follow parameters (aaf8503)
- [ ] Drawings: touching parts' cut faces hatched differently (45°, 135°, then closer) (f1955cb)
- [ ] Drawing tools on a page snap to its border and title block lines (1346f82)
- [ ] Drawings: hidden lines left out where seen lines lie on them (0a81fe7)
- [ ] Page sketches drawn in the paper's black on screen, not their sketch colour over it (719c7e0)
- [ ] Dimensions: snap to straight sides' middles; a value too wide for its line goes past the far tick (825e04f)
- [ ] Title blocks made in the design can be deleted (their pages get ISO 7200) (6dad4b3)
- [ ] Perspective drawings: both outlines of a cylinder seen, also far from the origin (1a6588f)
- [ ] Drawings: ISO dimensions — linear, chain and cumulative with oblique ticks, Ø / R on circles and arcs, threads read as their size (M16) (f295ae8)
- [ ] Fixes from bug reports: one right-click menu in the view, the view cube turns around the selection, no list hover outlines on a page, shapes on a page stay flat; Tab through title block fields (f327f59)
- [ ] Drawings: turning shown live, text size and colour shown while chosen, web-safe fonts in every list, sections along a group's axes, right-click page of the whole selection (d89838e)
- [ ] Drawing mode: Text as a toolbar tool under the line tool, no floating bar over the paper, its hint in the footer (5d46c09)
- [ ] Strict paper mode: no group turn, off-screen arrow, Ctrl previews or model info on a page; Fit frames the page (817e320)
- [ ] Drawings seen along their group's axes, perspective and turning by a blue point, snapping guides, objects and pictures dropped onto pages, border switch, snap points and size scrubbing in the editor, section sliders per drawing; DXF written as full R12 (Illustrator) (e9bd064)
- [ ] Drawing mode: the tools above the view stay, the green button back to the model at their end (01d5d19)
- [ ] Drawing mode: the left toolbar keeps its drawing tools (the green button only above the view) (dbdbe86)
- [x] Drawing mode: a green button back to the 3D model where the model's tools were, as in a sketch (c3f3d41) (obsolete: dbdbe86 minutes later: green button only above the view, left toolbar keeps tools)
- [x] Laser export marks where a miter or bevel meets the back of the board, in green (119aa86)
- [x] Drawings button only switches between the 3D model and drawing mode (last page, else no pages yet); pages made on purpose: + in the tab, New page, right-click, command box (b7cf92b) (obsolete: 9916a9c same day: drawing button makes a page when there is none)
- [x] Text style bar as one editor toolbar line: font, size, colour swatch, joined bold/italic, alignment and wrap buttons (21f0ddc) (duplicate: text look now in floating panel: newer 'Floating panels on pages: a text is styled')
- [ ] ISO 7200 title blocks exactly (180 x 27 default, 180 x 36), Rect and exact places in the editor, line breaks in texts, fonts added to the design (DIN from the system, embedded in PDF), a Text button on the page (4c07ad8)
- [ ] Texts with their own look (font, size, colour, bold, italic, alignment, wrapping) and $parameters, as a reusable text model (0b8a820)
- [ ] Title blocks take pictures (SVG, PNG, JPG) by a button or drag and drop; shown on paper, in SVG and PDF (700aa20)
- [ ] Drawings: page settings only without a drawing selected; the title block selectable on the paper; `titleBlock` instead of `header` (schema 34) (5596075)
- [ ] Drawings: editable title blocks with their own variables, several pages set at once, new pages take the last page's values (0188e16)
- [ ] Drawings: section view and joint positions per drawing, cut faces hatched (0cd11cf)
- [ ] Drawings export: PDF | DXF | SVG switch and a blue Export at the bottom of the Drawings tab, every shown page (c24c933)
- [ ] Drawings: new pages are "Page n"; the title block's title is the page's name (8fdd3e4)
- [ ] Drawings: add a drawing to a page, drag drawings between pages, page settings under the drawing's, PDF/SVG/DXF on top of the Drawings tab (3d62fce)
- [ ] Drawings tab: pages as chapters, drawings under them, their settings on the right (cac6233)

### 2026-11-14

- [ ] End faces of extrusions grown against their plane look out of the body (6909851)
- [ ] Coat part by part: the coats joined one by one when the fuse in one go comes out empty (c351be7)
- [ ] Coat: a round coat failing on a joined body grows each joined part alone and joins the coats (c978bfa)
- [ ] Sketches on an extrusion's start face follow the body, as end-face ones do (ac957cc)
- [ ] Ground grid a hair away from the camera: a face lying on the ground covers it (b2e3fa6)
- [ ] Move fields: dragging a selected body moves it, as the gizmo does (1828cd2)
- [ ] Tools listening to keys window-wide leave keys typed into a text area alone (de2eabe)
- [x] A sketch on an extrusion's start face stays on that face, not its far end (1cd01a4) (duplicate: newer 'Sketches on an extrusion's start face follow the body' (ac957cc))
- [ ] Line views in a section: edges hidden behind other bodies stay hidden, contours follow the camera (f46572e)
- [ ] Rotate: Turn ° is focused and selected as the turn starts (0faa4eb)
- [ ] Rotate: a turned group's view follows once the turn is kept, not while turning (d4ddc19)
- [ ] Rotate: T keeps the tool, text areas keep their keys, ⌘Z aborts only the turn (72930fc)
- [ ] Shapes drawn on a picture stay in front of it, while drawing and after (3635af9)
- [ ] Sweeps and lofts move and turn by their own position, no longer pinned to their sketches (39017e9)
- [ ] Section sliders and reset no longer close the move fields (2339b64)
- [ ] V hides and shows selected work planes and pictures too (c799121)
- [ ] A work plane selected in the view shows it: stronger fill and its green grips, which resize it (993dba3)
- [ ] Ortho picks start at the near plane: shapes drawn behind the camera can be clicked (f83d688)
- [ ] Pull and drawing size labels show the design's unit (cm showed mm: 350.00 for 35 cm) (5b83ddb)
- [x] Materials: Reach shows only while the material glows (67e114d) (obsolete: STATUS.md materials: since 2026-11-18 no Reach slider any more)
- [ ] A join keeps the rule finishes before it on what was there: the joined body's edges no longer wipe them (93b1e91)
- [ ] Drawings workspace: sheets of auto-placed first-angle views on paper in the 3D view, title block as a sketch, PDF and SVG export (782ebc3)
- [ ] Section hatching keeps its spacing on screen at any zoom: room-sized designs show it too (aa3eee8)
- [ ] Rotate turns a whole sketch around any axis, whatever plane it was drawn on (10a8956)
- [ ] Shell: an inside must lie the wall within the body's box, walls within it (f252b12)
- [ ] Shell and Coat: an inside-out solid is turned right way out first; open surfaces refused (2accab5)
- [ ] A shell or coat can no longer hang the app: its worker is stopped after 30 s (3b7c0a7) — needs you: needs a shell/coat input that hangs 30 s; none known
- [ ] Shell of a hollow body: its inside is its outside shrunk less each cavity grown (5b076c3)
- [ ] Closing the Interference panel ends its checking workers: their memory comes back (e38577b) — needs you: memory release needs devtools memory inspection
- [ ] Coat: the slow-first-try guard at 5 s, its message plainer; loose end: no sharp fallback (187ba34) — needs you: needs a slow coat input to hit the 5 s guard
- [ ] Line views draw creases where overlapping bodies cross (873f870)
- [ ] Coat: a sliver too thin to print a width says under 0.000001 mm (c94f99d)
- [ ] Coat: torus rounds no longer cut back; the rolled ball gives up past 60 parts (01ffbac)
- [ ] Coat: faces a hair wide (float noise of an earlier boolean) are sewn shut before growing (59d0c7b)
- [ ] Resizing or calibrating a picture changes only the picture: its sketches stay put (9db1327)
- [ ] cad.check raises when part of the check failed, instead of passing a partial list for the whole (f70dae8)
- [ ] Shell: walls that would fill the whole body say so (fbd8229)
- [ ] No light for the 3D view (b731e47)
- [x] Coat: concave torus rounds cut back too; no more minute-long hangs; says why (c8b2ab7) (obsolete: 01ffbac later: torus rounds no longer cut back)
- [ ] Each view its own visual style (6aaea15)
- [ ] Unwrap: the key drawing is on by itself for bodies of two or more pieces (ba02059)
- [ ] Interference: a body of faces only (no solid) does not try to grow (adfb1cb)
- [ ] Pictures work like work planes: drawing tools and New sketch draw on them, their sketches follow them (3ba8f55)
- [ ] Visible lines view type; Lines renamed Important lines (64fe990)
- [ ] Autosave asks for write permission with a click instead of failing (1a5b492) — needs you: browser file write permission prompt
- [ ] Pictures snap: corners, edge middles, centre and edges for drawing, calibrate, measure and move (1810375)
- [ ] One file / One per piece moves to Settings → Export (8c14776)
- [ ] Coat of a hollow body: its cavity shrinks the way a shell's inside does (rounds squared when needed) (3abb823)
- [ ] Bug report: + Screenshot puts the report aside until Cmd B; the design can be left out (193a39a) — needs you: + Screenshot needs tab capture permission dialog
- [ ] Report a bug has a hotkey: Cmd / Ctrl + B (rebindable) (753001f)
- [ ] Delete keeps unchanged bodies as they are: the undo log names only what changed (8eceb51)
- [ ] Bug report: + Screenshot hides the dialog before taking the tab (1628833) — needs you: + Screenshot needs tab capture permission dialog
- [ ] Picture calibrate guides no longer break the next drawing tool (1c3a5f8)
- [ ] Interference: a failing boolean no longer ends the whole check (3c4810e)
- [ ] Coat: torus, sphere and other concave rounds smaller than it are cut back too (b61c3da)
- [ ] Coat: concave rounds are cut back only on their side of their flat neighbours (51f66d5)
- [ ] Laser export: no fitting, every board cut exactly as modelled (e809501)
- [ ] Laser export: tori and splines turning away count their seen part, by the mesh (d12cc9d)
- [ ] Coat: an excluded face loses exactly what grew out of it (3ce4851)
- [ ] Shell fallback: open faces end flush along slanted walls (8e98ba6)
- [ ] Interference: sliders keep 1 mm steps however long (01fd75a)
- [ ] Interference: a joint's first hit found between steps, to 0.1° / 0.1 mm (e97cd22)
- [ ] Explode: sketches and pictures lying on a body's face go with it; ZOO: a sketch on Plate's top (1fe8735)
- [ ] Clicking a face picks the step that made it, whatever kind (09816af)
- [x] Native CAD and STEP import: solids the file marks hidden come in hidden (98d840a) (dropped: no CAD/STEP file with hidden solids)
- [x] SketchUp: keep a texture's colorize and transparency, and colours as SketchUp's sRGB bytes (3e3798d) (dropped: no SketchUp file with colorized/transparent textures)
- [ ] A face pulled on a body offers New body: Alt tapped switches its push to a new body (a6549be)
- [ ] Coat: curved faces can be excluded too (dc79acd)
- [ ] Sketch patterns follow their originals: a pattern step stored in the sketch (eff89de)
- [ ] Read 3MF textures and an OBJ's .mtl dropped or picked with it (d6dce96)
- [ ] H always shows positive: an extrude typed below 0 flips its direction instead (054f570)
- [ ] Interference checks run in a worker of their own: building goes on; Stop ends a long test at once (f440752)
- [ ] Unwrap: relax LSCM flats toward true lengths (ARAP), poles welded first (1fc007d)
- [ ] History rows open every step's floating panel; the cards below the rows are gone (1159561)
- [ ] A tool body in a differently turned group goes along by the same move in the world (3d23b6b)
- [ ] Design file keeps STEP bodies' meshes and exact numbers: opening skips reading, meshing and measuring them (e365282)
- [ ] An arc keeps its typed sweep angle: its end and what follows move with it (b43715e)
- [ ] Origin changes keep a group's free sketches with it: a plane in the group's coordinates (Doc: plane.group), moving and turning with it later (4197fd9)
- [ ] A turned polygon following a side's formula keeps its reference point (dac8f20)
- [ ] Background and photo sphere belong to the design (its view and renders); the last chosen one is what new designs start with (320c10a)
- [ ] Tangent lines also start on rounded corners and on a body's elliptic and spline edges (f867020)
- [ ] View: right-click on a sketch shape exports the sketch; image drags open their move fields at the first step; interference rows say when a body was checked without clearance (af7260d)
- [ ] Finger joint: a batch's count is its longest joint's, shorter ones get proportionally fewer fingers (a714c83)

### 2026-11-13

- [ ] List: clicking the only selected row's name renames it without deselecting it (3f655ea)
- [ ] Live render: a changed Aspect restarts it with the scene kept (no new BVH) (a0576c7)
- [ ] Hints say 'no key' for an action whose keys were all dropped (no crash); the hint panel's × sends Cancel itself (2f3eee7)
- [ ] Mesh imports keep see-through; the view's own orbit rights an upside-down camera; command box and activity read hovered titles; loose ends updated (6a09a23)
- [ ] Renders: a long glowing body lights from a row of lamps along it; the live render's frame shows while it waits and its picture sits in the middle (d634a92)
- [ ] Attach: a group moved by itself takes the others along; the view's pointer captures skip a pointer already let go (92375ed)
- [ ] Paste in another tab brings tool bodies, source sketches and parameters along; a section's set axis can go back to its own line; cad.sphere_planes (27f08f3)
- [ ] Bug report: comment, screenshots, state, design and the last 50 things done, saved to bug-reports/ by the dev server (else a ZIP) (d355185)
- [ ] cad.sphere_through (2, 3 or 4 points); turn and move labels keep off the view's controls; Python names hyphenated commands with _ (cad.set_origin was not callable); loose ends updated (e4c6587)
- [ ] One undo step per script run with checks; sheet pieces as wide as their names; loose ends: tried in the app, decided items done (5a1b073)
- [ ] Versions can be named: double-click a version, type, Enter; names kept in the file (versions.json) (226eb8b)
- [ ] cad.look with render: true changes a material's own look in renders (76eedaa)
- [ ] A script's result waits until no button is down, so it never lands in the middle of a drag (05087cd)
- [ ] Copies and pastes take their joints along; cad.move takes a group's free sketches along (bdcb93a)
- [ ] Finger joint: a body's thickness behind the shared face is to its nearest back face there (an L-shaped body counts as its leg) (038e3f3)
- [ ] Plain message for a wall that does not fit; view switches in the command box; live render cut to the render's Aspect; T grows a sphere in three planes to a point (83b8ca5)
- [ ] Rotate: the entangle icon shows from the start, also while the axis is picked (472d67f)
- [ ] Align origins preview turns in 200 ms; "Upright to group" switch keeps the drawing's Z up inside a turned group (ebaec00)
- [ ] Align origins panel opens with no axis switched on: the axes show as they are (9020131)
- [ ] Unwrap: nets square to X/Y along their straight edges; key folds green only where both faces show (87c3a66)
- [ ] Sketches on a base plane open without the section at the sketch (aed872b)
- [ ] New, Open, Open recent and a dropped design ask before replacing unsaved changes (8197270)
- [ ] After an import the camera fits onto what came in, once it is built (74475e8)
- [ ] Save now: live render view from its first picture, running renders from their thumbnail (7101e78)
- [ ] No browser confirm boxes: a question dialog of the app's own (ask) (5814683)
- [ ] Opening: the bar stays, "…: drawing it", until the page draws smoothly again (a2232f4) — needs you: judge when page "draws smoothly again" while opening a big file
- [ ] Sketch panel: the selected shapes' X / Y / L / W at the top, as an object's position (df53f0e)
- [ ] Opening a hidden sketch shows it and opens it (b701fc9)
- [ ] Open takes files to import too: into a new, empty design (b1eebe1) — needs you: Open uses OS file picker to pick an import file
- [ ] Sketch tools: over empty space the hint stays the one they started with (c84d94a)
- [ ] Object history as a timeline: plain rows, a line down the steps, a dot at each (7a8487a)
- [ ] Double-click in any text field selects all of it (ab1de64)
- [ ] Section sliders: 0 is a notch on the track, snapping from 6 px away (b510dee)
- [ ] Export choices remembered: kerf and Max stretch in the design, the rest in this browser (1898bba)
- [ ] Laser and Unwrap export: One file / One per piece (c5b2928)
- [ ] Delete on picked faces of a fillet or chamfer the view does not know as its parts: the step goes (4f41acc)
- [ ] Export panels: Kerf and Max stretch scrub by their labels (49c3dc8)
- [ ] Origins as commands: set-origin and align-origins; panel without labels, old axes faint (bf0c8d5)
- [ ] Align origins: turn group frames to the drawing's axes or a picked origin, nothing moving (6dfab27)
- [ ] Tooltips: titles, points, gaps, white keys and stressed words, axis colours (433b6a5)
- [ ] Unwrap key: folds green; pieces named "Plate 3" with their stretch; key optional (355593e)
- [ ] Unwrap panel: Max stretch, waiting dots, fits its rows, inside numbers not dotted (ee381f8)
- [ ] Materials file keeps glow reach, glows past 100 %, pictures and render looks (e5e6375)
- [x] Unwrap: a Stretch field sets how far faces may stretch before gores (8c1309d) (duplicate: field renamed Max stretch; newer "Unwrap panel: Max stretch, waiting dots")
- [ ] Unwrap: faces stretched over 5 % are cut into gores (d921c95)
- [ ] Unwrap: a hollow body's inside first, Outside / Inside / Both in its row (3ee013e)
- [ ] Key drawing: a hidden face's line is dotted too (b043f89)
- [ ] Unwrap asks first when 8 or more bodies would be unwrapped (4a51ce8)
- [ ] Key drawing: seams, numbers on their faces, dotted where a face is hidden (d2e68a9)
- [ ] Move tool moves groups too: imported STEP and .f3z files moved nothing (f6b8c83)
- [x] Key drawing: where faces meet smoothly shows too, seams still not (423044e) (obsolete: "seams still not" reversed by later d2e68a9 (key draws seams))
- [x] Laser export: one piece alone gets no key drawing and no number (55b84d0) (duplicate: rule changed by newer "Laser: bodies on their own: no key")
- [x] Unwrap: one piece alone gets no key drawing and no number (3e54e63) (duplicate: newer "Unwrap: the key drawing is on by itself for bodies")
- [ ] Unwrap and laser exports: numbered pieces and a key drawing on the sheet (51426ba)
- [x] Unwrap: each net turned level in its smallest box, the long way across (c29dd42) (obsolete: net orientation replaced by 87c3a66 "nets square to X/Y")
- [ ] Laser export: a preview of the sheet, as the unfold export has (dd33883)

### 2026-11-12

- [ ] Unfold export: bodies laid out flat as nets, with a preview (a795d09)
- [ ] Bumps: a fractal rough surface, no seam on curved faces (3416ee3)
- [ ] Revolve: a positive RPM turns clockwise seen from the axis's tip (1b629b1)
- [ ] Drawers slide open and shut with easing (7a80c33) — needs you: easing feel of drawer slide motion
- [ ] Joints: Revolve, a third kind turning endlessly at its RPM (a131a1d)
- [ ] Finger joint: both sides work out the same place, whatever joints came first (7497f2a)
- [ ] Laser export: marks green (#00ff00; DXF colour 3) (f502e4b)
- [ ] Laser sheet: 20 mm between parts (cbb7ef4)
- [ ] Finger joint on joined bodies opens their joints instead of doubling them (eb0d7ea)
- [ ] Laser export: fillets and chamfers in the whole-body view too (5aeacb7)
- [x] Laser export: a body with slanted parts as seen from its face, the angles as blue lines (89c9109) (obsolete: angle lines now green marks (#00ff00), f502e4b / STATUS.md)
- [ ] Laser export: all parts on one sheet, named in black, 1 pt red lines (6290512)
- [ ] Origin axes back to 60 px on screen at any zoom (983dd68)
- [ ] Value panels build a typed value 0.3 s after the last key (05ae80a)
- [ ] Box joint is called Finger joint (4add62f)
- [ ] Hovering a row no longer outlines its hidden tool bodies (e674154)
- [ ] Version only in the Settings dialog, no longer in the footer (5e56b3a)
- [ ] Box joint: walls that only touch join along their shared face, slanted too (eb54941)
- [ ] Shell: when OpenCascade's shell is broken, the body less its own inside (8ee35ff)
- [ ] Size labels move off the view cube and the view's other controls (3321ea2)
- [ ] Shell: walls wider than a narrow face work; ones that do not fit are an error (a5df836)
- [ ] Hints say "[Esc] Abort" wherever Esc undoes what a tool did (de83cfd)
- [ ] Tab steps through the faces under the pointer while a tool picks a face (c2cca1d)
- [ ] Settings → Hotkeys: a search field (one letter: where that key is used) (9c12d93)
- [ ] Hidden bodies and sketches show their outline when hovered in the list (85c482e)
- [ ] Growing always tries harder: small holes and concave rounds first, then all faces (e63b2cd)
- [ ] Footer counts what is selected ("2 Bodies", "1 Edge") (fc5976d)
- [ ] Double-click on empty space confirms, as Enter would (34d0502)
- [ ] 0.0.2: finish order, mirror order, copies' own tool bodies, flush faces merged (a4574c9)
- [ ] Joins and cuts merge faces up to 10 nm apart, so float noise leaves no stray edge (3502c18)
- [ ] Copies get their own tool bodies, so a moved copy is still cut (501c244)
- [ ] Mirror runs where it stands in the list (de32da4)
- [ ] Fillets/chamfers on picked edges run before the next join or cut; broken solids are named (aa39ec0)

## Backlog

The list from before 2026-11-12 (by topic), to pick from.

### New since 2026-11-07 17:00

Loose ends fixed 2026-11-08:

- [ ] Distance measure on an Alt-picked round rim (also picked first): Ø and Circumference (part of a circle: Arc); Info shows Ø for it too
- [ ] Distance measure: areas in cm², volumes in cm³ in a mm document (as Info); a body's Info says Surface area (all its faces, not one face's Area)
- [ ] Distance measure on a selected sketch rectangle: L, W and Perimeter
- [ ] Revolve, Sweep and Loft picking a shape: a click inside a closed shape picks it too, not only its outline
- [ ] Rotate: Set bodies (beside the axis buttons): the turn so far goes back, clicks pick what turns (again: dropped), Enter turns those around the same axis
- [ ] A circle, rectangle or polygon started on an off-grid point (a body corner, say): its size grows in whole steps (1, 2, 3 mm), not 0.37, 1.37 …; snaps still win
- [x] testdata/online_file.mmk (a sweep along a bezier): right after opening, a drawing tool follows the pointer fluidly, draws, Esc ends it (e2e on HASI FINAL FINAL FIANL.mmk instead: the file is gone; 60 fps while drawing)
- [ ] Grey top-bar notes ("Imported …", "Saved …") go after 8 s; red ones after 5 s; one to click ("Click: Open … again") stays
- [ ] Zoom to Fit (F) after zooming far out or panning away: the model centred and framed, the view direction kept
- [ ] Fit (F or its button) with something selected (bodies, a group, a sketch, sketch shapes): only that framed; mostly hidden behind other bodies: the camera turns to the nearest side, edge or corner it is seen from
- [ ] Switching the document between mm and inch leaves work planes the same size
- [ ] Section view with the sample's Glowing pin shown: dragging a section slider cuts the bodies (it used to throw and stop)
- [ ] Negative sizes, typed: H −40 at Z 0 → H 40, Z −40 (a body drawn on the ground); L or W −30 → 30 on the other side of the reference point (centre: as big, centred); one undo step each
- [ ] Tab / Shift Tab under the pointer also goes through images and sketches (on an outline or inside a closed shape), nearest first
- [ ] Sketch mode: the bodies cut at the sketch plane (in front of it hidden, cut faces hatched, a sketch on a top face leaves that body whole); "Section at sketch" at the top left turns it off and on; leaving the sketch: the cut goes
- [ ] With a section on: entering a sketch (faded surroundings), switching the visual style or Settings → Surroundings: the cut bodies take the new look at once
- [ ] View top left, one under the other: breadcrumbs, the mode note (3 s), Section at sketch, 3D line; the floating panel at the top stays centred in the view whatever the column's width, and moves right just clear of it only where they would overlap (no room: below it), back to the centre when the mode note goes; nothing overlaps
- [ ] New sketch (S) over a sketch's shape (inside or its outline): "Click: Open this sketch", a click opens that sketch, no new one; on a face, empty space or a work plane: a new sketch as before
- [ ] Look at face with a body selected (no face): waits for a face click; after orbiting, panning or a view cube side: still waits, then looks straight at the clicked face; an Alt-picked flat face first: at once; a round face (fillet, hole wall, ball): the view square to it where clicked
- [ ] Front, Back, Look at face on an upright face, a turned view near level: bodies hide what is behind them (no edges or colours shining through), no flicker while the view cube turns
- [ ] Materials → Transparent: Wax, cream, a little see-through, a bit shiny, in the view and in a render; its picture made in the browser at first (no shipped one yet)
- [ ] A material given to a body (picked, or a slider in Materials making a new one) goes to all its linked copies and their source too, whichever of them is selected
- [ ] Materials → Specials: Amber light (as the sample's Glowing resin), LED white / green / red / orange: shiny in their colour, a faint glow lighting only what is within about 60 mm
- [x] testdata/LIO test with lights.mmk: right after opening, Rectangle: the pointer follows, clicks land (e2e on HASI FINAL FINAL FIANL.mmk instead: the file is gone)
- [ ] testdata/LIO test with lights.mmk: round edges still give their top / side guides while drawing — needs you: the LIO file is gone; try on any design with round edges
- [ ] Pattern grid, Linked off: the originals and copies end up in one group "Grid" where the first original was, nothing moves; Linked on: no group

Selection first, then the tool:

- [x] Mirror with a group selected (its bodies), an Alt-picked face (the plane)
- [ ] Mirror with a whole sketch selected (its shapes), an Alt-picked edge (the line); an Alt-picked face alone: its body mirrored across it
- [x] Sweep: one open and one closed shape or sketch selected: sweeps at once (the open one the path); two closed: the first is the path
- [x] Measure with Alt-picked edges (a rim whole) or faces, a sketch's shapes (a circle's Ø and circumference, else the perimeter), bodies (L / W / H and volume) selected: values at once
- [ ] Revolve with only a line (a construction line too) selected: it is the axis, all the sketch's closed shapes turn, the panel at once; an Alt-picked edge as the axis
- [x] Rotate: an Alt-picked edge first is the axis (a round one: through its centre), turning starts at once
- [x] Pattern with a group selected (its bodies)
- [ ] Pattern with an Alt-picked edge: Around at once, that edge the axis
- [ ] Coat with a group or several bodies selected: each gets a coat; the panel sets thickness and corners for all (no faces, no New body)
- [ ] Coat with an Alt-picked face: its body, that face left out
- [ ] Offset with a whole sketch selected: all its shapes; Shell with Alt-picked faces: those left open
- [ ] Cut with a selected sketch, a work plane or an Alt-picked face: that is the cutter, the panel at once; groups count as their bodies
- [ ] Loft: two or more sketches selected, K: made at once, in the order selected

Groups, origins, view:

- [ ] Custom group origin picked in the view: orange axes where a click would put it, a face turns Z out of it; the contents stay where they are (also typed, also back to the parent's origin)
- [ ] A group selected or entered: grid, origin axes and view cube follow its origin; the camera rolls to it smoothly
- [ ] Sample "Turned group": inside it the view stands upright to it and orbits around its Z; cube sides, turn arrows and cube drags in its axes
- [ ] Inside a turned group: the move gizmo, drags and their steps, X / Y / Z fields, To object and point to point go along its axes
- [ ] A group with its own origin selected, New sketch: the sketch goes into it, on its base planes at its origin
- [x] Origin axes keep their size on screen at any zoom (duplicate: newer "Origin axes back to 60 px on screen at any zoom")
- [ ] Cog after Ortho | Persp: Grid, Origin and the visual style; the cog as tall as its neighbours
- [ ] Visual styles Shaded, Grey (dark neutral grey), Lines (each body hides only its own back edges), All lines; curved faces show their contours; lines 1.6 px
- [ ] Group view and sketch view follow the visual style: grey in Grey, faint thin edges in Lines and All lines
- [ ] Snapshots leave out work planes and their crossing lines
- [ ] Ground grid follows the zoom (1-2-5, every 5th stronger, the lines through 0 a little stronger); on the Domed plate zoomed far in away from the orbit point it stays
- [ ] An inch document: grid and drag steps in inches (down to 1/64"), then feet
- [ ] Perspective zoomed right onto a small part: nothing cut off; orthographic on a big scene: nothing cut off
- [ ] A sketch on a cube's edge, zoomed right in: its outlines lie on the face, not off it

Settings:

- [ ] Zoom, pan and orbit speed sliders: 0.1 to 8, snap to 1 near it, a reset each; they work in every view and for sideways scrolling
- [ ] General in two columns; Settings, Materials and Versions open a fixed distance from the top, no jump between chapters; titles in the text colour
- [ ] Light → 3D view tab: the preview is the teapot of the material pictures as the 3D view draws it (not the document), changing live; light rows in aligned columns
- [ ] Section sliders: reset with the undo icon; invert with the two-arrow icon, both centred
- [ ] Every checkbox is a switch; Autosave a switch after the file name; dropdown chevrons set in from the edge

Left column:

- [ ] Three tabs (Objects, Aids, Parameters): icon and count centred on one line, the name on hover; a click in the view opens the right tab, a hover dots it
- [ ] Objects: a body's sketches fold out under it; Aids: free sketches, work planes, images
- [ ] The filter over each tab takes typing and narrows at once; Esc clears it
- [ ] All name boxes exactly as wide (booleans, joints, links, box joints)
- [x] A click on an open group's row does not fold it; its arrow does (duplicate: newer "Object list: only the fold arrows unfold in the list")
- [ ] Dragging a joint's or Entangle's mark onto a row lights the whole row
- [ ] Parameter rows: field, value and delete centred on one line; "Tool bodies" and "Fold all" on one line

Tools:

- [ ] Tool hints: only the first part (what to do, bold) in the floating panel's last row, the rest (keys) in the footer, formatted as before; no tool: the footer's hints for the selection (nothing selected: moving, panning, turning the view); a tool without a panel: a hint-only panel whose × ends the tool as Esc; Mirror's Linked panel does not cover the hint
- [ ] Hints end in "[Enter] Finalize"; pick lists say "(a second click drops it)"
- [ ] A click on a work plane in the view selects it (in front of the body there); Tab / Shift Tab cycle bodies and work planes under the pointer, nearest first
- [ ] Line tool: the line being drawn snaps along its own sides, their middles, A / Shift A, crossings
- [x] failed2.mmk (rebuilt in the check): the circle with the spike extrudes as one solid; a line crossing itself closes two areas that extrude (e2e)
- [ ] Draw a rectangle on a box's top and pull up: the label says Join, the box grows (one body); pull down: Cut, a pocket; a tap of Alt switches Join / Cut / New body (Cut only where the pull overlaps the box; the tag in the label its coloured icon and ⌥); Alt held still pulls both ways
- [ ] The same on a box's side face, and with Extrude (E) on a sketch on a face
- [ ] Click the pocket's wall: it lights orange, the hint names the step, Del removes the pocket
- [x] History in the card: folded, opens with a selected step; an open step's card stands in its row (click the title: close); drag a row to reorder; × deletes (obsolete: cards gone: "History rows open every step's floating panel" (1159561))
- [x] Boolean a cylinder into a block, Fold it (card or History): it leaves the list, the hole stays; Unfold lists it again; Fold refused for a tool in a joint (duplicate: newer "Boolean tool (join, cut, intersect): the tool bodies")
- [ ] A rectangle's R, chain broken: four R fields where the corners lie; one too big rounds that corner as far as it goes, the others as typed
- [ ] Body card: "+ Fillets and chamfers…"; no corner R from its sketch shape there; a body from a shape with holes shows plain Dimensions
- [ ] Fillet or chamfer too big for some edges (Cut block, Frosted plate R 32): edges with room get the full size, the others as much as they take, held ones orange; Split off gives them their own step; no broken or outward rounding
- [ ] Fillet row: one centred line, edges All / Top / Bottom / Vertical / Picked, Bake as tall as the fields
- [ ] A huge fillet or a thread: "Creating geometry…" in the top bar after a moment
- [ ] Bulge tool on a bulge's face opens that bulge's panel, no second bulge
- [ ] Disc: Alt-click its bottom edge from above: it stays picked
- [ ] New bodies named after their tool: Loft n, Sweep n, Ball n, Bulge n; extrusions and revolves Body n
- [ ] Entangle: two or more selected, the tool: attached at once, a green note; none selected: click them, Enter; anchor where they meet; joints named "Entanglement n"; the icon reads well
- [x] Coat card while faces are picked: the real thickness, "(hidden while faces are picked)" (obsolete: "hidden while faces are picked" not in src; step cards gone (1159561))
- [ ] Box joint between plates at a slant: as many fingers as upright
- [ ] Thread panel: Modelled or Pilot (a shaft: Plain), last choice kept; a pilot hole at tap-drill size, the thread dashed; sizes end in Custom (only then Ø and Pitch)
- [ ] Thread tool on a thread's groove, pilot hole or shaft opens its panel; History rows of thread, bulge, draft and box joint open their panel
- [ ] Thread on a filleted body (Vertical edges, unbaked): builds quickly, no tiny dark fillets; a threaded cylinder cut by a ball builds
- [ ] Info panel: picked edges' length and Ø and faces' area without ~; says why when values come from triangles; no question-mark pointer; a square box
- [ ] Offset that makes a shape vanish (inside a small arc, say): the tool says so
- [ ] SVG and DXF import keep arcs and curves (a rounded rect, an ellipse, a spline); laser export keeps arcs (SVG arcs, DXF bulges), opens at true size in Illustrator / LightBurn
- [ ] Renders: Save to with the real folder picker and its permission prompts (tried headless only) — needs you: real folder picker and permission prompts
- [x] Live render view (tried headless only) (duplicate: newer "A live render view: orbit, pan and zoom it")

### Check these first: never run in a browser

Only typechecked or tested at kernel level, or impossible for a test browser.

- [ ] Top bar: Export STEP right after Import, an arrow going out; terminal right after Autosave
- [ ] Selected shape: box handles only while the pointer is over its box
- [ ] Import a .3mf and a .glb: size right, units dialog
- [ ] Terminal: colours, `cad.` lists commands, Tab takes one, hints inside `cad.box(`; Enter runs at the prompt
- [ ] Endless loop: page stays free, Stop or Ctrl C ends it, Python starts over
- [ ] Terminal icon over the scripts closes and opens the prompt; the border to the scripts drags; width survives a reload
- [ ] Offset on a slot, a line with arcs, a bezier: outside, inside
- [ ] Arc tangent at both ends between straight sides: dragging its middle slides both ends along the sides
- [ ] Corner radius R on a curved polygon, extruded
- [ ] Fillet "Vertical edges" on a shape with tangent arcs: no fillet on the seams
- [ ] Click a bezier handle: type a length, Tab, an angle, Enter
- [ ] Run the "Sort by volume" example on the sample: a row along X, one zip of pictures, one undo
- [ ] Drop a .py file on the view from the Finder: the terminal opens with it — needs you: drag from Finder
- [ ] Drop a folder on the view: the note says it is a folder and where to drop one — needs you: drag a real folder from Finder
- [ ] Drop a .txt or .zip on the view; a broken .mmk; a broken .3mf: each note names the file and the reason
- [ ] Click a red note in the top bar, a card's error, a terminal error: the full text is in the clipboard
- [ ] Distance measure: Alt-click a round edge of a Ø50 cylinder: the whole rim, 157.0796, lit whole while hovering; a round face's area
- [ ] Distance measure: points on a round edge and a round face, a curved sketch line: L as expected; section and crossing lines show ~
- [ ] Info panel: ~ on measured values, none on position and turn; the info icon's tooltip; no icon on a rectangle sketch
- [ ] T on a round edge or face, in: a position field, drawing a circle, a pull, a move field: the value lands on the true curve
- [ ] Draw on a sketch circle or an arc, and from a round body edge on its plane: the point lies on the curve; a line crossing a circle snaps to the true crossing
- [ ] Open or drop a big file: the loader bar shows until it is built
- [ ] Image: click in the view selects, empty space deselects; list click selects, again deselects; ⌘-click adds; a body in front wins
- [ ] Body, sketch and plane rows: clicked again while alone selected, deselected (a sketch drawn in is left); a tool waiting for a pick still takes it
- [ ] Image: Alt on a corner resizes from the middle; the rotate icon turns it with the pointer, the orange arc, Shift steps, typed, Esc back
- [ ] Top bar: materials and light / dark swapped; beside the material list an icon, "Edit material…"; dialog's × shows; Plastic, light grey in the list with its picture; light preview teapot in it
- [ ] Drawing: G on a corner: X and Y guides through it stay; G again: they go; the pointer's note says so
- [ ] A and Shift A on a rectangle's side, a line, a circle, a body edge (in the plane and off it), also with a guide lying on it: dots, and "n points" at the pointer
- [ ] A and Shift A in the Distance measure and To object: anywhere on a line or edge, also on 1/2
- [ ] A with nothing to split: a note in the top bar
- [ ] Helper line on a real line: only "on line"; beyond the line: "on guide"
- [ ] Before drawing, where a sketch line lies on a body edge or at 1/2: Tab goes through them; while drawing Tab stays the other field
- [ ] Drag a tool body out of its boolean in the list, to the top and into a group: still hidden, red when selected, red icon in its row; moving the body takes it along and the cut stays; dragged back by the body it sits under it; undo
- [ ] A at a side's 1/2 with something else near (the origin, a corner): the side stays, "Split in 3", more A and Shift A go on working; corners still snap once the pointer moves
- [ ] A on a rounded body edge: dots along it, on the true curve; leave the line and come back: the dots and "Split in n" are there
- [ ] A tool body listed elsewhere: red icon and eye; eye on: red outlines all the time; eye off: only while selected
- [ ] Settings, Materials and Renders all close with the same icon
- [x] Hover a body with booleans or a tool body in the list: the other side colours in the list and outlines in the view (obsolete: "Hovering a row no longer outlines its hidden tool bodies" (e674154))
- [ ] Versions: the clock-backwards button: list, click one shows it, Now back, Restore, Enter, Esc, undo after; a saved file with autosave gets a new one after 5 minutes
- [x] 3MF and GLB with several parts: a group, names, colours; the size dialog scales all; one part: a plain body (e2e, files from scripts/make-test-parts.mjs)
- [ ] Interference Everything: Stop while it checks, then a new value checks again; close while checking
- [ ] Dragging a point on a rounded line or polygon: tangents stay, also two arcs in a row and a fillet's end sliding; a corner stays a corner
- [ ] A side with a formula on a polygon or line: change the parameter: what follows moves along, a rectangle stays one
- [ ] Coat a rounded block, exclude a flat side: no horns left
- [ ] Sphere: O, then Alt or O again cycles centre / two points / three / four / three planes with the note top left; points in space snap with names, on corners and faces, orange ball previews; three planes in a box corner: moves along, type a Ø, Enter; Backspace, Esc; next sphere keeps the mode
- [ ] Coat: the icon on a selected body, or clicked next: shown at once, a floating panel; thickness live; sharp and round; Select faces to exclude: a flat face stays, again: back; a curved one says so; Enter keeps, Esc drops; the card's ✎ opens it again
- [ ] Coat with what comes after: fillet, cut, move; sample's Coat cubes are 7 mm
- [ ] Interference and clearance on the sample's last row: Overlap A and B red with the rest see-through; Gap A and B clear at 0, red at 0.1 with "0.05 mm apart" and the green zone; Hinge arm hits "In the arm's way" at about 30°
- [ ] A joint at any position, playing or stopped: the orange space it goes through and the red in its way stay the same; a thin part in its way is found
- [ ] A joint's clash in the list: Cut A and Cut B beside Ignore; after either the part passes free through the whole move; the card says along the joint
- [ ] Coat, Select faces to exclude: the coat disappears, clicked faces orange, reopened: the earlier ones orange too; Done with faces or Esc: the coat back
- [ ] Cut with clearance on: the gap stays, its Clearance field in the cut's card; off: exactly the other body
- [ ] Python: `await cad.check(clearance=0.5)`, the example Check clearances; Stop while it runs
- [ ] Tabs of the right drawers on top of the joints when open, in place when closed; with the terminal open too
- [ ] Hover a red part: its tooltip; click: its row lights; Cut from A / B: the cut, the other body stays; Ignore; X-ray off; Esc and × close and everything looks normal again
- [ ] Tool bodies left out, their cuts count; a hidden body and a mesh: said in the panel
- [ ] Example scripts: listed above Choose a folder, also with a folder open; edit and rename stay after a reload
- [ ] Delete an example: Undo brings it back; deleted it stays gone after a reload
- [ ] A folder file named like an example: only the file shows — needs you: needs a real folder with same-named file
- [ ] Open a script: it fully covers the prompt, closing it brings the prompt back; its bar shows a run's last line and Stop
- [x] R, C, N, L: the mode note pops up with "Change with … or Alt"; it goes when the tool ends; rebound keys show (obsolete: R is Rotate now; modes switch by tool key again or Alt (keys.ts))
- [ ] Curved shape: Mirror keeps its curves
- [ ] Curved shape: Copy / Paste, Duplicate keep their curves
- [ ] Curved shape: Rotate tool and the Turn ° field turn the curves with it
- [ ] Curved shape: resize by its box handles scales the curves
- [ ] Curved shape: X / Y / Z fields and arrow nudges move it whole
- [ ] Curved line or shape: save, reopen: curves and handles as they were
- [ ] Revolve a curved outline around a line
- [ ] Loft through a curved outline and a circle
- [ ] Sweep a circle along a line with a bezier and an arc
- [ ] Sweep with a curved closed profile
- [ ] Cut along a curved line: a smooth cut face; with an Offset: still follows the curve (in short pieces)
- [ ] Cut along a curved line: T to a point sets the offset
- [ ] Laser export (SVG, DXF) of a curved body: the outline is right
- [ ] STEP export of a curved body: real curves in another CAD — needs you: needs another CAD program
- [ ] Sketch Offset on a curved line says it does not take them; on curved plus straight: only the straight get one
- [ ] Sample: "Curved outline" sketch is there, extrudes, one smooth side per curve
- [ ] Your own shape from crossing bezier lines: pull it: no stripes, smooth sides
- [ ] A circle crossed by a line: pull one half: round, no facets
- [ ] Picked area of crossing curves with a hole inside it
- [ ] Change a line that closes a pulled area: the body follows, still smooth
- [ ] Real keyboards: `$` on US, UK, DE and CH — needs you: needs real physical keyboard layouts
- [ ] Scripts: the real folder picker and a real folder in Finder; after a reload whether Chrome asks again (tested only with the browser's private folder) — needs you: real folder picker and Finder
- [ ] ⌘V with a file copied in Finder (a picture, an STL); a copied picture — needs you: needs Finder clipboard
- [ ] Sketch shape's turn handle shows the orange angle indicator
- [ ] Lamp with a section playing on a real graphics card; x-ray view (an object of a group active) playing — needs you: needs a real graphics card, smoothness
- [ ] Violet handles readable in the light theme — needs you: readability is a design judgement
- [ ] Distance measure: axis lines in colour, as thin as the orange line; thicker on hover
- [ ] Typed labels: no gap between what is typed and the grey rest; axis letter in colour; the caret sits right

### Line tool

- [x] No Polygon button, P does nothing; ⌘ no longer continues a line (obsolete: Regular polygon key 4, P is Project now (keys.ts))
- [ ] One-line mode in the middle of a line: draws the last side and ends it
- [ ] Backspace: after taking a point back, the next angle counts from the side before it
- [ ] Closed inside sketch mode: stays flat, the tool goes on
- [ ] Out and straight back with two points: refused with a hint, drawing goes on
- [ ] [B] on a line: the angle counts from it; rays with Shift; A / Shift A change their step
- [ ] Arc as the first side: start, end, bulge; type a diameter at the bulge
- [ ] Arc on from a line: one click each, tangent; arc on from an arc, on from a bezier
- [ ] Arc: type R, Tab, angle, Enter; R in the note, ∠ at the arc
- [ ] Arc: Shift: angle in steps; straight ahead: a straight side
- [ ] Arc icon: its line runs into the arc tangentially — needs you: icon design judgement
- [ ] All four mode icons read well — needs you: icon design judgement
- [ ] D while drawing a line: Distance measure, its Use goes into the length or diameter; Esc goes back to the line
- [ ] Mixed line (polygon, bezier, arc) closes into one area, pulls into one solid
- [ ] Construction lines (Q) with curves: dashed, never extruded

### Lines meeting and snapping

- [ ] Start a line on another's end: it snaps
- [ ] Two lines ending on each other's ends, curves included: one closed shape, pulls exactly
- [ ] One drawn the other way round: joined with its curve right
- [ ] A line ending on a curve's middle: snaps; the area pulls
- [ ] Hover a curve: its middle snaps, the pointer's note shows the lengths on both sides
- [ ] A / Shift A on a curve: more or fewer points, even by length
- [ ] Arc: its centre snaps ("arc centre")
- [ ] Two curves crossing: "crossing" snaps
- [ ] Hovering a curve gives no straight guide; a straight side does
- [ ] Tangent circle: curved sides are not offered as lines
- [ ] Info panel of a curved line: Length along the curve; of a closed one: Area

### Editing points, handles, arc centres

- [ ] Pointer tool, in the sketch: hover a line: its points and handles appear in violet, leaving it: gone
- [ ] A line tool on: none show
- [x] Moving from the outline to a far handle: they stay while you reach it (duplicate: newer "Sketch: a line's curve handles stay while the pointer follows")
- [ ] Works on a line that is not selected; selecting one still shows its orange box handles
- [ ] Drag a point: bezier handles come along, an arc beside it keeps its shape
- [x] Drag a point near another shape's point: it snaps (duplicate: newer "Sketch: a dragged point or curve handle snaps to anything")
- [ ] Drag a bezier handle at a smooth point: the other turns too, its length stays
- [ ] Double-click a point: smooth to sharp, handles free; again: smooth
- [ ] Double-click next to an arc: the arc stays an arc
- [ ] Double-click a line's end: nothing
- [ ] Double-click elsewhere on a shape still opens its sub-group
- [ ] Shift on a bezier handle: angle steps; Ctrl: fine step
- [ ] Arc handle on the arc drags its bulge
- [ ] Arc centre shows with two radii
- [ ] Arc after a line: centre moves only along the normal, stays tangent, the end and what follows move
- [ ] Arc before a tangent side only: the same from its end
- [ ] Arc tangent to nothing: square to its chord, both ends stay
- [ ] Line tool: type `$d*3` as a side's length, `$d` as an arc's diameter; change $d: the points follow; L / Ø fields show the formula
- [ ] Selected line or polygon with arcs: Ø in the side panel, typed and scrubbed, one undo step; several arcs: Ø 1, Ø 2 …
- [ ] Click the centre: it follows, type a diameter, Enter; or click to end; Esc puts it back
- [ ] Drag the centre: radius on the zoom's step, Ø label; undo is one step
- [ ] Polygon with Turn °: points edit right, Turn goes to 0, nothing jumps
- [ ] Corner radius field hidden on a curved polygon, shown on a straight one
- [ ] Rectangular polygon: corner handles are points now; edge handles still resize

### Parameters with $

- [ ] Default document: `$ply` listed, bodies using it build
- [ ] New parameter `thick = 12mm`: becomes `$thick`; `$depth = 2*$thick` works; placeholder `$name = expression`
- [ ] Names starting with any letter, d and t too, type normally there
- [ ] An existing name again: refused with a note
- [ ] A value with bare `ply`: red, tooltip says parameters start with $
- [ ] Old .mmk file: refused, naming the schema
- [ ] Side panel value: `$` shows the first name in grey, Tab writes it out with a space
- [ ] `sqrt(`, `max(`, `pi` still work
- [ ] In a value field: T and D fire when not in a name, including right after `5mm`; inside `$thick` they type
- [ ] Move fields: X / Y / Z inside `$xyz` type; otherwise switch field
- [ ] Rectangle W, H: grey rest, Tab accepts, Tab again switches side
- [ ] Circle Ø, regular polygon Ø and Sides by parameter
- [ ] Line length, arc diameter; pull depth and Back; T and D inside a name in a pull type, outside fire
- [ ] Extrude tool's pull the same
- [ ] A fillet dragged: type `$` in its label, Tab
- [ ] Move by dragging, resize by a handle: typed `$`, Tab
- [ ] Revolve angle, joint position, import Size fields, laser Kerf: grey completion
- [ ] Python: `cad.parameter("ply2", "4mm")` makes `$ply2`; `cad.box("$ply2", 10, 10)`
- [ ] Desk lamp: change `$base_d` and `$plinth_w`

### Distance measure

- [ ] Named Distance measure on its button and in hints
- [ ] D opens it anywhere; D again closes; Esc closes
- [ ] D in a value field: opens for that field; Use puts the value in
- [ ] Two points on all axes: X, Y, Z lines from the first to the second, orange straight line; buttons X Y Z L
- [ ] Two points on one plane: only those two axes; on one axis: the orange line, one button named by its axis
- [ ] Values always positive: shown, copied, used
- [ ] Hover a button: its line thickens; hover a line: its button gets an orange outline
- [ ] Pointer note over a line: "Click: Copy X" (waiting field: "Click: Use X")
- [ ] Press a line: copies, button says Copied ✓; waiting field: goes in, tool ends
- [ ] Near a line's corner, an edge's middle, a centre or its ends: a click takes the point instead
- [ ] Pointer becomes a hand over a line, normal again after it
- [ ] Alt-click an edge or face over a line: still picks those; totals with Shift Alt
- [ ] Measure a value while drawing a rectangle: the size takes it, typing goes on

### Python terminal and scripts

- [ ] Tab next to Joint animation (or alone if no joints); I and the top bar button open it too
- [ ] Open: across the view, Section view and Joint animation ride up on top; Esc closes, all back down
- [ ] Top edge drags the height, the others follow; limits at both ends
- [ ] Joint animation open beside it: its panel stands over its tab, nothing overlaps wrongly
- [ ] Columns 2:1; a window much narrower still works
- [ ] First open: "Loading Python…", then "cad is ready"; offline after one load
- [ ] `cad.box(80, 60, 40)`, `2 + 2`, a `for` block (Enter goes on, blank line runs), Tab completes, ↑ ↓ history, Ctrl L clears
- [ ] `help(cad.box)`, `cad.commands()`, `cad.selection()`
- [ ] A failing line changes nothing, says so; one run is one undo
- [ ] `cad.line(s, points=[[0,0],[30,0]], curves=[{"c1":[0,20],"c2":[30,20]}])`, `curves=[None, {"mid":[0,10]}]` on a polygon
- [ ] Letters typed here never trigger tools
- [x] First open: "Choose a folder"; an empty folder gets two .py starters; the list shows what is in it (obsolete: starters replaced by built-in examples (10d476a); folder picker anyway)
- [ ] A folder with .py files and other files or sub-folders: only the .py files listed — needs you: needs a real folder picked
- [ ] Reload: same folder; if the browser asks: one click on "Open <name>" and they are back — needs you: reload and browser folder permission
- [ ] Folder button: another folder; the list changes, the editor closes — needs you: folder picker
- [ ] Edit a .py in another editor, come back: the list and the open editor show it — needs you: another editor and real folder
- [ ] Add and delete a .py in Finder, come back: the list follows — needs you: Finder and real folder
- [ ] Rename and delete in the app: the file in Finder changes — needs you: check files in Finder
- [ ] Cancel the folder picker: nothing changes — needs you: OS folder picker
- [ ] Firefox or Safari: the list says it needs Chrome or Edge; the terminal itself works — needs you: needs Firefox or Safari
- [ ] Click a row: its editor beside the terminal, cursor in it; the row outlined
- [ ] Typing reaches the file a moment after it stops; reload, still there — needs you: needs real folder file
- [ ] Tab indents; Enter keeps the indent, more after `:`; Esc closes the drawer
- [ ] Play in the row, play in the editor, ⌘ / Ctrl Enter: one undo step
- [ ] Failing script: error in the terminal, nothing changed
- [ ] × in the editor closes it, the script stays
- [ ] + New script opens it; a second is "New script 2"
- [ ] Rename by double-click and by pencil; Enter, Esc, click away; a taken name gets a number; characters like / : ? become -
- [ ] A picked .py file renames on disk too (Chromium with `move`; else the terminal says it cannot) — needs you: picked file renaming on disk
- [ ] Delete: Undo in its place brings it back; deleting the open one closes its editor
- [ ] Download: a `<name>.py` with the text — needs you: save download to disk
- [ ] Upload button: several .py at once, a taken name gets a number, the last opens — needs you: OS file picker (Choose .py files)
- [ ] Drop .py files on the list: scripts, not an import or a design load; drop elsewhere still imports

### Speed

- [ ] LIO, a live render view: after a change a rough picture shows first and sharpens; orbiting or zooming the main view greys its progress bar (tooltip: paused) and it carries on right after
- [ ] Lamp: play a joint: fluid; Repeat on for a while — needs you: smoothness of joint playback is a feel judgement
- [ ] Lamp with its section on: fluid; the caps and outlines follow the moving parts — needs you: smoothness with section on; real GPU feel
- [ ] Lamp with the work plane: its green lines follow a body moving through it
- [ ] After playing: snapping to where bodies cross works
- [ ] Autosave on: playing on Repeat writes nothing; a single play saves once after it stops — needs you: autosave needs a real file handle and permission dialog
- [ ] Big model: loading in lots, one redraw per lot; hover and selection outline stay quick — needs you: loading speed and responsiveness perception
- [ ] Settings: Mesh detail 0.02 to 0.12 mm changes the mesh
- [ ] blowout.mmk: dragging a chamfer on the candle holder follows within a fraction of a second; the Info panel's numbers lose their ~ a moment after it stops — needs you: drag follow timing on blowout.mmk
- [ ] LIO test with lights.mmk (live render off): orbit fluid in Shaded, Lines and with Soft shadows, also with a second view open; that view stays as it was while the main one turns — needs you: orbit fluidity, LIO test with lights.mmk
- [ ] LIO: a click selects at once; Esc and the next clicks have no hitch either — needs you: hitch-free clicks: timing perception
- [ ] Soft shadows on: turning the view keeps the shadows right (no flicker, no missing corners) — needs you: shadow flicker during orbit needs eyes on motion

### Angle control, panels, edge references

- [ ] Rotate, Cut Turn °, Work plane, Draft, Revolve, Pattern Angle and Turn: same orange arc and value at the part
- [ ] Turn button in those fields: pointer turns; click keeps, Esc puts back
- [ ] Cut and Work plane: picking an axis starts turning at once
- [ ] Shift, A / Shift A, Ctrl, digits and T work the same in all of them
- [ ] Body and group Rotation fields show the arc while in use
- [ ] Position and Rotation one aligned block; extrude card: Add / Cut buttons, aligned rows; link button
- [ ] Fillet a picked edge: change depth, width, length: it stays on its edge
- [ ] Delete what the edge was on: the card says how many are gone
- [ ] A curved picked edge after a notch splits it: found again
- [ ] Shell a loft whose outlines were picked top down
- [ ] Desk lamp: 25 bodies, no errors; drawer slide, arm hinge, head tilt play

### Bug fixes from the last list

- [x] Measure tooltips say "Click: Copy" (obsolete: tooltips drop 'Click:' prefix (6c58a45); no 'Click: Copy' in src)
- [ ] Image opacity and transparent key sliders drag, not clipped
- [ ] ⌘V: a copied picture, copied file, copied objects: each does its own thing — needs you: needs OS clipboard with copied picture and file
- [ ] Shell Wall: T and D; every length field in tool panels has the D button
- [x] Light tabs (3D view, Rendering): teapot in metal preview; follow camera, camera light, standard light, haze, fog (duplicate: newer: 'Light → 3D view tab: the preview is the teapot')

### Images

- [ ] Selected image: drag on its plane, letting go opens X / Y / Z with the distance (Enter keeps, Esc puts it back); corner handles keep proportions
- [ ] Drag selected sketch shapes: the move fields open and follow the drag, Enter moves, a slanted sketch's shapes stay in its plane
- [ ] Move and Rotate open their fields, arrows nudge
- [ ] Enter skips calibrating; first point gets dashed guides, the second snaps to them
- [ ] ⌘V imports a picture at the pointer; images in nice renders — needs you: ⌘V of a picture needs OS clipboard; render judgement

### Materials dialog

- [ ] List with teapot pictures, sections, search; In this file on top
- [ ] Slider between 3D view and render picture
- [ ] First slider move on a standard one makes "<name> copy"; a file's material changes everywhere
- [ ] Steel, Bronze, Brass, POM-C black there; MaterialX import
- [ ] STEP import: materials smooth unless the name says rough; acrylic clear

### Views and layout

- [ ] Section view and Joint animation drawers: titles low, Section view open at first, remembered
- [ ] View borders drag in all directions; four views a 2 x 2 grid; saved per browser
- [ ] View header: Ortho | Persp left, side, swap, close in the middle; read only note right, in italics
- [ ] Left column: lists reach the edge, scrollbars clear of the eyes
- [ ] Colour fields as pills, info box at the bottom of its column, hotkey buttons square
- [ ] Settings remember the chapter open and how far each is scrolled
- [x] Drawing mode note below the breadcrumbs, 3 s (duplicate: newer: 'View top left, one under the other: breadcrumbs, the mode note (3 s)')
- [ ] Photo spheres: built-in ones listed, reverse order, 70° height same in view and render

### Drawing aids and small tools

- [ ] Tangent circle: dashed bisector, snaps like a guide, G keeps it; clicks not refused early
- [ ] Drawing tools and the section pick light a hovered work plane
- [ ] Draft: drag its body for the angle, angle snaps; off while Set axis picks; icon shows one side drafted
- [ ] Sample: a slanted work plane
- [ ] Selected body in a group shows through the rest; sections only touch what they cut

### Files

- [ ] STEP import: groups per product, named bodies per solid, colours, materials
- [ ] Closing or reloading with unsaved changes asks first — needs you: browser beforeunload dialog
- [ ] Long texts once in blobs/ across versions: file stays small with many versions — needs you: needs saving many versions to disk and inspecting file size

### Materials, light, photo spheres

- [x] Body: Material list → + New material; colour, Bumpy, See-through, Glow, Thickness apply at once (obsolete: STATUS: right column only picks material; looks edited in Materials dialog)
- [ ] Group material: bodies inside take it, a body's own beats it; several selected: one material for all
- [x] Thickness differing: the red note on the card; Delete a material: bodies go back (obsolete: materials have no thickness any more (none in src/doc/materials.ts))
- [ ] Settings → 3D view: sun and ambient sliders change the view live
- [ ] Photo sphere: + adds one, Turn spins it, orbit follows, ortho and persp both right; render shows the same photo
- [x] Render card: Light and photo saved with that render, Render again uses them; save, reopen, still there (obsolete: STATUS: one Rendering light for all renders; renders have no own background)

### Cut tool

- [ ] Turn ° plus Set axis: an edge, a sketch line, a circle (its centre) as the axis
- [ ] Set axis, then Esc: only the pick ends, the panel stays
- [ ] The chunk to be deleted shows red and see-through
- [ ] Delete A: what stays keeps the body's name and colour
- [ ] Delete B / Keep both
- [ ] Cut with a ball (click "Ball" after picking the body)
- [ ] Cut with a cylinder (click "Pin" after picking the body)
- [ ] Offset scrubbed by its label; T to a point (plane, line, ball, cylinder)
- [ ] Esc leaves the body as it was; ⌘Z after a kept cut

### Rotate (W)

- [ ] Tool first: W with nothing selected, click a body, then the axis
- [ ] Selection first: select, W, then the axis
- [ ] Nothing turns before the axis is clicked
- [ ] Axis on an edge, a sketch line, a circle or round edge, a corner (Z)
- [ ] Clicking the corner again: X, then Y
- [ ] Pointer turning: 1° steps, Shift angle steps, Ctrl minimum angle
- [ ] A / Shift A change the step; the grey ticks follow
- [ ] Typing digits goes into Turn °; scrubbing its label
- [ ] X / Y / Z keys and buttons
- [ ] T: two clicks (where it is, where it goes) put their angle into Turn °
- [ ] A group turns as one; a body with tool bodies takes them along
- [ ] In a sketch: shapes turn around the clicked point
- [ ] Enter / ✓ / click keeps it; Esc puts it back; ⌘Z
- [ ] Sketch shape selected: the blue rotate handle's line reaches to its centre dot

### Joints (J)

- [ ] Tool first: J, click the parent, click the moving objects, Enter, click the axis
- [ ] Selection first: select parent, ⌘-click the moving ones, J, click the axis
- [ ] Axis on an edge, a line, a circle, a corner
- [ ] The edit panel opens right after making it; Esc removes the new joint
- [ ] Hinge / Slider switch (the name follows if it was automatic)
- [ ] Min and Max: typed, scrubbed; each change shows the pose there
- [ ] T for Min / Max: the moving part points at the clicked point (no small offset)
- [ ] Speed × and Settings → Joint play time
- [ ] ⇄ Invert turns it the other way
- [ ] ▶ Play in the edit panel only shows it (where it is stays)
- [ ] Edit again: joint icon in the list, ✎ in the joints box, Edit on the card
- [ ] Delete (× on the card): the parts go back to where they are without it
- [ ] Joints box: rename in place, range in grey
- [ ] ▶ plays to the max and stays; at the max ▶ plays back to the min
- [ ] ❚❚ pauses, the pose stays (one undo step)
- [ ] Repeat: back and forth smoothly, no jump at the ends — needs you: smoothness of Repeat motion
- [ ] Slider and Now field follow the motion; changing either pauses it
- [ ] Hover the joint icon: list rows blue (stays) and orange (moves), outline in the view
- [ ] Drag a joint icon onto another object: it takes that place (parent: the axis stays put)
- [ ] Model on a half-open lid: move it, pull a sketch drawn on its face (the new body moves with it)
- [ ] Group the lid with something beside the box: the group becomes the moving part
- [ ] Sample: Hinge 1 (box and lid), Slider 1 (cabinet and drawer)
- [ ] A body in two joints: reported in the joints box
- [ ] Save, reopen: joints and their poses are back

### To object (T)

- [ ] Same icon and words on every To object button and in the pointer's note
- [ ] Pull a drawn shape: T, click, type `/2`, Enter
- [ ] Pull after Tab (Back): T goes into the back
- [ ] Pull picked areas and push / pull a face: T the same way
- [ ] Drawing a rectangle / circle: T sets the size being typed (off bodies: on the plane)
- [ ] Body position X / Y / Z in the panel: T puts the origin there
- [ ] Group origin (custom) X / Y / Z, section offset, sketch plane offset
- [ ] T in the middle of a parameter name stays a letter
- [ ] Esc while aiming ends only the aiming

### Pulls and drawing

- [ ] The pull's label reads H on the ground, L on a face facing X, W facing Y, Depth on a slanted face (also Extrude on a face)
- [ ] Two separate rectangles pulled together: two bodies; a plate with holes: one

### Left column

- [ ] The eye beside the filter on Objects and Aids hides all; again: the same pattern comes back
- [ ] Hidden list rows go grey

### Move

- [ ] Copy checkbox: the original stays whole, the copy moves, one undo step
- [ ] Copy of a body with a hole on its own face keeps the hole
- [ ] Linked checkbox (see Linked copies)

### Making solids

- [ ] Revolve (U): tool first (click shape outline) and selection first; axis a sketch line or body edge; angle scrubbed; "Revolve me" sample
- [ ] Loft (K): click "Loft base" then "Loft top", Enter; Ruled in the card
- [ ] Sweep: click the path ("Sweep path") first, then the profile ("Sweep profile")
- [ ] Editing the sketch shapes changes revolve, loft and sweep bodies

### Editing

- [ ] Align: two or more bodies, X / Y / Z min, middle, max; distribute with three; middle on first
- [ ] Align whole sketches and groups
- [ ] Offset in a sketch: shapes get outlines outside (negative: inside); lines move to their left
- [ ] Shell: click faces to leave open, Enter, wall thickness live
- [ ] Mirror shapes in a sketch across a line or edge
- [ ] Mirror bodies across a face; a chamfered body keeps its chamfer
- [ ] Pattern grid: counts, gap, Overall, turn per copy
- [ ] Pattern around: axis, count, angle, Turn copies
- [ ] Thread: click a shaft's round edge (Pin): M16 × 2 suggested, length through
- [ ] Thread in a hole (guessed as hole; switch in the card)
- [ ] Thread pitch and length edited in the card afterwards

### Linked copies

- [ ] Duplicate with Linked ticked: editing the copy's steps changes the source too
- [ ] Untick Linked during Duplicate: the copies become independent at once
- [ ] Copy-move, Mirror and Pattern with Linked
- [ ] The link mark in the list on source and copies
- [ ] Unlink in the copy's card
- [ ] Delete the source: the first copy keeps the steps, the others follow it
- [ ] A linked copy of a body with a boolean cut: cut the same way

### Work planes

- [ ] Plane on a face; on empty space (the base plane facing you)
- [ ] Offset with T, then `/2`: a plane halfway
- [ ] Drawing tools draw on it directly; Draw on it opens a sketch there
- [ ] Changing its offset moves sketches on it and their bodies
- [ ] Eye, rename, delete in the list and panel

### Export

- [ ] Export STEP: selected bodies (else all shown) as named, coloured parts; opens in another CAD tool — needs you: needs save dialog and another CAD tool

### Toolbars and grouping

- [ ] Left: sketch, shapes, sphere, plane, group, duplicate, delete; top: everything that edits
- [ ] In sketch mode: shapes left, Extrude / Mirror / Offset / Leave on top
- [ ] Menus (Boolean, Align) open below the top bar
- [ ] Two groups selected, Group: grouped, not ungrouped; one group: Ungroup

### Small things

- [ ] Sideways trackpad swipe does not go back in Chrome — needs you: needs a trackpad gesture in Chrome
- [ ] Range sliders show no blue outline when dragged or focused

### Extrude rework (5729d80)

- [ ] Nothing selected, E, plain click on a face: pulls at once
- [ ] Nothing selected, E, plain click inside a sketch shape (or on its outline): pulls at once
- [ ] E, Shift / ⌘-click several faces and areas (different sketches too), Enter: all pull by one distance
- [ ] Shift-click something picked again: drops it
- [ ] While picking, Shift-click a sketch in the list: adds all its areas
- [ ] E, plain click on a sketch in the list (nothing picked): pulls all its shapes
- [ ] Sketch selected (not in sketch mode), E: pulls all of it
- [ ] Shapes selected, E: pulls those
- [ ] Sketch mode, shapes selected, E: pulls those; none selected: view tilts, picking
- [ ] Alt-click a face (Shift: more), E: pulls them
- [ ] Flat view: turns angled only when the pull starts (outside sketch mode)
- [ ] Esc while pulling: faces back, picking again; Esc again stops
- [ ] One Cmd+Z undoes a whole mixed pull

### Batch c9d956c + Bulge

- [ ] E with a sketch selected / in sketch mode: its shapes picked (inner ones holes), Enter pulls
- [ ] E with faces Alt-picked first: picked, Enter pulls; Shift-click in the tool: waits for Enter
- [ ] Alt-click a face, Shift-Alt-click faces on other bodies: all picked (blue), E pulls them together
- [ ] Extrude: click a fillet or chamfer: its size drags
- [ ] To object: the centre of a cylinder's top snaps; sketch corners / middles snap; A / Shift A on a line while aiming
- [ ] Hover a sketch group in the list: its shapes orange in the view
- [ ] Sketch mode: the ✓ (leave) is green
- [ ] Rotate: Set axis / X / Y / Z switch, the used one lit, others greyed
- [ ] Section: overlapping separate bodies show a line between, each in its colour; the higher one in the list wins
- [ ] Bulge a flat face (Soft / Tent / Dome / Flat top), a dent (negative), the peak moved (X / Y / To object)
- [ ] Bulge a shaft (the Pin): a vase; a hole: narrows
- [ ] Bulge a sketch shape: a dome body of its own
- [ ] Bulge a face with a hole (the Plate): the hole stays open
- [ ] Line tool: a plain click on a circle is a plain point; Ctrl on it: the note says a tangent; Ctrl-click or right-click, move around: it stays tangent; click: the end
- [ ] Tangent on a short arc, a bezier side, a cylinder's round edge; Shift and a typed angle stay tangent
- [ ] Right-click a face: Look at this face (here) and in new view, both with icons
- [ ] Coat: New body: the body stays, a hollow skin around it in another colour; thickness and excluded faces live; off again: back on the body; Esc: gone
- [ ] Cut: several bodies selected, all cut; ✓: tool stays, all parts selected, cut again; a body not crossed stays whole; Esc ends it
- [ ] Waiting for a body (Cut with none selected, and other tools): the body under the pointer gets its orange outline
- [ ] Custom section: Turn ° slants it, Set axis picks what it turns around, ⇄ the other side of the same plane
- [ ] A two-point line selected or hovered: its two points and the blue middle mark, no box handles
- [ ] Cut, choosing a face: a red plane through the bodies while hovering; a ball or cylinder of another body: its surface
- [ ] A lit face shows over everything, the edges under it visible
- [ ] Coat panel: Thickness, corners, Select faces to exclude (n), New body; Linked appears with it, off first
- [x] npm run build: starts empty; npm run dev: the test models (obsolete: build and dev both start with 50 mm Default cube (df5a6f6))
- [x] Box joint: two plates as a T, also linked copies: slots and tabs; fingers about 3× the thickness; touching only: refused with a note (obsolete: renamed Finger joint (4add62f); touching walls now join (eb54941), not refused)
- [ ] Floating panels: the main value first, options after (thread: its size first)
- [ ] Coat: Linked off every time; clicking a checkbox's label shows no outline
- [x] Terminal in a light theme: colours readable
- [x] Choose .py files in the real dialog: they list, edits land in the file; after a reload a click allows them again
- [x] Drop a folder, .py files, and both on the list; a non-.py file gives a note
- [x] Bin on a picked file: off the list, the file stays, Undo brings it back
- [x] L again or Alt: polygon, bezier, arc, back to one line; Shift Alt: backwards; the note top left names each
- [x] Toolbar's line button again: next mode too; its tooltip says so
- [x] Switch mode in the middle of a line (Alt, L): the next side is in the new mode, the line goes on
- [x] Enter finishes open; Esc finishes open; double-click finishes open, no extra point
- [x] With one point: Enter or Esc keeps nothing
- [x] Esc with nothing being drawn ends the tool
- [x] First arc: Backspace takes back its end
- [x] Hover the start with three points: "start: a click closes it", it snaps; click closes
- [x] Closed outside sketch mode: pulling starts; click or Esc keeps it flat and goes into the sketch
- [x] Type a length, Tab, an angle, Enter: the point lands exactly; length and angle labels
- [x] Bezier: plain clicks make a smooth curve through them; the point before bends as the pointer moves
- [x] Bezier: press and drag pulls mirrored handles; shown in orange while pulling
- [x] Bezier: Shift while pulling: the handle in angle steps; Ctrl: fine
- [x] Bezier after a line or arc: starts along it
- [x] Bezier closed on its start: smooth through it; press and drag on the start pulls it there
- [x] Alt during a handle drag does not switch the mode
