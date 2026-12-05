import { displayText, fmt, inName, isPlain, negated, UNITS } from '../doc/expr';
import { getIn, paramLookup, paramName, resolve, setIn } from '../doc/resolve';
import { lookOf, setLook, STANDARD_SECTIONS } from '../doc/materials';
import { ex, newFinish, newId } from '../doc/sample';
import { originFrame, placedByOrigin, placementOf, turnOf } from '../doc/origins';
import { Matrix4, Vector3 } from 'three';
import { contents as inside, freed, groupCopiesOf, ownerOf, ownersOf, tree, whose, within, type Row } from '../doc/groups';
import { FIELDS, fieldOf, NO_CUT, PAPERS, PRESETS, parseScale, SCALES, scaleText, showsIn, titleBlockOf, titleBlocks, variables, withBlock, VIEW_NAMES, withShown, withValueOnward, frame, SCALE_BAR, backdropView } from '../doc/sheets';
import { shapesIn } from '../doc/shapegroups';
import { backdropCss } from '../viewer/sky';
import type { Body, BooleanOp, Dimension, Doc, EdgeRule, Expr, Feature, Group, Joint, LinePen, Material, PageImage, Paper, Profile, ExportKind, ExportTo, SectionMark, Sheet, SheetText, SheetView, TitleBlock, Unit, ViewCut, ViewDir } from '../doc/types';
import { PENS } from '../io/drawings';
import { DIM_STYLES, type DimStyle } from '../doc/dims';
import { arcOf, bounds, type Align, type DrawnProfile } from '../doc/profiles';
import type { ToolKind } from '../viewer/sketch';
import type { CappedEdge } from '../kernel/build';
import { axisHtml, sizeHtml } from './axes';
import { closeButton, deleteButton, icon, tool, type IconName } from './icons';
import { comboText, KEYS, keyName, keysOf, MAC, mod, pressed, role, send, toggles, withKeys, type Action } from './keys';
import type { Command } from './commandBox';
import { rocket } from './rocket';
import { askText } from './ask';
import { contextMenu, type MenuItem } from './menu';
import { runCommand } from '../api/commands';
import { measureWidth, textStyleBar, wordsField } from './textStyle';
import { restyled, type TextStyle } from '../doc/text';

/** On error notes (a click copies them: see main). */
export const COPY_TIP = 'Copy warning';

export interface UIContext {
  doc: Doc;
  selected: string[];
  exprErrors: Map<string, string>;
  kernelErrors: Map<string, { featureId: string; error: string }>;
  lostEdges: (body: string, feature: string) => number;
  /** A finish's edges held at the largest size they take (last build). */
  capped: (body: string, feature: string) => CappedEdge[];
  /** Gives a finish's held edges steps of their own (see main's `splitCapped`). */
  splitCapped(body: string, feature: string): void;
  terminal: { toggle(): void; open: boolean };
  /** Report a bug: the dialog, then the report saved. */
  reportBug(): void;
  /** The edges picked with Alt-click on `body`, as a finish takes them; null: none there. */
  pickedEdges(body: string): EdgeRule | null;
  title: string;
  dirty: boolean;
  status: string;
  /** What runs with no known end (files read, exports, checks): the top bar's loader, its tooltip a line each. */
  busy: string[];
  /** Selected shapes of the selected sketch. */
  shapes: string[];
  /** What is selected, counted ("2 Bodies"; none: ''): the footer's left end. */
  count: string;
  /** The active tool, as named in the toolbar (a shape kind, 'extrude', 'sketch', 'boolean', ...). */
  active: string | null;
  /** Replaces the hint bar text while a tool runs. */
  hint: string | null;
  autosave: boolean;
  /** The list of saved versions. */
  versions(): void;
  /** A refusal in the top bar, in red. */
  notify(message: string): void;
  /** Good news in the top bar, green as a tool's note. */
  cheer(message: string): void;
  statusError: boolean;
  /** The smallest step values move in (mm; Settings → General). */
  minStep: number;
  /** Measurements of the selection, for the info panel (null: nothing to measure). */
  info: { title: string; rows: [string, string, Measure?][]; note?: string } | null;
  /** Shows a measure of the selection in the view: one box side (axis 0 / 1 / 2) or its position ('at'); null: none. */
  showMeasure(what: Measure | null): void;
  /** A sketch shape's corner `i` (below 0: all) marked in the view (its R field hovered or typed in); null: none. */
  showCorner(path: string[] | null, i: number): void;
  /** What a length (an expression too) comes to, mm; null: it cannot be worked out. */
  lengthOf(x: Expr): number | null;
  /** Hovering a size field: that size drawn on its shape or body (see main's showSize); null: none. */
  showSize(keys: string[] | null, what?: 'w' | 'h' | 'd' | 'depth'): void;
  /** In sketch mode or while a group's objects are selected: bodies shown fully (their eye switched them back); the others are see-through. */
  solid: Set<string>;
  /** A group's objects selected: that group's contents (the rest fades); else null. */
  grouped: Set<string> | null;
  setSolid(ids: string[], on: boolean): void;
  paramValue(name: string): string;
  commit(doc: Doc): void;
  /** `live`: replaces the current undo step (scrubbing). */
  setValue(path: string[], value: unknown, live?: boolean): void;
  /** A finish's size, below 0 the other kind; `from`: the kind the field showed (a drag past 0 goes on into the other kind). */
  setFinishSize(path: string[], value: Expr, from: 'fillet' | 'chamfer', live: boolean): void;
  /** `how`: true toggles the object, 'range' selects from the last selected one in its list to it. */
  select(id: string | null, how?: Pick): void;
  /** A list row plainly clicked again while it alone is selected: deselects it (a waiting tool takes it instead) and says so. */
  deselectAgain(id: string, how: Pick): boolean;
  /** The step of the selected body selected (its faces lit, its row open in History); null: none. */
  selectedStep: string | null;
  /** Selects step `feature` of `body` (null: none). */
  selectStep(body: string, feature: string | null): void;
  /** Folds tool body `id` into its body's boolean step, or (false) lists it again; refused with a note when it cannot. */
  foldTool(id: string, fold: boolean): void;
  /** Folds every tool body of body `owner` that can fold. */
  foldAll(owner: string): void;
  /** Body `id`'s right-click menu at (x, y) (Fold, Unfold, Fold all), `first` on top; false: nothing to offer. */
  bodyMenu(id: string, x: number, y: number, first?: MenuItem[]): boolean;
  /** Sketch `id`'s right-click menu at (x, y): Export as SVG / DXF, `first` on top. */
  sketchMenu(id: string, x: number, y: number, first?: MenuItem[]): void;
  /** Custom section `i`'s turn axis shown in the view (null: none). */
  showSectionAxis(i: number | null): void;
  /** Shows `id`'s row in the left column: its tab, its groups open, scrolled to. */
  revealInList(id: string): void;
  /** Deletes step `feature` of `body` (a boolean's: a folded tool body goes with it, a listed one becomes free). */
  removeStep(body: string, feature: string): void;
  /** New sketch objects are drawn as construction lines or not, as the last object switched. */
  setDrawConstruction(on: boolean): void;
  /** Folded groups in the object list, and folded lists (`list:objects`, `list:sketches`, `list:params`). */
  folded: Set<string>;
  /** All bodies or all sketches hidden for now, their eyes kept. */
  hideAll: { objects: boolean; sketches: boolean };
  /** The sketch's breadcrumbs and the view's switches: at the edit bar's right end, before its ✓. */
  corner: HTMLElement;
  toggleHideAll(list: 'objects' | 'sketches'): void;
  toggleFold(group: string): void;
  /** Puts objects into a group (null: the top level). */
  moveInto(ids: string[], group: string | null): void;
  /** Groups the selection, or ungroups a selected group (nothing selected: waits for clicked objects). */
  groupTool(): void;
  /** M: the move fields for X, Y and Z (nothing selected: click what moves first). */
  moveTool(): void;
  /** Cut a body in two (see `cutTool` in main). */
  cutTool(): void;
  revolveTool(): void;
  sweepTool(): void;
  planeTool(): void;
  /** A new sketch on work plane `id`, opened. */
  drawOn(id: string): void;
  offsetTool(): void;
  /** Interference and clearance: the floating panel (again: closes). */
  clashTool(): void;
  /** The next click sets what custom section `i` turns around. */
  sectionAxis(i: number): void;
  /** Coat: a body (selected, or clicked next) made thicker all round. */
  coatTool(): void;
  /** Bake: the selected bodies (or the one clicked next) become one stored solid each. */
  bakeTool(): void;
  /** Origin: the selected body's or group's origin (or the body clicked next) picked in the view. */
  originTool(): void;
  mirrorTool(): void;
  patternTool(): void;
  threadTool(): void;
  rotateTool(): void;
  /** Scale the selection from a point (see `scaleTool` in main). */
  scaleTool(): void;
  /** Aligns the selected objects (bodies, groups as one, whole sketches) by their boxes; see `alignObjects` in main. */
  alignObjects(how: ObjectAlign): void;
  /** Hovering an align choice: what it would do, shown (null: back). */
  previewAlign(how: ObjectAlign | null): void;
  jointTool(): void;
  attachTool(): void;
  /** Lights a joint's moving objects (null: the selection again). */
  showJoint(joint: string | null): void;
  /** Lights a sketch's shapes in the view (hovered in the list; null: none). */
  lightSketch(id: string | null): void;
  /** An image hovered in the list: outlined orange in the view for the moment (null: none). */
  lightImage(id: string | null): void;
  /** Calibrating an image: two points clicked on it, their real distance typed. */
  calibrate(id: string): void;
  /** A work plane hovered in the list: orange in the view for the moment (null: none). */
  lightPlane(id: string | null): void;
  /** A finger joint's panel (either body's step). */
  editFingers(body: string, feature: string): void;
  /** Opens a work plane's panel. */
  editPlane(id: string): void;
  /** Measure: an edge's length or two points' distances (see main's measureTool). */
  measureTool(): void;
  /** Finger joint: bodies that overlap or touch cut into interlocking fingers, each pair that meets (see main's fingerJoint). */
  fingerJoint(): void;
  /** Outlines objects orange in the view, a temporary mark (hovered in the list; groups: their contents; null: none). */
  lightBodies(ids: string[] | null): void;
  /** One linked copy gets its own steps and leaves the others. */
  unlinkCopy(id: string): void;
  /**
   * To object for the value at `path`: the next click's value (in the display unit) is handed to `insert`, to go into
   * the field where the cursor is; false: that value has none.
   */
  reach(path: string[], insert: (text: string) => void): boolean;
  /** Hands joint `joint`'s role of `from` (what stays, or one that moves) to `to`. */
  moveJointEnd(joint: string, from: string, to: string): void;
  /** A joint's edit panel (the one it was made in). */
  editJoint(joint: string): void;
  /** A group's origin as `next` has it (its fields, or Parent's origin), its contents staying where they are; `live`: a scrub's step. */
  moveOrigin(group: string, next: Doc, live?: boolean): void;
  /** Picks a group's origin in the view (a face: Z out of it), its contents staying where they are. */
  pickOrigin(group: string): void;
  /** Body `id`'s overlay laid by its middle and turn picked in the view (a live preview meanwhile). */
  placeSurface(id: string): void;
  /** Body `id`'s overlay turned a quarter around its middle. */
  spinSurface(id: string): void;
  /** Align origins for the group and those inside it (see main's `alignOriginsPanel`). */
  alignOrigins(group: string): void;
  /** An attach ends: its objects move on their own. */
  breakAttach(joint: string): void;
  /** Asks, then deletes joint `joint`. */
  deleteJoint(joint: string): void;
  /** A joint's range in words: `0–110°`, `0–35 mm`. */
  jointRange(joint: Joint): string;
  loftTool(): void;
  /** Bulge: a face or closed sketch shapes domed (see main's bulgeTool). */
  bulgeTool(): void;
  /** Project (sketch mode): bodies' faces, edges and points clicked become shapes in the sketch. */
  projectTool(): void;
  /** Draft: a flat face turned about its hinge (see main's draftTool). */
  draftTool(): void;
  /** Opens a step's floating panel (its tool's), `body` the one shown (a linked copy: not its source). */
  editStep(body: string, feature: string): void;
  /** Whether a group is selected (the group tool then ungroups). */
  groupSelected: boolean;
  /** Moves objects before or after another one (into its group), or into a group. */
  arrange(ids: string[], target: string | null, where: 'before' | 'after' | 'into'): void;
  /** The body shown alone (its eye was ⌘ / Ctrl-clicked), if any. */
  isolated: string | null;
  /** Shows only this body or group; again (or for the one shown alone) shows what was shown before. */
  isolate(id: string): void;
  /** Shows a body, or all bodies with a material, in a colour without changing the document (while the colour picker is open). */
  previewColor(id: string, color: string): void;
  /** Sets the material of bodies and groups (none: their group's, else their own colour). */
  setMaterialOf(ids: string[], material: string | undefined): void;
  /** The materials dialog; `fresh`: the selection gets a new material of the file first. */
  openMaterials(fresh?: boolean): void;
  startTool(kind: ToolKind): void;
  /** Drawing tool `kind`'s modes, the one in use marked (none: it has none). */
  drawModes(kind: ToolKind): { id: string; name: string; on: boolean }[];
  /** Drawing tool `kind`'s switches while it runs (3D line), for its mode row. */
  drawOptions(kind: ToolKind): HTMLElement[];
  /** Drawing tool `kind` (started if it is not on) in mode `id`. */
  pickDrawMode(kind: ToolKind, id: string): void;
  /** Drawing mode `id` of `kind` described while its button is hovered. */
  hoverDrawMode(kind: ToolKind, id: string): void;
  /** Pulls the selected shapes (or all) of the selected sketch. */
  extrude(): void;
  /** The sketch in sketch mode. */
  sketching: string | null;
  /** Pick a plane for a new sketch, enter sketch mode on a sketch, leave it, stop the sketch tool. */
  newSketch(): void;
  /** Sketch mode on the sketch (selected), looking at its plane. */
  editSketch(sketch: string): void;
  exitSketch(): void;
  stopTool(): void;
  pickShape(sketch: string, shape: string, how: Pick): void;
  /** Shapes of a sketch group picked together (a sub-group's row); `how` as for one shape. */
  pickShapes(sketch: string, ids: string[], how: Pick): void;
  /** Turns the camera to look straight at a sketch. */
  lookAt(sketch: string): void;
  /** Lines up (or spaces evenly) the selected shapes of the selected sketch. */
  align(how: Align): void;
  /** Joins, cuts or intersects the selected bodies: the first keeps the result. */
  boolean(op: BooleanOp): void;
  toggleAutosave(): void;
  toggleTheme(): void;
  /** Imports a mesh file (OBJ) as a body. */
  importFile(): void;
  /** Downloads STL files (3D print) or SVG outlines (laser) of the selected (else shown) bodies. */
  exportPrint(): void;
  exportLaser(): void;
  exportUnwrap(): void;
  exportDialog(): void;
  /**
   * The Drawings workspace (src/ui/drawings.ts): the open page (null: the model shown), the drawings and texts selected
   * on it, its button, and what the Drawings tab and its panels do.
   */
  /** Panel `el` placed at the top of the view, as a tool's (see `atTop` in main.ts). */
  placeTop(el: HTMLElement): void;
  drawings: {
    open: string | null;
    /** The reference diamond of what is selected on the page (-1, 0, 1 per axis). */
    paperRef: [number, number];
    /** The box round what is selected on the page (paper mm: x0, y0, x1, y1); null: nothing. */
    selectionBox(): [number, number, number, number] | null;
    /** Which sizes the selection can be set to: one drawing's or picture's both, one text's width (it wraps). */
    sizable: ('w' | 'h')[];
    /** The selection placed (X / Y of the reference point) or sized (width / height, its shape kept). */
    setBox(field: 'x' | 'y' | 'w' | 'h', value: number, live: boolean): void;
    /** Drawing mode on (a page open, or none yet). */
    active: boolean;
    chosen: string[];
    toggle(): void;
    add(): void;
    /** A new empty page, opened. */
    addEmpty(): void;
    pick(sheet: string, view: string | null, how?: Pick): void;
    /** Drawing `id` held where and as big as it is (see `keepFrame` in drawings.ts). */
    keepFrame(id: string): { mid?: SheetView['mid']; crop?: SheetView['crop'] };
    /** Drawings `ids` (on any page) hidden (`hide`) or shown again. */
    hideViews(ids: string[], hide: boolean): void;
    /** The text typed in place on the open page (its id); null: none. */
    typing: string | null;
    /** Page `sheet` opened (if it was not) with `ids` selected on it. */
    choose(sheet: string, ids: string[]): void;
    lock(ids: string[], on: boolean): void;
    removeViews(ids: string[]): void;
    remove(sheet: string): void;
    exportAs(format: 'pdf' | 'svg' | 'dxf'): void;
    addView(sheet: string): void;
    moveViews(ids: string[], to: string): void;
    /** The drawings the section and joint drawers set (the selected ones, else all on the page), and setting their section. */
    targets(): SheetView[];
    setCut(fn: (c: ViewCut) => ViewCut): void;
    /** The pages selected in the Drawings tab; the title block editor opened on title block `id`. */
    pages: string[];
    /** The Text tool: on (the next click on the paper places a text), and switching it. */
    placing: boolean;
    placeText(): void;
    /** The Detail tool: on (the circle tool's circles make a detail view), and switching it on. */
    detailing: boolean;
    detailTool(): void;
    /** The Break tool: on (a drag across a drawing cuts a band out of it), and switching it. */
    breaking: boolean;
    breakTool(): void;
    /** The Dimension tool's mode (null: off), switching it (on, then the next mode), and dimensions changed. */
    dimMode: 'linear' | 'chain' | 'cumulative' | 'angle' | null;
    dimTool(): void;
    setDims(ids: string[], fn: (d: Dimension) => Dimension): void;
    /** The selected drawings' automatic dimensions added again (width, height, holes), those each lacks. */
    autoDimensions(ids: string[]): void;
    /** The selected drawings' dimensions removed, all of them. */
    removeDimensions(ids: string[]): void;
    /** Texts `ids` shown in look `patch` at once (null: as they are), while it is being chosen. */
    previewTexts(ids: string[], patch: Partial<TextStyle> | null): void;
    editBlock(id: string): void;
    /** The title block edited on its own page (its id), else null. */
    editingBlock: string | null;
    /** Title block `id` kept as the one new pages and designs get (this browser). */
    rememberBlock(id: string): void;
    /** This computer's dimension style and decimals (Settings). */
    defaults: { dimStyle: DimStyle; decimals: number };
  };
  /** Snapshot: downloads the view as a PNG (and keeps it in the renders). */
  renderImage(): void;
  openSettings(): void;
  /** Settings at the light of renders. */
  openRenderLight(): void;
  /** Nice renders: the panel (open: it replaces the right column), this session's jobs, and what can be done. */
  renders: {
    open: boolean;
    jobs: Map<string, RenderJob>;
    toggle(): void;
    /** Renders the view now (a thumbnail at once, the picture when its turn comes). */
    shoot(): void;
    again(id: string): void;
    cancel(id: string): void;
    /** A running render's picture as far as it got, kept as a result; it goes on rendering. */
    saveNow(id: string): void;
    download(id: string): void;
    useView(id: string): void;
    /** Its versions in a gallery. */
    versions(id: string): void;
  };
  /** Where files of `kind` are saved (none: Downloads), whether writing there failed, whether this browser can pick folders, whether the document has a file next to which to save, its folder's name. */
  exportFolder(kind: ExportKind): { to: { kind: ExportTo; name: string } | null; lost: boolean; can: boolean; saved: boolean; folder: string };
  /** Save files of `kind` there from now on; `pick`: pick another folder. */
  pickExportFolder(kind: ExportKind, to: ExportTo, pick?: boolean): void;
  /** Reference point of a shape's fields (-1, 0, 1 per own axis): X / Y measure it, sizes and turns keep it. */
  shapeRef(shape: string): [number, number];
  setShapeRef(shape: string, ref: [number, number]): void;
  /** The shape's width and height change together. */
  linkSize(shape: string): boolean;
  toggleLinkSize(shape: string): void;
  /** The shape at `path`: its reference point and own size (mm); `centred`: the reference point is its stored centre. */
  measure(path: string[]): { x: number; y: number; w: number; h: number; centred: boolean };
  transformShape(path: string[], field: ShapeField, value: Expr, live: boolean): void;
  /** Sets a size of side `side` of the line or polygon at `path`: its length, angle or an arc's diameter. */
  setSide(path: string[], side: number, key: 'l' | 'deg' | 'd', value: Expr, live: boolean): void;
  duplicate(): void;
  remove(): void;
  newDoc(): void;
  open(): void;
  save(): void;
  saveAs(): void;
  /** Designs opened or saved lately, newest first; null: this browser cannot open them again. */
  recent: { name: string; at: number; open(): void }[] | null;
  clearRecent(): void;
  undo(): void;
  redo(): void;
}

const $ = (id: string) => document.getElementById(id)!;

export type Pick = boolean | 'range';
/** What an info row shows in the view while hovered: a box side along an axis, or the position. */
export type Measure = 0 | 1 | 2 | 'at';

/** A nice render in this session: waiting, rendering (on `canvas`, `done` 0..1), done (`image`, `url`) or failed. */
export interface RenderJob {
  state: 'waiting' | 'rendering' | 'done' | 'failed';
  done: number;
  canvas?: HTMLCanvasElement;
  image?: Blob;
  url?: string;
  error?: string;
  cancel?: boolean;
  /** Rendered again: saves itself when done. */
  again?: boolean;
  /** Queued since the queue was last empty (counts toward "k/n images"). */
  batch?: boolean;
}
export type ShapeField = 'x' | 'y' | 'w' | 'h' | 'd' | 'rot';

/** A list click as in file lists: Shift a range, ⌘ / Ctrl toggles. Ctrl-click on macOS (a context menu click) toggles too. */
/** The last eye clicked (its list and row) and what it switched to: a Shift-click on another eye applies that to the rows between. */
let lastEye: { list: 'objects' | 'sketches' | 'solid'; id: string; on: boolean } | null = null;

/** The list row whose name is edited in place (its id). */
let renaming: string | null = null;

/**
 * The left column's tabs: Objects (bodies, groups, a body's own sketches under it), Aids (every sketch, work planes,
 * images), Parameters, Drawings (pages, their drawings under them).
 */
export type LeftTab = 'objects' | 'aids' | 'params' | 'drawings';
const LEFT_TABS: [LeftTab, string, IconName][] = [
  ['objects', 'Objects', 'body'],
  ['aids', 'Aids', 'sketch'],
  ['params', 'Parameters', 'param'],
  ['drawings', 'Drawings', 'drawing'],
];
/** The open one (remembered in this browser; Drawings only in drawing mode, see `pagesTab`) and each one's filter text. */
let leftTab: LeftTab = LEFT_TABS.find(([t]) => t !== 'drawings' && t === localStorage.getItem('makermaker.leftTab'))?.[0] ?? 'objects';
const filters: Record<LeftTab, string> = { objects: '', aids: '', params: '', drawings: '' };
/** The Drawings tab's export format (remembered in this browser). */
type PageFormat = 'pdf' | 'dxf' | 'svg';
let pageFormat: PageFormat = (['pdf', 'dxf', 'svg'] as const).find((f) => f === localStorage.getItem('makermaker.pageFormat')) ?? 'pdf';

/** Opens tab `tab` of the left column (shown at the next render). */
export function showTab(tab: LeftTab) {
  leftTab = tab;
  beforeDollar = null;
  localStorage.setItem('makermaker.leftTab', tab);
}

/** The tab open before drawing mode: back to it after. */
let beforePages: LeftTab = 'objects';
/** Drawing mode entered (`on`): the Drawings tab shows and opens; left: it goes, the tab open before opens again. */
export function pagesTab(on: boolean) {
  if (on && leftTab !== 'drawings') (beforePages = leftTab), showTab('drawings');
  else if (!on && leftTab === 'drawings') showTab(beforePages);
}

/** The tab open before a `$` typed in a field showed Parameters (null: none shown so): back to it when no such field has the focus. */
let beforeDollar: LeftTab | null = null;
const dollarField = (el: EventTarget | null) => (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) && el.value.includes('$') && !el.closest('#left');
const showLeft = (tab: LeftTab) => {
  leftTab = tab;
  leftBuilt = null;
  if (latest) $('left').replaceChildren(...left(latest));
  paintPair();
};
document.addEventListener('input', (e) => {
  if (beforeDollar || leftTab === 'params' || !dollarField(e.target)) return;
  beforeDollar = leftTab;
  showLeft('params');
});
// checked after the focus settled: a render puts it into the field's new copy; into the list: Parameters stays
document.addEventListener('focusout', () =>
  setTimeout(() => {
    if (!beforeDollar || dollarField(document.activeElement)) return;
    const back = beforeDollar;
    beforeDollar = null;
    if (!document.activeElement?.closest('#left')) showLeft(back);
  }),
);

/** The tab that lists `id`: a body or group Objects; a body's sketch Objects unless Aids is open; a free sketch, work plane or image Aids; else null. */
export function tabOf(doc: Doc, id: string): LeftTab | null {
  if (doc.bodies.some((b) => b.id === id) || doc.groups.some((g) => g.id === id)) return 'objects';
  if (doc.sketches.some((s) => s.id === id)) return ownerOf(doc, id) && leftTab !== 'aids' ? 'objects' : 'aids';
  return doc.planes.some((w) => w.id === id) || doc.images.some((im) => im.id === id) ? 'aids' : null;
}

let pairOut = 0;
let pairLit: ((id: string) => string | null) | null = null;
/** Paints the lit pair on the list rows (again after a redraw). */
function paintPair() {
  for (const r of document.querySelectorAll<HTMLElement>('#left .listed[data-id]')) {
    r.classList.remove('bool-tool', 'bool-target', 'joint-static', 'joint-moving');
    const c = pairLit?.(r.dataset.id!);
    if (c) r.classList.add(c);
  }
}
/** List rows lit as a pair (a boolean's sides, a joint's ends; `classOf` a row's class); null: out a second later, unless another pair lights first. */
function lightPair(classOf: typeof pairLit) {
  clearTimeout(pairOut);
  if (classOf) (pairLit = classOf), paintPair();
  else pairOut = window.setTimeout(() => ((pairLit = null), paintPair()), 1000);
}

/** A list row's button; while its name is edited, a plain box (an input cannot sit in a button). */
function listItem(id: string, className: string, pick: (how: Pick) => void, ...children: (Node | string)[]) {
  if (renaming === id) return h('div', { className }, ...children);
  const el = h('button', {
    className,
    onclick: (e) => {
      const how = role(e, 'add') ? 'range' : role(e, 'addOne');
      // its name clicked to rename it (see `nameOf`): it stays selected, its field shows
      if (!how && renaming === id) return renderUI(latest!);
      // a plain click on a search result: the search goes, the row shows in the whole list
      const found = !how && !!filters[leftTab];
      if (found) filters[leftTab] = '';
      pick(how);
      if (found) revealOf?.(id);
    },
    // right-click: a body's or sketch's menu if it has one; Ctrl-click (macOS sends it as a right-click) toggles as ⌘-click does
    oncontextmenu: (e) => (e.preventDefault(), (!e.ctrlKey && menuOf?.(id, e.clientX, e.clientY)) || pick(true)),
  }, ...children);
  el.dataset.id = id; // the view lights it (see `onHover` in main)
  return el;
}

function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  props: Partial<HTMLElementTagNameMap[K]> = {},
  ...children: (Node | string)[]
): HTMLElementTagNameMap[K] {
  const el = Object.assign(document.createElement(tag), props);
  el.append(...children);
  return el;
}

/** Set while panels are rebuilt, so blur from removed inputs does not commit. */
let rendering = false;

/**
 * A press that takes the focus from a field holds rebuilding the panels until it ends: the field saves on blur, and a
 * rebuild in between would replace the button under the pointer, so the click would not count.
 */
let holding = false;
/** The rebuild held back (a rebuild by the click itself makes it unneeded). */
let waiting: UIContext | null = null;
addEventListener('pointerdown', (e) => (holding = (e.target as HTMLElement).matches?.('input[type=range]') || (document.activeElement instanceof HTMLInputElement && e.target !== document.activeElement)), { capture: true });
const release = () => {
  if (!holding) return;
  holding = false;
  setTimeout(() => waiting && renderUI(waiting)); // after the click
};
addEventListener('pointerup', release, { capture: true });
addEventListener('pointercancel', release, { capture: true });

/** A dropdown pressed open: rebuilding (a build finishing meanwhile) would replace it and close it under the pointer. */
let choosing = false;
const chosen = () => {
  if (!choosing) return;
  choosing = false;
  setTimeout(() => waiting && renderUI(waiting)); // after its own change
};
// open until something is chosen, it loses the focus, or the next press elsewhere
addEventListener('pointerdown', (e) => ((e.target as Element).closest?.('select') ? (choosing = true) : chosen()), { capture: true });
addEventListener('change', (e) => (e.target as Element).matches?.('select') && chosen(), { capture: true });
addEventListener('focusout', (e) => (e.target as Element).matches?.('select') && chosen(), { capture: true });

/** What has a name Rename… changes: bodies, groups, sketches, work planes, images, pages, drawings (theirs: from what they show). */
const named = (doc: Doc) => [...doc.bodies, ...doc.groups, ...doc.sketches, ...doc.planes, ...doc.images, ...(doc.sheets ?? []), ...(doc.sheets ?? []).flatMap((s) => s.views.map((v) => ({ id: v.id, name: viewName(doc, v) })))];

/**
 * Row `id`'s Rename…: with more selected along (pages: more open), a dialog gives them all one name, counting on in list
 * order (see `inSeries`); alone, its name field opens in place.
 */
function renameItem(ctx: UIContext, id: string): MenuItem {
  const chosen = ctx.drawings.pages.includes(id) ? ctx.drawings.pages : ctx.drawings.chosen.includes(id) ? ctx.drawings.chosen : ctx.selected;
  if (!chosen.includes(id) || chosen.length < 2) return { label: 'Rename…', title: 'Edit its name in place (Enter saves it)', run: () => ((renaming = id), renderUI(latest!)) };
  const names = new Map(named(ctx.doc).map((o) => [o.id, o.name]));
  // rows shown top to bottom, then the rest of the selection
  const shown = [...document.querySelectorAll<HTMLElement>('#left .listed[data-id], #left .item[data-id]')].map((r) => r.dataset.id!);
  const ids = [...new Set([...shown.filter((r) => chosen.includes(r)), ...chosen])].filter((r) => names.has(r));
  return {
    label: 'Rename…',
    title: `Give all ${ids.length} one name (one ending in a number or a single letter counts on, top to bottom)`,
    run: async () => {
      const name = (await askText(`Rename ${ids.length}`, 'All get this name. One ending in a number or a single letter after a space counts on, top to bottom: Leg 1, Leg 2 …; Side A, Side B …', names.get(ids[0])!, 'Rename'))?.trim();
      if (name) latest!.commit(runCommand(latest!.doc, 'rename', { ids, name }).doc);
    },
  };
}

/** Rebuilds all panels, keeping focus and unsaved typing in the active field. */
/** The right-click menu list rows open (set with each render); false: none. */
let menuOf: ((id: string, x: number, y: number) => boolean) | null = null;
let revealOf: UIContext['revealInList'] | null = null;
/** What the left list was last built from (null: rebuilt at the next render). */
let leftBuilt: { doc: Doc; key: string } | null = null;

/** The floating panel over a page (see `drawingsPanel`). */
const pageFloat = Object.assign(document.createElement('div'), { className: 'axis-move page-float' });
// pressed anywhere but in a field, the text typed in place keeps its focus (and its letters their selection)
pageFloat.addEventListener('mousedown', (e) => !(e.target as Element).closest('input:not([type=color]), select, textarea') && e.preventDefault());

export function renderUI(ctx: UIContext) {
  if (holding || choosing) return void (waiting = ctx);
  waiting = null;
  latest = ctx;
  menuOf = (id, x, y) => {
    if (!named(ctx.doc).some((o) => o.id === id)) return false;
    const first = [renameItem(ctx, id)];
    if (ctx.doc.sketches.some((s) => s.id === id)) ctx.sketchMenu(id, x, y, first);
    else if (![...ctx.doc.bodies, ...ctx.doc.groups].some((o) => o.id === id) || !ctx.bodyMenu(id, x, y, first)) contextMenu(x, y, first);
    return true;
  };
  revealOf = ctx.revealInList;
  const active = document.activeElement as HTMLInputElement | null;
  const path = active?.dataset?.path ?? (renaming ? `list.${renaming}` : undefined); // a name just clicked gets the focus
  const typing = active?.dataset.dirty ? { value: active.value, from: active.selectionStart, to: active.selectionEnd } : null;
  // a button reached by Tab: the same one gets the focus back, so the next Tab goes on from there
  const tabbed = !path && active?.matches(':focus-visible:not(input, textarea)') ? { tag: active.tagName, title: active.title, text: active.textContent } : null;
  rendering = true;
  $('topbar').replaceChildren(...topbar(ctx));
  $('toolbar').replaceChildren(...toolbar(ctx));
  $('editbar').replaceChildren(...editbar(ctx));
  // right-aligned at its end: the crumbs and switches, then the ✓
  $('editbar').insertBefore(ctx.corner, $('editbar').querySelector('.tool.ok'));
  $('custom-sections').replaceChildren(...customSections(ctx));
  // the left list is rebuilt only when what it shows changed (a big assembly lists hundreds of rows): a new selection
  // alone is marked on its rows; Parameters, Drawings and a name being edited always rebuild
  const key = leftTab === 'params' || leftTab === 'drawings' || renaming ? null : JSON.stringify([leftTab, ctx.drawings.active, filters[leftTab], [...ctx.folded], ctx.hideAll, ctx.isolated, ctx.sketching, ctx.grouped && [...ctx.grouped], [...ctx.solid]]);
  if (key === null || ctx.doc !== leftBuilt?.doc || key !== leftBuilt.key) {
    // each list scrolls on its own: where it was stays across the rebuild
    const scrolled = new Map([...$('left').querySelectorAll<HTMLElement>('.list-body')].map((b) => [b.dataset.list, b.scrollTop]));
    $('left').replaceChildren(...left(ctx));
    for (const b of $('left').querySelectorAll<HTMLElement>('.list-body')) b.scrollTop = scrolled.get(b.dataset.list) ?? 0;
    leftBuilt = key === null ? null : { doc: ctx.doc, key };
  } else {
    const on = new Set(ctx.selected);
    for (const el of $('left').querySelectorAll<HTMLElement>('.item[data-id]')) el.classList.toggle('selected', on.has(el.dataset.id!) || el.dataset.id === ctx.sketching);
  }
  paintPair();
  $('right').replaceChildren(...right(ctx));
  // on a page: the floating panel of what is selected (or of a text typed in place)
  const floating = ctx.drawings.open ? drawingsPanel(ctx, 'float') : [];
  if (floating.length) {
    pageFloat.replaceChildren(...floating);
    if (!pageFloat.isConnected) document.body.append(pageFloat);
    ctx.placeTop(pageFloat);
  } else pageFloat.remove();
  // the footer: the hints for what is selected (`base`: a running tool's own keys stand there meanwhile, see main's showHint)
  $('hint-count').textContent = ctx.count;
  const foot = $('hint-text');
  foot.dataset.base = axisHtml(withKeys(ctx.hint ?? (ctx.sketching ? sketchHint() : hint(ctx.selected.length, ctx.shapes.length)))).replace(/\[(.+?)\]/g, '<kbd>$1</kbd>');
  foot.innerHTML = foot.dataset.base;
  rendering = false;
  if (tabbed && !active!.isConnected) [...document.querySelectorAll<HTMLElement>(tabbed.tag)].find((b) => b.title === tabbed.title && b.textContent === tabbed.text)?.focus();
  const el = path && document.querySelector<HTMLInputElement>(`:is(input, textarea)[data-path="${CSS.escape(path)}"]`);
  if (!el) return;
  el.focus();
  if (!typing) return el.select();
  el.value = typing.value;
  el.dataset.dirty = '1';
  el.setSelectionRange(typing.from, typing.to);
}

/** Text input that commits on Enter (which leaves it) or blur and reverts on Escape. */
function input(path: string, shown: string, apply: (text: string) => void, error?: string, empty = false) {
  const el = h('input', { value: shown, spellcheck: false });
  el.dataset.path = path;
  if (error) {
    el.classList.add('invalid');
    el.title = error;
  }
  const commit = () => {
    if (rendering) return;
    delete el.dataset.dirty;
    const text = el.value.trim();
    if ((text || empty) && text !== shown) apply(text);
    else el.value = shown;
  };
  el.oninput = () => (el.dataset.dirty = '1');
  // left by Tab: kept once the focus is in the next field (the rebuild then gives it back there)
  el.onblur = () => !rendering && setTimeout(commit);
  el.onkeydown = (e) => {
    if (pressed(e, 'confirm')) el.blur(); // kept on blur
    else if (pressed(e, 'cancel')) {
      el.value = shown;
      el.blur();
    }
  };
  return el;
}

/**
 * Expression input for the value at `path`; dragging the label of a number scrubs it (Shift: ×10, Ctrl: the minimum step). `own`: a value
 * that is not stored as it is shown (path only names the field), with its setter and error; `perPx`: its scrub step.
 */
function exprField(ctx: UIContext, path: string, label: string, raw = false, own?: { value: Expr; set: (x: Expr, live: boolean) => void; error?: string }, perPx?: number) {
  const keys = path.split('.');
  const x = own?.value ?? (getIn(ctx.doc, keys) as Expr);
  const set = own?.set ?? ((v: Expr, live: boolean) => ctx.setValue(keys, v, live));
  const u = ctx.doc.units;
  const shown = raw ? x.e : displayText(x, u);
  const el = input(path, shown, (e) => set({ e, u }, false), own ? own.error : ctx.exprErrors.get(path));
  el.dataset.complete = ''; // parameter names
  if (!el.title && !isPlain(x.e) && x.u !== u) el.title = `plain numbers in ${x.u}`;
  // T (To object): the clicked point's value goes in where the cursor is, to calculate on with it; Enter keeps it
  el.addEventListener('keydown', (e) => {
    if (!wantsT(e, el)) return;
    const reaching = ctx.reach(keys, (text) => {
      const field = document.querySelector<HTMLInputElement>(`input[data-path="${CSS.escape(path)}"]`) ?? el;
      field.focus();
      field.setRangeText(text, field.selectionStart ?? field.value.length, field.selectionEnd ?? field.value.length, 'end');
    });
    if (reaching) e.preventDefault();
  });
  const name = h('span', { innerHTML: sizeHtml(label) });
  scrub(name, el, () => shown, u, ctx.minStep, (e, live) => set({ e, u }, live), () => {
    // the field may be rebuilt meanwhile: the one there now
    const field = document.querySelector<HTMLInputElement>(`input[data-path="${CSS.escape(path)}"]`);
    field?.focus();
    field?.select();
  }, false, undefined, perPx);
  return h('label', { className: 'field' }, name, el);
}

/**
 * Scrubbing (as in incase): dragging `label`, or the `field` while it is not focused, sideways changes its number (a
 * plain one, or with a unit, `text()` at the press; else nothing) by a step per px for its unit (Shift ×10, Ctrl
 * `minStep` mm), handing each new text to `set` (`live` after the first); a press on the field without dragging calls
 * `click` (to edit it); `whole`: whole numbers, one per `wholePx` (Shift: ten); `perPx`: its own step per px. The pointer hides and is not stopped by
 * the screen edge meanwhile.
 */
export function scrub(label: HTMLElement, field: HTMLInputElement, text: () => string, u: Unit, minStep: number, set: (text: string, live: boolean) => void, click: () => void, whole = false, wholePx = 8, perPx?: number) {
  // a number with an optional unit (`12`, `4mm`) keeps its unit while scrubbed; an expression is not scrubbed
  const number = (shown: string) => {
    const num = /^\s*([-+]?(?:\d+\.?\d*|\.\d+))\s*([a-z]*)\s*$/i.exec(shown);
    return num && (!num[2] || num[2] in UNITS) ? num : null;
  };
  const press = (e: PointerEvent, threshold: number, onClick: () => void) => {
    const shown = text();
    const num = number(shown);
    if (!num) return; // the field takes the press as usual
    const unit = (num[2] || u) as Unit;
    e.preventDefault();
    const step = perPx ?? { mm: 0.5, cm: 0.05, m: 0.0005, in: 0.02, ft: 0.002 }[unit]; // per px, as in incase
    const base = parseFloat(num[1]);
    let travel: number | null = null; // px moved since scrubbing began
    let last = shown;
    // on window: the panels are rebuilt while scrubbing
    const move = (m: PointerEvent) => {
      if (travel === null) {
        if (Math.abs(m.clientX - e.clientX) <= threshold) return;
        travel = 0;
        document.body.classList.add('scrubbing');
        // the pointer hides and the screen edge no longer stops it (on body: the field is rebuilt meanwhile)
        Promise.resolve(document.body.requestPointerLock()).catch(() => {});
      } else travel += m.movementX;
      // per px: Shift ten times more, Ctrl the minimum step (Settings → General)
      const per = role(m, 'precise') ? minStep / UNITS[unit] : role(m, 'constrain') ? step * 10 : step;
      const next = whole ? String(Math.round(base + Math.trunc(travel / wholePx) * (role(m, 'constrain') ? 10 : 1))) : fmt(base + Math.round(travel) * per) + num[2];
      if (next === last) return;
      set(next, last !== shown);
      last = next;
    };
    const end = () => {
      removeEventListener('pointermove', move);
      document.body.classList.remove('scrubbing');
      if (document.pointerLockElement === document.body) document.exitPointerLock();
      if (travel === null) onClick();
    };
    addEventListener('pointermove', move);
    addEventListener('pointerup', end, { once: true });
  };
  if (number(text())) label.classList.add('scrub'), field.classList.add('scrub');
  label.onpointerdown = (e) => press(e, 0, () => {});
  // in the field: drag scrubs, a click edits (once focused, the field takes text selection as usual)
  field.onpointerdown = (e) => document.activeElement !== field && press(e, 3, click);
}

function select<T extends string>(value: T, options: Record<T, string>, onChange: (v: T) => void) {
  const el = h('select', { onchange: () => onChange(el.value as T) });
  for (const [v, label] of Object.entries(options) as [T, string][]) el.append(h('option', { value: v, selected: v === value }, label));
  return el;
}

/** Whether T (or `action`) pressed in `input` means that: not in the middle of a name. */
export function wantsT(e: KeyboardEvent, input: HTMLInputElement, action: 'toObject' | 'measureValue' = 'toObject') {
  return pressed(e, action) && !inName(input.value.slice(0, input.selectionStart ?? 0));
}

/** The To object button, the same everywhere: its icon and words (T does the same where it is offered). */
export function toObjectButton(onclick: () => void, title: string, measure?: () => void) {
  const target = h('button', { className: 'to-object', innerHTML: icon('target'), title: `{toObject}: to object · ${title}`, onclick });
  return measure ? h('span', { className: 'to-tools' }, target, measureButton(measure)) : target;
}

/** The Distance measure tool for a field (it keeps the focus): its key does the same. */
export function measureButton(onclick: () => void) {
  return h('button', { className: 'to-object', innerHTML: icon('measure'), title: `{measureValue}: Distance measure · click a length there: it goes into this field`, onmousedown: (e: Event) => e.preventDefault(), onclick });
}

/** A one-character label (×, ⇄, ✎) makes an icon button: no outline. */
const button = (label: string, onclick: () => void, title = '') => h('button', { onclick, title, className: label.length === 1 ? 'icon' : '' }, label);

/** Tips of what the top bar and the File menu both offer. */
const TIPS = {
  import: 'Import: or drop the file where it should go. STEP and native CAD files (Fusion, SolidWorks, CATIA, Inventor, FreeCAD, Rhino, IGES …) become solid bodies with their groups, names, colours and materials, STL, OBJ, 3MF, GLB and SketchUp (SKP) meshes, SVG and DXF a sketch 1:1, a picture (PNG, JPG, WebP, GIF) an image to calibrate',
  export: 'Export: STEP (solids for other CAD tools), OBJ, STL or 3MF (meshes), of the selected bodies or all shown ones, as placed in the world',
  versions: 'Versions: go back in time: the saved versions of this file, shown with a click, restored if you like',
  print: 'Export for 3D print: the selected bodies (else all shown ones), each checked (closed, manifold, sound, its size), as placed in the world: one STL each (several zipped), one 3MF, or one OBJ with its colours',
  laser: 'Export for the laser: the selected bodies (else all shown ones) listed, switch any off; each the outline of a flat face (its biggest, or one clicked) at 1:1 without fillets and chamfers, kerf allowed for; SVG or DXF, several zipped',
  unwrap: 'Unwrap: the selected bodies (else all shown ones) laid out flat at 1:1, as a sewing pattern, a flat pattern or a paper net: flat faces as they are, cylinders and cones rolled out exactly, other curved faces flattened with a little stretch (shown in orange); faces joined into nets where they fold flat; SVG or DXF, cuts red, folds green',
};

/** The File menu of the top bar is open. */
let fileOpen = false;

function fileMenu(ctx: UIContext) {
  const recent = ctx.recent;
  return [
    menuItem('new', 'New', 'New: a new design', ctx.newDoc),
    menuItem('open', 'Open…', 'Open ({open}): a design, or a file to import (STEP, STL, SVG …) into a new design', ctx.open),
    h(
      'div',
      { className: 'menu-sub' },
      h('button', { className: 'menu-item', innerHTML: icon('versions'), title: recent ? 'Open recent: the designs opened or saved lately in this browser' : 'Open recent: this browser cannot open files again by itself (Chrome and Edge can)', disabled: !recent?.length }, h('span', {}, 'Open recent'), h('span', { className: 'more', innerHTML: icon('chevron') })),
      ...(recent?.length ? [h('div', { className: 'flyout menu' }, ...recentRows(ctx))] : []),
    ),
    h('hr'),
    menuItem('save', 'Save', 'Save ({save})', ctx.save),
    menuItem('save', 'Save as…', `Save as (${comboText(keysOf('saveAs')[0])}): the design into a new file`, ctx.saveAs),
    menuItem('versions', 'Versions…', TIPS.versions, ctx.versions),
    h('hr'),
    menuItem('import', 'Import…', TIPS.import, ctx.importFile),
    menuItem('export', 'Export…', TIPS.export, ctx.exportDialog),
    menuItem('print', 'Export for 3D print…', TIPS.print, ctx.exportPrint),
    menuItem('laser', 'Export for the laser…', TIPS.laser, ctx.exportLaser),
    menuItem('unwrap', 'Export unwrapped…', TIPS.unwrap, ctx.exportUnwrap),
  ];
}

/** Open recent's rows: a design each (its name as text: file names may hold anything), then Clear recent files. */
function recentRows(ctx: UIContext) {
  return [
    // two of the same name (other folders): when each was last opened or saved tells them apart
    ...(ctx.recent ?? []).map((f, _, all) => {
      const when = new Date(f.at).toLocaleString();
      const twin = all.some((o) => o !== f && o.name === f.name);
      return h('button', { className: 'menu-item', title: `Open this recent design (last opened or saved ${when})`, onclick: () => (closeMenus(), f.open()) }, h('span', {}, f.name), ...(twin ? [h('small', { className: 'hint' }, ` ${when}`)] : []));
    }),
    ...(ctx.recent?.length ? [h('hr'), h('button', { className: 'menu-item', title: 'Clear recent files: the list starts empty (the files stay)', onclick: () => (closeMenus(), ctx.clearRecent()) }, h('span', {}, 'Clear recent files'))] : []),
  ];
}

function topbar(ctx: UIContext): Node[] {
  return [
    h(
      'strong',
      {},
      h('span', { className: 'logo', innerHTML: icon('logo') }),
      h('span', { className: 'wordmark', innerHTML: icon('makermaker') }),
    ),
    h(
      'div',
      { className: 'flyout-at' },
      tool('fileMenu', 'File: new, open, recent files, save, save as, versions, import, export', () => {
        const was = fileOpen;
        closeMenus();
        fileOpen = !was;
        renderUI(ctx);
      }, fileOpen),
      ...(fileOpen ? [h('div', { className: 'flyout menu down' }, ...fileMenu(ctx))] : []),
    ),
    tool('import', TIPS.import, ctx.importFile),
    tool('export', TIPS.export, ctx.exportDialog),
    tool('versions', TIPS.versions, ctx.versions),
    tool('terminal', 'Python terminal and scripts: model by typing, cad.box(80, 60, 40)', ctx.terminal.toggle, ctx.terminal.open),
    tool('bug', `Report a bug (${comboText(keysOf('reportBug')[0])}): your comment, screenshots, the design and the last things done, saved for fixing`, ctx.reportBug),
    tool('undo', 'Undo ({undo})', ctx.undo),
    tool('redo', 'Redo ({redo})', ctx.redo),
    h('span', { className: 'title' }, ctx.title + (ctx.dirty ? ' •' : '')),
    // the switch shows what is (a click asks for it: saving first may be cancelled)
    h('label', { className: 'autosave', title: 'Autosave: saves into the file a moment after each change' }, h('input', { type: 'checkbox', checked: ctx.autosave, onclick: (e: MouseEvent) => (e.preventDefault(), ctx.toggleAutosave()) }), 'Autosave'),
    // between Autosave and the exports: the loader in the middle (what runs: its tooltip), the message right
    h(
      'span',
      { className: 'gap' },
      ...(ctx.busy.length ? [h('span', { className: 'busy', title: ctx.busy.join('\n') }, h('span', { className: 'bar' }))] : []),
      h('span', { className: `status${ctx.statusError && ctx.status ? ' error' : ''}` }, ctx.status),
    ),
    tool('print', TIPS.print, ctx.exportPrint),
    tool('laser', TIPS.laser, ctx.exportLaser),
    tool('unwrap', TIPS.unwrap, ctx.exportUnwrap),
    tool('drawing', ctx.drawings.active ? 'Drawings: back to the 3D model' : 'Drawings: the pages, their list in a tab of their own (again: back to the 3D model); none yet: a page of all shown objects', ctx.drawings.toggle, ctx.drawings.active),
    tool('snapshot', 'Snapshot: the bodies as a PNG with a transparent background, twice the screen resolution (no grid, sketches or selection); it also lands in the renders, ready to be rendered nicely', ctx.renderImage),
    renderButton(ctx),
    tool('material', 'Materials: pick, change and save looks; import and export', () => ctx.openMaterials()),
    tool('theme', 'Light / dark', ctx.toggleTheme),
    tool('settings', 'Settings: units, ambient occlusion, background, light', ctx.openSettings),
  ];
}

/** The drawing tools' buttons: their names, keys as bound now. */
const shapes = () =>
  [
    ['line', `Line ({line}): lines, a free polygon, bezier curves and round arcs; closed, an area to extrude`],
    ['rect', `Rectangle ({rect})`],
    ['circle', `Circle ({circle})`],
    ['ngon', `Regular polygon ({ngon})`],
  ] as const;

/** Shapes with several drawing modes, and how to switch them. */
const MODED = ['rect', 'circle', 'ngon', 'line'];
const MODE_TIP = ' · this button again (or Alt): its next drawing mode';

/** A drawing tool's button; while it is on, its drawing modes beside it (the one in use marked; a click picks one), then the key that steps through them and its switches. */
function moded(ctx: UIContext, kind: ToolKind, button: HTMLButtonElement) {
  const modes = ctx.active === kind ? ctx.drawModes(kind) : [];
  if (!modes.length) return button;
  const alt = h('kbd', { className: 'mode-key', title: `Alt or ${kind in KEYS ? `{${kind}}` : 'its button'}: the next mode` }, MAC ? '⌥' : 'Alt');
  // hovered: the mode's own note says what it is (its title, no tooltip, is for the command box)
  const mode = (m: (typeof modes)[number]) => {
    const b = Object.assign(tool(`${kind}-${m.id}`, m.name, () => ctx.pickDrawMode(kind, m.id), m.on), { onpointerenter: () => ctx.hoverDrawMode(kind, m.id) });
    b.dataset.noTip = '';
    return b;
  };
  return h('div', { className: 'flyout-at modes' }, button, h('div', { className: 'flyout' }, ...modes.map(mode), alt, ...ctx.drawOptions(kind)));
}

/** Left of the 3D view (incase's toolbar): sketching and making things, grouping, duplicating, deleting. */

function toolbar(ctx: UIContext): Node[] {
  const on = (name: string) => ctx.active === name;
  // on a page: Text under the line tool (a click on the paper places one there)
  const text = ctx.drawings.open
    ? [
        tool('text', 'Text: click the page where a new text goes, type, Enter keeps it; the tool stays on for the next (Esc ends it; a double click on empty paper makes one too). Modes: Text, Label (an arrow, then its text) · this button again (or Alt): the next mode', ctx.drawings.placeText, ctx.drawings.placing),
        tool('detail', 'Detail: draw a circle over a drawing (as the circle tool does, its modes too), then a second where it shows again, bigger; a line joins them', ctx.drawings.detailTool, ctx.drawings.detailing),
        tool('break', 'Break: drag across a long drawing, along its long side: that band is cut out, break lines mark it, dimensions across keep the true length', ctx.drawings.breakTool, ctx.drawings.breaking),
        tool('dimension-linear', `Dimension (ISO): two points, then where its line goes (a turned or angled drawing: two model corners, their true distance); a circle or arc: its Ø or R (a thread: its size). Modes: one at a time, chain (each from the last point), cumulative (each from the first)${MODE_TIP}`, ctx.drawings.dimTool, !!ctx.drawings.dimMode && !ctx.active),
      ]
    : [];
  if (ctx.sketching)
    return [
      tool('select', 'Select ({cancel} stops sketching): pick and edit shapes', ctx.stopTool, !ctx.active),
      ...shapes().map(([kind, title]) => moded(ctx, kind, tool(kind, `${title}: draw into the sketch${MODED.includes(kind) ? MODE_TIP : ''}`, () => ctx.startTool(kind), on(kind)))),
      ...text,
      rocket(ctx.cheer),
    ];
  return [
    tool('sketch', 'New sketch ({sketch}): click a face or empty space, or a face first, then this; then draw shapes on it', ctx.newSketch, on('sketch')),
    ...shapes().map(([kind, title]) => moded(ctx, kind, tool(kind, `${title}: draw one and pull it up (a click or {cancel} keeps it flat and starts sketching)${MODED.includes(kind) ? MODE_TIP : ''}`, () => ctx.startTool(kind), on(kind)))),
    ...text,
    moded(ctx, 'sphere', tool('sphere', `Sphere ({sphere}): drag from its centre on a face or the ground · this button again or Alt: two points across, three or four points, touching three planes`, () => ctx.startTool('sphere'), on('sphere'))),
    tool('plane', `Work plane: a green plane on a face clicked next (or the base plane facing you), moved by an offset ({toObject}: a point's distance, e.g. /2 for halfway); drawing tools draw on it`, ctx.planeTool),
    h('hr'), // making above, organizing below
    tool(ctx.groupSelected ? 'ungroup' : 'group', ctx.groupSelected ? "Ungroup ({ungroup}): the contents move to the group's parent, staying where they are" : 'Group ({group}): the selection, or the objects clicked next ({confirm} groups them)', ctx.groupTool, on('group')),
    tool('duplicate', 'Duplicate: the selection, or the body clicked next ({again} too, while there is no move or turn to repeat)', ctx.duplicate, on('duplicate')),
    tool('delete', 'Delete ({delete}): the selection, or the body clicked next', ctx.remove, on('delete')),
    rocket(ctx.cheer),
  ];
}

/** Above the 3D view: the tools that edit things (shaping, moving, joints); in drawing mode the way back at the end. */
function editbar(ctx: UIContext): Node[] {
  const on = (name: string) => ctx.active === name;
  if (ctx.sketching)
    return [
      tool('extrude', 'Extrude ({extrude}): the selected shapes, or the whole sketch, picked; click more, {confirm} pulls them', ctx.extrude, on('extrude')),
      tool('bulge', 'Bulge: the selected shapes (or the one clicked next) become a dome of their own', ctx.bulgeTool),
      tool('mirror', 'Mirror: the selected shapes across a line or edge clicked next: mirrored copies (Copy off: the shapes themselves)', ctx.mirrorTool),
      tool('offsetShapes', 'Offset ({offset}): the selected shapes get outlines a distance outside (negative: inside; a line moves to its left)', ctx.offsetTool),
      tool('project', 'Project ({project}): click faces, edges and points of bodies: they become shapes in this sketch, seen square onto its plane (a face: its outline and holes, closed; a point: a small construction circle around it)', ctx.projectTool, on('project')),
      Object.assign(tool('leaveSketch', 'Leave the sketch ({deselect})', ctx.exitSketch), { className: 'tool ok' }),
    ];
  const tools = [
    tool('extrude', 'Extrude ({extrude}): what is selected (shapes, a sketch, faces) is picked, {confirm} pulls it; or click a face or sketch shape ({add}-click: more, then {confirm})', ctx.extrude, on('extrude')),
    tool('revolve', 'Revolve ({revolve}): closed sketch shapes (selected, or the outline clicked next) turned around a line or edge in their plane', ctx.revolveTool),
    tool('sweep', 'Sweep: a line or shape outline clicked (the path), then the outline of a closed sketch shape to run along it (the profile)', ctx.sweepTool),
    tool('loft', 'Loft ({loft}): a body through closed sketch shapes of several sketches or flat faces of bodies, clicked in order ({confirm})', ctx.loftTool),
    tool('bulge', 'Bulge: a face swells out smoothly, its rim kept (flat: a dome, round: a vase), or closed sketch shapes become a dome; amount, curve and peak in a panel', ctx.bulgeTool),
    tool('draft', 'Draft: a flat face (Alt-picked, or clicked next) turns about its bottom side, 5° inward (Set axis: any edge as the hinge)', ctx.draftTool),
    h('hr'),
    h(
      'div',
      { className: 'flyout-at' },
      tool('boolean', 'Boolean: join, cut or intersect bodies (selected before or clicked after; the first keeps the result)', () => {
        flyout = !flyout;
        renderUI(ctx);
      }, flyout || on('boolean')),
      ...(flyout ? [h('div', { className: 'flyout menu' }, ...booleanMenu(ctx))] : []),
    ),
    tool('cut', "Cut: split the selected bodies (else one clicked next) in two along a face's plane (turn and move it), a sketch line or shape, a ball or cylinder; keep both or delete one side", ctx.cutTool, on('cut')),
    tool('offset', 'Offset / Shell: selected sketch shapes get outlines a distance outside (or inside); a body (selected, or clicked next) is hollowed to walls, the faces clicked left open', ctx.offsetTool),
    tool('coat', 'Coat: a body (selected, or clicked next) made thicker all round, like paint', ctx.coatTool),
    tool('clash', 'Interference and clearance: where bodies overlap or come too close, also as their joints move', ctx.clashTool),
    tool('pattern', 'Pattern: copies of the selected bodies in a grid (counts, gap or overall size, a turn per copy) or around an axis (count, angle); in a sketch: of its shapes, the copies following them (shapes of one pattern selected: change it)', ctx.patternTool),
    tool('mirror', 'Mirror: selected bodies (or the ones clicked next, {confirm}) across a face clicked next (empty space: the base plane facing you): mirrored copies (Copy off: the bodies themselves)', ctx.mirrorTool),
    tool('thread', 'Thread: a round face of a hole or a shaft (Alt-picked, or clicked next): a thread cut into it (Modelled), or a pilot hole at tap-drill size with the thread only drawn (Pilot; a shaft: Plain), its size by the face\'s Ø first; the hole or shaft is resized to fit it', ctx.threadTool),
    tool('target', 'Origin: the selected body or group (else the body clicked next) gets its origin where you click: a corner, centre or edge, or a face (Z out of it); nothing moves; Position and Rotation count from it', ctx.originTool),
    h('hr'),
    tool('move', 'Move ({move}): type distances along X, Y and Z (Tab: the next); the selection, or what is clicked next', ctx.moveTool, on('move')),
    tool('rotate', `Rotate ({rotate}): turn the selection (or what is clicked next) around an axis clicked next: an edge, line, circle or point`, ctx.rotateTool),
    tool('scale', 'Scale: the selection (or what is clicked next) bigger or smaller from a point (its middle, or a corner, edge or face clicked): in % or as sizes, per axis, chained axes change together; bodies only evenly', ctx.scaleTool),
    h(
      'div',
      { className: 'flyout-at' },
      tool('align', 'Align: the selected objects by their boxes (bodies, groups as one, whole sketches); 2 or more, distribute 3 or more', () => {
        alignOpen = !alignOpen;
        renderUI(ctx);
      }, alignOpen),
      ...(alignOpen ? [h('div', { className: 'flyout menu align-menu' }, ...alignTools(ctx))] : []),
    ),
    tool('joint', 'Joint ({joint}): a parent that stays (body or group), the objects that move, an axis (an edge, line or circle), hinge or slider with limits', ctx.jointTool),
    tool('entangle', 'Entangle: the selected objects (two or more) move and turn as one, at once; nothing selected: click them, then {confirm}', ctx.attachTool),
    tool('measure', `Distance measure ({measureValue}): click an edge (its length) or two points (how far apart along X / Y / Z, and straight); a click on a value copies it`, ctx.measureTool),
  ];
  // drawing mode: at the end the green button back to the model, as a sketch's
  return ctx.drawings.active ? [...tools, Object.assign(tool('leaveSketch', ctx.drawings.editingBlock ? 'Done: back to the page' : 'Leave drawing mode: back to the 3D model', ctx.drawings.toggle), { className: 'tool ok' })] : tools;
}

/** The context of the last `renderUI`. */
let latest: UIContext | null = null;
/** Hotkey actions the command box leaves out: only for while a tool runs, or a toolbar button does the same. */
const NOT_COMMANDS = new Set<Action>(['commandBox', 'cycle', 'cycleBack', 'nudgeLeft', 'nudgeRight', 'nudgeUp', 'nudgeDown', 'toObject', 'pullPicked', 'terminal']);

/** For the command box: what the toolbars and their menus offer now (as their buttons run it), and the app's hotkey actions. */
export function commands(): Command[] {
  if (!latest) return [];
  const keys = (name: string) => {
    const a = (Object.keys(KEYS) as Action[]).find((k) => KEYS[k].name === name);
    return a && keysOf(a).map(comboText).join(' ');
  };
  const bars = h('div', {}, ...topbar(latest), ...toolbar(latest), ...editbar(latest), ...booleanMenu(latest), ...alignTools(latest), ...recentRows(latest));
  const out = new Map<string, Command>();
  for (const b of bars.querySelectorAll('button')) {
    if (!b.title || !b.onclick || b.disabled || (b.parentElement?.classList.contains('flyout-at') && !b.parentElement.classList.contains('modes')) || b.closest('.menu.down')) continue; // a menu's own button: its rows are here (the File menu's: KEYS, the top bar's buttons and recent rows)
    const label = b.querySelector('span')?.textContent;
    const name = label ?? b.title.split(/ \(|:/)[0];
    // the tooltip after its name ("Join: one body …", "Import…" for "Import: …"), else all of it
    const base = name.replace(/…$/, '');
    const hint = (!b.title.startsWith(base) ? b.title : /^[^:]{1,40}: /.test(b.title) ? b.title.replace(/^[^:]{1,40}: /, '') : b.title.slice(base.length)).trim();
    out.set(`${name}\n${hint}`, { name, hint, keys: keys(name), icon: b.querySelector('svg')?.outerHTML, run: () => b.click() });
  }
  const names = new Set([...out.values()].map((c) => c.name));
  for (const a of Object.keys(KEYS) as Action[]) {
    const k: (typeof KEYS)[Action] = KEYS[a];
    if (NOT_COMMANDS.has(a) || k.chapter === 'While a tool runs' || k.chapter === 'Drawing aids' || names.has(k.name)) continue;
    out.set(a, { name: k.name, hint: k.hint, keys: keys(k.name), run: () => send(a) });
  }
  // the view's switches while they show (Section at sketch, Upright to group, 3D line)
  for (const label of document.querySelectorAll<HTMLLabelElement>('.view-toggles > label:not([hidden])')) {
    const box = label.querySelector('input');
    if (box) out.set(`switch ${label.textContent}`, { name: label.textContent!.trim(), hint: `${box.checked ? 'Switch off' : 'Switch on'} · ${label.title || label.dataset.tip}` /* a hovered title went to data-tip */, run: () => box.click() });
  }
  // choices of a select named for it (the main view's visual style)
  for (const select of document.querySelectorAll<HTMLSelectElement>('select[data-command]'))
    for (const o of select.options)
      if (!o.selected) out.set(`choice ${select.dataset.command} ${o.value}`, { name: o.text, hint: `${select.dataset.command} · ${o.title}`, run: () => ((select.value = o.value), select.dispatchEvent(new Event('change'))) });
  // one selected body's overlay (otherwise its material row's buttons)
  const placed = latest.selected.length === 1 ? latest.doc.bodies.find((b) => b.id === latest!.selected[0]) : undefined;
  if (placed && lookOf(latest.doc, placed).surface) {
    out.set('place overlay', { name: 'Place overlay', hint: `Where ${placed.name}'s overlay lies: click its middle (a face: grain and rings on it)`, run: () => latest!.placeSurface(placed.id) });
    const radial = lookOf(latest.doc, placed).surface?.brushed === 'radial';
    out.set('turn overlay', { name: 'Turn overlay', hint: radial ? `${placed.name}'s rings onto the next pair of faces` : `${placed.name}'s overlay: grain across, then onto the next pair of faces`, run: () => latest!.spinSurface(placed.id) });
  }
  // a drawing page (otherwise only + in the Drawings tab and an object's right-click)
  out.set('new page', { name: 'New drawing page', hint: 'A page of the selected objects (else all shown), its drawings placed by themselves; drawing mode opens on it', run: latest.drawings.add });
  // the selected drawings' automatic dimensions again (otherwise their settings' button)
  const views = latest.drawings.open ? latest.drawings.chosen : [];
  if (views.length) out.set('automatic dimensions', { name: 'Automatic dimensions', hint: "Add the selected drawings' automatic dimensions again: width, height and holes (those each lacks)", run: () => latest!.drawings.autoDimensions(views) });
  if (views.length) out.set('remove dimensions', { name: 'Remove dimensions', hint: "Remove all of the selected drawings' dimensions", run: () => latest!.drawings.removeDimensions(views) });
  return [...out.values()].map((c) => ({ ...c, hint: withKeys(c.hint) }));
}

/** The boolean flyout of the toolbar is open. */
let flyout = false;
/** Closes the boolean, align and File menus at once (a rebuild may come later). */
function closeMenus() {
  flyout = alignOpen = fileOpen = false;
  for (const m of document.querySelectorAll('.flyout-at .flyout')) m.remove();
  for (const b of document.querySelectorAll('.flyout-at > .on')) b.classList.remove('on');
}
// a click anywhere else closes them
addEventListener('pointerdown', (e) => (flyout || alignOpen || fileOpen) && !(e.target as Element).closest?.('.flyout-at') && closeMenus(), true);
// the File menu by keys: ↑ / ↓ through its rows, → into Open recent, ← back out (Enter: the browser clicks the row)
addEventListener(
  'keydown',
  (e) => {
    const menu = fileOpen && document.querySelector('.menu.down');
    if (!menu || !['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    const at = document.activeElement as HTMLElement | null;
    const sub = at?.closest('.menu-sub > .flyout');
    const rows = (list: Element) => [...list.querySelectorAll<HTMLButtonElement>(':scope > .menu-item, :scope > .menu-sub > .menu-item')].filter((b) => !b.disabled);
    if (e.key === 'ArrowRight') return void (at?.parentElement?.classList.contains('menu-sub') && at.parentElement.querySelector<HTMLElement>('.flyout .menu-item')?.focus());
    if (e.key === 'ArrowLeft') return void (sub && sub.parentElement!.querySelector<HTMLElement>(':scope > .menu-item')?.focus());
    const list = rows(sub ?? menu);
    const i = list.indexOf(at as HTMLButtonElement);
    list[(i + (e.key === 'ArrowDown' ? 1 : i < 0 ? 0 : -1) + list.length) % list.length]?.focus();
  },
  true,
);
/** The align menu of the toolbar is open. */
let alignOpen = false;

/** How objects align: their box's min, middle or max along an axis onto all of theirs, equal gaps, or onto the first one's middle. */
export type ObjectAlign = `${'min' | 'mid' | 'max' | 'spread'}${'X' | 'Y' | 'Z'}` | 'first';

/** A row of a toolbar menu (as in incase): its icon and words; a click runs it and closes the menu. */
function menuItem(name: IconName, label: string, title: string, onclick: () => void, disabled = false) {
  return h('button', { className: 'menu-item', innerHTML: `${icon(name)}<span>${label}</span>`, title, disabled, onclick: () => (closeMenus(), onclick()) });
}

function alignTools(ctx: UIContext) {
  // on a page: what is selected there, along X and Y
  const n = ctx.drawings.active ? ctx.drawings.chosen.length : ctx.selected.length;
  // per axis: the icons of incase's align menu (min, middle, max, distribute), the axis letter in its colour
  const icons: Record<'X' | 'Y' | 'Z', [IconName, IconName, IconName, IconName]> = { X: ['left', 'centerX', 'right', 'distributeX'], Y: ['bottom', 'centerY', 'top', 'distributeY'], Z: ['bottom', 'centerY', 'top', 'distributeY'] };
  const item = (how: ObjectAlign, name: IconName, label: string, title: string) =>
    Object.assign(menuItem(name, label, title, () => ctx.alignObjects(how), n < (how.startsWith('spread') ? 3 : 2)), { onmouseenter: () => ctx.previewAlign(how), onmouseleave: () => ctx.previewAlign(null) });
  return ((ctx.drawings.active ? ['X', 'Y'] : ['X', 'Y', 'Z']) as ('X' | 'Y' | 'Z')[]).flatMap((a) => {
    const [lo, mid, hi, spread] = icons[a];
    const k = axisHtml(a);
    return [
      item(`min${a}`, lo, `${k} min`, `${a} min: their lowest ${a} onto the lowest of all`),
      item(`mid${a}`, mid, `${k} middle`, `${a} middle: their middles onto the middle of all along ${a}`),
      item(`max${a}`, hi, `${k} max`, `${a} max: their highest ${a} onto the highest of all`),
      item(`spread${a}`, spread, `${k} distribute`, `${a} distribute: equal gaps along ${a}; the outermost stay (3 or more)`),
    ];
  }).concat(item('first', 'centerX', 'Middle on first', 'Middle on first: their middles onto the middle of the first selected'));
}

/** The boolean menu's rows (as the align menu's). */
function booleanMenu(ctx: UIContext) {
  const ops: [BooleanOp, string, string][] = [
    ['union', 'Join', 'one body from all of them'],
    ['subtract', 'Cut', 'the others cut the first'],
    ['intersect', 'Intersect', 'only where all of them overlap'],
  ];
  return [
    ...ops.map(([op, label, title]) => menuItem(op, label, `${label} (${boolKey(op)}): ${title}`, () => ctx.boolean(op))),
    menuItem('fingers', 'Finger joint', 'Finger joint: bodies that overlap or touch cut into interlocking fingers (two, or a whole box: each pair that meets): for gluing sheets together', ctx.fingerJoint),
  ];
}

/** A boolean's key, as shown in its button's tooltip. */
const boolKey = (op: BooleanOp) => keysOf(op === 'union' ? 'join' : op).map(comboText).join(' ');

function booleanTools(ctx: UIContext, picked = () => {}) {
  const ops: [BooleanOp, string][] = [
    ['union', `Join (${boolKey('union')}): one body from all of them`],
    ['subtract', `Cut (${boolKey('subtract')}): the others cut the first`],
    ['intersect', `Intersect (${boolKey('intersect')}): only where all of them overlap`],
  ];
  return [...ops.map(([op, title]) => tool(op, title, () => (picked(), ctx.boolean(op)))), tool('fingers', 'Finger joint: the bodies cut into interlocking fingers where they overlap or touch (several: each pair that meets)', () => (picked(), ctx.fingerJoint()))];
}

/** Rows of the custom sections, in the section panel: on/off, name, offset, flip, delete; its turn and what it turns around. */
function customSections(ctx: UIContext): Node[] {
  const { doc } = ctx;
  const set = (i: number, next: Partial<(typeof doc.sections)[number]>) =>
    ctx.commit({ ...doc, sections: doc.sections.map((c, k) => (k === i ? { ...c, ...next } : c)) });
  return doc.sections.map((c, i) => {
    // on a page: switched on or off in the drawings the drawer sets
    const views = ctx.drawings.open ? ctx.drawings.targets() : null;
    const on = h('input', { type: 'checkbox', checked: views ? views.length > 0 && views.every((v) => v.cut.custom.includes(c.id)) : c.enabled, title: views ? 'Cut the selected drawings by it (none selected: all on the page)' : 'Show this section' });
    on.onchange = () => (views ? ctx.drawings.setCut((cut) => ({ ...cut, custom: on.checked ? [...cut.custom.filter((x) => x !== c.id), c.id] : cut.custom.filter((x) => x !== c.id) })) : set(i, { enabled: on.checked }));
    const name = input(`sections.${i}.name`, c.name, (text) => set(i, { name: text }));
    // flipping keeps the plane where it is: the offset turns with the normal
    const e = c.offset.e.trim();
    const negated = isPlain(e) ? fmt(-parseFloat(e)) : /^-\(.*\)$/.test(e) ? e.slice(2, -1) : `-(${e})`;
    const turnText = c.turn?.e.trim() ?? '0';
    // around its own line that line turns with the normal too, so the turn changes sign; around a set axis it does not
    const turnFlipped = c.axis || turnText === '0' ? turnText : isPlain(turnText) ? fmt(-parseFloat(turnText)) : `-(${turnText})`;
    const flip = button('⇄', () => set(i, { normal: c.normal.map((v) => -v) as typeof c.normal, offset: { ...c.offset, e: negated }, turn: { e: turnFlipped, u: doc.units } }), 'Keep the other side');
    const drop = deleteButton('Delete this section', () => ctx.commit({ ...doc, sections: doc.sections.filter((_, k) => k !== i) }));
    const turn = exprField(ctx, `sections.${i}.turn`, 'Turn °', true, { value: c.turn ?? { e: '0', u: doc.units }, set: (x, live) => ctx.setValue(['sections', String(i), 'turn'], x, live), error: ctx.exprErrors.get(`sections.${i}.turn`) });
    const axis = button('Set axis', () => ctx.sectionAxis(i), c.axis ? 'Pick another line for it to turn around' : 'Pick a line for it to turn around (now: a line in its plane)');
    const ownLine = c.axis ? [closeButton('Turn around its own line in its plane again', () => set(i, { axis: null }))] : [];
    // hovered or typed in: what it turns around shows in the view
    const turning = h('div', { className: 'turn' }, turn, axis, ...ownLine);
    const show = (on: boolean) => ctx.showSectionAxis(on ? i : null);
    Object.assign(turning, { onmouseenter: () => show(true), onmouseleave: () => !turning.contains(document.activeElement) && show(false), onfocusin: () => show(true), onfocusout: () => show(false) });
    return h('div', { className: 'custom' }, on, name, exprField(ctx, `sections.${i}.offset`, 'Offset'), flip, drop, turning);
  });
}


function left(ctx: UIContext): Node[] {
  const { doc } = ctx;
  // what rows look up, built once (a big assembly lists hundreds of bodies)
  const byId = new Map(doc.bodies.map((b) => [b.id, b]));
  const indexOf = new Map(doc.bodies.map((b, i) => [b.id, i]));
  const targetsOf = new Map<string, string[]>(); // a tool body: the bodies whose booleans take it
  const userOf = new Map<string, Doc['bodies'][number]>(); // a tool body: the first whose (unlinked) boolean takes it
  const copiesOf = new Map<string, string[]>();
  const groupCopies = groupCopiesOf(doc);
  for (const b of doc.bodies) {
    if (b.link) copiesOf.set(b.link, [...(copiesOf.get(b.link) ?? []), b.id]);
    for (const f of b.features) {
      if (f.type !== 'boolean') continue;
      const t = targetsOf.get(f.body) ?? [];
      if (!t.includes(b.id)) targetsOf.set(f.body, [...t, b.id]);
      if (!f.linked && !userOf.has(f.body)) userOf.set(f.body, b);
    }
  }
  const sketchOwner = new Map(doc.sketches.map((k) => [k.id, ownerOf(doc, k.id)]));
  const sketchesBy = new Map<string, Doc['sketches']>();
  for (const k of doc.sketches) {
    const o = sketchOwner.get(k.id);
    if (o) sketchesBy.set(o, [...(sketchesBy.get(o) ?? []), k]);
  }
  // while a body or group is shown alone the others grey out (their eyes still show or hide them), all of a list while it is hidden;
  const alone = ctx.isolated ? new Set([...inside(doc, [ctx.isolated]), ...within(doc, ctx.isolated)]) : null;
  // a row hidden by its own eye greys too
  const off = new Set([...doc.bodies, ...doc.groups, ...doc.sketches].filter((o) => !o.visible).map((o) => o.id));
  const dimmed = (id: string, list: 'objects' | 'sketches' = 'objects') => ((alone && !alone.has(id)) || ctx.hideAll[list] || off.has(id) ? ' dimmed' : '');
  const listedRows = tree(doc, ctx.folded);
  const order = { objects: listedRows.map((r) => r.id), sketches: doc.sketches.map((s) => s.id) };
  /** Shows or hides bodies (with their linked copies), sketches and groups by id (one step). */
  const setShown = (ids: string[], on: boolean) => {
    const all = new Set([...ids, ...doc.bodies.filter((b) => b.link && ids.includes(b.link)).map((b) => b.id)]);
    const set = <T extends { id: string; visible: boolean }>(list: T[]) => list.map((o) => (all.has(o.id) ? { ...o, visible: on } : o));
    ctx.commit({ ...doc, bodies: set(doc.bodies), sketches: set(doc.sketches), groups: set(doc.groups) });
  };
  /** An eye switched to `on`; with Shift, every row from the last eye clicked in its list to this one goes the way that one went. */
  const eyeClick = (list: 'objects' | 'sketches' | 'solid', id: string, on: boolean, e: MouseEvent, apply: (ids: string[], on: boolean) => void) => {
    const rows = order[list === 'sketches' ? 'sketches' : 'objects'];
    if (role(e, 'add') && lastEye?.list === list && rows.includes(lastEye.id)) {
      const [a, b] = [rows.indexOf(lastEye.id), rows.indexOf(id)].sort((x, y) => x - y);
      return apply(rows.slice(a, b + 1), lastEye.on);
    }
    lastEye = { list, id, on };
    apply([id], on);
  };
  const eye = (list: 'objects' | 'sketches', id: string, on: boolean) =>
    h('button', { className: 'icon', title: `${on ? 'Hide' : 'Show'} ({add}-click another eye: the same for all rows between)`, innerHTML: icon(on ? 'eye' : 'eyeOff'), onclick: (e) => eyeClick(list, id, !on, e, setShown) });
  // rows can be dragged (with the rest of the selection): the upper or lower half of a row puts them before or after
  // it (in its group), the middle of a group row into the group, the header to the top level, the room under the rows to its end
  // (the selection as now: rows stay while only the selection changes, see renderUI)
  const dragged = (id: string) => (latest!.selected.includes(id) ? latest!.selected : [id]);
  const row = (id: string, depth: number, group: boolean, ...cells: HTMLElement[]) => {
    const el = h('div', { className: `listed${dimmed(id)}`, draggable: renaming !== id }, ...cells);
    // hovered: it (a group: its contents; a body: its linked copies too) outlined orange in the view, and in the list and view
    // the boolean's other side: the body it cuts, or its tool bodies
    const tools = byId.get(id)?.features.flatMap((f) => (f.type === 'boolean' ? [f.body] : [])) ?? [];
    const targets = targetsOf.get(id) ?? [];
    const pair = tools.length + targets.length > 0;
    const mark = (on: boolean) => pair && lightPair(on ? (r) => (tools.includes(r) ? 'bool-tool' : targets.includes(r) ? 'bool-target' : null) : null);
    el.onmouseenter = () => (ctx.lightBodies([id, ...(copiesOf.get(id) ?? []), ...tools, ...targets]), mark(true));
    el.onmouseleave = () => (ctx.lightBodies(null), mark(false));
    el.dataset.id = id;
    // right-click beside its name (its marks, its eye): its menu as well, never the browser's
    el.oncontextmenu = (e) => !e.defaultPrevented && (e.preventDefault(), menuOf?.(id, e.clientX, e.clientY));
    el.style.paddingLeft = `${depth * 16}px`; // a level: the fold arrow's width and gap (.item .fold), so a child's mark lines up under the group's name
    el.ondragstart = (e) => e.dataTransfer!.setData('text/plain', JSON.stringify(dragged(id)));
    const where = (e: DragEvent) => {
      const r = el.getBoundingClientRect();
      const at = (e.clientY - r.top) / r.height;
      return group && at > 0.25 && at < 0.75 ? 'into' : at < 0.5 ? 'before' : 'after';
    };
    const clear = () => el.classList.remove('drop', 'drop-before', 'drop-after');
    el.ondragover = (e) => {
      e.preventDefault();
      clear();
      // a joint's or attach's end goes onto this object (all of it lit), objects between rows or into a group
      const onto = e.dataTransfer!.types.includes('application/x-joint') || where(e) === 'into';
      el.classList.add(onto ? 'drop' : `drop-${where(e)}`);
    };
    el.ondragleave = clear;
    el.ondrop = (e) => {
      e.preventDefault();
      clear();
      const joint = e.dataTransfer!.getData('application/x-joint');
      if (joint) {
        const { joint: j, from } = JSON.parse(joint) as { joint: string; from: string };
        return from !== id && ctx.moveJointEnd(j, from, id);
      }
      ctx.arrange(JSON.parse(e.dataTransfer!.getData('text/plain')), id, where(e));
    };
    return el;
  };
  // a body's tool bodies fold with the boolean button
  const fold = ({ id, open }: Row) => {
    if (open === undefined) return [];
    const tools = doc.bodies.find((o) => o.id === id)?.features.filter((f) => f.type === 'boolean' && !f.free && !f.linked).length ?? 0;
    const title = `${open ? 'Fold away' : 'Show'} its ${tools} boolean tool bod${tools === 1 ? 'y' : 'ies'}`;
    return [h('button', { className: `icon fold bool${open ? ' open' : ''}`, innerHTML: icon('boolean'), title, onclick: () => ctx.toggleFold(id) })];
  };
  /**
   * A row's name: a plain click on the name of the only selected row (`only`) edits it in place (Enter or leaving the
   * field saves it, Esc keeps it); `at`: where the name is stored.
   */
  /** A row's name: clicked once more while it alone is selected (`only`), edited in place; `at`: where it is kept, or what keeps it. */
  const nameOf = (id: string, name: string, at: string[] | ((text: string) => void), only = () => latest!.selected.length === 1 && latest!.selected[0] === id) => {
    if (renaming !== id)
      return h('span', { className: 'name', textContent: name, onclick: (e) => only() && !toggles(e) && (renaming = id) });
    const el = input(`list.${id}`, name, (text) => ((renaming = null), typeof at === 'function' ? at(text) : ctx.commit(setIn(doc, at, text))));
    el.className = 'rename';
    el.addEventListener('blur', () => !rendering && renaming === id && ((renaming = null), renderUI(latest!)));
    return el;
  };
  const sketchIcon = () => h('span', { className: 'kind', innerHTML: icon('sketch') });
  /** A joint's parent or moving object: the joint icon, an attach's anchor (hovered, its moving objects light; a click selects it to edit the joint). */
  const jointMark = (id: string) => {
    const j = doc.joints.find((x) => x.parent === id || x.children.includes(id));
    if (!j) return [];
    const parent = j.parent === id;
    // an attach's icon breaks it, as a linked copy's unlinks
    const title = j.kind === 'attach' ? `${j.name}: moves as one with the others · hover: what goes along · click: undo the entanglement (Undo brings it back) · drag onto another object: it takes this one's place · right-click: Delete` : `${j.name}: ${parent ? 'stays, the others move' : 'moves'} (${j.kind}) · hover: what moves · click: edit it · drag onto another object: it takes this one's place · right-click: Delete`;
    const el = h('button', { className: `icon joint${parent ? ' parent' : ''}`, innerHTML: icon(j.kind === 'attach' ? 'entangle' : 'joint'), title, onclick: () => (j.kind === 'attach' ? ctx.breakAttach(j.id) : ctx.editJoint(j.id)) });
    // hovered: what stays and what moves light in the list (in two colours) and in the view
    const light = (on: boolean) => {
      lightPair(on ? (r) => (r === j.parent ? 'joint-static' : j.children.includes(r) ? 'joint-moving' : null) : null);
      ctx.showJoint(on ? j.id : null);
    };
    el.onmouseenter = () => light(true);
    el.onmouseleave = () => light(false);
    el.oncontextmenu = (e) => (e.preventDefault(), ctx.deleteJoint(j.id)); // not the row's menu
    // dragged onto another row: that object takes this one's place in the joint
    el.draggable = true;
    el.ondragstart = (e) => {
      e.stopPropagation(); // not the row's own drag
      e.dataTransfer!.setData('application/x-joint', JSON.stringify({ joint: j.id, from: id }));
    };
    return [el];
  };
  /** A row's marks (sketch, joint, link …), only as wide as they are: a row with fewer leaves its name more room. */
  const marked = (marks: HTMLElement[]) => h('span', { className: 'marks' }, ...marks);
  const selectedClass = (id: string) => `item${ctx.selected.includes(id) ? ' selected' : ''}`;
  // filtering: everything unfolded, only what matches and what holds it (its groups; a body over its sketch)
  const filter = filters[leftTab].trim().toLowerCase();
  const matches = (name: string) => !filter || name.toLowerCase().includes(filter);
  const keep = filter ? new Set<string>() : null;
  if (keep) {
    const up = (group: string | null) => {
      for (let g = doc.groups.find((x) => x.id === group); g; g = doc.groups.find((x) => x.id === g!.parent)) keep.add(g.id);
    };
    for (const b of doc.bodies) if (matches(b.name) || (sketchesBy.get(b.id) ?? []).some((k) => matches(k.name))) (keep.add(b.id), up(b.group));
    for (const g of doc.groups) if (matches(g.name)) (keep.add(g.id), up(g.parent));
  }
  /** A sketch's row (`depth`: indented under its body); a plain click draws into it: sketch mode, looking at its plane. */
  const sketchRow = (sk: Doc['sketches'][number], depth = 0) => {
    const i = doc.sketches.indexOf(sk);
    // the sketch being drawn in shows lit even when the selection moved on
    const item = listItem(sk.id, ctx.sketching === sk.id ? 'item selected' : selectedClass(sk.id), (how) => ctx.deselectAgain(sk.id, how) || (how === false ? ctx.editSketch(sk.id) : ctx.select(sk.id, how)), sketchIcon(), nameOf(sk.id, sk.name, ['sketches', String(i), 'name']));
    item.title = `${whose(doc, sk.id)} · click to draw into it`;
    item.onmouseenter = () => ctx.lightSketch(sk.id);
    item.onmouseleave = () => ctx.lightSketch(null);
    // listed on its own (Aids) though a body's: a body mark, a click selects that body
    const o = sketchOwner.get(sk.id);
    const owner = depth || !o ? undefined : byId.get(o);
    const mark = owner ? [h('button', { className: 'icon', innerHTML: icon('body'), title: `Sketch of ${owner.name} · Select ${owner.name}`, onclick: () => ctx.select(owner.id, false) })] : [];
    const el = h('div', { className: `listed${dimmed(sk.id, 'sketches')}` }, item, marked(mark), eye('sketches', sk.id, sk.visible));
    el.dataset.id = sk.id;
    el.style.paddingLeft = `${depth * 16}px`;
    return el;
  };
  const rows = (keep ? tree(doc, new Set()) : listedRows).filter((r) => !keep || keep.has(r.id)).flatMap((r): HTMLElement[] => {
    const { id, kind, depth } = r;
    if (kind === 'group') {
      const i = doc.groups.findIndex((g) => g.id === id);
      const g = doc.groups[i];
      // its fold arrow where a body has its colour, so names line up
      const chevron = h('span', { className: `fold${r.open ? ' open' : ''}`, innerHTML: icon('chevron'), title: r.open ? 'Fold' : 'Unfold', onclick: (e) => (e.stopPropagation(), ctx.toggleFold(id)) });
      // only its arrow folds and unfolds it
      // a pattern's groups: the link mark on the original folds its linked copies out under it; on a copy it says whose
      const copyOf = [...groupCopies].find(([, cs]) => cs.includes(id))?.[0];
      const n = groupCopies.get(id)?.length ?? 0;
      const linked = copyOf
        ? [h('span', { className: 'icon linked-mark', innerHTML: icon('link'), title: `Linked copy of ${doc.groups.find((x) => x.id === copyOf)?.name}: its bodies share their steps` })]
        : n
          ? [h('button', { className: 'icon linked-mark', innerHTML: icon('link'), title: `Its ${n} linked cop${n === 1 ? 'y' : 'ies'} (a pattern) · ${r.copies ? 'Fold them away' : 'Show them under it'}`, onclick: () => ctx.toggleFold(`copies:${id}`) })]
          : [];
      // its eye: ⌘-click shows it alone, as a body's
      const look = eye('objects', id, g.visible);
      look.title += ` · ${MAC ? '⌘' : 'Ctrl'}-click: show only this group`;
      look.onclick = (e) => (mod(e) || ctx.isolated === id ? (e.preventDefault(), ctx.isolate(id)) : eyeClick('objects', id, !g.visible, e, setShown));
      if (ctx.isolated === id) Object.assign(look, { className: 'icon isolated', title: 'Shown alone: click to show the others again', innerHTML: icon('isolate') });
      return [row(id, depth, true, listItem(id, `${selectedClass(id)} group`, (how) => ctx.select(id, how), chevron, nameOf(id, g.name, ['groups', String(i), 'name'])), marked([...linked, ...jointMark(id)]), look)];
    }
    const i = indexOf.get(id)!;
    const p = doc.bodies[i];
    const swatch = h('span', { className: 'swatch' });
    swatch.style.background = lookOf(ctx.doc, p).color;
    const look = eye('objects', p.id, p.visible);
    look.title += ` · ${MAC ? '⌘' : 'Ctrl'}-click: show only this body`;
    const isolate = (e: MouseEvent) => (e.preventDefault(), ctx.isolate(p.id));
    look.onclick = (e) => (mod(e) || ctx.isolated === p.id ? isolate(e) : eyeClick('objects', p.id, !p.visible, e, setShown));
    if (ctx.isolated === p.id) Object.assign(look, { className: 'icon isolated', title: 'Shown alone: click to show the others again', innerHTML: icon('isolate') });
    // a sketch group open, or a group's objects selected: the others are see-through; the eye switches one to fully shown and back (V still hides)
    else if ((ctx.sketching || (ctx.grouped && !ctx.grouped.has(p.id))) && p.visible) {
      const full = ctx.solid.has(p.id);
      const when = ctx.sketching ? 'the sketch group is open' : 'its group is selected';
      Object.assign(look, { innerHTML: icon(full ? 'eye' : 'eyeFaded'), title: full ? 'Shown fully: click to make it see-through again' : `See-through while ${when}: click to show it fully`, onclick: (e: MouseEvent) => eyeClick('solid', p.id, !full, e, ctx.setSolid) });
    }
    // its sketches fold out under it, as a boolean's tool bodies do: this button folds them
    const own = sketchesBy.get(p.id) ?? [];
    const sketchesOpen = ctx.folded.has(`sketches:${p.id}`) || (!!keep && own.some((k) => matches(k.name)));
    const bools = fold(r); // an owner of tool bodies: the red boolean button folds them
    const sketch = own.length ? [h('button', { className: `icon sketch-fold${sketchesOpen ? ' open' : ''}`, innerHTML: icon('sketch'), title: `${sketchesOpen ? 'Fold its sketches away' : 'Show its sketches under it'}: ${own.map((q) => q.name).join(', ')}`, onclick: () => ctx.toggleFold(`sketches:${p.id}`) })] : [];
    // a boolean's tool body: the op, and whose
    const user = userOf.get(id);
    const op = user?.features.find((f) => f.type === 'boolean' && f.body === id && !f.linked);
    // a boolean's tool body: the op as a button in the eye's place (whose; a click frees it)
    const tool =
      op?.type === 'boolean'
        ? h('button', { className: 'icon tool-op', innerHTML: icon(op.op), title: `${{ union: 'Joined to', subtract: 'Cuts', intersect: 'Intersects' }[op.op]} ${user!.name} · Free it from the boolean`, onclick: () => ctx.commit(freed(doc, id)) })
        : look;
    // listed on its own: its eye too (on: its outlines show all the time; off: only while selected)
    const toolEye = op?.type === 'boolean' && op.free ? [look] : [];
    // linked copies: the link mark on the copies unlinks one; on their source it folds them out under it
    const source = p.link ? byId.get(p.link) : undefined;
    const copies = copiesOf.get(p.id) ?? [];
    const shares = `Its ${copies.length} linked cop${copies.length === 1 ? 'y shares' : 'ies share'} its steps`;
    const fromMenu = 'right-click: Break links';
    const linked = source
      ? [h('button', { className: 'icon linked-mark', innerHTML: icon('link'), title: `Linked copy of ${source.name}: it shares its steps (edits on any of them go to all) · Unlink it (its own steps, on its own in the list)`, onclick: () => ctx.unlinkCopy(p.id) })]
      : !copies.length
        ? []
        : r.copies === undefined
          ? [h('span', { className: 'icon linked-mark', innerHTML: icon('link'), title: `${shares} · listed in their own groups · ${fromMenu}` })]
          : [h('button', { className: 'icon linked-mark', innerHTML: icon('link'), title: `${shares} · ${r.copies ? 'Fold them away' : 'Show them under it'} · ${fromMenu}`, onclick: () => ctx.toggleFold(`copies:${p.id}`) })];
    // a finger joint: its button opens its panel
    const finger = p.features.find((f) => f.type === 'fingers');
    const joint = finger ? [h('button', { className: 'icon', innerHTML: icon('fingers'), title: `Finger joint with ${doc.bodies.find((b) => b.id === (finger as { body: string }).body)?.name ?? 'a deleted body'}: click to edit it`, onclick: () => ctx.editFingers(p.id, finger.id) })] : [];
    const el = row(id, depth, false, listItem(id, selectedClass(id), (how) => ctx.deselectAgain(id, how) || ctx.select(id, how), swatch, nameOf(id, p.name, ['bodies', String(i), 'name'])), marked([...linked, ...joint, ...sketch, ...bools, ...jointMark(id)]), tool, ...toolEye);
    return [el, ...(sketchesOpen ? own.filter((k) => !keep || matches(k.name) || matches(p.name)).map((k) => sketchRow(k, depth + 1)) : [])];
  });
  // Aids: every sketch, a body's too (also under its body); a drawing sheet's are on its paper
  const sketchRows = doc.sketches.filter((sk) => sk.plane.kind !== 'sheet' && matches(sk.name)).map((sk) => sketchRow(sk));
  const imageRows = doc.images.flatMap((im, i) => {
    if (!matches(im.name)) return [];
    // a click on the one selected takes it off again
    const item = listItem(im.id, selectedClass(im.id), (how) => ctx.deselectAgain(im.id, how) || ctx.select(im.id, how), h('span', { className: 'kind', innerHTML: icon('image') }), nameOf(im.id, im.name, ['images', String(i), 'name']));
    item.onmouseenter = () => ctx.lightImage(im.id);
    item.onmouseleave = () => ctx.lightImage(null);
    const look = h('button', { className: 'icon', title: im.visible ? 'Hide' : 'Show', innerHTML: icon(im.visible ? 'eye' : 'eyeOff'), onclick: () => ctx.commit(setIn(doc, ['images', String(i), 'visible'], !im.visible)) });
    return [h('div', { className: 'listed' }, item, look)];
  });
  const planeRows = doc.planes.flatMap((w, i) => {
    if (!matches(w.name)) return [];
    const item = listItem(w.id, selectedClass(w.id), (how) => ctx.deselectAgain(w.id, how) || ctx.select(w.id, how), h('span', { className: 'kind plane-swatch' }), nameOf(w.id, w.name, ['planes', String(i), 'name']));
    item.onmouseenter = () => ctx.lightPlane(w.id);
    item.onmouseleave = () => ctx.lightPlane(null);
    const edit = h('button', { className: 'icon', title: 'Edit it in its panel: how it is made, offset, turn, points, size', innerHTML: icon('edit'), onclick: () => ctx.editPlane(w.id) });
    const look = h('button', { className: 'icon', title: w.visible ? 'Hide' : 'Show', innerHTML: icon(w.visible ? 'eye' : 'eyeOff'), onclick: () => ctx.commit(setIn(doc, ['planes', String(i), 'visible'], !w.visible)) });
    return [h('div', { className: 'listed' }, item, edit, look)];
  });
  const params = Object.keys(doc.params).filter(matches).map((name) =>
    h(
      'div',
      { className: 'param' },
      exprField(ctx, `params.${name}`, name, true),
      h('span', { className: 'value' }, ctx.paramValue(name)),
      deleteButton('Delete parameter', () => {
        const { [name]: _, ...rest } = doc.params;
        ctx.commit({ ...doc, params: rest });
      }),
    ),
  );
  const addParam = input('new-param', '', (text) => {
    const m = /^\s*\$?([A-Za-z_]\w*)(?:(?:\s*=\s*|\s+)(.+))?$/.exec(text); // its $ is added if left out; a space stands for =
    const taken = m && paramName(doc.params, `$${m[1]}`);
    if (!m || (!taken && !m[2])) return ctx.notify('use: $name = expression, or name value');
    // an existing name (any case): its value set, if given, and its field focused
    const name = taken ?? `$${m[1]}`;
    if (m[2]) ctx.commit({ ...doc, params: { ...doc.params, [name]: { e: m[2], u: doc.units } } });
    if (!taken) return;
    if (!m[2]) addParam.value = '';
    setTimeout(() => {
      const field = document.querySelector<HTMLInputElement>(`input[data-path="${CSS.escape(`params.${name}`)}"]`);
      field?.focus();
      field?.select();
    });
  });
  addParam.placeholder = '$name = expression, or name value';
  Object.assign(addParam.dataset, { complete: '', noMeasure: '' }); // a name is typed here: the measure key is a letter

  // Drawings: each page a chapter (it folds, leaves the PDF, goes), its drawings under it; a click opens the page
  // a page row lit while its settings show: no drawing selected on it
  const pageOn = (s: Sheet) => ctx.drawings.pages.includes(s.id) && !s.views.some((v) => ctx.drawings.chosen.includes(v.id));
  // a click on its name renames it while it alone shows
  const pageOnly = (s: Sheet) => () => ctx.drawings.open === s.id && ctx.drawings.pages.length === 1 && pageOn(s);
  /** A row drawings can be dragged onto: they move to page `to`. */
  const takesDrawings = (el: HTMLElement, to: string) => {
    const ours = (e: DragEvent) => e.dataTransfer!.types.includes('application/x-drawings');
    el.ondragover = (e) => ours(e) && (e.preventDefault(), el.classList.add('drop'));
    el.ondragleave = () => el.classList.remove('drop');
    el.ondrop = (e) => ours(e) && (e.preventDefault(), el.classList.remove('drop'), ctx.drawings.moveViews(JSON.parse(e.dataTransfer!.getData('application/x-drawings')), to));
  };
  const drawingRows = (doc.sheets ?? []).flatMap((s, i) => {
    const views = s.views.filter((v) => matches(viewName(ctx.doc, v)) || matches(s.name));
    if (!views.length && !matches(s.name)) return [];
    const unfolded = !ctx.folded.has(`sheet:${s.id}`) || !!filter;
    const chevron = h('span', { className: `fold${unfolded ? ' open' : ''}`, innerHTML: icon('chevron'), title: unfolded ? 'Fold' : 'Unfold', onclick: (e) => (e.stopPropagation(), ctx.toggleFold(`sheet:${s.id}`)) });
    const head = listItem(s.id, `item group${pageOn(s) ? ' selected' : ''}`, (how) => ctx.drawings.pick(s.id, null, how), chevron, nameOf(s.id, s.name, ['sheets', String(i), 'name'], pageOnly(s)));
    head.title = 'Open this page, its settings on the right (Shift: a range, ⌘ / Ctrl: one more: set them together)';
    const look = h('button', { className: 'icon', innerHTML: icon(s.hidden ? 'eyeOff' : 'eye'), title: s.hidden ? 'Put it back into the PDF and the page count' : 'Leave it out of the PDF and the page count', onclick: () => ctx.commit(setIn(doc, ['sheets', String(i), 'hidden'], !s.hidden)) });
    const add = button('+', () => ctx.drawings.addView(s.id), 'Add a drawing to this page: from the front, the objects and scale of its first drawing (change them on the right)');
    const page = h('div', { className: `listed${s.hidden ? ' dimmed' : ''}` }, head, add, look, deleteButton(`Delete the page ${s.name} (undo brings it back)`, () => ctx.drawings.remove(s.id)));
    takesDrawings(page, s.id);
    const drawn = (v: SheetView) => {
      const on = ctx.drawings.open === s.id && ctx.drawings.chosen.includes(v.id);
      // its name as an object's: clicked again while it alone is selected, typed in place (empty: from what it shows)
      const rename = (text: string) => ctx.commit({ ...doc, sheets: (doc.sheets ?? []).map((x) => (x.id !== s.id ? x : { ...x, views: x.views.map((y) => (y.id !== v.id ? y : text.trim() && text.trim() !== viewName(doc, { ...y, name: undefined }) ? { ...y, name: text.trim() } : (({ name: _, ...rest }) => rest)(y))) })) });
      const alone = () => ctx.drawings.open === s.id && ctx.drawings.chosen.length === 1 && ctx.drawings.chosen[0] === v.id;
      const turned = `${v.orbit[0] || v.orbit[1] ? ' ↻' : ''}${v.perspective ? ' (perspective)' : ''}`;
      // its turn and perspective notes inside the name: they wrap with it (beside it they squeezed it to a letter wide)
      const name = nameOf(v.id, viewName(ctx.doc, v), rename, alone);
      if (turned && renaming !== v.id) name.append(h('small', { textContent: turned }));
      const item = listItem(v.id, `item${on ? ' selected' : ''}`, (how) => ctx.drawings.pick(s.id, v.id, how), h('span', { className: 'kind', innerHTML: icon('drawing') }), name);
      item.title = 'Select it on the page, its settings on the right (Shift: a range, ⌘ / Ctrl: one more) · drag onto another page: it moves there (the selected ones with it)';
      const lock = v.locked ? [h('span', { className: 'lock-mark', innerHTML: icon('lock'), title: 'Locked: as it was when locked, the model\'s changes not taken' })] : [];
      // its eye: on the page or not (V does the same for the selected ones)
      const eye = h('button', { className: 'icon', innerHTML: icon(v.hidden ? 'eyeOff' : 'eye'), title: v.hidden ? 'Show it on the page again ({toggleVisible})' : 'Hide it on the page and in the PDF ({toggleVisible})', onclick: (e: MouseEvent) => (e.stopPropagation(), ctx.drawings.hideViews([v.id], !v.hidden)) });
      const el = h('div', { className: `listed${v.hidden ? ' dimmed' : ''}`, draggable: true }, item, marked([h('small', { textContent: scaleText(v.scale) }), ...lock]), eye);
      el.style.paddingLeft = '16px';
      el.ondragstart = (e) => e.dataTransfer!.setData('application/x-drawings', JSON.stringify(on ? ctx.drawings.chosen : [v.id]));
      takesDrawings(el, s.id);
      return el;
    };
    // its groups as groups (folding; a click selects all in it), their drawings in them; the other drawings after
    const groups = s.groups ?? [];
    const grouped = (g: string[], k: number) => {
      const key = `pagegroup:${s.id}:${g[0]}`;
      const open = !ctx.folded.has(key) || !!filter;
      const inside = views.filter((v) => g.includes(v.id));
      const others = g.length - inside.length;
      const on = ctx.drawings.open === s.id && g.every((id) => ctx.drawings.chosen.includes(id));
      const chevron = h('span', { className: `fold${open ? ' open' : ''}`, innerHTML: icon('chevron'), title: open ? 'Fold' : 'Unfold', onclick: (e) => (e.stopPropagation(), ctx.toggleFold(key)) });
      const label = `Group ${k + 1} (${[inside.length && `${inside.length} drawing${inside.length > 1 ? 's' : ''}`, others && `${others} more`].filter(Boolean).join(', ')})`;
      const item = listItem(key, `item group${on ? ' selected' : ''}`, () => ctx.drawings.choose(s.id, g), chevron, h('span', { className: 'name', textContent: label }));
      item.title = 'Select the whole group on the page (⇧⌘G ungroups it)';
      // its eye: all its drawings on the page or none
      const hidden = inside.length > 0 && inside.every((v) => v.hidden);
      const eye = inside.length ? [h('button', { className: 'icon', innerHTML: icon(hidden ? 'eyeOff' : 'eye'), title: hidden ? 'Show its drawings on the page again' : 'Hide its drawings on the page and in the PDF', onclick: (e: MouseEvent) => (e.stopPropagation(), ctx.drawings.hideViews(inside.map((v) => v.id), !hidden)) })] : [];
      const row = h('div', { className: `listed${hidden ? ' dimmed' : ''}` }, item, ...eye);
      row.style.paddingLeft = '16px';
      return [row, ...(open ? inside.map((v) => {
        const el = drawn(v);
        el.style.paddingLeft = '32px';
        return el;
      }) : [])];
    };
    const loose = views.filter((v) => !groups.some((g) => g.includes(v.id)));
    return [page, ...(unfolded ? [...groups.flatMap(grouped), ...loose.map(drawn)] : [])];
  });
  const noPages = doc.sheets?.length ? [] : [h('p', { className: 'hint' }, 'No pages yet: + New page makes an empty one.')];

  const none = doc.bodies.length ? [] : [h('p', { className: 'hint' }, withKeys('Draw a shape ({rect}, {circle}, {line}) to start a body.'))];
  const aidHead = (label: string, list: Node[]) => (list.length ? [h('h4', { className: 'aid-head' }, label), ...list] : []);
  const contents: Record<LeftTab, Node[]> = {
    objects: [...rows, ...none],
    aids: [...aidHead('Sketches', sketchRows), ...aidHead('Work planes', planeRows), ...aidHead('Images', imageRows)],
    params: [...params, addParam],
    drawings: [...drawingRows, ...noPages],
  };
  const tools = ownersOf(doc);
  const counts: Record<LeftTab, number> = {
    objects: doc.bodies.filter((b) => !tools.has(b.id)).length + doc.groups.length,
    aids: doc.sketches.length + doc.planes.length + doc.images.length,
    params: Object.keys(doc.params).length,
    drawings: doc.sheets?.length ?? 0,
  };
  // the tabs on top (the shared tab look): one list at a time, the whole height
  const tabs = h(
    'div',
    { className: 'tabs' },
    // a handle: its icon and count (the name on hover); Drawings only in drawing mode, else Objects and Aids with the eye that hides them all
    ...LEFT_TABS.filter(([t]) => t !== 'drawings' || ctx.drawings.active).map(([t, label, kind]) => {
      const hides = ctx.drawings.active ? null : t === 'objects' ? 'objects' : t === 'aids' ? 'sketches' : null;
      const eye = hides
        ? [h('span', { className: 'eye', innerHTML: icon(ctx.hideAll[hides] ? 'eyeOff' : 'eye'), title: ctx.hideAll[hides] ? `Show the ${hides} again as they were` : `Hide all ${hides} for now (each eye stays as it is)`, onclick: (e: MouseEvent) => (e.stopPropagation(), ctx.toggleHideAll(hides)) })]
        : [];
      const b = h('button', { className: t === leftTab ? 'on' : '', title: `${label} (${counts[t]}) · Show them`, onclick: () => t !== leftTab && (showTab(t), renderUI(latest!)) }, h('span', { className: 'kind', innerHTML: icon(kind) }), h('small', {}, String(counts[t])), ...eye);
      b.dataset.tab = t;
      return b;
    }),
  );
  // over the list: a filter (typing narrows it at once; Esc clears it)
  const find = h('input', { className: 'filter', value: filters[leftTab], placeholder: `Filter ${LEFT_TABS.find(([t]) => t === leftTab)![1].toLowerCase()}`, spellcheck: false });
  find.dataset.path = `filter.${leftTab}`;
  find.oninput = () => ((filters[leftTab] = find.value), (find.dataset.dirty = '1'), renderUI(latest!));
  find.onkeydown = (e) => {
    // (no value returned: false from an on-handler would cancel the key)
    if (pressed(e, 'cancel') && find.value) e.stopPropagation(), (filters[leftTab] = find.value = ''), delete find.dataset.dirty, renderUI(latest!);
  };
  const newPage = leftTab === 'drawings' ? [Object.assign(button('+ New page', ctx.drawings.addEmpty, 'A new empty page (as the last one looks); drag objects onto it or use + on a page for drawings'), { className: 'primary new-page' })] : [];
  const head = h('div', { className: 'tree-head' }, find, ...newPage);
  // dropped on the head: objects to the top level
  if (leftTab === 'objects') {
    head.ondragover = (e) => (e.preventDefault(), head.classList.add('drop'));
    head.ondragleave = () => head.classList.remove('drop');
    head.ondrop = (e) => (e.preventDefault(), head.classList.remove('drop'), ctx.moveInto(JSON.parse(e.dataTransfer!.getData('text/plain')), null));
  }
  const body = h('div', { className: 'list-body' }, ...contents[leftTab]);
  body.dataset.list = leftTab;
  // Drawings: at the bottom the format (PDF, DXF, SVG) and Export: every page shown
  const formats = h('span', { className: 'segmented' }, ...(['pdf', 'dxf', 'svg'] as const).map((f) =>
    h('button', { className: f === pageFormat ? 'on' : '', title: `Export as ${f.toUpperCase()}${f === 'pdf' ? ' (all pages in one file)' : ' (a file per page, several in a ZIP)'}`, onclick: () => ((pageFormat = f), localStorage.setItem('makermaker.pageFormat', f), renderUI(latest!)) }, f.toUpperCase()),
  ));
  const exports = leftTab === 'drawings' && doc.sheets?.length
    ? [h('div', { className: 'page-foot' }, ...folderRow(ctx, 'drawings'), h('div', { className: 'row page-export' }, formats, h('button', { className: 'primary', title: `Export every page shown (an eye off leaves one out) as ${pageFormat.toUpperCase()}, true size`, onclick: () => ctx.drawings.exportAs(pageFormat) }, 'Export')))]
    : [];
  const section = h('div', { className: 'list-section' }, head, body, ...exports);
  // objects dropped under the rows (a drop no row or the head took): to the end of the top level
  if (leftTab === 'objects')
    section.ondrop = (e) => !e.defaultPrevented && e.dataTransfer!.types.includes('text/plain') && (e.preventDefault(), ctx.arrange(JSON.parse(e.dataTransfer!.getData('text/plain')), null, 'after'));
  return [tabs, section];
}

/** Render nice in the top bar; while renders run, a ring around it fills with the one rendering, its tooltip says how far the queue is. */
function renderButton(ctx: UIContext) {
  const title = 'Render nice: the renders panel (path traced pictures of saved views)';
  const b = tool('renderNice', title, ctx.renders.toggle, ctx.renders.open);
  const jobs = [...ctx.renders.jobs].filter(([, j]) => j.batch);
  const now = jobs.find(([, j]) => j.state === 'rendering');
  if (!jobs.some(([, j]) => j.state === 'waiting' || j.state === 'rendering')) return b;
  const ring = h('span', { className: 'ring' });
  ring.dataset.queue = `${jobs.filter(([, j]) => j.state === 'done' || j.state === 'failed').length + 1}/${jobs.length} images`;
  ring.dataset.title = title;
  b.classList.add('rendering');
  b.append(ring); // first: its progress sets the button's title
  if (now) progressEl(ring, now[0], now[1].done);
  else setProgress(ring, 0);
  return b;
}

function right(ctx: UIContext): Node[] {
  if (ctx.renders.open) return rendersPanel(ctx);
  // a row with a measure shows it in the view while hovered
  const infoRow = ([k, v, what]: [string, string, Measure?]) => {
    const cells = [h('dt', { innerHTML: sizeHtml(k) }), h('dd', {}, v)];
    if (what !== undefined) for (const c of cells) Object.assign(c, { className: 'measures', onmouseenter: () => ctx.showMeasure(what), onmouseleave: () => ctx.showMeasure(null) });
    return cells;
  };
  const aboutTip = 'About: values with ~ are read from the triangles drawn in the view, so on curves they can be slightly off. The Distance measure reads the real geometry.';
  const aboutIcon = ctx.info?.rows.some((r) => r[1].startsWith('~')) ? [h('span', { className: 'info-about', title: aboutTip, innerHTML: icon('info') })] : [];
  const note = ctx.info?.note ? [h('p', { className: 'hint' }, ctx.info.note)] : [];
  const info = ctx.info ? [h('section', { className: 'info' }, h('h3', {}, `Info · ${ctx.info.title}`, ...aboutIcon), h('dl', {}, ...ctx.info.rows.flatMap(infoRow)), ...note)] : [];
  // on a page the model's selection and its info are not there
  return ctx.drawings.active ? drawingsPanel(ctx) : [...selectionPanel(ctx), ...info];
}

/**
 * Nice renders: background for the next one, Render this view, and the renders, newest first: picture (live while
 * rendering, else the result or the thumbnail taken when it was asked for), when and how, and what can be done.
 */

/** The renders panel's settings (where they go, background, light) shown under its head. */
let renderOptions = false;

/**
 * Renders, newest first (snapshots and nice ones), as an overview: each its picture (live while rendering, else its
 * newest result or the thumbnail taken when it was asked for; a click opens it: its versions and shape), how many
 * versions (top right), when it was made or how far it is, and Use view, Render again (Cancel and Save now while
 * rendering), Delete. On top Snapshot and Render nicely; the cog shows what holds for all of them: where they are
 * saved, background, light.
 */
function rendersPanel(ctx: UIContext): Node[] {
  const { doc, renders } = ctx;
  const shots = doc.renders.map((shot) => {
    const job = renders.jobs.get(shot.id);
    const picture = job?.canvas ?? h('img', { src: job?.url ?? shot.results[0]?.preview ?? shot.thumbnail, alt: 'Render' });
    picture.style.background = backdropCss(shot.background); // a snapshot is see-through
    // not rendered yet: the thumbnail (the view's shape) in its Aspect, its height as the render's (the height of view
    // stays): a narrower one cut at the sides, a wider one with empty sides (the render shows more there)
    if (!job && !shot.results.length && shot.aspect !== 'view') {
      const [a, b] = (shot.aspect ?? '16:9').split(':').map(Number);
      const [w, hgt] = shot.camera.size;
      Object.assign(picture.style, { aspectRatio: `${a} / ${b}`, objectFit: a / b > w / hgt ? 'contain' : 'cover', [a / b > 16 / 9 ? 'width' : 'height']: '100%' });
    }
    // its title: when its newest picture was made (a snapshot says so), else where it stands
    const last = shot.results[0];
    const when = (at: string) => new Date(at).toLocaleString([], { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
    const title = !job || job.state === 'done'
      ? last
        ? `${last.nice ? '' : 'Snapshot · '}${when(last.at)}`
        : 'Not rendered yet'
      : job.state === 'waiting'
        ? 'Waiting'
        : job.state === 'rendering'
          ? h('span', {}, 'Rendering ', percent(shot.id, job.done))
          : job.error ?? 'Failed';
    const busy = job?.state === 'waiting' || job?.state === 'rendering';
    const nice = shot.results.some((r) => r.nice);
    const small = (name: string, title: string, onclick: () => void) => Object.assign(tool(name, title, onclick), { className: 'icon' });
    const actions = [
      small('look', 'Use view: turn the 3D view to its camera', () => renders.useView(shot.id)),
      ...(busy
        ? [small('stop', 'Cancel this render', () => renders.cancel(shot.id)), ...(job?.state === 'rendering' && job.canvas ? [small('save', 'Save now: the picture as far as it got (it goes on rendering)', () => renders.saveNow(shot.id))] : [])]
        : [small('renderNice', `${nice ? 'Render again' : 'Render nicely'}: this view with the model as it is now (saves itself)`, () => renders.again(shot.id))]),
      deleteButton('Delete this render and its versions here (files already saved stay)', () => ctx.commit({ ...doc, renders: doc.renders.filter((r) => r !== shot) })),
    ];
    const count = shot.results.length ? [h('span', { className: 'count', title: `${shot.results.length} version${shot.results.length === 1 ? '' : 's'}` }, String(shot.results.length))] : [];
    const bar = job?.state === 'rendering' ? [h('div', { className: 'track' }, progressEl(h('div', { className: 'fill' }), shot.id, job.done))] : [];
    return h(
      'section',
      { className: 'render' },
      h('div', { className: 'picture', title: 'Its versions and shape', onclick: () => renders.versions(shot.id) }, picture, ...count, ...bar),
      h('div', { className: 'line' }, h('span', { className: 'hint' }, title), ...actions),
    );
  });
  const options = renderOptions
    ? [
        h(
          'div',
          { className: 'render-options' },
          ...folderRow(ctx, 'renders'),
          h('div', { className: 'row' }, h('span', { className: 'hint' }, 'Background'), button('Edit…', ctx.openSettings, "The design's background and photo sphere, for its 3D view and every render: Settings")),
          h('div', { className: 'row' }, h('span', { className: 'hint' }, 'Light'), button('Edit…', ctx.openRenderLight, 'The light every render of this file takes: Settings, Light, Rendering')),
          h('p', { className: 'hint' }, 'Each render keeps its camera; background and light are the design’s. Render again renders that view with the model as it is now and saves itself. Full pictures stay until the page reloads (and in the folder they are saved to); small copies are saved in the file.'),
        ),
      ]
    : [];
  const cog = Object.assign(tool('settings', 'Where renders are saved, background, light', () => ((renderOptions = !renderOptions), renderUI(ctx))), { className: `icon${renderOptions ? ' on' : ''}` });
  return [
    h('div', { className: 'head' }, h('h3', {}, 'Renders'), cog, closeButton('Close the renders', renders.toggle)),
    h('div', { className: 'render-shoot' }, button('Snapshot', ctx.renderImage, 'The view as a PNG at once, as it is drawn (transparent background, no grid or selection)'), h('button', { className: 'primary', onclick: renders.shoot, title: 'Render the view nicely (path traced); renders queue up' }, 'Render nicely')),
    ...options,
    ...shots,
  ];
}

/** A render's progress, marked so `showRenderProgress` updates it in place. */
const progressEl = <T extends HTMLElement>(el: T, id: string, done: number) => ((el.dataset.progress = id), setProgress(el, done), el);
const percent = (id: string, done: number) => progressEl(h('span'), id, done);
const setProgress = (el: HTMLElement, done: number) => {
  const pct = `${Math.floor(done * 100)} %`;
  if (el.classList.contains('fill')) el.style.width = `${done * 100}%`;
  else if (el.classList.contains('ring')) el.style.setProperty('--done', String(done)), (el.parentElement ?? el).setAttribute('title', `${el.dataset.title} · ${pct} · ${el.dataset.queue}`);
  else el.textContent = pct;
  return el;
};

/** A render's progress shown again in place: drawing the panel anew would close an open dropdown. */
export function showRenderProgress(id: string, done: number) {
  for (const el of document.querySelectorAll<HTMLElement>(`[data-progress="${id}"]`)) setProgress(el, done);
}

/** Where files of `kind` go: Downloads, or a folder that keeps every version (next to the document, its folder there, or picked); none: this browser cannot pick folders. */
export function folderRow(ctx: { exportFolder: UIContext['exportFolder']; pickExportFolder: UIContext['pickExportFolder'] }, kind: ExportKind): HTMLElement[] {
  const { to, lost, saved, can, folder } = ctx.exportFolder(kind);
  if (!can) return [];
  const unsaved = saved ? '' : ' (save the document first)';
  // lost: shown as such (`lost`, left out of the open list) and on top of the list again (`again`): choosing it picks
  // that place again (a picked folder: its picker)
  const missing = `${to?.name}: missing, pick again`;
  const options = { ...(to && lost ? { lost: missing, again: missing } : {}), downloads: 'Downloads', beside: `Next to the document${unsaved}`, folder: `./${folder}${unsaved}`, ...(to?.kind === 'picked' ? { picked: to.name } : {}), pick: 'Pick a folder…' };
  const pick = (to: ExportTo, again?: boolean) => ctx.pickExportFolder(kind, to, again);
  const list = select<string>(to && lost ? 'lost' : (to?.kind ?? 'downloads'), options, (v) => (v === 'again' ? pick(to!.kind, to!.kind === 'picked') : v === 'pick' ? pick('picked', true) : pick(v as ExportTo)));
  for (const o of list.options) (o.disabled = !saved && (o.value === 'beside' || o.value === 'folder')), (o.hidden = o.value === 'lost');
  list.title = `Where these files are saved: a folder that keeps every version${to ? ` (now ${to.name})` : ''}, or Downloads. A saved design uses ./${folder} unless told otherwise (its name: Settings → Export); next to the document and ./${folder} ask once for the document's folder`;
  if (lost) list.classList.add('invalid');
  return [h('div', { className: 'row' }, h('span', { className: 'hint' }, 'Save to'), list)];
}

/**
 * The material of the selected bodies or groups: a list to pick from (`inherited`: what they get without one), New and
 * Edit open the materials dialog; looks are edited only there.
 */
function materialRows(ctx: UIContext, ids: string[], inherited: string, lead: HTMLElement[] = [], heading = true): Node[] {
  const { doc } = ctx;
  const objects = [...doc.bodies, ...doc.groups].filter((x) => ids.includes(x.id));
  const same = objects.every((x) => x.material === objects[0]?.material) ? objects[0]?.material : undefined;
  const option = (value: string, text: string) => h('option', { value, textContent: text, selected: value === (same ?? '') });
  const chapter = (label: string, materials: Material[]) => (materials.length ? [h('optgroup', { label }, ...materials.map((m) => option(m.id, m.name)))] : []);
  // the same chapters, in the same order, as the materials dialog
  const list = h('select', { title: 'Its material' }, option('', inherited), ...chapter('In this file', doc.materials), ...STANDARD_SECTIONS.flatMap(([name, materials]) => chapter(name, materials)), option('new', '+ New…'));
  list.onchange = () => (list.value === 'new' ? ctx.openMaterials(true) : ctx.setMaterialOf(ids, list.value || undefined));
  // one body whose material has an overlay: where it lies (picked in the view), and a quarter turn
  const body = ids.length === 1 ? doc.bodies.find((b) => b.id === ids[0]) : undefined;
  const placing = body && lookOf(doc, body).surface
    ? [
        Object.assign(tool('target', 'Place its overlay: click where its middle goes (a face: grain and rings lie on it); it shows on the body while you point', () => ctx.placeSurface(body.id)), { className: 'icon' }),
        Object.assign(tool('rotate', lookOf(doc, body).surface?.brushed === 'radial' ? 'Turn its rings onto the next pair of faces (three times: back where they were)' : 'Turn its overlay: grain across, then onto the next pair of faces (six times: back where it was)', () => ctx.spinSurface(body.id)), { className: 'icon' }),
      ]
    : [];
  return [...(heading ? [h('h3', {}, 'Material')] : []), h('div', { className: 'row material' }, ...lead, list, ...placing, tool('material', 'Edit material…', () => ctx.openMaterials()))];
}

/** An image's card: name, Delete; width (mm), opacity, a colour shown transparent (and how far off still counts), Calibrate. */
function imagePanel(ctx: UIContext, i: number): Node[] {
  const { doc } = ctx;
  const im = doc.images[i];
  const at = (key: string) => ['images', String(i), key];
  // sliders: live, one undo step per drag
  const slider = (key: 'opacity' | 'tolerance', title: string) => {
    let live = false;
    const el = h('input', { type: 'range', min: '0', max: '1', step: '0.01', value: String(im[key]), title });
    el.oninput = () => (ctx.setValue(at(key), +el.value, live), (live = true));
    el.onchange = () => (live = false);
    return el;
  };
  const width = h('input', { value: String(+im.width.toFixed(3)), title: 'Width in mm (Calibrate sets it from two points)' });
  width.onchange = () => +width.value > 0 && ctx.commit(setIn(doc, at('width'), +width.value));
  const colour = h('input', { type: 'color', value: im.key ?? '#ffffff', title: 'This colour is shown transparent', className: 'color' });
  colour.onchange = () => ctx.commit(setIn(doc, at('key'), colour.value));
  return [
    h('div', { className: 'head' }, input(`images.${i}.name`, im.name, (name) => ctx.commit(setIn(doc, at('name'), name))), deleteButton('Delete the image (sketches on it lose their plane)', () => ctx.commit({ ...doc, images: doc.images.filter((x) => x !== im) }))),
    h('div', { className: 'row' }, h('label', { className: 'field' }, h('span', {}, 'Width mm'), width), button('Calibrate', () => ctx.calibrate(im.id), 'Click two points on the picture, then type their real distance')),
    h('div', { className: 'row' }, ...[0, 1, 2].map((k) => {
      const el = h('input', { value: String(+im.frame.o[k].toFixed(3)), title: `Its middle along ${'XYZ'[k]}, mm` });
      el.onchange = () => Number.isFinite(+el.value) && ctx.commit(setIn(doc, ['images', String(i), 'frame', 'o', String(k)], +el.value));
      return h('label', { className: 'field' }, h('span', { innerHTML: axisHtml('XYZ'[k]) }), el);
    }), tool('rotate', 'Rotate it around its middle', ctx.rotateTool)),
    h('div', { className: 'row' }, h('span', {}, 'Opacity'), slider('opacity', 'How much it hides what lies behind it')),
    h('div', { className: 'row' }, h('span', {}, 'Transparent'), colour, ...(im.key ? [slider('tolerance', 'How far off the colour still turns transparent'), button('×', () => ctx.commit(setIn(doc, at('key'), null)), 'No colour transparent')] : [])),
    h('div', { className: 'row' }, button('Draw on it', () => ctx.drawOn(im.id), 'A new sketch on it, opened (drawing tools also draw on it directly)')),
    h('p', { className: 'hint' }, 'A picture to draw over, on the plane it was dropped on; a PNG keeps its own transparency. Drag it to move it, a corner to resize it (Alt: from its middle). Calibrate: two points on it and their real distance. Its corners, edge middles, edges and centre are snap points; sketches on it follow it (its middle).'),
  ];
}

/** What a body without its own material gets, as the list's first entry. */
function inheritedLabel(ctx: UIContext, body: Body) {
  const bare = { ...body, material: undefined };
  const m = setLook(ctx.doc, bare) as Material | undefined;
  return m ? `From its group${m.name ? `: ${m.name}` : ''}` : 'Material: Colour only';
}

/** A drawing's own name, typed in place (empty: the name from what it shows); its section lines on other drawings show it. */
function viewNameField(ctx: UIContext, v: SheetView, i: number, setViews: (fn: (v: SheetView) => SheetView) => void) {
  const el = input(`sheets.${i}.views.${v.id}.name`, v.name ?? '', (text) => setViews(({ name: _, ...rest }) => (text ? { ...rest, name: text } : rest)), undefined, true);
  el.placeholder = viewName(ctx.doc, { ...v, name: undefined });
  el.title = 'Its name (its section lines on other drawings show it); empty: from what it shows and where it looks from';
  return el;
}

/** A drawing's name: the objects it was made of (their names, two at most), then where it looks from; of all shown objects: where it looks from. */
function viewName(doc: Doc, v: SheetView) {
  if (v.name) return v.name;
  const names = v.show.flatMap((id) => [...doc.bodies, ...doc.groups].find((o) => o.id === id)?.name ?? []);
  if (v.detail) return `Detail${names.length ? ` of ${names.slice(0, 2).join(', ')}${names.length > 2 ? ' …' : ''}` : ''}`;
  if (!names.length) return VIEW_NAMES[v.dir];
  return `${names.slice(0, 2).join(', ')}${names.length > 2 ? ' …' : ''} ${VIEW_NAMES[v.dir].toLowerCase()}`;
}

/**
 * The Drawings workspace's right column (`part` 'side'): what is selected on the page placed and sized (a drawing: its
 * settings too), else the selected pages' settings (a title block's own page: the block's); its floating panel
 * (`part` 'float'): the options of what is selected (a dimension's, a line's, a section line's), of a text while it is
 * typed in place its look.
 */
function drawingsPanel(ctx: UIContext, part: 'side' | 'float' = 'side'): Node[] {
  const sheets = ctx.doc.sheets ?? [];
  const float = part === 'float';
  // a title block's own page: the block's texts and pictures as a page's
  const editing = ctx.drawings.editingBlock;
  const b = editing ? titleBlockOf(ctx.doc, editing) : null;
  const i = sheets.findIndex((s) => s.id === ctx.drawings.open);
  const s: Sheet | undefined = b ? { id: b.id, name: b.name, paper: 'A4', landscape: false, size: b.size, titleBlock: '', fields: {}, hidden: true, views: [], texts: b.texts, dims: [], images: b.images, block: true } : sheets[i];
  if (!s) return float ? [] : [h('p', { className: 'hint' }, 'No pages yet: + New page in the Drawings tab makes an empty one.')];
  // a text typed in place: its look floats
  const typed = s.texts.find((t) => t.id === ctx.drawings.typing);
  if (typed) return float ? textFloat(ctx, s, typed) : textPanel(ctx, [typed]);
  // shapes drawn on it selected: their look
  const k = ctx.shapes.length ? ctx.doc.sketches.findIndex((x) => x.plane.kind === 'sheet' && x.plane.sheet === s.id && x.shapes.some((q) => ctx.shapes.includes(q.id))) : -1;
  if (k >= 0) return linePanel(ctx, k, part);
  // what is selected on the paper: placed and sized under its panel's head
  const placed = ([head, ...rest]: Node[]) => (float ? [] : [head, ...paperFields(ctx), ...rest]);
  const views = s.views.filter((v) => ctx.drawings.chosen.includes(v.id));
  if (views.length) return placed(viewPanel(ctx, s, i, views));
  const texts = s.texts.filter((t) => ctx.drawings.chosen.includes(t.id));
  if (texts.length) return placed(textPanel(ctx, texts));
  const dims = s.dims.filter((d) => ctx.drawings.chosen.includes(d.id));
  if (dims.length) return float ? dimPanel(ctx, s, dims, part) : placed(dimPanel(ctx, s, dims, part));
  if (ctx.drawings.chosen.includes(SCALE_BAR)) return placed([h('div', { className: 'head' }, h('span', { className: 'title' }, 'Linear scale'), deleteButton('Delete the linear scale (Linear scale in the page settings brings it back)', () => ctx.drawings.removeViews([SCALE_BAR]))), h('p', { className: 'hint' }, withKeys("A bar per scale of the page's straight drawings · drag it on the page · [{delete}] removes it"))]);
  const marks = (s.marks ?? []).filter((m) => ctx.drawings.chosen.includes(m.id));
  if (marks.length) return markPanel(ctx, s, i, marks, part);
  const squircles = ctx.drawings.chosen.filter((id) => backdropView(id));
  if (squircles.length) return placed([h('div', { className: 'head' }, h('span', { className: 'title' }, squircles.length === 1 ? 'Squircle' : `${squircles.length} squircles`), deleteButton('Delete (Squircle in its drawing\'s panel brings it back)', () => ctx.drawings.removeViews(squircles))), h('p', { className: 'hint' }, withKeys('Behind a drawing with shadows · drag it to move · a corner sizes it ([Alt] from the middle) · [{delete}] removes it'))]);
  const images = (s.images ?? []).filter((im) => ctx.drawings.chosen.includes(im.id));
  if (images.length) return placed(pagePicturePanel(ctx, images));
  if (float) return [];
  if (b) return blockPanel(ctx, b);
  const pages = sheets.filter((x) => ctx.drawings.pages.includes(x.id));
  return placed(pagePanel(ctx, pages.length ? pages : [s]));
}

/** Pictures selected on a page (a title block's own page: the block's): what they are, delete (L / H above size them). */
function pagePicturePanel(ctx: UIContext, images: PageImage[]): Node[] {
  const ids = images.map((im) => im.id);
  return [
    h('div', { className: 'head' }, h('span', { className: 'title' }, images.length === 1 ? 'Picture' : `${images.length} pictures`), deleteButton(`Delete ${images.length === 1 ? 'this picture' : 'these pictures'} (undo brings ${images.length === 1 ? 'it' : 'them'} back)`, () => ctx.drawings.removeViews(ids))),
    h('p', { className: 'hint' }, withKeys('Drag it on the page to move it · L / H size it, its shape kept · [{delete}] removes it')),
  ];
}

/**
 * The title block edited on its own page, when nothing on it is selected: its name, size, the page border with it,
 * a preset's original back; what its texts' {variables} do.
 */
function blockPanel(ctx: UIContext, b: TitleBlock): Node[] {
  const save = (next: TitleBlock) => ctx.commit(withBlock(ctx.doc, next));
  const size = (k: 0 | 1) => {
    const el = input(`blocks.${b.id}.size.${k}`, String(b.size[k]), (text) => {
      const n = Number(text);
      if (n > 0) save({ ...b, size: (k ? [b.size[0], n] : [n, b.size[1]]) as [number, number] });
      else ctx.notify('Size: mm, more than 0');
    });
    return h('label', { className: 'field' }, h('span', {}, k ? 'H' : 'W'), el);
  };
  const preset = b.id in PRESETS;
  return [
    h('div', { className: 'head' }, input(`blocks.${b.id}.name`, b.name, (name) => save({ ...b, name }))),
    h('div', { className: 'row' }, size(0), size(1)),
    ...(preset ? [h('div', { className: 'row' }, button('As built in', () => ctx.commit({ ...ctx.doc, titleBlocks: (ctx.doc.titleBlocks ?? []).filter((x) => x.id !== b.id), sketches: ctx.doc.sketches.filter((x) => !(x.plane.kind === 'sheet' && x.plane.sheet === b.id)) }), 'This preset as built in again (your changes go; undo brings them back)'))] : []),
    h('p', { className: 'hint' }, "Editing the title block: every page using it shows the changes. Draw its lines with the drawing tools, place texts with the Text tool, drop pictures onto it. In its texts {title}, {scale}, {sheet}, {sheets}, {date}, {documentName} (the file's name) and {lastSaved} fill in; any other {variable} is a value each page types. ✓ goes back to the page."),
  ];
}

/**
 * Shapes selected in sketch `k` on a page: `part` 'side' what they are, one's place and size; 'float' their look there
 * (width, colour, dashes, an open line's arrowheads), each change for all.
 */
function linePanel(ctx: UIContext, k: number, part: 'side' | 'float'): Node[] {
  const sketch = ctx.doc.sketches[k];
  const shapes = sketch.shapes.filter((q) => ctx.shapes.includes(q.id));
  const set = (patch: LinePen) => ctx.commit(setIn(ctx.doc, ['sketches', String(k), 'shapes'], sketch.shapes.map((q) => (ctx.shapes.includes(q.id) ? { ...q, pen: { ...q.pen, ...patch } } : q))));
  /** What all of them have; undefined: they differ. */
  const same = <T,>(get: (p: LinePen) => T) => (shapes.every((q) => get(q.pen ?? {}) === get(shapes[0].pen ?? {})) ? get(shapes[0].pen ?? {}) : undefined);
  const width = same((p) => p.width);
  const widthField = input(`sketches.${k}.pen.width`, width === undefined ? '' : String(width), (text) => {
    const w = Number(text);
    if (!text) set({ width: undefined });
    else if (w > 0) set({ width: w });
    else ctx.notify('Width: mm, more than 0');
  }, undefined, true);
  widthField.placeholder = shapes.some((q) => q.pen?.width !== width) ? 'mixed' : String(PENS.drawn.width);
  const color = same((p) => p.color) ?? '#000000';
  const swatch = h('input', { type: 'color', value: color, className: 'color', title: 'Its colour', onchange: () => set({ color: swatch.value }) });
  const dash = same((p) => p.dash ?? 'solid');
  const DASHES = { solid: 'Solid', dashed: 'Dashed', dotted: 'Dotted', dashdot: 'Dash-dot' } as const;
  const dashes = h('span', { className: 'segmented' }, ...(Object.keys(DASHES) as (keyof typeof DASHES)[]).map((d) => h('button', { className: dash === d ? 'on' : '', title: `${DASHES[d]}`, onclick: () => set({ dash: d === 'solid' ? undefined : d }) }, DASHES[d])));
  const open = shapes.filter((q) => q.kind === 'line');
  if (part === 'side')
    return [
      h('div', { className: 'head' }, h('span', { className: 'title' }, shapes.length === 1 ? 'Line' : `${shapes.length} lines`)),
      ...(shapes.length === 1 ? shapeFields(ctx, `sketches.${k}.shapes.${sketch.shapes.indexOf(shapes[0])}`, shapes[0], true, false) : []),
      h('p', { className: 'hint' }, 'Its look in the panel over the page (width in mm; empty: thin, 0.35)'),
    ];
  // the width scrubbed by dragging it or its label (one undo step)
  const widthName = h('span', {}, 'Width');
  const pens = (w: number) => sketch.shapes.map((q) => (ctx.shapes.includes(q.id) ? { ...q, pen: { ...q.pen, width: +w.toFixed(3) } } : q));
  scrub(widthName, widthField, () => widthField.value || String(PENS.drawn.width), 'mm', ctx.minStep, (text, live) => {
    const w = parseFloat(text);
    if (w > 0) ctx.setValue(['sketches', String(k), 'shapes'], pens(w), live);
  }, () => (widthField.focus(), widthField.select()));
  return [
    h('div', { className: 'row' }, h('label', { className: 'field' }, widthName, widthField), swatch),
    h('div', { className: 'row' }, dashes),
    ...(open.length ? [toggleRow('Arrow at the start', 'An arrowhead at its first point', open.every((q) => q.pen?.start) || (open.some((q) => q.pen?.start) ? undefined : false), (on) => set({ start: on || undefined })), toggleRow('Arrow at the end', 'An arrowhead at its last point', open.every((q) => q.pen?.end) || (open.some((q) => q.pen?.end) ? undefined : false), (on) => set({ end: on || undefined }))] : []),
  ];
}

/**
 * A field for the decimal places dimensions show: empty takes the one above (`inherited`, shown greyed; undefined:
 * they differ), else 0 to 6.
 */
function decimalsField(ctx: UIContext, path: string, now: number | undefined | null, inherited: number, set: (n: number | undefined) => void, title: string) {
  const el = input(path, now === undefined || now === null ? '' : String(now), (text) => {
    const n = Number(text);
    if (!text) set(undefined);
    else if (Number.isInteger(n) && n >= 0 && n <= 6) set(n);
    else ctx.notify('Decimals: a whole number from 0 to 6, or empty');
  }, undefined, true);
  Object.assign(el, { placeholder: now === null ? 'mixed' : String(inherited), title });
  return h('label', { className: 'field' }, h('span', {}, 'Decimals'), el);
}

/** A list of dimension styles, labelled: none chosen takes the one above (`inherited`, from `above`); null: they differ. */
function styleField(now: DimStyle | undefined | null, inherited: DimStyle, above: string, set: (style: DimStyle | undefined) => void) {
  const options = { ...(now === null ? { mixed: 'mixed' } : {}), '': `As ${above} (${DIM_STYLES[inherited]})`, ...DIM_STYLES } as Record<string, string>;
  return h('label', { className: 'pair' }, h('span', { className: 'hint' }, 'Dimension style'), select<string>(now === null ? 'mixed' : (now ?? ''), options, (v) => v !== 'mixed' && set((v || undefined) as DimStyle | undefined)));
}

/** Dimensions selected on a page: what the round ones show (Ø or R), how the linear ones measure, their decimals, delete. */
function dimPanel(ctx: UIContext, s: Sheet, dims: Dimension[], part: 'side' | 'float'): Node[] {
  const switches = <K extends string>(label: string, of: Dimension[], key: 'kind' | 'dir', options: [K, string, string][]) =>
    of.length ? [h('span', { className: 'pair' }, h('span', { className: 'hint' }, label), h('span', { className: 'segmented' }, ...options.map(([k, text, title]) => h('button', { className: of.every((d) => d[key] === k) ? 'on' : '', title: `${title}`, onclick: () => ctx.drawings.setDims(of.map((d) => d.id), (d) => ({ ...d, [key]: k })) }, text))))] : [];
  const one = dims.length === 1;
  if (part === 'side')
    return [
      h('div', { className: 'head' }, h('span', { className: 'title' }, one ? 'Dimension' : `${dims.length} dimensions`), deleteButton(`Delete ${one ? 'this dimension' : 'these dimensions'} (undo brings ${one ? 'it' : 'them'} back)`, () => ctx.drawings.removeViews(dims.map((d) => d.id)))),
      h('p', { className: 'hint' }, withKeys('Drag it on the page: a line further off or nearer, a value elsewhere · double-click: its text · its options in the panel over the page · [{delete}] removes it')),
    ];
  // all on one line
  return [
    h(
      'div',
      { className: 'one-line' },
      ...switches('Shows', dims.filter((d) => d.kind === 'diameter' || d.kind === 'radius'), 'kind', [['diameter', 'Ø', 'Its diameter (a thread: its size)'], ['radius', 'R', 'Its radius']]),
      ...switches('Measures', dims.filter((d) => d.kind === 'linear'), 'dir', [['h', 'Across', 'The horizontal distance'], ['v', 'Up', 'The vertical distance'], ['aligned', 'Along', 'The distance along the points']]),
      decimalsField(ctx, `dims.${dims[0].id}.decimals`, dims.every((d) => d.decimals === dims[0].decimals) ? dims[0].decimals : null, s.views.find((v) => v.id === dims[0].view)?.decimals ?? s.decimals ?? ctx.doc.decimals ?? ctx.drawings.defaults.decimals, (decimals) => ctx.drawings.setDims(dims.map((d) => d.id), (d) => ({ ...d, decimals })), 'Decimal places its value shows (empty: as its drawing)'), styleField(dims.every((d) => d.dimStyle === dims[0].dimStyle) ? dims[0].dimStyle : null, s.views.find((v) => v.id === dims[0].view)?.dimStyle ?? s.dimStyle ?? ctx.doc.dimStyle ?? ctx.drawings.defaults.dimStyle, 'its drawing', (dimStyle) => ctx.drawings.setDims(dims.map((d) => d.id), (d) => ({ ...d, dimStyle }))),
    ),
  ];
}

/** Section lines selected on a page: their letter, delete. */
function markPanel(ctx: UIContext, s: Sheet, i: number, marks: SectionMark[], part: 'side' | 'float'): Node[] {
  const ids = marks.map((m) => m.id);
  const one = marks.length === 1;
  const letter = input(`sheets.${i}.marks.letter`, marks.every((m) => m.letter === marks[0].letter) ? marks[0].letter : '', (text) => text.trim() && ctx.commit(setIn(ctx.doc, ['sheets', String(i), 'marks'], (s.marks ?? []).map((m) => (ids.includes(m.id) ? { ...m, letter: text.trim() } : m)))));
  const of = s.views.find((v) => v.id === marks[0].of);
  if (part === 'float') return [h('div', { className: 'row' }, h('label', { className: 'field' }, h('span', {}, 'Letter'), letter))];
  return [
    h('div', { className: 'head' }, h('span', { className: 'title' }, one ? `Section line ${marks[0].letter}–${marks[0].letter}` : `${marks.length} section lines`), deleteButton(`Delete ${one ? 'this section line' : 'these section lines'} (the section stays; undo brings ${one ? 'it' : 'them'} back)`, () => ctx.drawings.removeViews(ids))),
    h('p', { className: 'hint' }, withKeys(`Where ${one && of ? viewName(ctx.doc, of) : 'its drawing'}'s section cuts, following it as it moves (ISO 128-40: thin dash-dot, thick ends, arrows looking at what is kept). Made when a drawing gets a section; [{delete}] removes it alone.`)),
  ];
}

/** Texts selected on a page (or typed in place): what they are, delete; they are typed and styled in place (see `textFloat`). */
function textPanel(ctx: UIContext, texts: SheetText[]): Node[] {
  const ids = texts.map((t) => t.id);
  return [
    h('div', { className: 'head' }, h('span', { className: 'title' }, texts.length === 1 ? 'Text' : `${texts.length} texts`), deleteButton(`Delete ${texts.length === 1 ? 'this text' : 'these texts'} (undo brings ${texts.length === 1 ? 'it' : 'them'} back)`, () => ctx.drawings.removeViews(ids))),
    h('p', { className: 'hint' }, ctx.drawings.typing ? 'Typing it on the page: its look in the panel over the page (letters selected there: theirs) · Enter keeps it, Shift + Enter breaks the line, Esc as it was' : "Double-click it on the page to type and style it · {title}, {scale}, {sheet}, {sheets}, {date}, {documentName}, {lastSaved} and the title block's {variables} fill in, $parameters too ($ply, {$ply * 2}); typing { or $ offers them"),
  ];
}

/** Text `t` on page `s` typed in place: its look, for the letters selected in it, else for all of it (see `textStyleBar`). */
function textFloat(ctx: UIContext, s: Sheet, t: SheetText): Node[] {
  // on the design as it is then: adding a font (awaited) changes it in between
  const setText = (fn: (t: SheetText) => SheetText) => {
    const doc = latest!.doc;
    if (s.block) return ctx.commit(withBlock(doc, { ...titleBlockOf(doc, s.id), texts: titleBlockOf(doc, s.id).texts.map((x) => (x.id === t.id ? fn(x) : x)) }));
    const k = doc.sheets!.findIndex((x) => x.id === s.id);
    ctx.commit(setIn(doc, ['sheets', String(k), 'texts'], doc.sheets![k].texts.map((x) => (x.id === t.id ? fn(x) : x))));
  };
  return [textStyleBar(t, (patch) => setText((x) => restyled(x, patch, measureWidth)), (patch) => ctx.drawings.previewTexts([t.id], patch))];
}

/** The objects list of a drawing's settings unfolded (folded at first). */
/** Groups opened in a drawing's object list (see `viewPanel`), this session. */
const openHere = new Set<string>();
let objectsOpen = false;

/** A switch row: its label, and a checkbox; `on` undefined: some of what it sets are on, some off. */
function toggleRow(label: string, title: string, on: boolean | undefined, set: (on: boolean) => void, disabled = false) {
  const box = h('input', { type: 'checkbox', checked: !!on, indeterminate: on === undefined, disabled, onchange: () => set(box.checked) });
  return h('label', { className: 'row toggle', title }, h('span', {}, label), box);
}

/** Pages' settings, each set for all of them: name (one page), paper, title block and its values (mixed ones empty). */
function pagePanel(ctx: UIContext, list: Sheet[]): Node[] {
  const { doc } = ctx;
  const ids = list.map((s) => s.id);
  const one = list.length === 1 ? list[0] : null;
  const setAll = (fn: (s: Sheet) => Sheet) => ctx.commit({ ...doc, sheets: (doc.sheets ?? []).map((s) => (ids.includes(s.id) ? fn(s) : s)) });
  /** What all of them have; undefined: they differ. */
  const same = <T,>(get: (s: Sheet) => T) => (list.every((s) => get(s) === get(list[0])) ? get(list[0]) : undefined);
  const mixed = <T extends string>(now: T | undefined, options: Record<T, string>, set: (v: T) => void) => select<T | ''>(now ?? '', { ...(now === undefined ? { '': 'mixed' } : {}), ...options } as Record<T | '', string>, (v) => v && set(v));
  const papers = Object.fromEntries(Object.keys(PAPERS).map((k) => [k, k])) as Record<Paper, string>;
  const blocks = titleBlocks(doc);
  const block = same((s) => s.titleBlock);
  const choose = mixed(block, { ...Object.fromEntries(blocks.map((b) => [b.id, b.name])), '+': 'New title block…' }, (v) => {
    if (v !== '+') return setAll((s) => ({ ...s, titleBlock: v })), ctx.drawings.rememberBlock(v);
    // a copy of the one they have (else ISO), theirs at once, opened to edit
    const from = titleBlockOf(doc, block ?? 'iso');
    const made = { ...from, id: newId(), name: `Title block ${blocks.length + 1}` };
    ctx.commit({ ...doc, titleBlocks: [...(doc.titleBlocks ?? []), made], sheets: (doc.sheets ?? []).map((s) => (ids.includes(s.id) ? { ...s, titleBlock: made.id } : s)) });
    ctx.drawings.editBlock(made.id);
  });
  const edit = Object.assign(button('✎', () => block && ctx.drawings.editBlock(block), block ? 'Edit this title block, as in a sketch: its lines and texts (a new {variable} in a text becomes a value here)' : 'The pages have different title blocks'), { disabled: !block });
  // one made in the design (not a preset): deleted, its pages back on ISO 7200
  const mine = block && !(block in PRESETS) ? titleBlockOf(doc, block) : null;
  const own = mine && deleteButton(`Delete the title block ${mine.name}; pages with it get ISO 7200 (undo brings it back)`, () => ctx.commit({ ...doc, titleBlocks: (doc.titleBlocks ?? []).filter((b) => b.id !== mine.id), sheets: (doc.sheets ?? []).map((s) => (s.titleBlock === mine.id ? { ...s, titleBlock: 'iso' } : s)) }));
  // their title blocks' values; the title (the page's name) only for one page
  const keys = [...new Set(list.flatMap((s) => variables(titleBlockOf(doc, s.titleBlock).texts)))].filter((k) => one || k !== 'title');
  const fields = keys.map((key) => {
    const now = same((s) => fieldOf(s, key));
    // the title is the page's name: one line; the others as typed, Shift + Enter breaks a line ($parameters complete)
    // on the pages after them too, where they had the same value
    const apply = (text: string) => ctx.commit({ ...doc, sheets: withValueOnward(doc.sheets ?? [], ids, key, text) });
    const el = key === 'title' ? input(`pages.fields.${key}`, now ?? '', apply) : wordsField(now ?? '', apply);
    Object.assign(el.dataset, { complete: '', path: `pages.fields.${key}` }); // the focus found again after a rebuild (Tab from field to field)
    el.placeholder = now === undefined ? 'mixed' : (FIELDS[key] ?? '');
    return h('div', { className: 'row' }, h('label', { className: 'field' }, h('span', {}, key), el));
  });
  return [
    one
      ? h('div', { className: 'head' }, input(`sheets.${ids[0]}.name`, one.name, (name) => setAll((s) => ({ ...s, name }))), deleteButton(`Delete the page ${one.name} (undo brings it back)`, () => ctx.drawings.remove(one.id)))
      : h('div', { className: 'head' }, h('span', { className: 'title' }, `${list.length} pages`)),
    h('div', { className: 'row' }, mixed(same((s) => s.paper), papers, (v) => setAll((s) => ({ ...s, paper: v }))), mixed(same((s) => (s.landscape ? 'landscape' : 'portrait')), { portrait: 'Portrait', landscape: 'Landscape' }, (v) => setAll((s) => ({ ...s, landscape: v === 'landscape' })))),
    h('div', { className: 'row' }, choose, edit, ...(own ? [own] : [])),
    toggleRow('Border', 'The border around the paper (ISO 5457: 20 mm left, 10 mm elsewhere)', same((s) => s.border ?? titleBlockOf(doc, s.titleBlock).border), (border) => setAll((s) => ({ ...s, border }))),
    // above the title block at first; moved on the page as one, Del removes it
    toggleRow('Linear scale', 'A scale bar per scale of its straight drawings, stacked, above the title block (drag it anywhere; Del removes it)', same((s) => !!s.scaleBar), (on) => setAll((s) => ({ ...s, scaleBar: on ? { at: (([x, y]) => [x, y + titleBlockOf(doc, s.titleBlock).size[1] + 5] as [number, number])(frame(s, titleBlockOf(doc, s.titleBlock)).origin) } : undefined }))),
    h('div', { className: 'row' }, decimalsField(ctx, 'pages.decimals', list.every((s) => s.decimals === list[0].decimals) ? list[0].decimals : null, doc.decimals ?? ctx.drawings.defaults.decimals, (decimals) => setAll((s) => ({ ...s, decimals })), "Decimal places its dimensions show (empty: the document's, set in Settings)")), h('div', { className: 'row' }, styleField(list.every((s) => s.dimStyle === list[0].dimStyle) ? list[0].dimStyle : null, doc.dimStyle ?? ctx.drawings.defaults.dimStyle, 'the document', (dimStyle) => setAll((s) => ({ ...s, dimStyle })))),
    ...(fields.length ? [h('h3', {}, 'Title block'), ...fields] : []),
    h('p', { className: 'hint' }, `${one ? '' : 'Each change goes to all selected pages. '}A value per {variable} in the title block's texts; {title} is the page's name, {scale}, {sheet}, {sheets}, {date}, {documentName} and {lastSaved} fill in by themselves. A value typed goes on to the pages after it that had the same (a page's own value stays); a new page takes the last page's values. A double-click on a value on the paper edits it there too; Shift or ⌘ / Ctrl click in the Drawings tab selects more pages.`),
  ];
}

/** The selected drawings' settings, each set for all of them: seen from, scale, hidden lines, locked, the objects shown. */
function viewPanel(ctx: UIContext, s: Sheet, i: number, views: SheetView[]): Node[] {
  const { doc } = ctx;
  const ids = views.map((v) => v.id);
  const commit = (next: SheetView[]) => ctx.commit(setIn(doc, ['sheets', String(i), 'views'], next));
  const setViews = (fn: (v: SheetView) => SheetView) => commit(s.views.map((v) => (ids.includes(v.id) ? fn(v) : v)));
  /** What all of them have; undefined: they differ. */
  const same = <T,>(get: (v: SheetView) => T) => (views.every((v) => get(v) === get(views[0])) ? get(views[0]) : undefined);
  const locked = views.some((v) => v.locked);
  const dirNow = same((v) => v.dir);
  const dir = select<ViewDir | ''>(dirNow ?? '', { ...(dirNow ? {} : { '': 'Seen from: mixed' }), ...VIEW_NAMES } as Record<ViewDir | '', string>, (d) => d && setViews((v) => ({ ...v, dir: d })));
  dir.disabled = locked;
  const scaleNow = same((v) => v.scale);
  const setScale = (k: number) => setViews((v) => ({ ...v, scale: k }));
  const scale = input(`sheets.${i}.scale`, scaleNow ? scaleText(scaleNow) : '', (text) => {
    const k = parseScale(text);
    if (k) setScale(k);
    else ctx.notify('Scale: type 1:2, 2:1 or 0.5');
  });
  Object.assign(scale, { placeholder: 'mixed', title: 'Scale: type any (1:2, 2:1, 1:3 …), Enter keeps it, or pick one with the arrow; dragging a corner of a drawing on the page changes it too (Shift: the standard ones). Each drawing has its own.' });
  // the standard scales (ISO 5455) behind its arrow; a pick sets it at once
  const scales = h('select', { className: 'scale-pick', title: 'Pick a standard scale', onchange: () => setScale(SCALES[+scales.value]) }, h('option', { value: '', hidden: true, selected: true }), ...SCALES.map((k, n) => h('option', { value: String(n) }, scaleText(k))));
  // the objects, as the Objects tab lists them (no tool bodies): the eye shows or hides each in these drawings
  const tools = ownersOf(doc);
  const names = new Map([...doc.bodies, ...doc.groups].map((o) => [o.id, o.name]));
  // groups fold here on their own (closed first): open one to show or hide what is inside it
  const closed = new Set(doc.groups.map((g) => g.id).filter((id) => !openHere.has(id)));
  const objects = tree(doc, closed).filter((r) => !tools.has(r.id)).map((r) => {
    const on = same((v) => showsIn(doc, v, r.id));
    const eye = h('button', { className: 'icon', disabled: locked, innerHTML: icon(on === undefined ? 'eyeFaded' : on ? 'eye' : 'eyeOff'), title: on ? 'Hide it in this drawing' : 'Show it in this drawing', onclick: () => setViews((v) => ({ ...withShown(doc, v, r.id, !on), ...ctx.drawings.keepFrame(v.id) })) });
    const toggle = () => (openHere.has(r.id) ? openHere.delete(r.id) : openHere.add(r.id), renderUI(latest!));
    const chevron = r.kind === 'group' ? [h('span', { className: `fold${r.open ? ' open' : ''}`, innerHTML: icon('chevron'), title: r.open ? 'Fold' : 'Show what is inside it', onclick: toggle })] : [];
    const el = h('div', { className: 'listed' }, ...chevron, h('span', { className: `name${r.kind === 'group' ? ' group' : ''}`, ...(r.kind === 'group' ? { onclick: toggle } : {}) }, names.get(r.id) ?? ''), eye);
    el.style.paddingLeft = `${r.depth * 16}px`;
    return el;
  });
  // the objects (no tool bodies) and those shown in all of them
  const bodies = doc.bodies.filter((b) => !tools.has(b.id));
  const displayed = bodies.filter((b) => views.every((v) => showsIn(doc, v, b.id))).length;
  return [
    h('div', { className: 'head' }, views.length === 1 ? viewNameField(ctx, views[0], i, setViews) : h('span', { className: 'title' }, `${views.length} drawings · ${s.name}`), deleteButton(`Delete ${views.length === 1 ? 'this drawing' : `these ${views.length} drawings`} (undo brings ${views.length === 1 ? 'it' : 'them'} back)`, () => ctx.drawings.removeViews(ids))),
    h('div', { className: 'row' }, dir, h('label', { className: 'field' }, h('span', {}, 'Scale'), scale, scales)),
    h('div', { className: 'row' }, decimalsField(ctx, `sheets.${i}.decimals`, views.every((v) => v.decimals === views[0].decimals) ? views[0].decimals : null, s.decimals ?? doc.decimals ?? ctx.drawings.defaults.decimals, (decimals) => setViews((v) => ({ ...v, decimals })), "Decimal places its dimensions show (empty: its page's)")), h('div', { className: 'row' }, styleField(views.every((v) => v.dimStyle === views[0].dimStyle) ? views[0].dimStyle : null, s.dimStyle ?? doc.dimStyle ?? ctx.drawings.defaults.dimStyle, 'its page', (dimStyle) => setViews((v) => ({ ...v, dimStyle })))),
    h('div', { className: 'row' }, button('Automatic dimensions', () => ctx.drawings.autoDimensions(ids), `Add ${views.length === 1 ? 'its' : 'each one\'s'} automatic dimensions again: width, height and holes (those ${views.length === 1 ? 'it lacks' : 'each lacks'}), outside it`), button('Remove dimensions', () => ctx.drawings.removeDimensions(ids), `Remove all ${views.length === 1 ? 'its' : 'their'} dimensions, automatic and placed by hand (undo brings them back)`)),
    ...(views.every((v) => v.detail)
      ? [
          toggleRow('Line to it', 'A line from its circle on the drawing it shows again to it', same((v) => v.detail!.link), (link) => setViews((v) => ({ ...v, detail: { ...v.detail!, link } }))),
          toggleRow('Circle round it', 'Its own circle drawn round it (off: what it shows ends without a line)', same((v) => v.detail!.ring !== false), (ring) => setViews((v) => ({ ...v, detail: { ...v.detail!, ring } }))),
        ]
      : []),
    // its breaks: where each band runs (picture mm), each deletable
    ...(views.length === 1
      ? (views[0].breaks ?? []).map((b, n) => {
          const set = (patch: Partial<typeof b> | null) => setViews((v) => ({ ...v, breaks: (v.breaks ?? []).flatMap((x, m) => (m !== n ? [x] : patch ? [{ ...x, ...patch }] : [])) }));
          const field = (key: 'from' | 'to') => h('label', { className: 'field' }, h('span', {}, key === 'from' ? 'Break from' : 'to'), input(`sheets.${i}.breaks.${n}.${key}`, String(b[key]), (text) => (Number.isFinite(+text) ? set({ [key]: +text }) : ctx.notify('Break: mm'))));
          return h('div', { className: 'row' }, field('from'), field('to'), deleteButton('Delete this break (undo brings it back)', () => set(null)));
        })
      : []),
    toggleRow('Hidden lines', 'Edges hidden behind the objects, thin dashed', same((v) => v.hiddenLines), (on) => setViews((v) => ({ ...v, hiddenLines: on })), locked),
    toggleRow('Shadows', "Its faces shaded grey by how they face the light (from the top left), under its lines: it looks solid", same((v) => !!v.shadows), (on) => setViews(({ shadows: _, ...v }) => (on ? { ...v, shadows: true } : v)), locked),
    ...(views.some((v) => v.shadows) ? [toggleRow('Squircle', 'A light grey squircle behind its shadows: click it on the page to move it, size it by a corner, [{delete}] removes it; on again: round the drawing by itself', same((v) => v.backdrop !== false), (on) => setViews(({ backdrop: _, ...v }) => (on ? v : { ...v, backdrop: false })), locked)] : []),
    toggleRow('Perspective', 'On: seen in perspective (the eye twice its size away); off: straight on (orthographic), as drawings usually are', same((v) => v.perspective), (on) => setViews((v) => ({ ...v, perspective: on })), locked),
    // turned by its blue point on the page: how far, and back
    ...(views.some((v) => v.orbit[0] || v.orbit[1])
      ? [h('div', { className: 'row' }, h('span', { className: 'hint' }, views.length === 1 ? `Turned ↻ ${views[0].orbit[0]}°  ↕ ${views[0].orbit[1]}°` : 'Turned'), Object.assign(button('Straight', () => setViews((v) => ({ ...v, orbit: [0, 0] })), 'Seen straight from where it is set again'), { disabled: locked }))]
      : [h('p', { className: 'hint' }, 'Drag its blue point on the page to turn it.')]),
    toggleRow('Locked', 'On: it stays as it is now, the model\'s changes not taken (its view and objects then cannot change). Off: it follows the model.', same((v) => !!v.locked), (on) => ctx.drawings.lock(ids, on)),
    toggleRow('New objects show', 'Objects made later (and those not set below) show in it', same((v) => v.fresh), (on) => setViews((v) => ({ ...v, fresh: on })), locked),
    ...((doc.sheets ?? []).length > 1 ? [h('div', { className: 'row' }, h('span', {}, 'On page'), select(s.id, Object.fromEntries(doc.sheets!.map((x) => [x.id, x.name])), (to) => ctx.drawings.moveViews(ids, to)))] : []),
    h('h3', {}, 'Section and joints'),
    h('p', { className: 'hint' }, `${views.some((v) => JSON.stringify(v.cut) !== JSON.stringify(NO_CUT)) ? 'Cut by its own section. ' : ''}${views.some((v) => Object.keys(v.joints).length) ? 'Its own joint positions. ' : ''}The Section view and Joint animation drawers at the bottom of the view set ${views.length > 1 ? 'these drawings' : 'this drawing'} (nothing selected: all on the page); cut faces are hatched.`),
    h('div', { className: 'row' }, Object.assign(button('As the model', () => setViews((v) => ({ ...v, cut: NO_CUT, joints: {} })), 'No section of its own, the joints where the model has them'), { disabled: locked })),
    // the objects folded away at first (a long list)
    h('h3', { className: 'fold-head', title: objectsOpen ? 'Fold the objects away' : 'Show the objects, each with an eye', onclick: () => ((objectsOpen = !objectsOpen), renderUI(latest!)) }, h('span', { className: `fold${objectsOpen ? ' open' : ''}`, innerHTML: icon('chevron') }), `Objects displayed ${displayed}/${bodies.length}`),
    ...(objectsOpen ? objects : []),
    h('p', { className: 'hint' }, `${views.length > 1 ? 'Each change goes to all selected drawings. ' : ''}The eye shows or hides an object in ${views.length > 1 ? 'them' : 'it'} (a group: all inside it). Shift or ⌘ / Ctrl click in the Drawings tab or on the page selects more.`),
  ];
}

function selectionPanel(ctx: UIContext): Node[] {
  const n = ctx.selected.length;
  if (n > 1)
    return [
      h('p', { className: 'hint' }, `${n} bodies selected: drag, nudge, duplicate or delete them together; select one to edit it.`),
      ...materialRows(ctx, ctx.selected, 'From their groups'),
      h('h3', {}, 'Boolean'),
      h('p', { className: 'hint' }, 'The first selected body keeps the result; the others become its tool bodies: they move with it and stay editable (selected, they show as red outlines).'),
      h('div', { className: 'aligns' }, ...booleanTools(ctx)),
    ];
  const k = ctx.doc.sketches.findIndex((s) => s.id === ctx.selected[0]);
  if (k >= 0) return sketchPanel(ctx, k);
  const wi = ctx.doc.planes.findIndex((w) => w.id === ctx.selected[0]);
  if (wi >= 0) {
    const w = ctx.doc.planes[wi];
    return [
      h('div', { className: 'head' }, input(`planes.${wi}.name`, w.name, (name) => ctx.commit(setIn(ctx.doc, ['planes', String(wi), 'name'], name))), deleteButton('Delete the work plane (sketches on it lose their plane)', () => ctx.commit({ ...ctx.doc, planes: ctx.doc.planes.filter((x) => x !== w) }))),
      h('div', { className: 'row' }, exprField(ctx, `planes.${wi}.offset`, 'Offset'), ...(w.mode !== 'points' && w.axis && !w.points.length ? [exprField(ctx, `planes.${wi}.turn`, 'Turn °', true)] : []), button('✎', () => ctx.editPlane(w.id), 'Edit it in its panel: how it is made, offset, turn, points to pass through')),
      // the points it passes through, each editable
      ...w.points.map((_, k) =>
        h('div', { className: 'row' }, ...['X', 'Y', 'Z'].map((a, c) => exprField(ctx, `planes.${wi}.points.${k}.${c}`, `${a}${k + 1}`)), deleteButton('Leave this point out', () => ctx.commit(setIn(ctx.doc, ['planes', String(wi), 'points'], w.points.filter((__, j) => j !== k))))),
      ),
      h('div', { className: 'row' }, button('Draw on it', () => ctx.drawOn(w.id), 'A new sketch on it, opened (drawing tools also draw on it directly)')),
      h('p', { className: 'hint' }, `${{ face: 'On a face (✎: Set axis to turn it)', edge: w.points.length ? 'Along an edge, through a point' : 'Along an edge, turned around it (✎: click a point instead)', points: `Through ${w.points.length} of 3 points (✎: click more; a fourth drops the first)` }[w.mode]}; moved along its normal by Offset (${keyName('toObject')}: a clicked point's distance, type on, e.g. /2 for halfway). Sketches on it follow it.`),
    ];
  }
  const ii = ctx.doc.images.findIndex((im) => im.id === ctx.selected[0]);
  if (ii >= 0) return imagePanel(ctx, ii);
  const gi = ctx.doc.groups.findIndex((g) => g.id === ctx.selected[0]);
  if (gi >= 0) return groupPanel(ctx, gi);
  const i = ctx.doc.bodies.findIndex((p) => p.id === ctx.selected[0]);
  if (i < 0) return [h('p', { className: 'hint nothing' }, 'Select a body or a sketch.')];
  const body = ctx.doc.bodies[i];
  const at = `bodies.${i}`;
  const setBody = (next: Body) => ctx.commit(setIn(ctx.doc, ['bodies', String(i)], next));
  const failure = ctx.kernelErrors.get(body.id);
  // a boolean's tool body: whose, and a way out
  const user = ctx.doc.bodies.find((o) => o.features.some((f) => f.type === 'boolean' && f.body === body.id && !f.linked));
  const freeing = user
    ? [
        h(
          'div',
          { className: 'row' },
          h('span', { className: 'hint' }, `A tool body of ${user.name}`),
          button('Fold', () => ctx.foldTool(body.id, true), `Fold it into ${user.name}'s step: it leaves the list, nothing is lost (History unfolds it)`),
          button('Free from boolean', () => ctx.commit(freed(ctx.doc, body.id)), 'Remove the booleans that use it: it becomes a normal body again'),
        ),
      ]
    : [];

  // a linked copy's steps are its source's: editing them edits all copies
  const si = ctx.doc.bodies.findIndex((b) => b.id === (body.link ?? body.id));
  const steps = ctx.doc.bodies[si];
  const setSteps = (next: Body) => ctx.commit(setIn(ctx.doc, ['bodies', String(si)], next));
  // a body with a material has that material's colour
  const colour = setLook(ctx.doc, body)
    ? []
    : [
        h('input', {
          type: 'color',
          value: body.color,
          title: 'Colour',
          className: 'color',
          // the panel is not rebuilt while picking: that would close the picker
          oninput: (e) => ctx.previewColor(body.id, (e.target as HTMLInputElement).value),
          onchange: (e) => setBody({ ...body, color: (e.target as HTMLInputElement).value }),
        }),
      ];
  const shape = dimensions(ctx, steps, si);
  const first = steps.features[0];
  // Bake, or Rebake once baked (the same: all its steps into one stored solid)
  const baked = first?.type === 'step' && first.source === 'baked';
  const bake = button(baked ? 'Rebake' : 'Bake', ctx.bakeTool, `${baked ? 'Rebake' : 'Bake'} it: its steps become one stored solid, nothing left to rebuild or fail; its tool bodies go (Undo brings it all back)`);
  // a first step with no Dimensions: a button to its panel (a baked one has nothing to edit)
  const firstRow = first && h('div', { className: 'placing dimensions' }, h('span', {}, 'Dimensions'), ...(baked ? [] : [button(`${stepName(steps, first)}…`, () => (ctx.selectStep(body.id, first.id), ctx.editStep(body.id, first.id)), 'Edit it in its panel')]), bake);
  return [
    h('div', { className: 'head' }, input(`${at}.name`, body.name, (name) => setBody({ ...body, name })), deleteButton('Delete the body (with its cutters)', ctx.remove)),
    ...freeing,
    ...linkedNote(ctx, body),
    // its first step as Dimensions, Bake under them (else a button to its panel, and Bake)
    ...(shape ? [shape, h('div', { className: 'placing' }, h('span'), bake)] : firstRow ? [firstRow] : []),
    placing(ctx, at, body),
    ...(failure ? [h('p', { className: 'error', title: COPY_TIP }, `${stepName(steps, steps.features.find((f) => f.id === failure.featureId) ?? steps.features[0])}: ${failure.error}`)] : []),
    ...finishRows(ctx, steps, si, setSteps, body.id),
    ...toolsRow(ctx, body),
    ...materialRows(ctx, [body.id], inheritedLabel(ctx, body), colour, false),
    history(ctx, steps, setSteps, body.id),
    // a linked copy's own steps after its source's (a mirror)
    ...(body.link && body.features.length ? [history(ctx, body, setBody, body.id, 'Its own steps', false)] : []),
    ...jointCards(ctx, body.id),
  ];
}

/**
 * The size fields of shape `p` at `path`, as its card edits them: a rectangle's L and W as stored, a polygon's
 * measured, a circle's or regular polygon's Ø.
 */
function sizeFields(ctx: UIContext, path: string, p: Profile): HTMLElement[] {
  const u = ctx.doc.units;
  const mm = (v: number): Expr => ({ e: fmt(v / UNITS[u]), u });
  if (p.kind === 'circle' || p.kind === 'ngon') return [shapeField(ctx, path, 'd', 'Ø', p.d)];
  if (p.kind === 'rect') return [shapeField(ctx, path, 'w', 'L', p.w), shapeField(ctx, path, 'h', 'W', p.h)];
  const m = ctx.measure(path.split('.'));
  return [shapeField(ctx, path, 'w', 'L', mm(m.w)), shapeField(ctx, path, 'h', 'W', mm(m.h))];
}

/** One field of shape `p` at `path` (size, place or turn), set as its transform says (the reference point stays); a size hovered draws it. */
function shapeField(ctx: UIContext, path: string, field: ShapeField, label: string, value: Expr, raw = false) {
  const el = exprField(ctx, `${path}.@${field}`, label, raw, { value, set: (x, live) => ctx.transformShape(path.split('.'), field, x, live), error: ctx.exprErrors.get(`${path}.${field}`) });
  return field === 'w' || field === 'h' || field === 'd' ? sizeHover(ctx, el, path, field) : el;
}


/** A body with tool bodies still listed: how many, and Fold all. */
function toolsRow(ctx: UIContext, body: Body): Node[] {
  const tools = [...ownersOf(ctx.doc)].filter(([t, o]) => o === body.id && !ctx.doc.bodies.find((b) => b.id === t)?.folded);
  if (!tools.length) return [];
  return [h('div', { className: 'row toggle' }, h('span', {}, `Tool bodies (${tools.length} listed)`), button('Fold all', () => ctx.foldAll(body.id), 'Fold its tool bodies into their steps: they leave the list, nothing is lost (Object history or right-click unfolds them)'))];
}

/** A body's one shape its first step extrudes (its own, or its sketch's) and where it is; null: none such. */
function mainShape(ctx: UIContext, steps: Body, k: number): { path: string; p: Profile } | null {
  const f = steps.features[0];
  if (f?.type !== 'extrude') return null;
  const src = f.source;
  if (src.kind === 'own') {
    const i = outerOf(ctx, src.profiles);
    return i >= 0 ? { path: `bodies.${k}.features.0.source.profiles.${i}`, p: src.profiles[i] } : null;
  }
  if (src.areas) return null;
  const si = ctx.doc.sketches.findIndex((x) => x.id === src.sketch);
  const shapes = src.shapes.map((id) => ctx.doc.sketches[si]?.shapes.find((q) => q.id === id)).filter((q): q is Profile => !!q);
  const i = shapes.length === src.shapes.length ? outerOf(ctx, shapes) : -1;
  return i >= 0 ? { path: `sketches.${si}.shapes.${ctx.doc.sketches[si].shapes.indexOf(shapes[i])}`, p: shapes[i] } : null;
}

/** The one shape the others lie in (holes in a plate), by their boxes; -1: none such. One shape alone is it. */
function outerOf(ctx: UIContext, ps: Profile[]): number {
  if (ps.length === 1) return 0;
  const boxes = ps.map((p) => (p.kind === 'line' ? null : bounds(resolve(p, paramLookup(ctx.doc.params), '', new Map()) as DrawnProfile)));
  return boxes.findIndex((b, i) => b && boxes.every((o, j) => j === i || (o && o[0] > b[0] && o[1] > b[1] && o[2] < b[2] && o[3] < b[3])));
}

/** A body's Dimensions from its first step: its one shape's L and W (or Ø) and H; null: it has none such (its card shows instead). */
function dimensions(ctx: UIContext, steps: Body, k: number): HTMLElement | null {
  const f = steps.features[0];
  const at = `bodies.${k}.features.0`;
  const row = (...fields: HTMLElement[]) => h('div', { className: 'placing dimensions' }, h('span', {}, 'Dimensions'), ...fields);
  if (f?.type === 'sphere') return row(exprField(ctx, `${at}.d`, 'Ø'));
  const shape = mainShape(ctx, steps, k);
  if (!shape || shape.p.kind === 'line') return null;
  const sizes = row(...sizeFields(ctx, shape.path, shape.p), sizeHover(ctx, exprField(ctx, `${at}.depth`, 'H'), at, 'depth'));
  // its shape's corners rounded or chamfered: their R too, as in its card
  const p = shape.p;
  const rounded = p.kind !== 'circle' && (!!p.rs || (ctx.lengthOf(p.r ?? { e: '0', u: ctx.doc.units }) ?? 0) !== 0);
  return rounded ? h('div', {}, sizes, ...cornerFields(ctx, shape.path, p)) : sizes;
}

/** Its fillets and chamfers: a card with a wide button that adds one, then one row each. */
function finishRows(ctx: UIContext, steps: Body, k: number, setSteps: (b: Body) => void, shown: string): Node[] {
  const list = steps.features.flatMap((f, j) => (f.type === 'finish' ? [{ f, j }] : []));
  // a new one takes edges no other has yet (top, vertical, bottom, then all)
  const taken = new Set(list.map(({ f }) => f.edges));
  const edges = (['top', 'vertical', 'bottom', 'all'] as const).find((r) => !taken.has(r)) ?? 'top';
  const add = h('button', { className: 'wide', onclick: () => setSteps({ ...steps, features: [...steps.features, { ...(newFinish(ctx.doc.units) as Extract<Feature, { type: 'finish' }>), edges: ctx.pickedEdges(shown) ?? edges }] }), title: 'Add a fillet on the edges picked ({parts}-click), else on edges no other has yet (a size below 0 makes it a chamfer)' }, '+ Fillets and chamfers…');
  return [
    h(
      'section',
      { className: 'finishes' },
      add,
      ...list.flatMap(({ f, j }) => {
        const setFeature = (next: Feature) => setSteps({ ...steps, features: steps.features.map((x) => (x === f ? next : x)) });
        const remove = deleteButton('Remove it', () => setSteps({ ...steps, features: steps.features.filter((x) => x !== f) }));
        return finishParts(ctx, steps, f, `bodies.${k}.features.${j}`, setFeature, remove);
      }),
    ),
  ];
}

/**
 * A body's steps in order, folded first (open while one is selected): a row selects its step (its faces lit) and opens
 * its floating panel; dragged onto another it moves there (`fixed`: the first, the shape, stays first); the bin deletes
 * it; a boolean's row folds its tool body into it or unfolds it. `title`: what the list is.
 */
function history(ctx: UIContext, body: Body, setBody: (b: Body) => void, shown = body.id, title = 'Object history', fixed = true): HTMLElement {
  const key = `history:${body.id}`; // in `folded`: open
  const open = ctx.folded.has(key) || body.features.some((f) => f.id === ctx.selectedStep);
  const head = h('button', { className: `history-head${open ? ' open' : ''}`, title: open ? 'Fold its steps away' : 'Show its steps in order', onclick: () => ctx.toggleFold(key), innerHTML: icon('chevron') }, `${title} (${body.features.length} steps)`);
  if (!open) return h('section', { className: 'history' }, head);
  let dragged = -1;
  const movable = (j: number) => !fixed || j > 0;
  const move = (from: number, to: number) => {
    const list = [...body.features];
    list.splice(to, 0, ...list.splice(from, 1));
    setBody({ ...body, features: list });
  };
  const failed = ctx.kernelErrors.get(shown)?.featureId; // its timeline dot red
  const rows = body.features.map((f, j) => {
    const on = f.id === ctx.selectedStep;
    // lit on the body selected (a linked copy: not its source)
    const name = h('button', { className: `item${on ? ' on' : ''}`, title: 'Edit it in its panel (its faces lit)', onclick: () => (ctx.selectStep(shown, f.id), ctx.editStep(shown, f.id)) }, stepName(body, f));
    const tool = f.type === 'boolean' ? ctx.doc.bodies.find((b) => b.id === f.body) : undefined;
    const fold = tool ? [button(tool.folded ? 'Unfold' : 'Fold', () => ctx.foldTool(tool.id, !tool.folded), tool.folded ? 'List its tool body again, as an object of its own' : 'Fold its tool body into this step: it leaves the list, nothing is lost')] : [];
    const drop = movable(j) ? [deleteButton('Delete this step', () => ctx.removeStep(shown, f.id))] : [];
    return h('div', { className: `history-row${f.id === failed ? ' failed' : ''}`, title: f.id === failed ? `${stepName(body, f)}: ${ctx.kernelErrors.get(shown)!.error}` : '', draggable: movable(j), ondragstart: () => (dragged = j), ondragover: (e) => movable(j) && e.preventDefault(), ondrop: () => dragged >= 0 && movable(dragged) && movable(j) && dragged !== j && move(dragged, j) }, name, ...fold, ...drop);
  });
  return h('section', { className: 'history' }, head, ...rows);
}

/** A linked copy: whose steps it shares (editing them edits all copies), and Unlink. */
function linkedNote(ctx: UIContext, body: Body): Node[] {
  const source = ctx.doc.bodies.find((b) => b.id === body.link);
  const followers = ctx.doc.bodies.filter((b) => b.link === body.id).length;
  if (followers) return [h('p', { className: 'hint linked' }, `${followers} linked cop${followers === 1 ? 'y follows' : 'ies follow'} its steps: editing them edits those too`)];
  if (!source) return [];
  const copies = ctx.doc.bodies.filter((b) => b.link === source.id).length;
  const unlink = button('Unlink', () => ctx.unlinkCopy(body.id), 'Its own copy of the steps: editing it no longer changes the others');
  return [h('div', { className: 'row linked' }, h('span', { className: 'hint' }, `Linked copy of ${source.name} (${copies + 1} alike): editing its steps edits all of them`), unlink)];
}

/** The joints `id` stays in or moves by: name, range, what moves; Edit opens the panel it was made in. */
function jointCards(ctx: UIContext, id: string): Node[] {
  const nameOf = (o: string) => [...ctx.doc.bodies, ...ctx.doc.groups].find((x) => x.id === o)?.name ?? '?';
  return ctx.doc.joints.flatMap((j) => {
    if (j.parent !== id && !j.children.includes(id)) return [];
    const remove = deleteButton('Delete the joint: what it moved goes back to where it is without it', () => ctx.commit({ ...ctx.doc, joints: ctx.doc.joints.filter((x) => x !== j) }));
    return [
      h(
        'section',
        { className: 'joint-card' },
        h('h4', {}, h('span', {}, j.name, h('span', { className: 'range' }, ` ${ctx.jointRange(j)}`)), button('Edit', () => ctx.editJoint(j.id), j.kind === 'attach' ? 'Its anchor' : 'Kind, limits, speed, direction'), remove),
        h('p', { className: 'hint' }, j.kind === 'attach' ? `${j.children.map(nameOf).join(', ')} ${j.children.length > 1 ? 'go' : 'goes'} along with ${nameOf(j.parent)}, and it with them: they move and turn as one.` : `${nameOf(j.parent)} stays; ${j.children.map(nameOf).join(', ')} ${j.children.length > 1 ? 'move' : 'moves'}. Model them where they are now; play and scrub in the view's joints box.`),
      ),
    ];
  });
}

/** A group: name, delete (with its contents), and its origin: the parent's, or a custom point its contents count from. */
function groupPanel(ctx: UIContext, i: number): Node[] {
  const g = ctx.doc.groups[i];
  const set = (next: Partial<Group>) => ctx.commit(setIn(ctx.doc, ['groups', String(i)], { ...g, ...next }));
  // a custom origin is picked in the view; either way the contents stay where they are
  const origin = select(g.origin.kind, { parent: "Parent's origin", custom: 'Custom origin' }, (kind) =>
    kind === 'custom' ? ctx.pickOrigin(g.id) : ctx.moveOrigin(g.id, setIn(ctx.doc, ['groups', String(i), 'origin'], { kind })),
  );
  const repick = h('button', { className: 'icon', innerHTML: icon('target'), title: 'Pick the origin in the view (a face: Z out of it); the contents stay', onclick: () => ctx.pickOrigin(g.id) });
  const align = h('button', { textContent: 'Align…', title: "Align origins: turn this group's origin and those inside it to the drawing's axes or a picked origin; nothing moves", onclick: () => ctx.alignOrigins(g.id) });
  const keeping: UIContext = { ...ctx, setValue: (path, value, live) => ctx.moveOrigin(g.id, setIn(ctx.doc, path, value), live) }; // its fields move only the origin
  return [
    h('div', { className: 'head' }, input(`groups.${i}.name`, g.name, (name) => set({ name })), deleteButton('Delete the group with everything in it', ctx.remove)),
    ...materialRows(ctx, [g.id], 'None'),
    h('h3', {}, 'Origin'),
    h('div', { className: 'row' }, origin, ...(g.origin.kind === 'custom' ? [repick] : []), align),
    ...(g.origin.kind === 'custom'
      ? [
          placing(keeping, `groups.${i}.origin`),
          h('p', { className: 'hint' }, 'Its contents count from this point, turned with it (degrees around X, then Y, then Z); inside, they are edited unturned. Changing it moves only the origin: the contents stay where they are.'),
        ]
      : [h('p', { className: 'hint' }, "Its contents count from the parent's origin.")]),
    ...groupContents(ctx, g.id),
    ...jointCards(ctx, g.id),
  ];
}

/** Everything in a group, its sub-groups' contents indented under them: a row selects it. */
function groupContents(ctx: UIContext, id: string): Node[] {
  const { doc } = ctx;
  const tools = ownersOf(doc); // tool bodies show under their body, not here
  const rows = (parent: string, depth: number): HTMLElement[] =>
    [
      ...doc.groups.filter((g) => g.parent === parent).map((g) => ({ id: g.id, name: g.name, kind: 'group', inner: true })),
      ...doc.bodies.filter((b) => b.group === parent && !tools.has(b.id)).map((b) => ({ id: b.id, name: b.name, kind: 'body', inner: false })),
      ...doc.sketches.filter((s) => s.group === parent).map((s) => ({ id: s.id, name: s.name, kind: 'sketch', inner: false })),
    ].flatMap((o) => {
      const row = h('div', { className: 'listed' }, listItem(o.id, 'item', (how) => ctx.select(o.id, how), h('span', { className: 'kind', innerHTML: icon(o.kind) }), o.name));
      row.style.paddingLeft = `${depth * 22}px`;
      return [row, ...(o.inner ? rows(o.id, depth + 1) : [])];
    });
  const list = rows(id, 0);
  return [h('h3', {}, `Contents (${list.length})`), ...(list.length ? list : [h('p', { className: 'hint' }, 'Nothing in it yet.')])];
}

const sketchHint = () =>
  `Sketch group: [{line}] [{rect}] [{circle}] draw shapes (they stay flat) · click a shape to select it (a sub-group: all of it), double-click opens its sub-group · hover a line: drag its points, curve handles and arc middles · click an arc middle: type its diameter · click a curve handle: type its length, [{otherSide}] its angle · double-click a point: smooth or sharp · [{group}] groups shapes, [{ungroup}] ungroups · [{moveX}] [{moveY}] [{moveZ}] move by a typed distance · [{extrude}] extrude · [{deselect}] up a level or leaves`;

function hint(selected: number, shapes: number) {
  if (shapes)
    return 'Drag to move in the sketch plane · [{moveX}] [{moveY}] [{moveZ}] move by a typed distance · handles resize ([{centre}] from the middle, [{constrain}] keep proportions, type a size, [{otherSide}] other side) · round handle turns ([{constrain}] 15°) · [{extrude}] extrude · [{delete}] delete';
  if (selected > 1)
    return 'Drag to move them all (the direction picks X, Y or Z; [{constrain}] coarse, [{precise}] precise) · [{moveX}] [{moveY}] [{moveZ}] move by a typed distance · [{add}] / [{addOne}]-click adds or removes · [{nudgeLeft}{nudgeUp}{nudgeRight}{nudgeDown}] nudge ([{constrain}] ×10) · [{toggleVisible}] hide · [{delete}] delete · [{duplicate}] duplicate · [{deselect}] deselect';
  if (selected)
    return 'Drag to move (the direction picks X, Y or Z; [{constrain}] coarse, [{precise}] precise) · [{moveX}] [{moveY}] [{moveZ}] move by a typed distance · [{parts}]-click a face or edge ([{add}] adds more; double right-click an edge: its loop) · [{add}] / [{addOne}]-click selects more · [{nudgeLeft}{nudgeUp}{nudgeRight}{nudgeDown}] nudge · [{toggleVisible}] hide · [{delete}] delete · [{duplicate}] duplicate';
  return 'Drag a body to move it · [{parts}]-click a face or edge picks it · [{cycle}] next body under the pointer · [{fit}] fit · drag to orbit, right-drag, scroll sideways or [Shift] wheel to pan, wheel to zoom · hold [{commandBox}] and move the mouse to pan ([Shift]: orbit) · drag a field label to scrub ([{constrain}] coarse, [{precise}] fine) · [{undo}] undo';
}

/** A sketch: its plane, visibility, and shapes (click a label to select it, ⌘ / Ctrl toggles, Shift a range). */
function sketchPanel(ctx: UIContext, k: number): Node[] {
  const { doc } = ctx;
  const s = doc.sketches[k];
  const at = `sketches.${k}`;
  const set = (next: Partial<typeof s>) => ctx.commit(setIn(doc, ['sketches', String(k)], { ...s, ...next }));
  const p = s.plane;
  const where =
    p.kind === 'base'
      ? [select(p.axis, { xy: 'Ground (XY)', xz: 'Front (XZ)', yz: 'Right (YZ)' }, (axis) => set({ plane: { ...p, axis } })), exprField(ctx, `${at}.plane.offset`, 'Offset')]
      : [h('span', { className: 'hint' }, p.kind === 'plane' ? 'On a fixed plane (where a face was)' : p.kind === 'work' ? `On the work plane ${doc.planes.find((w) => w.id === p.plane)?.name ?? '(deleted)'}` : p.kind === 'image' ? `On the picture ${doc.images.find((im) => im.id === p.image)?.name ?? '(deleted)'}` : p.kind === 'sheet' ? `On the page ${doc.sheets?.find((t) => t.id === p.sheet)?.name ?? '(deleted)'}` : `On a face of ${doc.bodies.find((q) => q.id === p.body)?.name ?? 'a deleted body'}`)];
  const kinds = { rect: 'Rectangle', circle: 'Circle', ngon: 'Regular polygon', polygon: 'Polygon', line: 'Line' };
  const shapeRow = (q: (typeof s.shapes)[number], depth: number) => {
    const name = listItem(q.id, `item${ctx.shapes.includes(q.id) ? ' selected' : ''}`, (how) => ctx.pickShape(s.id, q.id, how), kinds[q.kind]);
    const drop = deleteButton('Delete this shape', () => set({ shapes: s.shapes.filter((r) => r !== q) }));
    const row = h('div', { className: 'listed' }, name, drop);
    row.style.paddingLeft = `${depth * 22}px`;
    return h('div', { className: 'shape' }, row);
  };
  // the selected shapes' fields, reference diamond and construction switch: at the top, as an object's position
  const fieldsOf = (q: (typeof s.shapes)[number]) => {
    const box = h('input', { type: 'checkbox', checked: !!q.construction, id: `construction-${q.id}` });
    // the next objects are drawn as this one now is
    box.onchange = () => (ctx.setDrawConstruction(box.checked), set({ shapes: s.shapes.map((r) => (r === q ? { ...r, construction: box.checked } : r)) }));
    const construction = h('label', { className: 'row toggle', title: 'Construction line: dashed, snapped to, never extruded' }, h('span', {}, 'Construction line'), box);
    return h('div', { className: 'shape' }, ...(ctx.shapes.length > 1 ? [h('h4', {}, kinds[q.kind])] : []), ...shapeFields(ctx, `${at}.shapes.${s.shapes.indexOf(q)}`, q), construction);
  };
  const editing = s.shapes.filter((q) => ctx.shapes.includes(q.id)).map(fieldsOf);
  // sub-groups first, then the shapes, per level; a group row picks all its shapes and folds
  const level = (parent: string | null, depth: number): Node[] => [
    ...s.groups
      .filter((g) => g.parent === parent)
      .flatMap((g) => {
        const ids = shapesIn(s, g.id);
        const picked = ids.length > 0 && ids.every((id) => ctx.shapes.includes(id));
        const open = !ctx.folded.has(g.id);
        const chevron = h('button', { className: `icon fold${open ? ' open' : ''}`, innerHTML: icon('chevron'), title: open ? 'Fold' : 'Unfold', onclick: () => ctx.toggleFold(g.id) });
        const row = h('div', { className: 'listed' }, chevron, listItem(g.id, `item group${picked ? ' selected' : ''}`, (how) => ctx.pickShapes(s.id, ids, how), `${g.name} (${ids.length})`));
        row.style.paddingLeft = `${depth * 22}px`;
        return [row, ...(open ? level(g.id, depth + 1) : [])];
      }),
    ...s.shapes.filter((q) => (q.group ?? null) === parent).map((q) => shapeRow(q, depth)),
  ];
  // all of them, sub-groups open as folded; the selected ones with their fields
  const shapes = level(null, 0);
  const exporting: HTMLButtonElement = tool('export', 'Export its shapes as SVG or DXF, 1:1 in mm', () => {
    const r = exporting.getBoundingClientRect();
    ctx.sketchMenu(s.id, r.left, r.bottom);
  });
  return [
    h(
      'div',
      { className: 'head' },
      input(`${at}.name`, s.name, (name) => set({ name })),
      deleteButton('Delete the sketch', () => {
        ctx.commit({ ...doc, sketches: doc.sketches.filter((q) => q !== s) });
        ctx.select(null);
      }),
    ),
    ...editing,
    h('div', { className: 'row' }, ...where),
    h(
      'div',
      { className: 'row' },
      // shown or hidden: its eye in the list
      ...(ctx.sketching === s.id ? [] : [h('button', { onclick: () => ctx.editSketch(s.id), title: 'Draw more shapes into this sketch' }, 'Draw')]),
      tool('look', 'Look straight at the sketch', () => ctx.lookAt(s.id)),
      tool('extrude', 'Extrude ({extrude}): the selected shapes, or all', ctx.extrude),
      exporting,
    ),
    ...(ctx.shapes.length > 1 ? [alignRow(ctx)] : []),
    h('h3', {}, ctx.shapes.length ? `Shapes (${ctx.shapes.length} of ${s.shapes.length} selected)` : `Shapes (${s.shapes.length})`),
    ...shapes,
  ];
}

/** incase's align tools for two or more selected shapes (distribute: three or more). */
function alignRow(ctx: UIContext) {
  const aligns: [Align, string][] = [
    ['left', 'Align left'],
    ['centerX', 'Align centres horizontally'],
    ['right', 'Align right'],
    ['top', 'Align top'],
    ['centerY', 'Align centres vertically'],
    ['bottom', 'Align bottom'],
    ['distributeX', 'Space evenly horizontally'],
    ['distributeY', 'Space evenly vertically'],
  ];
  return h('div', { className: 'aligns' }, ...aligns.map(([how, title]) => tool(how, title, () => ctx.align(how), false, how.startsWith('distribute') && ctx.shapes.length < 3)));
}

/**
 * Fields of one shape at `path`, as in Illustrator's transform panel: X / Y of the reference point, size and turn
 * (degrees) around it, corner radius. Stored values show their expressions; measured ones show numbers. `place`
 * false: no X / Y / Turn and reference diamond (a body's only shape, at its origin: Position and Rotation place it).
 */
/** A shape's fields; `rounding`: its corner radii (a sketch's shapes; a body rounds by fillets instead). */
function shapeFields(ctx: UIContext, path: string, p: Profile, place = true, rounding = true): HTMLElement[] {
  const keys = path.split('.');
  const m = ctx.measure(keys);
  const u = ctx.doc.units;
  const stored = (k: string) => (p as unknown as Record<string, Expr>)[k];
  const mm = (v: number): Expr => ({ e: fmt(v / UNITS[u]), u });
  const tf = (field: ShapeField, label: string, value: Expr, raw = false) => shapeField(ctx, path, field, label, value, raw);
  const pf = (key: string, label: string, raw = false) => exprField(ctx, `${path}.${key}`, label, raw);
  const row = (...cells: HTMLElement[]) => h('div', { className: 'trio' }, ...cells);
  // its arcs' diameters, and the lengths and angles sides were given: formulas stay, the points follow
  const sideRows = p.kind === 'polygon' || p.kind === 'line' ? p.pts.flatMap((_, side) => {
    const c = p.curves?.[side];
    const arc = c && 'mid' in c ? arcOf(p.pts[side], c.mid, p.pts[(side + 1) % p.pts.length]) : null;
    const size = p.sizes?.[side];
    const set = (key: 'l' | 'deg' | 'd', label: string, value: Expr, raw = false) => exprField(ctx, `${path}.@side${side}${key}`, label, raw, { value, set: (x, live) => ctx.setSide(keys, side, key, x, live) });
    if (arc) return [set('d', `Ø ${side + 1}`, size?.d ?? mm(+(arc.r * 2).toFixed(3))), ...(size?.deg ? [set('deg', `∠ ${side + 1}`, size.deg, true)] : [])];
    return [...(size?.l ? [set('l', `L ${side + 1}`, size.l)] : []), ...(size?.deg ? [set('deg', `∠ ${side + 1}`, size.deg, true)] : [])];
  }) : [];
  const arcRows = Array.from({ length: Math.ceil(sideRows.length / 3) }, (_, k) => row(...sideRows.slice(k * 3, k * 3 + 3)));
  const shape = (...rows: HTMLElement[]) => [h('div', { className: 'shape-fields' }, ...(place ? [refGrid(ctx, p.id)] : []), h('div', {}, ...rows.filter((r) => r.childElementCount), ...arcRows))];
  const pos = place ? [tf('x', 'X', m.centred ? stored('x') : mm(m.x)), tf('y', 'Y', m.centred ? stored('y') : mm(m.y))] : [];
  if (p.kind === 'circle') return shape(row(...pos, tf('d', 'Ø', stored('d'))));
  const link = tool('link', ctx.linkSize(p.id) ? 'L and W change together: click to unlink' : 'Link L and W: they change together', () => ctx.toggleLinkSize(p.id), ctx.linkSize(p.id));
  const [w, hh] = p.kind === 'rect' ? [stored('w'), stored('h')] : [mm(m.w), mm(m.h)];
  if (p.kind === 'line') return shape(row(...pos), row(tf('w', 'L', w), link, tf('h', 'W', hh))); // no corners to round, no turn of its own
  const rot = place ? [tf('rot', 'Turn °', stored('rot'), true)] : []; // degrees: shown as typed, never unit-converted
  const radii = rounding ? cornerFields(ctx, path, p) : [];
  if (p.kind === 'ngon') return shape(row(...pos, ...rot), row(tf('d', 'Ø', stored('d')), pf('sides', 'Sides', true)), ...radii);
  return shape(row(...pos, ...rot), row(tf('w', 'L', w), link, tf('h', 'W', hh)), ...radii);
}

/**
 * Corner radii: one R for all corners; its chain broken, one R per corner (a rectangle's where they lie: top left,
 * top right, bottom left, bottom right). Each is clamped to what its corner takes (`cornerRadii`).
 */
function cornerFields(ctx: UIContext, path: string, p: Extract<Profile, { kind: 'rect' | 'ngon' | 'polygon' }>): HTMLElement[] {
  const keys = path.split('.');
  const zero: Expr = { e: '0', u: ctx.doc.units };
  const all = p.r ?? zero;
  const n = p.kind === 'rect' ? 4 : p.kind === 'polygon' ? p.pts.length : Math.max(3, Math.round(Number(p.sides.e) || 3));
  const chain = tool('link', p.rs ? 'Each corner its own R: click to give all one R' : 'One R for all corners: click to give each its own', () => ctx.setValue([...keys, 'rs'], p.rs ? undefined : Array.from({ length: n }, () => all)), !p.rs);
  // R a radius; stored below 0, C: a chamfer that long along each side, shown positive (typed below 0: the other kind;
  // a drag through 0 goes on into it, as it counts from the kind the field showed)
  const kind = (x: Expr) => ((ctx.lengthOf(x) ?? 0) < 0 ? 'C' : 'R'); // a formula by its value
  const field = (key: string, label: string, value: Expr) => {
    const c = kind(value) === 'C';
    const flip = (x: Expr): Expr => (c ? { ...x, e: negated(x.e) } : x);
    const el = exprField(ctx, `${path}.${key}`, label, false, { value: flip(value), set: (x, live) => ctx.setValue([...keys, ...key.split('.')], flip(x), live), error: ctx.exprErrors.get(`${path}.${key}`) });
    el.title = 'R: the corner rounded by this radius · C: chamfered, this long along each side · below 0: the other kind';
    return el;
  };
  // hovered or typed in: its corner (the one-for-all R: every corner) marked in the view
  const marked = (el: HTMLElement, i: number) => {
    const show = (on: boolean) => ctx.showCorner(on ? keys : null, i);
    return Object.assign(el, { onmouseenter: () => show(true), onmouseleave: () => !el.contains(document.activeElement) && show(false), onfocusin: () => show(true), onfocusout: () => show(false) });
  };
  if (!p.rs) return [h('div', { className: 'trio' }, marked(field('r', kind(all), all), -1), chain)];
  const one = (i: number) => marked(field(`rs.${i}`, `${kind(p.rs![i] ?? all)}${i + 1}`, p.rs![i] ?? all), i);
  // corners run bottom left, bottom right, top right, top left
  const cells = p.kind === 'rect' ? [3, 2, 0, 1].map(one) : Array.from({ length: n }, (_, i) => one(i));
  const rows = Array.from({ length: Math.ceil(cells.length / (p.kind === 'rect' ? 2 : 3)) }, (_, k) => (p.kind === 'rect' ? cells.slice(k * 2, k * 2 + 2) : cells.slice(k * 3, k * 3 + 3)));
  return rows.map((r, k) => h('div', { className: 'trio' }, ...r, ...(k ? [] : [chain])));
}

/** Illustrator's reference point locator for one shape: which point of its box X / Y give, and which point stays when sizing or turning. */
function refGrid(ctx: UIContext, shape: string) {
  const [rx, ry] = ctx.shapeRef(shape);
  const cells = [1, 0, -1].flatMap((sy) => [-1, 0, 1].map((sx) => h('button', { className: `cell${rx === sx && ry === sy ? ' on' : ''}`, onclick: () => ctx.setShapeRef(shape, [sx, sy]) })));
  return h('div', { className: 'ref-grid', title: 'Reference diamond: X / Y measure this point of the shape; changing size or turn keeps it in place' }, ...cells);
}

/**
 * What is selected on a page placed and sized as a sketch's shapes: the reference diamond, X / Y of its point (paper
 * mm, from the bottom left), L / H of its box (one drawing or picture: both, scaled; one text: L where it wraps, H at
 * least what its lines take; else shown only).
 */
function paperFields(ctx: UIContext): HTMLElement[] {
  const d = ctx.drawings;
  const b = d.selectionBox();
  if (!b) return [];
  const [rx, ry] = d.paperRef;
  const u = ctx.doc.units;
  const field = (key: 'x' | 'y' | 'w' | 'h', label: string, mm: number, on = true) => {
    const el = exprField(ctx, `paper.${key}`, label, false, { value: { e: fmt(+(mm / UNITS[u]).toFixed(2)), u }, set: (x, live) => {
      const v = ctx.lengthOf(x);
      if (v !== null) d.setBox(key, v, live);
    } });
    if (!on) el.querySelector('input')!.disabled = true;
    return el;
  };
  const cells = [1, 0, -1].flatMap((sy) => [-1, 0, 1].map((sx) => h('button', { className: `cell${rx === sx && ry === sy ? ' on' : ''}`, onclick: () => (d.paperRef = [sx, sy]) })));
  const grid = h('div', { className: 'ref-grid', title: 'Reference diamond: X / Y give this point of its box; changing L / W keeps it in place' }, ...cells);

  return [h('div', { className: 'shape-fields' }, grid, h('div', {}, h('div', { className: 'trio' }, field('x', 'X', b[0] + ((b[2] - b[0]) * (rx + 1)) / 2), field('y', 'Y', b[1] + ((b[3] - b[1]) * (ry + 1)) / 2)), h('div', { className: 'trio' }, field('w', 'L', b[2] - b[0], d.sizable.includes('w')), field('h', 'H', b[3] - b[1], d.sizable.includes('h')))))];
}

/** `el`, a size field: hovering it draws its size (see `showSize`) on what `path` leads to. */
function sizeHover<T extends HTMLElement>(ctx: UIContext, el: T, path: string, what: 'w' | 'h' | 'd' | 'depth') {
  return Object.assign(el, { onmouseenter: () => ctx.showSize(path.split('.'), what), onmouseleave: () => ctx.showSize(null) });
}

/** Position and Rotation under `at`: one block, three aligned columns. */
function placing(ctx: UIContext, at: string, body?: Body) {
  const turns = ['rx', 'ry', 'rz'] as const;
  // a body with an origin of its own: where that origin is (plain numbers), set by placing the body so that it gets there
  const o = body?.origin ? originFrame(body, paramLookup(ctx.doc.params)) : null;
  const k = body ? ctx.doc.bodies.indexOf(body) : -1;
  const field = (i: number, label: string, raw: boolean) => {
    const path = i < 3 ? `${at}.position.${i}` : `${at}.rotation.${turns[i - 3]}`;
    if (!body || !o) return exprField(ctx, path, label, raw);
    const { at: p, turn } = placementOf(o);
    const now = [...p, turn.rx, turn.ry, turn.rz];
    const set = (x: Expr, live: boolean) => {
      const v = resolve<Expr>(raw ? { e: x.e, u: 'mm' } : x, paramLookup(ctx.doc.params), '', new Map()) as number;
      if (!Number.isFinite(v)) return;
      const n = now.map((w, j) => (j === i ? v : w));
      const shown = new Matrix4().compose(new Vector3(n[0], n[1], n[2]), turnOf({ rx: n[3], ry: n[4], rz: n[5] }), new Vector3(1, 1, 1));
      ctx.setValue(['bodies', String(k)], { ...body, ...placedByOrigin(body, shown) }, live);
    };
    return exprField(ctx, path, label, raw, { value: ex(fmt(+now[i].toFixed(4))), set });
  };
  const pick = body ? [h('button', { className: 'icon', innerHTML: icon('target'), title: body.origin ? 'Pick its origin again in the view; the body stays' : 'Pick an origin of its own in the view (Position and Rotation then show and set it); the body stays', onclick: () => ctx.pickOrigin(body.id) })] : [];
  const drop = body?.origin ? [closeButton('No origin of its own: Position and Rotation show its place again; the body stays', () => { const { origin: _, ...rest } = body; ctx.setValue(['bodies', String(k)], rest); })] : [];
  return h(
    'div',
    { className: 'placing' },
    h('span', {}, 'Position', ...pick),
    ...['X', 'Y', 'Z'].map((l, i) => field(i, l, false)),
    h('span', {}, 'Rotation', ...drop),
    // degrees: shown as typed, never unit-converted
    ...turns.map((t, i) => field(i + 3, `${t[1].toUpperCase()}°`, true)),
  );
}


/**
 * A fillet's or chamfer's row: its size (below 0 it turns into the other kind), which edges, Bake, remove; then the
 * edges left out and picked edges lost. Switched off (older files): a box to switch it on again.
 */
function finishParts(ctx: UIContext, body: Body, feature: Extract<Feature, { type: 'finish' }>, at: string, setFeature: (f: Feature) => void, remove: HTMLElement): HTMLElement[] {
  const rules = { all: 'All', top: 'Top', bottom: 'Bottom', vertical: 'Vertical' }; // edges: the row says so
  const picked = typeof feature.edges === 'object' ? feature.edges.pts.length : 0;
  const lost = ctx.lostEdges(body.id, feature.id);
  const held = ctx.capped(body.id, feature.id);
  const heldAt = [...new Set(held.map((c) => fmt(Math.floor(c.max * 100) / 100)))].join(', ');
  // picked edges (dragged on the body) keep their pick; a rule can replace it
  const edges =
    typeof feature.edges === 'object'
      ? select<keyof typeof rules | 'picked'>('picked', { picked: `Picked (${picked})`, ...rules }, (r) => r !== 'picked' && setFeature({ ...feature, edges: r }))
      : select<keyof typeof rules>(feature.edges, rules, (r) => setFeature({ ...feature, edges: r }));
  edges.title = 'Which edges: all, the top or bottom ones, the vertical ones, or those picked on the body';
  // picked edges are finished where the step stands anyway: Bake is for rules (and to unbake older files)
  const bake =
    picked && !feature.baked
      ? null
      : h(
          'button',
          {
            className: `bake${feature.baked ? ' on' : ''}`,
            title: feature.baked ? 'Unbake it: later cuts are finished on it again (baked, it stays as it is and later cuts go through it)' : 'Bake it: later cuts go through it instead of being finished too',
            onclick: () => setFeature({ ...feature, baked: !feature.baked }),
          },
          feature.baked ? 'Baked' : 'Bake',
        );
  const on = feature.enabled ? [] : [h('input', { type: 'checkbox', checked: false, title: 'Switch it on again', onchange: () => setFeature({ ...feature, enabled: true }) })];
  return [
    h('div', { className: 'row finish' }, ...on, exprField(ctx, `${at}.size`, feature.mode === 'fillet' ? 'Radius' : 'Chamfer', false, { value: feature.size, set: (x, live) => ctx.setFinishSize(`${at}.size`.split('.'), x, feature.mode, live), error: ctx.exprErrors.get(`${at}.size`) }), edges, ...(bake ? [bake] : []), remove),
    ...(feature.skip.length ? [h('div', { className: 'listed' }, h('span', { className: 'hint' }, `${feature.skip.length} edge${feature.skip.length > 1 ? 's' : ''} left out`), button('Restore', () => setFeature({ ...feature, skip: [] }), 'Finish the left-out edges again'))] : []),
    ...(lost ? [h('p', { className: 'error', title: COPY_TIP }, `${lost} of ${picked} picked edges ${lost > 1 ? 'are' : 'is'} gone: an edit changed ${lost > 1 ? 'them' : 'it'} too much. Pick ${lost > 1 ? 'them' : 'it'} again.`)] : []),
    // edges that cannot take the size: held at the largest they take (orange on the body)
    ...(held.length
      ? [h('div', { className: 'listed capped' }, h('span', { className: 'hint' }, `${held.length} edge${held.length > 1 ? 's' : ''} held at ${heldAt} mm, the most ${held.length > 1 ? 'they take' : 'it takes'}`), button('Split off', () => ctx.splitCapped(body.id, feature.id), `Give ${held.length > 1 ? 'them a step' : 'it a step'} of ${held.length > 1 ? 'their' : 'its'} own at that size, to change apart`))]
      : []),
  ];
}

/** A step's name as History lists it: the first extrusion Extrude, later ones Join or Cut (numbered), the rest by kind. */
function stepName(body: Body, f: Feature): string {
  const n = body.features.indexOf(f) + 1;
  if (f.type === 'extrude') return n === 1 ? 'Extrude' : `${f.mode === 'cut' ? 'Cut' : 'Join'} ${n}`;
  if (f.type === 'finish') return f.mode === 'fillet' ? 'Fillet' : 'Chamfer';
  if (f.type === 'boolean') return `${{ union: 'Join', subtract: 'Cut', intersect: 'Intersect' }[f.op]} ${n}`;
  if (f.type === 'step' && f.source === 'baked') return 'Baked';
  if (f.type === 'diameter') return f.inside && f.d.e.trim() === '0' ? 'Hole filled' : 'Ø';
  return f.type[0].toUpperCase() + f.type.slice(1);
}

