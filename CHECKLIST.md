# Things to check by hand

Only open items: every commit that changes what you can see adds its title on top, under its day; the old list is the Backlog at the end. A handled item leaves the list (git history keeps it): passed or obsolete: deleted; failed: deleted, what was seen goes to [looseEnds.md](looseEnds.md). The browser checks (`npm run e2e`) check items first. What stays: "— needs you: …" (each has a note in the Obsidian review folder; `node scripts/e2e/review.mjs collect` applies the answers) or "— not checked yet: …". Test files: `node scripts/make-test-lamp.mjs`, `node scripts/make-test-parts.mjs`; the sample (`npm run dev`) has the named test bodies.

## For a guided (voice) QA session

1. One small test at a time, slowly, naming the tool, the mode and exactly where to click, press, drag or type; wait for the answer. "Repeat" repeats the same test with pauses; asked for the goal, explain it.
2. This list is the specification: do not invent behaviour or tests. An exploratory check is not a failure just because nothing changed. A request for new behaviour goes to looseEnds.md only, not here.
3. An item passes only when all of it was confirmed: delete it. Partly confirmed: keep only the open part. Obsolete (the tester says so): delete it.
4. A failure: delete it and add to looseEnds.md what was done, seen and expected (user-observed, not reproduced).
5. Write both files about every six tests, or when asked or stopping; say so only once written. Short replies: pass / fail in one sentence, then the next test.

## Commits to check

### 2026-12-02
- [x] Sketch: breadcrumb and Section at sketch at the edit bar's right end, the green ✓ last; in a turned group Upright to group there too (672ebe8) (e2e: view-top-row)
- [x] Hover a line in a sketch, slip off: its points and curve handles stay half a second, back on in time they stay (ea5eeda) (e2e: line-handles-linger)
- [ ] Dimension tool on an angled drawing: hover a hole's ellipse or an arc: it lights as drawn (not a round circle of its true size); a straight drawing's arc lights only along itself; on a round, Tab's hint says R instead while it is a Ø, and the other way (b004ef5)
- [ ] Sphere (5), mode three planes: in a box's corner it moves along, type a Ø, Enter; Backspace, Esc; the next sphere keeps the mode; 5 pressed again steps the mode (9d3ea04)
- [x] Left tabs: modelling shows Objects (eye), Aids (eye), Parameters; the drawing button adds Drawings, open, no eyes; back: the tab before (8affb49) (e2e: left-tabs-by-mode)
- [ ] Loader: open HASI v4: the bar runs in the middle between Autosave and 3D print, no words; once the page answers, hovering it says "Opening HASI v4.mmk" (d91d4a5) (e2e: loader-middle checks place and tooltip)
- [x] Mode buttons hovered: their mode note under the row, no tooltip; Ortho/Persp/cog/+ View top centre, the crumb row left of them (805833a) (e2e: view-top-row)
- [x] Mode row: Alt switches the blue mark along; the row centred on its tool button (46b36bd) (e2e: view-top-row)
- [ ] View layout in HASI v4: open a sketch, Rectangle, Circle, Line one after the other: their mode rows cover nothing; the mode note shows under the row; Ortho/Persp/cog/+ View bottom left ride up and down with the Section view drawer; the cog's panel opens upward; Move (M) and Rotate panels at the top sit under the crumb row (79c9e38) (e2e: view-top-row checks rect + drawer)
- [ ] Project curves: a cylinder cut at a slant, a sketch on the ground, P, click the slanted face: its outline a smooth ellipse with few points (not a chain of 180); a hole seen from the side (sketch on XZ): its rim one straight line; Offset (O) on the projected ellipse: a smooth outline too (6822f53)
- [ ] Sketch Offset icon: in a sketch the Offset button shows a square inside a rounded square, not the shell's U; same place, O still works (bc46d56)
- [ ] Laser colours: File → for the laser, a 3 mm, a 1 mm, an 8 mm and a 4 mm board, Export SVG: cuts blue, cyan, red, magenta; names and the key drawing orange (its folds dashed); slanted parts' lines green; the DXF in a CAD app: layers CUT_3MM, CUT_1MM, CUT_8MM, CUT_4MM (a0b8ffb) — needs you: Laser export: colours must be read by the laser software and the DXF layers by a CAD app; export goes through the save picker.
- [ ] One file, one tab: open a design in tab A; open the same file in tab B: a big dialog in B; Close this tab: B closes (or shows a new design and says to switch), A's title flashes; again in B, Take over: A shows a dialog "taken over" and lets it go (unsaved changes there stay as untitled); a new tab no longer reopens the last design while another tab has it; two files of the same name in different folders: no dialog (b461f44) — needs you: Two browser tabs with the same file handle: not set up in the runner
- [ ] Online bug report into a folder: online (Chrome), ⌘B, Send: a folder picker asks, pick makermaker/bug-reports: a folder <time>-<comment>/ with report.md, shots, design.mmk appears there; the next report goes there without asking (after a reload: one permission click); cancel the picker: the ZIP downloads as before (bd49bec) — needs you: OS folder picker and the reload permission click.
- [ ] Flat drag angle lock, picture and page: drag a picture on a plane, and an item on a drawing page: free, Shift locks to the angle step (b9b5386). Note: A pressed while Shift is held is Shift A (coarser): press A before holding Shift — needs you: Flat drag angle lock of a picture on a plane / page item: a feel

### 2026-11-21
- [ ] Drawings: a selected dimension's end point dragged follows the pointer smoothly, the value changing live; near a point of the drawing it snaps (777653f) — needs you: Smoothness of a dimension end drag is a feel.
- [ ] Drawings: Ø and R dimensions look and behave as labels: value on a shelf, leader bending round texts and values, ISO triangle / SIA lines; drag the value: the elbow moves with it (1def54b) — needs you: Ø/R values on shelves with leaders (POM-c page, SIA); value drag not tried; review note
- [ ] Drawing a rectangle: the size field being typed into has a grey ring round its blue border (light and dark mode), the other field's text is grey (c798580) — needs you: Grey ring in light and dark mode: a look
- [ ] Label: a leader never runs through its own text, another text or a dimension's value; past a drawing it crosses as few lines as it can; dimension lines may be crossed (8fbfdf7) — needs you: Leader routing past texts and values: a look
- [ ] Dimension tool: a click on a line between its points, or on empty space inside a straight drawing, takes that point (it moves with the drawing); a fillet's end point picked lights no orange circle; a circle shows orange only with the pointer on its line (4a04da9) — needs you: Dimension tool point picks and orange hover: a feel
- [ ] Drawings: clicking a shaded drawing (anywhere in its box) selects the drawing; Tab there selects its squircle, Tab again the drawing; Tab over a dimension on a drawing steps dimension → drawing (155af2d) — needs you: Click and Tab order on shaded drawings: not tried
- [ ] Sketch: a rectangle selected, a point picked on its reference diamond: the blue arrow is thick (2.5 px) (04db1a3) — needs you: 2.5 px blue arrow: a look
- [ ] Drawings: a selected dimension's gap handles (hover its extension line), its value's own place and a label's elbow are blue; measured points, tips and snap points orange (f527c85) — needs you: Handle colours on a selected dimension: a look
- [ ] Handles and snap points one size (9 px) everywhere: sketch, 3D snapping, measure, move grips, paper rings and corners (11b0ba6) — needs you: 9 px handles everywhere: a look
- [ ] Drawings: a section plane set with several drawings (or none) selected: each other drawing gets its section line once, one click selects and Del removes it (b8c4936) — needs you: Section lines with several drawings selected: not tried
- [ ] Label: switching a page between ISO 129-1 and SIA 400 keeps every leader's way; ISO tips are filled triangles, SIA tips two lines (494fa3c) — needs you: ISO/SIA switch keeps leaders, tip styles: a look
- [ ] Label: a leader bending round something runs 10 mm straight out of the text line and 10 mm straight into the arrow, the arc between without kinks (30b20da) — needs you: Leader 10 mm straight runs and arc: a look
- [ ] Drawings: turning an angled drawing by its blue point shows the model shaded on the paper at once, smoothly; let go, the exact drawing replaces it where it was (dimensions come back) (1fa991d) — needs you: Smoothness while turning an angled drawing.
- [ ] Drawings: with shadows, the lightest face of each drawing is pure white (827143f) — needs you: Looks white on the page; review note
- [ ] Drawings: the squircle behind shadows half as dark (cfcbbc1) — needs you: Squircle light grey; 'half as dark as before' needs a comparison; review note
- [ ] Drawings: the squircle behind shadows: click where it shows (not on the drawing) selects it, drag moves, a corner sizes it (Alt: from the middle), Del removes, the drawing's Squircle switch brings it back; it is 25 % smaller than before (404f15b) — needs you: Squircle click, drag, corner size, Del, switch back: not tried
- [ ] Drawings: a drawing with Shadows on sits on a light grey squircle (tall thin, long skinny, large parts; PDF and SVG too) (5d22395) — needs you: On the page: squircle behind shaded views (Fuse Assembly, caps); PDF/SVG not opened; review note
- [ ] Drawings: a selected linear dimension's points each have a handle; dragged, it snaps to another point and the dimension measures to it (a chain's shared point moves both); the gap handle shows only with the pointer on its extension line (383cfaf) — needs you: Linear dimension point handles and snapping: a feel
- [ ] Drawings: a body is fully see-through only with its material's See-through slider all the way right; a little less: what lies behind it shows dark grey, not black (1b47eb1) — needs you: See-through slider shades: a look

### 2026-11-20
- [ ] fuse hunt 2, Shadows: half as dark as before; the acrylic tube unshaded, the end caps and inside parts shaded through it (1ca6fe0) — the file builds again: not checked yet
- [ ] Dimension tool: an arc (fillet, slot end) turns orange only with the pointer near the arc itself, not on the rest of its circle (4c09164) — needs you: Arc hover in Dimension tool: a feel
- [ ] Drawings: a label's elbow handle dragged with Shift turns its leader to the angle step (b21221c) — needs you: Label elbow Shift-drag angle step: a feel
- [ ] Drawings: a dimension's value dragged snaps onto the line its own place's baseline runs along, horizontal and vertical (a guide shows it) (20285dc) — needs you: Dimension value snaps to its baseline with a guide: a feel
- [ ] Drawings: a label being typed shows its arrow; a right-aligned label's field grows leftwards from where the text lands (7d387de) — needs you: Label typing arrow and right-aligned growth: a look
- [ ] Label tool: its leader's angle shown as a line's, Shift turns it to the angle step (85f0de2) — needs you: Label tool leader angle and Shift: a feel
- [ ] Drawings: a chain's dimensions each get their value drag, extension-line handles and value rings; an extension line's start snaps back to its usual gap (810d228) — needs you: Chain dimension handles: a feel
- [ ] Drawings: a dimension's floating panel as compact as the tools' value panels (8aee0f7) — needs you: Dimension floating panel compactness: a look
- [ ] Label: icon a filled arrow, its line to a shelf, a T on it; two clicks (tip, elbow), the text beside the elbow away from the tip; selected: a ring at the elbow, dragged the text follows — needs you: Label icon, two clicks, ring, text follows: a look and feel
- [ ] Dimension selected: a ring where its number belongs; the number dragged near it snaps back — needs you: Number ring and snap back: a feel
- [ ] Drawings: select a dimension, drag its number: the number moves by itself (the dimension stays); undo puts it back — needs you: Number drag and undo: not tried
- [ ] Stacked pages: 80 mm apart; zoomed out, pages wholly in view at full strength; pan or zoom onto one other page alone: it opens; a click on a see-through page or a page row in the tab: centred and fitted — needs you: Stacked pages, zoom and pan to open: a feel
- [ ] Drawing with Hidden lines on: dashed lines lying on each other show as one dashed line (no near-solid stripes) — needs you: Overlapping dashed hidden lines: a look
- [ ] Section view drawer on a drawing: a notch at the objects' middle per axis; a handle dragged near it snaps there (a click on the notch puts the nearest handle there) — needs you: Section drawer shows the notches at the middle (seen in shots); snap of a dragged handle not tried
- [ ] Drawing selected, Shadows on: its faces shaded grey (light from the top left), lines over them; PDF and SVG show it too — needs you: On the page: grey shading with lines over it; PDF/SVG not opened; review note
- [ ] OBJ export (dialog or the 3D print panel): one .obj and its .mtl, bodies named and coloured; opens upright (Y up) in Blender — needs you: Needs Blender.
- [ ] Drawings: a chamfered / filleted part: its contour 0.35, the chamfer and fillet lines inside it thin (0.25); two parts overlapping: the front one's outline stays 0.35 — needs you: Cap contours look heavier than inner chamfer lines; widths and overlap case not measured; review note
- [ ] Saved design, first PDF export: the top bar says what to pick; pick the document's folder: PDF in ./drawings; pick another folder: PDF there (and Save to shows it) (c8c2b6f) — needs you: OS folder picker.
- [ ] Drawings, fuse hunt: what is inside the glass tube shows through it (black: glass is under 25 % opaque); a 60 % opaque material: lines behind it mid grey — needs you: CRAP: inside the tube shows through in the shaded view; 60 % material greys not set up
- [ ] Drawings: name a drawing (its panel's head, typed in place): its section lines on the other drawings show that name; empty: the letter again — needs you: Named drawing on section lines: not tried
- [ ] Copy a design with Save to set into another folder, open the copy, render: it asks for the copy's folder once, renders land beside the copy (not the original's folder) — needs you: OS folder picker for the copy.
- [ ] Save a design, laser / unwrap / 3D print / drawings export: Save to row; first export asks for the document's folder once, files land in ./laser etc.; Settings → Export renames the folders — needs you: OS folder picker on first export.
- [ ] Title block Customer: type a long name while autosave runs: nothing gets overwritten (17303b2) — needs you: Customer typed during autosave: timing
- [ ] Real fog slider: the whole width now spans what its first fifth did (07d0aee) — needs you: Fog slider range: a feel
- [ ] Drawings: a cropped section keeps its outermost upright lines (fuse hunt: the plates' lobes) (4a5a31e) — needs you: fuse hunt 2's POM-c page (its cropped section) draws nothing because the end caps do not build there (a known bug, in looseEnds.md: 21 bodies there fail with 'its picked areas are no longer closed by their lines', the POM-c endkappe B ones among them). In fuse hunt CRAP the SCHNITT section shows the plates' upright end lines; whether that is the cropped case: a look. Review note written.
- [ ] Light: a fresh browser's sun follows the camera; the material previews lit from the camera side (90abfb2) — needs you: Fresh browser light: needs a clean profile
- [ ] Exports: the key drawing's dotted circles and lines are one dotted line each (SVG and DXF); a DXF page's hidden lines dashed, own dotted pens dotted (20ef818) — needs you: Exported key drawing dotted lines in SVG/DXF: open the files
- [ ] Render queue: no bar over the right panel; a ring around Render nice fills, its tooltip "nn % · k/n images" (1860646) — needs you: Render ring and tooltip: not tried (renders take long)

### 2026-11-19
- [ ] Turn overlay button on the MDF sheet, the Birch plywood sheet, the Brushed plate: six clicks give six different looks (grain across, then the top picture on the next pair of faces), the seventh is the first again; on the Brushed disc three, rings on each pair of faces (965ad2d) — needs you: MDF and Birch: 6 clicks = 6 looks, back to the first (surfaceAt.turn [0,0,0]); Brushed disc: 3 clicks, rings on top / side pairs, back. Brushed plate (4 mm thin): on the visible faces turn2 looks like turn3 and turn4 like turn5 - cannot tell six different looks from here

### 2026-11-18
- [ ] HASI FINAL FINAL: Cut shell back FINAL with lip correction: after 3 s the top bar says "Creating shell back FINAL… n s", after about 1–2 minutes the lip is cut off its back (the first time; undo/redo then fast) (7bda8bf) — needs you: Boolean subtract lip correction 2 from shell back FINAL: topbar 'Creating shell back FINAL... 3 s' from ~5.6 s, ~55 s total; result had kernel error 'its face is gone, or no longer flat', volume unchanged 105178.5 (lip not cut). Undo 0.79 s, redo 0.51 s. File changed since item written.
- [ ] Materials dialog: open it twice (also after a reload): the list pictures, library ones with pictures too, are there at once; a material never seen before gets its small picture before the big one finishes; the big picture of a material looked at before shows finished at once (same light) (4cfe2ca) — needs you: Timing of picture loading is a perception.
- [ ] ZOO: MDF sheet's speckle clear, its sides darker; Birch plywood sheet's edges show plies, its rings catch the light; Concrete block not washed out; Splotched block (red) smudged, not glossy patches; Fingerprinted block (dark blue) shows your fingerprints and scratches; Fabric sheet a grey weave (2ff954d) — needs you: My reading: MDF speckle clear, sides darker; birch edges show plies; concrete not washed out; splotched red matte smudges; fingerprinted dark blue with prints/scratches; fabric grey(-pink) weave. 'Rings catch the light' and taste judgments are yours

### 2026-11-17
- [ ] ZOO, Old brass / Old steel blocks: small pits and scratches glint when the view turns, in the 3D view and in a nice render; Brushed plate and disc: deeper grooves, more scratches catching light; the overall look as before (0c4c00f) — needs you: Glints while turning: visual judgement. Starting point shot and a turning clip (headless, no nice render) attached.
- [ ] ZOO: Old brass block, Old steel block, Brushed plate, Radial brushed disc: brass patchy, steel worn grey, the plate's fine grooves up close, the disc's highlight a line outward that turns with the view; the same four in a nice render (no stretched highlight there, the grooves only); other materials look as before (40b4028) — needs you: Visual judgement of the worn metals; ZOO shot attached (brass top middle, steel bottom left, plate and disc left).
- [ ] A saved design that never chose Save to: Render this view asks once for the document's folder, then every version lands in ./renderings; cancelled: Downloads, asked again next time; Save to shows ./renderings; Downloads chosen stays Downloads (9fa35ef) — needs you: OS folder picker.
- [ ] Renders panel, Save to with a picked folder that was moved or deleted: it says "… missing, pick again"; open the list and choose that entry: the folder picker opens; cancelled: it still says missing (1e14bc4) — needs you: A moved/deleted real folder and the OS picker.
- [ ] Gradient background, a live render view tilted up or down: the plain view while turning, the render while it grows and the finished render all show the same background; a nice render in the Renders panel too (61f7067) — needs you: Sky background, live extra view: while held (camera from below per its cube) the plain view showed grey, the render and finished render blue sky from above; could not get the same camera in both shots to compare. Nice render with gradient not done
- [ ] A live render view: let go after turning: the render fades in over the plain view in about 0.3 s; start turning: it is gone at once (8780c26) — needs you: Fade timing: style.css gives the live view a 0.3 s ease-out opacity animation each time it comes back from display:none (hidden at once while turning). Seeing it needs a live render.
- [ ] hasi with Autosave on: fold groups, toggle eyes, switch tabs quickly: no click waits; the file still saves ("Autosaved …") and reopens with its bodies, versions and folds (f7a2886, 9b0b9e9) — needs you: Autosave needs a real file handle (save picker); no-wait feel.
- [ ] Export a big body as STL / 3MF / STEP, a laser sheet, an unwrap with its key, and drawing pages as PDF: the top bar shows "Exporting …" with its loader until the file comes (0539f7a) — needs you: Exports go through the OS save picker.
- [ ] Object list, last row inside an open group: drag an object anywhere into the empty room under the rows (down to the column's bottom, no outline): it moves to the very end, outside any group, and stays where it is in the view (0816800, d82e5a5, 214cbe2) — needs you: Not reproducible in the zoo at 1000 px: the object list overflows, so there is no empty room under the rows; a drop at the list bottom put Ball between rows (out of its group, same place in view). Needs a short list.
- [ ] hasi kinda works (speaker fixed), shell front's bottom: the second "Hole filled" no longer leaves a cylinder sticking out under the shell; the trough is filled flush with the curved bottom (a58191f) — needs you: File "hasi kinda works (speaker fixed)" not in testdata.
- [ ] Export shell front (hasi kinda works (speaker fixed)) as STL and as 3MF: the slicer reports at most a few dozen non-manifold edges (the 16 mm fillet's sliver), not 162; shell left: none (21ffd48) — needs you: Needs a slicer and the file "hasi kinda works", not in testdata.
- [ ] Open Report a bug, press ⌘R: the browser asks before leaving; again after + Screenshot (put aside); sent or closed, a saved design reloads at once (620dbc9) — needs you: Leaving the page asks through the browser's own beforeunload dialog; needs a human with Report a bug open.
- [ ] Reload (⌘R) on a saved design while a body builds ("Creating geometry"), the browser asks before leaving; a tool waiting for a click alone does not ask; idle and saved: it reloads at once; 95f27c1 (355e0bf) — needs you: Reload while building / idle relies on the browser's beforeunload dialog; needs a human.

### 2026-11-16
- [ ] Thread: the hole or shaft fits the thread wherever it came from (c1d9b97) · check: hasi, shell left 2's M12 now shows its thread; a thread in a hole cut by another body, Pilot and Modelled; a thread on a too thick shaft — needs you: shell left 2 is in neither HASI file in testdata.
- [ ] A push through a thin floor no longer leaves a face missing (b56b6a8) · check: hasi, shell left 2 is closed again — needs you: shell left 2 is in neither HASI file in testdata.
- [ ] Kernel: an OpenCascade crash on a step is said plainly, its own words ("null function") in brackets (282c29f) — not checked yet: Needs a real WebAssembly.RuntimeError inside OpenCascade on a step (worker.ts wraps only those as 'OpenCascade crashed building it ... (null function)'); no known design input crashes the kernel, and the hook has no way to inject one. Tried patching Math.hypot inside the kernel workers via Playwright to throw a RuntimeError once: the patch did not stick (workers' globals came back unset, the thread built normally), and it would not be the real crash path anyway. Only a code-side injection or a file known to crash can check it.
- [ ] Kernel: a worker OpenCascade crashed in ("null function") is replaced and its bodies built again (6c8fd91) · check: hasi, shell left builds without the old fillets — needs you: Unit test client.test "replaces a worker OpenCascade crashed in" passes; the app check needs hasi's shell left, not in testdata.
- [ ] See-through goes all the way to clear in the 3D view: Air shows only its edges (60f4b00) · check: Glass and Glass frosted still look right — needs you: See-through look (Ghost edges only; Glass / Glass frosted) is a visual judgement.
- [ ] Joints: a body a joint moves goes along with it also when pulled from a sketch fixed in the world (dc73f68) · check: hasi, Hinge 1 slider: both shells and their electronics move together — needs you: Old hasi structure changed: shell front group moves with joint, Pi and back stay (they are under the parent). Judge whether that is the intended set.

- [ ] Floating panel: scrubbing a label or picking a colour keeps the text typed in place; a line's width scrubs; the panel sits below a tool's hint; a group in the Drawings tab has an eye (25cd9ec) — needs you: Group row in the Drawings tab has an eye (seen after Cmd G). Scrubbing labels / colour pick keeping typed text, line width scrub and panel under a tool hint need hands-on use.
- [ ] Page lines on screen as thick as on paper (mm, zooming with the page, as dashes and dots); dash-dot: the dashed line's dash, the dotted line's dot and spacing, its dots shown on screen too (10c72eb) — needs you: a look. Review note written.
- [ ] SVG export well-formed: quotes in attributes escaped (a font family broke it, Illustrator: STEX); embedded fonts named by their own name too; pictures by xlink:href (6b83ce3) — needs you: Needs Illustrator; export via save picker.
- [ ] Bold without a bold face (osifont, added fonts): its letters stroked twice as wide as before, alike on screen, in PDF and SVG (b8b7656) — needs you: Stroke look on screen vs PDF/SVG exported via the save picker.
- [ ] ZOO lever page: its section line made as section lines are, the detail's line back and clear of the drawings, a framed note in several looks (a0d1cc6) — needs you: Section line A on the front view with letters/arrows; detail B circle and leader; framed NOTE with coloured/highlighted words. Whether 'several looks' and 'clear of the drawings' are right needs an eye.
- [ ] Texts: {documentName} (the file's name without .mmk) and {lastSaved} fill in, in any case (fff629e) — needs you: Variables {documentName}/{lastSaved} are offered and documented, but the zoo is unsaved so the fill-in from a file name was not checked.
- [ ] Editing a text, title block value or dimension in place: the field lies exactly over it (font, size, face, turn), outlined (3abdff5) — needs you: In-place field opens over the note (rich paper-text); whether it lies exactly over the text (font, size, turn) needs an eye.
- [ ] Pages: pasted pictures and text land on the page; the unload warning set both ways (b652686) — needs you: Unload warning both ways is a browser beforeunload dialog; pasting pictures from the clipboard needs a human.

### 2026-11-15
- [ ] Paper: grips, snap points and the turning point as squircles, as everywhere (8bd376f) — needs you: 9 px marks on a page are too small at DPR 1 to tell squircle from square; review note written.
- [ ] PDF: every letter — design fonts embedded by glyph, a font of this computer for letters the built-in ones lack, € and quotes in WinAnsi (79fb2cf) — needs you: Needs a PDF viewer to see glyphs.
- [ ] Fixes from bug reports: one right-click menu in the view, the view cube turns around the selection, no list hover outlines on a page, shapes on a page stay flat; Tab through title block fields (f327f59) — needs you: Tab moves through the title block fields in the right panel. Not checked: one right-click menu, view cube turning around the selection, list hover outlines on a page, flat shapes on a page.
- [ ] Drawings: turning shown live, text size and colour shown while chosen, web-safe fonts in every list, sections along a group's axes, right-click page of the whole selection (d89838e) — needs you: Font lists use web-safe fonts and turning shows live. Not checked: text size and colour shown while chosen, sections along a group's axes, right-click page of the selection.
- [ ] Drawings: add a drawing to a page, drag drawings between pages, page settings under the drawing's, PDF/SVG/DXF on top of the Drawings tab (3d62fce) — needs you: Add a drawing to a page and page settings under the drawing's work. PDF/SVG/DXF are now at the bottom of the Drawings tab (later change). Dragging a drawing between pages did not work with Playwright dragTo; needs a hand check.

### 2026-11-14
- [ ] Ground grid a hair away from the camera: a face lying on the ground covers it (b2e3fa6) — needs you: Visual or camera-dependent (grid depth, section line views, turned-group camera, pick behind camera, hatch spacing on zoom); best judged by eye.
- [ ] Line views in a section: edges hidden behind other bodies stay hidden, contours follow the camera (f46572e) — needs you: Visual or camera-dependent (grid depth, section line views, turned-group camera, pick behind camera, hatch spacing on zoom); best judged by eye.
- [ ] Rotate: a turned group's view follows once the turn is kept, not while turning (d4ddc19) — needs you: Visual or camera-dependent (grid depth, section line views, turned-group camera, pick behind camera, hatch spacing on zoom); best judged by eye.
- [ ] Ortho picks start at the near plane: shapes drawn behind the camera can be clicked (f83d688) — needs you: Visual or camera-dependent (grid depth, section line views, turned-group camera, pick behind camera, hatch spacing on zoom); best judged by eye.
- [ ] Section hatching keeps its spacing on screen at any zoom: room-sized designs show it too (aa3eee8) — needs you: Visual or camera-dependent (grid depth, section line views, turned-group camera, pick behind camera, hatch spacing on zoom); best judged by eye.
- [ ] Rotate turns a whole sketch around any axis, whatever plane it was drawn on (10a8956) — needs you: Could not select a whole sketch from the harness: clicking its list row opens rename, and the next keys renamed it. Needs a hand check: R, then X, then 90 on a selected sketch.
- [ ] A shell or coat can no longer hang the app: its worker is stopped after 30 s (3b7c0a7) — not checked yet: No input found that keeps a shell/coat running past 30 s, and the 30 s limit (Kernel.stuckAfter) or the kernel cannot be reached from the page without a repo edit. Tried: Hasi.step biggest body round coat 1.3 (7 s, ok) and shell 0.4 (1 s); round coat 1.1 on all 80 ZOO bodies (4 s, one quick refusal); LIO v110mm.step coat round 2.5 / shell 1.5 (refused within ~10 s). The app kept building after each (a new box built). Unit test client.test covers the stop.
- [ ] Autosave asks for write permission with a click instead of failing (1a5b492) — needs you: Browser file write permission prompt.
- [ ] Bug report: + Screenshot puts the report aside until Cmd B; the design can be left out (193a39a) — needs you: Tab capture permission dialog.
- [ ] Bug report: + Screenshot hides the dialog before taking the tab (1628833) — needs you: Tab capture permission dialog.
- [ ] Background and photo sphere belong to the design (its view and renders); the last chosen one is what new designs start with (320c10a) — needs you: doc.background is part of the design state; 'new designs start with the last chosen one' not confirmed: no background choice found in Settings > 3D view to change it from the check

### 2026-11-13
- [ ] Live render: a changed Aspect restarts it with the scene kept (no new BVH) (a0576c7) — needs you: Live render Aspect restart (no new BVH) needs eyes on the live render
- [ ] Renders: a long glowing body lights from a row of lamps along it; the live render's frame shows while it waits and its picture sits in the middle (d634a92) — needs you: Glowing long body lamp row and live render frame placement need eyes on a render
- [ ] Paste in another tab brings tool bodies, source sketches and parameters along; a section's set axis can go back to its own line; cad.sphere_planes (27f08f3) — needs you: Paste into another tab needs a second tab and the clipboard; not checked
- [ ] Bug report: comment, screenshots, state, design and the last 50 things done, saved to bug-reports/ by the dev server (else a ZIP) (d355185) — needs you: Bug report would write into the repo's bug-reports/; not run (repo must stay untouched)
- [ ] Versions can be named: double-click a version, type, Enter; names kept in the file (versions.json) (226eb8b) — needs you: Naming versions needs a saved file with versions.json; not checked
- [ ] Plain message for a wall that does not fit; view switches in the command box; live render cut to the render's Aspect; T grows a sphere in three planes to a point (83b8ca5) — needs you: Plain wall message and view switches in the command box confirmed; live render Aspect cut and T sphere not checked
- [ ] Align origins preview turns in 200 ms; "Upright to group" switch keeps the drawing's Z up inside a turned group (ebaec00) — needs you: Align origins preview filmed (Z then X clicked); 'Upright to group' switch present at the view's top left; motion timing and the switch's effect need a person
- [ ] Save now: live render view from its first picture, running renders from their thumbnail (7101e78) — needs you: Save-now thumbnails from live/running renders need a render; not checked
- [ ] Opening: the bar stays, "…: drawing it", until the page draws smoothly again (a2232f4) — needs you: When the page "draws smoothly again" is a perception.
- [ ] Open takes files to import too: into a new, empty design (b1eebe1) — needs you: Open uses the OS file picker (showOpenFilePicker).
- [ ] Tooltips: titles, points, gaps, white keys and stressed words, axis colours (433b6a5) — needs you: Rich tooltip (Max stretch) renders title, gap, points and bold words; whether it looks right, and the white keys / axis colours, need a person

### 2026-11-12
- [ ] Bumps: a fractal rough surface, no seam on curved faces (3416ee3) — needs you: Fractal bump look needs eyes on a render of a curved face
- [ ] Drawers slide open and shut with easing (7a80c33) — needs you: Easing feel; clip of the Python terminal drawer opening and shutting attached.
- [ ] Size labels move off the view cube and the view's other controls (3321ea2) — needs you: Size labels keeping off the view cube: judge by eye while dragging a size

## Backlog

The list from before 2026-11-12 (by topic), to pick from.

Loose ends fixed 2026-11-08:

### New since 2026-11-07 17:00
- [ ] View top left, one under the other: breadcrumbs, the mode note (3 s), Section at sketch, 3D line; the floating panel at the top stays centred in the view whatever the column's width, and moves right just clear of it only where they would overlap (no room: below it), back to the centre when the mode note goes; nothing overlaps — needs you: Sketch mode shows breadcrumb 'Sketch: Sketch 1' with 'Section at sketch' under it, no overlap with the floating panel (shots h2/08, h9/06). The 3 s mode note and the panel moving clear/back are timing; needs a person.
- [ ] Front, Back, Look at face on an upright face, a turned view near level: bodies hide what is behind them (no edges or colours shining through), no flicker while the view cube turns — needs you: No-flicker while the view cube turns and nothing shining through in near-level turned views is a visual/timing judgement.
- [ ] Materials → Transparent: Wax, cream, a little see-through, a bit shiny, in the view and in a render; its picture made in the browser at first (no shipped one yet) — needs you: Chapter now named Translucent (not Transparent); Wax, cream is there with a teapot picture; in the view a cream box a little see-through. Shine and the render look need your eye.
- [ ] Materials → Specials: Amber light (as the sample's Glowing resin), LED white / green / red / orange: shiny in their colour, a faint glow lighting only what is within about 60 mm — needs you: Chapter renamed: Light sources (Lamp, Lamp amber, LED green/orange/red/white); Specials now holds grids. In the view the LEDs glow faintly, Lamp amber lights the back wall widely. Glow radius ~60 mm needs your eye.
- [ ] testdata/LIO test with lights.mmk: round edges still give their top / side guides while drawing — needs you: LIO test file gone; guides while drawing are visual.

Selection first, then the tool:

Groups, origins, view:

- [ ] Custom group origin picked in the view: orange axes where a click would put it, a face turns Z out of it; the contents stay where they are (also typed, also back to the parent's origin) — needs you: a look. Review note written.
- [ ] A group selected or entered: grid, origin axes and view cube follow its origin; the camera rolls to it smoothly — needs you: Earlier check: Turned group selected moves origin axes to the group, tilts the view cube and shows 'Upright to group'. The smooth camera roll is timing/feel.
- [ ] Sample "Turned group": inside it the view stands upright to it and orbits around its Z; cube sides, turn arrows and cube drags in its axes — needs you: Turned group selected: 'Upright to group' switch on, view cube tilted to the group. Orbit around its Z, cube sides/arrows/drags in its axes need a person (review note).
- [ ] Visual styles Shaded, Grey (dark neutral grey), Lines (each body hides only its own back edges), All lines; curved faces show their contours; lines 1.6 px — needs you: Styles now: Shaded, Grey, Important lines (each body hides own back edges), Visible lines (new), All lines; curved faces show contour lines (cylinders, ball). Grey tone and 1.6 px line weight need your eye.
- [ ] Group view and sketch view follow the visual style: grey in Grey, faint thin edges in Lines and All lines — needs you: Sketch view: grey in Grey, thin faint edges in Important lines (seen). Group view (Turned group selected): others grey/x-rayed in Grey; in Important lines the others look like normal black lines to me, not clearly faint.
- [ ] Ground grid follows the zoom (1-2-5, every 5th stronger, the lines through 0 a little stronger); on the Domed plate zoomed far in away from the orbit point it stays — needs you: Grid shots at 4 zooms (mm) and 3 (inch): steps change with zoom, axis lines visible; whether it is 1-2-5 with every 5th stronger is a visual call (review note). Domed plate far-zoom part not tried.
- [ ] Perspective zoomed right onto a small part: nothing cut off; orthographic on a big scene: nothing cut off — needs you: Nothing cut off in perspective close-up / ortho big scene is a visual judgement; my perspective switch did not take in the run, so no shot.

Settings:

- [ ] Zoom, pan and orbit speed sliders: 0.1 to 8, snap to 1 near it, a reset each; they work in every view and for sideways scrolling — needs you: Settings speed sliders: log scale from 0.1 to 8 (slider -1..0.903) with a reset icon each, confirmed. Snap near 1 and how they feel in every view / sideways scrolling need a person.

Left column:


Tools:

- [ ] Fillet or chamfer too big for some edges (Cut block, Frosted plate R 32): edges with room get the full size, the others as much as they take, held ones orange; Split off gives them their own step; no broken or outward rounding — needs you: Frosted plate R32 (all edges) builds in 3.8 s, one piece, no error; card: '12 edges held at 19.91, 1.96 mm, the most they take' in orange plus Split off. Cut block R15 builds, one piece. Whether the rounding looks right needs a person (review note).
- [ ] Entangle: two or more selected, the tool: attached at once, a green note; none selected: click them, Enter; anchor where they meet; joints named "Entanglement n"; the icon reads well — needs you: Confirmed: two boxes selected + Entangle: attached at once, status note 'Entangled: Body 1, Body 2 move as one', joint 'Entanglement 1' with its anchor at the shared face (10,0,10). Not tried: none selected -> click, Enter. 'The icon reads well' is taste.
- [ ] Box joint between plates at a slant: as many fingers as upright — needs you: Not built: counting box-joint fingers between slanted plates against upright ones needs the joint made and judged by eye; zoo Joint board A/B shot taken only (upright).
- [ ] Thread on a filleted body (Vertical edges, unbaked): builds quickly, no tiny dark fillets; a threaded cylinder cut by a ball builds — needs you: Thread (Modelled, M8) in a hole of a box with 3 mm vertical fillets, unbaked: built in ~12 s, one piece, no error, no dark fillet slivers seen. Threaded Ø10 cylinder cut by a ball: built in 6.6 s, one piece. Whether 12 s counts as quick is a person's call (review note).
- [ ] SVG and DXF import keep arcs and curves (a rounded rect, an ellipse, a spline); laser export keeps arcs (SVG arcs, DXF bulges), opens at true size in Illustrator / LightBurn — needs you: Opening the exports in Illustrator / LightBurn at true size needs other programs; the SVG/DXF import of arcs and the laser export were not checked here.
- [ ] Renders: Save to with the real folder picker and its permission prompts (tried headless only) — needs you: Real folder picker and permission prompts.

Only typechecked or tested at kernel level, or impossible for a test browser.

### Check these first: never run in a browser
- [ ] Drop a .py file on the view from the Finder: the terminal opens with it — needs you: Drag from Finder.
- [ ] Drop a folder on the view: the note says it is a folder and where to drop one — needs you: Drag a real folder from Finder.
- [ ] Versions: the clock-backwards button: list, click one shows it, Now back, Restore, Enter, Esc, undo after; a saved file with autosave gets a new one after 5 minutes — needs you: Passed (file with 2 versions opened): list Now/2 bodies/1 body; click one shows it (1 body), Now back (3), Esc closes back to now, Enter restores (1 body, note 'Restored the version of ... Undo brings the other back'), Undo -> 3; Restore button same. Open: 'a saved file with autosave gets a new one after 5 minutes' needs a real saved file (OS save picker) and a 5-minute wait
- [ ] A folder file named like an example: only the file shows — needs you: Needs a real folder with a file named like an example.
- [ ] STEP export of a curved body: real curves in another CAD — needs you: Needs another CAD program.
- [ ] Real keyboards: `$` on US, UK, DE and CH — needs you: Needs real keyboard layouts.
- [ ] Scripts: the real folder picker and a real folder in Finder; after a reload whether Chrome asks again (tested only with the browser's private folder) — needs you: Real folder picker, Finder and reload prompt.
- [ ] ⌘V with a file copied in Finder (a picture, an STL); a copied picture — needs you: Needs the Finder clipboard.
- [ ] Lamp with a section playing on a real graphics card; x-ray view (an object of a group active) playing — needs you: Real GPU smoothness.
- [ ] Violet handles readable in the light theme — needs you: Readability is a design judgement.
- [ ] Typed labels: no gap between what is typed and the grey rest; axis letter in colour; the caret sits right — needs you: No gap, axis letters coloured (L orange, W green). Doubtful: the zero-width caret covers the first grey letter ('$th|ck', the i hidden), and the inactive L label still shows a caret after Tab moved to W. Review note written.

### Line tool
- [ ] Arc icon: its line runs into the arc tangentially — needs you: Icon design judgement; crop of the four Line mode icons attached (arc is the 4th).
- [ ] All four mode icons read well — needs you: Icon design judgement; crop attached.

### Python terminal and scripts
- [ ] Columns 2:1; a window much narrower still works — needs you: The 2:1 columns were replaced by draggable panes (scripts list 220 px at first). At 820 px window width the terminal still runs scripts, but the whole app overflows to the right (scripts column at x=968, page scrolls) - judge whether that narrow is meant to work.
- [ ] First open: "Loading Python…", then "cad is ready"; offline after one load — needs you: Passed: first open printed "Loading Python…" then "Python 3.14.2 · cad is ready". Open: offline after one load needs the production build (public/sw.js is registered only when import.meta.env.PROD); the dev server checks cannot show it
- [ ] A folder with .py files and other files or sub-folders: only the .py files listed — needs you: Needs a real folder picked.
- [ ] Reload: same folder; if the browser asks: one click on "Open <name>" and they are back — needs you: Reload folder permission.
- [ ] Folder button: another folder; the list changes, the editor closes — needs you: Folder picker.
- [ ] Edit a .py in another editor, come back: the list and the open editor show it — needs you: Another editor and a real folder.
- [ ] Add and delete a .py in Finder, come back: the list follows — needs you: Finder and a real folder.
- [ ] Rename and delete in the app: the file in Finder changes — needs you: Check files in Finder.
- [ ] Cancel the folder picker: nothing changes — needs you: OS folder picker.
- [ ] Firefox or Safari: the list says it needs Chrome or Edge; the terminal itself works — needs you: Playwright's Firefox/WebKit builds here do not match its version (protocol errors), so not driven. Code: without showDirectoryPicker the list shows "Scripts are files in a folder on disk: this browser cannot open folders, Chrome and Edge can."
- [ ] Typing reaches the file a moment after it stops; reload, still there — needs you: Needs a real folder file.
- [ ] A picked .py file renames on disk too (Chromium with `move`; else the terminal says it cannot) — needs you: Picked file renaming on disk.
- [ ] Upload button: several .py at once, a taken name gets a number, the last opens — needs you: OS file picker (showOpenFilePicker).
- [ ] Drop .py files on the list: scripts, not an import or a design load; drop elsewhere still imports — needs you: Drop elsewhere: a .obj dropped on the view imported (body tetra). Drop of a .py on the list: no import, no design load, but a synthetic drop carries no file handles, so the app said "Drop .py files or a folder here.": whether real dropped .py files become scripts needs a real drag from Finder

### Speed
- [ ] Lamp: play a joint: fluid; Repeat on for a while — needs you: Smoothness of joint playback.
- [ ] Lamp with its section on: fluid; the caps and outlines follow the moving parts — needs you: Smoothness with section, real GPU.
- [ ] Lamp with the work plane: its green lines follow a body moving through it — needs you: No jointed lamp part crosses the Sign plane; the Wedge placed through it shows no clearly visible green crossing line in the screenshots (only the tinted plane). Review note written.
- [ ] After playing: snapping to where bodies cross works — needs you: Needs a hand: snapping to body/body crossings is only seen while drawing near the crossing after a joint played; not driven in automation. Code: crossEdges cache key includes body matrices.
- [ ] Autosave on: playing on Repeat writes nothing; a single play saves once after it stops — needs you: Autosave needs a real file handle.
- [ ] Big model: loading in lots, one redraw per lot; hover and selection outline stay quick — needs you: Loading speed and responsiveness perception.
- [ ] blowout.mmk: dragging a chamfer on the candle holder follows within a fraction of a second; the Info panel's numbers lose their ~ a moment after it stops — needs you: blowout.mmk is not in testdata.
- [ ] LIO test with lights.mmk (live render off): orbit fluid in Shaded, Lines and with Soft shadows, also with a second view open; that view stays as it was while the main one turns — needs you: LIO test with lights.mmk is not in testdata; orbit fluidity is a feel.
- [ ] LIO: a click selects at once; Esc and the next clicks have no hitch either — needs you: Hitch-free clicks: timing perception; LIO .mmk gone.
- [ ] Soft shadows on: turning the view keeps the shadows right (no flicker, no missing corners) — needs you: Shadow flicker during orbit needs eyes on motion.

### Angle control, panels, edge references
- [ ] Rotate, Cut Turn °, Work plane, Draft, Revolve, Pattern Angle and Turn: same orange arc and value at the part — needs you: Orange arc and value at the part seen for Rotate and Cut Turn °. Work plane, Draft, Revolve and Pattern Angle/Turn not driven: please compare those by eye.
- [ ] Turn button in those fields: pointer turns; click keeps, Esc puts back — needs you: Rotate and Cut: pointer turns the value, click keeps, Esc puts back (checked earlier). The Turn button in the other tools' fields not driven.
- [ ] Cut and Work plane: picking an axis starts turning at once — needs you: Cut: picking an axis (Set axis) starts turning at once with the pointer - checked. Work plane axis pick not driven.
- [ ] Shift, A / Shift A, Ctrl, digits and T work the same in all of them — needs you: Rotate: Shift steps, A / Shift A, Ctrl 0.01°, digits and T all work; Cut panel: T and digits work. The other tools (Work plane, Draft, Revolve, Pattern) not driven.
- [ ] Position and Rotation one aligned block; extrude card: Add / Cut buttons, aligned rows; link button — needs you: Position/Rotation block aligned. Extrude step opens as a floating panel: H, Back, Edit S, Unlink, ✓ - no Add/Cut buttons on a first extrusion. Layout is a look; review note written.

### Bug fixes from the last list
- [ ] ⌘V: a copied picture, copied file, copied objects: each does its own thing — needs you: OS clipboard with a copied picture and file.

### Images
- [ ] Drag selected sketch shapes: the move fields open and follow the drag, Enter moves, a slanted sketch's shapes stay in its plane — needs you: Not driven: dragging selected sketch shapes needs shape selection inside a sketch (and a sketch on a slanted plane); try by hand.
- [ ] ⌘V imports a picture at the pointer; images in nice renders — needs you: OS clipboard; render judgement.

### Views and layout
- [ ] Section view and Joint animation drawers: titles low, Section view open at first, remembered — needs you: Drawers as described at first start; remembered state not tried. Review note written.
- [ ] View borders drag in all directions; four views a 2 x 2 grid; saved per browser — needs you: Four views form a 2 x 2 grid; border dragging and keeping it per browser not tried. Review note written.
- [ ] View header: Ortho | Persp left, side, swap, close in the middle; read only note right, in italics — needs you: Header differs from the text: read only (italic) sits in the middle, swap/side/close at the right. Review note written.
- [ ] Left column: lists reach the edge, scrollbars clear of the eyes — needs you: Layout look. Review note written.
- [ ] Colour fields as pills, info box at the bottom of its column, hotkey buttons square — needs you: Layout look. Review note written.
- [ ] Photo spheres: built-in ones listed, reverse order, 70° height same in view and render — needs you: Built-ins listed; order and render match need eyes. Review note written.

### Drawing aids and small tools
- [ ] Tangent circle: dashed bisector, snaps like a guide, G keeps it; clicks not refused early — needs you: Not driven: the tangent circle's dashed bisector, its guide snap and G need a hand-drawn tangent circle.
- [ ] Draft: drag its body for the angle, angle snaps; off while Set axis picks; icon shows one side drafted — needs you: Not driven: Draft angle by dragging its body, its snapping and the Set axis pause need a hand; icon look too.
- [ ] Selected body in a group shows through the rest; sections only touch what they cut — needs you: X-ray seen: selecting a body of a group makes everything else see-through. Sections part not tried. Review note written.

### Materials, light, photo spheres
- [ ] Photo sphere: + adds one, Turn spins it, orbit follows, ortho and persp both right; render shows the same photo — needs you: Needs a panorama file and a render to compare. Review note written.

### Joints (J)
- [ ] Repeat: back and forth smoothly, no jump at the ends — needs you: Smoothness of Repeat.

### To object (T)
- [ ] Same icon and words on every To object button and in the pointer's note — needs you: Buttons are one shared toObjectButton (target icon, title 'T: to object · …'), the pull's size label has the same icon + T. The pointer's notes while aiming differ in wording per place: pull/draw 'Its distance goes into the size', panel fields 'To object: click, its value goes into the field', move fields 'Click a corner, edge or face to move to', section 'Click a corner, edge or face: the cut goes through it', joint 'The max points the moving part at it'. Whether that counts as 'same words' is yours to judge

### Export
- [ ] Export STEP: selected bodies (else all shown) as named, coloured parts; opens in another CAD tool — needs you: Save dialog and another CAD tool.

### Small things
- [ ] Sideways trackpad swipe does not go back in Chrome — needs you: style.css sets overscroll-behavior-x: none on html and body; the gesture needs a trackpad.

