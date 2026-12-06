import { strToU8, zipSync } from 'fflate';
import { Box3, Euler, Matrix4, Quaternion, Vector3 } from 'three';
import './style.css';
import { displayText, evalLength, evalQuantity, fmt, inName, isPlain, negated, UNITS } from './doc/expr';
import { followSizes, sideNow, sizedAround } from './doc/sizes';
import { followBodyPatterns } from './doc/bodyPattern';
import { followPatterns } from './doc/sketchPattern';
import { toBuild } from './doc/expand';
import { add, BASE, capFrame, cross, startFrame, cutPlane, dot, extent, frames, moved, norm, placed as inWorld, placeFrame, scale, stepsOn, sub, toWorld, unplaced, type Frame, type Place, type V3 } from './doc/frames';
import { History } from './doc/history';
import { alignment, area, bounds, lifted, movedLine, outlineLength, segments, segPoints, centre, bakeTurn, closedLoop, cornerLimits, flattened, mapPoints, offsetPath, offsetRadii, roundable, type Align } from './doc/profiles';
import { pieces } from './doc/arrangement';
import { boreFor, fitting, THREADS } from './doc/threads';
import { EXACT_BOXED, EXACT_MOST } from './kernel/limits';
import { closeButton, deleteButton, icon } from './ui/icons';
import { contextMenu, type MenuItem } from './ui/menu';
import { noteActivity, watchActivity } from './ui/activity';
import { bugReport, resumeBugReport } from './ui/bugReport';
import { axisHtml, sizeHtml } from './ui/axes';
import { jointed, jointsWithout, turning } from './doc/joints';
import { workFrame } from './doc/workplane';
import { getIn, paramLookup, resolve, setIn, UNITLESS, type Resolved } from './doc/resolve';
import { readStep, stepObjects } from './io/step';
import { NATIVE, nativeToStep } from './io/native';
import { addRecent, clearRecent, dropRecent, recentFiles } from './io/recent';
import { addMaterials, changeLook, DEFAULT_RENDER_LIGHT, dropMaterial, effectiveLight, lookOf, newMaterialFor, plainLook, setLook } from './doc/materials';
import { dropPhoto, keepPhoto, loadPhotos } from './ui/photolibrary';
import { packMaterials, readMaterials } from './io/materials';
import { openMaterials } from './ui/materials';
import { ASPECTS, shotCamera } from './viewer/render';
import { emptyDoc, ex, newId, sampleDoc, unturned } from './doc/sample';
import { faceAt, pushed, sideFrame } from './doc/pull';
import { alignedFrames, bodyOrigin, jointValue, lengthBy, localPlaces, originTo, ownOrigins, placementOf, placementIn as placedIn, placementOver, toPlace, turnOf } from './doc/origins';
import { builtFrom, carrierOf, contents, freed, listedAfter, onFaceOf, ownerOf, ownersOf, rank, sourceSketch, tree, unlinkedFrom, whose, wholeGroups, whyNotFold, within, withToolsFolded } from './doc/groups';
import { chainOf, unitAt } from './doc/shapegroups';
import type { CoatFeature, LoftFeature, TitleBlock, ViewCut } from './doc/types';
import type { DrawCut } from './kernel/drawing';
import { drawingsUI, PAGE_CLIP, type PageClip } from './ui/drawings';
import { pickFont, systemFont, useFonts, useShipped } from './ui/fonts';
import { defaultFont } from './doc/text';
import { fontSource } from './ui/textStyle';
import { autoSheet, FIRST_PAGE, newSheet, NO_CUT, shownBodies, titleBlockOf, viewAxes } from './doc/sheets';
import { stepsKey } from './kernel/key';
import type { Area, Backdrop, Body, BodyPattern, BulgeFeature, CameraState, DraftFeature, FingersFeature, ImageRef, Joint, Material, PhotoSphere, WorkPlane, BooleanOp, Curve, Doc, Expr, ExtrudeSource, Feature, Group, Profile, SideSize, RenderShot, ExportKind, ExportTo, Sketch, SketchPattern, SketchPlacement, SheetView, SplitFeature, ThreadFeature, Unit } from './doc/types';
import { openFile, readHandle, saveFile, type OpenedFile } from './io/access';
import { addVersion, EXTENSION, pack, unpack, versionDate, type Version } from './io/design';
import { pairKey, type ClashAsk, type ClashHit, type ClashResult } from './kernel/clash';
import type { MeasureAsk, SolidMeasure } from './kernel/measure';
import type { Exact } from './kernel/exact';
import { extents, meshBody, mtlFiles, mtlPictures, objKind, parse3mf, parseGlb, parseObj, parseSkp, parseStl, toBase64, type MeshPart } from './io/mesh';
import { dxfShapes, svgShapes, type Shape2 } from './io/vector';
import { cutFiles, dxfOf, previewSvg, sheetOf, sketchCuts, svgOf } from './io/cutfile';
import { bakedAway, coatAsBody, describe as describeCommands, fingersFor, fingersScaled, runCommand, shared, type Args } from './api/commands';
import { copiesOf, takenOf, topCopies, withOwnTools } from './doc/copies';
import type { Anchor, AreaMesh, BuildFeature, CappedEdge, Sweep } from './kernel/build';
import { Kernel } from './kernel/client';
import { canUseFolders, recall, remember } from './io/scriptFolder';
import { answerTabs, openElsewhere, showElsewhere, takeOver } from './io/fileTabs';
import { openVersions, type Picture } from './ui/versions';
import type { ExportBody, ExportFormat, Piece, PrintCheck, Unwrapped } from './kernel/worker';
import type { Side } from './kernel/unwrap';
import { commands, COPY_TIP, folderRow, measureButton, pagesTab, renderUI, scrub, showRenderProgress, showTab, tabOf, toObjectButton, wantsT, type Measure, type ObjectAlign, type Pick, type RenderJob, type ShapeField, type UIContext } from './ui/panels';
import { sectionControls } from './ui/sections';
import { explodeTree } from './viewer/explode';
import { EXPORT_KINDS, loadSettings, openSettings, saveSettings } from './ui/settings';
import { pythonTerminal } from './ui/terminal';
import { pressed, role, roleKeyName, send, type Action, comboText, keyOf, keysOf, withKeys } from './ui/keys';
import { openCommandBox } from './ui/commandBox';
import { caret, installCompletion } from './ui/complete';
import { installTooltips } from './ui/tooltip';
import { ask } from './ui/ask';
import { drawer } from './ui/drawer';
import { keepInside } from './ui/inside';
import { BUILT_IN_PHOTOS } from './ui/photospheres';
import { hoverMode, SketchTool, uvOf, type Cap, type Drawn, type DrawnProfile, type SketchResult, type Target, type ToolHost, type ToolKind, type ViewSketch } from './viewer/sketch';
import { anchorAt, moved as shifted, placed, rotated, sizedTo, sizeOf, turnedTo } from './viewer/shapes';
import type { ExtrudeTool, FaceItem } from './viewer/extrude';
import { edgeInWorld, projectedEdge, projectedLoops, type Projected } from './doc/project';
import { alongEdge, basePlanesAt, Viewer, type FinishPick, type PartRef, type PickedFace, type PickedPart, type TurnAxis, type Vec3 } from './viewer/viewer';

// over the 3D view, the pointer's note stays inside it
const tips = installTooltips(500, () => document.getElementById('viewport')!.getBoundingClientRect(), (text) => {
  if (text === pointerNote) return;
  pointerNote = text;
  showNote();
});
/** Other keys for what the pointer is on now (from the pointer's note), shown with the tool's note in the top bar. */
let pointerNote: string | null = null;
/** A typed calculation's value in the document's units (null: not one, or a bare number). */
function calculated(text: string) {
  if (!text.trim() || isPlain(text)) return null;
  const mm = length(text);
  return mm === null || !Number.isFinite(mm) ? null : fmt(mm / UNITS[history.current.units]);
}
// a calculation's result: turns in degrees, sides and scales bare, else lengths in the document's units
installCompletion(
  () => Object.keys(history.current.params),
  (text, path) => {
    const v = calculated(text);
    if (v === null) return null;
    return /\.(rot|rx|ry|rz)$/.test(path) ? `${v}°` : /\.(sides|scale)$/.test(path) ? v : `${v} ${history.current.units}`;
  },
);
let settings = loadSettings();
/** By body and finish: how many picked edges its last build could not find. */
const lostEdges = new Map<string, Record<string, number>>();
/**
 * The edge Alt-picked before a tool, as an axis (world): a straight one along it, a round one through its centre
 * square to it (the circle through three of its points); null: none picked.
 */
function pickedAxis(): TurnAxis | null {
  const pts = viewer.pickedEdgePoints();
  if (pts.length < 2) return null;
  const [a, b] = [pts[0], pts[pts.length - 1]];
  const along = b.clone().sub(a);
  if (along.lengthSq() > 1e-12 && pts.every((p) => p.clone().sub(a).cross(along.clone().normalize()).length() < 1e-3)) return { at: a, dir: along.normalize(), what: 'the picked edge' };
  // round: three points spread along it (a closed rim ends where it starts)
  const n = pts.length;
  const [p, q, r] = [pts[0], pts[Math.floor(n / 3)], pts[Math.floor((2 * n) / 3)]];
  const [u, v] = [q.clone().sub(p), r.clone().sub(p)];
  const w = u.clone().cross(v);
  if (w.lengthSq() < 1e-12) return null;
  const c = p.clone().add(v.clone().cross(w).multiplyScalar(u.lengthSq()).add(w.clone().cross(u).multiplyScalar(v.lengthSq())).divideScalar(2 * w.lengthSq()));
  return { at: c, dir: w.normalize(), what: "the picked edge's centre" };
}

/** New sketch: the group it goes in (on that group's base planes; see `startNewSketch`). */
let sketchGroup: string | null = null;
/** By body: per finish its edges held at the largest size they take (from the last build). */
const cappedEdges = new Map<string, Record<string, CappedEdge[]>>();
const savedTheme = localStorage.getItem('makermaker.theme');
if (savedTheme) document.documentElement.dataset.theme = savedTheme;
/** A new document: one 50 mm cube. */
const cubeDoc = (units?: Unit) => runCommand(emptyDoc(units), 'box', { length: 50, width: 50, height: 50, name: 'Default cube' }).doc;
// the test pieces only while developing
/** Per shape (by id): the reference point of its fields (-1, 0, 1 per own axis; default the centre). */
const shapeRefs = new Map<string, [number, number]>();
const refOf = (id: string): [number, number] => shapeRefs.get(id) ?? [0, 0];
const history = new History<Doc>(import.meta.env.DEV ? sampleDoc() : cubeDoc(), 200, (next, prev) => followBodyPatterns(followPatterns(followSizes(next, prev, (id) => shapeRefs.get(id)), prev), prev));
/** Selected objects (bodies and sketches) and, inside a single selected sketch, its selected shapes. */
let selected: string[] = history.current.bodies.slice(0, 1).map((p) => p.id);
let shapeSel: string[] = [];
/** The sketch in sketch mode: shapes drawn into it stay flat. */
let sketching: string | null = null;
/** The open sub-groups of the sketch group in sketch mode, outermost first (none: the sketch group itself). */
let sketchPath: string[] = [];
/** Bodies shown fully in sketch mode (the others are see-through), by their eye. */
let solid = new Set<string>();
/** What the running tool does: one shape then pull, sketch mode, pulling shapes, or picking a plane for a new sketch. */
let toolMode: 'direct' | 'draw' | 'pull' | 'plane' | null = null;
let exprErrors = new Map<string, string>();
const kernelErrors = new Map<string, { featureId: string; error: string }>();
/** By body: the step that left its solid broken, or was left out, in the last build, and what to say (it still shows). */
const brokenSteps = new Map<string, { featureId: string; error: string; left?: true }>();
/**
 * By step: picked areas its last build found away from their stored point (`moves`), and its shapes then (`shapes`,
 * see `stepShapes`): written in once those change, as that step builds anew then anyway (see `reanchored`).
 */
const anchors = new Map<string, { shapes: string; moves: Anchor[] }>();
/** By body: how many separate solids its last build was in. */
const pieceCounts = new Map<string, number>();
/** Bodies that cannot be built because of a linked sketch, from the last update. */
let linkErrors = new Map<string, { featureId: string; error: string }>();
/** Resolved body positions in mm, from the last update. */
const positions = new Map<string, Vec3>();
/** World placements from the last update: group origins (a body's position counts from its group's), bodies. */
const groupPlaces = new Map<string, Matrix4>();
const bodyPlaces = new Map<string, Matrix4>();
const groupPlace = (id: string | null) => groupPlaces.get(id ?? '') ?? new Matrix4();
/** Own placements from the last update: a group's origin in its parent, a body's position and turn in its group. */
const ownPlaces = new Map<string, Matrix4>();
/** What a body's position or a group's origin counts from in the world: its group's origin, moved by its joint. */
const parentPlace = (id: string) => (bodyPlaces.get(id) ?? groupPlace(id)).clone().multiply((ownPlaces.get(id) ?? new Matrix4()).clone().invert());
/** Joints left still in the last update, and why. */
let jointProblems: string[] = [];

/**
 * What To object measures for the value at `path` (mm, at a clicked world point): a body's position or a group's origin
 * along its axis (its origin there), a section's offset (it goes through the point), a sketch's or own shapes' base
 * plane offset (the plane goes through it); null: nothing.
 */
function measureAt([k, i, ...rest]: string[]): ((p: Vector3) => number) | null {
  const doc = history.current;
  const at = rest.join('.');
  const axis = +(rest.at(-1) ?? 0);
  const local = (frame: Matrix4) => (p: Vector3) => p.clone().applyMatrix4(frame.clone().invert());
  if (k === 'bodies' && at.match(/^position\.\d$/)) return (p) => local(parentPlace(doc.bodies[+i].id))(p).getComponent(axis);
  if (k === 'groups' && at.match(/^origin\.position\.\d$/)) return (p) => local(parentPlace(doc.groups[+i].id))(p).getComponent(axis);
  if (k === 'sections' && at === 'offset') {
    const s = doc.sections[+i];
    const n = new Vector3(...s.normal).normalize();
    return (p) => p.clone().sub(new Vector3(...s.origin)).dot(n);
  }
  if (k === 'planes' && at === 'offset') {
    const w = doc.planes[+i];
    return (p) => p.clone().sub(new Vector3(...w.o)).dot(new Vector3(...w.n));
  }
  const s = k === 'sketches' && at === 'plane.offset' ? doc.sketches[+i] : undefined;
  if (s?.plane.kind === 'base') {
    const n = new Vector3(...BASE[s.plane.axis].n);
    return (p) => local(groupPlace(s.group))(p).dot(n);
  }
  const f = k === 'bodies' && at.match(/^features\.\d+\.source\.plane\.offset$/) ? doc.bodies[+i].features[+rest[1]] : undefined;
  if (f?.type === 'extrude' && f.source.kind === 'own' && f.source.plane.kind === 'base') {
    const n = new Vector3(...BASE[f.source.plane.axis].n);
    return (p) => local(bodyPlaces.get(doc.bodies[+i].id) ?? new Matrix4())(p).dot(n);
  }
  return null;
}

/** Whether a joint turns (its values in degrees), not slides. */
const turns = (j: Joint) => j.kind === 'hinge' || j.kind === 'revolve';

/** Where body `id` sits in the world. */
const bodyPlace = (id: string) => toPlace(bodyPlaces.get(id) ?? new Matrix4());
/** Imported meshes shown in the viewer, per body: which feature at which scale. */
const shownMeshes = new Map<string, string>();
/** Build features per body (tool bodies inside), from the last update. */
const built = new Map<string, BuildFeature[]>();
/** A sketch placement's world frame, as of the last update. */
let frameOf: (p: Resolved<SketchPlacement>) => Frame | undefined = () => undefined;

/**
 * Where shapes drawn on a body face go: an extrusion's end or start face or straight side face (they follow it), else, if
 * the face is flat, a fixed plane on it (x as level as possible).
 */
function placeOn(face: PickedFace, flat: boolean): Omit<Target, 'sketch'> | null {
  const features = built.get(face.body ?? '');
  const out = face.normal.clone().negate().toArray();
  const pl = bodyPlace(face.body ?? '');
  const hit = features && faceAt(features, unplaced(pl, face.point.toArray()), unplaced(pl, out, true));
  const owner = hit && history.current.bodies.find((b) => b.features.some((f) => f.id === hit.feature))?.id;
  const placement: Resolved<SketchPlacement> | null =
    !hit || !owner ? null : hit.kind === 'cap' ? { kind: 'cap', body: owner, feature: hit.feature, ...(hit.back ? { start: true as const } : {}) } : hit.edge >= 0 ? { kind: 'side', body: owner, feature: hit.feature, shape: hit.shape, edge: hit.edge, flip: hit.rate < 0 } : null;
  const frame = placement && frameOf(placement);
  if (placement && frame) return { placement, frame, body: face.body ?? null, name: 'this face' };
  if (!flat) return null;
  const n = new Vector3(...out);
  const x = new Vector3(0, 0, 1).cross(n);
  if (x.lengthSq() < 1e-6) x.set(1, 0, 0);
  x.normalize();
  const plane = { o: face.point.toArray(), x: x.toArray(), y: n.clone().cross(x).toArray(), n: out };
  return { placement: { kind: 'plane', ...plane }, frame: plane, body: face.body ?? null, name: 'this face' };
}
let file: { name: string; handle?: FileSystemFileHandle; versions: Version[]; saved: Doc; savedAt?: Date } = {
  name: `untitled${EXTENSION}`,
  versions: [],
  saved: history.current,
};
let status = '';
let statusError = false;
/** The message is good news: green as a tool's note, for a while. */
let statusGood = false;
/** What a click on the top bar's message does (null: nothing). */
let statusAction: (() => void) | null = null;
/** An unsaved design offers once to be saved with autosave on, after this many undo steps. */
const OFFER_AFTER = 10;
let offered = false;
/** Bodies whose STEP files the kernel reads now (shown with a progress bar), and the STEP features read already. */
const reading = new Map<string, { name: string; steps: string[] }>();
const readSteps = new Set<string>();
/** Faces or edges picked with Alt-click, with their area (mm²) or length (mm). */
let pickedPart: PickedPart | null = null;
/** Other work going on, shown with the same bar (e.g. "Snapshot"). */
const busy = new Set<string>();
let toolHint: string | null = null;
/** The selected part of a fillet / chamfer (Del leaves that edge out; the whole finish: deletes it). */
let finishSel: FinishPick | null = null;
/** A step of a body selected by clicking a face it made (or its row in History): `feature` in `body`'s steps. */
let stepSel: { body: string; feature: string } | null = null;
/** The extrude tool while it runs (picking faces and sketch areas, or pulling them). */
let extruding: ExtrudeTool | null = null;
/** Counts tool starts: an extrude tool still loading its areas sees whether another tool started meanwhile. */
let extrudeRun = 0;
/** A tool picked before its objects: its toolbar name, and what clicking a body does (Enter applies booleans). */
let pending: { tool: 'boolean' | 'delete' | 'duplicate' | 'hide' | 'bake' | 'origin' | 'group' | 'move' | 'cut' | 'joint' | 'shell' | 'pattern'; pick(id: string, how: Pick): void; apply?(): void } | null = null;
/** On only for a design saved to a file (a new one starts with it off; an opened one as last switched). */
let autosave = false;
let autosaveTimer = 0;
/** The body shown alone, and what was visible before (bodies and sketches by id). */
let isolated: { body: string; before: Map<string, boolean> } | null = null;
/** All bodies or all sketches hidden for now (the list titles' eyes); their own eyes stay as they are. */
const hideAll = { objects: false, sketches: false };

const len = (mm: number, typed?: string) => ex(typed ?? fmt(mm / UNITS[history.current.units]), history.current.units);

/** A typed length in mm, or null if invalid. */
function length(text: string) {
  try {
    return evalLength({ e: text, u: history.current.units }, paramLookup(history.current.params));
  } catch {
    return null;
  }
}

/** A typed plain number (an angle), or null if invalid or a length. */
function number(text: string) {
  try {
    const q = evalQuantity({ e: text, u: history.current.units }, paramLookup(history.current.params));
    return q.dim === 0 ? q.v : null;
  } catch {
    return null;
  }
}

let revealFrame = 0;
/**
 * What was picked in the 3D view shows in the left column: its groups open, its row scrolled to, smoothly (by hand:
 * a redraw replaces the list, which ends a browser smooth scroll).
 */
function revealInList(id: string | null) {
  const doc = history.current;
  const tab = id && tabOf(doc, id);
  if (!tab) return;
  showTab(tab); // its tab opens
  // a body's sketch shows under its body, a linked copy under its source; the groups around it unfold
  const owner = ownerOf(doc, id!);
  if (owner) folded.add(`sketches:${owner}`);
  const link = doc.bodies.find((b) => b.id === id)?.link;
  if (link) folded.add(`copies:${link}`);
  const at = doc.bodies.find((b) => b.id === (owner ?? id))?.group ?? doc.groups.find((g) => g.id === id)?.parent ?? null;
  for (let g = doc.groups.find((x) => x.id === at); g; g = doc.groups.find((x) => x.id === g!.parent)) folded.delete(g.id);
  render();
  const row = document.querySelector(`#left [data-id="${CSS.escape(id!)}"]`);
  const list = row?.closest<HTMLElement>('.list-body');
  if (!row || !list) return;
  const [r, c] = [row.getBoundingClientRect(), list.getBoundingClientRect()];
  const from = list.scrollTop;
  const to = from + (r.top < c.top ? r.top - c.top : r.bottom > c.bottom ? Math.min(r.top - c.top, r.bottom - c.bottom) : 0);
  const t0 = performance.now();
  cancelAnimationFrame(revealFrame);
  const step = (now: number) => {
    const t = Math.min(1, (now - t0) / 300);
    const body = document.querySelector<HTMLElement>(`#left .list-body[data-list="${list.dataset.list}"]`);
    if (body) body.scrollTop = from + (to - from) * (1 - (1 - t) ** 3);
    if (t < 1 && body) revealFrame = requestAnimationFrame(step);
  };
  if (to !== from) revealFrame = requestAnimationFrame(step);
}

const viewer = new Viewer(document.getElementById('viewport')!, {
  fit: () => fit(),
  sketching: () => !!sketching,
  select(id, add) {
    const forPattern = pending?.tool === 'pattern';
    select(id, add);
    if (!id || !selected.includes(id) || forPattern) return; // picked for a pattern: the list stays as it is
    // a plain pick in the view shows what it holds: a group unfolds; a body's sketches, tool bodies and linked copies fold out (in the list only the arrows do)
    if (!add) {
      if (history.current.groups.some((g) => g.id === id)) folded.delete(id);
      else for (const k of [id, `sketches:${id}`, `copies:${id}`]) folded.add(k);
    }
    revealInList(id);
  },
  placeImage(id, o, width) {
    const i = history.current.images.findIndex((im) => im.id === id);
    if (i < 0) return;
    const im = history.current.images[i];
    const next = { ...im, width: width ?? im.width, frame: { ...im.frame, o } };
    commit(width === undefined || width === im.width ? setIn(history.current, ['images', String(i)], next) : withResizedImage(history.current, next));
  },
  imageDrag() {
    const panel = moveImages();
    const u = history.current.units;
    return {
      set: (by) => (panel.inputs.forEach((f, k) => (f.value = fmt(by[k] / UNITS[u]))), panel.inputs[0].dispatchEvent(new Event('input'))),
      cancel: () => panel.end(false),
    };
  },
  resizePlane(id, rect) {
    const i = history.current.planes.findIndex((w) => w.id === id);
    if (i >= 0) commit(setIn(history.current, ['planes', String(i), 'rect'], rect));
  },
  bodyItems: (id) => bodyItems(id),
  facePicking: () => showNote(),
  sketchMenu: (id, x, y) => sketchMenu(id, x, y),
  dragMove: () => moveAlong(0, true) ?? (() => {}),
  dragOnPaper(by, done) {
    viewer.previewMove(done ? null : by ?? new Vector3(), done ? [] : (by && sketchMove(by)?.updates) ?? [], null);
    if (done && by?.lengthSq()) moveBy(by);
  },
  pickShape(sketch, shape, how) {
    pickShape(sketch, shape, how);
    if (selected.includes(sketch)) revealInList(sketch);
  },
  setShapes,
  length,
  number,
  askSolids: (asks) => kernel.measure(asks),
  boxesKnown: () => renderSoon(), // several answers at once: one redraw
  meshOnly: (body) => meshOnly(body),
  placeOn,
  touched() {
    if (!rendersOpen) return;
    rendersOpen = false; // choosing something in the view shows it, not the renders
    render();
  },
  pickFinish(sel) {
    const before = [finishSel, stepSel];
    finishSel = sel;
    viewer.setFinishMark(sel);
    // not a finish's face: the step that made it, if not the body's first (a bulge's face: that bulge)
    const face = sel ? null : viewer.lastFaceItem();
    const bulge = face && !stepAt(face) && bulgeAt(face);
    selectStep(face && (stepAt(face) ?? (bulge ? { body: face.body, feature: bulge.feature } : null)));
    if (finishSel !== before[0] || stepSel !== before[1]) render(); // a click drops all picks: each unchanged one redrew the whole UI
  },
  format: (mm) => `${fmt(mm / UNITS[history.current.units])} ${history.current.units}`,
  dragFinish,
  dragEdges(body, edges) {
    const before = history.current;
    const i = stepsOf(before, body);
    if (i < 0) return;
    // the edges in body coordinates (the finish runs there), as polylines on the kernel's true curves
    const { pts, normals } = finishEdges(body, edges);
    const id = newId();
    // sizes stop at the largest the kernel found to fit (learnt while dragging); typed and not stopped: as typed (a chamfer's turned positive)
    const apply = (mm: number, typed?: string) => {
      const size = Math.max(Math.abs(clamped(id, mm)), 0.1);
      const rest = typed?.trim().slice(1);
      const text = typed === undefined || size !== Math.abs(mm) ? undefined : mm >= 0 ? typed : rest && length(rest) === -mm ? rest : `-(${typed})`;
      return setIn(before, ['bodies', String(i), 'features'], [...before.bodies[i].features, { id, type: 'finish', mode: mm >= 0 ? 'fillet' : 'chamfer', size: len(size, text), edges: { pts, normals }, enabled: true, baked: false, skip: [] } satisfies Feature]);
    };
    const [a, b] = edges[0][Math.floor(edges[0].length / 2)];
    let pushed = false;
    viewer.startFacePull(
      toolHost,
      viewer.screenDir(0, 1).toArray(),
      a.clone().lerp(b, 0.5),
      (mm, phase, typed) => {
        if (phase === 'cancel') {
          if (pushed) history.undo();
          stopTool();
          return update();
        }
        if (pushed || Math.abs(mm) >= 0.1) {
          if (pushed) history.replace(apply(mm, typed));
          else history.push(apply(mm, typed));
          pushed = true;
          update();
        }
        if (phase === 'done') stopTool(), render();
      },
      {
        hint: 'Drag up: fillet, down: chamfer · [{constrain}] coarse · [{precise}] precise · type a size (minus: chamfer) · release or [{confirm}]: done · [{cancel}] Abort',
        label: (mm, typed) => `${mm >= 0 ? 'Fillet' : 'Chamfer'} ${typed === undefined ? Math.abs(mm).toFixed(2) : caret(typed)}`,
        endOnUp: true,
      },
    );
  },
  enterShape(sketch, shape) {
    const s = history.current.sketches.find((x) => x.id === sketch);
    const q = s?.shapes.find((x) => x.id === shape);
    if (!s || !q) return;
    if (pending?.tool === 'move') return pickShape(sketch, shape, false); // that shape moves, without entering
    if (picks(sketch)) return select(sketch);
    if (sketching !== sketch) enterSketch(sketch, null, true);
    sketchPath = chainOf(s, q.group);
    [selected, shapeSel] = [[sketch], [shape]];
    showSelection();
  },
  pickedPart(part) {
    if (part === pickedPart) return;
    pickedPart = part;
    render();
  },
});
// what lies under the pointer lights its row in the list (orange) for the moment
viewer.onLight = () => settingsDialog('light');
viewer.onHover = (id) => {
  for (const el of document.querySelectorAll('#left .hot')) el.classList.remove('hot');
  const row = id && document.querySelector(`#left .item[data-id="${CSS.escape(id)}"]`);
  // its row lights; not in the open tab: that tab gets a dot
  const tab = id && !row && tabOf(history.current, id);
  if (row) row.classList.add('hot');
  else if (tab) document.querySelector(`#left .tabs [data-tab="${tab}"]`)?.classList.add('hot');
  if (pending) viewer.lightBodies(id && picks(id) ? [id] : []); // a waiting tool: what a click takes
};

const sections = sectionControls(
  document.getElementById('viewport')!,
  (axis, from, to, inverted) => {
    if (!drawings.open) return viewer.setSection(axis, from, to, inverted);
    // on a page: the selected drawings' own section (none selected: all on it), one undo step per drag
    const join = cutDrag;
    if (pressing && !cutDrag) (cutDrag = true), onLetGo.push(() => (cutDrag = false));
    const end = (v: number) => (Number.isFinite(v) ? v : null);
    drawings.setCut((c) => ({ ...c, sections: { ...c.sections, [axis]: [end(from), end(to)] }, inverted: { ...c.inverted, [axis]: inverted } }), join);
  },
  newSection,
);
/** A section slider dragged on a page: its changes go into one undo step. */
let cutDrag = false;
/** What the Section view and Joint animation drawers last showed (see `syncDrawers`). */
let drawersFor = '';
/** The drawers show the model's section and joints, or on a page the drawings' they set (see `targets`). */
function syncDrawers() {
  const views = drawings.open ? drawings.targets() : null;
  const key = JSON.stringify(views ? views.map((v) => [v.id, v.cut, v.joints]) : 'model');
  if (key === drawersFor) return;
  drawersFor = key;
  const c = views ? (views[0]?.cut ?? NO_CUT) : null;
  const open = (v: number | null, end: number) => v ?? end;
  sections.load(c ? { sections: { x: [open(c.sections.x[0], -Infinity), open(c.sections.x[1], Infinity)], y: [open(c.sections.y[0], -Infinity), open(c.sections.y[1], Infinity)], z: [open(c.sections.z[0], -Infinity), open(c.sections.z[1], Infinity)] }, inverted: c.inverted } : viewer.sectionState());
  sections.paper(!!drawings.open);
  // the sliders span the drawing's objects, in its group's axes if it has one (back in the model: all shown)
  const doc = history.current;
  const first = views?.[0];
  const ids = first ? shownBodies(doc, first) : views ? [] : exportable().map((b) => b.id);
  const box = first?.group ? viewer.boxAlong(ids, groupPlace(first.group).clone().invert()) : ids.reduce((b, id) => (worldBox(doc, id) ? b.union(worldBox(doc, id)!) : b), new Box3());
  if (!box.isEmpty()) sections.bounds({ min: { x: box.min.x, y: box.min.y, z: box.min.z }, max: { x: box.max.x, y: box.max.y, z: box.max.z } });
  jointsKey = '';
  renderJoints();
}
viewer.onBounds = (box) => !drawings.active && sections.bounds(box); // on a page the drawing's objects (see `syncDrawers`)

/** The settings of this browser, in the view. */
function applySettings() {
  viewer.minStep = settings.minStep;
  viewer.minAngle = settings.minAngle;
  SketchTool.guideMs = settings.guideMs;
  viewer.setAO(settings.ao);
  viewer.setSpeeds(settings.speeds);
  viewer.trackpad = settings.trackpad;
  viewer.setSurroundings(settings.surroundings);
  showBackdrop();
  viewer.setLight(effectiveLight(settings.light), !settings.light.standard);
  viewer.setUnlit(settings.noLight);
  viewer.liveChanged();
  defaultFont.font = settings.paperFont;
}

/** The design's background in the view (a design without one: the background last chosen), set again only when it changed. */
let backdropShown: Doc['background'] | null = null;
function showBackdrop() {
  const bg = history.current.background ?? settings.background;
  if (bg !== backdropShown) viewer.setBackdrop((backdropShown = bg));
}
applySettings();

const kernel = new Kernel((results, done) => {
  viewer.holdFit(!done);
  const here = new Set(history.current.bodies.map((p) => p.id));
  for (const r of results) {
    for (const id of reading.get(r.id)?.steps ?? []) readSteps.add(id);
    reading.delete(r.id);
    if (!here.has(r.id)) continue; // deleted while it was built
    if ('mesh' in r) {
      kernelErrors.delete(r.id);
      const told = r.mesh.failed ? { featureId: r.mesh.failed.id, error: r.mesh.failed.error, left: true as const } : r.mesh.broken ? { featureId: r.mesh.broken, error: 'it leaves a broken solid, so the steps after it may come out wrong' } : null;
      if (told && told.featureId !== brokenSteps.get(r.id)?.featureId && told.error.startsWith('a picked area')) notify(`${history.current.bodies.find((b) => b.id === r.id)!.name}: ${told.error}`, true);
      if (told) brokenSteps.set(r.id, told);
      else brokenSteps.delete(r.id);
      for (const [id, moves] of Object.entries(r.mesh.anchors ?? {})) {
        const shapes = stepShapes(history.current, id);
        if (shapes !== undefined) anchors.set(id, { shapes, moves });
      }
      lostEdges.set(r.id, r.mesh.lostEdges);
      cappedEdges.set(r.id, r.mesh.capped);
      pieceCounts.set(r.id, r.mesh.pieces ?? 1);
      viewer.setBody(r.id, r.mesh);
    } else {
      kernelErrors.set(r.id, r); // the viewer keeps the last valid geometry
      cappedEdges.delete(r.id); // held edges told only for what was built
      if (r.max) clampFinish(r.id, r.featureId, r.max);
    }
  }
  if (done) viewer.holdFit(false);
  if (done) viewer.liveChanged(), viewer.warmShaders();
  cutting?.refresh();
  wallCheck?.();
  renderSoon();
}, (results) => {
  for (const { id, exact } of results) viewer.setExact(id, exact);
  renderSoon(); // the info panel's values exact now
});

/** `render` before the next frame, once however many lots came in meanwhile (a big file sends dozens). */
let renderFrame = 0;
const renderSoon = () => (renderFrame ||= requestAnimationFrame(() => ((renderFrame = 0), render())));

kernel.setTolerance(settings.meshDetail);

/**
 * What a drawing page of objects `ids` needs (none: all shown, new ones too, those hidden now hidden in it): the
 * `drawing` command's objects; the group whose axes it is seen along (one group, or objects all in one group; else
 * the world's); their box in those axes. Null: nothing to draw.
 */
function drawingOf(doc: Doc, ids: string[]) {
  const shown = exportable(false, ids).map((b) => b.id);
  const chosen = ids.filter((id) => contents(doc, [id]).some((b) => shown.includes(b)));
  const inside = chosen.length ? contents(doc, chosen).filter((id) => shown.includes(id)) : shown;
  const isGroup = (id: string) => doc.groups.some((g) => g.id === id);
  const around = new Set(chosen.map((id) => (isGroup(id) ? doc.groups.find((g) => g.id === id)!.parent : (doc.bodies.find((b) => b.id === id)?.group ?? null))));
  const frame = chosen.length === 1 && isGroup(chosen[0]) ? chosen[0] : around.size === 1 ? [...around][0] : null;
  // in a group's axes: from the triangles there (a turned body's world box would be too big)
  const boxes = frame ? [viewer.boxAlong(inside, groupPlace(frame).clone().invert())].filter((b) => !b.isEmpty()) : inside.flatMap((id) => worldBox(doc, id) ?? []);
  if (!boxes.length) return null;
  const objects = chosen.length ? { of: chosen } : { of: [], fresh: true, hide: [...doc.bodies, ...doc.groups].filter((o) => !o.visible).map((o) => o.id) };
  return { objects, frame: frame && doc.groups.some((g) => g.id === frame) ? frame : null, box: boxes.reduce((a, b) => a.union(b), new Box3()) };
}

/** A body's opacity in a drawing, in steps: only 0 % fully see-through, up to 25 % as 25, then 50, 75 % (above that too); only 100 % hides what is behind it. */
const opacityStep = (o: number) => (o >= 1 ? 1 : o <= 0 ? 0 : Math.min(0.75, Math.ceil(o * 4) / 4));

/**
 * The bodies drawing `v` shows as the model is built now (tool and mesh-only bodies left out), placed with its own
 * joint positions, and its eye and right as its group is turned now (else the world's); null: none built.
 */
function viewBodies(v: SheetView) {
  const doc = history.current;
  const tools = new Set(ownersOf(doc).keys());
  const ids = shownBodies(doc, v).filter((id) => built.has(id) && !tools.has(id) && !meshOnly(id));
  if (!ids.length) return null;
  const lookup = paramLookup(doc.params);
  const moved = Object.keys(v.joints).length ? jointed(doc, ownPlaces, (j) => v.joints[j.id] ?? jointValue(j, lookup)).placed : null;
  // how opaque each one is, in steps (see `opacityStep`): what lies behind a see-through one shows through it
  const bodies = ids.map((id) => ({ features: built.get(id)!, place: moved?.has(id) ? toPlace(moved.get(id)!) : bodyPlace(id), opacity: opacityStep(1 - lookOf(doc, doc.bodies.find((b) => b.id === id)!).translucency) }));
  const turn = v.group ? new Quaternion().setFromRotationMatrix(groupPlace(v.group)) : null;
  const axis = (d: V3): V3 => (turn ? (new Vector3(...d).applyQuaternion(turn).toArray() as V3) : d);
  const local = viewAxes(v);
  return { ids, bodies, eye: axis(local.eye), right: axis(local.right) };
}

/** Custom section `i` of `doc` as a plane (world; it keeps the side its normal points to); none while a value of it is wrong. */
function sectionPlane(doc: Doc, i: number, errors = new Map<string, string>()): { point: V3; normal: V3 }[] {
  const c = doc.sections[i];
  const lookup = paramLookup(doc.params);
  const offset = resolve(c.offset, lookup, `sections.${i}.offset`, errors);
  const turn = c.turn ? resolve(c.turn, lookup, `sections.${i}.turn`, errors) : 0;
  if (!Number.isFinite(offset) || !Number.isFinite(turn)) return [];
  const n = new Vector3(...c.normal);
  const x = new Vector3(0, 0, 1).cross(n);
  if (x.lengthSq() < 1e-6) x.set(1, 0, 0);
  const f = cutPlane({ o: c.origin, x: x.normalize().toArray(), n: c.normal, turn, axis: c.axis ?? null, offset });
  return [{ point: f.o, normal: f.n }];
}

/** A drawing's section for the geometry worker: its boxes kept (inverted axes: what lies outside; in the axes of `place`, a group's), its custom planes; null: it cuts nothing. */
function drawCut(doc: Doc, cut: ViewCut, place?: Place): DrawCut | null {
  const spans = (a: 'x' | 'y' | 'z'): [number | null, number | null][] => {
    const [lo, hi] = cut.sections[a];
    if (!cut.inverted[a] || (lo === null && hi === null)) return [[lo, hi]];
    return [...(lo === null ? [] : [[null, lo] as [null, number]]), ...(hi === null ? [] : [[hi, null] as [number, null]])];
  };
  const planes = doc.sections.flatMap((c, i) => (cut.custom.includes(c.id) ? sectionPlane(doc, i) : []));
  const open = (['x', 'y', 'z'] as const).every((a) => cut.sections[a].every((v) => v === null));
  if (open && !planes.length) return null;
  return { boxes: spans('x').flatMap((x) => spans('y').flatMap((y) => spans('z').map((z) => [x, y, z]))), planes, ...(place ? { place } : {}) };
}

// texts' fonts: the design's, and adding one (kept in the design)
fontSource.list = () => (history.current.fonts ?? []).map(({ id, name }) => ({ id, name }));
fontSource.add = async (family) => {
  // a web-safe one straight from this computer (missing or not allowed: picked instead)
  const found = family ? await systemFont(family) : null;
  if (family && !found) notify(`${family} could not be taken from this computer: pick it or a font file`, true);
  const font = found ?? (await pickFont());
  if (!font) return null;
  const id = newId();
  commit({ ...history.current, fonts: [...(history.current.fonts ?? []), { id, ...font }] });
  return id;
};

/** The camera before a sheet was opened, back when the model is. */
let modelCamera: CameraState | null = null;
/** The Drawings workspace (src/ui/drawings.ts): a sheet shown instead of the model while one is open. */
/** The pages' entry in the top bar's loader (see `DrawingsHost.working`). */
let drawingBusy = '';
const drawings = drawingsUI({
  working(label) {
    busy.delete(drawingBusy);
    drawingBusy = label ?? '';
    if (label) busy.add(label);
    renderSoon();
  },
  doc: () => history.current,
  commit,
  refresh: () => renderSoon(),
  seenAs(v) {
    const seen = viewBodies(v);
    return seen && { ids: seen.ids, eye: seen.eye, right: seen.right };
  },
  project(v) {
    const seen = viewBodies(v);
    if (!seen) return null;
    const { ids, bodies, eye, right } = seen;
    // cut along its group's axes as turned now (else the world's)
    const cut = drawCut(history.current, v.cut, v.group ? toPlace(groupPlace(v.group)) : undefined);
    return { key: JSON.stringify([bodies.map((b) => [stepsKey(b.features), b.place, b.opacity]), eye, right, v.hiddenLines, v.perspective, cut, !!v.shadows]), drawing: () => kernel.project(bodies, eye, right, v.hiddenLines, cut, v.perspective, ids, !!v.shadows) };
  },
  threadsOf(v) {
    const seen = viewBodies(v);
    if (!seen) return [];
    // the picture's axes (as the drawing's): x right, y = eye × x
    const [e, x] = [norm(seen.eye), norm(seen.right)];
    const y = cross(e, x);
    return seen.bodies.flatMap(({ features, place }) =>
      features.flatMap((f) => {
        if (f.type !== 'thread' || Math.abs(dot(norm(inWorld(place, f.dir, true)), e)) < 0.999) return [];
        const at = inWorld(place, f.at);
        return [{ c: [dot(at, x), dot(at, y)] as [number, number], r: f.d / 2, size: f.size }];
      }),
    );
  },
  sheetShapes: (id) => [...viewer.sketches, ...viewer.hiddenSketches].filter((s) => s.placement.kind === 'sheet' && s.placement.sheet === id).flatMap((s) => s.shapes),
  selection: () => selected.filter((id) => history.current.bodies.some((b) => b.id === id) || history.current.groups.some((g) => g.id === id)),
  newSheet(all = false) {
    // with the title block chosen last (in this browser), added to the design if it lacks it
    const known = rememberedBlock(history.current);
    const doc = known?.doc ?? history.current;
    const of = drawingOf(doc, all ? [] : selected);
    if (!of) return fail(nothingToExport()), null;
    // of one object or group: named after it
    const one = of.objects.of.length === 1 ? [...doc.bodies, ...doc.groups].find((o) => o.id === of.objects.of[0])?.name : undefined;
    const made = runCommand(doc, 'drawing', { ...of.objects, box: [of.box.min.toArray(), of.box.max.toArray()], ...(of.frame ? { frame: of.frame } : {}), ...(one ? { name: one } : {}), ...(known ? { titleBlock: known.id } : {}) });
    commit(made.doc);
    return made.result as string;
  },
  emptySheet() {
    // as the last page looks (its values too), else the first page's look with the title block chosen last
    const known = rememberedBlock(history.current);
    const doc = known?.doc ?? history.current;
    const last = doc.sheets?.at(-1);
    const s = newSheet(`Page ${(doc.sheets?.length ?? 0) + 1}`, last ? { paper: last.paper, landscape: last.landscape, titleBlock: last.titleBlock, fields: last.fields } : { ...FIRST_PAGE, ...(known ? { titleBlock: known.id } : {}) });
    commit({ ...doc, sheets: [...(doc.sheets ?? []), s] });
    return s.id;
  },
  viewsFor(ids, s) {
    const doc = history.current;
    const of = drawingOf(doc, ids);
    if (!of) return null;
    const objects = { show: of.objects.of, hide: of.objects.hide ?? [], fresh: of.objects.fresh ?? false };
    return autoSheet('', objects, of.box.min.toArray(), of.box.max.toArray(), s, titleBlockOf(doc, s.titleBlock).size[1], of.frame).views;
  },
  rememberBlock,
  defaults: () => ({ dimStyle: settings.dimStyle, decimals: settings.decimals, dateFormat: settings.dateFormat }),
  viewer,
  enter([w, h]) {
    if (sketching) exitSketch();
    stopTool();
    [selected, shapeSel] = [[], []];
    modelCamera ??= viewer.cameraState(); // from no pages to the first: the model's stays
    pagesTab(true);
    viewer.setOrthographic(true);
    update();
    viewer.lookAlong(new Vector3(0, 0, 1), new Vector3(w / 2, h / 2, 0), new Box3(new Vector3(0, 0, 0), new Vector3(w, h, 0)));
  },
  opened() {
    if (sketching) exitSketch();
    stopTool();
    [selected, shapeSel] = [[], []];
    update();
  },
  leave() {
    if (sketching) exitSketch();
    stopTool();
    pagesTab(false);
    [selected, shapeSel] = [[], []];
    update();
    if (modelCamera) viewer.setCameraState(modelCamera);
    modelCamera = null;
    render();
  },
  keep: (blob, name) => keepFile('drawings', blob, name),
  allowFolder: () => allowFolder('drawings'),
  name: () => project(),
  saved: () => file.savedAt ?? null,
  notify: (text, bad) => notify(text, bad),
});
// osifont, the page font unless Settings say otherwise: pages drawn again once it has come in
void useShipped(() => drawings.changed());

/** Whether a mouse button or finger is down (a drag may be under way), and what waits for it to come up. */
let pressing = false;
const onLetGo: (() => void)[] = [];
addEventListener('pointerdown', () => (pressing = true), true);
for (const up of ['pointerup', 'pointercancel'] as const) addEventListener(up, () => ((pressing = false), onLetGo.splice(0).forEach((f) => f())), true);
/** Resolves once no button is down: a script's result lands after a drag, not in the middle of it. */
const letGo = () => new Promise<void>((done) => (pressing ? onLetGo.push(done) : done()));

watchActivity();

/**
 * Report a bug (top bar): the dialog takes a comment and screenshots; the report holds the app's state now (what is
 * selected and named, the tool and its note, errors, the camera), the design and the last 50 things done.
 */
async function reportBug() {
  if (resumeBugReport() || document.querySelector('.bug-report')) return;
  const doc = history.current;
  const names = new Map([...doc.bodies, ...doc.sketches, ...doc.groups].map((o) => [o.id, o.name]));
  const where = await bugReport({
    view: () => viewer.snapshot(),
    design: () => pack(withViews(doc), []),
    park: (text, resume) => notify(text, false, resume),
    unpark: () => status.startsWith('Bug report put aside') && ((status = ''), (statusAction = null), render()),
    state: () => ({
      app: document.getElementById('version')?.textContent,
      at: new Date().toString(),
      browser: navigator.userAgent,
      window: [innerWidth, innerHeight, devicePixelRatio],
      file: file.name,
      dirty: history.current !== file.saved,
      units: doc.units,
      counts: { bodies: doc.bodies.length, sketches: doc.sketches.length, groups: doc.groups.length, joints: doc.joints.length, undoSteps: history.steps },
      selected: selected.map((id) => `${names.get(id) ?? '?'} (${id})`),
      shapesSelected: shapeSel,
      sketching: sketching && names.get(sketching),
      tool: toolHint,
      pointerNote,
      status: status && { text: status, error: statusError },
      buildErrors: [...kernelErrors, ...linkErrors].map(([id, e]) => `${names.get(id) ?? id}: step ${e.featureId}: ${e.error}`),
      brokenSteps: [...brokenSteps].map(([id, b]) => `${names.get(id) ?? id}: step ${b.featureId}: ${b.error}`),
      valueErrors: [...exprErrors].map(([path, e]) => `${path}: ${e}`),
      camera: viewer.cameraState(),
      settings,
    }),
  });
  if (where) notify(`Bug report saved: ${where}`);
}

/** The Shell tool's Wall panel, while open: shows whether the wall fits after each build. */
let wallCheck: (() => void) | null = null;

/** The shapes step `id` extrudes or turns, as text; none: no such step, or not of picked areas. */
function stepShapes(doc: Doc, id: string): string | undefined {
  const f = doc.bodies.flatMap((b) => b.features).find((x) => x.id === id);
  if (!f || (f.type !== 'extrude' && f.type !== 'revolve') || !f.source.areas) return undefined;
  const src = f.source;
  return JSON.stringify(src.kind === 'own' ? src.profiles : doc.sketches.find((s) => s.id === src.sketch)?.shapes.filter((q) => src.shapes.includes(q.id)));
}

/**
 * `doc` with the points of `anchors` in, of steps whose shapes changed since: those build anew anyway (written in
 * earlier, a step would build twice). A point followed from change to change stays in its area.
 */
function reanchored(doc: Doc): Doc {
  let out = doc;
  for (const [id, { shapes, moves }] of anchors) {
    const now = stepShapes(out, id);
    if (now === shapes) continue;
    anchors.delete(id);
    if (now === undefined) continue;
    const i = out.bodies.findIndex((b) => b.features.some((f) => f.id === id));
    const j = out.bodies[i].features.findIndex((f) => f.id === id);
    const areas = (out.bodies[i].features[j] as Extract<Feature, { type: 'extrude' }>).source.areas!;
    const to = (a: Area) => a.at && moves.find((m) => m.from[0] === a.at![0] && m.from[1] === a.at![1])?.to;
    out = setIn(out, ['bodies', String(i), 'features', String(j), 'source', 'areas'], areas.map((a) => (to(a) ? { ...a, at: to(a)! } : a)));
  }
  return out;
}

/** Resolves expressions, moves bodies, and rebuilds bodies whose features changed and resolved cleanly. */
function update() {
  const followed = reanchored(history.current);
  if (followed !== history.current) history.patch(followed);
  const doc = history.current;
  // the design's fonts: texts drawn again once one has come in
  useFonts(doc.fonts ?? [], () => drawings.changed());
  showBackdrop();
  viewer.imperial = doc.units === 'in' || doc.units === 'ft'; // steps and grid in inches
  const lookup = paramLookup(doc.params);
  exprErrors = new Map();
  for (const name of Object.keys(doc.params))
    try {
      lookup(name);
    } catch (err) {
      exprErrors.set(`params.${name}`, (err as Error).message);
    }
  const builds: { id: string; features: BuildFeature[] }[] = [];
  const caps: Cap[] = [];
  // sketches with an invalid value are left out (`badSketches`: why), so their steps say so instead of building
  const badSketches = new Map<string, string>();
  const sketches = new Map(
    doc.sketches.flatMap((s, i) => {
      const before = exprErrors.size;
      const resolved = resolve(s, lookup, `sketches.${i}`, exprErrors);
      if (exprErrors.size === before) return [[s.id, resolved] as const];
      badSketches.set(s.id, `${s.name} has a value that does not work: ${[...exprErrors.values()][before]}`);
      return [];
    }),
  );
  linkErrors = new Map();
  // own placements, then everything in the world with the joints where they are now
  const local = localPlaces(doc, lookup, exprErrors);
  ownPlaces.clear();
  local.own.forEach((m, id) => ownPlaces.set(id, m));
  const { still } = local;
  const { placed, problems, moving } = jointed(doc, ownPlaces, (j) => jointValue(j, lookup));
  jointProblems = problems;
  // with the joints at 0: where a body a joint moves takes its sketches and its tool bodies from (moving a joint builds nothing new)
  const rest = moving.size ? jointed(doc, ownPlaces, () => 0).placed : placed;
  const atRest = (id: string) => (rest.get(id) ?? new Matrix4()).clone();
  groupPlaces.clear();
  for (const g of doc.groups) groupPlaces.set(g.id, placed.get(g.id)!);
  const shownIn = (id: string | null) => {
    for (const seen = new Set<string>(); id && !seen.has(id); ) {
      const g = doc.groups.find((q) => q.id === id);
      if (!g) break;
      if (!g.visible) return false;
      seen.add(id);
      id = g.parent;
    }
    return true;
  };
  // 1: own features (sketches on other bodies' faces wait for those faces; faces never depend on booleans)
  const own = new Map<string, Map<string, BuildFeature>>();
  const sourceSteps = new Map<number, Resolved<Feature>[]>(); // a source's steps, resolved once for all its copies
  let pending = doc.bodies.flatMap((p, i) => {
    if (!still.has(p.id)) {
      const m = placed.get(p.id)!;
      bodyPlaces.set(p.id, m);
      const [at, turn] = [new Vector3(), new Quaternion()];
      m.decompose(at, turn, new Vector3());
      positions.set(p.id, at.toArray());
      viewer.setPlacement(p.id, at, turn);
    }
    const before = exprErrors.size;
    // a linked copy: its source's steps (errors shown at the source), then its own; a finger joint belongs to its two bodies
    const k = p.link ? doc.bodies.findIndex((b) => b.id === p.link) : -1;
    if (k >= 0 && !sourceSteps.has(k)) sourceSteps.set(k, resolve(doc.bodies[k].features, lookup, `bodies.${k}.features`, exprErrors).filter((f) => f.type !== 'fingers'));
    const shared = sourceSteps.get(k) ?? [];
    const resolved = [...shared, ...resolve(p.features, lookup, `bodies.${i}.features`, exprErrors)];
    return exprErrors.size === before ? [{ id: p.id, resolved, at: bodyPlace(p.id) }] : [];
  });
  // extra views explode groups along their own axes
  viewer.explodeRoot = explodeTree(doc, (g) => new Quaternion().setFromRotationMatrix(groupPlaces.get(g) ?? new Matrix4()));
  viewer.placed();
  const resolvedOf = new Map(pending.map((b) => [b.id, b.resolved]));
  // joints still playing stay where they are in their motion (another one stopping saves and redraws everything)
  if (playing.size) placeJoints(playingValues());
  // work planes: moved along their normal by their offset; shown green (a rectangle around what they cover), drawing tools take them
  const workRects = new Map<string, [number, number, number, number]>();
  const workFrames = new Map(
    doc.planes.map((w, i) => {
      const num = (v: number) => (Number.isFinite(v) ? v : 0);
      const [d, t] = [resolve(w.offset, lookup, `planes.${i}.offset`, exprErrors), resolve(w.turn, lookup, `planes.${i}.turn`, exprErrors)].map(num);
      const points = w.points.map((p, k) => resolve(p, lookup, `planes.${i}.points.${k}`, exprErrors).map(num) as V3);
      const frame = workFrame({ o: w.o, x: w.x, y: w.y, n: w.n }, d, t, w.axis, points);
      // along an edge, before its point: a square on the edge
      const [a, b] = w.mode === 'edge' && !points.length && w.hull.length === 2 ? w.hull : [];
      const square = a && b ? [1, -1].map((k) => add(scale(add(a, b), 0.5), scale(frame.y, (k * Math.hypot(...sub(b, a))) / 2))) : [];
      workRects.set(w.id, planeRect(frame, [...w.hull, ...square, ...points], w.rect && { rect: w.rect, keep: points }));
      return [w.id, frame] as const;
    }),
  );
  viewer.setWorkPlanes(doc.planes.filter((w) => w.visible && !drawings.active).map((w) => ({ id: w.id, name: w.name, frame: workFrames.get(w.id)!, rect: workRects.get(w.id)! })));
  showImages();
  /** A placement's frame in the world; undefined while its body is not built (or its face is gone). */
  const worldFrame = (p: Resolved<SketchPlacement>): Frame | undefined => {
    if (p.kind === 'base') return { ...BASE[p.axis], o: scale(BASE[p.axis].n, p.offset) };
    if (p.kind === 'plane') return p.group ? placeFrame(toPlace(groupPlace(p.group)), { o: p.o, x: p.x, y: p.y, n: p.n }) : { o: p.o, x: p.x, y: p.y, n: p.n };
    if (p.kind === 'work') return workFrames.get(p.plane);
    if (p.kind === 'image') return doc.images.find((im) => im.id === p.image)?.frame;
    if (p.kind === 'sheet') return BASE.xy; // its paper, seen in the Drawings workspace only
    if (p.kind === 'cap') return caps.find((c) => c.body === p.body && c.feature === p.feature && !c.start === !p.start)?.frame;
    const parts = own.get(p.body);
    const f = parts && sideFrame([...parts.values()], p.feature, p.shape, p.edge, p.flip);
    return f && placeFrame(bodyPlace(p.body), f);
  };
  frameOf = worldFrame;
  /** The group or body that moves a placement's frame (none: fixed in the world). */
  const moverOf = (p: Resolved<SketchPlacement>) => (p.kind === 'plane' ? (p.group ?? null) : p.kind === 'cap' || p.kind === 'side' ? p.body : null);
  /**
   * World frame `w` (moved by `mover`) in body `id`'s coordinates (`self`) or its group's. A body a joint moves counts
   * it as everything sits with the joints at 0, so it goes along with its joint (a sketch fixed in the world would else
   * hold it still); any other rides along with what `w` lies on.
   */
  const toLocal = (id: string, w: Frame, mover: string | null, self: boolean) => {
    if (!moving.has(id)) return placeFrame(toPlace(self ? (bodyPlaces.get(id) ?? new Matrix4()) : parentPlace(id)), w, true);
    const at0 = (k: string) => (rest.get(k) ?? new Matrix4()).clone();
    const w0 = mover ? placeFrame(toPlace(at0(mover).multiply(placed.get(mover)!.clone().invert())), w) : w;
    return placeFrame(toPlace(self ? at0(id) : at0(id).multiply((ownPlaces.get(id) ?? new Matrix4()).clone().invert())), w0, true);
  };
  for (let progress = true; pending.length && progress; ) {
    progress = false;
    pending = pending.filter(({ id, resolved, at }) => {
      // a sketch on this body's own face is unplaced into its coordinates; one elsewhere counts in them as it is (as base
      // planes do): the body moves away from it freely, and its sketch is shown moved along
      // a cutting sketch where it is in the world (a base-plane one placed by its group), in this body's coordinates
      const sketchFrame = (sk: Resolved<Sketch>) => (sk.plane.kind === 'base' ? placeFrame(toPlace(groupPlace(sk.group)), worldFrame(sk.plane)!) : worldFrame(sk.plane));
      const sketchMover = (sk: Resolved<Sketch>) => (sk.plane.kind === 'base' ? sk.group : moverOf(sk.plane));
      const cutterFrame = (sk: Resolved<Sketch>) => {
        const w = sketchFrame(sk);
        return w && toLocal(id, w, sketchMover(sk), true);
      };
      // a loft's or sweep's sketch in its group's coordinates: the body's own position and turn move its solid from there
      const sectionFrame = (sk: Resolved<Sketch>) => {
        const w = sketchFrame(sk);
        return w && toLocal(id, w, sketchMover(sk), false);
      };
      // a face of this body: in its coordinates; any other face or plane: in those of its group (moved by its joint),
      // so the body still moves away from it freely by its own position and turn
      const built = new Map<string, BuildFeature>();
      const faceOf = (p: Exclude<Resolved<SketchPlacement>, { kind: 'base' }>) => {
        // a side of this body's own earlier step (a step drawn on it): from those built so far, in its coordinates
        if (p.kind === 'side' && p.body === id) return sideFrame([...built.values()], p.feature, p.shape, p.edge, p.flip);
        const f = worldFrame(p);
        return f && toLocal(id, f, moverOf(p), p.kind === 'cap' && p.body === id);
      };
      for (const s of resolved) {
        if (s.type === 'boolean' || s.type === 'fingers' || s.type === 'mesh') continue; // meshes are shown as they are; booleans and finger joints take other bodies (below)
        const b = toBuild(s, id, sketches, faceOf, cutterFrame, sectionFrame);
        if (b === null) return true; // wait for the other body
        if (typeof b === 'string') {
          const json = JSON.stringify(s);
          const bad = [...badSketches].find(([k]) => json.includes(`"${k}"`))?.[1];
          return (progress = true), linkErrors.set(id, { featureId: s.id, error: `Cannot build: ${bad ?? b}` }), false;
        }
        built.set(s.id, b);
      }
      progress = true;
      own.set(id, built);
      const list = [...built.values()].filter((f) => f.type !== 'boolean' && f.type !== 'fingers');
      const plan = frames(list);
      for (const s of list) {
        const f = plan.get(s.id);
        if (s.type === 'extrude' && f && !s.through) caps.push({ body: id, feature: s.id, frame: placeFrame(at, capFrame(f, s.depth)) }, { body: id, feature: s.id, start: true, frame: placeFrame(at, startFrame(f, s.depth, s.back)) });
      }
      return false;
    });
  }
  for (const { id, resolved } of pending) linkErrors.set(id, { featureId: resolved[0]?.id ?? '', error: "Cannot build: its sketch's face is gone, or sketches lie on each other's faces in a circle" });
  // 2: booleans take their tool bodies' full features, placed as the tool sits in the body's coordinates
  // while a sketch is open, the bodies it changes keep their steps (as built before): they change once it is left
  const held = sketching ? new Map([...builtFrom(doc, sketching)].flatMap((id) => (built.has(id) ? [[id, built.get(id)!] as const] : []))) : null;
  built.clear();
  const owner = ownersOf(doc);
  const full = new Map<string, BuildFeature[] | string>();
  // `bare`: without its finger joints (what a finger joint with it takes: they would need each other)
  const fullOf = (id: string, path: string[] = [], bare = false): BuildFeature[] | string => {
    const done = full.get(bare ? `${id} bare` : id);
    if (done) return done;
    if (path.includes(id)) return 'bodies cut or join each other in a circle';
    const parts = own.get(id);
    if (!parts) return 'its tool body cannot be built';
    const out: BuildFeature[] = [];
    for (const s of resolvedOf.get(id)!) {
      if (s.type === 'mesh' || (bare && s.type === 'fingers')) continue;
      if (s.type === 'fingers') {
        // the other body as it sits by this one; the first's count and width count for both
        if (!doc.bodies.some((b) => b.id === s.body)) continue; // its partner was deleted
        const other = fullOf(s.body, [...path, id], true);
        if (typeof other === 'string') return other;
        const lead = s.first ? s : (resolvedOf.get(s.body)?.find((f) => f.type === 'fingers' && f.body === id) as typeof s | undefined) ?? s;
        const relative = atRest(id).invert().multiply(atRest(s.body));
        const from = lead.from && (new Vector3(...lead.from).applyMatrix4((bodyPlaces.get(id) ?? new Matrix4()).clone().invert()).toArray() as V3);
        out.push({ id: s.id, type: 'fingers', features: other, place: toPlace(relative), count: Math.max(1, lead.count), width: Math.max(0, lead.width), clearance: Math.max(0, lead.clearance ?? 0), ...(from ? { from } : {}), first: s.first });
        continue;
      }
      if (s.type !== 'boolean') {
        out.push(parts.get(s.id)!);
        continue;
      }
      if (!doc.bodies.some((b) => b.id === s.body)) return 'its tool body was deleted';
      if (resolvedOf.get(s.body)?.some((f) => f.type === 'mesh')) return 'a mesh body cannot be a tool body yet';
      const tool = fullOf(s.body, [...path, id]);
      if (typeof tool === 'string') return tool;
      // as the tool sits by the body that owns it (a linked copy: by its source, so the copy is cut the same; a piece
      // sharing its original's tools: as the original is, wherever either goes); a linked boolean's: by this body
      const self = doc.bodies.find((b) => b.id === id)?.link ?? id;
      const by = s.linked ? self : (owner.get(s.body) ?? self);
      const relative = atRest(by).invert().multiply(atRest(s.body));
      const grow = s.grow ? { grow: s.grow } : {};
      const joint = s.along ? doc.joints.find((j) => j.id === s.along) : undefined;
      const way = joint && jointWay(doc, joint);
      if (way) {
        // from the joint's start, in this body's coordinates; a body that moves itself sees the tool go the other way round
        const home = way.from.get(by) ?? new Matrix4();
        const moves = !home.equals(way.half.get(by) ?? home);
        const back = home.clone().invert();
        const dir = new Vector3(...way.sweep.dir).transformDirection(back).multiplyScalar(moves ? -1 : 1).toArray();
        const sweep = { ...way.sweep, at: new Vector3(...way.sweep.at).applyMatrix4(back).toArray(), dir };
        out.push({ id: s.id, type: 'boolean', op: s.op, features: tool, place: toPlace(back.multiply(way.from.get(s.body) ?? new Matrix4())), ...grow, sweep });
      } else out.push({ id: s.id, type: 'boolean', op: s.op, features: tool, place: toPlace(relative), ...grow });
    }
    full.set(bare ? `${id} bare` : id, out);
    return out;
  };
  for (const id of own.keys()) {
    // an imported mesh skips the kernel: the viewer shows it as it is, its Scale steps applied (again when they or it changed)
    const mesh = resolvedOf.get(id)?.find((f) => f.type === 'mesh');
    if (mesh) {
      const scaled = resolvedOf.get(id)!.flatMap((f) => (f.type === 'scale' ? [{ at: f.at, by: f.by }] : []));
      const key = `${mesh.id} ${mesh.scale} ${JSON.stringify(scaled)}`;
      if (shownMeshes.get(id) !== key && mesh.scale > 0) viewer.setBody(id, meshBody(mesh.vertices, mesh.triangles, mesh.scale, mesh.uvs, scaled)), shownMeshes.set(id, key);
      continue;
    }
    const features = fullOf(id);
    if (typeof features === 'string') linkErrors.set(id, { featureId: resolvedOf.get(id)?.find((f) => f.type === 'boolean')?.id ?? '', error: `Cannot build: ${features}` });
    else {
      const steps = held?.get(id) ?? features;
      builds.push({ id, features: steps }), built.set(id, steps);
    }
  }
  // also one the sketch as it is now cannot build (an open outline, …)
  if (held) for (const [id, steps] of held) if (!built.has(id)) builds.push({ id, features: steps }), built.set(id, steps), linkErrors.delete(id);
  // sketches in the world: base planes as they are, face sketches with their body
  const palette = [0x3b6fd8, 0x9b4dca, 0x0f9d8a, 0x5a8f29, 0xc2417a, 0x8a6d3b];
  // hidden ones too, for their rows' hover light
  const allSketches = doc.sketches.flatMap((s, i) => {
    const r = sketches.get(s.id);
    const p = r?.plane;
    if (!r || !p) return [];
    // a sheet's sketches only while it is open, the model's only while none is
    const onPaper = p.kind === 'sheet' ? p.sheet === drawings.open : !drawings.active;
    const visible = onPaper && s.visible && !(hideAll.sketches && s.id !== sketching) && shownIn(s.group);
    // a sketch moves with the body that extrudes it (its extrusion lies in that body's coordinates), else a base-plane one with its group
    const carrier = carrierOf(doc, s.id);
    const world = worldFrame(p);
    // (a carried sketch off a base plane lies in its carrier's group's coordinates, as the carrier's extrusion does)
    const carried = (c: string, f: Frame) => placeFrame(bodyPlace(c), p.kind === 'base' ? f : toLocal(c, f, moverOf(p), false));
    const frame = world && (carrier && bodyPlaces.has(carrier) ? carried(carrier, world) : p.kind === 'base' ? placeFrame(toPlace(groupPlace(s.group)), world) : world);
    return frame ? [{ visible, sketch: { id: s.id, color: palette[i % palette.length], frame, placement: p, shapes: r.shapes, groups: s.groups } satisfies ViewSketch }] : [];
  });
  const shown = allSketches.flatMap((x) => (x.visible ? [x.sketch] : []));
  viewer.hiddenSketches = allSketches.flatMap((x) => (x.visible ? [] : [x.sketch]));
  viewer.setCustomSections(doc.sections.flatMap((c, i) => (c.enabled ? sectionPlane(doc, i, exprErrors) : [])));
  const ids = new Set(doc.bodies.map((p) => p.id));
  for (const id of kernelErrors.keys()) if (!ids.has(id)) kernelErrors.delete(id);
  for (const id of brokenSteps.keys()) if (!ids.has(id)) brokenSteps.delete(id);
  for (const id of positions.keys()) if (!ids.has(id)) positions.delete(id), bodyPlaces.delete(id);
  selected = selected.filter((id) => ids.has(id) || [...doc.sketches, ...doc.groups, ...doc.planes, ...doc.images].some((o) => o.id === id));
  if (isolated && !ids.has(isolated.body) && !doc.groups.some((g) => g.id === isolated!.body)) isolated = null;
  const shapes = doc.sketches.find((s) => s.id === activeSketch())?.shapes ?? [];
  shapeSel = shapeSel.filter((id) => shapes.some((q) => q.id === id));
  // sphere centres snap like corners; their outlines give guides
  viewer.setSpheres(
    doc.bodies.flatMap((b) =>
      b.visible && !hideAll.objects && shownIn(b.group) && !drawings.active ? (resolvedOf.get(b.id) ?? []).flatMap((f) => (f.type === 'sphere' ? [{ center: new Vector3(...inWorld(bodyPlace(b.id), [f.x, f.y, f.z])), r: f.d / 2, body: b.id }] : [])) : [],
    ),
  );
  viewer.setPhotos([...BUILT_IN_PHOTOS, ...allPhotos()]);
  // what goes along when dragged: an attach's parts each take all the others; a joint's moving parts go only with its
  // whole parent (a body inside a parent group moves alone, as the move itself does)
  viewer.carried = new Map();
  viewer.jointed = [];
  viewer.entangled = new Set(doc.joints.flatMap((j) => (j.kind === 'attach' ? contents(doc, [j.parent, ...j.children]) : [])));
  for (const j of doc.joints) {
    const [p, c] = [contents(doc, [j.parent]), contents(doc, j.children)];
    if (j.kind !== 'attach') viewer.jointed.push({ from: p, to: c });
    else for (const id of [...p, ...c]) viewer.carried.set(id, [...(viewer.carried.get(id) ?? []), ...[...p, ...c].filter((x) => x !== id)]);
  }
  viewer.setLooks(doc.bodies.map((b) => ({ ...b, surfaceAt: surfaceFrame(b), look: lookOf(doc, b), visible: b.visible && !hideAll.objects && shownIn(b.group) && !drawings.active, owner: owner.get(b.id), cutter: owner.has(b.id), outlined: !b.folded && b.visible && !hideAll.objects && shownIn(b.group) && doc.bodies.some((o) => o.features.some((f) => f.type === 'boolean' && f.body === b.id && f.free)) })));
  selectInView(doc);
  viewer.setSketches(shown, activeSketch(), shapeSel);
  const drawn = shown.find((s) => s.id === sketching);
  if (sketching && !drawn) exitSketch(() => queueMicrotask(update)); // not inside this update
  else viewer.setSketchGrid(drawn?.frame ?? null, drawn?.placement.kind === 'base');
  viewer.retain(ids);
  // STEP files not read yet: a progress bar until their body comes back
  const stepsOf = (fs: BuildFeature[]): Extract<BuildFeature, { type: 'step' }>[] => fs.flatMap((f) => (f.type === 'step' ? [f] : f.type === 'boolean' || f.type === 'fingers' ? stepsOf(f.features) : []));
  for (const b of builds) {
    const fresh = stepsOf(b.features).filter((s) => !readSteps.has(s.id));
    if (fresh.length) reading.set(b.id, { name: fresh.map((s) => s.source).join(', '), steps: fresh.map((s) => s.id) });
  }
  viewer.listOrder = tree(doc, new Set()).flatMap((r) => (r.kind === 'body' ? [r.id] : []));
  kernel.build(builds);
  if (builds.length) slowBuild();
  viewer.liveChanged();
  scheduleAutosave();
  offerAutosave();
  drawings.changed();
  render();
}

/** Where body `b`'s overlay lies, as the viewer takes it (none: the middle of its box, unturned). */
const surfaceFrame = (b: Body) => b.surfaceAt && { at: b.surfaceAt.at && new Vector3(...b.surfaceAt.at), turn: turnOf({ rx: b.surfaceAt.turn[0], ry: b.surfaceAt.turn[1], rz: b.surfaceAt.turn[2] }) };

/** `next` as the design now, one undo step (`join`: into the last one). */
function commit(next: Doc, join = false) {
  const before = history.current;
  const settled = follow(before, next);
  if (join) history.replace(settled);
  else history.push(settled);
  // what changed, by the objects that are new or other now (unchanged ones stay the same objects)
  const [was, now] = [[...before.bodies, ...before.sketches, ...before.groups], [...settled.bodies, ...settled.sketches, ...settled.groups]];
  const [same, ids] = [new Set<object>(was), new Set(now.map((o) => o.id))];
  const changed = now.filter((o) => !same.has(o)).map((o) => o.name);
  const gone = was.filter((o) => !ids.has(o.id)).map((o) => o.name);
  noteActivity('step', `${join ? 'into the last undo step' : `undo step ${history.steps}`}: ${[changed.length && `changed ${changed.join(', ')}`, gone.length && `gone ${gone.join(', ')}`].filter(Boolean).join(' · ') || 'other settings'}`);
  update();
  clashAgain?.();
}

/**
 * Tool bodies stick to their owner: an owner moved from `before` to `next` takes those that did not move themselves
 * along; so does a joint's parent its parts, and a part of an attach its parent (and so the other parts).
 */
function follow(before: Doc, next: Doc): Doc {
  const owner = ownersOf(next);
  if (!owner.size && !next.joints.length) return next;
  const at = (doc: Doc, id: string) => {
    const g = doc.groups.find((x) => x.id === id);
    const position = g ? (g.origin.kind === 'custom' ? g.origin.position : undefined) : doc.bodies.find((q) => q.id === id)?.position;
    return position && (resolve(position, paramLookup(doc.params), '', new Map()) as Vec3);
  };
  // a group: by its own origin, else by its bodies when all of them moved as one
  const by = (id: string): Vec3 | undefined => {
    const g = next.groups.find((x) => x.id === id);
    if (g && g.origin.kind !== 'custom') {
      const all = contents(next, [id]).filter((x) => next.bodies.some((b) => b.id === x)).map(by);
      return all.length && all.every((d) => d && d.every((v, k) => Math.abs(v - all[0]![k]) < 1e-9)) ? all[0] : undefined;
    }
    const [p, q] = [at(before, id), at(next, id)];
    return p && q && (q.map((v, k) => v - p[k]) as Vec3);
  };
  const still = (v: Vec3 | undefined) => !v || v.every((x) => !(Math.abs(x) > 1e-9));
  const moved = (id: string) => !still(by(id)) && by(id)!.every(Number.isFinite);
  let out = next;
  const spin = (m: Matrix4) => new Matrix4().extractRotation(m);
  // `d` in `id`'s group's coordinates; each tool takes it in its own group's (turned otherwise: the same move in the world)
  const drag = (id: string, d: Vec3, seen: Set<string>) => {
    for (const [tool, o] of owner) {
      // a tool drawn on its owner's face goes along with that face already
      if (o !== id || seen.has(tool) || !still(by(tool)) || onFaceOf(next, tool, id)) continue;
      seen.add(tool);
      const i = out.bodies.findIndex((b) => b.id === tool);
      const p = at(out, tool)!;
      const local = new Vector3(...d).applyMatrix4(spin(parentPlace(id))).applyMatrix4(spin(parentPlace(tool)).invert()).toArray() as Vec3;
      out = setIn(out, ['bodies', String(i), 'position'], out.bodies[i].position.map((x, k) => plus(x, p[k], local[k])));
      drag(tool, local, seen);
    }
  };
  for (const b of next.bodies) if (moved(b.id)) drag(b.id, by(b.id)!, new Set([b.id]));
  // what goes along moves by as much in the world (a joint's parts would else swing around an axis that left them),
  // each counting it in its own group's (turned) coordinates
  const world = (id: string) => new Vector3(...by(id)!).applyMatrix4(spin(parentPlace(id)));
  const shift = (id: string, w: Vector3) => {
    if (!still(by(id))) return; // moved itself
    const local = w.clone().applyMatrix4(spin(parentPlace(id)).invert()).toArray();
    const i = out.bodies.findIndex((b) => b.id === id);
    if (i >= 0) {
      const p = at(out, id)!;
      out = setIn(out, ['bodies', String(i), 'position'], out.bodies[i].position.map((x, k) => plus(x, p[k], local[k])));
      return drag(id, local, new Set([id]));
    }
    const g = out.groups.findIndex((x) => x.id === id);
    const o = out.groups[g]?.origin;
    if (o?.kind === 'custom') {
      const p = resolve(o.position, paramLookup(out.params), '', new Map()) as Vec3;
      out = setIn(out, ['groups', String(g), 'origin', 'position'], o.position.map((x, k) => plus(x, p[k], local[k])));
    } else if (o) for (const b of contents(out, [id])) if (out.bodies.some((x) => x.id === b)) shift(b, w);
  };
  // the parents moved: by themselves, or by a part of an attach
  const parents = new Map<string, Vector3>();
  for (const j of next.joints) {
    if (moved(j.parent)) parents.set(j.parent, world(j.parent));
    const part = j.kind === 'attach' && !moved(j.parent) && !parents.has(j.parent) && j.children.find(moved);
    if (part) shift(j.parent, world(part)), parents.set(j.parent, world(part));
  }
  for (const j of next.joints) {
    const w = parents.get(j.parent);
    if (w) for (const c of j.children) shift(c, w);
  }
  // one object of an attach given a new turn alone (the rotate command): the others turn with it, around its origin
  const placeIn = (doc: Doc, id: string) => {
    const b = doc.bodies.find((q) => q.id === id)!;
    const lookup = paramLookup(doc.params);
    return new Matrix4().compose(new Vector3(...(resolve(b.position, lookup, '', new Map()) as Vec3)), turnOf(resolve(b.rotation, lookup, '', new Map())), new Vector3(1, 1, 1));
  };
  const turned = (id: string) => {
    const [b, n] = [before.bodies.find((q) => q.id === id), next.bodies.find((q) => q.id === id)];
    return !!b && !!n && JSON.stringify(b.rotation) !== JSON.stringify(n.rotation);
  };
  for (const j of next.joints) {
    const all = [j.parent, ...j.children];
    const alone = all.filter(turned);
    if (j.kind !== 'attach' || alone.length !== 1 || moved(alone[0])) continue;
    const was = bodyPlaces.get(alone[0]);
    if (!was) continue;
    const delta = parentPlace(alone[0]).multiply(placeIn(next, alone[0])).multiply(was.clone().invert());
    for (const id of all) {
      if (id === alone[0]) continue;
      const { position, rotation } = placementIn(parentPlace(id), delta.clone().multiply(bodyPlaces.get(id) ?? groupPlace(id)));
      const i = out.bodies.findIndex((b) => b.id === id);
      if (i >= 0) out = setIn(setIn(out, ['bodies', String(i), 'rotation'], rotation), ['bodies', String(i), 'position'], position);
      const g = out.groups.findIndex((x) => x.id === id);
      if (g >= 0) out = setIn(out, ['groups', String(g), 'origin'], { kind: 'custom', position, rotation });
    }
  }
  return out;
}

/** The selected sketch, if it is the only selection. */
function activeSketch() {
  return selected.length === 1 && history.current.sketches.some((s) => s.id === selected[0]) ? selected[0] : null;
}

/** Ranges (and toggles) run from the last selected item of `list` to `id`, the first one staying first. */
function picked(sel: string[], list: string[], id: string, how: Pick) {
  if (!how) return [id];
  const anchor = how === 'range' ? sel.findLast((x) => list.includes(x)) : undefined;
  if (!anchor) return sel.includes(id) ? sel.filter((x) => x !== id) : [...sel, id];
  const [a, b] = [list.indexOf(anchor), list.indexOf(id)];
  const range = list.slice(Math.min(a, b), Math.max(a, b) + 1);
  return [...sel.filter((x) => !range.includes(x)), ...(a <= b ? range : range.reverse())];
}

/** Whether a waiting tool takes the object clicked (instead of selecting or entering it): bodies; sketches unless for a boolean or group; groups to move. */
function picks(id: string) {
  if (!pending) return false;
  const { bodies, sketches, groups } = history.current;
  const lists = [bodies, ...(['boolean', 'group', 'cut', 'joint', 'shell'].includes(pending.tool) ? [] : [sketches]), ...(['move', 'joint'].includes(pending.tool) ? [groups] : [])];
  return lists.some((list) => list.some((o) => o.id === id));
}

/**
 * `how`: true toggles the object (body or sketch), 'range' selects a range of its list; null clears the selection
 * (unless adding). Selecting something else leaves sketch mode.
 */
function select(id: string | null, how: Pick = false) {
  rendersOpen = false; // choosing something shows it, not the renders
  viewer.lightSketch(null); // a list row's hover light: the row may be redrawn before the pointer leaves it
  viewer.dropPicked(); // picked faces and edges start over
  if (finishSel) viewer.setFinishMark((finishSel = null));
  if (stepSel) selectStep(null);
  if (id && picks(id)) return pending!.pick(id, how);
  if (!id && pending?.tool === 'boolean') return; // empty space keeps a Join's or Finger joint's picks (a double-click there applies them)
  // Extrude picking: a sketch chosen in the list adds its shapes (inner ones holes), or drops them
  if (extruding?.picking() && id && history.current.sketches.some((s) => s.id === id)) return void (extruding.pickSketch(id) || fail('Nothing to extrude in that sketch'));
  if (sketching && id !== sketching) exitSketch();
  const doc = history.current;
  // ranges run within the object list or within the sketch list
  const list = doc.sketches.some((s) => s.id === id) ? doc.sketches.map((s) => s.id) : tree(doc, folded).map((r) => r.id);
  if (id === null) selected = how ? selected : [];
  else selected = picked(selected, list, id, how);
  if (how) selected = wholeGroups(doc, selected); // all of a group picked: the group
  shapeSel = [];
  showSelection();
}

/**
 * The step of a body that made `face` (an extrusion's end or side, its tool body's in a boolean: that boolean; any
 * other face: the step its build says, by `index`), as `stepSel` holds it; null: the body's own first step (the body
 * itself), or none found.
 */
function stepAt(face: { body: string; point: Vector3; n: Vector3; index?: number }): { body: string; feature: string } | null {
  const features = built.get(face.body);
  if (!features) return null;
  const pl = bodyPlace(face.body);
  const id = faceAt(features, unplaced(pl, face.point.toArray()), unplaced(pl, face.n.toArray(), true))?.feature ?? (face.index === undefined ? undefined : viewer.faceStep(face.body, face.index));
  const doc = history.current;
  const steps = doc.bodies[stepsOf(doc, face.body)];
  if (!id || !steps) return null;
  // a tool body's step: its boolean in this body
  const k = steps.features.findIndex((f) => f.id === id || (f.type === 'boolean' && doc.bodies.find((t) => t.id === f.body)?.features.some((x) => x.id === id)));
  return k > 0 ? { body: face.body, feature: steps.features[k].id } : null;
}

/** Selects a step (null: none): its faces lit, its row open in History. */
function selectStep(sel: { body: string; feature: string } | null) {
  stepSel = sel;
  const s = sel;
  viewer.setStepMark(
    s && {
      body: s.body,
      of: (at, n, free, index) => (stepAt({ body: s.body, point: at, n, index })?.feature ?? (free ? bulgeNear(s.body, at)?.feature : undefined)) === s.feature,
    },
  );
}

/** A clicked sketch shape: selects its sketch and the shape (`how`: toggles it, or a range of the sketch's shapes). */
function pickShape(sketch: string, shape: string, how: Pick) {
  if (sketching && sketch !== sketching) exitSketch();
  if (activeSketch() !== sketch) [selected, shapeSel] = [[sketch], []];
  const s = history.current.sketches.find((x) => x.id === sketch);
  if (!s) return;
  // a shape in a sub-group that is not open picks the whole sub-group (a shape outside the open one closes it)
  let unit = unitAt(s, shape, sketching === sketch ? (sketchPath.at(-1) ?? null) : null);
  if (!unit) [sketchPath, unit] = [[], unitAt(s, shape, null)];
  const ids = unit!.shapes;
  if (how === true) shapeSel = ids.every((id) => shapeSel.includes(id)) ? shapeSel.filter((id) => !ids.includes(id)) : [...shapeSel, ...ids.filter((id) => !shapeSel.includes(id))];
  else shapeSel = how === 'range' ? picked(shapeSel, s.shapes.map((q) => q.id), shape, how) : ids;
  // X / Y / Z waiting: a plain click opens the field for the shapes picked; Pattern waiting: repeats them
  if ((pending?.tool === 'move' || pending?.tool === 'pattern') && !how) return pending.pick(sketch, false);
  showSelection();
}

/**
 * ⌘G in sketch mode: the selected shapes (and sub-groups wholly selected) go into a new sub-group of the open one;
 * ⇧⌘G (`apart`) dissolves the selected sub-group into its parent.
 */
function groupShapes(apart = false) {
  const doc = history.current;
  const k = doc.sketches.findIndex((x) => x.id === sketching);
  const s = doc.sketches[k];
  if (!s || !shapeSel.length) return;
  const level = sketchPath.at(-1) ?? null;
  // the selection as units at the open level: whole sub-groups, else single shapes
  const units = [...new Map(shapeSel.flatMap((id) => (unitAt(s, id, level) ? [unitAt(s, id, level)!] : [])).map((u) => [u.group ?? u.shapes[0], u])).values()];
  if (apart) {
    const g = units.length === 1 ? s.groups.find((x) => x.id === units[0].group) : undefined;
    if (!g) return fail('Select one sub-group (all its shapes) to ungroup');
    return commit(setIn(doc, ['sketches', String(k)], { ...s, groups: s.groups.filter((x) => x !== g).map((x) => (x.parent === g.id ? { ...x, parent: g.parent } : x)), shapes: s.shapes.map((q) => (q.group === g.id ? { ...q, group: g.parent ?? undefined } : q)) }));
  }
  const g = { id: newId(), name: `Group ${s.groups.length + 1}`, parent: level };
  const groups = new Set(units.flatMap((u) => (u.group ? [u.group] : [])));
  const loose = new Set(units.flatMap((u) => (u.group ? [] : u.shapes)));
  commit(setIn(doc, ['sketches', String(k)], { ...s, groups: [...s.groups.map((x) => (groups.has(x.id) ? { ...x, parent: g.id } : x)), g], shapes: s.shapes.map((q) => (loose.has(q.id) ? { ...q, group: g.id } : q)) }));
}

/**
 * Dragged shapes: writes only the values that changed, as plain numbers in the display unit (typed sizes as typed,
 * turns in degrees); the other values keep their expressions. One undo step.
 */
function setShapes(sketch: string, updates: { id: string; profile: DrawnProfile }[], typed: Partial<Record<'w' | 'h' | 'd', string>> = {}) {
  commit(withShapes(history.current, sketch, updates, typed));
}

/** Picture `next` resized or calibrated: only the picture changes, its sketches stay where they are (moved back by its middle's shift). */
function withResizedImage(doc: Doc, next: ImageRef): Doc {
  const was = doc.images.find((im) => im.id === next.id)!;
  const by = sub(next.frame.o, was.frame.o);
  const [du, dv] = [-dot(by, next.frame.x), -dot(by, next.frame.y)];
  let out: Doc = { ...doc, images: doc.images.map((im) => (im.id === next.id ? next : im)) };
  if (!du && !dv) return out;
  const lookup = paramLookup(doc.params);
  for (const k of doc.sketches.filter((k) => k.plane.kind === 'image' && k.plane.image === next.id))
    out = withShapes(out, k.id, resolve(k, lookup, '', new Map()).shapes.map((q) => ({ id: q.id, profile: shifted(q, du, dv) })));
  return out;
}

/** The sketch's shapes changed to `updates` (mm); values that did not change keep their expressions. */
function withShapes(doc: Doc, sketch: string, updates: { id: string; profile: DrawnProfile }[], typed: Partial<Record<'w' | 'h' | 'd', string>> = {}) {
  const k = doc.sketches.findIndex((s) => s.id === sketch);
  if (k < 0) return doc;
  const lookup = paramLookup(doc.params);
  const shapes = doc.sketches[k].shapes.map((q) => {
    const u = updates.find((x) => x.id === q.id);
    if (!u) return q;
    const old = resolve(q, lookup, '', new Map()) as Record<string, unknown>;
    const next = { ...q } as Record<string, unknown>;
    for (const [key, v] of Object.entries(u.profile)) {
      if (key === 'pts') next.pts = roundPts(v as [number, number][]);
      else if (key === 'curves') next.curves = roundCurves(v as (Curve | null)[]);
      else if (typeof v === 'number' && Math.abs(v - (old[key] as number)) > 1e-9) next[key] = UNITLESS.includes(key) ? ex(fmt(v)) : len(v, typed[key as 'w']);
    }
    if (q.kind === 'polygon' || q.kind === 'line') next.sizes = sizesAfter(q, old as unknown as DrawnProfile, u.profile);
    return next as Profile;
  });
  return setIn(doc, ['sketches', String(k), 'shapes'], shapes);
}

/** The selected sketch with its selected shapes resolved (mm), if any. */
function selectedShapes() {
  const doc = history.current;
  const s = doc.sketches.find((x) => x.id === activeSketch());
  if (!s || !shapeSel.length) return null;
  const r = resolve(s, paramLookup(doc.params), '', new Map());
  return { id: s.id, source: s, shapes: r.shapes.filter((q) => shapeSel.includes(q.id)) };
}

function alignShapes(how: Align) {
  const sel = selectedShapes();
  if (!sel || sel.shapes.length < 2) return;
  const by = alignment(sel.shapes.map(bounds), how);
  setShapes(sel.id, sel.shapes.map((q, i) => ({ id: q.id, profile: shifted(q, ...by[i]) })));
}

/** Arrow keys on shapes: `step` mm along the sketch axis nearest to the arrow's screen direction (`dir`, world). */
function nudgeShapes(dir: Vector3, step: number) {
  const sel = selectedShapes();
  const f = viewer.sketches.find((v) => v.id === sel?.id)?.frame;
  if (!sel || !f) return;
  const [a, b] = [f.x, f.y].map((v) => dir.dot(new Vector3(...v)));
  const [du, dv] = Math.abs(a) >= Math.abs(b) ? [Math.sign(a) * step, 0] : [0, Math.sign(b) * step];
  setShapes(sel.id, sel.shapes.map((q) => ({ id: q.id, profile: shifted(q, du, dv) })));
}

/** Copies the selected shapes `offset` mm right and down in their sketch, keeping their expressions, and selects the copies. */
function duplicateShapes(offset = 10) {
  const sel = selectedShapes();
  if (sel) addShapes(sel.id, sel.source.shapes.filter((q) => shapeSel.includes(q.id)), offset);
}

/** Copies of shapes `sources` added to sketch `sketch`, moved `offset` mm right and down (expressions kept), and selected. */
function addShapes(sketch: string, sources: Profile[], offset: number) {
  const doc = history.current;
  const lookup = paramLookup(doc.params);
  const copies = sources.map((src): Profile => {
    const m = shifted(resolve(src, lookup, '', new Map()), offset, -offset);
    const copy = { ...structuredClone(src), id: newId() };
    if ((copy.kind === 'polygon' || copy.kind === 'line') && (m.kind === 'polygon' || m.kind === 'line')) return { ...copy, pts: roundPts(m.pts), ...(m.curves ? { curves: roundCurves(m.curves) } : {}) };
    return m.kind === 'polygon' || m.kind === 'line' || copy.kind === 'polygon' || copy.kind === 'line' ? copy : offset ? { ...copy, x: len(m.x), y: len(m.y) } : copy;
  });
  [selected, shapeSel] = [[sketch], copies.map((c) => c.id)];
  commit({ ...doc, sketches: doc.sketches.map((s) => (s.id === sketch ? { ...s, shapes: [...s.shapes, ...copies] } : s)) });
}

/**
 * Joins, cuts or intersects: the first selected body keeps the result, the others become its tool bodies (owned by it,
 * editable; cutters show as red outlines, others hide). The boolean comes last, so it cuts through finishes made
 * before it (they are baked under it).
 */
function applyBoolean(op: BooleanOp) {
  const doc = history.current;
  const ids = selected.filter((id) => doc.bodies.some((b) => b.id === id));
  if (ids.length < 2) {
    // tool first: clicked bodies join the selection, Enter applies
    [selected, shapeSel] = [ids, []];
    pending = {
      tool: 'boolean',
      pick(id) {
        selected = selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id];
        showSelection();
      },
      apply() {
        cancelPending();
        applyBoolean(op);
      },
    };
    toolHint = `Click the body that keeps the result · then the ones to ${{ union: 'join', subtract: 'cut it', intersect: 'intersect' }[op]} · [{confirm}] applies · [{cancel}] Abort`;
    return showSelection();
  }
  // a join or intersect into linked copies goes into all of them: asked first, or a body sharing no steps takes them all in
  const sharing = (id: string) => {
    const src = doc.bodies[stepsOf(doc, id)].id;
    return doc.bodies.filter((b) => b.id === src || b.link === src).map((b) => b.id);
  };
  const family = sharing(ids[0]);
  const free = op !== 'subtract' && family.length > 1 && ids.find((id) => sharing(id).length === 1);
  if (!free) return combine(op, ids);
  const name = (id: string) => doc.bodies.find((b) => b.id === id)!.name;
  const n = family.length;
  void ask(`"${name(ids[0])}" shares its steps with ${n - 1} linked ${n > 2 ? 'copies' : 'copy'}`, `The ${{ union: 'join', intersect: 'intersect' }[op]} would go into all ${n}, each with "${name(free)}" where it lies. Or "${name(free)}" keeps the result, with all ${n} in it.`, ['Cancel', `Into all ${n}`, `All ${n} into "${name(free)}"`]).then((a) => {
    if (history.current !== doc || a === null || a === 0) return;
    combine(op, a === 1 ? ids : [free, ...family, ...ids.filter((id) => id !== free && !family.includes(id))]);
  });
}

/** `applyBoolean` on bodies `ids`: the first keeps the result. */
function combine(op: BooleanOp, ids: string[]) {
  const doc = history.current;
  const [target, ...tools] = ids;
  // a linked copy's boolean goes to its source's steps, so every copy gets it: the tools move by the source, as they lie by the copy
  const owner = doc.bodies[stepsOf(doc, target)].id;
  const by = owner === target ? null : bodyPlaces.get(owner)!.clone().multiply(bodyPlaces.get(target)!.clone().invert());
  const steps = tools.map((body): Feature => ({ id: newId(), type: 'boolean', op, body }));
  const bodies = doc.bodies.map((b) => {
    if (tools.includes(b.id)) return { ...b, visible: op === 'subtract', ...(by ? placementIn(parentPlace(b.id), by.clone().multiply(bodyPlaces.get(b.id)!)) : {}) }; // cutters show as red outlines
    if (b.id !== owner) return b;
    return { ...b, features: [...b.features, ...steps] };
  });
  [selected, shapeSel] = [[target], []];
  commit(withToolsFolded({ ...doc, bodies }, tools));
  const done = history.current;
  // what came apart: a body per piece, in the same undo step; one that fails or breaks the solid: undone, told why
  void kernel.idle().then(() => {
    const bad = [kernelErrors.get(owner), brokenSteps.get(owner)].find((e) => e && steps.some((s) => s.id === e.featureId));
    if (bad) {
      const back = history.current === done; // not when something else was done since
      if (back) history.undo(), ([selected, shapeSel] = [ids, []]), update();
      return fail(`${{ union: 'Join', subtract: 'Cut', intersect: 'Intersect' }[op]} ${back ? 'undone' : 'failed'}: ${bad.error}`);
    }
    const { doc: next, made } = apart(history.current, [target]);
    if (!made.length) return;
    selected = [target, ...made];
    history.replace(next);
    update();
  });
}

/**
 * Bodies `ids` that are in separate pieces as last built: each keeps its first piece, a copy of it each further one
 * (named " 2", " 3" …, listed after it), cutting with its tool bodies (shared, not copied); `made`: the copies. Bodies
 * sharing steps by a link are left whole (a piece step on them would go to every linked copy).
 */
function apart(doc: Doc, ids: string[]): { doc: Doc; made: string[] } {
  let next = doc;
  const pairs: [string, string][] = [];
  for (const id of ids) {
    const n = pieceCounts.get(id) ?? 1;
    const b = next.bodies.find((x) => x.id === id);
    if (n < 2 || !b || b.link || next.bodies.some((x) => x.link === id)) continue;
    const piece = (index: number): Feature => ({ id: newId(), type: 'piece', index });
    const copies = Array.from({ length: n - 1 }, (_, k) => {
      const [c] = copiesOf(history.current, [b], [], ` ${k + 2}`).bodies;
      return { ...c, features: [...c.features, piece(k + 1)] };
    });
    next = { ...next, bodies: [...next.bodies.map((x) => (x.id === id ? { ...x, features: [...x.features, piece(0)] } : x)), ...copies] };
    pairs.push(...copies.map((c): [string, string] => [id, c.id]));
  }
  return { doc: listedAfter(next, pairs), made: pairs.map(([, c]) => c) };
}

/** Shows only body or group `id` (its tool bodies, a group's contents stay as they are); for the one shown alone: shows what was shown before. */
function isolate(id: string) {
  const doc = history.current;
  if (isolated?.body === id) {
    const { before } = isolated;
    isolated = null;
    const back = <T extends { id: string; visible: boolean }>(o: T) => ({ ...o, visible: before.get(o.id) ?? o.visible });
    return commit({ ...doc, bodies: doc.bodies.map(back), sketches: doc.sketches.map(back) });
  }
  const before = isolated?.before ?? new Map([...doc.bodies, ...doc.sketches].map((o) => [o.id, o.visible]));
  isolated = { body: id, before };
  const owner = ownersOf(doc);
  const own = new Set(contents(doc, [id])); // a group: all it holds
  const mine = (b: string) => {
    for (const seen = new Set<string>(); !seen.has(b); b = owner.get(b) ?? b) if (seen.add(b), own.has(b)) return true;
    return false;
  };
  commit({
    ...doc,
    bodies: doc.bodies.map((b) => ({ ...b, visible: mine(b.id) ? (b.id === id || b.visible) : false })),
    sketches: doc.sketches.map((s) => ({ ...s, visible: false })),
  });
}

const showImages = () => viewer.setImages(history.current.images.filter((im) => im.visible && !drawings.active).map((im) => ({ ...im, selected: selected.includes(im.id) })));

function showSelection() {
  clashAgain?.();
  showImages();
  selectInView(history.current);
  viewer.setSketches(viewer.sketches, activeSketch(), shapeSel);
  render();
}

/** Objects of one group selected (not in sketch mode): that group's contents stay, the rest fades; else null. */
function groupOf(doc: Doc) {
  const g = selectedGroup(doc);
  return g ? new Set(contents(doc, [g])) : null;
}

/** The group whose objects alone are selected (X-ray view; not in sketch mode), else null. */
function selectedGroup(doc: Doc) {
  const objects = [...doc.bodies, ...doc.sketches].filter((o) => selected.includes(o.id));
  const g = objects[0]?.group;
  return g && !sketching && objects.length === selected.length && objects.every((o) => o.group === g) ? g : null;
}

/** Grid, origin and view cube stay as they are (Rotate turning a group: the view turns once it is kept). */
let frameHeld = false;

/** The selection to the view: inside a group its grid, origin and view cube follow that group's origin. */
function selectInView(doc: Doc) {
  const named = [...doc.bodies, ...doc.sketches, ...doc.groups, ...doc.planes, ...doc.images].filter((o) => selected.includes(o.id)).map((o) => ('name' in o && o.name) || o.id);
  noteActivity('select', named.length ? named.join(', ') : 'nothing');
  viewer.select(contents(doc, selected), groupKept(doc));
  const g = selectedGroup(doc);
  // a group itself selected too: grid, origin axes and view cube follow its origin
  const own = !g && selected.length === 1 && doc.groups.some((x) => x.id === selected[0]) ? selected[0] : null;
  if (!frameHeld) viewer.setFrame(g || own ? groupPlace(g ?? own!) : null);
}

/** What stays solid while a group's objects are selected: its contents and the bodies whose eye showed them fully (they reset when it ends). */
function groupKept(doc: Doc) {
  if (clashXray) return new Set<string>(); // all see-through: only the overlaps stand out
  const kept = groupOf(doc);
  if (!kept && !sketching) solid = new Set();
  return kept && new Set([...kept, ...solid]);
}

/** The bodies moved to world positions: written as plain numbers in the display unit; untouched axes keep their expressions. */
function withPlaces(doc: Doc, moves: { id: string; position: Vec3 }[]) {
  let next = doc;
  for (const { id, position } of moves) {
    const i = doc.bodies.findIndex((p) => p.id === id);
    const before = positions.get(id);
    if (i < 0 || !before) continue;
    // in the group's (turned, jointed) coordinates: axes whose local value changed are written
    const toLocal = parentPlace(id).invert();
    const [now, was] = [position, before].map((p) => new Vector3(...p).applyMatrix4(toLocal).toArray());
    now.forEach((v, k) => {
      if (Math.abs(v - was[k]) > 1e-9) next = setIn(next, ['bodies', String(i), 'position', String(k)], ex(fmt(v / UNITS[doc.units]), doc.units));
    });
  }
  return next;
}

/** A move's distances as typed per axis (empty: none), along the axes `turn` gives. */
type Typed = { texts: string[]; turn: Quaternion };

/**
 * Moves what is selected by `by` (world mm): bodies, and groups with all they hold (one undo step). `typed`: the
 * distances as typed along the axes `turn` gives; where those are the objects' own axes, an expression stays in their positions.
 */
function nudge(by: Vec3, typed?: Typed) {
  if (selectedImages().length) commit({ ...history.current, images: history.current.images.map((im) => (selected.includes(im.id) ? { ...im, frame: { ...im.frame, o: im.frame.o.map((v, k) => v + by[k]) as Vec3 } } : im)) });
  const doc = history.current;
  const groups = new Set(selected.filter((id) => doc.groups.some((g) => g.id === id)));
  // what a selected group holds moves with it, not once more on its own
  const parentOf = (id: string) => doc.bodies.find((b) => b.id === id)?.group ?? doc.groups.find((g) => g.id === id)?.parent ?? null;
  const inside = (id: string) => {
    for (let g = parentOf(id), seen = new Set<string>(); g && !seen.has(g); seen.add(g), g = parentOf(g)) if (groups.has(g)) return true;
    return false;
  };
  const free = selected.filter((id) => !inside(id));
  const ids = free.filter((id) => groups.has(id) || doc.bodies.some((b) => b.id === id));
  const axes = (id: string, q = new Quaternion()) => (parentPlace(id).decompose(new Vector3(), q, new Vector3()), q);
  if (typed?.texts.some((t) => t.trim() && !isPlain(t)) && ids.length && ids.every((id) => axes(id).angleTo(typed.turn) < 1e-6)) {
    return commit(runCommand(doc, 'move', { ids, by: typed.texts.map((t) => t.trim() || 0), units: doc.units }).doc);
  }
  let next = withPlaces(doc, free.flatMap((id) => {
    const p = positions.get(id);
    return p ? [{ id, position: p.map((v, k) => v + by[k]) as Vec3 }] : [];
  }));
  // a group by the move command, in its parent's (turned) axes
  for (const id of free.filter((x) => groups.has(x))) {
    const turn = new Quaternion();
    parentPlace(id).decompose(new Vector3(), turn, new Vector3());
    next = runCommand(next, 'move', { ids: [id], by: new Vector3(...by).applyQuaternion(turn.invert()).toArray() }).doc;
  }
  if (next !== doc) commit(next);
}

/** ⌘A: all bodies with their eye on (tool bodies come with their owners), in sketch mode all shapes of the sketch. */
function selectAll() {
  const doc = history.current;
  const s = doc.sketches.find((x) => x.id === sketching);
  if (s) [selected, shapeSel] = [[s.id], s.shapes.map((q) => q.id)];
  else {
    const owner = ownersOf(doc);
    [selected, shapeSel] = [doc.bodies.filter((b) => b.visible && !owner.has(b.id)).map((b) => b.id), []];
  }
  showSelection();
}

/** What is selected, counted for the footer ("2 Bodies, 1 Sketch", "1 Edge"; none: ''). */
function selectionCount() {
  const doc = history.current;
  const count = (n: number, one: string, many: string) => (n ? `${n} ${n > 1 ? many : one}` : '');
  if (pickedPart) return pickedPart.kind === 'face' ? count(pickedPart.count ?? 1, 'Face', 'Faces') : count(pickedPart.count ?? 1, 'Edge', 'Edges');
  if (shapeSel.length) return count(shapeSel.length, 'Shape', 'Shapes');
  const kinds: [{ id: string }[], string, string][] = [
    [doc.bodies, 'Body', 'Bodies'],
    [doc.sketches, 'Sketch', 'Sketches'],
    [doc.groups, 'Group', 'Groups'],
    [doc.planes, 'Work plane', 'Work planes'],
    [doc.images, 'Image', 'Images'],
    [doc.joints, 'Joint', 'Joints'],
    [doc.sections, 'Section', 'Sections'],
  ];
  return kinds.map(([list, one, many]) => count(selected.filter((id) => list.some((x) => x.id === id)).length, one, many)).filter(Boolean).join(', ');
}

/** Areas and volumes one unit up (mm → cm², cm³), else the numbers get long: the unit's name and size (mm). */
const UP: Record<Unit, [string, number]> = { mm: ['cm', 10], cm: ['dm', 100], m: ['m', 1000], in: ['ft', 304.8], ft: ['ft', 304.8] };

/**
 * The info panel's rows for what is selected: a picked edge (length) or face (area); sketch shapes (size, Ø, area, a
 * line's length); bodies (box size; one body: position and turn; volume and surface area from their triangles).
 */
function infoOf(): { title: string; rows: [string, string, Measure?][]; box?: Box3; at?: Vec3; note?: string } | null {
  const doc = history.current;
  const u = doc.units;
  const num = (mm: number, power = 1) => {
    const [name, size] = power === 1 ? [u, UNITS[u]] : UP[u];
    return `${fmt(+(mm / size ** power).toFixed(3))} ${name}${power === 2 ? '²' : power === 3 ? '³' : ''}`;
  };
  // read from the view's triangles or flattened curves: see the panel's info icon
  const about = (mm: number, power = 1) => `~${num(mm, power)}`;
  if (pickedPart?.kind === 'face') {
    const n = pickedPart.count ?? 1;
    const area = (pickedPart.exact ? num : about)(pickedPart.size, 2);
    return { title: n > 1 ? 'Faces' : 'Face', rows: n > 1 ? [['Area', area], ['Faces', String(n)]] : [['Area', area]], note: pickedPart.exact ? undefined : exactNote([pickedPart.body]) };
  }
  if (pickedPart) {
    const n = pickedPart.count ?? 1;
    const val = pickedPart.exact ? num : about;
    const rows: [string, string][] = [['Length', val(pickedPart.size)]];
    if (n > 1) rows.push(['Edges', String(n)]);
    if (pickedPart.diameter) rows.push(['Ø', val(pickedPart.diameter)]);
    return { title: pickedPart.diameter ? 'Circle' : n > 1 ? 'Edges' : 'Edge', rows, note: pickedPart.exact ? undefined : exactNote([pickedPart.body]) };
  }
  const lookup = paramLookup(doc.params);
  const s = doc.sketches.find((x) => x.id === activeSketch());
  if (s) {
    const shapes = resolve(s, lookup, '', new Map()).shapes.filter((q) => !shapeSel.length || shapeSel.includes(q.id));
    if (shapes.length !== 1) return { title: shapeSel.length ? `${shapes.length} shapes` : s.name, rows: [['Shapes', String(shapes.length)]] }; // (areas would count holes too)
    const q = shapes[0];
    const [w, h] = sizeOf(q);
    const rows: [string, string][] = q.kind === 'circle' ? [['Ø', num(q.d)]] : [['Size', `${num(w)} × ${num(h)}`]];
    rows.push(q.kind === 'line' ? ['Length', num(outlineLength(q))] : ['Area', num(area(q), 2)]);
    return { title: q.kind[0].toUpperCase() + q.kind.slice(1), rows };
  }
  const ids = contents(doc, selected).filter((id) => doc.bodies.some((b) => b.id === id));
  const m = ids.flatMap((id) => viewer.measure(id) ?? []);
  if (!m.length) return null;
  const box = m.reduce((b, x) => b.union(x.box), new Box3());
  const size = box.getSize(new Vector3());
  // L / W / H along x / y / z: hovering one shows it on the box
  // exact where the kernel gave the numbers (the box: a body turned off the axes still from its triangles)
  const [sized, counted] = [m.every((x) => x.boxExact) ? num : about, m.every((x) => x.exact) ? num : about];
  const rows: [string, string, Measure?][] = [['L', sized(size.x), 0], ['W', sized(size.y), 1], ['H', sized(size.z), 2]];
  const b = ids.length === 1 && doc.bodies.find((x) => x.id === ids[0]);
  if (b) {
    const at = positions.get(b.id);
    const turn = resolve(b.rotation, lookup, '', new Map());
    if (at) rows.push(['Position', at.map((v) => num(v)).join(', '), 'at']);
    rows.push(['Rotation', `${fmt(turn.rx)}°, ${fmt(turn.ry)}°, ${fmt(turn.rz)}°`]);
  }
  rows.push(['Volume', counted(m.reduce((n, x) => n + x.volume, 0), 3)], ['Surface area', counted(m.reduce((n, x) => n + x.area, 0), 2)]);
  return { title: b ? b.name : `${ids.length} bodies`, rows, box, at: b ? positions.get(b.id) : undefined, note: exactNote(ids) };
}

/** Why some of the bodies' values come from their triangles (shown under the Info panel); none: all are exact. */
function exactNote(ids: string[]) {
  const meshes = ids.filter((id) => meshOnly(id)).length;
  const big = ids.filter((id) => !meshOnly(id) && (viewer.measure(id)?.faces ?? 0) / 2 > EXACT_MOST).length;
  const boxed = ids.filter((id) => !meshOnly(id) && (viewer.measure(id)?.faces ?? 0) / 2 > EXACT_BOXED).length - big;
  const one = ids.length === 1;
  return [
    meshes ? `${one ? 'An imported mesh' : `${meshes} imported meshes`}: no solid, every value read from the triangles.` : '',
    big ? `${one ? 'Over' : `${big} with over`} ${EXACT_MOST} faces: no exact data per face and edge, for speed; picked faces and edges read from the triangles.` : '',
    boxed ? `${one ? 'Over' : `${boxed} with over`} ${EXACT_BOXED} faces: picked faces' areas read from the triangles, for speed.` : '',
  ].filter(Boolean).join(' ') || undefined;
}

/** The largest sizes found for finishes that were too big (by feature id and kind, `id fillet`): drags stop there. */
const finishMax = new Map<string, number>();
/** A finish size `mm` (fillet positive, chamfer negative) cut to the largest known to fit, a hair under it. */
const clamped = (feature: string, v: number) => Math.sign(v) * Math.min(Math.abs(v), Math.floor((finishMax.get(`${feature} ${v >= 0 ? 'fillet' : 'chamfer'}`) ?? Infinity) * 100) / 100);

/** A finish too big for its edges: its size becomes the largest that works (in the same undo step). */
function clampFinish(body: string, feature: string, max: number) {
  const doc = history.current;
  const i = stepsOf(doc, body);
  const j = doc.bodies[i]?.features.findIndex((f) => f.id === feature) ?? -1;
  const f = doc.bodies[i]?.features[j];
  if (f?.type !== 'finish') return;
  finishMax.set(`${feature} ${f.mode}`, max);
  const size = Math.floor(max * 100) / 100; // a hair under the limit
  if (!(size > 0) || size >= evalLength(f.size, paramLookup(doc.params))) return;
  history.replace(setIn(doc, ['bodies', String(i), 'features', String(j), 'size'], len(size)));
  update();
  notify(`${f.mode === 'fillet' ? 'Fillet' : 'Chamfer'} set to ${fmt(size / UNITS[doc.units])} ${doc.units}: the largest that fits`);
}

/** A value set at `path` (`live`: replacing the step before, while dragging); a finish's size goes through `finishSize`. */
function setValue(path: string[], value: unknown, live = false) {
  const doc = setIn(history.current, path, value);
  const expr = value && typeof value === 'object' && 'e' in value ? (value as Expr) : null;
  const next = follow(history.current, expr ? cornerSize(finishSize(live ? doc : flippedDepth(doc, path, expr), path, expr), path, expr) : doc);
  if (live) history.replace(next);
  else history.push(next);
  update();
}

/**
 * An extrusion's depth set below 0 (`path` ends in it): as deep but positive, the extrusion flipped to grow the other
 * way, so it fills the same space. A body's own first extrude on its base plane (not flipped, not shared, not reaching
 * back) keeps its way and the body moves that far instead (H −40 at Z 0: H 40 at Z −40).
 */
function flippedDepth(doc: Doc, path: string[], value: Expr): Doc {
  if (path.length !== 5 || path[0] !== 'bodies' || path[2] !== 'features' || path[4] !== 'depth') return doc;
  const b = doc.bodies[+path[1]];
  const f = b?.features[+path[3]];
  const d = length(value.e);
  if (f?.type !== 'extrude' || d === null || d >= 0) return doc;
  if (path[3] !== '0' || f.flip || f.source.kind !== 'own' || f.source.plane.kind !== 'base' || f.back || b.link || doc.bodies.some((o) => o.link === b.id)) {
    const { flip, ...rest } = f;
    return setIn(doc, path.slice(0, 4), { ...rest, depth: { ...value, e: negated(value.e) }, ...(flip ? {} : { flip: true }) });
  }
  const lookup = paramLookup(doc.params);
  // the shift along its normal, in its parent's coordinates
  const [world, inverse] = [bodyPlaces.get(b.id) ?? new Matrix4(), parentPlace(b.id).invert()];
  const [p0, p1] = [new Vector3(), new Vector3(...BASE[f.source.plane.axis].n).multiplyScalar(d)].map((q) => q.applyMatrix4(world).applyMatrix4(inverse));
  const local = resolve(b.position, lookup, '', new Map());
  const moved = setIn(doc, ['bodies', path[1], 'position'], b.position.map((x, k) => plus(x, local[k], p1.getComponent(k) - p0.getComponent(k))));
  return setIn(moved, path, { ...value, e: negated(value.e) });
}

/**
 * A shape's corner set (`path` ends in `r`: all its corners, `rs.<i>`: one; below 0 a chamfer): beyond what its corner
 * takes (`cornerLimits`; all corners: the largest of them), that instead.
 */
function cornerSize(doc: Doc, path: string[], value: Expr): Doc {
  const each = path.at(-2) === 'rs';
  if (!each && path.at(-1) !== 'r') return doc;
  const shape = getIn(doc, path.slice(0, each ? -2 : -1)) as Profile | undefined;
  if (shape?.kind !== 'rect' && shape?.kind !== 'ngon' && shape?.kind !== 'polygon') return doc;
  let mm: number;
  try {
    mm = evalLength(value, paramLookup(doc.params));
  } catch {
    return doc;
  }
  const limits = cornerLimits(resolve(shape, paramLookup(doc.params), '', new Map()) as DrawnProfile);
  const of = (l: { round: number; bevel: number }) => (mm > 0 ? l.round : l.bevel);
  const max = each ? of(limits[+path.at(-1)!] ?? { round: 0, bevel: 0 }) : Math.max(0, ...limits.map(of));
  return Math.abs(mm) > max + 1e-9 ? setIn(doc, path, len(Math.sign(mm) * max)) : doc;
}

/**
 * A fillet / chamfer size set (`path`, `value`): below 0 the finish turns into the other kind, the size positive; beyond
 * the largest size known to fit it is cut to that.
 */
function finishSize(doc: Doc, path: string[], value: Expr): Doc {
  const [k, i, f, j, field] = path;
  const feature = k === 'bodies' && f === 'features' && field === 'size' ? doc.bodies[+i]?.features[+j] : undefined;
  if (feature?.type !== 'finish') return doc;
  let mm: number;
  try {
    mm = evalLength(value, paramLookup(doc.params));
  } catch {
    return doc;
  }
  const mode = mm < 0 ? (feature.mode === 'fillet' ? 'chamfer' : 'fillet') : feature.mode;
  // beyond the largest size found to fit (typed or scrubbed): that size instead
  const max = Math.abs(clamped(feature.id, mode === 'fillet' ? Math.abs(mm) : -Math.abs(mm)));
  if (max < Math.abs(mm)) return setIn(doc, ['bodies', i, 'features', j], { ...feature, mode, size: len(max) });
  if (!(mm < 0)) return doc;
  // `-3` / `-ply` lose their minus, longer expressions are wrapped
  const single = /^\s*-\s*(\$?[A-Za-z_]\w*|\d+\.?\d*|\.\d+)\s*$/.exec(value.e);
  const size = { ...value, e: single ? single[1] : `-(${value.e})` };
  return setIn(doc, ['bodies', i, 'features', j], { ...feature, mode, size });
}

/** V: the selected bodies, sketches and groups (or `ids`, also work planes and pictures) switch between hidden and shown, a body's linked copies as it goes (one step). */
function toggleVisible(ids = selected) {
  const doc = history.current;
  const to = new Map([...doc.bodies, ...doc.sketches, ...doc.groups, ...doc.planes, ...doc.images].filter((o) => ids.includes(o.id)).map((o) => [o.id, !o.visible]));
  for (const b of doc.bodies) if (b.link && to.has(b.link)) to.set(b.id, to.get(b.link)!);
  const set = <T extends { id: string; visible: boolean }>(list: T[]) => list.map((o) => (to.has(o.id) ? { ...o, visible: to.get(o.id)! } : o));
  commit({ ...doc, bodies: set(doc.bodies), sketches: set(doc.sketches), groups: set(doc.groups), planes: set(doc.planes), images: set(doc.images) });
}

/**
 * X / Y / Z: a field at the pointer takes a distance (expressions, units) along that axis; X / Y / Z in it (or Tab:
 * the next axis) add or go to that axis' field (always in X Y Z order), unless in the middle of a name, or where a name could start and a
 * parameter starts with the letter (then it is typed: Tab completes the name). While typing the selection shows moved; Enter moves it by all of them,
 * Esc or leaving cancels all. `all` (M): all three fields at once, X first, starting at `start` (mm; selected, so
 * typing replaces them). Copy: the selection stays (shown whole, not as a ghost) and a copy of it moves.
 */
function moveAlong(first: number, all = false, start: Vec3 = [0, 0, 0], made?: { sources: string[]; copies: string[] }) {
  if (selected.length && selectedImages().length === selected.length) return void moveImages();
  if (!selected.length) {
    // tool first: a click picks what moves and opens the field; Shift / ⌘ clicks collect several, Enter then
    pending = {
      tool: 'move',
      pick(id, how) {
        if (how) return (selected = selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id]), showSelection();
        if (!selected.includes(id)) selected = [...selected, id];
        cancelPending();
        showSelection();
        moveAlong(first, all, start);
      },
      apply() {
        cancelPending();
        render();
        if (selected.length) moveAlong(first, all, start);
      },
    };
    toolHint = `Click what to move${all ? '' : ` along ${'XYZ'[first]}`} · [{add}] / [{addOne}]-click several, then [{confirm}] · [{cancel}] Abort`;
    return render();
  }
  const fields: (HTMLInputElement | null)[] = [null, null, null];
  const box = Object.assign(document.createElement('div'), { className: 'axis-move cut-panel' });
  document.body.append(box);
  // at the top of the view as the other panels (again whenever the fields grow)
  const inView = new ResizeObserver(() => atTop(box));
  inView.observe(box);
  // inside a turned group its X / Y / Z, as the grid and the wheel show them
  const turn = new Quaternion();
  const inGroup = selectedGroup(history.current);
  if (inGroup) groupPlace(inGroup).decompose(new Vector3(), turn, new Vector3());
  /** The move so far (world; null: a value is not a distance); empty axes stay. */
  const by = () => {
    const mm = fields.map((f) => (f?.value.trim() ? length(f.value) : 0));
    return mm.includes(null) ? null : new Vector3(...(mm as number[])).applyQuaternion(turn);
  };
  const show = () => {
    for (const f of fields) f?.classList.toggle('invalid', !!f.value.trim() && length(f.value) === null);
    const b = by();
    const m = b && sketchMove(b);
    viewer.previewMove(b ?? new Vector3(), m?.updates ?? [], m?.across ?? null);
    viewer.ghostsWhole(copy.checked);
    // the gizmo at the selection's middle, moved along; a spoke dragged writes its axis' field
    if (middle)
      viewer.showGizmo({
        at: middle.clone().add(b ?? new Vector3()),
        axis: last ? fields.indexOf(last) : first,
        value: (k) => (fields[k]?.value.trim() ? (length(fields[k]!.value) ?? 0) : 0),
        set: (k, mm, typed) => {
          const text = typed ?? fmt(mm / UNITS[history.current.units]);
          if (fields[k] ? fields[k]!.value === text || (!mm && !fields[k]!.value.trim()) : !mm) return; // unchanged, or an axis not used
          if (!fields[k]) open(k);
          fields[k]!.value = text;
          show();
        },
      });
  };
  const spans = [0, 1, 2].map((k) => extentAlong(k));
  const middle = spans.every(Boolean) ? new Vector3(...spans.map((s) => (s![0] + s![1]) / 2)) : null;
  let closed = false; // removing the box fires focusout: close once
  let last: HTMLInputElement | null = null; // the field typed in last
  let target = false; // waiting for a click: "To object"
  let points: Vector3[] | null = null; // point to point: the points clicked so far
  const close = () => {
    if (closed) return;
    closed = true;
    inView.disconnect();
    box.remove();
    removeEventListener('pointerup', refocus, true);
    tips.cursorTip(null);
    viewer.cancelFacePick();
    viewer.previewMove(null);
    viewer.showGizmo(null);
    viewer.showMeasureLine(null);
    viewer.aiming = null;
    viewer.aimAt(null);
  };
  // the view keeps turning meanwhile: a click in it does not select (it only picks for "To object"), the field gets focus back
  const refocus = () => setTimeout(() => !closed && !box.contains(document.activeElement) && last?.focus());
  addEventListener('pointerup', refocus, true);
  const watch = () =>
    viewer.pickFace((face) => {
      if (closed) return;
      if (points && face?.snap) pointTo(face.snap);
      else if (target) reach(face?.snap);
      watch();
    }, true);
  /** Point to point: the first click where the selection is moved from, the second where to; X, Y and Z fill in. */
  const pointTo = (p: Vector3) => {
    points!.push(p);
    viewer.showMeasureLine(points![0], points![1] ?? null);
    if (points!.length < 2) return void (viewer.aiming = (s) => tips.cursorTip([s?.what, 'Where that point goes'].filter(Boolean).join('\n')));
    const d = points![1].clone().sub(points![0]).applyQuaternion(turn.clone().invert()); // in the move axes
    points = null;
    viewer.aiming = null;
    viewer.aimAt(null);
    viewer.showMeasureLine(null);
    tips.cursorTip(null);
    box.classList.remove('targeting');
    [0, 1, 2].forEach((k) => {
      if (!fields[k]) open(k);
      fields[k]!.value = fmt(d.getComponent(k) / UNITS[history.current.units]);
    });
    show();
    last?.focus();
  };
  watch();
  /** "To object": the selection moves along the field's axis until its nearest side reaches `p` (none: the value from before aiming). */
  let before = '';
  const reachTo = (p?: Vector3) => {
    const k = Math.max(0, fields.indexOf(last));
    const span = extentAlong(k, turn);
    if (!fields[k]) return;
    const t = p?.dot(new Vector3().setComponent(k, 1).applyQuaternion(turn));
    const side = t === undefined || !span ? null : t >= span[1] ? span[1] : t <= span[0] ? span[0] : Math.abs(t - span[0]) < Math.abs(t - span[1]) ? span[0] : span[1];
    fields[k]!.value = t === undefined || side === null ? before : fmt((t - side) / UNITS[history.current.units]);
    show();
  };
  /** The click: that point, and aiming ends. */
  const reach = (p?: Vector3) => {
    target = false;
    viewer.aiming = null;
    viewer.aimAt(null);
    box.classList.remove('targeting');
    tips.cursorTip(null);
    reachTo(p);
  };
  const open = (k: number) => {
    if (!fields[k]) {
      const name = 'XYZ'[k];
      // all three at once (M): they start at their start value, selected, so typing replaces it
      const input = Object.assign(document.createElement('input'), { spellcheck: false, placeholder: `0 ${history.current.units}`, value: all ? fmt(start[k] / UNITS[history.current.units]) : '' });
      input.dataset.start = input.value;
      input.dataset.complete = '';
      input.dataset.grow = '90'; // px at least; wider for long text and its result
      input.oninput = show;
      input.onfocus = () => (last = input);
      input.onkeydown = (e) => keys(e, input);
      const next = fields.slice(k + 1).find(Boolean);
      const letter = Object.assign(document.createElement('span'), { className: `axis-${name.toLowerCase()}`, textContent: name });
      box.insertBefore(cell(letter, input), next?.parentElement ?? toObject); // in X Y Z order, the button last
      fields[k] = input;
    }
    fields[k]!.focus();
    fields[k]!.select(); // typing replaces it
  };
  const keys = (e: KeyboardEvent, input: HTMLInputElement) => {
    const k = (['moveX', 'moveY', 'moveZ'] as const).findIndex((a) => pressed(e, a));
    const typingName = inName(input.value.slice(0, input.selectionStart ?? 0));
    if (k >= 0 && !typingName) return e.preventDefault(), open(k);
    // T (as X / Y / Z): the To object button
    if (pressed(e, 'toObject') && !typingName) return e.preventDefault(), toObject.querySelector('button')!.click(); // its first button (the measure one follows)
    // Tab (a completion took it already): the next axis' field (Shift: the previous), added if needed; leaving would cancel
    if (e.key === 'Tab') return e.preventDefault(), open((fields.indexOf(input) + (e.shiftKey ? 2 : 1)) % 3);
    if (pressed(e, 'cancel')) return close();
    if (pressed(e, 'confirm')) confirm();
  };
  /** Enter or ✓: moves (or copies) by all the fields. */
  const confirm = () => {
    const b = by();
    if (!b) return show();
    close();
    const typed = { texts: fields.map((f) => f?.value ?? ''), turn };
    // copies made already (Duplicate, paste) moved: again copies
    if (b.lengthSq()) lastStep = { by: b.clone(), copy: copy.checked || !!made, linked: linked.checked };
    if (copy.checked) copyMoved(b, linked.checked, typed);
    else moveBy(b, typed);
  };
  // focus moving between the fields, into the view or onto its controls (section sliders and buttons; `refocus` brings
  // it back) stays; to a text field there or a field or button elsewhere it cancels
  box.addEventListener('focusout', ({ relatedTarget: t }) => {
    const stays = !t || box.contains(t as Node) || (viewer.el.contains(t as Node) && !(t instanceof HTMLInputElement && t.type !== 'range'));
    if (!stays) close();
  });
  const toObject = toObjectButton(() => {
    target = true;
    before = last?.value ?? '';
    // the selection shows moved to what a click reaches, the pointer's note says what it is
    viewer.aiming = (s) => (tips.cursorTip([s?.what, 'Click a corner, edge or face to move to'].filter(Boolean).join('\n')), reachTo(s?.at));
    box.classList.add('targeting');
    last?.focus();
    viewer.aiming(viewer.aimHere());
  }, 'Click a corner, edge or face: the selection moves along this axis until its nearest side reaches it', measureField);
  const fromTo = Object.assign(document.createElement('button'), {
    className: 'icon',
    innerHTML: icon('pointToPoint'),
    title: 'Point to point: click a point (on the selection, say), then where it goes: X, Y and Z fill in',
    onclick: () => {
      [points, target] = [[], false];
      viewer.aiming = (s) => tips.cursorTip([s?.what, 'The point to move from'].filter(Boolean).join('\n'));
      box.classList.add('targeting');
      last?.focus();
      viewer.aiming(viewer.aimHere());
    },
  });
  const copy = Object.assign(document.createElement('input'), { type: 'checkbox', onchange: () => ((linkedLabel.hidden = !copy.checked), show(), last?.focus()) });
  const copyLabel = Object.assign(document.createElement('label'), { title: 'Leave the selection where it is and move a copy of it' });
  copyLabel.append(copy, 'Copy');
  // linked (off first): copies share their source's steps (editing one edits all); just duplicated ones change at once
  const linked = Object.assign(document.createElement('input'), {
    type: 'checkbox',
    onchange: () => {
      if (made) history.replace(relinked(history.current, made.sources, made.copies, linked.checked)), update();
      last?.focus();
    },
  });
  const linkedLabel = Object.assign(document.createElement('label'), { title: 'Copies are linked copies: they share their steps, editing one edits all of them', hidden: !made });
  linkedLabel.append(linked, 'Linked');
  // copies made already (Duplicate, paste): no Copy; Linked only while their sources are there
  box.append(toObject, fromTo, ...(made ? [] : [copyLabel]), ...(made && !made.sources.length ? [] : [linkedLabel]), panelButton('✓', 'Move it ({confirm}); {cancel}: Abort', () => confirm()));
  if (all) [2, 1, 0].forEach(open); // all three, then the cursor goes to `first`
  open(first);
  show();
  return close;
}

/** Where the selection reaches along `axis` (world mm, without the move preview): bodies' boxes, or the moved shapes' outlines. */
/** How far a point lies from the nearest side of the selection's box (mm). */
const nearestSide = (p: Vector3) => Math.min(...[0, 1, 2].flatMap((k) => (extentAlong(k) ?? []).map((v) => Math.abs(p.getComponent(k) - v))));

function extentAlong(axis: number, turn = new Quaternion()): [number, number] | null {
  const doc = history.current;
  const dir = new Vector3().setComponent(axis, 1).applyQuaternion(turn); // `turn`: a turned group's axes
  const s = doc.sketches.find((x) => x.id === activeSketch());
  const f = viewer.sketches.find((v) => v.id === s?.id)?.frame;
  if (s && f) {
    const shapes = resolve(s, paramLookup(doc.params), '', new Map()).shapes.filter((q) => !shapeSel.length || shapeSel.includes(q.id));
    const at = shapes.flatMap((q) => {
      const [x0, y0, x1, y1] = bounds(q);
      return [[x0, y0], [x1, y0], [x0, y1], [x1, y1]].map(([u, v]) => new Vector3(...toWorld(f, u, v)).dot(dir));
    });
    return at.length ? [Math.min(...at), Math.max(...at)] : null;
  }
  const ids = contents(doc, selected);
  const shift = viewer.moved().dot(dir); // the preview's offset
  // turned axes: the box in them (a world box's corners reach further along them)
  if (!turn.equals(new Quaternion())) {
    const b = viewer.boxAlong(ids, new Matrix4().makeRotationFromQuaternion(turn).invert());
    return b.isEmpty() ? null : [b.min.getComponent(axis) - shift, b.max.getComponent(axis) - shift];
  }
  const boxes = ids.flatMap((id) => viewer.measure(id)?.box ?? []);
  if (!boxes.length) return null;
  return [Math.min(...boxes.map((b) => b.min.getComponent(axis))) - shift, Math.max(...boxes.map((b) => b.max.getComponent(axis))) - shift];
}

/**
 * The selected sketch moved by `by` (world, mm): its shapes within its plane (the selected ones, else all; all when
 * it moves across too), and across it (`d` along its normal `n`): a base-plane or free-plane sketch with the bodies
 * extruded from it, one on a face with the body carrying it, or off the face onto a free plane if no body has it
 * (`across`: what the preview moves; null: none or it cannot). Null: no sketch selected, or hidden.
 */
function sketchMove(by: Vector3) {
  const doc = history.current;
  const s = doc.sketches.find((x) => x.id === activeSketch());
  const f = viewer.sketches.find((v) => v.id === s?.id)?.frame;
  if (!s || !f) return null;
  const n = new Vector3(...f.n);
  const d = Math.abs(by.dot(n)) > 1e-9 ? by.dot(n) : 0;
  const [du, dv] = [f.x, f.y].map((v) => by.dot(new Vector3(...v)));
  const flat = Math.abs(du) > 1e-9 || Math.abs(dv) > 1e-9;
  const shapes = flat ? resolve(s, paramLookup(doc.params), '', new Map()).shapes.filter((q) => d || !shapeSel.length || shapeSel.includes(q.id)) : [];
  const carrier = carrierOf(doc, s.id);
  const onFace = s.plane.kind === 'cap' || s.plane.kind === 'side';
  const users = doc.bodies.filter((b) => b.features.some((x) => sourceSketch(x) === s.id)).map((b) => b.id);
  // on a face with no body of its own it leaves the face; extruded by the body it lies on, it stays
  const bodies = onFace ? (carrier ? [carrier] : users.length ? null : []) : users;
  return { sketch: s, frame: f, n, d, carrier, users, updates: shapes.map((q) => ({ id: q.id, profile: shifted(q, du, dv) })), across: d && bodies ? { sketch: s.id, by: n.clone().multiplyScalar(d), bodies } : null };
}

/**
 * Moves the selection by `by` (world, mm): bodies, or a sketch (see `sketchMove`): across its plane the whole sketch
 * goes, selected shapes or not. `typed`: see `nudge`.
 */
function moveBy(by: Vector3, typed?: Typed) {
  if (!activeSketch()) return nudge(by.toArray(), typed);
  const m = sketchMove(by);
  if (!m) return fail('The sketch is hidden: show it to move it');
  const { sketch, frame, n, d, carrier, users } = m;
  const doc = history.current;
  let next = m.updates.length ? withShapes(doc, sketch.id, m.updates) : doc;
  if (d) {
    const k = doc.sketches.indexOf(sketch);
    const p = sketch.plane;
    if (p.kind === 'base') next = setIn(next, ['sketches', String(k), 'plane', 'offset'], plus(p.offset, resolve(p.offset, paramLookup(doc.params), '', new Map()), d));
    else if (carrier && positions.has(carrier)) next = withPlaces(next, [{ id: carrier, position: new Vector3(...positions.get(carrier)!).addScaledVector(n, d).toArray() }]);
    else if (p.kind === 'plane') next = setIn(next, ['sketches', String(k), 'plane', 'o'], new Vector3(...p.o).addScaledVector(new Vector3(...p.n).normalize(), d).toArray()); // its own normal: also in its group's coordinates
    else if (!users.length) next = setIn(next, ['sketches', String(k), 'plane'], { kind: 'plane', ...frame, o: new Vector3(...frame.o).addScaledVector(n, d).toArray() });
    else return fail('A sketch extruded by the body it lies on stays on its face');
    shapeSel = []; // the whole sketch went
  }
  commit(next);
}

/** Copies are made linked (sharing their source's steps): the Linked checkboxes of Mirror, Pattern and Rotate's Copy (this session). */
let linkedCopies = false;
/** Mirror makes mirrored copies (else it mirrors what is selected itself): its Copy checkbox (this session). */
let mirrorCopies = true;

/** Where a body's shape edits go (its index): a linked copy's source, so all its copies change too; else the body. */
function stepsOf(doc: Doc, body: string) {
  const id = doc.bodies.find((b) => b.id === body)?.link ?? body;
  return doc.bodies.findIndex((b) => b.id === id);
}

/** One linked copy gets its own steps (its source's, then its own): editing it no longer edits the others, and it leaves them in the list. */
function unlinkCopy(id: string) {
  const doc = history.current;
  const i = doc.bodies.findIndex((b) => b.id === id);
  const src = doc.bodies.find((b) => b.id === doc.bodies[i]?.link);
  if (src) commit(withOwnTools(setIn(doc, ['bodies', String(i)], { ...doc.bodies[i], link: null, features: [...structuredClone(src.features), ...doc.bodies[i].features] }), [id]));
}

/**
 * Breaks a body's links (asked first): its linked copies in its group get all its steps and go, with it, into a new group of its
 * name (in its place in the list); copies elsewhere just get their steps. One undo step.
 */
async function breakLinks(source: string) {
  const doc = history.current;
  const src = doc.bodies.find((b) => b.id === source);
  const count = doc.bodies.filter((b) => b.link === source).length;
  if (!src) return;
  const text = `Its ${count} linked cop${count === 1 ? 'y gets' : 'ies get'} their own steps (editing one no longer edits the others); they go with it into a new group "${src.name}".`;
  if ((await ask(`Break the links of "${src.name}"?`, text, ['Cancel', 'Break links'])) !== 1) return;
  const group: Group = { id: newId(), name: src.name, parent: src.group, visible: true, origin: { kind: 'parent' }, ...(src.order !== undefined ? { order: src.order } : {}) };
  const bodies = doc.bodies.map((b) => {
    if (b.id !== source && b.link !== source) return b;
    const own = b.link === source ? { link: null, features: [...structuredClone(src.features), ...b.features] } : {};
    return { ...b, ...own, ...(b.group === src.group ? { group: group.id, order: undefined } : {}) };
  });
  selected = [group.id];
  commit(withOwnTools({ ...doc, bodies, groups: [...doc.groups, group] }, doc.bodies.filter((b) => b.link === source).map((b) => b.id)));
}

/** Copies `copies` of bodies `sources` (pairwise) made linked copies of them (`on`), or independent with all their steps. */
function relinked(doc: Doc, sources: string[], copies: string[], on: boolean): Doc {
  // their own tool bodies go (linked: cut as the source is), and come back as copies when unlinked
  const owner = ownersOf(doc);
  const gone = new Set<string>();
  const drop = (id: string) => owner.forEach((o, tool) => o === id && !gone.has(tool) && (gone.add(tool), drop(tool)));
  copies.forEach(drop);
  const next = {
    ...doc,
    bodies: doc.bodies.flatMap((b) => {
      if (gone.has(b.id)) return [];
      const src = doc.bodies.find((x) => x.id === sources[copies.indexOf(b.id)]);
      if (!src) return [b];
      const shared = doc.bodies.find((x) => x.id === src.link)?.features ?? [];
      return [on ? { ...b, link: src.link ?? src.id, features: structuredClone(src.link ? src.features : []) } : { ...b, link: null, features: structuredClone([...shared, ...src.features]) }];
    }),
  };
  return on ? next : withOwnTools(next, copies);
}

/** Moves a copy of the selection by `by` (one undo step): shapes in their sketch, else bodies and sketches (`linked`: linked copies). */
function copyMoved(by: Vector3, linked: boolean, typed?: Typed) {
  const before = history.current;
  const sketch = activeSketch();
  moveBy(by, typed);
  const moved = history.current;
  if (moved === before) return;
  if (sketch && shapeSel.length) {
    // the moved shapes come back as new ones beside the originals (a move across the plane took the whole sketch)
    const k = before.sketches.findIndex((s) => s.id === sketch);
    const copies = moved.sketches[k].shapes.filter((q) => shapeSel.includes(q.id)).map((q) => ({ ...q, id: newId() }));
    shapeSel = copies.map((q) => q.id);
    history.replace(setIn(before, ['sketches', String(k), 'shapes'], [...before.sketches[k].shapes, ...copies]));
  } else {
    const taken = takenOf(moved, selected); // groups whole
    const { bodies, sketches, groups, pairs } = copiesOf(moved, taken.bodies, taken.sketches, null, linked, taken.groups);
    selected = topCopies({ bodies, sketches, groups });
    history.replace(listedAfter(withOwnTools({ ...before, bodies: [...before.bodies, ...bodies], sketches: [...before.sketches, ...sketches], groups: [...before.groups, ...groups] }, bodies.map((b) => b.id)), pairs));
  }
  update();
}

/**
 * What ⌘C or ⌘X took (as they were then: ⌘X deletes them): the selected bodies and sketches, or the selected shapes of
 * the selected sketch; `cut`: pasted back as they were (names, places), else as Duplicate copies.
 */
let copied: { token: string; bodies: Body[]; sketches: Sketch[]; groups: Group[]; joints: Joint[]; shapes: { sketch: string; profiles: Profile[] } | null; cut: boolean } | null = null;

/** What ⌘C or ⌘X took, for the system clipboard (other tabs paste it, see `pasteFrom`); written by the copy event. */
type Clip = { schema: Doc['schema']; token: string; bodies: Body[]; sketches: Sketch[]; joints: Joint[]; shapes: Profile[] | null; groups: Group[]; materials: Material[]; params: Doc['params'] };
const CLIP = 'application/x-makermaker';
let clip = '';

/** ⌘C / ⌘X: takes the selection (⌘X deletes it). */
function copy(cut: boolean) {
  if (!selected.length) return;
  const doc = history.current;
  const sketch = activeSketch();
  const shapes = sketch && shapeSel.length ? { sketch, profiles: structuredClone(doc.sketches.find((x) => x.id === sketch)!.shapes.filter((q) => shapeSel.includes(q.id))) } : null;
  // groups whole
  const taken = shapes ? { bodies: [], sketches: [], groups: [] } : structuredClone(takenOf(doc, selected));
  const bodyIds = new Set(selected);
  copied = { token: newId(), ...taken, joints: structuredClone(doc.joints.filter((j) => bodyIds.has(j.parent))), shapes, cut };
  // for another document: linked copies with the steps they share, their tool bodies and the sketches they are pulled
  // from, the groups and materials they are in, the parameters
  const owners = ownersOf(doc);
  const along = new Set(copied.bodies.map((b) => b.id));
  for (let grew = true; grew; ) {
    grew = false;
    for (const [tool, owner] of owners) if (along.has(owner) && !along.has(tool)) (along.add(tool), (grew = true));
  }
  const bodies = doc.bodies.filter((b) => along.has(b.id)).map((b) => structuredClone(b.link ? { ...b, link: null, features: [...(doc.bodies.find((x) => x.id === b.link)?.features ?? []), ...b.features] } : b));
  const pulledFrom = new Set(bodies.flatMap((b) => b.features.flatMap((f) => sourceSketch(f) ?? [])));
  const sketches = [...copied.sketches, ...structuredClone(doc.sketches.filter((k) => pulledFrom.has(k.id) && !copied!.sketches.some((x) => x.id === k.id)))];
  const groups = new Map<string, Group>();
  const addGroup = (id: string | null) => {
    const g = doc.groups.find((x) => x.id === id);
    if (g && !groups.has(g.id)) groups.set(g.id, g), addGroup(g.parent);
  };
  for (const o of [...bodies, ...sketches]) addGroup(o.group);
  const used = new Set([...bodies, ...groups.values()].map((o) => o.material));
  clip = JSON.stringify({ schema: doc.schema, token: copied.token, bodies, sketches, joints: copied.joints, shapes: shapes?.profiles ?? null, groups: [...groups.values()], materials: doc.materials.filter((x) => used.has(x.id)), params: doc.params } satisfies Clip);
  if (cut) remove();
}

/** ⌘V of what another tab (or an earlier session) copied: in the same place, with its groups, materials and parameters where this document lacks them. */
function pasteFrom(c: Clip) {
  const doc = history.current;
  if (c.schema !== doc.schema) return fail('That was copied from another version of makermaker: reload both tabs, then copy again');
  if (c.shapes) {
    const sketch = activeSketch();
    return sketch ? addShapes(sketch, c.shapes, 0) : fail('Select a sketch to paste the copied shapes into');
  }
  const missing = <T extends { id: string }>(list: T[], have: T[]) => list.filter((o) => !have.some((x) => x.id === o.id));
  placeCopies(copiesOf(history.current, c.bodies, c.sketches, ''), [0, 0, 0], undefined, { ...doc, params: { ...c.params, ...doc.params }, groups: [...doc.groups, ...missing(c.groups, doc.groups)], materials: [...doc.materials, ...missing(c.materials, doc.materials)] }, c.joints);
}

/** ⌘V: copies of what ⌘C or ⌘X took, as Duplicate makes them (after ⌘X or with `here`: in place); nothing taken: pick what to copy. */
function paste(here = false) {
  if (!copied) return pickFor('duplicate', duplicate);
  const doc = history.current;
  const { shapes, cut } = copied;
  if (shapes) {
    if (!doc.sketches.some((x) => x.id === shapes.sketch)) return fail('The sketch the shapes came from is gone');
    return addShapes(shapes.sketch, shapes.profiles, cut || here ? 0 : 10);
  }
  // as Duplicate: no Copy in the move fields; Linked while the bodies copied from are there (not after ⌘X)
  const copies = copiesOf(doc, copied.bodies, copied.sketches, cut ? '' : null, false, copied.groups);
  const there = cut ? [] : copied.bodies.filter((b) => doc.bodies.some((x) => x.id === b.id));
  placeCopies(copies, cut || here ? [0, 0, 0] : [5, 5, 0], { sources: there.map((b) => b.id), copies: copies.bodies.filter((_, k) => there.includes(copied!.bodies[k])).map((b) => b.id) }, history.current, copied.joints);
}

/**
 * Cut (toolbar): the selected bodies, else the one clicked next (selected, so outlined), then a face or empty
 * space (a straight cut on that face's plane, or the base plane facing you) or the outline of a sketch line or shape
 * (cut along it, linked); then `cutPanel`, and from there on again with what came of it, until Esc. Chunk A keeps the
 * side the cutter faces (a face's: into the body, a line's left, a shape's inside), chunk B the other.
 */
function cutTool(note = '') {
  const doc = history.current;
  // selected first as the cutter: a sketch (its picked shape, else its first), a work plane, an Alt-picked face's plane
  const face = viewer.pickedFaceItems()[0];
  const sketch = doc.sketches.find((k) => selected.includes(k.id));
  const shape = sketch && (sketch.shapes.find((q) => shapeSel.includes(q.id)) ?? sketch.shapes.find((q) => !q.construction) ?? sketch.shapes[0]);
  const plane = viewer.workPlanes.find((w) => selected.includes(w.id)) ?? viewer.images.find((im) => selected.includes(im.id));
  // groups as their bodies; a face's own body cut only when nothing else is
  let bodies = contents(doc, selected).filter((id) => doc.bodies.some((b) => b.id === id));
  if (face && bodies.length > 1) bodies = bodies.filter((b) => b !== face.body);
  if (!bodies.length) {
    pending = { tool: 'cut', pick: (id) => (cancelPending(), (selected = [id]), showSelection(), cutTool()) };
    toolHint = 'Click the body to cut · [{cancel}] Abort';
    return render();
  }
  [selected, shapeSel] = [bodies, []];
  showSelection();
  const each = (cutter: (pl: ReturnType<typeof bodyPlace>) => SplitFeature['cutter']) => cutPanel(bodies, new Map(bodies.map((b) => [b, cutter(bodyPlace(b))])));
  /** The plane through `o` (world) with normal `n` into the bodies, as each body's cutter. */
  const planeCut = (o: Vector3, normal: Vector3) => {
    const n = normal.clone().normalize();
    const x = new Vector3(0, 0, 1).cross(n);
    if (x.lengthSq() < 1e-6) x.set(1, 0, 0);
    x.normalize();
    each((pl) => ({ kind: 'plane', o: unplaced(pl, o.toArray()), x: unplaced(pl, x.toArray(), true), n: unplaced(pl, n.toArray(), true), turn: ex(0), axis: null, offset: len(0) }));
  };
  if (shape) return each(() => ({ kind: 'shape', sketch: sketch!.id, shape: shape.id, offset: len(0) }));
  if (plane) return planeCut(new Vector3(...plane.frame.o), new Vector3(...plane.frame.n));
  if (face) return viewer.dropPicked(), planeCut(face.point, face.n.clone().negate());
  // another body that is a ball or a cylinder (one circle pulled): along its surface
  const roundCutter = (face: PickedFace) => {
    if (bodies.includes(face.body!)) return null;
    const other = doc.bodies.find((b) => b.id === face.body)?.features;
    const [solid] = other?.length === 1 ? (built.get(face.body!) ?? []) : [];
    const there = bodyPlace(face.body!);
    if (other?.[0].type === 'sphere') {
      const { x, y, z, d } = resolve(other[0], paramLookup(doc.params), '', new Map());
      return { kind: 'sphere' as const, c: inWorld(there, [x, y, z]), d, typed: other[0].d, dir: undefined, h: 0 };
    }
    const pulled = solid?.type === 'extrude' && solid.mode === 'add' && !solid.through && solid.profiles.length === 1 ? solid : null;
    const circle = pulled?.profiles[0];
    const f = pulled && frames([pulled]).get(pulled.id);
    if (!pulled || circle?.kind !== 'circle' || !f) return null;
    const [from, to] = extent(pulled.depth, pulled.back);
    return { kind: 'cylinder' as const, c: inWorld(there, toWorld(moved(f, scale(f.n, from)), circle.x, circle.y)), d: circle.d, typed: len(circle.d), dir: inWorld(there, f.n, true), h: to - from };
  };
  // while choosing: what a click would cut along, red, through the bodies
  const whole = bodies.reduce((box, b) => { const m = viewer.measure(b)?.box; return m ? box.union(m) : box; }, new Box3());
  viewer.faceAim = (face) => {
    if (!face || whole.isEmpty()) return viewer.showCut(null);
    const round = roundCutter(face);
    if (round) return viewer.showCut({ at: new Vector3(...round.c), r: round.d / 2, dir: round.dir && new Vector3(...round.dir), h: round.h });
    const n = face.normal.clone().normalize();
    const size = whole.getSize(new Vector3()).length() * 0.6;
    const mid = whole.getCenter(new Vector3());
    const o = mid.clone().addScaledVector(n, face.point.clone().sub(mid).dot(n)); // the bodies' middle on the plane
    const x = new Vector3(0, 0, 1).cross(n);
    if (x.lengthSq() < 1e-6) x.set(1, 0, 0);
    x.normalize().multiplyScalar(size);
    const y = n.clone().cross(x);
    viewer.showCut([[o.clone().sub(x).sub(y), o.clone().add(x).sub(y), o.clone().add(x).add(y), o.clone().sub(x).add(y)]]);
  };
  toolHint = note + 'Click where to cut · [{cancel}] done · a face, work plane or empty space: straight, on its plane · a sketch line or shape: along it · a ball or cylinder: along its surface · [{add}]-click a body: cut it too, or not · [{cancel}] Abort';
  render();
  viewer.pickFace((face) => {
    toolHint = null;
    viewer.showCut(null);
    if (!face) return render();
    // Shift on a body: it joins the bodies cut, or leaves them
    if (face.adds && face.body && !face.sketch) {
      selected = bodies.includes(face.body) ? bodies.filter((b) => b !== face.body) : [...bodies, face.body];
      return cutTool(note);
    }
    if (face.sketch?.shape) return each(() => ({ kind: 'shape', sketch: face.sketch!.id, shape: face.sketch!.shape!, offset: len(0) }));
    const round = roundCutter(face);
    if (round?.kind === 'sphere') return each((pl) => ({ kind: 'sphere', c: unplaced(pl, round.c), d: structuredClone(round.typed), offset: len(0) }));
    if (round?.kind === 'cylinder') return each((pl) => ({ kind: 'cylinder', c: unplaced(pl, round.c), dir: unplaced(pl, round.dir!, true), h: round.h, d: round.typed, offset: len(0) }));
    // on the face clicked (its normal into the body), or the plane facing you
    planeCut(face.point, face.normal);
  }, false, true, null, true);
}

/** While a cut is set up: its chunks B, not listed until the cut is kept; the bodies cut; `refresh` shows them anew as built. */
let cutting: { chunks: string[]; bodies: string[]; refresh: () => void } | null = null;
/** What the last cut kept: the next one starts with it. */
let cutKeep: 'both' | 'A' | 'B' = 'both';

/**
 * The cut being set up, on `bodies` (their cutters in their own coordinates), shown as it will be: each body (chunk A: the side the cutter faces, into the body from a face,
 * a line's left, a shape's, ball's or cylinder's inside) and its copy (chunk B, the other side, its own colour, not listed yet) cut, the
 * one to be deleted see-through red, the cutting surface red and half see-through, a bit larger than the body. A panel at
 * the top middle of the view has the offset from the plane, face or line (from 0, the cursor in it; T or To object:
 * click a point it goes through), a plane's turn around its axis (dashed; Set axis: click an edge, line or circle),
 * each field scrubbed by dragging its label sideways, and what stays (as the last cut, Keep both first). ✓ or Enter keeps
 * it (one undo step), all that came of it selected, and the next cut can start; a body it does not cross stays as it was.
 * Esc leaves the bodies as they were.
 */
function cutPanel(bodies: string[], cutters: Map<string, SplitFeature['cutter']>) {
  const body = bodies[0];
  const cutter = cutters.get(body)!;
  const box = Object.assign(document.createElement('div'), { className: 'axis-move cut-panel' });
  document.body.append(box);
  const u = history.current.units;
  const lookup = paramLookup(history.current.params);
  const values = { offset: '0', turn: '0' };
  let axis: { at: V3; dir: V3 } | null = null; // body-local; none: the plane's own x
  let picking = false; // waiting for To object or Set axis: Esc ends only that
  const whole = bodies.reduce((box, b) => { const m = viewer.measure(b)?.box; return m ? box.union(m) : box; }, new Box3()); // before the cut: the surface's size and place
  let keep = cutKeep;
  /** The cutter of `b` with the values typed, if they are valid. */
  const current = (b = body): SplitFeature['cutter'] | null => {
    if (length(values.offset) === null || length(values.turn) === null) return null;
    const offset = { e: values.offset, u };
    const c = cutters.get(b)!;
    // the axis is kept as the first body has it
    const own = axis && { at: unplaced(bodyPlace(b), inWorld(bodyPlace(body), axis.at)), dir: unplaced(bodyPlace(b), inWorld(bodyPlace(body), axis.dir, true), true) };
    return c.kind === 'plane' ? { ...c, offset, turn: { e: values.turn, u: 'mm' }, axis: own } : { ...c, offset };
  };
  // the chunks: each body (A) and its copy (B) right after it, in one undo step
  const doc0 = history.current;
  const split = (b: string, side: 1 | -1): Feature => ({ id: newId(), type: 'split', cutter: structuredClone(current(b)!), side });
  const parts = bodies.map((b, k) => {
    const from = doc0.bodies.find((x) => x.id === b)!;
    const [copy] = copiesOf(history.current, [from], [], ' B').bodies;
    // a linked copy's cut goes to its source's steps: every copy is cut (B: the clicked one's other side only)
    return { body: b, from, a: doc0.bodies[stepsOf(doc0, b)].id, chunk: { ...copy, color: newBody(doc0.bodies.length + 1 + k, []).color, features: [...copy.features, split(b, -1)] } as Body };
  });
  const ofA = (id: string) => parts.find((q) => q.a === id);
  const chunked = { ...doc0, bodies: doc0.bodies.flatMap((x) => {
    const own = ofA(x.id) ? { ...x, features: [...x.features, split(ofA(x.id)!.body, 1)] } : x;
    return [own, ...parts.filter((q) => q.body === x.id).map((q) => q.chunk)];
  }) };
  history.push(listedAfter(withOwnTools(chunked, parts.map((q) => q.chunk.id)), parts.map((q) => [q.body, q.chunk.id])));
  const chunkIds = parts.map((q) => q.chunk.id);
  // a body the cut does not cross (an error in its build or its chunk's) stays as it is: faded, no error shown
  const refresh = () => {
    const missed = parts.filter((q) => kernelErrors.has(q.chunk.id) || kernelErrors.has(q.body));
    const hit = parts.filter((q) => !missed.includes(q));
    viewer.setDropped(keep === 'A' ? hit.map((q) => q.chunk.id) : keep === 'B' ? hit.map((q) => q.body) : [], missed.flatMap((q) => [q.body, q.chunk.id]));
  };
  cutting = { chunks: chunkIds, bodies, refresh };
  [selected, shapeSel] = [bodies, []];
  const hint = `Cut${bodies.length > 1 ? ` ${bodies.length} bodies` : ''}: set the offset, pick what stays · type or scrub it, {toObject}: to object${cutter.kind === 'plane' ? ' · the turn (Set axis: what it turns around)' : ''} · [{confirm}] cuts, then the next · [{cancel}] Abort`;
  toolHint = hint;
  /** The chunks cut by the cutter as typed, those to be deleted see-through red; the cutting surface shown. */
  const show = () => {
    const c = current();
    if (c) {
      const doc = history.current;
      const next = doc.bodies.map((x) => {
        const chunk = parts.find((q) => q.chunk.id === x.id);
        const part = chunk ?? ofA(x.id);
        if (!part) return x;
        const cut = structuredClone(x.features.at(-1)!);
        if (cut.type === 'split') cut.cutter = structuredClone(current(part.body)!);
        // B alone stays: it is the body as it was named and coloured
        const look = chunk ? (keep === 'B' ? { name: chunk.from.name, color: chunk.from.color } : { name: chunk.chunk.name, color: chunk.chunk.color }) : {};
        return { ...x, ...look, features: [...x.features.slice(0, -1), cut] };
      });
      history.replace({ ...doc, bodies: next });
      update();
    }
    refresh();
    surface(c);
  };
  /** A plane's axis in the world: the one set, else its own x through its point. */
  const axisOf = (c: SplitFeature['cutter'] & { kind: 'plane' }, f: Frame): TurnAxis =>
    c.axis
      ? { at: new Vector3(...inWorld(bodyPlace(body), c.axis.at)), dir: new Vector3(...inWorld(bodyPlace(body), c.axis.dir, true)).normalize(), what: '' }
      : { at: new Vector3(...f.o), dir: new Vector3(...f.x), what: '' };
  /** The cutting surface: a plane as a square a bit larger than the body, a line as a band along it through the body. */
  const surface = (c: SplitFeature['cutter'] | null) => {
    if (!c || whole.isEmpty()) return;
    const size = whole.getSize(new Vector3()).length() * 0.6;
    const mid = whole.getCenter(new Vector3());
    const at = (f: Frame, u0: number, v0: number) => new Vector3(...toWorld(f, u0, v0));
    if (c.kind === 'plane') {
      const f = placeFrame(bodyPlace(body), cutPlane(resolve(c, lookup, '', new Map()) as Parameters<typeof cutPlane>[0]));
      const n = new Vector3(...f.n);
      const g: Frame = { ...f, o: mid.clone().addScaledVector(n, -mid.clone().sub(new Vector3(...f.o)).dot(n)).toArray() }; // the body's middle on the plane
      if (!picking) viewer.showAxis(axisOf(c, f), mid, size * 1.2);
      angles?.show();
      return viewer.showCut([[at(g, -size, -size), at(g, size, -size), at(g, size, size), at(g, -size, size)]]);
    }
    if (c.kind === 'sphere' || c.kind === 'cylinder') {
      const { c: o, d, offset } = resolve(c, lookup, '', new Map());
      const dir = c.kind === 'cylinder' ? new Vector3(...inWorld(bodyPlace(body), c.dir, true)) : undefined;
      return viewer.showCut({ at: new Vector3(...inWorld(bodyPlace(body), o)), r: Math.max(d / 2 + offset, 0), dir, h: c.kind === 'cylinder' ? c.h : 0 });
    }
    const s = viewer.sketches.find((k) => k.id === c.sketch);
    const q = s?.shapes.find((k) => k.id === c.shape);
    if (!s || !q) return viewer.showCut(null);
    // the outline as the cut takes it, within 0.01 mm (a closed one back at its start)
    const pts = segments(q.kind === 'line' ? movedLine(q, resolve(c.offset, lookup, '', new Map()) as number) : q).flatMap((g, i) => segPoints(g, 0.01).slice(i ? 1 : 0));
    const n = new Vector3(...s.frame.n);
    // the band reaches through the body along the sketch's normal
    const h = [0, 1, 2, 3, 4, 5, 6, 7].map((k) => new Vector3(k & 1 ? whole.max.x : whole.min.x, k & 2 ? whole.max.y : whole.min.y, k & 4 ? whole.max.z : whole.min.z).sub(new Vector3(...s.frame.o)).dot(n));
    const [lo, hi] = [Math.min(...h) - size * 0.1, Math.max(...h) + size * 0.1];
    const lift = (p: [number, number], k: number) => at(s.frame, ...p).addScaledVector(n, k);
    viewer.showCut(pts.slice(1).map((p, k) => [lift(pts[k], lo), lift(p, lo), lift(p, hi), lift(pts[k], hi)]));
  };
  const fields: HTMLInputElement[] = [];
  let angles: ReturnType<typeof angleControl> | null = null;
  const field = (label: string, get: () => string, set: (t: string) => void) => {
    const input = Object.assign(document.createElement('input'), { value: get(), spellcheck: false });
    input.dataset.complete = '';
    const apply = () => {
      input.classList.toggle('invalid', length(input.value || '0') === null);
      set(input.value || '0');
      show();
    };
    input.oninput = apply;
    // T: To object, as X / Y / Z in the move fields
    input.onkeydown = (e) => {
      if (wantsT(e, input)) e.preventDefault(), aim();
    };
    const name = Object.assign(document.createElement('span'), { textContent: label });
    scrub(name, input, () => input.value, u, settings.minStep, (text) => ((input.value = text), apply()), () => (input.focus(), input.select()));
    fields.push(input);
    return [name, input];
  };
  /** "To object": the next click sets the offset so the cut goes through that point (shown while aiming). */
  const aim = () => {
    const before = values.offset;
    angles?.disarm();
    picking = true;
    const through = (p?: Vector3) => {
      const c = current();
      const s = c?.kind === 'shape' ? viewer.sketches.find((k) => k.id === c.sketch) : undefined;
      const line = s?.shapes.find((q) => c?.kind === 'shape' && q.id === c.shape && q.kind === 'line');
      const frame = (mm: number) => placeFrame(bodyPlace(body), cutPlane(resolve({ ...c!, offset: len(mm) }, lookup, '', new Map()) as Parameters<typeof cutPlane>[0]));
      if (p && c?.kind === 'plane') {
        // how far each mm of offset moves the turned plane along its normal (a set axis: 1)
        const [f0, f1] = [frame(0), frame(1)];
        const n = new Vector3(...f0.n);
        const per = new Vector3(...f1.o).sub(new Vector3(...f0.o)).dot(n);
        values.offset = Math.abs(per) > 1e-6 ? fmt(p.clone().sub(new Vector3(...f0.o)).dot(n) / per / UNITS[u]) : before;
      } else if (p && (c?.kind === 'sphere' || c?.kind === 'cylinder')) {
        // a ball or cylinder: grown or shrunk to reach the point (a cylinder: its distance from the axis)
        const { c: o, d } = resolve(c, lookup, '', new Map());
        const v = p.clone().sub(new Vector3(...inWorld(bodyPlace(body), o)));
        if (c.kind === 'cylinder') v.projectOnPlane(new Vector3(...inWorld(bodyPlace(body), c.dir, true)));
        values.offset = fmt((v.length() - d / 2) / UNITS[u]);
      } else if (p && s && line?.kind === 'line') {
        // a line: the point's distance from it in the sketch's plane, on its left positive (the way the offset moves it)
        const [x, y] = uvOf(s.frame, p);
        let best: [number, number] = [Infinity, 0];
        const along = flattened(line);
        along.slice(1).forEach(([bx, by], i) => {
          const [ax, ay] = along[i];
          const [dx, dy] = [bx - ax, by - ay];
          const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
          const d = Math.hypot(x - ax - t * dx, y - ay - t * dy);
          if (d < best[0]) best = [d, Math.sign(dx * (y - ay) - dy * (x - ax)) || 1];
        });
        values.offset = fmt((best[0] * best[1]) / UNITS[u]);
      } else values.offset = before;
      fields[0].value = values.offset;
      show();
    };
    viewer.aiming = (a) => (tips.cursorTip([a?.what, 'Click a corner, edge or face: the cut goes through it'].filter(Boolean).join('\n')), through(a?.at));
    viewer.aiming(viewer.aimHere());
    viewer.pickFace((face) => {
      picking = false;
      viewer.aiming = null;
      viewer.aimAt(null);
      tips.cursorTip(null);
      through(face?.snap);
      fields[0].focus();
    }, true);
  };
  /** Set axis: the next click on an edge, line or circle is what the plane turns around (shown while hovering). */
  const setAxis = () => {
    angles?.disarm();
    picking = true;
    toolHint = 'Click what the plane turns around · an edge or line, or a circle (its centre) · [{cancel}] keeps the axis';
    render();
    const mid = whole.getCenter(new Vector3());
    const size = (whole.getSize(new Vector3()).length() || 100) * 0.72;
    viewer.pickAxis(
      (a) => {
        picking = false;
        tips.cursorTip(null);
        toolHint = hint;
        if (a) axis = { at: unplaced(bodyPlace(body), a.at.toArray()), dir: unplaced(bodyPlace(body), a.dir.toArray(), true) };
        show();
        render();
        if (a) angles?.arm();
        else fields[1].focus(), fields[1].select();
      },
      (a) => {
        tips.cursorTip(a ? `${a.what}\nThe plane turns around it` : null);
        if (a) viewer.showAxis(a, mid, size);
        else show(); // the axis as it is
      },
    );
  };
  // what stays: one selector of three, the one picked coloured
  const choices = (['B', 'A', 'both'] as const).map((k) => {
    const btn = Object.assign(document.createElement('button'), { textContent: { B: 'Delete A', A: 'Delete B', both: 'Keep both' }[k], onclick: () => choose(k) });
    btn.dataset.keep = k;
    return btn;
  });
  const segmented = Object.assign(document.createElement('span'), { className: 'segmented' });
  segmented.append(...choices);
  const choose = (k: typeof keep) => {
    keep = cutKeep = k;
    choices.forEach((btn) => btn.classList.toggle('on', btn.dataset.keep === k));
    show();
  };
  /** Kept: the chunks to be deleted go, the others stay and are listed, a body the cut does not cross stays whole, and the next cut can start; else everything as it was. */
  const finish = async (ok: boolean) => {
    viewer.aiming = null;
    angles?.end();
    viewer.cancelFacePick(); // a pick under way ends first: it shows the cut once more
    box.remove();
    removeEventListener('keydown', keys, { capture: true });
    viewer.showCut(null);
    viewer.showAxis(null);
    viewer.setDropped([]);
    if (!ok || !current()) {
      [toolHint, cutting] = [null, null];
      return undo();
    }
    await kernel.idle();
    const crossed = parts.filter((q) => !kernelErrors.has(q.chunk.id) && !kernelErrors.has(q.body));
    const doc = history.current;
    const gone = new Set([...parts.filter((q) => !crossed.includes(q)).map((q) => q.chunk.id), ...crossed.map((q) => (keep === 'A' ? q.chunk.id : keep === 'B' ? q.body : ''))]);
    // an uncrossed body loses its cut again, unless a crossed linked copy shares it
    const bare = new Set(parts.filter((q) => !crossed.some((o) => o.a === q.a)).map((q) => q.a));
    const left = doc.bodies.filter((x) => !gone.has(x.id)).map((x) => (bare.has(x.id) ? { ...x, features: x.features.slice(0, -1) } : x));
    [toolHint, cutting] = [null, null];
    selected = parts.flatMap((q) => (!crossed.includes(q) ? [q.body] : keep === 'both' ? [q.body, q.chunk.id] : [keep === 'A' ? q.body : q.chunk.id]));
    // what came apart: a body per piece
    const split = apart({ ...doc, bodies: left }, selected);
    selected = [...selected, ...split.made];
    history.replace(split.doc);
    update();
    const missed = parts.length - crossed.length;
    cutTool(missed ? `Not crossed, left as ${missed === 1 ? 'it was' : 'they were'}: ${missed === 1 ? 'one body' : `${missed} bodies`} · ` : '');
  };
  const keys = (e: KeyboardEvent) => {
    if (editingText()) return; // keys typed into a text area are its own
    if (e.defaultPrevented || (!pressed(e, 'confirm') && !pressed(e, 'cancel'))) return; // the view's Esc ending a pick
    e.stopImmediatePropagation();
    e.preventDefault();
    if (picking && pressed(e, 'cancel')) viewer.cancelFacePick();
    else void finish(pressed(e, 'confirm'));
  };
  const offsetField = field('Offset', () => values.offset, (t) => (values.offset = t));
  const turnField = cutter.kind === 'plane' ? field('Turn °', () => values.turn, (t) => (values.turn = t)) : [];
  angles =
    cutter.kind === 'plane'
      ? angleControl({
          input: fields[1],
          idle: () => !picking,
          axis: () => {
            const c = current();
            if (c?.kind !== 'plane' || whole.isEmpty()) return null;
            // from the plane unturned, on the body's side of the axis
            const f = placeFrame(bodyPlace(body), cutPlane(resolve({ ...c, turn: ex(0) }, lookup, '', new Map()) as Parameters<typeof cutPlane>[0]));
            const a = axisOf(c, f);
            const mid = whole.getCenter(new Vector3());
            const at = a.at.clone().addScaledVector(a.dir, mid.clone().sub(a.at).dot(a.dir));
            const zero = new Vector3(...f.n).cross(a.dir);
            if (zero.lengthSq() < 1e-9) zero.set(...f.x);
            zero.normalize();
            if (zero.dot(mid.clone().sub(at)) < 0) zero.negate();
            return { at, dir: a.dir, zero };
          },
        })
      : null;
  box.append(
    cell(...offsetField, toObjectButton(aim, 'Click a corner, edge or face: the cut goes through it', measureField)),
    ...(cutter.kind === 'plane'
      ? [cell(...turnField, angles!.buttons()), Object.assign(document.createElement('button'), { className: 'set-axis', textContent: 'Set axis', title: 'Click an edge or line (the plane turns around it) or a circle (around its centre)', onclick: setAxis })]
      : []),
    segmented,
    panelButton('✓', 'Cut, then the next cut can start ({confirm}); {cancel}: Abort', () => void finish(true)),
  );
  choose(keep);
  atTop(box);
  // the offset, from 0: typing replaces it (after the click that picked the face has ended)
  setTimeout(() => (fields[0].focus(), fields[0].select()));
  addEventListener('keydown', keys, { capture: true });
}

/**
 * Revolve: closed shapes (the selected ones, all of the selected sketch's, or the one whose outline is clicked next)
 * turned around an axis clicked next (a sketch line or a body edge in their plane): a new body, shown at once; the
 * angle (360° first) typed or scrubbed live, Enter keeps it, Esc leaves nothing.
 */
function revolveTool() {
  // the sketch selected (the first of several), or the one of the selected shapes
  const id = activeSketch() ?? selected.find((x) => history.current.sketches.some((k) => k.id === x));
  const s = viewer.sketches.find((v) => v.id === id);
  // the selected closed shapes; none (only the axis line, say): all of the sketch's
  const own = s?.shapes.filter((q) => !q.construction && q.kind !== 'line') ?? [];
  const chosen = own.filter((q) => shapeSel.includes(q.id));
  const shapes = chosen.length ? chosen : own;
  if (!s || !shapes.length) {
    toolHint = 'Revolve: click a closed sketch shape · inside or its outline · [{cancel}] Abort';
    render();
    return viewer.pickFace((face) => {
      toolHint = null;
      if (!face?.sketch?.shape) return render();
      [selected, shapeSel] = [[face.sketch.id], [face.sketch.shape]];
      showSelection();
      revolveTool();
    }, false, 'inside');
  }
  const f = s.frame;
  const around = (a: TurnAxis | null) => {
    tips.cursorTip(null);
    viewer.showAxis(null);
    toolHint = null;
    if (!a) return render();
    // the axis in the shapes' plane: it must not stand (nearly) square to it
    const [u, v] = [a.dir.dot(new Vector3(...f.x)), a.dir.dot(new Vector3(...f.y))];
    const l = Math.hypot(u, v);
    if (l < 0.5) return fail("The axis has to lie in the shapes' plane");
    revolvePanel(s.id, shapes.map((q) => q.id), { at: uvOf(f, a.at), dir: [u / l, v / l] });
  };
  // selected first as the axis: a line among the selected shapes, else an Alt-picked edge
  const line = s.shapes.find((q) => shapeSel.includes(q.id) && q.kind === 'line' && !lifted(q)); // a construction line too: drawn as an axis
  if (line?.kind === 'line') {
    const [a, b] = [line.pts[0], line.pts[1]];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (l > 1e-9) return revolvePanel(s.id, shapes.map((q) => q.id), { at: a, dir: [(b[0] - a[0]) / l, (b[1] - a[1]) / l] });
  }
  const picked = pickedAxis();
  if (picked) return viewer.dropPicked(), around(picked);
  toolHint = "Revolve: click the axis · a sketch line or a body edge in the shapes' plane · [{cancel}] Abort";
  render();
  viewer.pickAxis(around, (a) => (tips.cursorTip(a ? `${a.what}\nThe shapes turn around it` : null), viewer.showAxis(a, new Vector3(...f.o), 200)));
}

/** The revolve being set up: its body shown, then its panel; Enter keeps it, Esc leaves nothing. */
function revolvePanel(sketch: string, shapes: string[], axis: { at: [number, number]; dir: [number, number] }) {
  const doc = history.current;
  const feature: Feature = { id: newId(), type: 'revolve', source: { kind: 'sketch', sketch, shapes }, axis, angle: ex(360), mode: 'add' };
  const plane = doc.sketches.find((k) => k.id === sketch)!.plane;
  const body = { ...newBody(doc.bodies.length, [feature], plane.kind === 'base' ? doc.sketches.find((k) => k.id === sketch)!.group : null), ...carriedPlace(doc, sketch) };
  [selected, shapeSel] = [[body.id], []];
  commit({ ...doc, bodies: [...doc.bodies, body] });
  revolveEdit(feature.id, true);
}

/**
 * A revolve's panel: Angle ° (turned with the pointer too, the orange indicator around its axis; a revolve of a body's
 * own shapes: typed only) and Add / Cut after a body's first step. Live; `fresh`: Esc leaves nothing, else Esc puts it back.
 */
function revolveEdit(id: string, fresh = false) {
  const doc = history.current;
  const path = stepPath(doc, id);
  const f = path && (getIn(doc, path) as Feature);
  if (f?.type !== 'revolve') return;
  const src = f.source;
  const first = path![3] === '0';
  let angles: ReturnType<typeof angleControl> | null = null;
  const panel = stepPanel(id, `Revolve: type or scrub the angle, or turn it with its button${first ? '' : ' · Add or Cut'} · [{confirm}] Finalize · [{cancel}] Abort`, [{ key: 'angle', label: 'Angle °', raw: true, title: 'Angle °: how far the shapes turn around the axis' }], {
    choices: first ? [] : [{ key: 'mode', options: [['add', 'Add', 'It adds to the body'], ['cut', 'Cut', 'It cuts the body']] }],
    fix: (d) => (angles?.show(), d),
    done: () => angles?.end(),
    fresh,
  });
  if (!panel || src.kind !== 'sketch') return;
  angles = angleControl({
    input: panel.inputs[0],
    axis: () => {
      // around the axis, from the shapes' middle
      const s = viewer.sketches.find((k) => k.id === src.sketch);
      const boxes = s?.shapes.filter((q) => src.shapes.includes(q.id)).map(bounds) ?? [];
      if (!s || !boxes.length) return null;
      const [x, y] = [new Vector3(...s.frame.x), new Vector3(...s.frame.y)];
      const dir = x.multiplyScalar(f.axis.dir[0]).add(y.multiplyScalar(f.axis.dir[1])).normalize();
      const start = new Vector3(...toWorld(s.frame, ...f.axis.at));
      const mid = new Vector3(...toWorld(s.frame, (Math.min(...boxes.map((b) => b[0])) + Math.max(...boxes.map((b) => b[2]))) / 2, (Math.min(...boxes.map((b) => b[1])) + Math.max(...boxes.map((b) => b[3]))) / 2));
      const at = start.clone().addScaledVector(dir, mid.clone().sub(start).dot(dir));
      const zero = mid.sub(at);
      if (zero.lengthSq() < 1e-9) zero.set(...s.frame.n).cross(dir);
      return { at, dir, zero: zero.normalize() };
    },
  });
  panel.inputs[0].parentElement!.append(angles.buttons());
  angles.show();
}

/** Whether keys go to text edited outside the tools' fields: a text area (a dialog's, the terminal's), select or editable element. */
const editingText = () => {
  const a = document.activeElement;
  return a instanceof HTMLTextAreaElement || a instanceof HTMLSelectElement || (a instanceof HTMLElement && a.isContentEditable);
};

/** A field focused with all its text selected (as a pointer turn leaves the angle's): not typed in yet. */
const untyped = (input: HTMLInputElement) => document.activeElement === input && input.selectionStart === 0 && input.selectionEnd === input.value.length;

/** What angle steps a pointer turn has, for hints. */
const angleKeys = () => `[{constrain}] ${SketchTool.angleStep}° steps, [{moreSnaps}] / [{fewerSnaps}] finer / coarser, [{precise}] ${settings.minAngle}°`;

/**
 * The one way to change an angle, around `axis` (null: none now; `zero`: where 0° lies, else where the pointer starts):
 * the orange arc and value, the steps as rays (Shift, a while after A / Shift A), digits into `input` from anywhere,
 * T: two clicks give the angle (`aims` as they start, `aimed` once done). `arm`: the pointer turns it until a click (Esc:
 * back to before; `click` false: the tool takes the click itself). `change` applies a text (default: as if typed);
 * `idle` false: a pick of the tool's is on.
 */
function angleControl(o: { input: HTMLInputElement; axis: () => { at: Vector3; dir: Vector3; zero?: Vector3 } | null; change?: (text: string) => void; idle?: () => boolean; stepped?: () => void; aims?: () => void; aimed?: () => void }) {
  const { input } = o;
  input.dataset.noMeasure = ''; // an angle, not a length
  const change = o.change ?? ((text: string) => ((input.value = text), input.dispatchEvent(new Event('input', { bubbles: true }))));
  const read = () => (length(input.value || '0') ?? 0) / UNITS[history.current.units]; // degrees: the number as typed, not a length
  let [armed, picks, ended, shift, raysUntil] = [false, false, false, false, 0];
  let turn: { last: number; base: number; total: number; at: Vector3 } | null = null;
  let [before, stopped, hintBefore] = ['0', null as string | null, null as string | null];
  const show = () => {
    const t = !ended && (o.idle?.() ?? true) && o.axis();
    const from = t && (t.zero ? t.at.clone().addScaledVector(t.zero, 30) : turn?.at);
    viewer.showTicks(t && from ? { at: t.at, dir: t.dir, from, step: SketchTool.angleStep, angle: read(), rays: shift || performance.now() < raysUntil } : null);
  };
  const disarm = () => {
    armed = false;
    if (hintBefore !== null) [toolHint, hintBefore] = [hintBefore, null];
    if (!picks) return;
    picks = false;
    viewer.cancelFacePick();
    render();
  };
  const arm = (click = true) => {
    disarm();
    [armed, turn, stopped] = [true, null, null];
    input.blur();
    input.parentElement?.addEventListener('pointerdown', disarm, { capture: true, once: true });
    if (!click) return;
    viewer.cancelFacePick();
    [picks, before, hintBefore] = [true, input.value, toolHint];
    toolHint = `Move around the axis to turn · click keeps it · ${angleKeys()} · [{cancel}] Abort`;
    render();
    viewer.pickFace((face) => {
      if (!picks) return;
      picks = armed = false;
      if (!face) stopped = before; // Esc, if its key says so below
      if (hintBefore !== null) [toolHint, hintBefore] = [hintBefore, null];
      render();
    }, true);
  };
  /** Two clicks, where something is now and where it should go: their angle around the axis goes in at the cursor. */
  const aim = () => {
    const t = o.axis();
    if (!t) return;
    o.aims?.(); // before ending the tool's own pick
    disarm();
    viewer.cancelFacePick();
    const picked: Vector3[] = [];
    const hint = toolHint;
    const done = () => ((viewer.aiming = null), viewer.aimAt(null), tips.cursorTip(null), (toolHint = hint), o.aimed?.(), render());
    const next = () => {
      viewer.aiming = (a) => tips.cursorTip([a?.what, `To object: click where it ${picked.length ? 'goes' : 'is now'}`].filter(Boolean).join('\n'));
      viewer.aiming(viewer.aimHere());
      viewer.pickFace((face) => {
        if (ended) return;
        if (!face?.snap) return done();
        picked.push(face.snap);
        if (picked.length < 2) return next();
        const [a, b] = picked.map((p) => p.clone().sub(t.at).projectOnPlane(t.dir));
        const deg = (Math.atan2(a.clone().cross(b).dot(t.dir), a.dot(b)) * 180) / Math.PI;
        input.focus();
        input.setRangeText(fmt(deg), input.selectionStart ?? input.value.length, input.selectionEnd ?? input.value.length, 'end');
        change(input.value);
        done();
      }, true);
    };
    toolHint = 'To object: click where it is now, then where it goes · their angle goes into the field · [{cancel}] Abort';
    render();
    next();
  };
  // the pointer around the axis, as the line tool turns a line: counter-clockwise on screen is positive seen from the axis' tip
  const move = (e: PointerEvent) => {
    const t = armed && !e.buttons && o.axis();
    if (!t) return;
    const r = viewer.el.getBoundingClientRect();
    const [x, y] = viewer.toScreen(t.at);
    const now = (Math.atan2(-(e.clientY - r.top - y), e.clientX - r.left - x) * 180) / Math.PI;
    if (!turn) {
      const at = viewer.pointOnPlane(e, t.at, t.dir);
      if (!at || at.distanceTo(t.at) < 1e-6) return;
      turn = { last: now, base: t.zero ? read() : 0, total: 0, at };
    }
    const sign = t.dir.dot(viewer.screenDir(1, 0).cross(viewer.screenDir(0, 1))) >= 0 ? 1 : -1;
    turn.total += ((now - turn.last + 540) % 360 - 180) * sign;
    turn.last = now;
    const whole = Math.max(-360, Math.min(360, turn.base + turn.total));
    turn.total = whole - turn.base;
    const step = role(e, 'constrain') ? SketchTool.angleStep : role(e, 'precise') ? settings.minAngle : 1;
    const text = fmt(Math.round(whole / step) * step);
    if (text !== input.value) change(text);
    if (document.activeElement === input) input.select(); // typing still replaces it
    show();
  };
  const keys = (e: KeyboardEvent) => {
    if (e.key === roleKeyName('constrain')) return (shift = e.type === 'keydown'), show();
    if (e.type !== 'keydown') return;
    if (e.defaultPrevented) {
      if (stopped !== null && pressed(e, 'cancel')) change(stopped); // the view's Esc ended the turn
      stopped = null;
      return;
    }
    stopped = null;
    const typing = (document.activeElement instanceof HTMLInputElement && !untyped(input)) || editingText(); // its own field untyped: the keys still work
    const stop = () => (e.preventDefault(), e.stopImmediatePropagation());
    if (o.axis() && (document.activeElement === input ? wantsT(e, input) : !typing && pressed(e, 'toObject'))) return stop(), aim();
    if (!typing && o.axis() && /^[\d.-]$/.test(e.key) && !e.metaKey && !e.ctrlKey) return disarm(), (input.value = ''), input.focus(); // the key lands there
    const step = !typing ? (pressed(e, 'moreSnaps') ? 1 : pressed(e, 'fewerSnaps') ? -1 : 0) : 0;
    if (!step) return;
    stop();
    SketchTool.stepAngle(step > 0);
    raysUntil = performance.now() + 1500;
    setTimeout(show, 1600);
    show();
    o.stepped?.();
  };
  const typed = (e: Event) => e.isTrusted && disarm();
  input.addEventListener('input', typed);
  for (const type of ['keydown', 'keyup'] as const) addEventListener(type, keys, { capture: true });
  viewer.el.addEventListener('pointermove', move);
  return {
    show,
    arm,
    disarm,
    aim,
    armed: () => armed,
    /** Turning starts afresh at the pointer. */
    restart: () => (turn = null),
    end() {
      stopped = null;
      disarm();
      ended = true;
      input.removeEventListener('input', typed);
      for (const type of ['keydown', 'keyup'] as const) removeEventListener(type, keys, { capture: true });
      viewer.el.removeEventListener('pointermove', move);
      viewer.showTicks(null);
    },
    /** T and the pointer turn, in the field's cell. */
    buttons() {
      const tools = Object.assign(document.createElement('span'), { className: 'to-tools' });
      const turning = Object.assign(panelButton('', 'Turn it with the pointer', () => arm()), { className: 'to-object', innerHTML: icon('rotate') });
      tools.append(toObjectButton(aim, 'Click where something is now, then where it should go: their angle goes into the field'), turning);
      return tools;
    },
  };
}

/**
 * A panel at the top middle of the view with value fields, each scrubbed by its label; T or To object: a click's value
 * (`reach`, in mm, or degrees when `raw`) goes in where the cursor is, to calculate on with it (several values: they
 * replace this field's and those before it, a point's X / Y / Z, say); `int`: whole numbers (scrubbed in 1s; typed
 * decimals go when the field is left); `step`: its scrub step per px; `title`: what label and field say on hover.
 * `change` gets the texts as typed (live, valid ones), `finish` whether to keep them (Enter or ✓; Esc: not).
 */
function valuePanel(fields: { label: string; value: string; reach?: (p: Vector3) => number | number[]; raw?: boolean; int?: boolean; step?: number; title?: string }[], change: (texts: string[]) => void, finish: (ok: boolean) => void, hint: string, extra: HTMLElement[] = [], before: HTMLElement[] = [], wait = 300) {
  const u = history.current.units;
  const box = Object.assign(document.createElement('div'), { className: 'axis-move cut-panel' });
  const inputs = fields.map((f) => Object.assign(document.createElement('input'), { value: f.value, spellcheck: false }));
  let last = inputs[0];
  const valid = (k: number) => (fields[k].int ? number(inputs[k].value || '0') !== null : length(inputs[k].value || '0') !== null);
  // typed: `wait` ms for the next key, so "16" builds once, not "1" first; scrubbing and To object at once, Enter now
  let typed = 0;
  const emit = () => (clearTimeout(typed), (typed = 0), inputs.every((_, k) => valid(k)) && change(inputs.map((i) => i.value || '0')));
  const later = () => (clearTimeout(typed), (typed = window.setTimeout(emit, wait)));
  const now = () => typed && emit();
  const aim = (k = inputs.indexOf(last)) => {
    const f = fields[k];
    if (!f.reach) return;
    const field = inputs[k];
    viewer.aiming = (a) => tips.cursorTip([a?.what, 'To object: click, its value goes into the field'].filter(Boolean).join('\n'));
    viewer.aiming(viewer.aimHere());
    viewer.pickFace((face) => {
      viewer.aiming = null;
      viewer.aimAt(null);
      tips.cursorTip(null);
      field.focus();
      if (!face?.snap) return;
      const v = f.reach!(face.snap);
      const text = (x: number) => fmt(f.raw ? x : x / UNITS[u]);
      if (Array.isArray(v)) v.forEach((x, j) => (inputs[k - v.length + 1 + j].value = text(x)));
      else field.setRangeText(text(v), field.selectionStart ?? field.value.length, field.selectionEnd ?? field.value.length, 'end');
      emit();
    }, true);
  };
  const cells = fields.flatMap((f, k) => {
    const input = inputs[k];
    input.dataset.complete = '';
    if (f.raw) input.dataset.noMeasure = ''; // an angle, not a length
    input.oninput = (e) => (input.classList.toggle('invalid', !valid(k)), e instanceof InputEvent ? later() : emit());
    input.onfocus = () => (last = input);
    if (f.int) input.onblur = () => (now(), input.value !== '' && valid(k)) && String(Math.round(Number(input.value))) !== input.value && ((input.value = String(Math.round(Number(input.value)))), emit());
    input.onkeydown = (e) => {
      if (f.reach && wantsT(e, input)) e.preventDefault(), aim(k);
    };
    const label = Object.assign(document.createElement('span'), { innerHTML: axisHtml(f.label) });
    if (f.title) label.title = input.title = f.title;
    scrub(label, input, () => input.value, f.raw ? 'mm' : u, settings.minStep, (text) => ((input.value = text), input.dispatchEvent(new Event('input', { bubbles: true }))), () => (input.focus(), input.select()), f.int, undefined, f.step);
    // To object right after the field it fills; label, field and button wrap together
    const tools = f.reach ? [toObjectButton(() => aim(k), 'Click a point: its value goes into the field', f.raw ? undefined : measureField)] : f.raw ? [] : [measureButton(measureField)];
    return [cell(label, input, ...tools)];
  });
  const end = (ok: boolean) => {
    if (ok) now();
    else clearTimeout(typed);
    viewer.aiming = null;
    viewer.cancelFacePick();
    centred.disconnect();
    box.remove();
    removeEventListener('keydown', keys, { capture: true });
    toolHint = null;
    finish(ok);
  };
  const keys = (e: KeyboardEvent) => {
    if (editingText()) return; // keys typed into a text area are its own
    if (e.defaultPrevented || (!pressed(e, 'confirm') && !pressed(e, 'cancel'))) return; // the view's Esc ending a pick
    e.stopImmediatePropagation();
    e.preventDefault();
    end(pressed(e, 'confirm'));
  };
  // the most important first: `fields` in order, then `extra`; `before` only when a choice matters more than any value
  box.append(...before, ...cells, ...extra, panelButton('✓', 'Keep it ({confirm}); {cancel}: Abort', () => end(true)));
  document.body.append(box);
  atTop(box);
  // centred again when its width changes (fields shown or hidden after it opened)
  let width = box.offsetWidth;
  const centred = new ResizeObserver(() => width !== box.offsetWidth && ((width = box.offsetWidth), atTop(box)));
  centred.observe(box);
  toolHint = hint;
  render();
  // the first field shown (a caller may hide some right after)
  setTimeout(() => {
    const first = inputs.find((i) => i.offsetParent) ?? inputs[0];
    first?.focus();
    first?.select();
  });
  addEventListener('keydown', keys, { capture: true });
  return { end, inputs };
}

/** A world placement as the position and Rotation X° / Y° / Z° of something whose position counts from `parent`. */
function placementIn(parent: Matrix4, world: Matrix4) {
  return placedIn(parent, world, history.current.units);
}

/** A panel (cut, rotate, joint, values, move) at the top of the view, below its buttons, centred in it but clear of the view cube (`cube` px); its contents wrap rather than reach under it. */
function atTop(box: HTMLElement, cube = 120) {
  const r = viewer.el.getBoundingClientRect();
  const [from, to] = [r.left + 8, r.right - cube];
  box.style.maxWidth = `${to - from}px`;
  // under the view's middle, as its Ortho / Persp row; shifted left only as far as it would reach under the cube
  const x = Math.max(from, Math.min(r.left + (r.width - box.offsetWidth) / 2, to - box.offsetWidth));
  const top = r.top + 44;
  box.style.setProperty('--room', `${r.bottom - top - 8}px`); // the height it has down to the view's bottom (a long panel scrolls, see .export-panel)
  keepInside(box, x, top, false, [r.left, r.top, r.right, r.bottom]);
}

// the view changes size: the panels at the top placed again
new ResizeObserver(() => (document.querySelectorAll<HTMLElement>('.axis-move:not(.measure)').forEach((box) => atTop(box)), belowHint())).observe(viewer.el);

/** A panel field's parts (label, input, To object button) as one box: the label inside, the button joined. */
function cell(...parts: HTMLElement[]) {
  const el = Object.assign(document.createElement('span'), { className: 'cell' });
  el.append(...parts);
  return el;
}

/** A panel button; ✓ (keep it) is filled green. */
function panelButton(text: string, title: string, onclick: () => void) {
  return Object.assign(document.createElement('button'), { textContent: text, title, onclick, className: text === '✓' ? 'ok' : '' });
}

/** A checkbox with its words, for the panels. */
function checkbox(label: string, title: string, on: boolean, change: (on: boolean) => void) {
  const box = Object.assign(document.createElement('input'), { type: 'checkbox', checked: on, onchange: () => change(box.checked) });
  const el = Object.assign(document.createElement('label'), { className: 'check', title });
  el.append(box, label);
  return el;
}

/**
 * Pattern: copies of the selected bodies (or those clicked next, Enter), live, one undo step. Around: an axis clicked
 * first (as Rotate's: an edge, line, circle or point; Set axis picks another), Count (with the original, whole) over
 * Angle ° (360: evenly all the way round), the copies turned with it or only moved. Grid: X / Y / Z pcs (whole), their
 * spacing as the gap between copies or Overall (from the first's start to the last's end: switching fills it in), T:
 * the last copy's far side at a clicked point, and a turn per copy (each further copy turns that much more around its
 * middle). A selected sketch: its selected shapes (none: all) in its plane, along its X / Y, around a point in it,
 * as plain copies (`sketch_pattern`, `plain`). Shapes selected of one pattern stored in an older file (originals or
 * copies): that pattern, to change into plain copies (`editing`).
 */
function patternTool(mode: 'around' | 'grid' = pickedAxis() ? 'around' : 'grid', editing?: SketchPattern | BodyPattern) {
  const doc = history.current;
  const bodyEdit = editing && 'linked' in editing ? editing : undefined;
  const sketchEdit = editing && !('linked' in editing) ? editing : undefined;
  const sketch = activeSketch();
  const frame = viewer.sketches.find((v) => v.id === sketch)?.frame;
  const own = bodyEdit ? undefined : doc.sketches.find((s) => s.id === sketch);
  // a sketch selected alone (not drawing in it): all its shapes
  const shapes = !own ? [] : sketchEdit ? sketchEdit.of : shapeSel.length ? shapeSel : sketching ? [] : own.shapes.map((q) => q.id);
  const on = sketch && frame && shapes.length ? { sketch, frame } : undefined;
  if (on && !editing && shapeSel.length) {
    const of = own!.patterns?.find((p) => shapeSel.every((id) => p.of.includes(id) || p.copies.some((c) => c.includes(id))));
    if (of) return patternTool(of.mode, of);
  }
  if (on && sketchEdit?.mode === 'around' && mode === 'around') return patternPanel(shapes, mode, { at: new Vector3(...toWorld(on.frame, sketchEdit.at[0], sketchEdit.at[1])), dir: new Vector3(...on.frame.n), what: 'its centre' }, on, sketchEdit);
  // bodies and groups of one body pattern selected (originals or copies): that pattern changed
  const ofPattern = (p: BodyPattern, id: string) => p.of.includes(id) || p.copies.some((c) => c.some(([o, copy]) => copy === id && p.of.includes(o)));
  const stored = !on && !editing && selected.length ? doc.bodyPatterns?.find((p) => selected.every((id) => ofPattern(p, id))) : undefined;
  if (stored) return patternTool(stored.mode, stored);
  if (bodyEdit?.mode === 'around' && mode === 'around') return patternPanel(bodyEdit.of, mode, { at: new Vector3(...bodyEdit.at), dir: new Vector3(...bodyEdit.dir), what: 'its axis' }, undefined, bodyEdit);
  // an Alt-picked edge: around it; groups whole (with all they hold), bodies not in one of them
  const inGroups = new Set(contents(doc, selected.filter((id) => doc.groups.some((g) => g.id === id))));
  const sources = on ? shapes : bodyEdit ? bodyEdit.of : selected.filter((id) => doc.groups.some((g) => g.id === id) || (doc.bodies.some((b) => b.id === id) && !inGroups.has(id)));
  if (!sources.length) {
    const picked: string[] = [];
    pending = {
      tool: 'pattern',
      pick(id) {
        // a sketch: its shapes (a clicked shape: that one)
        if (history.current.sketches.some((s) => s.id === id)) {
          cancelPending();
          if (activeSketch() !== id) [selected, shapeSel] = [[id], []];
          return patternTool(mode);
        }
        picked.splice(0, picked.length, ...(picked.includes(id) ? picked.filter((x) => x !== id) : [...picked, id]));
        selected = [...picked];
        showSelection();
      },
      apply() {
        cancelPending();
        if (picked.length) patternTool(mode);
        else render();
      },
    };
    toolHint = 'Pattern: click the bodies to repeat (a second click drops it) or a sketch · [{confirm}] Finalize · [{cancel}] Abort';
    return render();
  }
  if (mode === 'around') {
    // an edge Alt-picked first is the axis
    const picked = pickedAxis();
    if (picked) return viewer.dropPicked(), patternPanel(sources, 'around', picked, on, editing);
    toolHint = on ? 'Pattern around: click the centre · a circle or arc (its centre), a point, or an edge through the sketch · [{cancel}] Abort' : 'Pattern around: click the axis · an edge or line, a circle (its centre) or a point (Z through it) · [{cancel}] Abort';
    render();
    return viewer.pickAxis(
      (a) => {
        tips.cursorTip(null);
        viewer.showAxis(null);
        toolHint = null;
        if (a) patternPanel(sources, 'around', a, on, editing);
        else render();
      },
      (a) => (tips.cursorTip(a ? `${a.what}\nCopies go round it` : null), viewer.showAxis(a, a?.at, 60)),
    );
  }
  patternPanel(sources, 'grid', undefined, on, editing);
}

/** `sources`: bodies and groups, or with `on` shapes of that sketch (worked in its plane's coordinates: u, v, its normal Z); `editing`: a pattern of that sketch, or of those bodies, changed (its values first, when of this mode). */
function patternPanel(sources: string[], mode: 'around' | 'grid', axis?: TurnAxis, on?: { sketch: string; frame: Frame }, editing?: SketchPattern | BodyPattern) {
  const doc0 = history.current;
  const u = UNITS[doc0.units];
  const f = on?.frame;
  const local = (p: Vector3) => (f ? new Vector3(...uvOf(f, p), 0) : p);
  const world = (p: Vector3) => (f ? new Vector3(...toWorld(f, p.x, p.y, p.z)) : p);
  const worldDir = (d: Vector3) => (f ? world(d).sub(new Vector3(...f.o)) : d);
  /** In a sketch: the axis turns around its normal, where it crosses the plane (one along the plane: its point there). */
  const inPlane = (a: TurnAxis): TurnAxis => {
    if (!f) return a;
    const [o, n] = [new Vector3(...f.o), new Vector3(...f.n)];
    const d = a.dir.dot(n);
    return { ...a, at: local(Math.abs(d) > 1e-6 ? a.at.clone().addScaledVector(a.dir, o.sub(a.at).dot(n) / d) : a.at), dir: new Vector3(0, 0, 1) };
  };
  if (axis) axis = inPlane(axis);
  const dims = f ? 2 : 3;
  const shown = f ? viewer.sketches.find((v) => v.id === on!.sketch)!.shapes.filter((q) => sources.includes(q.id)) : [];
  const box = f
    ? shown.reduce((b, q) => {
        const [x0, y0, x1, y1] = bounds(q);
        return b.union(new Box3(new Vector3(x0, y0, 0), new Vector3(x1, y1, 0)));
      }, new Box3())
    : sources.reduce((b, id) => b.union(worldBox(doc0, id) ?? new Box3()), new Box3());
  const [size, middle] = [box.getSize(new Vector3()), box.getCenter(new Vector3())];
  // its values when changing a pattern of this mode
  const was = editing?.mode === mode ? editing : undefined;
  let [turnCopies, overall] = [was?.mode === 'around' ? was.turn : true, false];
  let texts: string[] = [];
  const gridGroup = newId();
  // a body pattern's copies: linked or not (changed later: the copies added from then on)
  let linked = editing && 'linked' in editing ? editing.linked : linkedCopies;
  // groups the pattern made (its copies', "Grid") start folded in the list
  let newGroups: string[] = [];
  const apply = () => {
    // bodies: a pattern step, its copies following what they copy and the texts typed (parameters too); shapes: plain copies
    const t = texts.map((x) => x || '0');
    if (on) {
      const how = mode === 'around' ? { count: t[0], angle: t[1], at: [axis!.at.x, axis!.at.y], turnCopies } : { pcs: [t[0], t[1]], gap: [t[2], t[3]], overall, turnEach: t[4] };
      const next = runCommand(doc0, 'sketch_pattern', { sketch: on.sketch, shapes: sources, mode, ...how, units: doc0.units, plain: true, ...(editing ? { pattern: editing.id } : {}) }).doc;
      if (history.current === doc0) history.push(next);
      else history.replace(next);
      return update();
    }
    const how = mode === 'around' ? { count: t[0], angle: t[1], at: axis!.at.toArray(), dir: axis!.dir.toArray(), turnCopies } : { pcs: t.slice(0, 3), gap: t.slice(3, 6), size: size.toArray(), overall, turnEach: t[6] };
    const made = runCommand(doc0, 'body_pattern', { ids: sources, mode, ...how, mid: middle.toArray(), linked, units: doc0.units, ...(editing ? { pattern: editing.id } : {}) });
    let next = made.doc;
    const copies = next.bodyPatterns?.find((p) => p.id === made.result)?.copies.flatMap((c) => c.filter(([o]) => sources.includes(o)).map(([, id]) => id)) ?? [];
    // a new unlinked grid: the originals and their copies in one group "Grid", where the first original was
    if (!editing && mode === 'grid' && !linked && copies.length) {
      const parent = doc0.bodies.find((b) => b.id === sources[0])?.group ?? doc0.groups.find((g) => g.id === sources[0])?.parent ?? null;
      const group: Group = { id: gridGroup, name: 'Grid', parent, visible: true, origin: { kind: 'parent' }, order: rank(doc0, sources[0]) };
      next = movedInto({ ...next, groups: [...next.groups, group] }, [...sources, ...copies], gridGroup, groupPlace(parent));
    }
    for (const id of newGroups) folded.delete(id);
    newGroups = next.groups.filter((g) => !doc0.groups.some((x) => x.id === g.id)).map((g) => g.id);
    for (const id of newGroups) folded.add(id);
    if (history.current === doc0) history.push(next);
    else history.replace(next);
    update();
  };
  const change = (t: string[]) => ((texts = t), apply());
  const switcher = Object.assign(document.createElement('span'), { className: 'segmented' });
  (['grid', 'around'] as const).forEach((k) => {
    const b = Object.assign(document.createElement('button'), { textContent: k === 'grid' ? 'Grid' : 'Around', className: k === mode ? 'on' : '', onclick: () => k !== mode && (panel.end(false), patternTool(k, editing)) });
    switcher.append(b);
  });
  /** How many along axis `k`, and which way (negative: the other way). */
  const pcs = (k: number) => Math.max(1, Math.abs(Math.round(number(texts[k]) || 1)));
  const way = (k: number) => (Math.round(number(texts[k]) || 1) < 0 ? -1 : 1);
  /** How far from the selection's start a point lies along axis `k` (mm): the gap, or overall, that ends the last copy there. */
  const reach = (k: number) => (p: Vector3) => {
    const q = local(p);
    const d = way(k) > 0 ? q.getComponent(k) - box.min.getComponent(k) : box.max.getComponent(k) - q.getComponent(k);
    return [overall ? d : pcs(k) > 1 ? (d - pcs(k) * size.getComponent(k)) / (pcs(k) - 1) : 0]; // replaces the field's value
  };
  const axes = ['X', 'Y', 'Z'].slice(0, dims);
  // a changed pattern's values as typed (a parameter stays one)
  const fields =
    mode === 'around'
      ? [{ label: 'Count', value: was?.mode === 'around' ? was.count.e : '6', raw: true, int: true }, { label: 'Angle °', value: was?.mode === 'around' ? was.angle.e : '360', raw: true }]
      : [
          ...axes.map((a, k) => ({ label: `${a} pcs`, value: was?.mode === 'grid' ? was.pcs[k].e : k ? '1' : '3', raw: true, int: true, title: `${a} pcs: how many along ${a} (negative: the other way)` })),
          ...axes.map((a, k) => ({ label: `${a} gap`, value: was?.mode === 'grid' ? displayText(was.gap[k], doc0.units) : fmt(5 / u), reach: reach(k), title: `${a} gap: between the copies` })),
          { label: 'Turn each °', value: was?.mode === 'grid' ? was.turn.e : '0', raw: true, title: 'Turn each °: every copy turned this much more than the one before, around its middle' },
        ];
  const link = checkbox('Linked', editing ? 'The copies added from now on are linked copies: they share their steps' : 'The copies are linked copies: they share their steps, editing one edits all of them', linked, (on) => ((linked = linkedCopies = on), apply()));
  // around: another axis, the values kept
  const setAxis = panelButton('Set axis', 'Click another axis: an edge or line, a circle (its centre) or a point (Z through it)', () => {
    toolHint = 'Pattern around: click the new axis · [{cancel}] keeps this one';
    render();
    viewer.pickAxis(
      (a) => {
        tips.cursorTip(null);
        viewer.showAxis(null);
        toolHint = null;
        if (a) (axis = inPlane(a)), apply(), angles?.show();
        render();
      },
      (a) => (tips.cursorTip(a ? `${a.what}\nCopies go round it` : null), viewer.showAxis(a, a?.at, 60)),
    );
  });
  // grid: the switcher, pcs, Overall, the distances, Turn each, Linked; around: the switcher, Count, Set axis, Angle, Turn copies, Linked
  const overallBox =
    mode === 'around'
      ? null
      : checkbox('Overall', 'The spacing fields are the whole size from the first copy\'s start to the last one\'s end, not the gap between copies', false, (on) => {
          overall = on;
          overallLabels();
          panel.inputs.slice(dims, 2 * dims).forEach((input, k) => {
            // the same spacing, written the other way: overall = pcs × size + (pcs − 1) × gap
            const [n, s, v] = [pcs(k), size.getComponent(k), length(input.value || '0') ?? 0];
            input.value = fmt((on ? n * s + (n - 1) * v : n > 1 ? (v - n * s) / (n - 1) : 0) / u);
          });
          panel.inputs[dims].dispatchEvent(new Event('input'));
        });
  // sketch shapes are not linked
  const extra = [...(mode === 'around' ? [checkbox('Turn copies', 'Copies turn with the pattern (else only move)', turnCopies, (on) => ((turnCopies = on), apply()))] : []), ...(on ? [] : [link])];
  const what = editing ? 'Change pattern' : 'Pattern';
  const panel = valuePanel(fields, change, (ok) => (angles?.end(), ok ? render() : history.current !== doc0 ? undo() : render()), mode === 'around' ? `${what} around: how many, over how many degrees · counting the original · [{confirm}] Finalize · [{cancel}] Abort` : `${what} grid: counts and gaps · along ${axes.join(' / ')}, the gap between copies (or Overall), a turn per copy · [{confirm}] Finalize · [{cancel}] Abort`, extra, [switcher]);
  // between the fields: Overall before the distances, Set axis before the angle
  panel.inputs[mode === 'around' ? 1 : dims].parentElement!.before(overallBox ?? setAxis);
  /** The spacing fields' labels: overall the whole size, L / W / H; else the gap along X / Y / Z. */
  function overallLabels() {
    panel.inputs.slice(dims, 2 * dims).forEach((input, k) => {
      const label = input.previousElementSibling as HTMLElement;
      label.innerHTML = sizeHtml(overall ? 'LWH'[k] : `${'XYZ'[k]} gap`);
      label.title = input.title = overall ? `${'LWH'[k]}: from the first copy's start to the last one's end` : `${'XYZ'[k]} gap: between the copies`;
    });
  }
  texts = fields.map((f) => f.value);
  if (mode === 'grid') {
    // an axis of one copy has no gap (nor overall size) to set
    const gaps = () => panel.inputs.slice(dims, 2 * dims).forEach((input, k) => (input.parentElement!.hidden = Math.abs(Math.round(number(panel.inputs[k].value) || 1)) === 1));
    panel.inputs.slice(0, dims).forEach((input) => input.addEventListener('input', gaps));
    gaps();
  }
  // a changed overall pattern: its fields hold the overall sizes already
  if (was?.mode === 'grid' && was.overall) (overall = true), (overallBox!.querySelector('input')!.checked = true), overallLabels();
  // around: the sweep, from the selection's middle; grid: each copy's turn, while it is in use
  const turnField = panel.inputs[mode === 'around' ? 1 : 2 * dims];
  const angles = angleControl({
    input: turnField,
    axis: () => {
      if (mode === 'grid') return document.activeElement === turnField || (number(turnField.value) ?? 0) !== 0 ? { at: world(box.getCenter(new Vector3())), dir: worldDir(new Vector3(0, 0, 1)), zero: worldDir(new Vector3(1, 0, 0)) } : null;
      if (!axis) return null;
      const mid = box.getCenter(new Vector3());
      const at = axis.at.clone().addScaledVector(axis.dir, mid.clone().sub(axis.at).dot(axis.dir));
      const zero = mid.sub(at);
      if (zero.lengthSq() < 1e-9) zero.set(axis.dir.z > 0.9 ? 1 : 0, 0, axis.dir.z > 0.9 ? 0 : 1).cross(axis.dir);
      return { at: world(at), dir: worldDir(axis.dir), zero: worldDir(zero.normalize()) };
    },
  });
  turnField.parentElement!.append(angles.buttons());
  turnField.addEventListener('input', angles.show);
  turnField.addEventListener('focus', angles.show);
  turnField.addEventListener('blur', angles.show);
  apply();
  angles.show();
}

/**
 * Mirror: selected sketch shapes across a line or edge clicked next (mirrored copies beside them); else the selected
 * bodies (or those clicked next, Enter) across a face clicked next (empty space: the base plane facing you): mirrored
 * copies as new bodies (a Mirror step ends each). One undo step; Esc leaves nothing.
 */
/** Project is on (its button lit). */
let projecting = false;

/**
 * Project (sketch mode): faces, edges and points of bodies clicked become shapes in the open sketch, seen square onto
 * its plane, in the sub-group open (one undo step each): a face its outline and holes, closed; an edge a line, arc,
 * circle or curve (double-clicked: the edges it runs on with, as one shape where they meet end to end); a point a small
 * construction circle around it. Faces and edges Alt-picked before go at once. It stays on until Esc.
 */
function projectTool() {
  const sketch = sketching;
  const frame = viewer.sketches.find((v) => v.id === sketch)?.frame;
  if (!sketch || !frame) return fail('Project works in a sketch: open one, then click what to project into it');
  const level = sketchPath.at(-1);
  const into = level ? { group: level } : {};
  const look = (construction: boolean) => ({ ...into, ...(construction ? { construction: true } : {}) });
  /** `made` into the sketch; `replacing`: shapes it takes the place of, in their undo step. Its shapes' ids. */
  const add = (made: Projected[], construction = false, replacing: string[] = []) => {
    const doc = history.current;
    const k = doc.sketches.findIndex((s) => s.id === sketch);
    if (k < 0 || !made.length) return [];
    const shapes = made.map((p): Profile => {
      if (p.kind === 'circle') return { id: newId(), kind: 'circle', x: len(p.c[0]), y: len(p.c[1]), d: len(2 * p.r), ...look(construction) };
      const curves = p.curves.some(Boolean) ? { curves: roundCurves(p.curves) } : {};
      return p.kind === 'polygon' ? { id: newId(), kind: 'polygon', pts: roundPts(p.pts), ...curves, r: len(0), rot: ex('0'), ...look(construction) } : { id: newId(), kind: 'line', pts: roundPts(p.pts), ...curves, ...look(construction) };
    });
    shapeSel = shapes.map((q) => q.id);
    commit(setIn(doc, ['sketches', String(k), 'shapes'], [...doc.sketches[k].shapes.filter((q) => !replacing.includes(q.id)), ...shapes]), replacing.length > 0);
    return shapes.map((q) => q.id);
  };
  const exact = (body: string, index: number) => {
    const x = viewer.exactEdge(body, index);
    return x && edgeInWorld(x.edge, x.place.elements);
  };
  const edge = (body: string, index: number): Projected | null | undefined => {
    const x = exact(body, index);
    return x && projectedEdge(x, frame);
  };
  // the edges added last: a click on one of them soon after adds nothing (a double-click's clicks, also ones that come
  // in after its chain); a chain takes their place
  let last: { keys: string[]; at: number; ids: string[] } | null = null;
  const recent = (key: string) => !!last?.keys.includes(key) && performance.now() - last.at < 600;
  viewer.edgeChain = (refs) => {
    const edges = refs.flatMap((r) => exact(r.body, r.edge!) ?? []);
    if (edges.length < refs.length) return fail(mesh);
    const keys = refs.map((r) => `${r.body}:${r.edge}`);
    const was = keys.some(recent) ? last!.ids : [];
    last = { keys, at: performance.now(), ids: add(projectedLoops([edges], frame), false, was) };
  };
  const face = async (f: FaceItem) => {
    const steps = built.get(f.body);
    const place = bodyPlaces.get(f.body);
    if (!steps || !place) return [];
    const pl = toPlace(place);
    const loops = await kernel.faceEdges(f.body, steps, unplaced(pl, f.point.toArray()), unplaced(pl, f.n.toArray(), true));
    return projectedLoops(loops.map((l) => l.map((e) => edgeInWorld(e, place.elements))), frame);
  };
  const mesh = 'A mesh body has no exact edges to project';
  const end = () => {
    projecting = false;
    viewer.aiming = null;
    viewer.edgeChain = null;
    viewer.aimAt(null);
    tips.cursorTip(null);
    toolHint = null;
    render();
  };
  // Alt-picked first: at once
  const refs = viewer.pickedEdgeParts().flatMap((p) => p.refs.flatMap((r) => (r.edge === undefined ? [] : [{ body: r.body, edge: r.edge }])));
  const faces = viewer.pickedFaceItems();
  if (refs.length || faces.length) {
    viewer.dropPicked();
    void Promise.all(faces.map(face)).then((fs) => {
      const lines = refs.map((r) => edge(r.body, r.edge));
      if (lines.includes(undefined)) fail(mesh);
      add([...fs.flat(), ...lines.filter((p): p is Projected => !!p)]);
    });
  }
  projecting = true;
  toolHint = 'Project: click faces, edges and points of bodies: they become shapes in the sketch, seen square onto its plane · double-click an edge: the edges it runs on with · [{cancel}] Done';
  viewer.aiming = (a) => tips.cursorTip(a ? `${a.what}\nProject into the sketch${alongEdge(a.what) ? '\nDouble-click: with the edges it runs on with' : ''}` : null);
  const next = () =>
    viewer.pickFace(async (p) => {
      if (!p || sketching !== sketch) return end();
      if (p.what && alongEdge(p.what) && p.edge?.ref?.edge !== undefined) {
        const key = `${p.edge.ref.body}:${p.edge.ref.edge}`;
        const made = recent(key) ? null : edge(p.edge.ref.body, p.edge.ref.edge);
        if (recent(key)) last!.at = performance.now();
        else if (made === undefined) fail(mesh);
        else if (!made) fail('That edge stands square to the sketch: seen onto it, it is a point');
        else last = { keys: [key], at: performance.now(), ids: add([made]) };
      } else if (p.what === 'on face' && p.item) {
        const made = await face(p.item);
        if (made.length) add(made);
        else fail('No edges found on that face');
      } else if (p.snap) add([{ kind: 'circle', c: uvOf(frame, p.snap), r: 0.5 }], true);
      if (sketching === sketch) next();
      else end();
    }, true, false, 'lit');
  render();
  next();
}

/** Mirror's choices while it waits for the line or face: Copy (off: what is selected is mirrored itself) and, for bodies, Linked (copies only). */
function mirrorOption(bodies: boolean) {
  const option = Object.assign(document.createElement('div'), { className: 'axis-move cut-panel' });
  const linked = checkbox('Linked', 'The mirrored copies are linked copies: they share their steps, editing one edits all of them', linkedCopies, (on) => (linkedCopies = on));
  linked.hidden = !mirrorCopies;
  option.append(checkbox('Copy', 'Mirrored copies; off: what is selected is mirrored itself', mirrorCopies, (on) => ((mirrorCopies = on), (linked.hidden = !on))), ...(bodies ? [linked] : []));
  document.body.append(option);
  atTop(option);
  return option;
}

function mirrorTool() {
  const sketch = activeSketch();
  const frame = viewer.sketches.find((v) => v.id === sketch)?.frame;
  // a sketch selected alone (not drawing in it): all its shapes
  const shapes = shapeSel.length ? shapeSel : sketching ? [] : (history.current.sketches.find((s) => s.id === sketch)?.shapes.map((q) => q.id) ?? []);
  if (sketch && frame && shapes.length) {
    const across = (a: TurnAxis | null) => {
        tips.cursorTip(null);
        viewer.showAxis(null);
        toolHint = null;
        if (!a) return render();
        const [pu, pv] = uvOf(frame, a.at);
        const [du, dv] = [a.dir.dot(new Vector3(...frame.x)), a.dir.dot(new Vector3(...frame.y))];
        const l = Math.hypot(du, dv);
        if (l < 0.5) return fail("The line has to lie in the sketch's plane");
        const [ux, uy] = [du / l, dv / l];
        const flip = ([x, y]: [number, number]): [number, number] => {
          const k = (x - pu) * ux + (y - pv) * uy;
          return [+fmt(2 * (pu + k * ux) - x), +fmt(2 * (pv + k * uy) - y)];
        };
        const deg = (Math.atan2(uy, ux) * 180) / Math.PI;
        const doc = history.current;
        const k = doc.sketches.findIndex((s) => s.id === sketch);
        const shown = viewer.sketches.find((v) => v.id === sketch)!.shapes;
        const copies = doc.sketches[k].shapes.filter((q) => shapes.includes(q.id)).map((q): Profile => {
          const p = shown.find((x) => x.id === q.id)!;
          const id = mirrorCopies ? newId() : q.id;
          if (p.kind === 'line' || p.kind === 'polygon') return { ...q, id, ...((q as { sizes?: (SideSize | null)[] }).sizes ? { sizes: (q as { sizes: (SideSize | null)[] }).sizes.map((z) => z && (({ deg: _d, base: _b, ...keep }) => keep)(z)) } : {}), ...(p.kind === 'polygon' ? { rot: ex(0) } : {}), ...(({ pts, curves }) => ({ pts, ...(curves ? { curves } : {}) }))(mapPoints(bakeTurn(p), flip)) } as Profile;
          const [x, y] = flip([p.x, p.y]);
          const rot = p.kind === 'rect' ? { rot: ex(fmt(2 * deg - p.rot)) } : p.kind === 'ngon' ? { rot: ex(fmt(2 * deg - p.rot - 180)) } : {};
          return { ...q, id, x: len(x), y: len(y), ...rot } as Profile;
        });
        shapeSel = copies.map((q) => q.id);
        const flipped = new Map(copies.map((q) => [q.id, q]));
        commit(setIn(doc, ['sketches', String(k), 'shapes'], mirrorCopies ? [...doc.sketches[k].shapes, ...copies] : doc.sketches[k].shapes.map((q) => flipped.get(q.id) ?? q)));
    };
    // an edge Alt-picked first is the line
    const line = pickedAxis();
    if (line) return viewer.dropPicked(), across(line);
    toolHint = 'Mirror: click the line or edge to mirror across · [{cancel}] Abort';
    render();
    const option = mirrorOption(false);
    return viewer.pickAxis((a) => (option.remove(), across(a)), (a) => (tips.cursorTip(a ? `${a.what}\nMirror across it` : null), viewer.showAxis(a, a?.at, 60)));
  }
  // groups as their bodies
  const bodies = contents(history.current, selected).filter((id) => history.current.bodies.some((b) => b.id === id));
  if (!bodies.length) {
    const picked: string[] = [];
    pending = {
      tool: 'shell',
      pick(id) {
        picked.splice(0, picked.length, ...(picked.includes(id) ? picked.filter((x) => x !== id) : [...picked, id]));
        selected = [...picked];
        showSelection();
      },
      apply() {
        cancelPending();
        if (picked.length) mirrorTool();
        else render();
      },
    };
    toolHint = 'Mirror: click the bodies to mirror (a second click drops it) · [{confirm}] Finalize · or select sketch shapes first · [{cancel}] Abort';
    return render();
  }
  const mirrored = (point: Vector3, normal: Vector3) => {
    const doc = history.current;
    const sources = doc.bodies.filter((b) => bodies.includes(b.id));
    // not copied: each body gets the mirror step itself (in its own coordinates)
    const step = (b: Body) => ({ id: newId(), type: 'mirror' as const, o: unplaced(bodyPlace(b.id), point.toArray()), n: unplaced(bodyPlace(b.id), normal.toArray(), true) });
    if (!mirrorCopies) return commit({ ...doc, bodies: doc.bodies.map((b) => (bodies.includes(b.id) ? { ...b, features: [...b.features, step(b)] } : b)) });
    const { bodies: copies, pairs } = copiesOf(history.current, sources, [], ' mirrored', linkedCopies);
    const made = copies.map((c, i) => {
      // the plane in the copy's coordinates: those of the body it was copied from
      const pl = bodyPlace(sources[i].id);
      return { ...c, features: [...c.features, { id: newId(), type: 'mirror' as const, o: unplaced(pl, point.toArray()), n: unplaced(pl, normal.toArray(), true) }] };
    });
    selected = made.map((b) => b.id);
    commit(listedAfter(withOwnTools({ ...doc, bodies: [...doc.bodies, ...made] }, made.map((b) => b.id)), pairs));
  };
  // a face Alt-picked first is the plane (with nothing else selected: its own body mirrored across it)
  const face = viewer.pickedFaceItems()[0];
  if (face) return viewer.dropPicked(), mirrored(face.point, face.n);
  toolHint = 'Mirror: click the face or an orange middle plane to mirror across · empty space: the base plane facing you · [{cancel}] Abort';
  render();
  const option = mirrorOption(true);
  // three planes through the bodies' middle, square to X, Y and Z, a little bigger than they are: a click mirrors across one
  const box = bodies.reduce((b, id) => b.union(worldBox(history.current, id) ?? new Box3()), new Box3());
  if (!box.isEmpty()) {
    const size = box.getSize(new Vector3());
    viewer.setAidPlanes(basePlanesAt(box.getCenter(new Vector3()).toArray(), size.toArray().map((s) => s / 2 + Math.max(10, 0.2 * s)) as Vec3, 'mirror'));
  }
  viewer.pickFace((face) => {
    viewer.setAidPlanes([]);
    option.remove();
    toolHint = null;
    if (!face) return render();
    mirrored(face.point, face.normal);
  }, false, false, null, true); // work planes (and the middle ones) count

}

/**
 * Thread: the round face of a hole or a shaft (Alt-picked, or last clicked on a selected body, else clicked next): a
 * thread (ISO basic profile) from its end nearest the click, all along it. A panel: Modelled (cut into the solid) or
 * Pilot (a hole at tap-drill size, the thread only drawn: for CNC; a shaft: Plain; the last choice kept), the size (the one of the face's Ø first: Ø 8 is M8), which
 * fills Ø and Pitch (both editable), the length (T: to a point), Metric / Imperial (as the document's units first). The
 * hole or shaft is resized to fit it (a shaft to its major Ø, a hole to its minor one, a cosmetic one's to its tap
 * drill: Ø less a pitch) by the circle it was pulled from. Live, one undo step; Esc leaves nothing.
 */
function threadTool() {
  const last = viewer.lastFaceItem();
  const chosen = [...viewer.pickedFaceItems(), ...(last && selected.includes(last.body) ? [last] : [])];
  // a thread's own faces, or its hole or shaft: that thread opens to edit
  const own = chosen.map((f) => ({ f, t: threadAt(f.body, f.point) })).find((x) => x.t);
  if (own) return viewer.dropPicked(), threadPanel(own.f.body, own.t!);
  const face = chosen.find((f) => f.round);
  if (face) return viewer.dropPicked(), threadOn(face.body, face.round!, face.point);
  toolHint = 'Thread: click a round face · of a hole or a shaft · or a thread: edit it · [{cancel}] Abort';
  render();
  viewer.pickFace((face) => {
    toolHint = null;
    const own = face?.body ? threadAt(face.body, face.point) : null;
    if (own) return threadPanel(face!.body!, own);
    if (!face?.body || !face.round) return face ? fail("Click a round face: a hole's wall or a shaft's side, or a thread to edit it") : render();
    threadOn(face.body, face.round, face.point);
  });
}

/**
 * Where the diameter of the circle a round face of `body` was pulled from is written (a sketch shape's or an
 * extrusion's own; `round` in the world); null: none found (a revolve, a mesh, a STEP solid ...).
 */
function circleOf(body: string, round: { at: Vector3; dir: Vector3; r: number }): string[] | null {
  const doc = history.current;
  const steps = built.get(body) ?? [];
  const plan = frames(steps as Parameters<typeof frames>[0]);
  const place = bodyPlace(body);
  const tol = Math.max(0.1, round.r * 0.02); // the face's circle is read from its mesh
  for (const f of steps) {
    const frame = f.type === 'extrude' ? plan.get(f.id) : undefined;
    if (f.type !== 'extrude' || !frame) continue;
    const w = placeFrame(place, frame);
    if (new Vector3(...w.n).cross(round.dir).length() > 1e-3) continue;
    for (const q of f.profiles) {
      if (q.kind !== 'circle' || Math.abs(q.d / 2 - round.r) > tol) continue;
      if (new Vector3(...toWorld(w, q.x, q.y)).sub(round.at).projectOnPlane(round.dir).length() > tol) continue;
      const k = doc.sketches.findIndex((s) => s.shapes.some((x) => x.id === q.id));
      if (k >= 0) return ['sketches', String(k), 'shapes', String(doc.sketches[k].shapes.findIndex((x) => x.id === q.id)), 'd'];
      for (const [i, b] of doc.bodies.entries())
        for (const [j, g] of b.features.entries())
          if (g.type === 'extrude' && g.source.kind === 'own') {
            const p = g.source.profiles.findIndex((x) => x.id === q.id);
            if (p >= 0) return ['bodies', String(i), 'features', String(j), 'source', 'profiles', String(p), 'd'];
          }
    }
  }
  return null;
}

/** A build still running after `ms`: the loader (a big fillet sized edge by edge, a thread, …) until the worker is done. */
function slowBuild(ms = 400) {
  let done = false;
  void kernel.idle().then(() => (done = true));
  setTimeout(() => !done && creating(), ms);
}

/** Whether the loader of `creating` shows. */
let creatingShown = false;
/**
 * The top bar's loader until what was just sent to the worker is built (a thread takes a while); after 3 s with which
 * bodies and for how long (a cut through a big body can take a minute).
 */
function creating() {
  if (creatingShown) return;
  creatingShown = true;
  const since = performance.now();
  let label = '';
  const show = () => {
    const s = Math.round((performance.now() - since) / 1000);
    const names = kernel.inProgress.flatMap((id) => history.current.bodies.find((b) => b.id === id)?.name ?? []);
    busy.delete(label);
    busy.add((label = s < 3 || !names.length ? 'Creating geometry…' : `Creating ${names.slice(0, 2).join(', ')}${names.length > 2 ? ` and ${names.length - 2} more` : ''}… ${s} s`));
    render();
  };
  show();
  const timer = setInterval(show, 1000);
  void kernel.idle().then(() => (clearInterval(timer), busy.delete(label), (creatingShown = false), render()));
}

/**
 * Hovering a size field: that size drawn on its shape or body, as the Info panel's; `keys`: the shape's path
 * (a sketch's or an extrude's own) or the extrude's (its H); `what`: L (w), W (h), Ø (d) or H (depth). Null: none.
 */
/** A sketch shape's corner `i` (below 0: all of them; `keys`: its path) marked in the view, as its R field is hovered or typed in; null: none. */
function showCorner(keys: string[] | null, i: number) {
  const doc = history.current;
  const frame = keys && viewer.sketches.find((v) => v.id === doc.sketches[+keys[1]]?.id)?.frame;
  const shape = keys && frame && (resolve(getIn(doc, keys.slice(0, 4)) as Profile, paramLookup(doc.params), '', new Map()) as DrawnProfile);
  const pts = (shape && roundable(shape)?.pts) ?? [];
  viewer.showPoint(frame ? (i < 0 ? pts : pts.slice(i, i + 1)).map((at) => new Vector3(...toWorld(frame, ...at))) : null);
}

function showSize(keys: string[] | null, what?: 'w' | 'h' | 'd' | 'depth') {
  viewer.showSize(null);
  if (!keys || !what) return;
  const doc = history.current;
  let frame: Frame | undefined;
  let shapes: DrawnProfile[];
  let reach = [0, 0];
  if (keys[0] === 'sketches') {
    frame = viewer.sketches.find((v) => v.id === doc.sketches[+keys[1]]?.id)?.frame;
    shapes = [resolve(getIn(doc, keys.slice(0, 4)) as Profile, paramLookup(doc.params), '', new Map()) as DrawnProfile];
  } else {
    const body = doc.bodies[+keys[1]];
    const steps = built.get(body?.id) ?? [];
    const step = steps.find((f) => f.id === body?.features[+keys[3]]?.id);
    if (step?.type !== 'extrude') return;
    const own = frames(steps as Parameters<typeof frames>[0]).get(step.id);
    frame = own && placeFrame(bodyPlace(body.id), own);
    const id = what === 'depth' ? null : (getIn(doc, keys.slice(0, 8)) as Profile).id;
    shapes = step.profiles.filter((q) => !id || q.id === id) as DrawnProfile[];
    reach = step.through ? [0, 0] : extent(step.depth, step.back ?? 0);
  }
  const p = shapes[0];
  if (!frame || !p) return;
  const at = (u: number, v: number, n = 0) => new Vector3(...toWorld(frame, u, v)).addScaledVector(new Vector3(...frame.n), n);
  if (what === 'd' && 'd' in p) return viewer.showSize(at(p.x - p.d / 2, p.y), at(p.x + p.d / 2, p.y));
  // a rectangle's turned corners, else its box in the plane: low left, low right, high right
  const pts = flattened(p);
  const [lo, hi] = [0, 1].map((k) => (pts.length ? Math.min(...pts.map((q) => q[k])) : 0));
  const [ux, uy] = [0, 1].map((k) => (pts.length ? Math.max(...pts.map((q) => q[k])) : 0));
  const [a, b, c] = p.kind === 'rect' ? pts : [[lo, hi], [ux, hi], [ux, uy]];
  if (what === 'w') viewer.showSize(at(a[0], a[1]), at(b[0], b[1]));
  else if (what === 'h') viewer.showSize(at(b[0], b[1]), at(c[0], c[1]));
  else viewer.showSize(at(a[0], a[1], reach[0]), at(a[0], a[1], reach[1]));
}

/** A thread on `body`'s round face `round` (world; `point`: where it was picked: the thread starts at the nearer end), then its panel. */
function threadOn(body: string, round: { at: Vector3; dir: Vector3; length: number; r: number; shaft: boolean }, point: Vector3) {
  // from the end nearest the click, into the face
  const far = point.clone().sub(round.at).dot(round.dir) > round.length / 2;
  const [start, dir] = far ? [round.at.clone().addScaledVector(round.dir, round.length), round.dir.clone().negate()] : [round.at.clone(), round.dir.clone()];
  const doc = history.current;
  const size = fitting(2 * round.r, false, ['in', 'ft'].includes(doc.units) ? 'imperial' : 'metric'); // by its Ø: Ø 8 is M8
  const i = stepsOf(doc, body);
  const pl = bodyPlace(body);
  const feature: Feature = { id: newId(), type: 'thread', at: unplaced(pl, start.toArray()), dir: unplaced(pl, dir.toArray(), true), r: round.r, inside: !round.shaft, size: size.name, d: len(size.d), pitch: len(size.pitch), length: len(round.length), modeled: threadModeled };
  [selected, shapeSel] = [[body], []];
  commit(setIn(doc, ['bodies', String(i), 'features'], [...doc.bodies[i].features, feature]));
  threadPanel(body, feature.id, true);
}

/** The thread of `body` whose groove, hole or shaft world point `p` lies in (between its minor and major Ø, along it); null: none. */
function threadAt(body: string, p: Vector3) {
  const q = new Vector3(...unplaced(bodyPlace(body), p.toArray()));
  for (const s of built.get(body) ?? []) {
    if (s.type !== 'thread') continue;
    const [at, dir] = [new Vector3(...s.at), new Vector3(...s.dir).normalize()];
    const t = q.clone().sub(at).dot(dir);
    const out = q.clone().sub(at).addScaledVector(dir, -t).length();
    if (t > -0.05 && t < s.length + 0.05 && out > s.d / 2 - 0.625 * 0.8660254 * s.pitch - 0.05 && out < s.d / 2 + 0.05) return s.id;
  }
  return null;
}

/**
 * A thread's panel (`fresh`: just added, Esc removes it; else Esc puts it back): Modelled or Pilot (a shaft: Plain), Metric /
 * Imperial, the size, Ø, Pitch, Length (T: to a point). The hole or shaft is resized to fit it (see `boreFor`) by the
 * circle it was pulled from. Live, one undo step.
 */
function threadPanel(body: string, id: string, fresh = false) {
  const doc0 = history.current;
  const i = doc0.bodies.findIndex((b) => b.features.some((f) => f.id === id)); // a linked copy: its source holds it
  const j = doc0.bodies[i]?.features.findIndex((f) => f.id === id) ?? -1;
  const feature = doc0.bodies[i]?.features[j];
  if (feature?.type !== 'thread') return;
  const path = ['bodies', String(i), 'features', String(j)];
  const u = UNITS[doc0.units];
  const now = resolve(feature, paramLookup(doc0.params), '', new Map()) as unknown as { d: number; pitch: number; length: number };
  const pl = bodyPlace(body);
  const start = new Vector3(...inWorld(pl, feature.at));
  const dir = new Vector3(...inWorld(pl, feature.dir, true)).normalize();
  // a listed size, or Custom: its own Ø and pitch (their fields show only then)
  let custom = !THREADS.some((t) => t.name === feature.size);
  let size = THREADS.find((t) => t.name === feature.size) ?? fitting(now.d, false, ['in', 'ft'].includes(doc0.units) ? 'imperial' : 'metric');
  let system = size.system;
  let modeled = fresh ? threadModeled : feature.modeled;
  const circle = circleOf(body, { at: start, dir, r: feature.r });
  /**
   * `next` with the hole or shaft fitting a thread `d` by `pitch` (mm; see `boreFor`): its circle resized (a formula
   * kept, the change added to it), the thread's radius with it.
   */
  const was = circle && (getIn(doc0, circle) as Expr);
  const fitted = (next: Doc, d: number, pitch: number) => {
    const r = boreFor(d, pitch, feature.inside, modeled) / 2;
    if (!circle || !was || !(r > 0)) return next;
    const mm = evalLength(was, paramLookup(doc0.params));
    return setIn(setIn(next, circle, lengthBy(was, mm, 2 * r - mm, doc0.units)), [...path, 'r'], r);
  };
  const write = ([d, p, l]: string[]) => {
    const f = getIn(history.current, path) as ThreadFeature;
    const units = doc0.units;
    const next = fitted(setIn(history.current, path, { ...f, size: custom ? CUSTOM : size.name, d: { e: d, u: units }, pitch: { e: p, u: units }, length: { e: l, u: units }, modeled }), length(d) ?? size.d, length(p) ?? size.pitch);
    if (fresh || history.current !== doc0) history.replace(next);
    else history.push(next);
    update(); // slow: its loader shows (`slowBuild`)
  };
  // the size list (of the chosen system) fills Ø and Pitch
  const pick = Object.assign(document.createElement('select'), { title: 'The thread size: fills Ø and Pitch, the hole or shaft fits it' });
  const fill = () => {
    panel.inputs[0].value = fmt(size.d / u);
    panel.inputs[1].value = fmt(size.pitch / u);
    panel.inputs[0].dispatchEvent(new Event('input'));
  };
  const options = () =>
    pick.replaceChildren(
      ...THREADS.filter((t) => t.system === system).map((t) => Object.assign(document.createElement('option'), { value: t.name, textContent: t.name, selected: !custom && t.name === size.name })),
      Object.assign(document.createElement('option'), { value: CUSTOM, textContent: 'Custom', selected: custom }),
    );
  const showCustom = () => [0, 1].forEach((k) => (panel.inputs[k].parentElement!.hidden = !custom));
  pick.onchange = () => {
    custom = pick.value === CUSTOM;
    if (!custom) size = THREADS.find((t) => t.name === pick.value)!;
    showCustom();
    if (!custom) return fill();
    panel.inputs[0].dispatchEvent(new Event('input')); // kept as Custom
    panel.inputs[0].focus();
    panel.inputs[0].select();
  };
  const systems = Object.assign(document.createElement('span'), { className: 'segmented' });
  for (const k of ['metric', 'imperial'] as const) {
    const b = Object.assign(document.createElement('button'), { textContent: k === 'metric' ? 'Metric' : 'Imperial', className: k === system ? 'on' : '', title: `List ${k} sizes` });
    b.onclick = () => {
      system = k;
      [...systems.children].forEach((x) => x.classList.toggle('on', x === b));
      size = fitting(now.d, false, system);
      custom = false;
      options();
      showCustom();
      fill();
    };
    systems.append(b);
  }
  options();
  // modeled: the groove in the solid (3D printing); cosmetic: drawn only, a hole at tap-drill size (CNC, tapping)
  const kinds = Object.assign(document.createElement('span'), { className: 'segmented' });
  for (const on of [true, false]) {
    const b = Object.assign(document.createElement('button'), { textContent: on ? 'Modelled' : feature.inside ? 'Pilot' : 'Plain', className: on === modeled ? 'on' : '', title: on ? 'Cut the thread into the solid (for 3D printing)' : feature.inside ? 'A pilot hole at tap-drill size, the thread only drawn (for CNC and tapping)' : 'The plain shaft, the thread only drawn (for CNC)' });
    b.onclick = () => {
      modeled = threadModeled = on;
      [...kinds.children].forEach((x) => x.classList.toggle('on', x === b));
      panel.inputs[0].dispatchEvent(new Event('input'));
    };
    kinds.append(b);
  }
  const where = feature.inside ? 'hole' : 'shaft';
  const panel = valuePanel(
    [
      { label: 'Ø', value: fmt(now.d / u) },
      { label: 'Pitch', value: fmt(now.pitch / u) },
      { label: 'Length', value: fmt(now.length / u), reach: (p) => p.clone().sub(start).dot(dir) },
    ],
    write,
    (ok) => (ok ? render() : fresh || history.current !== doc0 ? undo() : render()),
    `Thread ${feature.inside ? 'in a hole: Modelled or Pilot (tap-drill hole)' : 'on a shaft: Modelled or Plain'} · pick its size · Custom: type Ø and pitch · the ${where} fits it · its length ({toObject}: to a point) · [{confirm}] Finalize · [{cancel}] Abort`,
    [kinds, systems],
    [pick], // its size first, Modelled / Plain and the system after the values
  );
  showCustom();
  if (fresh) panel.inputs[0].dispatchEvent(new Event('input')); // fits the hole or shaft at once
}

/** A thread's size when its Ø and pitch are typed, not listed. */
const CUSTOM = 'Custom';

/** Whether a new thread is cut into the solid or only drawn (the panel's last choice, this session). */
let threadModeled = true;

/**
 * Bulge: a face bulged out smoothly, its rim kept (flat: domed; round: swelling along its axis), or closed sketch
 * shapes domed into a body of their own. What is selected (a face picked with Alt-click or last clicked on a selected
 * body; a sketch's selected shapes), else what is clicked next. A panel: Amount (T: to a point), the curve (a preset
 * or Fullness), the peak's X / Y / Z from the face's middle (T: to a point, all three). Live, one undo step.
 */
function bulgeTool() {
  const sketch = activeSketch();
  if (sketch && shapeSel.length) return bulgeOn({ sketch, shapes: shapeSel });
  const last = viewer.lastFaceItem();
  const face = viewer.pickedFaceItems()[0] ?? (last && selected.includes(last.body) ? last : null);
  if (face) return viewer.dropPicked(), bulgeOn(face);
  toolHint = 'Bulge: click a face or sketch shape · a flat face domes, a round one swells · a closed sketch shape: a dome of its own · [{cancel}] Abort';
  render();
  viewer.pickFace(
    (picked) => {
      toolHint = null;
      if (picked?.sketch) return bulgeOn({ sketch: picked.sketch.id, shapes: [picked.sketch.shape] });
      if (picked?.item) return bulgeOn(picked.item);
      render();
    },
    false,
    true,
  );
}

/**
 * Draft: a flat face (Alt-picked, or clicked next) turned about its hinge (its bottom side first), its far side
 * inward; then its panel (see `draftPanel`).
 */
function draftTool() {
  const last = viewer.lastFaceItem();
  const face = viewer.pickedFaceItems()[0] ?? (last && selected.includes(last.body) ? last : null);
  if (face) return viewer.dropPicked(), draftOn(face);
  toolHint = 'Draft: click the face to draft (a flat one) · [{cancel}] Abort';
  render();
  viewer.pickFace((picked) => {
    toolHint = null;
    if (picked?.item) return draftOn(picked.item);
    render();
  });
}

/** A new draft on a flat face, 5° about its lowest side, then its panel. */
function draftOn(face: FaceItem) {
  const { corners } = viewer.faceSize(face);
  if (!corners) return fail('Only flat faces can be drafted');
  // the hinge: the side of its smallest rectangle lowest down (world)
  const sides = corners.map((c, k): [Vector3, Vector3] => [c, corners[(k + 1) % 4]]);
  const [a, b] = sides.reduce((low, s) => (s[0].z + s[1].z < low[0].z + low[1].z - 1e-6 ? s : low));
  const doc = history.current;
  const pl = bodyPlace(face.body);
  const i = stepsOf(doc, face.body);
  const feature: Feature = { id: newId(), type: 'draft', at: unplaced(pl, face.point.toArray()), n: unplaced(pl, face.n.toArray(), true), axis: { at: unplaced(pl, a.toArray()), dir: unplaced(pl, b.clone().sub(a).toArray(), true) }, angle: ex('5') };
  [selected, shapeSel] = [[face.body], []];
  commit(setIn(doc, ['bodies', String(i), 'features'], [...doc.bodies[i].features, feature]));
  draftPanel(doc.bodies[i].id, feature.id, true);
}

/**
 * A draft's panel: Angle ° (the orange indicator at its hinge; also dragging its body up and down, Shift in angle
 * steps, A / Shift A finer / coarser) and Set axis (an edge or line: the hinge, laid into the face's plane; while
 * picking it the draft is off). Live; `fresh`: Esc leaves nothing, else Esc puts it back.
 */
function draftPanel(body: string, id: string, fresh = false, degPerPx = 0.2) {
  const doc0 = history.current;
  const i = doc0.bodies.findIndex((b) => b.features.some((f) => f.id === id)); // a linked copy: its source holds it
  const j = doc0.bodies[i]?.features.findIndex((f) => f.id === id) ?? -1;
  if (doc0.bodies[i]?.features[j]?.type !== 'draft') return;
  const path = ['bodies', String(i), 'features', String(j)];
  const now = () => getIn(history.current, path) as DraftFeature;
  const pl = bodyPlace(body);
  const change = (next: Doc) => {
    if (fresh || history.current !== doc0) history.replace(next);
    else history.push(next);
    update();
  };
  const setAngle = (e: string, doc = history.current) => setIn(doc, [...path, 'angle'], { e, u: 'mm' });
  let picking = false;
  // the angle at the hinge: from the face as it was, turning inward
  const hinge = () => {
    const f = now();
    const [n, h] = [new Vector3(...inWorld(pl, f.n, true)).normalize(), new Vector3(...inWorld(pl, f.axis.dir, true)).normalize()];
    const at = new Vector3(...inWorld(pl, f.axis.at));
    const d = n.clone().cross(h);
    if (d.dot(new Vector3(...inWorld(pl, f.at)).sub(at)) < 0) d.negate();
    // turned about the hinge the way that tips the face inward, so the angle reads as typed
    if (h.clone().cross(d).dot(n) > 0) h.negate();
    return { at, dir: h, zero: d };
  };
  const ticks = () => {
    const { at, dir } = hinge();
    viewer.showAxis({ at, dir, what: '' }, at, 40);
    angles.show();
  };
  // a press on the body: dragging up turns the face further, down back (a press elsewhere still turns the view)
  const press = (e: PointerEvent) => {
    if (e.button !== 0 || picking || angles.armed() || !(e.target instanceof HTMLCanvasElement) || viewer.hit(e)?.object.userData.bodyId !== body) return;
    e.stopPropagation();
    const field = panel.inputs[0];
    field.blur();
    const [y0, a0] = [e.clientY, Number(field.value) || 0];
    const move = (m: PointerEvent) => {
      m.stopPropagation();
      const step = role(m, 'constrain') ? SketchTool.angleStep : role(m, 'precise') ? settings.minAngle : 1;
      const text = fmt(Math.round((a0 + (y0 - m.clientY) * degPerPx) / step) * step);
      if (text === field.value || !field.isConnected) return; // Esc or Enter while dragging ended the panel
      field.value = text;
      change(setAngle(text));
      ticks();
    };
    const up = (u: PointerEvent) => {
      u.stopPropagation();
      removeEventListener('pointermove', move, { capture: true });
      removeEventListener('pointerup', up, { capture: true });
    };
    addEventListener('pointermove', move, { capture: true });
    addEventListener('pointerup', up, { capture: true });
  };
  const setAxis = panelButton('Set axis', 'Click an edge or line: the hinge it turns about (laid into the face)', () => {
    if (picking) return;
    angles.disarm();
    picking = true;
    const kept = now().angle.e;
    change(setAngle('0'));
    viewer.showTicks(null);
    viewer.pickAxis(
      (a) => {
        picking = false;
        tips.cursorTip(null);
        const f = now();
        const typed = panel.inputs[0].value || '0';
        const back = setAngle(length(typed) !== null ? typed : kept);
        if (!a) change(back);
        else {
          // laid into the face's plane
          const n = new Vector3(...f.n).normalize();
          const [p, d] = [new Vector3(...unplaced(pl, a.at.toArray())), new Vector3(...unplaced(pl, a.dir.toArray(), true))];
          p.addScaledVector(n, -p.clone().sub(new Vector3(...f.at)).dot(n));
          d.addScaledVector(n, -d.dot(n));
          if (d.lengthSq() < 1e-6) (fail('That stands square to the face: pick one along it'), change(back));
          else change(setIn(back, [...path, 'axis'], { at: p.toArray(), dir: d.normalize().toArray() }));
        }
        ticks();
      },
      (a) => (tips.cursorTip(a ? `${a.what}\nThe draft turns about it` : null), viewer.showAxis(a, a?.at, 60)),
    );
  });
  const panel = valuePanel(
    [{ label: 'Angle °', value: now().angle.e, raw: true, step: 0.1, title: 'Angle °: how far the face turns about its hinge, inward (negative: outward)' }],
    ([t]) => (change(setAngle(t)), !picking && ticks()),
    (ok) => {
      removeEventListener('pointerdown', press, { capture: true });
      angles.end();
      viewer.showAxis(null);
      if (ok || !(fresh || history.current !== doc0)) render();
      else undo();
    },
    'Draft: drag the body up / down or type the angle (inward; negative: outward) · [{constrain}] angle steps, [{moreSnaps}] / [{fewerSnaps}] finer / coarser, [{precise}] precise · Set axis: the hinge it turns about (its bottom side first) · [{confirm}] Finalize · [{cancel}] Abort',
    [setAxis],
  );
  const angles = angleControl({ input: panel.inputs[0], axis: hinge, idle: () => !picking });
  panel.inputs[0].parentElement!.append(angles.buttons());
  addEventListener('pointerdown', press, { capture: true });
  ticks();
}

/**
 * A finish's edges held at the largest size they take (body `body`'s last build) become steps of their own, one per
 * size (floored to 0.01 mm), right after it, which leaves them out: each changes apart. All its edges held: it keeps
 * the largest of those sizes and its edges at it.
 */
function splitCapped(body: string, feature: string) {
  const held = cappedEdges.get(body)?.[feature] ?? [];
  const doc = history.current;
  const i = stepsOf(doc, body);
  const steps = doc.bodies[i]?.features ?? [];
  const j = steps.findIndex((f) => f.id === feature);
  const f = steps[j];
  if (!held.length || f?.type !== 'finish') return;
  const sizeOf = (c: CappedEdge) => Math.floor(c.max * 100) / 100;
  const sizes = [...new Set(held.map(sizeOf))].sort((a, b) => b - a);
  const all = held.length === viewer.finishCount(body, feature);
  const out = held.filter((c) => !all || sizeOf(c) !== sizes[0]);
  const own = (all ? sizes.slice(1) : sizes).map((mm): Feature => {
    const at = held.filter((c) => sizeOf(c) === mm);
    return { id: newId(), type: 'finish', mode: f.mode, size: len(mm), edges: { pts: at.map((c) => c.pts), normals: at.map((c) => c.normals) }, enabled: true, baked: f.baked, skip: [] };
  });
  const kept = { ...f, ...(all ? { size: len(sizes[0]) } : {}), skip: [...f.skip, ...out.map((c) => c.pts[4])] };
  commit(setIn(doc, ['bodies', String(i), 'features'], [...steps.slice(0, j), kept, ...own, ...steps.slice(j + 1)]));
}

/** The bulge that made `face` (a free-form face of a body with bulges: the nearest of them), else null. */
function bulgeAt(face: FaceItem) {
  if ((face.mesh.userData.exact as Exact | null | undefined)?.faces[face.index]?.kind !== 'free') return null;
  return bulgeNear(face.body, face.point);
}

/** Of `body`'s bulges (its source's, for a linked copy) the one nearest world point `at`: the body holding the step and it; null: none. */
function bulgeNear(body: string, at: Vector3) {
  const doc = history.current;
  const steps = doc.bodies[stepsOf(doc, body)];
  const p = new Vector3(...unplaced(bodyPlace(body), at.toArray()));
  const away = (f: BulgeFeature) => (f.on.kind === 'sketch' ? 0 : p.distanceTo(new Vector3(...(f.on.kind === 'face' ? f.on.mid : f.on.at))));
  const bulges = steps.features.filter((f): f is BulgeFeature => f.type === 'bulge').sort((a, b) => away(a) - away(b));
  return bulges.length ? { body: steps.id, feature: bulges[0].id } : null;
}

/**
 * Bulges a face or sketch shapes (see `bulgeTool`): a new bulge, its peak 10 mm out (a round face: half its radius),
 * then its panel; a bulge's own face opens that bulge's panel.
 */
function bulgeOn(on: FaceItem | { sketch: string; shapes: string[] }) {
  const made = 'sketch' in on ? null : bulgeAt(on);
  if (made) return bulgePanel(made.body, made.feature);
  const doc = history.current;
  const base = { id: newId(), type: 'bulge' as const, fullness: ex('1') };
  const peak = (v: Vector3 | number[]) => (Array.isArray(v) ? v : v.toArray()).map((x) => len(x)) as BulgeFeature['peak'];
  let i: number;
  if ('sketch' in on) {
    const s = viewer.sketches.find((v) => v.id === on.sketch);
    const shapes = s?.shapes.filter((q) => on.shapes.includes(q.id) && !q.construction && q.kind !== 'line') ?? [];
    if (!s || !shapes.length) return fail('Bulge needs closed sketch shapes');
    const feature: BulgeFeature = { ...base, on: { kind: 'sketch', sketch: s.id, shapes: shapes.map((q) => q.id) }, peak: peak(new Vector3(...s.frame.n).multiplyScalar(10)) };
    const sk = doc.sketches.find((k) => k.id === s.id)!;
    const body = newBody(doc.bodies.length, [feature], sk.plane.kind === 'base' ? sk.group : null, 'Bulge');
    i = doc.bodies.length;
    [selected, shapeSel] = [[body.id], []];
    commit({ ...doc, bodies: [...doc.bodies, body] });
  } else {
    if (on.finish) return fail('Bulge works on flat and round faces, not on fillets or chamfers');
    const pl = bodyPlace(on.body);
    const r = on.round;
    let feature: BulgeFeature;
    if (r) {
      // out towards where it was clicked: a shaft swells, a hole narrows
      const w = on.point.clone().sub(r.at);
      const out = w.sub(r.dir.clone().multiplyScalar(w.dot(r.dir))).normalize();
      feature = { ...base, on: { kind: 'round', at: unplaced(pl, r.at.toArray()), dir: unplaced(pl, r.dir.toArray(), true), r: r.r, length: r.length, shaft: r.shaft }, peak: peak(unplaced(pl, out.multiplyScalar(r.r * (r.shaft ? 1.5 : 0.5)).toArray(), true)) };
    } else feature = { ...base, on: { kind: 'face', at: unplaced(pl, on.point.toArray()), mid: unplaced(pl, viewer.faceCentre(on).toArray()), half: viewer.faceHalf(on), n: unplaced(pl, on.n.toArray(), true) }, peak: peak(unplaced(pl, on.n.clone().multiplyScalar(10).toArray(), true)) };
    i = stepsOf(doc, on.body);
    [selected, shapeSel] = [[on.body], []];
    commit(setIn(doc, ['bodies', String(i), 'features'], [...doc.bodies[i].features, feature]));
  }
  bulgePanel(history.current.bodies[i].id, history.current.bodies[i].features.at(-1)!.id, true);
}

/**
 * A bulge's panel: its peak X / Y / Z from the face's middle (T: a clicked point, all three) and Fullness (-4 pointy,
 * 0 a pillow, 1 a dome, 4 flat topped). Live; `fresh` (just made): Esc leaves nothing, else Esc puts it back.
 */
function bulgePanel(body: string, id: string, fresh = false) {
  const doc0 = history.current;
  const i = doc0.bodies.findIndex((b) => b.features.some((f) => f.id === id)); // a linked copy: its source holds it
  const j = doc0.bodies[i]?.features.findIndex((f) => f.id === id) ?? -1;
  const feature = doc0.bodies[i]?.features[j];
  if (feature?.type !== 'bulge') return;
  const path = ['bodies', String(i), 'features', String(j)];
  const u = doc0.units;
  const pl = bodyPlace(body);
  // the face's middle (world), from which the peak counts
  const on = resolve(feature.on, paramLookup(doc0.params), '', new Map()) as BulgeFeature['on'];
  let middle: Vector3;
  if (on.kind === 'face') middle = new Vector3(...inWorld(pl, on.mid));
  else if (on.kind === 'round') middle = new Vector3(...inWorld(pl, on.at)).addScaledVector(new Vector3(...inWorld(pl, on.dir, true)).normalize(), on.length / 2); // its axis from the body into the world, as its point
  else {
    const s = viewer.sketches.find((v) => v.id === on.sketch);
    const shapes = s?.shapes.filter((q) => on.shapes.includes(q.id)) ?? [];
    middle = shapes.reduce((sum, q) => sum.add(new Vector3(...toWorld(s!.frame, ...centre(q)))), new Vector3()).divideScalar(Math.max(1, shapes.length));
  }
  // To object: only the height goes to the clicked point (across the face; a round face: how far from its axis)
  const local = (v: Vector3) => new Vector3(...unplaced(pl, v.toArray(), true));
  const axis = on.kind === 'round' ? new Vector3(...on.dir).normalize() : null;
  const normal = on.kind === 'face' ? new Vector3(...on.n) : on.kind === 'sketch' ? local(new Vector3(...(viewer.sketches.find((v) => v.id === on.sketch)?.frame.n ?? [0, 0, 1]))) : null;
  const reach = (p: Vector3) => {
    const q = local(p.clone().sub(middle));
    const now = new Vector3(...panel.inputs.slice(0, 3).map((i) => length(i.value || '0') ?? 0));
    if (!axis) return now.addScaledVector(normal!, q.dot(normal!) - now.dot(normal!)).toArray();
    const along = now.dot(axis);
    const out = now.clone().addScaledVector(axis, -along);
    if (out.lengthSq() < 1e-12) out.copy(new Vector3(1, 0, 0).cross(axis).lengthSq() > 1e-6 ? new Vector3(1, 0, 0).cross(axis) : new Vector3(0, 1, 0).cross(axis));
    return axis.clone().multiplyScalar(along).addScaledVector(out.normalize(), q.clone().addScaledVector(axis, -q.dot(axis)).length()).toArray();
  };
  const write = (texts: string[]) => {
    // across a flat face: kept within half its size (the height not), in the fields too
    if (on.kind === 'face')
      for (let k = 0; k < 3; k++) {
        const mm = Number(texts[k]) * UNITS[u];
        if (Math.abs(on.n[k]) < 0.1 && Math.abs(mm) > on.half[k]) panel.inputs[k].value = texts[k] = fmt((Math.sign(mm) * on.half[k]) / UNITS[u]);
      }
    const [x, y, z] = texts;
    let k = texts[3];
    // fullness kept between -4 and 4, in its field too
    const full = Number(k);
    if (Number.isFinite(full) && Math.abs(full) > 4) panel.inputs[3].value = k = String(Math.sign(full) * 4);
    const next = setIn(history.current, path, { ...(getIn(history.current, path) as BulgeFeature), peak: [x, y, z].map((e) => ({ e, u })) as BulgeFeature['peak'], fullness: { e: k, u: 'mm' } });
    if (fresh || history.current !== doc0) history.replace(next);
    else history.push(next);
    update();
  };
  const panel = valuePanel(
    [
      ...(['X', 'Y', 'Z'] as const).map((a, k) => ({ label: a, value: feature.peak[k].e, title: `Peak ${a}: the high point from the face's middle (across the face: its height)`, ...(k === 2 ? { reach } : {}) })),
      { label: 'Fullness', value: feature.fullness.e, raw: true, step: 0.01, title: 'Fullness: -4 pointy, 0 a pillow, 1 a dome, 4 flat topped' },
    ],
    write,
    (ok) => (ok ? render() : fresh || history.current !== doc0 ? undo() : render()),
    `Bulge: where its peak is · X / Y / Z from the middle; across the face: its height (negative: a dent) · {toObject}: the height to a point · Fullness: -4 pointy, 0 pillow, 1 dome, 4 flat top · [{confirm}] Finalize · [{cancel}] Abort`,
  );
}

/** Where step `id` is in `doc` (in whichever body holds it: a linked copy's are its source's); null: gone. */
function stepPath(doc: Doc, id: string) {
  const i = doc.bodies.findIndex((b) => b.features.some((f) => f.id === id));
  return i < 0 ? null : ['bodies', String(i), 'features', String(doc.bodies[i].features.findIndex((f) => f.id === id))];
}

/** A field of a step's panel: `key` in the step (dotted; `step`: another step's), shown as `value` and stored as `put` makes it if given. */
type StepField = { key: string; label: string; step?: string; value?: string; put?: (text: string) => unknown; raw?: boolean; int?: boolean; title?: string; reach?: (p: Vector3) => number | number[] };
/** A switch of a step's panel: `key` set to one of `options` ([value, label, title]). */
type StepChoice = { key: string; options: [unknown, string, string][] };

/**
 * An existing step's floating panel (opened from its History row): `fields` (the most important first), then `choices`
 * as switches and `extra` controls (given `set`), all live through the `step` command, one undo step; Esc puts it back.
 * `fix`: what follows a change (a size held to what fits, say); `done`: called as it closes (kept or not); `fresh`:
 * the step was just made (the undo step before), Esc leaves nothing; `first`: the choices matter more than the fields.
 */
function stepPanel(id: string, hint: string, fields: StepField[], o: { choices?: StepChoice[]; extra?: (set: (values: Args) => void) => HTMLElement[]; fix?: (doc: Doc) => Doc; done?: (ok: boolean) => void; fresh?: boolean; first?: boolean } = {}) {
  const doc0 = history.current;
  if (!stepPath(doc0, id)) return null;
  const read = (step: string, key: string) => {
    const p = stepPath(history.current, step);
    return p ? key.split('.').reduce<unknown>((x, k) => (x as Record<string, unknown> | undefined)?.[k], getIn(history.current, p)) : undefined;
  };
  const apply = (values: Map<string, Args>) => {
    let next = history.current;
    for (const [step, v] of values) if (Object.keys(v).length) next = runCommand(next, 'step', { step, values: v }).doc;
    if (o.fix) next = o.fix(next);
    if (next === history.current) return;
    if (o.fresh || history.current !== doc0) history.replace(next);
    else history.push(next);
    update();
  };
  const set = (values: Args) => apply(new Map([[id, values]]));
  const change = (texts: string[]) => {
    const values = new Map<string, Args>();
    fields.forEach((f, k) => {
      const step = f.step ?? id;
      // a field left out of the step stays out at 0
      if (read(step, f.key) === undefined && Number(texts[k]) === 0) return;
      (values.get(step) ?? values.set(step, {}).get(step)!)[f.key] = f.put ? f.put(texts[k]) : texts[k];
    });
    apply(values);
  };
  const switches = (o.choices ?? []).map((c) => {
    const box = Object.assign(document.createElement('span'), { className: 'segmented' });
    for (const [value, label, title] of c.options) {
      const b = Object.assign(document.createElement('button'), { textContent: label, title, className: read(id, c.key) === value ? 'on' : '' });
      b.onclick = () => (set({ [c.key]: value }), [...box.children].forEach((x) => x.classList.toggle('on', x === b)));
      box.append(b);
    }
    return box;
  });
  const shown = fields.map((f) => ({ label: f.label, value: f.value ?? (read(f.step ?? id, f.key) as Expr | undefined)?.e ?? '0', raw: f.raw, int: f.int, title: f.title, reach: f.reach }));
  return valuePanel(
    shown,
    change,
    (ok) => {
      o.done?.(ok);
      if (ok || !(o.fresh || history.current !== doc0)) render();
      else undo();
    },
    hint,
    [...(o.first ? [] : switches), ...(o.extra?.(set) ?? [])],
    o.first ? switches : [],
  );
}

/** A hint in a panel, as text among its fields. */
const panelNote = (text: string) => Object.assign(document.createElement('span'), { className: 'hint', textContent: text });

/** Opens an existing step's panel (its own tool's where it has one), its body `body` (a linked copy: the one shown). */
function editStep(body: string, id: string) {
  const doc = history.current;
  const path = stepPath(doc, id);
  const f = path && (getIn(doc, path) as Feature);
  if (!f) return;
  const end = ' · [{confirm}] Finalize · [{cancel}] Abort';
  const name = (q: { sketch: string }) => doc.sketches.find((k) => k.id === q.sketch)?.name ?? 'a deleted sketch';
  switch (f.type) {
    case 'thread':
      return threadPanel(body, id);
    case 'bulge':
      return bulgePanel(body, id);
    case 'draft':
      return draftPanel(body, id);
    case 'fingers':
      return fingersPanel(body, id);
    case 'coat':
      return coatPanel(body, id);
    case 'push':
      return stepPanel(id, `Push / pull: how far the face moves out (negative: in)${end}`, [{ key: 'distance', label: 'Distance', title: 'Distance: how far the face moves out (negative: in)' }]);
    case 'diameter':
      return stepPanel(id, `Diameter: the ${f.inside ? "hole's new Ø (0: filled)" : "shaft's new Ø"}${end}`, [{ key: 'd', label: 'Ø', title: `Ø: the ${f.inside ? 'hole' : 'shaft'}'s new diameter (it was ${fmt(2 * f.r)} mm)` }]);
    case 'shell':
      return stepPanel(id, `Shell: the wall thickness · {toObject}: to a point${end}`, [{ key: 'thickness', label: 'Wall', reach: nearestSide, title: `Wall: how thick · {toObject}: the distance from a point to the nearest side of the body` }], { extra: () => [panelNote(f.open.length ? `${f.open.length} face${f.open.length === 1 ? '' : 's'} open` : 'closed, hollow inside')] });
    case 'sphere':
      return stepPanel(id, `Sphere: its Ø and where its centre is${end}`, [{ key: 'd', label: 'Ø' }, ...(['x', 'y', 'z'] as const).map((k) => ({ key: k, label: k.toUpperCase(), title: `${k.toUpperCase()}: where its centre is` }))]);
    case 'piece':
      return stepPanel(id, `Piece: which piece the body keeps (by their middles along X, then Y, then Z)${end}`, [{ key: 'index', label: 'Piece', int: true, value: String(f.index + 1), put: (t) => Math.max(0, Math.round(Number(t)) - 1), title: 'Piece: which one it keeps, counted from 1' }]);
    case 'mirror':
      return stepPanel(id, `Mirror: across the plane it was made with${end}`, [], { extra: () => [panelNote('Mirrored across the plane it was made with')] });
    case 'scale':
      return stepPanel(id, `Scale: by a factor, from the point it was made with${end}`, [{ key: 'by', label: 'Factor', raw: true, title: 'Factor: 1.5 is 150 %; an expression of parameters follows them' }]);
    case 'mesh':
      return stepPanel(id, `Mesh: its scale${end}`, [{ key: 'scale', label: 'Scale', raw: true }], { extra: () => [panelNote(`Imported from ${f.source}: a mesh, no CAD operations on it yet`)] });
    case 'step':
      return stepPanel(id, `STEP solid${end}`, [], { extra: () => [panelNote(f.source === 'baked' ? 'Baked: its steps made into this one solid' : `Imported from ${f.source}`)] });
    case 'revolve':
      return revolveEdit(id);
    case 'extrude':
      return extrudeEdit(id);
    case 'loft': {
      const names = f.sections.map((q) => name(q)).join(' → ');
      return stepPanel(id, `Loft: through its shapes in order · Ruled: straight between them${end}`, [], { extra: (set) => [panelNote(`Through ${names}`), checkbox('Ruled', 'Straight between the shapes, else smooth', f.ruled, (ruled) => set({ ruled }))] });
    }
    case 'sweep':
      return stepPanel(id, `Sweep: its profile along its path, both linked: edit them in their sketches${end}`, [], { extra: () => [panelNote(`${name(f.profile)} along ${name(f.path)} (linked: editing either changes it)`)] });
    case 'split': {
      const c = f.cutter;
      const sketch = c.kind === 'shape' ? doc.sketches.find((k) => k.id === c.sketch) : undefined;
      const shape = c.kind === 'shape' ? sketch?.shapes.find((q) => q.id === c.shape) : undefined;
      const offset: StepField = { key: 'cutter.offset', label: 'Offset', title: 'Offset: how far the cut moves from where it was made' };
      const fields: StepField[] = c.kind === 'plane' ? [offset, { key: 'cutter.turn', label: 'Turn °', raw: true, title: 'Turn °: the cutting plane turned around its axis' }] : c.kind === 'sphere' || c.kind === 'cylinder' ? [{ key: 'cutter.d', label: c.kind === 'sphere' ? 'Ball Ø' : 'Cylinder Ø' }, offset] : shape?.kind === 'line' ? [offset] : [];
      const note = c.kind === 'shape' ? [panelNote(shape ? `Along ${sketch!.name}: ${shape.kind}` : 'Its cutting shape was deleted')] : [];
      return stepPanel(id, `Cut: what stays and where it cuts${end}`, fields, { choices: [{ key: 'side', options: [[1, 'Keep A', 'Keep side A: where the cutter faces, a line\'s left, a shape\'s inside'], [-1, 'Keep B', 'Keep side B: the other side']] }], extra: () => note });
    }
    case 'boolean': {
      const tool = doc.bodies.find((b) => b.id === f.body);
      // folded: its tool body's first extrusion here too (it is not listed to select)
      const t0 = tool?.folded ? tool.features[0] : undefined;
      const toolFields: StepField[] = t0?.type === 'extrude' ? [{ key: 'depth', label: 'H', step: t0.id, title: 'H: how far its tool body reaches' }, ...(t0.source.kind === 'own' && t0.source.profiles.length === 1 ? ownShapeFields(t0.source.profiles, t0.id) : [])] : [];
      let panel: ReturnType<typeof stepPanel> = null;
      // made along a joint: all its way Min to Max counts
      const joint = f.along ? doc.joints.find((j) => j.id === f.along) : undefined;
      const along = f.along ? [panelNote(joint ? `Along ${joint.name}: all its way from Min to Max counts, so the two pass each other` : 'Its joint was deleted')] : [];
      const toolButton = !tool
        ? panelNote('Its tool body was deleted')
        : tool.folded
          ? panelButton('Unfold', 'List its tool body again, as an object of its own', () => (panel?.end(true), foldTool(tool.id, false)))
          : panelButton('Select tool body', `Select ${tool.name}, the body it ${f.op === 'union' ? 'joins' : f.op === 'subtract' ? 'cuts with' : 'intersects with'}`, () => (panel?.end(true), select(tool.id)));
      panel = stepPanel(id, `Join, Cut or Intersect with its tool body · Clearance: a gap all round${end}`, [{ key: 'grow', label: 'Clearance', title: 'Clearance: the tool counts this much bigger all round, so a gap stays' }, ...toolFields], { choices: [{ key: 'op', options: [['union', 'Join', 'Join the tool body to it'], ['subtract', 'Cut', 'Cut the tool body out of it'], ['intersect', 'Intersect', 'Keep only where both are']] }], first: true, extra: () => [toolButton, ...along] });
      return panel;
    }
    case 'finish':
      return stepPanel(id, `${f.mode === 'fillet' ? 'Fillet' : 'Chamfer'}: its size (below 0: the other kind) and which edges${end}`, [{ key: 'size', label: f.mode === 'fillet' ? 'Radius' : 'Chamfer', title: 'Its size; below 0 a fillet turns into a chamfer and back' }], {
        choices: [
          { key: 'mode', options: [['fillet', 'Fillet', 'Round the edges'], ['chamfer', 'Chamfer', 'Bevel the edges']] },
          { key: 'edges', options: [['all', 'All', 'All edges'], ['top', 'Top', 'The top edges'], ['bottom', 'Bottom', 'The bottom edges'], ['vertical', 'Vertical', 'The upright edges']] },
        ],
        // picked edges are finished where the step stands anyway: Bake is for rules (and to unbake older files)
        extra: (set) => (typeof f.edges === 'object' && !f.baked ? [panelNote(`${f.edges.pts.length} picked edges`)] : [checkbox('Baked', 'Baked: stays where it is, so later cuts go through it (else it finishes later cuts too)', f.baked, (baked) => set({ baked }))]),
        fix: (d) => {
          const p = stepPath(d, id)!;
          return finishSize(d, [...p, 'size'], (getIn(d, p) as Extract<Feature, { type: 'finish' }>).size);
        },
      });
  }
}

/** The size fields (and with several, where each is) of an extrusion's own shapes `profiles` (`step`: that extrusion, if not the panel's). */
function ownShapeFields(profiles: Profile[], step?: string): StepField[] {
  return profiles.flatMap((p, k): StepField[] => {
    const [at, n] = [`source.profiles.${k}`, profiles.length > 1 ? ` ${k + 1}` : ''];
    const place: StepField[] = profiles.length > 1 && 'x' in p ? [{ key: `${at}.x`, label: `X${n}`, step }, { key: `${at}.y`, label: `Y${n}`, step }] : [];
    if (p.kind === 'circle' || p.kind === 'ngon') return [{ key: `${at}.d`, label: `Ø${n}`, step }, ...place];
    if (p.kind === 'rect') return [{ key: `${at}.w`, label: `L${n}`, step }, { key: `${at}.h`, label: `W${n}`, step }, ...place];
    return [];
  });
}

/**
 * An extrusion's panel: H, Back, its own shapes' sizes (several: where each is too), Join / Cut and Through after the
 * body's first step; from a sketch: Edit sketch, and Unlink (its shapes and plane copied into it) where it can hold that plane.
 */
function extrudeEdit(id: string) {
  const doc = history.current;
  const path = stepPath(doc, id);
  const f = path && (getIn(doc, path) as Feature);
  if (f?.type !== 'extrude') return;
  const first = path![3] === '0';
  const src = f.source;
  const body = doc.bodies[+path![1]];
  let panel: ReturnType<typeof stepPanel> = null;
  const extra = (set: (values: Args) => void) => {
    const through = first ? [] : [checkbox('Through', 'It reaches through everything (H then counts for nothing)', f.through, (on) => set({ through: on }))];
    if (src.kind !== 'sketch') return through;
    const sketch = doc.sketches.find((k) => k.id === src.sketch);
    if (!sketch) return [...through, panelNote('Its sketch was deleted')];
    // unlinking copies the shapes and the plane into the step: the sketch no longer changes the body (only planes a
    // step can hold: a base plane or this body's own end face)
    const p = sketch.plane;
    const plane = p.kind === 'base' ? p : p.kind === 'cap' && p.body === body.id ? ({ kind: 'cap' as const, feature: p.feature, ...(p.start ? { start: true as const } : {}) }) : null;
    const shapes = src.shapes.flatMap((s) => sketch.shapes.filter((q) => q.id === s));
    const unlink = () => {
      const own = backInto({ ...(getIn(history.current, stepPath(history.current, id)!) as typeof f), source: { kind: 'own', plane: plane!, profiles: structuredClone(shapes), areas: src.areas } });
      set({ source: own.source, depth: own.depth, back: own.back });
      panel?.end(true);
    };
    return [
      ...through,
      panelButton(`Edit ${sketch.name}`, `Open ${sketch.name}: its shapes are this step's outline`, () => (panel?.end(true), enterSketch(sketch.id, null, true))),
      ...(plane ? [panelButton('Unlink', 'Copy the shapes into this step, so the sketch no longer changes it', unlink)] : []),
    ];
  };
  panel = stepPanel(id, `${first ? 'Extrude' : 'Join / Cut'}: H how far it reaches from its plane · Back: behind it${first ? '' : ' · Join or Cut'}${src.kind === 'own' ? ' · its shapes\' sizes' : ''} · [{confirm}] Finalize · [{cancel}] Abort`, [
    { key: 'depth', label: 'H', title: 'H: how far it reaches from its plane' },
    { key: 'back', label: 'Back', title: 'Back: how far it also reaches behind its plane' },
    ...(src.kind === 'own' ? ownShapeFields(src.profiles) : []),
  ], {
    choices: first ? [] : [{ key: 'mode', options: [['add', 'Join', 'It adds to the body'], ['cut', 'Cut', 'It cuts the body']] }],
    extra,
    // H kept below 0: positive, the extrusion flipped (in the same undo step)
    done: (ok) => {
      const p = ok && stepPath(history.current, id);
      const next = p && flippedDepth(history.current, [...p, 'depth'], (getIn(history.current, p) as typeof f).depth);
      if (next && next !== history.current) history.replace(next);
    },
  });
  return panel;
}

/**
 * An extrusion of its own shapes on a base plane with its Back folded in (plain numbers in one unit): H the whole
 * height, the plane moved back as far; else as it is.
 */
function backInto(f: Extract<Feature, { type: 'extrude' }>): Extract<Feature, { type: 'extrude' }> {
  const { back, depth, source } = f;
  if (!back || source.kind !== 'own' || source.plane.kind !== 'base') return f;
  const off = source.plane.offset;
  if (![back, depth, off].every((x) => isPlain(x.e) && x.u === depth.u)) return f;
  const s = Math.sign(Number(depth.e)) || 1;
  const sum = (a: Expr, by: number): Expr => ({ e: fmt(Number(a.e) + by), u: a.u });
  const way = f.flip ? -s : s; // the way it grows
  return { ...f, back: undefined, depth: sum(depth, s * Number(back.e)), source: { ...source, plane: { ...source.plane, offset: sum(off, -way * Number(back.e)) } } };
}

/**
 * Offset / Shell: the selected sketch shapes get new outlines a distance outside them (negative: inside; a line moves
 * to its left); else a body (selected, or clicked next) is hollowed: its faces clicked one by one are left open
 * (Enter), then its wall thickness. Both live, one undo step; Esc leaves nothing.
 */
function offsetTool() {
  const sketch = activeSketch();
  if (sketch && shapeSel.length) return offsetShapes(sketch);
  // a sketch selected alone (not drawing in it): all its shapes
  const all = !sketching && history.current.sketches.find((s) => s.id === sketch)?.shapes.filter((q) => !q.construction);
  if (sketch && all && all.length) return (shapeSel = all.map((q) => q.id)), offsetShapes(sketch);
  // shell: Alt-picked faces are left open, their body hollowed
  const faces = viewer.pickedFaceItems();
  const body = faces[0]?.body ?? selected.find((id) => history.current.bodies.some((b) => b.id === id));
  if (!body) {
    pending = { tool: 'shell', pick: (id) => (cancelPending(), (selected = [id]), showSelection(), offsetTool()) };
    toolHint = 'Offset: select sketch shapes first · or click a body to hollow it (shell) · [{cancel}] Abort';
    return render();
  }
  // the shell shows at once (closed, 2 mm walls); each face clicked opens live; one undo step
  const doc0 = history.current;
  const i = stepsOf(doc0, body);
  const path = ['bodies', String(i), 'features', String(doc0.bodies[i].features.length)];
  const open: [number, number, number][] = faces.filter((f) => f.body === body).map((f) => unplaced(bodyPlace(body), f.point.toArray()));
  if (faces.length) viewer.dropPicked();
  const shellId = newId();
  commit(setIn(doc0, ['bodies', String(i), 'features'], [...doc0.bodies[i].features, { id: shellId, type: 'shell' as const, thickness: len(2), open }]));
  let ended = false;
  const keys = (e: KeyboardEvent) => !editingText() && pressed(e, 'confirm') && (e.stopImmediatePropagation(), e.preventDefault(), walls());
  const stop = () => ((ended = true), removeEventListener('keydown', keys, { capture: true }), viewer.cancelFacePick());
  const next = () => {
    toolHint = `Shell: click the faces to leave open · ${open.length} so far; none: closed, hollow inside · [{confirm}] then the wall thickness · [{cancel}] Abort`;
    render();
    viewer.pickFace((face) => {
      if (ended) return;
      if (!face) return stop(), (toolHint = null), undo();
      if (face.body === body) {
        open.push(unplaced(bodyPlace(body), face.point.toArray()));
        history.replace(setIn(history.current, [...path, 'open'], [...open]));
        update();
      }
      next();
    });
  };
  const walls = () => {
    stop();
    const u = history.current.units;
    // the wall that does not fit says so in the panel, as in the body's card
    const problem = Object.assign(document.createElement('span'), { className: 'error', hidden: true });
    wallCheck = () => {
      const e = kernelErrors.get(body);
      problem.hidden = e?.featureId !== shellId;
      problem.textContent = e?.error ?? '';
    };
    valuePanel([{ label: 'Wall', value: fmt(2 / UNITS[u]), reach: nearestSide, title: `Wall: how thick · {toObject}: the distance from a point to the nearest side of the body` }], ([t]) => (history.replace(setIn(history.current, [...path, 'thickness'], { e: t, u })), update()), (ok) => ((wallCheck = null), ok ? void dropFailedShell(body, shellId) : undo()), 'Shell: the wall thickness · type or scrub it · [{confirm}] Finalize · [{cancel}] Abort', [problem]);
    wallCheck();
  };
  addEventListener('keydown', keys, { capture: true });
  next();
}

/** A finalized shell `shellId` of `body` that fails once built goes again (the body stays as it was), saying why. */
async function dropFailedShell(body: string, shellId: string) {
  const at = history.current;
  render();
  await kernel.idle();
  const e = kernelErrors.get(body);
  if (e?.featureId !== shellId) return;
  // still right after it: the whole shell undone; else its step taken out
  if (history.current === at) undo();
  else commit({ ...history.current, bodies: history.current.bodies.map((b) => (b.features.some((f) => f.id === shellId) ? { ...b, features: b.features.filter((f) => f.id !== shellId) } : b)) });
  fail(`Shell left out: ${e.error}`);
}

/** The Interference and clearance panel at work: everything see-through; a change to the design checks again. */
let clashXray = false;
let clashAgain: (() => void) | null = null;
let clashClose: (() => void) | null = null;

/**
 * Joint `j` from Min to Max, the others where they are: where things are along it (`half`: half way, where whatever it
 * moves has moved, a revolve's whole turn too), its way in the world. Null: it has no way.
 */
function jointWay(doc: Doc, j: Joint) {
  if (j.kind === 'attach') return null; // it does not move
  const kind: Sweep['kind'] = turns(j) ? 'hinge' : 'slider';
  const lookup = paramLookup(doc.params);
  const [lo, hi] = jointRange(j, lookup); // a revolve: one whole turn
  if (!(hi > lo)) return null;
  const at = (v: number) => jointed(doc, ownPlaces, (x) => (x === j ? v : jointValue(x, lookup))).placed;
  const [from, half] = [at(lo), at((lo + hi) / 2)];
  const parent = from.get(j.parent) ?? new Matrix4();
  const sweep = { kind, at: new Vector3(...j.axis.at).applyMatrix4(parent).toArray(), dir: turning(j, new Vector3(...j.axis.dir).transformDirection(parent)).toArray(), amount: hi - lo };
  return { lo, hi, at, from, half, sweep };
}

/**
 * What to check: `ids` (null: everything) against all shown bodies, grown by `clearance`; joints through Min to Max.
 * Tool bodies are skipped (their cuts count), hidden bodies and meshes are left out (`left`: how many).
 */
function clashAsk(doc: Doc, ids: string[] | null, clearance: number, joints: boolean, ignore: Iterable<string>): { ask: ClashAsk; left: number } {
  const owners = ownersOf(doc);
  const usable = doc.bodies.filter((b) => b.visible && !owners.has(b.id) && !meshOnly(b.id));
  const of = ids ? contents(doc, ids).filter((id) => usable.some((b) => b.id === id)) : usable.map((b) => b.id);
  const motions = !joints
    ? []
    : doc.joints.flatMap((j) => {
        const way = jointWay(doc, j);
        if (!way) return [];
        const { lo, hi, at, from, half, sweep } = way;
        const movers = usable.filter((b) => from.get(b.id) && half.get(b.id) && !from.get(b.id)!.equals(half.get(b.id)!));
        if (!movers.length) return [];
        const n = Math.max(2, stepsOn(turns(j), hi - lo));
        const steps = Array.from({ length: n + 1 }, (_, k) => lo + ((hi - lo) * k) / n).map((v) => {
          const placed = at(v);
          return { value: v, places: Object.fromEntries(movers.map((b) => [b.id, toPlace(placed.get(b.id)!)])) };
        });
        return [{ joint: j.id, sweep, steps }];
      });
  return { ask: { bodies: usable.map((b) => ({ id: b.id, place: bodyPlace(b.id) })), of, clearance, motions, ignore: [...ignore] }, left: doc.bodies.filter((b) => !owners.has(b.id) && !usable.includes(b)).length };
}

/**
 * Interference and clearance, one tool: a floating panel, checking at once and whenever something changes. Clearance 0
 * finds real overlaps; above it each checked body also shows its zone in green, what reaches into it in red (the same
 * thing, further out). Selected bodies against all, or everything against everything; joints one at a time over their
 * whole way Min to Max, whatever their position now: the space they go through in orange, what is in it in red.
 */
function clashTool() {
  if (clashClose) return clashClose();
  const u = () => history.current.units;
  const state = { clearance: '0', scope: (selected.length ? 'selected' : 'all') as 'selected' | 'all', joints: true, xray: true, cutWide: true };
  let clearanceNow = 0;
  const ignore = new Set<string>();
  let run = 0;
  let timer = 0;
  let hits: ClashHit[] = [];
  let grewNot: string[] = []; // bodies that could not grow by the clearance: checked without it
  let lit: number | null = null;
  const box = Object.assign(document.createElement('div'), { className: 'clash-panel', onmousedown: (e: MouseEvent) => e.stopPropagation() });
  const head = Object.assign(document.createElement('div'), { className: 'head' });
  head.append(Object.assign(document.createElement('h3'), { textContent: 'Interference and clearance' }), closeButton('Close ({cancel})', () => clashClose?.()));
  const clearance = Object.assign(document.createElement('input'), { className: 'number', value: state.clearance, spellcheck: false, title: `0: real overlaps only. Above it: also what comes this close (${u()})` });
  Object.assign(clearance.dataset, { complete: '', noMeasure: '' });
  clearance.oninput = () => {
    state.clearance = clearance.value;
    soon();
  };
  const label = (text: string, ...els: HTMLElement[]) => {
    const l = Object.assign(document.createElement('label'), { className: 'clash-field' });
    l.append(Object.assign(document.createElement('span'), { textContent: text }), ...els);
    return l;
  };
  const scope = Object.assign(document.createElement('select'), { title: 'What is checked: against all shown bodies, or everything against everything', onchange: () => ((state.scope = scope.value as 'selected' | 'all'), soon()) });
  scope.append(new Option('Selected', 'selected', false, state.scope === 'selected'), new Option('Everything', 'all', false, state.scope === 'all'));
  const check = (text: string, on: boolean, title: string, change: (v: boolean) => void) => {
    const l = Object.assign(document.createElement('label'), { className: 'check', title });
    const c = Object.assign(document.createElement('input'), { type: 'checkbox', checked: on, onchange: () => change(c.checked) });
    l.append(c, text);
    return l;
  };
  const row = Object.assign(document.createElement('div'), { className: 'row' });
  row.append(
    label('Clearance', clearance),
    scope,
    check('Joints', state.joints, 'Each joint one at a time, its whole way Min to Max, wherever it is now', (v) => ((state.joints = v), soon())),
    check('X-ray', state.xray, 'Everything see-through, so overlaps stand out', (v) => {
      clashXray = state.xray = v;
      showSelection();
    }),
    check('Cut with clearance', state.cutWide, 'Cut … leaves the clearance as a gap. Off: the other body exactly as it is', (v) => (state.cutWide = v)),
  );
  const note = Object.assign(document.createElement('p'), { className: 'hint' });
  const problem = Object.assign(document.createElement('p'), { className: 'error', hidden: true });
  const list = Object.assign(document.createElement('div'), { className: 'clash-list' });
  const stopCheck = Object.assign(panelButton('Stop', 'Stop checking: what it found so far stays', () => kernel.stopClash()), { hidden: true });
  box.append(head, row, note, problem, stopCheck, list);
  document.body.append(box);
  const name = (id: string) => history.current.bodies.find((b) => b.id === id)?.name ?? '?';
  const jointName = (id?: string) => history.current.joints.find((j) => j.id === id);
  const size = (mm3: number) => `${fmt(+(mm3 / UNITS[u()] ** 3).toFixed(3))} ${u()}³`;
  const distance = (mm: number) => `${fmt(+(mm / UNITS[u()]).toFixed(4))} ${u()}`;
  const said = (h: ClashHit) => {
    const j = jointName(h.joint);
    const where = j ? ` · ${j.name}${h.value === undefined ? ' on its way' : ` from ${turns(j) ? `${fmt(+h.value.toFixed(1))}°` : distance(h.value)}`}` : '';
    const how = j && h.closest === undefined ? 'in the way' : h.closest === undefined ? `overlap ${size(h.volume)}` : h.closest > 1e-4 ? `only ${distance(h.closest)} apart` : 'touching or overlapping';
    const plain = [h.a, h.b].filter((id) => grewNot.includes(id)).map(name);
    return { pair: `${name(h.a)} ↔ ${name(h.b)}`, how: `${how}${where}${plain.length ? ` · checked without clearance: ${plain.join(', ')} could not grow by it` : ''}` };
  };
  const light = (k: number | null) => {
    lit = k;
    viewer.lightClash(k);
    for (const [i, r] of [...list.children].entries()) r.classList.toggle('lit', i === k);
  };
  /** Cuts one body by the other, where they are or all along `along`; the other stays an ordinary body. */
  const cutFrom = (target: string, by: string, along?: string) => {
    const doc = history.current;
    const grow = state.cutWide && clearanceNow > 0 ? { grow: { e: state.clearance, u: u() } } : {};
    commit({ ...doc, bodies: doc.bodies.map((b) => (b.id === target ? { ...b, features: [...b.features, { id: newId(), type: 'boolean' as const, op: 'subtract' as const, body: by, linked: true, ...grow, ...(along ? { along } : {}) }] } : b)) });
  };
  const draw = () => {
    viewer.lightBodies([]); // its button may go under the pointer
    list.replaceChildren(
      ...hits.map((h, k) => {
        const r = Object.assign(document.createElement('div'), { className: 'clash-row', onmouseenter: () => light(k), onmouseleave: () => light(null) });
        const { pair, how } = said(h);
        const words = Object.assign(document.createElement('span'), { className: 'clash-words' });
        words.append(Object.assign(document.createElement('b'), { textContent: pair }), Object.assign(document.createElement('small'), { textContent: how }));
        r.append(words);
        const way = (target: string, by: string) =>
          h.joint ? `Cut all ${name(by)} goes through on its joint's way, Min to Max, out of ${name(target)}; ${name(by)} stays as it is` : `Cut ${name(by)} out of ${name(target)}, where it is; ${name(by)} stays as it is`;
        const cutButton = (target: string, by: string) =>
          Object.assign(panelButton(`Cut ${name(target)}`, way(target, by), () => cutFrom(target, by, h.joint)), { onmouseenter: () => viewer.lightBodies([target]), onmouseleave: () => viewer.lightBodies([]) });
        const actions = Object.assign(document.createElement('div'), { className: 'segmented clash-actions' });
        if (h.joint || h.volume > 0) actions.append(cutButton(h.a, h.b), cutButton(h.b, h.a));
        actions.append(panelButton('Ignore', 'Leave this pair out while the panel is open (fits made to overlap, a thread, say)', () => (ignore.add(pairKey(h.a, h.b)), soon())));
        r.append(actions);
        return r;
      }),
    );
  };
  const check_ = async () => {
    const mine = ++run;
    const c = length(state.clearance || '0');
    clearance.classList.toggle('invalid', c === null || c < 0);
    if (c === null || c < 0) return;
    if (!stopCheck.hidden) kernel.stopClash(); // the one under way is out of date
    stopCheck.hidden = false;
    busy.add('Checking');
    render();
    await kernel.idle();
    const doc = history.current;
    let [of, left, motions] = [[] as string[], 0, 0];
    let result: ClashResult = { hits: [], zones: [], sweeps: [], failed: [] };
    try {
      const made = clashAsk(doc, state.scope === 'all' ? null : selected, c, state.joints, ignore);
      [of, left, motions] = [made.ask.of, made.left, made.ask.motions.length];
      if (of.length) result = await kernel.clash(made.ask);
    } catch (err) {
      result = { ...result, error: err instanceof Error ? err.message : String(err) };
    }
    if (mine !== run || !box.isConnected) return;
    busy.delete('Checking');
    stopCheck.hidden = true;
    hits = result.hits;
    grewNot = result.failed;
    viewer.showClashes(hits, result.zones, result.sweeps);
    clearanceNow = c;
    note.textContent = [
      result.stopped ? `Stopped: ${hits.length} found so far` : !of.length ? 'Select the bodies to check, or check Everything.' : hits.length ? `${hits.length} found` : c ? `All clear: nothing within ${distance(c)}` : 'All clear: no overlaps',
      left ? `${left} left out (hidden, or a mesh)` : '',
      result.unchecked ? `${result.unchecked} pair${result.unchecked > 1 ? 's' : ''} could not be checked (OpenCascade failed)` : '',
      result.error ? `Not all checked: ${result.error}` : '',
    ].filter(Boolean).join(' · ');
    problem.hidden = !result.failed.length;
    problem.textContent = `${result.failed.map(name).join(', ')} cannot grow by ${distance(c)}: no zone shown, its distances measured instead${motions ? ' (on a joint\'s way only overlaps count)' : ''}`;
    draw();
    render();
  };
  const soon = () => {
    clearTimeout(timer);
    timer = window.setTimeout(() => void check_(), 250);
  };
  // the overlaps in the view: hovered they say what they are, a click finds them in the list
  const over = (e: PointerEvent) => {
    if (e.buttons || !(e.target instanceof HTMLCanvasElement)) return;
    const k = viewer.clashAt(e);
    if (k !== lit) light(k);
    if (k !== null && hits[k]) {
      const { pair, how } = said(hits[k]);
      tips.cursorTip(`${pair}\n${how}`);
    } else tips.cursorTip(null);
  };
  const press = (e: PointerEvent) => {
    if (e.button !== 0 || !(e.target instanceof HTMLCanvasElement)) return;
    const k = viewer.clashAt(e);
    if (k === null) return;
    e.stopPropagation();
    addEventListener('pointerup', (u) => u.stopPropagation(), { capture: true, once: true });
    list.children[k]?.scrollIntoView({ block: 'nearest' });
    light(k);
  };
  const keys = (e: KeyboardEvent) => {
    if (editingText()) return; // keys typed into a text area are its own
    if (!pressed(e, 'cancel')) return;
    e.stopImmediatePropagation();
    e.preventDefault();
    clashClose?.();
  };
  addEventListener('pointermove', over, { capture: true });
  addEventListener('pointerdown', press, { capture: true });
  addEventListener('keydown', keys, { capture: true });
  clashClose = () => {
    kernel.endClash(); // its workers and what they keep go: memory back (LIO: about 2.5 GB)
    run++;
    clearTimeout(timer);
    box.remove();
    removeEventListener('pointermove', over, { capture: true });
    removeEventListener('pointerdown', press, { capture: true });
    removeEventListener('keydown', keys, { capture: true });
    tips.cursorTip(null);
    viewer.showClashes([], []);
    busy.delete('Checking');
    [clashAgain, clashClose, clashXray] = [null, null, false];
    showSelection();
  };
  clashAgain = soon;
  clashXray = true;
  showSelection();
  soon();
}

/** Coat: the bodies (selected, or one clicked next) each get a coat, 1 mm at first, shown at once; its panel has the rest. */
function coatTool() {
  // an Alt-picked face's body (that face left out), else every selected body (a group's: its bodies); shared steps once
  const face = viewer.pickedFaceItems()[0];
  const doc = history.current;
  const owners = [...new Set((face ? [face.body] : contents(doc, selected)).map((id) => stepsOf(doc, id)))].filter((i) => i >= 0);
  if (!owners.length) {
    pending = { tool: 'shell', pick: (id) => (cancelPending(), (selected = [id]), showSelection(), coatTool()) };
    toolHint = 'Coat: click a body · [{cancel}] Abort';
    return render();
  }
  const pl = face && bodyPlace(face.body);
  const exclude = face ? [{ at: unplaced(pl!, face.point.toArray()), n: unplaced(pl!, face.n.toArray(), true) }] : [];
  if (face) viewer.dropPicked();
  const coats = owners.map((i, k) => ({ body: doc.bodies[i].id, feature: newId(), exclude: k ? [] : exclude }));
  commit(coats.reduce((d, c, k) => setIn(d, ['bodies', String(owners[k]), 'features'], [...d.bodies[owners[k]].features, { id: c.feature, type: 'coat' as const, thickness: len(1), corners: 'sharp' as const, exclude: c.exclude }]), doc));
  coatPanel(coats[0].body, coats[0].feature, true, coats.slice(1));
}

/** A coat's floating panel, live, one undo step: thickness, corners, the faces it leaves where they are. Esc: as before. `also`: more bodies' coats taking the same thickness and corners (then no faces or new body). */
function coatPanel(body: string, feature: string, isNew = false, also: { body: string; feature: string }[] = []) {
  /** The body it coats when it is a new body of its own, made here (reopened later: none). */
  let source: string | null = null;
  let linked = false;
  const find = (doc: Doc, feature: string) => {
    const i = doc.bodies.findIndex((b) => b.features.some((f) => f.id === feature)); // a linked copy: its source holds it
    const k = doc.bodies[i]?.features.findIndex((f) => f.id === feature) ?? -1;
    const f = doc.bodies[i]?.features[k];
    return f?.type === 'coat' ? { i, k, f } : null;
  };
  const now = () => find(history.current, feature);
  let changed = isNew;
  /** Its one undo step: made by the first change, replaced by the others. */
  const put = (next: Doc) => {
    if (changed) history.replace(next);
    else history.push(next);
    changed = true;
  };
  const set = (patch: Partial<CoatFeature>) => {
    let next = history.current;
    for (const t of [{ body, feature }, ...also]) {
      const c = find(next, t.feature);
      if (c) next = setIn(next, ['bodies', String(c.i), 'features', String(c.k)], { ...c.f, ...patch });
    }
    if (next === history.current) return;
    put(next);
    update();
  };
  const start = now();
  if (!start) return;
  const corners = Object.assign(document.createElement('select'), { title: 'Sharp: a box stays a box. Round: the same distance everywhere', onchange: () => (picking ? viewer.cancelFacePick() : 0, set({ corners: corners.value as CoatFeature['corners'] })) });
  corners.append(new Option('Sharp corners', 'sharp', false, start.f.corners === 'sharp'), new Option('Round corners', 'round', false, start.f.corners === 'round'));
  // moves the coat onto a new body (a skin around the body, which stays as it is) and back
  const toBody = (on: boolean) => {
    if (picking) viewer.cancelFacePick();
    const c = now();
    if (!c) return;
    const doc = history.current;
    const { skin: _, ...coat } = c.f;
    const made = on ? coatAsBody(setIn(doc, ['bodies', String(c.i), 'features'], doc.bodies[c.i].features.filter((f) => f.id !== feature)), c.i, coat, linked) : null;
    const back = () => {
      const i = doc.bodies.findIndex((b) => b.id === source);
      const d = setIn(doc, ['bodies', String(i), 'features'], [...doc.bodies[i].features, coat]);
      return { ...d, bodies: d.bodies.filter((b) => b.id !== body), joints: jointsWithout(d.joints, new Set([body])) };
    };
    const next = made ? made.doc : back();
    [source, body] = made ? [body, made.id] : [null, source!];
    link.style.display = made ? '' : 'none';
    shown(next);
  };
  const shown = (next: Doc) => {
    selected = [body];
    put(next);
    showSelection();
    update();
  };
  // the new body made again, linked or with its own steps
  const relink = (on: boolean) => {
    linked = on;
    if (picking) viewer.cancelFacePick();
    const c = now();
    if (!c || !source) return;
    const doc = history.current;
    const { skin: _, ...coat } = c.f;
    const rest = { ...doc, bodies: doc.bodies.filter((b) => b.id !== body), joints: jointsWithout(doc.joints, new Set([body])) };
    const made = coatAsBody(rest, rest.bodies.findIndex((b) => b.id === source), coat, on);
    body = made.id;
    shown(made.doc);
  };
  const asBody = checkbox('New body', start.f.skin ? 'This coat is a body of its own' : 'Make the coat a body of its own, hollow around this one, which stays as it is', !!start.f.skin, toBody);
  asBody.querySelector('input')!.disabled = !!start.f.skin;
  const link = checkbox('Linked', 'The new body is a linked copy: it shares the steps of this one, editing one edits both', false, relink);
  link.style.display = 'none';
  // while picking: no coat to see past (thickness 0 meanwhile; its card shows the real one), the real faces to click, nothing else changes until it ends
  let picking = false;
  const faceCount = (n: number) => `Select faces to exclude (${n})`;
  const facesButton = panelButton(faceCount(start.f.exclude.length), 'Show the body without its coat, then click faces that stay where they are (again: back)', () => (picking ? viewer.cancelFacePick() : void pickFaces()));
  const pickFaces = async () => {
    const c = now();
    if (!c) return;
    picking = true;
    facesButton.textContent = `Done with faces (${c.f.exclude.length})`;
    facesButton.title = 'Show the coat again';
    let chosen = c.f.exclude.flatMap((e) => ({ ...e, item: null as FaceItem | null }));
    put(setIn(history.current, ['bodies', String(c.i), 'features', String(c.k)], { ...c.f, thickness: len(0) })); // reopened: its own undo step, so Esc drops only this
    update();
    await kernel.idle();
    await new Promise(requestAnimationFrame);
    chosen = chosen.map((e) => ({ ...e, item: viewer.faceItemAt(body, e.at, e.n) }));
    const next = () => {
      viewer.markFaces(chosen.flatMap((e) => e.item ?? []));
      toolHint = 'Coat: click faces to exclude: they stay where they are · again: back · [{cancel}] shows the coat again';
      render();
      viewer.pickFace((face) => {
        if (!face) {
          picking = false;
          viewer.markFaces([]);
          facesButton.textContent = faceCount(chosen.length);
          facesButton.title = 'Show the body without its coat, then click faces that stay where they are (again: back)';
          toolHint = hint;
          set({ thickness: { e: panel.inputs[0].value || '0', u: history.current.units }, exclude: chosen.map(({ at, n }) => ({ at, n })) });
          return render();
        }
        const kind = face.item && (face.item.mesh.userData.exact as Exact | null | undefined)?.faces[face.item.index]?.kind;
        const curved = !!kind && kind !== 'plane';
        if (curved && (face.body === body || face.body === source)) notify('Coat: only flat faces can stay where they are, this one is curved');
        else if (face.body === body || face.body === source) {
          const pl = bodyPlace(body);
          const at = unplaced(pl, face.point.toArray());
          const n = unplaced(pl, face.normal.clone().negate().toArray(), true);
          const v = (q: Vec3) => new Vector3(...q);
          // the same face (a curved one: its normal differs from click to click), else the same plane
          const same = (e: { at: Vec3; n: Vec3; item: FaceItem | null }) => (e.item && face.item ? e.item.mesh === face.item.mesh && e.item.index === face.item.index : v(e.n).dot(v(n)) > 0.999 && Math.abs(v(at).sub(v(e.at)).dot(v(n))) <= 1e-3);
          chosen = chosen.some(same) ? chosen.filter((e) => !same(e)) : [...chosen, { at, n, item: face.item ?? null }];
          facesButton.textContent = `Done with faces (${chosen.length})`;
        }
        next();
      });
    };
    next();
  };
  const hint = `Coat${also.length ? ` ${also.length + 1} bodies` : ''}: how thick, live · sharp or round corners${also.length ? '' : ' · faces to exclude · new body: a skin around it'} · [{confirm}] Finalize · [{cancel}] Abort`;
  const panel = valuePanel(
    [{ label: 'Thickness', value: start.f.thickness.e, title: 'How much thicker, on all sides' }],
    ([t]) => picking || set({ thickness: { e: t, u: history.current.units } }),
    (ok) => {
      if (!ok && source) selected = [source]; // the new body goes with Esc
      if (ok || !changed) render();
      else undo();
    },
    hint,
    also.length ? [corners] : [corners, facesButton, asBody, link],
  );
}

/** Offset of the selected shapes of `sketch`: new outlines beside them (see `offsetTool`), the distance live. */
function offsetShapes(sketch: string) {
  const doc0 = history.current;
  const k = doc0.sketches.findIndex((s) => s.id === sketch);
  const shown = viewer.sketches.find((v) => v.id === sketch)!.shapes.filter((q) => shapeSel.includes(q.id));
  const sources = doc0.sketches[k].shapes.filter((q) => shapeSel.includes(q.id));
  const ids = sources.map(() => newId());
  // Round: every corner as far from the original's (outer ones grow, inner ones shrink); Sharp: corners as they were
  let round = true;
  type Shown = (typeof shown)[number];
  const cornered = (q: Profile, p: Shown, d: number): Profile => {
    if (!round || (q.kind !== 'rect' && q.kind !== 'ngon' && q.kind !== 'polygon')) return q;
    const rs = offsetRadii(p, d);
    if (q.kind === 'polygon' && q.pts.length !== rs.length) return q; // sides gone: corners no longer match
    const { rs: _, ...rest } = q;
    return rs.every((r) => r === rs[0]) ? { ...rest, r: len(rs[0] ?? 0) } : { ...rest, rs: rs.map((r) => len(r)) };
  };
  // a shape the offset turns wholly inside out is left out (null)
  const made = (d: number): (Profile | null)[] =>
    sources.map((q, n) => {
      const p = shown.find((x) => x.id === q.id)!;
      const s = shaped(q, p, ids[n], d);
      return s && cornered(s, p, d);
    });
  const shaped = (q: Profile, p: Shown, id: string, d: number): Profile | null => {
    // inside further than it holds: it vanishes (null)
    if (q.kind === 'rect' && p.kind === 'rect') return Math.min(p.w, p.h) + 2 * d > 0 ? { ...q, id, w: len(p.w + 2 * d), h: len(p.h + 2 * d) } : null;
    if (q.kind === 'circle' && p.kind === 'circle') return p.d + 2 * d > 0 ? { ...q, id, d: len(p.d + 2 * d) } : null;
    if (q.kind === 'ngon' && p.kind === 'ngon') return p.d + (2 * d) / Math.cos(Math.PI / p.sides) > 0 ? { ...q, id, d: len(p.d + (2 * d) / Math.cos(Math.PI / p.sides)) } : null;
    if ((q.kind === 'polygon' && p.kind === 'polygon') || (q.kind === 'line' && p.kind === 'line')) {
      const { pts, curves } = offsetPath(p, d);
      if (pts.length < (q.kind === 'polygon' ? 3 : 2)) return null;
      const { curves: _, ...rest } = q;
      return { ...rest, id, pts: roundPts(pts), ...(curves.some(Boolean) ? { curves: roundCurves(curves) } : {}) } as Profile;
    }
    return { ...q, id };
  };
  const hint = 'Offset: how far outside · type or scrub it; negative: inside, a line: to its left · [{confirm}] Finalize · [{cancel}] Abort';
  let last = 2;
  const apply = (d: number) => {
    last = d;
    const shapes = made(d);
    const kept = shapes.filter((x): x is Profile => !!x);
    const next = setIn(doc0, ['sketches', String(k), 'shapes'], [...doc0.sketches[k].shapes, ...kept]);
    if (history.current === doc0) history.push(next);
    else history.replace(next);
    const gone = shapes.length - kept.length;
    toolHint = gone ? `${gone === 1 ? 'A shape vanishes' : `${gone} shapes vanish`} this far inside: the offset is wider than ${gone === 1 ? 'it holds' : 'they hold'} · ${hint}` : hint;
    update();
  };
  shapeSel = ids;
  apply(2);
  const corners = Object.assign(document.createElement('span'), { className: 'segmented' });
  for (const [on, label, title] of [[true, 'Round', 'Round: every corner as far away as the sides, outer corners rounded'], [false, 'Sharp', 'Sharp: corners as they were, a box stays a box']] as const) {
    const b = Object.assign(document.createElement('button'), { textContent: label, title, className: round === on ? 'on' : '' });
    b.onclick = () => ((round = on), [...corners.children].forEach((x) => x.classList.toggle('on', x === b)), apply(last));
    corners.append(b);
  }
  valuePanel([{ label: 'Offset', value: fmt(2 / UNITS[doc0.units]) }], ([t]) => apply(length(t) ?? 0), (ok) => (ok ? render() : undo()), hint, [corners]);
}

/**
 * Finger joint: bodies that overlap or touch (selected, or clicked next; Shift-click more, Enter) cut each other into
 * interlocking fingers across each overlap's longest side, for gluing sheets; then its panel (see `fingersPanel`).
 * More (a whole box): every pair that meets gets one, the earlier selected keeping the end fingers; the panel sets them all.
 */
function fingerJoint() {
  const doc = history.current;
  const ids = selected.filter((id) => doc.bodies.some((b) => b.id === id));
  if (ids.length < 2) {
    const picked: string[] = ids.slice(0, 1);
    const run = () => (cancelPending(), fingerJoint());
    pending = {
      tool: 'boolean',
      pick(id, how) {
        picked.splice(0, picked.length, ...(picked.includes(id) ? picked.filter((x) => x !== id) : [...picked, id]));
        selected = [...picked];
        showSelection();
        if (picked.length >= 2 && !how) run();
      },
      apply: () => picked.length >= 2 && run(),
    };
    toolHint = 'Finger joint: click the two bodies that overlap or touch · [{add}]-click more (a whole box) · [{confirm}] Finalize · [{cancel}] Abort';
    return render();
  }
  // a pair joined already keeps its joint (the step of its first body), the panel sets it again: never two joints on one pair
  const joint = (a: string, b: string) =>
    ([[a, b], [b, a]] as const).flatMap(([x, y]) => (doc.bodies.find((q) => q.id === x)?.features.filter((f) => f.type === 'fingers' && f.body === y && f.first) ?? []).map((f) => [x, f.id] as [string, string]))[0];
  const all = ids.flatMap((a, i) => ids.slice(i + 1).map((b) => [a, b] as const));
  const kept = all.map(([a, b]) => joint(a, b)).filter((j): j is [string, string] => !!j);
  const pairs = all.filter(([a, b]) => !joint(a, b)).map(([a, b]) => [a, b, fingerPair(a, b)] as const);
  const made = pairs.filter((p): p is readonly [string, string, [number, number]] => typeof p[2] !== 'string');
  if (!made.length && !kept.length) return fail(ids.length === 2 ? (pairs[0][2] as string) : `Finger joint: none of the ${ids.length} bodies meet another. Move them onto or into each other`);
  const step = (body: string, first: boolean, count: number): Feature => ({ id: newId(), type: 'fingers', body, count: ex(String(count)), width: len(0), from: null, first, clearance: len(0) });
  // the longest joint's count sets the finger size for all
  const [n, longest] = made.reduce((best, p) => (p[2][1] > best[1] ? p[2] : best), [7, 0]);
  const added = new Map<string, Feature[]>();
  for (const [a, b, [, span]] of made) {
    const count = fingersScaled(n, span, longest);
    added.set(a, [...(added.get(a) ?? []), step(b, true, count)]);
    added.set(b, [...(added.get(b) ?? []), step(a, false, count)]);
  }
  if (made.length) commit({ ...doc, bodies: doc.bodies.map((x) => (added.has(x.id) ? { ...x, features: [...x.features, ...added.get(x.id)!] } : x)) });
  // each joint by its first body's step (new or kept)
  const steps = [...made.map(([a, b]) => [a, added.get(a)!.find((f) => f.type === 'fingers' && f.body === b)!.id] as [string, string]), ...kept];
  fingersPanel(...steps[0], made.length > 0, steps.slice(1));
}

/** Finger joint between bodies `a` and `b`: the number of fingers to start with and the overlap's longest side, or why they cannot have one. */
function fingerPair(a: string, b: string): [number, number] | string {
  const doc = history.current;
  // in the first one's coordinates, as the kernel cuts them: plates turned together (a slant) measure true
  const [boxA, boxB] = [viewer.boxIn(a, a), viewer.boxIn(b, a)];
  if (!boxA || !boxB) return [7, 0];
  const meet = boxA.clone().intersect(boxB);
  const sides: number[] = meet.isEmpty() ? [] : meet.getSize(new Vector3()).toArray();
  const flat = sides.filter((x) => x <= 1e-3).length;
  const names = `${doc.bodies.find((x) => x.id === a)?.name} and ${doc.bodies.find((x) => x.id === b)?.name}`;
  if (!sides.length) return `Finger joint: ${names} do not touch. Move one onto or into the other`;
  if (flat > 2) return `Finger joint: ${names} meet only at a corner. Put one onto or into the other`;
  // only touching: they must stand square to each other (each one's axes along the other's)
  const turn = new Matrix4().extractRotation((bodyPlaces.get(a) ?? new Matrix4()).clone().invert().multiply(bodyPlaces.get(b) ?? new Matrix4())).elements;
  if (flat && turn.some((x) => Math.abs(x) > 1e-6 && Math.abs(Math.abs(x) - 1) > 1e-6)) return `Finger joint: ${names} only touch and stand slanted to each other. Turn them square, or move one into the other`;
  // the material: the thinner one along the meeting's short side (it may only touch or partly reach in)
  const k = sides.indexOf(Math.min(...sides));
  const long = Math.max(...sides);
  return [fingersFor(long, Math.min(boxA.getSize(new Vector3()).getComponent(k), boxB.getSize(new Vector3()).getComponent(k))), long];
}

/**
 * A finger joint's panel, on the step that holds its values for both bodies (the first's; `id` of either leads there):
 * Fingers (1 or more, equal ones) or Finger length (above 0: exactly that long, from the overlap's low end or From a
 * point clicked, both ways; the count then empties); each shows what the other makes. Live; `fresh`: Esc leaves
 * nothing, else Esc puts it back. `more`: other joints ([body, step id]) set to the same values (no From point then),
 * the count the longest joint's (shorter ones get fewer, as long).
 */
function fingersPanel(body: string, id: string, fresh = false, more: [string, string][] = []) {
  const doc0 = history.current;
  // each joint: the first's step holds the values, and its overlap's longest side (mm)
  const joints = [[body, id] as [string, string], ...more].flatMap(([body, id]) => {
    const mine = doc0.bodies.find((b) => b.id === body)?.features.find((f) => f.id === id);
    if (mine?.type !== 'fingers') return [];
    const [owner, partner] = mine.first ? [body, mine.body] : [mine.body, body];
    const i = doc0.bodies.findIndex((b) => b.id === owner);
    const j = doc0.bodies[i]?.features.findIndex((f) => f.type === 'fingers' && f.body === partner && f.first) ?? -1;
    const [a, b] = [viewer.measure(owner)?.box, viewer.measure(partner)?.box];
    const o = a && b && a.clone().intersect(b);
    const span = o && !o.isEmpty() ? Math.max(...o.getSize(new Vector3()).toArray()) : 0;
    return j < 0 ? [] : [{ path: ['bodies', String(i), 'features', String(j)], span }];
  });
  if (!joints.length) return;
  const path = joints[0].path;
  const now = () => getIn(history.current, path) as FingersFeature;
  const u = doc0.units;
  const change = (next: Doc) => {
    if (fresh || history.current !== doc0) history.replace(next);
    else history.push(next);
    update();
  };
  /** `doc` with `key` of every joint set to `value`. */
  const setAll = (doc: Doc, key: string, value: unknown) => joints.reduce((d, j) => setIn(d, [...j.path, key], value), doc);
  // the count is the longest joint's: shorter ones get fewer, as long (`fingersScaled`)
  const spans = joints.map((j) => j.span);
  const longest = Math.max(...spans);
  const countAll = (doc: Doc, n: number) => joints.reduce((d, j, i) => setIn(d, [...j.path, 'count'], ex(String(fingersScaled(n, spans[i], longest)))), doc);
  // what a count makes (the longest joint's fingers)
  const lengthOf = (n: number) => fmt(longest / Math.max(1, n) / UNITS[u]);
  const f0 = now();
  const byLength = (length(f0.width.e) ?? 0) > 0;
  // shown when every joint has what the longest one's count gives it
  const lead = (getIn(doc0, joints[spans.indexOf(longest)].path) as FingersFeature).count.e;
  const count = joints.length === 1 || joints.every((j, i) => (getIn(doc0, j.path) as FingersFeature).count.e === String(fingersScaled(Number(lead), spans[i], longest))) ? lead : '';
  let last = [byLength ? '' : count, byLength ? f0.width.e : count && lengthOf(Number(count) || 1), f0.clearance?.e ?? '0'];
  const write = () => {
    const [n, w, c] = panel.inputs;
    if ((length(c.value || '0') ?? 0) < 0) c.value = '0';
    if (c.value !== last[2]) change(setAll(history.current, 'clearance', { e: c.value || '0', u }));
    // never below 1 finger or a length of 0
    if (n.value !== '' && Number(n.value) < 1) n.value = '1';
    if ((length(w.value || '0') ?? 0) < 0) w.value = '0';
    if (w.value !== last[1] && (length(w.value || '0') ?? 0) > 0) {
      // a length counts: the count empties
      n.value = '';
      change(setAll(history.current, 'width', { e: w.value, u }));
    } else if (n.value !== last[0] && n.value !== '') {
      // a count: the length shows what it makes
      w.value = lengthOf(Number(n.value));
      change(setAll(countAll(history.current, Number(n.value)), 'width', len(0)));
    }
    last = [n.value, w.value, c.value];
  };
  const fromButton = panelButton('From point', 'Fingers of the length set count from a point clicked, both ways (else from the overlap\'s low end)', () => {
    viewer.aiming = (a) => tips.cursorTip(a ? `${a.what}\nThe fingers count from here` : null);
    viewer.pickFace((p) => {
      viewer.aiming = null;
      viewer.aimAt(null);
      tips.cursorTip(null);
      if (p?.snap) change(setIn(history.current, [...path, 'from'], p.snap.toArray()));
      status();
    }, true);
  });
  const clearFrom = panelButton('×', 'Count from the overlap\'s low end again', () => (change(setIn(history.current, [...path, 'from'], null)), status()));
  const status = () => {
    const from = now().from;
    fromButton.textContent = from ? 'From: point' : 'From point';
    clearFrom.hidden = !from;
    viewer.showMeasureLine(from && new Vector3(...from));
  };
  const panel = valuePanel(
    [
      { label: 'Fingers', value: last[0], raw: true, int: true, title: 'Fingers: how many, all as long, across the overlap' },
      { label: 'Finger length', value: last[1], title: 'Finger length: each exactly this long, from the low end (or From a point), the rest at the end(s)' },
      { label: 'Clearance', value: last[2], title: 'Clearance: the gap between mating fingers, half taken from each side' },
    ],
    write,
    (ok) => {
      viewer.showMeasureLine(null);
      if (ok || !(fresh || history.current !== doc0)) render();
      else undo();
    },
    `Finger joint${more.length ? `, all ${joints.length}` : ''}: how many fingers · or a finger length (exact; the count empties) · the clearance between fingers${more.length ? '' : ' · From point: the fingers count from there'} · [{confirm}] keeps ${more.length ? 'them' : 'it'} · [{cancel}] Abort`,
    more.length ? [] : [fromButton, clearFrom],
  );
  status();
}

/**
 * Measure: each point clicked is measured from the one before (along X / Y / Z, and straight; the first on an edge:
 * that edge's length), an orange line between them; Alt-click marks an edge (its length) or a face (its area; flat:
 * its sides too), Shift Alt adds or drops more of that kind (their total). Hovering marks what a click takes. The
 * values in a panel at the top of the view; a click on one copies it. Goes on until Esc.
 */
/**
 * Distance measure. With `use` another tool or field waits for it: a click on a length measured hands it over (mm) and ends this tool.
 */
/** A body that is a mesh: its triangles are all there is. */
const meshOnly = (body: string) => !!history.current.bodies.find((b) => b.id === body)?.features.some((f) => f.type === 'mesh');

function measureTool(use?: (mm: number) => void, done?: () => void) {
  // Every value here comes from the real solid (`kernel.measure`, see MeasureAsk) as soon as it answers: anything new this tool measures has to as well. Only what no solid has shows with ~.
  const u = history.current.units;
  let last: { at: Vector3; about: boolean } | null = null;
  let edges: [Vector3, Vector3][][] = [];
  let faces: FaceItem[] = [];
  const box = Object.assign(document.createElement('div'), { className: 'axis-move cut-panel measure' });
  box.onmousedown = (e) => e.preventDefault(); // the field waiting for the value keeps the focus
  // each value's button by its label, and the line in the view it belongs to: hovering either lights both
  const buttons = new Map<string, HTMLButtonElement>();
  const light = (key: string | null) => {
    viewer.lightMeasureLeg(key);
    for (const [k, b] of buttons) b.classList.toggle('lit', k === key);
  };
  // [label, mm (an area: mm², a volume: mm³), an area (true) or volume (3)?, about only?]
  const show = (items: [string, number, (boolean | 3)?, boolean?][], note = '') => {
    buttons.clear();
    box.replaceChildren(
      ...(note ? [Object.assign(document.createElement('span'), { className: 'hint', textContent: withKeys(note) })] : []),
      ...items.map(([label, mm, area, about]) => {
        const power = area === 3 ? 3 : area ? 2 : 1;
        const [name, size] = power === 1 ? [u, UNITS[u]] : UP[u];
        const text = `${fmt(+(mm / size ** power).toFixed(4))} ${name}${['', '', '²', '³'][power]}`;
        const shownText = `${about ? '~' : ''}${text}`;
        const shown = axisHtml(`${label} ${shownText}`);
        // waiting field: the value goes straight in; else copied: the button says so for a moment (the panel's last row shows the tool's hint)
        const b = use && !area
          ? panelButton('', `Use ${text}: it goes in the field`, () => (close(), use(mm)))
          : panelButton('', 'Copy', () => void navigator.clipboard.writeText(text).then(() => ((b.textContent = 'Copied ✓'), setTimeout(() => (b.innerHTML = shown), 1000))));
        b.innerHTML = shown;
        b.onmouseenter = () => light(label);
        b.onmouseleave = () => light(null);
        buttons.set(label, b);
        return b;
      }),
    );
    showNote(); // the hint row back
  };
  // at the top of the view, under the panel of what waits for it
  const place = () => {
    atTop(box);
    const waiting = [...document.querySelectorAll('.axis-move:not(.measure)')].at(-1);
    if (use && waiting) box.style.top = `${waiting.getBoundingClientRect().bottom + 6}px`;
  };
  // what the solids answered, by part
  const edgeLengths = new Map<[Vector3, Vector3][], number>();
  const edgeRefs = new Map<[Vector3, Vector3][], PartRef[]>();
  const faceAreas = new Map<string, number>();
  const faceSides = new Map<string, [number, number]>();
  const faceKey = (f: FaceItem) => `${f.body} ${f.index}`;
  const long = (segs: [Vector3, Vector3][]) => edgeLengths.get(segs) ?? segs.reduce((n, [a, b]) => n + a.distanceTo(b), 0);
  const showParts = () => {
    if (edges.length) {
      const about = edges.some((e) => !edgeLengths.has(e));
      if (edges.length > 1) return show([[`${edges.length} edges`, edges.reduce((n, e) => n + long(e), 0), false, about]]);
      // a round edge: its Ø and circumference
      const round = viewer.edgeDiameter(edges[0], edgeRefs.get(edges[0]) ?? []);
      return show(round ? [['Ø', round.d, false, !round.exact], [Math.abs(long(edges[0]) - Math.PI * round.d) < 1e-3 ? 'Circumference' : 'Arc', long(edges[0]), false, about]] : [['Edge', long(edges[0]), false, about]]);
    }
    const area = (f: FaceItem) => faceAreas.get(faceKey(f)) ?? viewer.faceSize(f).area;
    const about = faces.some((f) => !faceAreas.has(faceKey(f)) && !meshOnly(f.body));
    if (faces.length > 1) return show([[`${faces.length} faces`, faces.reduce((n, f) => n + area(f), 0), true, about]]);
    const sides = faceSides.get(faceKey(faces[0])) ?? viewer.faceSize(faces[0]).sides;
    show([['Area', area(faces[0]), true, about], ...(sides ? ([['L', sides[0], false, about], ['B', sides[1], false, about]] as [string, number, boolean, boolean][]) : [])]);
  };
  /** Asks the solid for a part just picked (an edge of several pieces, as a whole circle: each), then shows the true values. */
  const askEdge = async (segs: [Vector3, Vector3][], refs: PartRef[] = []) => {
    if (!refs.length) return;
    // the lengths the kernel sent with the mesh; else asked
    const known = refs.map((r) => viewer.edgeLength(r.body, r.edge!));
    if (known.every((v) => v !== null)) return void edgeLengths.set(segs, known.reduce((n, v) => n + v!, 0));
    const lengths = await kernel.measure(refs.map((r) => ({ of: 'edge' as const, body: r.body, edge: r.edge! })));
    const length = lengths.every((v) => typeof v === 'number') ? (lengths as number[]).reduce((n, v) => n + v, 0) : null;
    const mesh = segs.reduce((n, [a, b]) => n + a.distanceTo(b), 0);
    if (length !== null && Math.abs(length - mesh) < 1 + mesh * 0.05) edgeLengths.set(segs, length);
    else if (meshOnly(refs[0].body)) edgeLengths.set(segs, mesh);
  };
  const askFace = async (f: FaceItem) => {
    const mesh = viewer.faceSize(f);
    if (mesh.areaExact) faceAreas.set(faceKey(f), mesh.area); // the kernel's, with the mesh
    const asks: MeasureAsk[] = [{ of: 'face', body: f.body, face: f.index }];
    if (mesh.sides) asks.push({ of: 'sides', body: f.body, face: f.index, u: viewer.dirToBody(f.body, mesh.x!).toArray(), n: viewer.dirToBody(f.body, mesh.n!).toArray() });
    const [area, sides] = await kernel.measure(asks);
    if (typeof area === 'number') faceAreas.set(faceKey(f), area);
    if (Array.isArray(sides)) faceSides.set(faceKey(f), [sides[0], sides[1]]);
  };
  const refreshParts = () => box.isConnected && (edges.length || faces.length) && (showParts(), place());
  // Esc ends this only, not what waits for it; so does its own key, outside a field
  const keys = (e: KeyboardEvent) => {
    if (editingText()) return; // keys typed into a text area are its own
    if (!pressed(e, 'cancel') && (!pressed(e, 'measureValue') || e.target instanceof HTMLInputElement)) return;
    e.stopImmediatePropagation();
    e.preventDefault();
    close();
  };
  addEventListener('keydown', keys, { capture: true });
  // the measurement's lines in the view: hovered as its buttons are, a press does what its button does
  const legAt = (e: PointerEvent) => {
    const k = e.target instanceof HTMLCanvasElement && viewer.el.contains(e.target) && !e.altKey && !e.shiftKey ? viewer.measureLegAt(e) : null;
    if (!k) return null;
    // a corner, a middle or a centre there is the next point, as usual
    const what = viewer.aimAt(e)?.what;
    return what && !what.startsWith('on ') ? null : k;
  };
  let onLeg: string | null = null;
  const legHover = (e: PointerEvent) => {
    const k = e.buttons ? null : legAt(e);
    if (k !== onLeg) {
      light((onLeg = k));
      (e.target as HTMLElement).style.cursor = k ? 'pointer' : '';
      if (!k) tips.cursorTip(null);
    }
    if (!k) return;
    e.stopPropagation(); // what a click takes is not marked meanwhile
    viewer.aimAt(null);
    tips.cursorTip(`${use ? 'Use' : 'Copy'} ${k}`);
  };
  const legPress = (e: PointerEvent) => {
    const k = e.button === 0 ? legAt(e) : null;
    if (!k) return;
    e.stopPropagation();
    e.preventDefault();
    addEventListener('pointerup', (u) => u.stopPropagation(), { capture: true, once: true });
    buttons.get(k)?.click();
  };
  addEventListener('pointermove', legHover, { capture: true });
  addEventListener('pointerdown', legPress, { capture: true });
  const hintBefore = toolHint;
  const close = () => {
    if (!box.isConnected) return; // ending the pick comes back here
    box.remove();
    removeEventListener('keydown', keys, { capture: true });
    removeEventListener('pointermove', legHover, { capture: true });
    removeEventListener('pointerdown', legPress, { capture: true });
    viewer.el.querySelector('canvas')!.style.cursor = '';
    viewer.cancelFacePick();
    viewer.aiming = null;
    viewer.aimAt(null);
    tips.cursorTip(null);
    viewer.showMeasureLine(null);
    viewer.showMeasured([], []);
    toolHint = use ? hintBefore : null;
    done?.();
    render();
  };
  const pick = () =>
    viewer.pickFace(
      (face) => {
        if (!face) return close();
        const part = face.part;
        if (part) {
          // a part marked: the points start over; Shift adds (or drops) one of the same kind
          [last, faces] = [null, 'edge' in part ? [] : faces];
          if ('edge' in part) {
            edgeRefs.set(part.edge, part.refs ?? []);
            const same = (x: [Vector3, Vector3][]) => x.length === part.edge.length && x[0][0].distanceTo(part.edge[0][0]) < 1e-6;
            edges = !face.adds ? [part.edge] : edges.some(same) ? edges.filter((x) => !same(x)) : [...edges, part.edge];
          } else {
            const same = (f: FaceItem) => f.mesh === part.face.mesh && f.index === part.face.index;
            edges = [];
            faces = !face.adds ? [part.face] : faces.some(same) ? faces.filter((f) => !same(f)) : [...faces, part.face];
          }
          viewer.showMeasureLine(null);
          viewer.showMeasured(edges, faces);
          if (edges.length || faces.length) showParts();
          else show([], 'Click a point, or {parts}-click an edge or face');
          // one edge for a waiting field: no doubt what goes in
          if (use && 'edge' in part && edges.length === 1)
            return void askEdge(part.edge, part.refs).then(() => {
              if (!edgeLengths.has(part.edge)) notify(`The edge's length from its mesh, about ${toolHost.lengthText(long(edges[0]))}`); // not silently
              close();
              use(long(edges[0]));
            });
          void ('edge' in part ? askEdge(part.edge, part.refs) : askFace(part.face)).then(refreshParts);
        } else if (face.snap) {
          const point = { at: face.snap, about: !!face.about };
          const from = last;
          if (edges.length || faces.length) [edges, faces] = [[], []], viewer.showMeasured([], []);
          if (from) {
            const d = point.at.clone().sub(from.at);
            const values: Record<string, number> = { X: Math.abs(d.x), Y: Math.abs(d.y), Z: Math.abs(d.z), L: d.length() };
            const keys = viewer.showMeasureLine(from.at, point.at)!;
            // apart along one axis only, for a waiting field: that goes in
            if (use && keys.length === 1) return close(), use(values[keys[0]]);
            show(keys.map((k) => [k, values[k], false, point.about || from.about]));
          } else if (use && face.edge && /^(on edge|\d+\/\d+)$/.test(face.what ?? '')) {
            // a click on an edge (along it or at a split point, not a corner), for a waiting field: its length goes in
            const ref = face.edge.ref;
            const mesh = face.edge.length;
            const known = ref && viewer.edgeLength(ref.body, ref.edge!);
            return void (known != null ? Promise.resolve([known]) : ref ? kernel.measure([{ of: 'edge', body: ref.body, edge: ref.edge! }]) : Promise.resolve([undefined])).then(([length]) => {
              if (typeof length !== 'number') notify(`The edge's length from its mesh, about ${toolHost.lengthText(mesh)}`); // not silently
              close();
              use(typeof length === 'number' ? length : mesh);
            });
          } else {
            viewer.showMeasureLine(point.at);
            show(face.edge ? [['Edge', face.edge.length, false, true]] : [], 'Click the next point');
            const ref = face.edge?.ref;
            if (ref)
              void kernel.measure([{ of: 'edge', body: ref.body, edge: ref.edge! }]).then(([length]) => {
                if (typeof length === 'number' && box.isConnected && last === point) (show([['Edge', length]], 'Click the next point'), place());
              });
          }
          last = point;
        }
        place();
        pick();
      },
      true,
      false,
      'alt',
    );
  toolHint = `Distance measure: click points (each from the one before) · [{parts}]-click an edge or face, [{add}] [{parts}] adds more (their total) · ${use ? 'click a value or its line in the view: it goes in, back to where you were' : 'click a value or its line in the view: copy'} · [{cancel}] ${use ? 'goes back' : 'stops'}`;
  viewer.aiming = (a) => tips.cursorTip(a?.what ?? null);
  // what was selected first is measured at once: Alt-picked edges or faces, a sketch's selected shapes, bodies
  const first = () => {
    const doc = history.current;
    const [parts, picked] = [viewer.pickedEdgeParts(), viewer.pickedFaceItems()];
    if (parts.length || picked.length) {
      viewer.dropPicked();
      [edges, faces] = [parts.map((x) => x.segs), parts.length ? [] : picked];
      for (const x of parts) edgeRefs.set(x.segs, x.refs);
      viewer.showMeasured(edges, faces);
      showParts();
      void Promise.all([...parts.map((x) => askEdge(x.segs, x.refs)), ...faces.map(askFace)]).then(refreshParts);
      return true;
    }
    const sk = viewer.sketches.find((v) => v.id === activeSketch());
    const shapes = sk?.shapes.filter((q) => shapeSel.includes(q.id)) ?? [];
    if (shapes.length === 1 && shapes[0].kind === 'circle') return show([['Ø', shapes[0].d], ['Circumference', Math.PI * shapes[0].d]]), true;
    const sides: [string, number][] = shapes.length === 1 && shapes[0].kind === 'rect' ? [['L', shapes[0].w], ['W', shapes[0].h]] : [];
    if (shapes.length) return show([...sides, [shapes.length > 1 ? `${shapes.length} outlines` : shapes[0].kind === 'line' ? 'Length' : 'Perimeter', shapes.reduce((n, q) => n + outlineLength(q), 0)]]), true;
    const bodies = contents(doc, selected).flatMap((id) => (doc.bodies.some((b) => b.id === id) && viewer.measure(id)) || []);
    if (!bodies.length) return false;
    const all = bodies.reduce((b, m) => b.union(m.box), new Box3());
    const size = all.getSize(new Vector3());
    const about = bodies.some((m) => !m.boxExact);
    show([['L', size.x, false, about], ['W', size.y, false, about], ['H', size.z, false, about], ['Volume', bodies.reduce((n, m) => n + m.volume, 0), 3, bodies.some((m) => !m.exact)]]);
    return true;
  };
  if (use || !first()) show([], 'Click a point, or {parts}-click an edge or face');
  document.body.append(box);
  place();
  render();
  pick();
}

/** What a click on a work plane's first pick makes, by what it lands on. */
const planeAim = (what: string) => (what === 'on face' || what === 'on work plane' ? 'a plane on this face' : what === 'on picture' ? 'a plane on this picture' : alongEdge(what) ? 'a plane along this edge (a straight one)' : 'a plane through this point and two more');

/**
 * Work plane: the first thing picked sets how it is made (selected before, or clicked after; hovering marks the snap
 * a click takes): a face (Alt-picked, or clicked inside it): on it; a straight edge: along it, then a point it passes
 * through or a turn around it; a point (a corner, an edge's middle, a sketch point …): through it and two more; a
 * work plane or picture: on it; a sketch selected: on its plane; empty space: the base plane facing you. Then its panel (see `planePanel`).
 */
function planeTool() {
  const sketch = viewer.sketches.find((v) => v.id === activeSketch());
  if (sketch) return newPlane(sketch.frame, 'face', sketchHull(sketch));
  const [edge, face] = [viewer.pickedEdgeLine(), viewer.pickedFaceItems()[0]];
  if (edge || face) viewer.dropPicked();
  if (edge) return edgePlane(edge.at, edge.to);
  if (face) return facePlane(face);
  toolHint = 'Work plane: click a face (on it), a straight edge (along it) or a point (through it and two more) · empty space: the base plane facing you · or select a sketch, or [{parts}]-click a face or edge first · [{cancel}] Abort';
  viewer.aiming = (a) => tips.cursorTip(a ? `${a.what}\n${planeAim(a.what)}` : null);
  render();
  viewer.pickFace((p) => {
    [viewer.aiming, toolHint] = [null, null];
    viewer.aimAt(null);
    tips.cursorTip(null);
    if (!p) return render();
    if (p.plane) return onPlane(p.plane);
    if (p.what && alongEdge(p.what) && p.line) return edgePlane(p.line.at, p.line.to);
    if (p.what === 'on face' && p.item) return facePlane(p.item);
    if (p.snap) return pointsPlane(p.snap);
    // empty space: the base plane square to the axis looked along most, facing you
    const look = viewer.looking();
    const k = [0, 1, 2].reduce((best, c) => (Math.abs(look.getComponent(c)) > Math.abs(look.getComponent(best)) ? c : best), 0);
    const n = new Vector3().setComponent(k, -Math.sign(look.getComponent(k)) || 1);
    newPlane(frameOn(new Vector3(), n), 'face', []);
  }, true, false, 'lit', true);
}

/** A work plane on another one or on a picture: its frame as it lies now, covering its rectangle. */
function onPlane(id: string) {
  const im = viewer.images.find((x) => x.id === id);
  const w = im ? { frame: im.frame, rect: [-im.w / 2, -im.h / 2, im.w / 2, im.h / 2] } : viewer.workPlanes.find((x) => x.id === id);
  if (!w) return;
  const [u0, v0, u1, v1] = w.rect;
  newPlane({ ...w.frame }, 'face', [toWorld(w.frame, u0, v0), toWorld(w.frame, u1, v1)]);
}

/** A frame at `o` with normal `n`, its x level (square to Z; looking along Z: X). */
function frameOn(o: Vector3, n: Vector3, x = new Vector3(0, 0, 1).cross(n)): Frame {
  if (x.lengthSq() < 1e-6) x.set(1, 0, 0);
  // float noise rounded off (a face's centre of mass, a mesh's single precision): drawn on it, a shape lies flush with the faces it was taken from
  const round = (v: Vector3, k: number) => v.set(...(v.toArray().map((c) => Math.round(c * k) / k) as V3));
  const [dir, up] = [round(x.clone().normalize(), 1e9).normalize(), round(n.clone().normalize(), 1e9).normalize()];
  return { o: round(o.clone(), 1e6).toArray(), x: dir.toArray(), y: up.clone().cross(dir).toArray(), n: up.toArray() };
}

/** The corners of a sketch's shapes' boxes (world): what a plane on it covers. */
function sketchHull(s: { frame: Frame; shapes: DrawnProfile[] }): V3[] {
  return s.shapes.flatMap((q) => {
    const [u0, v0, u1, v1] = bounds(q);
    return [toWorld(s.frame, u0, v0), toWorld(s.frame, u1, v1)];
  });
}

/**
 * A work plane's rectangle in its own coordinates (u0, v0, u1, v1): around `pts` (world, laid onto it), each side a
 * tenth of its length out, at least `margin` mm (not the document's unit: switching it leaves the plane as it is); `fixed` (its sides dragged): that `rect`, grown to keep the
 * `keep` points on it; neither: a square `half` mm out from its origin.
 */
function planeRect(f: Frame, pts: V3[], fixed: { rect: [number, number, number, number]; keep: V3[] } | null = null, margin = 5, half = 60): [number, number, number, number] {
  const box = (q: V3[]) => {
    const [us, vs] = [q.map((p) => dot(sub(p, f.o), f.x)), q.map((p) => dot(sub(p, f.o), f.y))];
    return [Math.min(...us), Math.max(...us), Math.min(...vs), Math.max(...vs)];
  };
  if (fixed) {
    const [k0, k1, l0, l1] = box(fixed.keep);
    const r = fixed.rect;
    return [Math.min(r[0], k0), Math.min(r[1], l0), Math.max(r[2], k1), Math.max(r[3], l1)];
  }
  if (!pts.length) return [-half, -half, half, half];
  const [u0, u1, v0, v1] = box(pts);
  const out = (lo: number, hi: number) => Math.max(0.1 * (hi - lo), margin);
  return [u0 - out(u0, u1), v0 - out(v0, v1), u1 + out(u0, u1), v1 + out(v0, v1)];
}

/** A work plane on a face: its middle, its x along the face's long side, covering the face (curved: where clicked, covering nothing). */
function facePlane(f: FaceItem) {
  const { corners, x } = viewer.faceSize(f);
  const n = f.n.clone().normalize();
  if (!corners) return newPlane(frameOn(f.point, n), 'face', []);
  newPlane(frameOn(viewer.faceCentre(f), n, x!.clone()), 'face', corners.map((c) => c.toArray()));
}

/** A work plane along an edge from `at` to `to`, facing up as far as it can (a vertical edge: the front), turning around it. */
function edgePlane(at: Vector3, to: Vector3) {
  const x = to.clone().sub(at).normalize();
  const up = Math.abs(x.z) < 0.9 ? new Vector3(0, 0, 1) : new Vector3(0, -1, 0);
  const n = up.addScaledVector(x, -up.dot(x)).normalize();
  newPlane(frameOn(at, n, x), 'edge', [at.toArray(), to.toArray()], { at: at.toArray(), dir: x.toArray() });
}

/** A work plane through point `p` (facing you so far), two more to click. */
function pointsPlane(p: Vector3) {
  newPlane(frameOn(p, viewer.looking().negate()), 'points', [], null, [p]);
}

/** A new work plane on `base` (world; `axis`: what it turns around), selected, its panel open. */
function newPlane(base: Frame, mode: WorkPlane['mode'], hull: V3[], axis: WorkPlane['axis'] = null, points: Vector3[] = []) {
  const doc = history.current;
  const plane: WorkPlane = { id: newId(), name: `Plane ${doc.planes.length + 1}`, ...base, offset: len(0), turn: ex('0'), axis, points: points.map((p) => p.toArray().map((v) => len(v)) as [Expr, Expr, Expr]), mode, hull, rect: null, visible: true };
  selected = [plane.id];
  commit({ ...doc, planes: [...doc.planes, plane] });
  planePanel(plane.id, true);
}

/**
 * A work plane's panel: how it is made (Face · Edge + point · 3 points; switching picks that anew), Offset (T: a
 * point's distance), Turn ° once it has an axis (on a face: Set axis; along an edge: the edge, until a point is
 * clicked), and the points it passes through (along an edge: one, a new one replaces it; 3 points: a fourth drops the
 * first), picked right away where the mode takes them. Live; `fresh`: Esc leaves nothing, else Esc puts it back.
 */
function planePanel(id: string, fresh = false) {
  const doc0 = history.current;
  const i = doc0.planes.findIndex((w) => w.id === id);
  const w = doc0.planes[i];
  if (!w) return;
  const u = doc0.units;
  const at = (key: keyof WorkPlane) => ['planes', String(i), key];
  const change = (next: Doc) => {
    if (fresh || history.current !== doc0) history.replace(next);
    else history.push(next);
    update();
  };
  const now = () => history.current.planes[i];
  const setPlane = (next: Partial<WorkPlane>) => change(setIn(history.current, ['planes', String(i)], { ...now(), ...next }));
  const hint = `Work plane: its offset ({toObject}: a point's distance, type on, e.g. /2 for halfway) · the mode above picks it anew · [{confirm}] Finalize · [{cancel}] Abort`;
  // one pick at a time: `take` gets each click (true: picking goes on); the snap a click takes shows while hovering (`lit`: a face or edge lit whole)
  let picking: string | null = null;
  const pick = (what: string, tip: string, take: (p: PickedFace) => boolean, lit = false) => {
    angles.disarm();
    viewer.cancelFacePick();
    picking = what;
    toolHint = `Work plane: ${tip} · [{cancel}] stops`;
    viewer.aiming = (a) => tips.cursorTip(a ? `${a.what}\n${tip}` : null);
    status();
    const next = () =>
      viewer.pickFace((p) => {
        if (picking !== what) return;
        if (p && take(p)) return status(), next();
        [picking, viewer.aiming, toolHint] = [null, null, hint];
        viewer.aimAt(null);
        tips.cursorTip(null);
        status();
      }, true, false, lit ? 'lit' : null);
    next();
  };
  const point = (p: Vector3) => p.toArray().map((v) => len(v)) as [Expr, Expr, Expr];
  const pickPoints = () =>
    pick('points', now().mode === 'edge' ? 'a point it passes through (turns around the edge to it)' : 'points it passes through (three; a fourth drops the first)', (p) => {
      if (!p.snap) return true; // empty space: nothing to pass through
      setPlane({ points: now().mode === 'edge' ? [point(p.snap)] : [...now().points, point(p.snap)].slice(-3) });
      return now().mode !== 'edge';
    });
  const modes: [WorkPlane['mode'], string, string][] = [
    ['face', 'Face', 'On a face: click one'],
    ['edge', 'Edge + point', 'Along a straight edge: click one, then a point it passes through, or type a turn'],
    ['points', '3 points', 'Through three points: click them'],
  ];
  const switcher = Object.assign(document.createElement('span'), { className: 'segmented' });
  const modeButtons = modes.map(([m, label, title]) =>
    Object.assign(document.createElement('button'), {
      textContent: label,
      title,
      onclick: () => {
        if (m === 'points') return setPlane({ mode: 'points', points: [], hull: [], axis: null, turn: ex('0'), rect: null }), pickPoints();
        pick(m, m === 'face' ? 'a face it lies on' : 'a straight edge it runs along', (p) => {
          if (m === 'face' && p.what === 'on face' && p.item) {
            const { corners, x } = viewer.faceSize(p.item);
            setPlane({ ...frameOn(corners ? viewer.faceCentre(p.item) : p.item.point, p.item.n.clone().normalize(), x?.clone()), mode: 'face', hull: corners?.map((c) => c.toArray()) ?? [], axis: null, points: [], turn: ex('0'), rect: null });
            return false;
          }
          if (m === 'edge' && p.line) {
            const d = p.line.to.clone().sub(p.line.at).normalize();
            const up = Math.abs(d.z) < 0.9 ? new Vector3(0, 0, 1) : new Vector3(0, -1, 0);
            setPlane({ ...frameOn(p.line.at, up.addScaledVector(d, -up.dot(d)).normalize(), d), mode: 'edge', hull: [p.line.at.toArray(), p.line.to.toArray()], axis: { at: p.line.at.toArray(), dir: d.toArray() }, points: [], turn: ex('0'), rect: null });
            setTimeout(pickPoints); // then its point, after this pick ends
            return false;
          }
          return true; // not that kind: click again
        }, true);
      },
    }),
  );
  switcher.append(...modeButtons);
  const pointsButton = panelButton('Points', 'Click points the plane passes through', () => (picking === 'points' ? viewer.cancelFacePick() : pickPoints()));
  const clear = deleteButton('Leave the points out', () => (setPlane({ points: [] }), status()));
  const setAxis = panelButton('Set axis', 'Click an edge or line: it turns around that (then Turn °)', () => {
    angles.disarm();
    viewer.cancelFacePick();
    viewer.pickAxis(
      (a) => {
        tips.cursorTip(null);
        viewer.showAxis(null);
        if (a) setPlane({ axis: { at: a.at.toArray(), dir: a.dir.toArray() } });
        status();
        render();
        if (a) angles.arm();
      },
      (a) => (tips.cursorTip(a ? `${a.what}\nIt turns around it` : null), viewer.showAxis(a, a?.at, 60)),
    );
  });
  const panel = valuePanel(
    [
      // To object: the offset that brings the plane, as it lies now (turned, through its points), through the point
      { label: 'Offset', value: w.offset.e, reach: (p) => {
          const f = viewer.workPlanes.find((x) => x.id === id)?.frame;
          const d = length(panel.inputs[0].value || '0') ?? 0;
          return f ? d + p.clone().sub(new Vector3(...f.o)).dot(new Vector3(...f.n)) : d;
        } },
      { label: 'Turn °', value: w.turn.e, raw: true, title: 'Turn °: around its axis' },
    ],
    ([o, t]) => (change(setIn(setIn(history.current, at('offset'), { e: o, u }), at('turn'), { e: t, u: 'mm' })), marks()),
    (ok) => {
      [picking, viewer.aiming] = [null, null];
      angles.end();
      viewer.cancelFacePick();
      viewer.aimAt(null);
      tips.cursorTip(null);
      viewer.editPlane(null);
      viewer.showAxis(null);
      if (ok || !(fresh || history.current !== doc0)) render();
      else undo();
    },
    hint,
    [switcher, setAxis, pointsButton, clear],
  );
  const [offsetCell, turnCell] = panel.inputs.map((x) => x.closest('.cell') as HTMLElement);
  // modes, Offset, Set axis, Turn, then the points
  offsetCell.after(setAxis, turnCell, pointsButton, clear);
  const angles = angleControl({
    input: panel.inputs[1],
    // from the plane as made (it shows while Turn does)
    axis: () => {
      const p = now();
      if (!p.axis || turnCell.style.display === 'none') return null;
      const [dir, o] = [new Vector3(...p.axis.dir).normalize(), new Vector3(...p.o)];
      const start = new Vector3(...p.axis.at);
      const zero = new Vector3(...p.n).cross(dir);
      if (zero.lengthSq() < 1e-9) zero.set(...p.x);
      return { at: start.addScaledVector(dir, o.clone().sub(start).dot(dir)), dir, zero: zero.normalize() };
    },
  });
  turnCell.append(angles.buttons());
  /** While it is edited: what it was made from marked (the face's outline, the edge, its points; its axis dashed), its sides dragged to size it, and its turn's angle. */
  function marks() {
    const p = now();
    const lookup = paramLookup(history.current.params);
    const pts = p.points.map((q) => new Vector3(...q.map((e) => resolve(e, lookup, '', new Map()))));
    const hull = p.hull.map((h) => new Vector3(...h));
    const lines = hull.length > 2 ? hull.map((h, k): [Vector3, Vector3] => [h, hull[(k + 1) % hull.length]]) : hull.length === 2 ? [[hull[0], hull[1]] as [Vector3, Vector3]] : [];
    viewer.editPlane({ id, lines, points: pts, resize: (rect) => setPlane({ rect }) });
    viewer.showAxis(p.axis && p.mode === 'face' ? { at: new Vector3(...p.axis.at), dir: new Vector3(...p.axis.dir).normalize(), what: '' } : null, new Vector3(...p.o), 60);
    angles.show();
  }
  function status() {
    const p = now();
    modeButtons.forEach((b, k) => b.classList.toggle('on', modes[k][0] === p.mode));
    turnCell.style.display = p.mode !== 'points' && p.axis && !p.points.length ? '' : 'none';
    setAxis.hidden = p.mode !== 'face';
    pointsButton.hidden = p.mode === 'face';
    pointsButton.textContent = p.mode === 'edge' ? 'Point' : `Points (${p.points.length})`;
    pointsButton.classList.toggle('on', picking === 'points');
    clear.hidden = !p.points.length;
    marks();
    render();
  }
  status();
  if (w.mode !== 'face' && w.points.length < (w.mode === 'edge' ? 1 : 3)) pickPoints();
}

/**
 * Sweep: a line or shape outline clicked (the path, any sketch), then the outline of a closed sketch shape (the
 * profile): a new body, the profile's middle on the path's start, square to it. Linked to both; Esc leaves nothing.
 * Selected first: one open and one closed (shapes or sketches) sweep at once, two closed the first as the path; one
 * fills its part and the other is asked for.
 */
function sweepTool() {
  type Part = { sketch: string; shape: string };
  const make = (path: Part, profile: Part) => {
    const doc = history.current;
    const body = newBody(doc.bodies.length, [{ id: newId(), type: 'sweep', profile, path }], null, 'Sweep');
    [selected, shapeSel] = [[body.id], []];
    commit({ ...doc, bodies: [...doc.bodies, body] });
  };
  const pick = (hint: string, done: (at: Part) => void) => {
    toolHint = hint;
    render();
    viewer.pickFace((face) => {
      toolHint = null;
      const q = face?.sketch?.shape;
      if (!face?.sketch || !q) return render();
      done({ sketch: face.sketch.id, shape: q });
    }, false, 'inside');
  };
  const askPath = (profile: Part) => pick('Sweep: click the path · the line or shape outline it runs along · [{cancel}] Abort', (path) => make(path, profile));
  const askProfile = (path: Part) => pick('Sweep: click the profile · a closed shape (inside or its outline) to sweep along the path · [{cancel}] Abort', (profile) => make(path, profile));
  // selected first, in that order: picked shapes, else each selected sketch's first shape; a line is open (a path)
  const doc = history.current;
  const parts = selected.flatMap((id) => {
    const sk = doc.sketches.find((x) => x.id === id);
    const own = sk?.shapes.filter((q) => !q.construction) ?? [];
    const chosen = own.filter((q) => shapeSel.includes(q.id));
    return (chosen.length ? chosen : own.slice(0, 1)).map((q) => ({ sketch: sk!.id, shape: q.id, open: q.kind === 'line' }));
  });
  const [open, closed] = [parts.filter((x) => x.open), parts.filter((x) => !x.open)];
  const part = ({ sketch, shape }: Part): Part => ({ sketch, shape });
  if (open.length === 1 && closed.length === 1) return make(part(open[0]), part(closed[0]));
  if (!open.length && closed.length === 2) return make(part(closed[0]), part(closed[1])); // the first a closed path
  if (parts.length === 1) return open.length ? askProfile(part(open[0])) : askPath(part(closed[0]));
  pick('Sweep: click the path · the line or shape outline it runs along · [{cancel}] Abort', askProfile);
}

/**
 * Loft: closed sketch shapes clicked in order (one per sketch, by their outline), or flat faces of bodies (each gets a
 * sketch on it with its outline, which the loft runs through); from the second on the new body shows through them.
 * Enter keeps it, Esc leaves nothing. Sketches selected first are its first outlines (two or more: made at once).
 */
function loftTool() {
  // sketches selected first are its outlines, in that order: each its selected shape, else its first closed one
  const doc0 = history.current;
  /** Shape `q` of `sk` as an outline: a closed shape, or a line with the lines it meets end to end; null: it closes none. */
  const section = (sk: Sketch, q: Profile): LoftFeature['sections'][number] | null => {
    if (q.construction) return null;
    if (q.kind !== 'line') return { sketch: sk.id, shape: q.id };
    const loop = !lifted(q) && closedLoop(sk.shapes.flatMap((x) => (x.kind === 'line' && !x.construction && !lifted(x) ? [x] : [])), q.id);
    return loop ? { sketch: sk.id, shape: q.id, lines: loop.ids } : null;
  };
  const picked = selected.flatMap((id) => {
    const sk = doc0.sketches.find((x) => x.id === id);
    const q = sk && (sk.shapes.find((x) => shapeSel.includes(x.id) && section(sk, x)) ?? sk.shapes.find((x) => section(sk, x)));
    return sk && q ? [section(sk, q)!] : [];
  });
  let body: string | null = null;
  let ended = false;
  let stepped = false; // the tool's undo step is made (a face's sketch, then the body)
  const step = (doc: Doc) => (stepped ? history.replace(doc) : history.push(doc), (stepped = true));
  const show = () => {
    if (picked.length < 2) return;
    const doc = history.current;
    const feature: Feature = { id: newId(), type: 'loft', sections: [...picked], ruled: false };
    if (!body) {
      const made = newBody(doc.bodies.length, [feature], null, 'Loft');
      [body, selected, shapeSel] = [made.id, [made.id], []];
      step({ ...doc, bodies: [...doc.bodies, made] });
    } else history.replace({ ...doc, bodies: doc.bodies.map((b) => (b.id === body ? { ...b, features: [feature] } : b)) });
    update();
  };
  const finish = (ok: boolean) => {
    if (ended) return;
    ended = true;
    removeEventListener('keydown', keys, { capture: true });
    viewer.cancelFacePick();
    toolHint = null;
    if (!ok && stepped) return undo();
    render();
  };
  /** Flat face `face` of a body as the next section: a sketch on it, its outline drawn in it. */
  const onFace = async (face: FaceItem) => {
    if (face.round) return fail('Loft takes flat faces: a round one has no outline in a plane');
    const on = await faceSketch(face, history.current.sketches.length).catch(() => null);
    if (ended) return;
    if (!on) return fail('No outline found on that face');
    const doc = history.current;
    const sketch = { ...on.sketch, name: `Loft face of ${doc.bodies.find((b) => b.id === face.body)?.name ?? 'a body'}` };
    step({ ...doc, sketches: [...doc.sketches, sketch] });
    picked.push({ sketch: sketch.id, shape: sketch.shapes[0].id });
    show();
  };
  // clicks taken in order: a face's outline is read meanwhile, the next click already waits
  let queue = Promise.resolve();
  const taken = new Set(picked.map((q) => q.sketch)); // sketches and faces (body:index) as clicked (picked: once queued work is done)
  const hint = () => {
    toolHint = `Loft: click the shapes in order · closed sketch shapes (inside or the outline) or lines closing one, one per sketch, or flat faces of bodies (${picked.length} so far) · [{confirm}] Finalize · [{cancel}] Abort`;
    render();
  };
  const next = () => {
    hint();
    viewer.pickFace((face) => {
      if (ended) return;
      if (!face) return finish(false);
      const { sketch: at, item } = face;
      // a sketch taken already (its shape lies in front of a face): the face behind it
      const sk = at && history.current.sketches.find((x) => x.id === at.id);
      const q = sk?.shapes.find((x) => x.id === at!.shape);
      const outline = sk && q && section(sk, q);
      if (sk && q && !outline) fail('That line closes no outline: Loft takes closed shapes, or lines meeting end to end all round');
      else if (at?.shape && !taken.has(at.id)) {
        const pick = outline || { sketch: at.id, shape: at.shape };
        taken.add(at.id);
        queue = queue.then(() => void (picked.push(pick), show()));
      } else if (item && !taken.has(`${item.body}:${item.index}`)) {
        taken.add(`${item.body}:${item.index}`);
        queue = queue.then(() => onFace(item));
      }
      queue = queue.then(() => void (!ended && hint()));
      next();
    }, false, 'inside');
  };
  const keys = (e: KeyboardEvent) => !editingText() && pressed(e, 'confirm') && (e.stopImmediatePropagation(), e.preventDefault(), void queue.then(() => finish(picked.length > 1)));
  addEventListener('keydown', keys, { capture: true });
  if (picked.length > 1) return show(), finish(true); // all selected first: done at once
  next();
}

/**
 * Rotate: the selection (or what is clicked next) turns around an axis clicked next: an edge or line (around it),
 * a circle or round edge (around its centre, square to it), or a point (Z through it; clicking it again: X, then Y);
 * selected sketch shapes turn in their plane (the click only sets the point); a whole sketch takes any axis (around its
 * normal its shapes turn, else its plane: a fixed one then, or its carrying body turns). Then the pointer turns it as the line tool
 * turns a line (1° steps, Shift the angle step shown as ticks, A / Shift A finer / coarser, Ctrl the minimum angle); a
 * click keeps it. A panel at the top middle of the view: Turn ° (typed or scrubbed; typed, the pointer leaves it),
 * X / Y / Z (that world axis through the point), Set axis, Set bodies (`keep`: the axis then). Enter or ✓ keeps it (one undo step), Esc puts it back.
 * `repeat` (with `keep`): turned by its angle (copied) and kept at once.
 */
function rotateTool(keep?: { pivot: Vector3; dir: Vector3; point: boolean }, repeat?: { angle: number; copy: boolean }) {
  if (selected.length && selectedImages().length === selected.length) return turnImages();
  if (!selected.length) {
    pending = { tool: 'move', pick: (id) => (cancelPending(), (selected = [id]), showSelection(), rotateTool()) };
    toolHint = 'Rotate: click what to turn · [{cancel}] Abort';
    return render();
  }
  const doc0 = history.current;
  frameHeld = true;
  const sketch = activeSketch();
  const frame = viewer.sketches.find((v) => v.id === sketch)?.frame;
  const flat = !!frame && shapeSel.length > 0; // only shapes turn: in their plane
  const spans = [0, 1, 2].map((k) => extentAlong(k));
  const middle = spans.every(Boolean) ? new Vector3(...spans.map((r) => (r![0] + r![1]) / 2)) : new Vector3();
  // none until clicked: nothing turns before
  let pivot: Vector3 | null = null;
  let dir = frame ? new Vector3(...frame.n) : new Vector3(0, 0, 1);
  let point = false; // the axis goes through a clicked point: clicking it again takes the next world axis
  // what turns: in a sketch its shapes (all, or the selected ones), else bodies with their tool bodies, groups and sketches, not twice inside a turned group
  const owner = ownersOf(doc0);
  const inTurned = (group: string | null): boolean => !!group && (selected.includes(group) || inTurned(doc0.groups.find((g) => g.id === group)?.parent ?? null));
  const grouped = (s: Sketch) => s.plane.kind === 'base' || (s.plane.kind === 'plane' && !!s.plane.group); // placed in its group's coordinates
  const ids = selected.filter((id) => !doc0.bodies.some((b) => b.id === id && inTurned(b.group)) && !doc0.groups.some((g) => g.id === id && inTurned(g.parent)) && !doc0.sketches.some((s) => s.id === id && grouped(s) && inTurned(s.group)));
  // a sketch extruded by the body it lies on stays on its face; one carried by a body turns it
  const stuck = ({ id, plane: p }: Sketch) => (p.kind === 'cap' || p.kind === 'side') && !carrierOf(doc0, id) && doc0.bodies.some((b) => b.id === p.body && b.features.some((f) => sourceSketch(f) === id));
  const turnedSketches = doc0.sketches.filter((s) => ids.includes(s.id));
  for (const s of turnedSketches) {
    const c = carrierOf(doc0, s.id);
    if (c && !ids.includes(c)) ids.push(c);
  }
  // a joint's parent takes what it moves along (and they their tool bodies)
  // an attach: a part takes its parent along (and so the other parts)
  for (const j of doc0.joints) if (j.kind === 'attach' && j.children.some((c) => ids.includes(c)) && !ids.includes(j.parent)) ids.push(j.parent);
  for (const j of doc0.joints) if (ids.includes(j.parent)) for (const c of j.children) if (!ids.includes(c)) ids.push(c);
  for (const [owned, by] of owner) if (ids.includes(by) && !ids.includes(owned)) ids.push(owned);
  const start = new Map(ids.map((id) => [id, (bodyPlaces.get(id) ?? groupPlace(id)).clone()]));
  const parents = new Map(ids.map((id) => [id, parentPlace(id)]));
  const shapes = sketch && frame ? viewer.sketches.find((v) => v.id === sketch)!.shapes.filter((q) => !shapeSel.length || shapeSel.includes(q.id)) : [];
  const normal = frame && new Vector3(...frame.n).normalize();
  /** Shapes turn in their sketch's plane: only they are selected, or the axis is its normal. */
  const inPlane = () => flat || (!!normal && Math.abs(dir.dot(normal)) > 0.9999);
  /** The document turned `angle` degrees (`copies`: for Copy, every sketch whose body is not copied as well gets its turned plane). */
  const turned = (angle: number, copies = false): Doc => {
    const at = pivot ?? middle;
    if (frame && sketch && inPlane()) {
      const [pu, pv] = uvOf(frame, at);
      const [c, s] = [Math.cos((angle * Math.PI) / 180), Math.sin((angle * Math.PI) / 180)];
      const around = ([u, v]: [number, number]): [number, number] => [pu + (u - pu) * c - (v - pv) * s, pv + (u - pu) * s + (v - pv) * c];
      return withShapes(doc0, sketch, shapes.map((q) => {
        if (q.kind === 'line') return { id: q.id, profile: mapPoints(q, around) };
        const [m, n] = [centre(q), around(centre(q))];
        return { id: q.id, profile: shifted(rotated(q, angle), n[0] - m[0], n[1] - m[1]) };
      }));
    }
    const turn = new Matrix4().makeTranslation(at).multiply(new Matrix4().makeRotationAxis(dir, (angle * Math.PI) / 180)).multiply(new Matrix4().makeTranslation(at.clone().negate()));
    // an angle typed as an expression stays in the turns (see `placementOver`)
    const text = typed ? input.value.trim() : '';
    const asTyped = text && !isPlain(text) ? { text, deg: angle } : undefined;
    let next = doc0;
    for (const id of ids) {
      const [b, o] = [doc0.bodies.find((x) => x.id === id), doc0.groups.find((x) => x.id === id)?.origin];
      const stored = b ?? (o?.kind === 'custom' ? o : undefined);
      const world = turn.clone().multiply(start.get(id)!);
      const { position, rotation } = (stored && placementOver(stored, parents.get(id)!, world, paramLookup(doc0.params), doc0.units, asTyped)) || placementIn(parents.get(id)!, world);
      const i = next.bodies.findIndex((b) => b.id === id);
      if (i >= 0) next = setIn(setIn(next, ['bodies', String(i), 'rotation'], rotation), ['bodies', String(i), 'position'], position);
      const g = next.groups.findIndex((x) => x.id === id);
      if (g >= 0) next = setIn(next, ['groups', String(g), 'origin'], { kind: 'custom', position, rotation });
    }
    // sketches not going with a body: a fixed plane, turned (in their group's coordinates when placed in them)
    for (const s of turnedSketches) {
      const p = s.plane;
      const carrier = carrierOf(doc0, s.id);
      const host = carrier ?? (p.kind === 'cap' || p.kind === 'side' ? p.body : null);
      if (host && (copies ? selected.includes(host) : carrier || stuck(s) || ids.includes(host))) continue;
      const f = [...viewer.sketches, ...viewer.hiddenSketches].find((v) => v.id === s.id)?.frame;
      if (!f) continue;
      const along = (v: V3) => new Vector3(...v).transformDirection(turn).toArray();
      const w: Frame = { o: new Vector3(...f.o).applyMatrix4(turn).toArray(), x: along(f.x), y: along(f.y), n: along(f.n) };
      const group = p.kind === 'plane' ? p.group : p.kind === 'base' ? (s.group ?? undefined) : undefined;
      next = setIn(next, ['sketches', String(doc0.sketches.indexOf(s)), 'plane'], { kind: 'plane', ...placeFrame(toPlace(groupPlace(group ?? null)), w, true), ...(group ? { group } : {}) });
    }
    return next;
  };
  let made: string[] = []; // Copy: the copies (in a sketch its shapes), selected once kept
  let madeShapes = false;
  /** Copy: the selection stays, turned copies of it (bodies and sketches, or the shapes) are added. */
  const copied = (angle: number): Doc => {
    const t = turned(angle, true);
    madeShapes = !!frame && !!sketch && inPlane();
    if (madeShapes) {
      const k = doc0.sketches.findIndex((s) => s.id === sketch);
      const copies = t.sketches[k].shapes.filter((q) => shapes.some((p) => p.id === q.id)).map((q) => ({ ...q, id: newId() }));
      made = copies.map((q) => q.id);
      return setIn(doc0, ['sketches', String(k), 'shapes'], [...doc0.sketches[k].shapes, ...copies]);
    }
    const taken = takenOf(t, selected); // groups whole
    const { bodies, sketches, groups, pairs } = copiesOf(t, taken.bodies, taken.sketches, null, linkedCopies, taken.groups);
    made = topCopies({ bodies, sketches, groups });
    return listedAfter(withOwnTools({ ...doc0, bodies: [...doc0.bodies, ...bodies], sketches: [...doc0.sketches, ...sketches], groups: [...doc0.groups, ...groups] }, bodies.map((b) => b.id)), pairs);
  };
  let angle = 0;
  let typed = false; // a typed angle: the pointer no longer turns it
  let mode: 'turn' | 'axis' | 'aim' = 'axis';
  let ended = false;
  let warned = false;
  if (!frame) viewer.tagEntangled(selected); // from the start, also while the axis is picked
  const apply = (a: number) => {
    angle = a;
    if (!warned && !copy.checked && !inPlane() && turnedSketches.some(stuck)) (warned = true), fail('A sketch extruded by the body it lies on only turns in its plane');
    if (!typed) input.value = fmt(a); // typed: as typed (a parameter stays one)
    const next = copy.checked ? copied(a) : turned(a);
    if (history.current !== doc0) history.replace(next);
    else history.push(next);
    update();
    marks();
  };
  const marks = () => {
    viewer.showPoint(pivot);
    viewer.showAxis(pivot && { at: pivot, dir, what: '' }, pivot ?? undefined, 60);
    angles.show();
    lightAxis();
  };
  /** The axis switch: X / Y / Z when it lies along that world axis, else Set axis (also while picking one). */
  const lightAxis = () => {
    const k = mode === 'axis' || !pivot ? -1 : [0, 1, 2].findIndex((i) => Math.abs(dir.getComponent(i)) > 0.9999);
    axisSwitch.forEach((b, i) => b.classList.toggle('on', i - 1 === k));
  };
  const box = Object.assign(document.createElement('div'), { className: 'axis-move cut-panel' });
  const input = Object.assign(document.createElement('input'), { value: '0', spellcheck: false });
  input.dataset.complete = '';
  const fromField = (text: string) => {
    const v = length(text || '0');
    input.classList.toggle('invalid', v === null);
    if (v !== null && pivot) apply(v / UNITS[doc0.units]); // degrees: the number as typed, not a length
  };
  input.oninput = () => ((typed = true), fromField(input.value));
  const angles = angleControl({
    input,
    axis: () => pivot && { at: pivot, dir },
    change: (text) => fromField(text),
    stepped: () => mode === 'turn' && turnHint(),
    aims: () => (mode = 'aim'), // the turn's pick then does nothing
    aimed: () => !ended && turnPick(),
  });
  const label = Object.assign(document.createElement('span'), { textContent: 'Turn °' });
  scrub(label, input, () => input.value, 'mm', settings.minAngle, (text) => ((typed = true), angles.disarm(), (input.value = text), fromField(text)), () => (input.focus(), input.select()));
  const button = panelButton;
  /** Around world axis `k` through the point (none yet: the selection's middle). */
  const along = (k: number) => {
    [dir, pivot, typed] = [new Vector3().setComponent(k, 1), pivot ?? middle, false];
    apply(0);
    turnPick();
  };
  /** Turning: waits for the click that keeps it (a drag turns the view; a click on its point takes the next axis); Esc puts it back. */
  const turnPick = () => {
    mode = 'turn';
    lightAxis();
    if (!typed) {
      angles.arm(false);
      input.focus(); // selected: typing replaces the angle
      input.select();
    }
    turnHint();
    viewer.pickFace((face) => {
      if (ended || mode !== 'turn') return;
      const at = viewer.pointer();
      const r = viewer.el.getBoundingClientRect();
      const [x, y] = viewer.toScreen(pivot!);
      // its point clicked again: Z, then X, then Y through it
      if (face && point && !flat && at && Math.hypot(at.x - r.left - x, at.y - r.top - y) < 14) {
        dir = new Vector3().setComponent((dir.z ? 0 : dir.x ? 1 : 2), 1);
        typed = false;
        apply(0);
        return turnPick();
      }
      finish(!!face);
    }, true);
  };
  const turnHint = () => {
    toolHint = `Move around the axis to turn, or type degrees · ${angleKeys()}${point ? ' · click its point again: the next axis' : ''} · click or [{confirm}] Finalize · [{cancel}] Abort`;
    render();
  };
  /** The next click sets the axis (in a sketch: the point it turns around). */
  const setAxis = () => {
    mode = 'axis'; // before ending the turn's pick: that pick then does nothing
    angles.disarm();
    viewer.cancelFacePick();
    viewer.showTicks(null);
    lightAxis();
    toolHint = flat
      ? 'Rotate: click the point it turns around · a corner, a circle: its centre · [{cancel}] ' + (pivot ? 'keeps the axis' : 'cancels')
      : 'Rotate: click the axis · an edge or line, a circle (its centre), or a point (Z through it; again: X, then Y) · [{cancel}] ' + (pivot ? 'keeps the axis' : 'cancels');
    render();
    viewer.pickAxis(
      (a) => {
        tips.cursorTip(null);
        if (!a && !pivot) return finish(false);
        if (a) {
          point = a.what.includes('Z through');
          // sketch shapes: the point only (they turn in its plane)
          if (flat) pivot = new Vector3(...toWorld(frame!, ...uvOf(frame!, a.at)));
          else [pivot, dir] = [a.at.clone().addScaledVector(a.dir, middle.clone().sub(a.at).dot(a.dir)), a.dir.clone()];
          if (point && !flat) pivot = a.at.clone();
        }
        apply(angle);
        turnPick();
      },
      (a) => (tips.cursorTip(a ? `${a.what}\nIt turns around it` : null), a ? viewer.showAxis(a, a.at, 60) : marks()),
    );
  };
  /** Other bodies to turn, the axis kept: the turn so far undone, clicks pick them (again: dropped), Enter turns those. */
  const setBodies = () => {
    const axis = pivot ? { pivot, dir, point } : undefined;
    finish(false);
    const picked = [...selected];
    pending = {
      tool: 'move',
      pick(id) {
        picked.splice(0, picked.length, ...(picked.includes(id) ? picked.filter((x) => x !== id) : [...picked, id]));
        selected = [...picked];
        showSelection();
      },
      apply() {
        cancelPending();
        if (picked.length) rotateTool(axis);
        else render();
      },
    };
    toolHint = 'Rotate: click what to turn (a second click drops it) · [{confirm}] Finalize · [{cancel}] Abort';
    render();
  };
  const finish = (ok: boolean) => {
    if (ended) return;
    ended = true;
    if (ok && pivot && angle) lastStep = { turn: { pivot: pivot.clone(), dir: dir.clone(), point }, angle, copy: copy.checked };
    viewer.aiming = null;
    viewer.cancelFacePick();
    box.remove();
    removeEventListener('keydown', keys, { capture: true });
    angles.end();
    viewer.showPoint(null);
    viewer.showAxis(null);
    viewer.tagEntangled(null);
    tips.cursorTip(null);
    toolHint = null;
    frameHeld = false;
    selectInView(history.current);
    if (!ok && history.current !== doc0) return undo();
    if (!copy.checked || history.current === doc0) return render();
    [selected, shapeSel] = madeShapes ? [selected, made] : [made, []];
    showSelection();
  };
  const keys = (e: KeyboardEvent) => {
    if (e.defaultPrevented || editingText()) return; // the view's Esc ending a pick; a dialog's text
    const axis = (['moveX', 'moveY', 'moveZ'] as const).findIndex((a) => pressed(e, a));
    if (axis >= 0 && !flat) along(axis);
    else if (pressed(e, 'confirm')) finish(true);
    else if (pressed(e, 'cancel')) (mode === 'turn' || !pivot ? finish(false) : viewer.cancelFacePick());
    else if (pressed(e, 'undo') && (untyped(input) || !(document.activeElement instanceof HTMLInputElement))) finish(false); // the turn so far, not the step before it
    else return;
    e.preventDefault();
    e.stopImmediatePropagation();
  };
  const axisButton = (a: number) => Object.assign(button('', `Around the world ${'XYZ'[a]} axis through its point (${'XYZ'[a]})`, () => along(a)), { innerHTML: axisHtml('XYZ'[a]) });
  // one of them is the axis: Set axis (one picked) or X / Y / Z
  const axisSwitch = [button('Set axis', 'Click an edge or line, a circle (its centre) or a point (Z through it; again: X, then Y)', setAxis), ...(flat ? [] : [0, 1, 2].map(axisButton))];
  const switcher = Object.assign(document.createElement('span'), { className: 'segmented' });
  switcher.append(...axisSwitch);
  const again = () => pivot && apply(angle);
  // Linked (bodies only) shows once Copy is on
  const linked = checkbox('Linked', 'The copies are linked copies: they share their steps, editing one edits all of them', linkedCopies, (on) => ((linkedCopies = on), again()));
  linked.hidden = true;
  const copyBox = checkbox('Copy', 'Leave the selection where it is and turn a copy of it', false, (on) => ((linked.hidden = !on || !!frame), again()));
  const copy = copyBox.querySelector('input')!;
  box.append(
    cell(label, input, toObjectButton(() => angles.aim(), 'Click where something is now, then where it should go: their angle goes into Turn °')),
    switcher,
    ...(flat ? [] : [button('Set bodies', 'Pick again what turns (a second click drops it); the axis stays', setBodies)]),
    copyBox,
    linked,
    button('✓', 'Keep it ({confirm} or a click in the view); {cancel}: Abort', () => finish(true)),
  );
  document.body.append(box);
  atTop(box);
  addEventListener('keydown', keys, { capture: true });
  // an edge Alt-picked first is the axis: turning at once
  const picked = flat || keep ? null : pickedAxis();
  if (keep) [pivot, dir, point] = [keep.pivot, keep.dir, keep.point];
  else if (picked) {
    viewer.dropPicked();
    [pivot, dir] = [picked.at.clone().addScaledVector(picked.dir, middle.clone().sub(picked.at).dot(picked.dir)), picked.dir.clone()];
  } else return setAxis();
  if (repeat) return (copy.checked = repeat.copy), apply(repeat.angle), finish(true);
  apply(angle);
  turnPick();
}

/** Scale's sizes in percent (else absolute): its switch (this session). */
let scalePercent = true;

/**
 * Scale: the selection (or what is clicked next) grows or shrinks from a point: its middle first, a click on a corner,
 * edge or face takes that one. A panel at the top: % / mm, then a field per axis (empty: that axis stays as it is)
 * with a chain between neighbours: chained fields change together. Bodies (a group: its bodies) only scale evenly, all
 * chained; sketch shapes along the two axes of their plane. Live; Enter or ✓ keeps it (one undo step), Esc puts it back.
 */
function scaleTool() {
  const doc0 = history.current;
  const sketch = activeSketch();
  const frame = viewer.sketches.find((v) => v.id === sketch)?.frame;
  // a sketch selected alone (not drawing in it): all its shapes
  const shapes = shapeSel.length ? shapeSel : sketching ? [] : (doc0.sketches.find((s) => s.id === sketch)?.shapes.map((q) => q.id) ?? []);
  const flat = !!sketch && !!frame && shapes.length > 0;
  const ids = selected.filter((id) => [...doc0.bodies, ...doc0.groups].some((o) => o.id === id));
  if (!flat && !ids.length) {
    if (selected.length) return fail('Scale: select bodies, groups or sketch shapes');
    pending = { tool: 'move', pick: (id) => (cancelPending(), (selected = [id]), showSelection(), scaleTool()) };
    toolHint = 'Scale: click what to scale · [{cancel}] Abort';
    return render();
  }
  // the world axes it takes: shapes their plane's two (those nearest its X and Y), bodies all three
  const nearest = (v: V3, not = -1) => [0, 1, 2].filter((k) => k !== not).reduce((a, k) => (Math.abs(v[k]) > Math.abs(v[a]) ? k : a));
  const planeAxes = flat ? [nearest(frame!.x)] : [];
  if (flat) planeAxes.push(nearest(frame!.y, planeAxes[0]));
  const axes = flat ? [...planeAxes].sort() : [0, 1, 2];
  const spans = [0, 1, 2].map((k) => extentAlong(k));
  const size = spans.map((r) => (r ? r[1] - r[0] : 0)); // before the preview changes them
  const middle = spans.every(Boolean) ? new Vector3(...spans.map((r) => (r![0] + r![1]) / 2)) : new Vector3();
  let pivot = middle.clone();
  const units = () => history.current.units;
  const fields: (HTMLInputElement | null)[] = [null, null, null];
  const chains: HTMLButtonElement[] = [];
  /** Axis `k`'s factor: 1 when empty, null when not a size above 0. */
  const factor = (k: number) => {
    const text = fields[k]?.value.trim().replace(/%$/, '');
    if (!text) return 1;
    const v = length(text);
    const f = v === null ? null : scalePercent ? v / UNITS[units()] / 100 : size[k] > 1e-9 ? v / size[k] : null;
    return f !== null && f > 0 ? f : null;
  };
  /** Factor `f` as axis `k`'s field shows it. */
  const shown = (k: number, f: number) => fmt(scalePercent ? f * 100 : (size[k] * f) / UNITS[units()]);
  /** The field typed in last: a body's Scale steps keep what it says when that is an expression (`factor`'s, written out). */
  let from = axes[0];
  const factorText = (k: number) => {
    const text = fields[k]!.value.trim().replace(/%$/, '');
    // + 0mm: a plain number (or parameter) counts in the document's unit, as `length` takes it
    return !text || isPlain(text) ? null : scalePercent ? `(${text} + 0mm) / 1${units()} / 100` : `(${text} + 0mm) / ${+size[k].toFixed(6)}mm`;
  };
  let pushed = false;
  const show = () => {
    const by = [0, 1, 2].map(factor);
    axes.forEach((k) => fields[k]!.classList.toggle('invalid', by[k] === null));
    viewer.showPoint(pivot);
    if (by.some((f) => f === null)) return;
    const next = by.every((f) => f === 1)
      ? doc0
      : flat
        ? runCommand(doc0, 'scale-shapes', { sketch, shapes, at: uvOf(frame!, pivot), by: planeAxes.map((k) => by[k]) }).doc
        : runCommand(doc0, 'scale', { ids, at: pivot.toArray(), by: factorText(from) ?? by[0], units: units() }).doc;
    if (pushed) history.replace(next);
    else if (next !== doc0) history.push(next), (pushed = true);
    update();
  };
  /** Field `k` typed in: the fields chained to it take its factor. */
  const typed = (k: number) => {
    from = k;
    const f = factor(k);
    if (f !== null) for (const j of linked(k)) fields[j]!.value = fields[k]!.value.trim() ? shown(j, f) : '';
    show();
  };
  /** The axes chained to `k` (through the chains between neighbours), itself left out. */
  const linked = (k: number) => {
    const i = axes.indexOf(k);
    let [lo, hi] = [i, i];
    while (lo > 0 && chains[lo - 1].classList.contains('on')) lo--;
    while (hi < axes.length - 1 && chains[hi].classList.contains('on')) hi++;
    return axes.slice(lo, hi + 1).filter((j) => j !== k);
  };
  let ended = false;
  const finish = (ok: boolean) => {
    if (ended) return;
    ended = true;
    box.remove();
    removeEventListener('keydown', keys, { capture: true });
    removeEventListener('pointerup', refocus, true);
    viewer.aiming = null;
    viewer.aimAt(null);
    viewer.cancelFacePick();
    viewer.showPoint(null);
    tips.cursorTip(null);
    toolHint = null;
    const kept = ok && [0, 1, 2].some((k) => factor(k) !== 1) && [0, 1, 2].every((k) => factor(k) !== null);
    if (pushed && !kept) return undo();
    render();
  };
  const keys = (e: KeyboardEvent) => {
    if (e.defaultPrevented || editingText()) return;
    if (pressed(e, 'confirm')) finish(true);
    else if (pressed(e, 'cancel')) finish(false);
    else if (e.key === 'Tab' && document.activeElement instanceof HTMLInputElement && fields.includes(document.activeElement)) {
      const i = axes.indexOf(fields.indexOf(document.activeElement));
      const next = fields[axes[(i + (e.shiftKey ? axes.length - 1 : 1)) % axes.length]]!;
      next.focus();
      next.select();
    } else return;
    e.preventDefault();
    e.stopImmediatePropagation();
  };
  // a click in the view only picks the point: the field typed in last gets the focus back
  let last: HTMLInputElement | null = null;
  const refocus = () => setTimeout(() => !ended && !box.contains(document.activeElement) && last?.focus());
  const watch = () =>
    viewer.pickFace((face) => {
      if (ended) return;
      if (!face) return finish(false); // Esc
      if (face.snap) (pivot = face.snap.clone()), show();
      watch();
    }, true);
  viewer.aiming = (s) => tips.cursorTip(s && `${s.what}\nScale from here`); // only where a click takes a point
  const box = Object.assign(document.createElement('div'), { className: 'axis-move cut-panel' });
  const unit = Object.assign(document.createElement('span'), { className: 'segmented' });
  const unitButton = (percent: boolean, text: string, title: string) =>
    panelButton(text, title, () => {
      if (percent === scalePercent) return;
      const by = axes.map(factor);
      scalePercent = percent;
      axes.forEach((k, i) => (fields[k]!.value = fields[k]!.value.trim() && by[i] !== null ? shown(k, by[i]!) : fields[k]!.value));
      placeholders();
      [...unit.children].forEach((b) => b.classList.toggle('on', b === (percent ? pc : mm)));
      last?.focus();
    });
  const pc = unitButton(true, '%', 'Percent: how big it gets, 100 % as it is');
  const mm = unitButton(false, units(), 'Absolute: the size it gets along each axis');
  pc.classList.toggle('on', scalePercent);
  mm.classList.toggle('on', !scalePercent);
  unit.append(pc, mm);
  const placeholders = () => axes.forEach((k) => (fields[k]!.placeholder = scalePercent ? '100 %' : `${fmt(size[k] / UNITS[units()])} ${units()}`));
  box.append(unit);
  for (const [i, k] of axes.entries()) {
    if (i) {
      const chain = Object.assign(document.createElement('button'), { className: 'icon on', innerHTML: icon('link'), disabled: !flat, title: flat ? 'Chained: these two change together' : 'Bodies only scale evenly: all three change together' });
      chain.onclick = () => {
        const chained = chain.classList.toggle('on');
        chain.innerHTML = icon(chained ? 'link' : 'unlink');
        chain.title = chained ? 'Chained: these two change together' : 'Apart: each changes alone';
        last?.focus();
      };
      chains.push(chain);
      box.append(chain);
    }
    const input = Object.assign(document.createElement('input'), { spellcheck: false });
    input.dataset.complete = '';
    input.dataset.grow = '70';
    input.oninput = () => typed(k);
    input.onfocus = () => (last = input);
    fields[k] = input;
    box.append(cell(Object.assign(document.createElement('span'), { className: `axis-${'xyz'[k]}`, textContent: 'XYZ'[k] }), input));
  }
  placeholders();
  box.append(
    panelButton('Middle', 'Scale from the middle of the selection again (a click in the view: from that point)', () => ((pivot = middle.clone()), show(), last?.focus())),
    panelButton('✓', 'Keep it ({confirm}); {cancel}: Abort', () => finish(true)),
  );
  document.body.append(box);
  atTop(box);
  addEventListener('keydown', keys, { capture: true });
  addEventListener('pointerup', refocus, true);
  toolHint = 'Scale: type sizes (empty: that axis stays) · click a corner, edge or face to scale from it (first: the middle) · [{confirm}] Finalize · [{cancel}] Abort';
  render();
  watch();
  viewer.aiming(viewer.aimHere());
  show();
  fields[axes[0]]!.focus();
}

/** An object's box in the world: a body's, a group's bodies', a sketch's shapes' (`shapes`: only those); null: nothing there. */
function worldBox(doc: Doc, id: string, shapes?: string[]) {
  const box = new Box3();
  const s = viewer.sketches.find((v) => v.id === id);
  if (s) for (const q of s.shapes) if (!shapes || shapes.includes(q.id)) for (const [u, v] of corners2(bounds(q))) box.expandByPoint(new Vector3(...toWorld(s.frame, u, v)));
  for (const b of contents(doc, [id])) {
    const m = doc.bodies.some((x) => x.id === b) && viewer.measure(b);
    if (m) box.union(m.box);
  }
  return box.isEmpty() ? null : box;
}

/** Fit (F): onto the selection (selected sketch shapes, else the selected objects), else everything. */
function fit() {
  // on a page: the paper whole
  const paper = drawings.paper();
  if (paper) return viewer.lookAlong(new Vector3(0, 0, 1), new Vector3(paper[0] / 2, paper[1] / 2, 0), new Box3(new Vector3(0, 0, 0), new Vector3(paper[0], paper[1], 0)));
  const doc = history.current;
  const sketch = activeSketch();
  const boxes = shapeSel.length && sketch ? [worldBox(doc, sketch, shapeSel)] : selected.map((id) => worldBox(doc, id));
  const box = boxes.reduce<Box3 | null>((all, b) => (b ? (all ?? new Box3()).union(b) : all), null);
  viewer.fit(box, contents(doc, selected));
}

/**
 * How Align (as in incase) moves the selected bodies, groups (as one) and whole sketches, by their boxes in the world:
 * their min, middle or max along an axis onto that of all of them, equal gaps along it (the outermost stay), or their
 * middles onto the first one's. Each one's shift, the box of all, and the planes they line up on; a string: why not.
 */
function alignPlan(how: ObjectAlign) {
  const doc = history.current;
  const units = selected.filter((id) => [...doc.bodies, ...doc.groups, ...doc.sketches].some((o) => o.id === id));
  const boxes = units.map((id) => worldBox(doc, id));
  if (units.length < 2 || boxes.some((b) => !b)) return 'Select two shown objects or more to align them';
  const all = boxes.reduce((a, b) => a!.clone().union(b!), boxes[0]!)!;
  const k = 'XYZ'.indexOf(how.at(-1)!);
  const lo = (b: Box3) => b.min.getComponent(k);
  const hi = (b: Box3) => b.max.getComponent(k);
  const mid = (b: Box3) => (lo(b) + hi(b)) / 2;
  const shifts = boxes.map(() => new Vector3());
  let planes: { k: number; at: number }[];
  if (how === 'first') {
    const c = boxes[0]!.getCenter(new Vector3());
    boxes.forEach((b, i) => shifts[i].copy(c.clone().sub(b!.getCenter(new Vector3()))));
    planes = [0, 1, 2].map((a) => ({ k: a, at: c.getComponent(a) }));
  } else if (how.startsWith('spread')) {
    const gap = (hi(all) - lo(all) - boxes.reduce((n, b) => n + hi(b!) - lo(b!), 0)) / (units.length - 1);
    let at = lo(all);
    for (const i of boxes.map((_, i) => i).sort((i, j) => lo(boxes[i]!) - lo(boxes[j]!))) {
      shifts[i].setComponent(k, at - lo(boxes[i]!));
      at += hi(boxes[i]!) - lo(boxes[i]!) + gap;
    }
    planes = [{ k, at: lo(all) }, { k, at: hi(all) }];
  } else {
    boxes.forEach((b, i) => shifts[i].setComponent(k, how.startsWith('min') ? lo(all) - lo(b!) : how.startsWith('max') ? hi(all) - hi(b!) : mid(all) - mid(b!)));
    planes = [{ k, at: how.startsWith('min') ? lo(all) : how.startsWith('max') ? hi(all) : mid(all) }];
  }
  return { units, shifts, all, planes };
}

/** Hovering an align choice: the objects shown where it moves them (translucent copies where they are) and the planes they line up on; null: back. */
function previewAlign(how: ObjectAlign | null) {
  if (drawings.active) return; // a page's items: no preview
  viewer.previewMove(null); // first back where they are: the plan measures them there, not where a preview put them
  const plan = how && alignPlan(how);
  if (!plan || typeof plan === 'string') return viewer.previewMove(null), viewer.showAlignPlanes([]);
  const doc = history.current;
  const each = new Map(plan.units.flatMap((id, i) => contents(doc, [id]).map((b) => [b, plan.shifts[i]] as const)));
  const shapes = plan.units.flatMap((id, i) => {
    const s = viewer.sketches.find((v) => v.id === id);
    const [du, dv] = s ? [plan.shifts[i].dot(new Vector3(...s.frame.x)), plan.shifts[i].dot(new Vector3(...s.frame.y))] : [0, 0];
    return s ? s.shapes.map((q) => ({ id: q.id, profile: shifted(q, du, dv) })) : [];
  });
  viewer.previewMove(new Vector3(), shapes, null, 0.25, each);
  viewer.showAlignPlanes(plan.planes, plan.all);
}

/** Align (see `alignPlan`): one undo step. */
function alignObjects(how: ObjectAlign) {
  if (drawings.active) return drawings.align(how); // on a page: what is selected there
  previewAlign(null);
  const plan = alignPlan(how);
  if (typeof plan === 'string') return fail(plan);
  const doc = history.current;
  let next = doc;
  plan.units.forEach((id, i) => {
    const by = plan.shifts[i];
    if (by.lengthSq() < 1e-12) return;
    const s = viewer.sketches.find((v) => v.id === id);
    if (s) {
      // a whole sketch: its shapes along its plane, a base plane's offset across it
      const [du, dv] = [by.dot(new Vector3(...s.frame.x)), by.dot(new Vector3(...s.frame.y))];
      next = withShapes(next, id, s.shapes.map((q) => ({ id: q.id, profile: shifted(q, du, dv) })));
      const k2 = next.sketches.findIndex((x) => x.id === id);
      const p = next.sketches[k2].plane;
      if (p.kind === 'base') next = setIn(next, ['sketches', String(k2), 'plane', 'offset'], plus(p.offset, resolve(p.offset, paramLookup(doc.params), '', new Map()), by.dot(new Vector3(...s.frame.n))));
    }
    next = withPlaces(next, contents(doc, [id]).flatMap((b) => (positions.has(b) ? [{ id: b, position: new Vector3(...positions.get(b)!).add(by).toArray() }] : [])));
  });
  commit(next);
}

/** The corners of a 2D box (x0, y0, x1, y1). */
const corners2 = ([x0, y0, x1, y1]: number[]): [number, number][] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];

const isObject = (id: string) => history.current.bodies.some((b) => b.id === id) || history.current.groups.some((g) => g.id === id);

/**
 * Entangle (an attach): the selected objects (bodies or groups, two or more) move as one at once, its anchor where the first meets
 * the others (else the first's middle); fewer selected: click them (a second click drops one), Enter attaches them.
 */
function attachTool() {
  const ids = selected.filter(isObject);
  if (ids.length >= 2) return attachNow(ids);
  const picked = [...ids];
  pending = {
    tool: 'joint',
    pick(id) {
      picked.splice(0, picked.length, ...(picked.includes(id) ? picked.filter((x) => x !== id) : [...picked, id]));
      selected = [...picked];
      showSelection();
    },
    apply() {
      cancelPending();
      if (picked.length >= 2) attachNow(picked);
      else render();
    },
  };
  toolHint = 'Entangle: click the objects that move as one (a second click drops it) · [{confirm}] Finalize · [{cancel}] Abort';
  render();
}

/** Attaches `ids` (the first holds the attach; its anchor where the first's box meets the others', else the first's middle). */
function attachNow(ids: string[]) {
  const doc = history.current;
  const boxOf = (id: string) => contents(doc, [id]).reduce((box, b) => box.union((doc.bodies.some((x) => x.id === b) && viewer.measure(b)?.box) || new Box3()), new Box3());
  const [first, ...rest] = ids;
  const own = boxOf(first);
  const meet = own.clone().intersect(rest.reduce((box, id) => box.union(boxOf(id)), new Box3()));
  const at = (meet.isEmpty() ? own : meet).getCenter(new Vector3()).applyMatrix4((bodyPlaces.get(first) ?? groupPlace(first)).clone().invert());
  const made = runCommand(doc, 'attach', { id: first, ids: rest, at: at.toArray() });
  selected = ids;
  commit(made.doc);
  cheer(`Entangled: ${ids.map((id) => [...doc.bodies, ...doc.groups].find((o) => o.id === id)!.name).join(', ')} move as one`);
}

/**
 * Joint (J): the parent that stays (the first selected body or group, or the one clicked), then what moves (the other
 * selected ones, or those clicked; Enter), then the axis (an edge or line, or a circle's or round edge's centre, square
 * to it): the joint is made (a hinge, 0–180°) and its edit panel opens.
 */
function jointTool() {
  const [parent, ...children] = selected.filter(isObject);
  if (!parent) {
    pending = { tool: 'joint', pick: (id) => (cancelPending(), (selected = [id]), showSelection(), jointTool()) };
    toolHint = 'Joint: click the object that stays · a body or group · [{cancel}] Abort';
    return render();
  }
  if (!children.length) {
    const moving: string[] = [];
    pending = {
      tool: 'joint',
      pick(id) {
        if (id === parent) return;
        moving.splice(0, moving.length, ...(moving.includes(id) ? moving.filter((x) => x !== id) : [...moving, id]));
        selected = [parent, ...moving];
        showSelection();
      },
      apply() {
        cancelPending();
        if (moving.length) jointTool();
        else render();
      },
    };
    toolHint = 'Joint: click the objects that move (a second click drops it) · [{confirm}] Finalize · [{cancel}] Abort';
    return render();
  }
  toolHint = 'Joint: click its axis · an edge or line, or a circle or round edge (through its centre, square to it) · [{cancel}] Abort';
  render();
  viewer.pickAxis(
    (a) => {
      tips.cursorTip(null);
      viewer.showAxis(null);
      toolHint = null;
      if (!a) return render();
      const doc = history.current;
      // the axis in the parent's coordinates: it moves with the parent
      const back = (bodyPlaces.get(parent) ?? groupPlace(parent)).clone().invert();
      const joint: Joint = {
        id: newId(),
        name: `Hinge ${doc.joints.filter((j) => j.kind === 'hinge').length + 1}`,
        kind: 'hinge',
        parent,
        children,
        axis: { at: a.at.clone().applyMatrix4(back).toArray(), dir: a.dir.clone().transformDirection(back).toArray() },
        min: ex(0),
        max: ex(180),
        value: ex(0),
        speed: ex(1),
      };
      selected = [parent];
      commit({ ...doc, joints: [...doc.joints, joint] });
      jointPanel(joint.id, true, a.length);
    },
    (a) => (tips.cursorTip(a ? `${a.what}\nThe joint's axis` : null), viewer.showAxis(a, a?.at, 60)),
  );
}

/** A joint's axis in the world, as its parent is placed now. */
function jointAxis(j: Joint) {
  const parent = bodyPlaces.get(j.parent) ?? groupPlace(j.parent);
  return { at: new Vector3(...j.axis.at).applyMatrix4(parent), dir: new Vector3(...j.axis.dir).transformDirection(parent).normalize(), what: '' };
}

/**
 * A hinge or revolve at rest: its axis in the world, the direction its moving part lies in at 0 (its own X / Y / Z nearest
 * to its middle's), and how far that middle is from the axis; null: a slider, or nothing of it is shown.
 */
function hingeRest(j: Joint) {
  if (!turns(j)) return null;
  const axis = jointAxis(j);
  turning(j, axis.dir); // its angle counted the way it turns
  const moving = contents(history.current, j.children).filter((x) => history.current.bodies.some((b) => b.id === x));
  const ref = moving.map((x) => viewer.measure(x)?.box.getCenter(new Vector3())).find(Boolean);
  if (!ref) return null;
  const v = jointValue(j, paramLookup(history.current.params));
  const back = (u: Vector3) => u.applyAxisAngle(axis.dir, (-v * Math.PI) / 180);
  const middle = ref.clone().sub(axis.at).projectOnPlane(axis.dir);
  const zero = back(middle.clone()).normalize();
  const own = bodyPlaces.get(j.children[0]) ?? groupPlace(j.children[0]);
  const axes = [0, 1, 2].flatMap((k) => {
    const a = back(new Vector3().setComponent(k, 1).transformDirection(own)).projectOnPlane(axis.dir);
    return a.lengthSq() > 1e-6 ? [a.normalize(), a.clone().negate()] : [];
  });
  return { axis, zero: axes.reduce((best, a) => (a.dot(zero) > best.dot(zero) ? a : best), axes[0] ?? zero), r: Math.max(middle.length(), 10) };
}

/** A hinge's angle drawn as a drawn line's: from its rest direction to `v` degrees, ticks every 15° (null: gone). */
function showHinge(j: Joint | null, v = 0) {
  const rest = j && hingeRest(j);
  viewer.showTicks(rest && { at: rest.axis.at, dir: rest.axis.dir, from: rest.axis.at.clone().addScaledVector(rest.zero, rest.r), step: 15, angle: v });
}

/** Its min and max as numbers (degrees or mm; a revolve: one whole turn). */
function jointRange(j: Joint, lookup = paramLookup(history.current.params)): [number, number] {
  if (j.kind === 'revolve') return [0, 360];
  return [j.min, j.max].map((x) => {
    try {
      return evalLength(x, lookup);
    } catch {
      return 0;
    }
  }) as [number, number];
}

/** Its range in words, shown grey after its name: `0–110°`, `0–35 mm`, `30 rpm`. */
function rangeText(j: Joint) {
  const u = history.current.units;
  if (j.kind === 'attach') return '';
  if (j.kind === 'revolve') return `${fmt(rpm(j))} rpm`;
  const [lo, hi] = jointRange(j).map((v) => (turns(j) ? fmt(v) : fmt(v / UNITS[u])));
  return turns(j) ? `${lo}–${hi}°` : `${lo}–${hi} ${u}`;
}

/** A revolve's turns per minute (its speed; not a number: 0). */
function rpm(j: Joint, lookup = paramLookup(history.current.params)) {
  try {
    return evalLength(j.speed, lookup);
  } catch {
    return 0;
  }
}

/**
 * A joint's edit panel at the top middle of the view (`fresh`: just made; Esc then removes it): Hinge, Slider or Revolve
 * (no Min and Max, its Speed turns a minute), Min and Max (each scrubbed by its label; changing one shows the joint there; T or To object: click a point, the moving part
 * points at it or reaches it), Speed (times the play time in Settings), Invert (the other way round). Enter or ✓ keeps
 * the changes (one undo step), Esc drops them. `reach`: the axis edge's length (a new slider's max).
 */
function jointPanel(id: string, fresh: boolean, reach = 50) {
  const doc0 = history.current;
  const lookup = paramLookup(doc0.params);
  const u = doc0.units;
  let changed = fresh; // a fresh joint is already one undo step: changes join it
  const now = () => history.current.joints.find((j) => j.id === id)!;
  const write = (next: Partial<Joint>) => {
    const k = history.current.joints.findIndex((j) => j.id === id);
    const doc = setIn(history.current, ['joints', String(k)], { ...now(), ...next });
    if (changed) history.replace(doc);
    else history.push(doc), (changed = true);
    update();
    viewer.showAxis(jointAxis(now()), jointAxis(now()).at, 60);
    showHinge(now(), jointValue(now(), lookup));
  };
  // values as typed: degrees as numbers (never unit-converted), lengths in the document's unit
  const expr = (text: string): Expr => ({ e: text, u: turns(now()) ? 'mm' : u });
  const shown = (x: Expr) => x.e;
  const box = Object.assign(document.createElement('div'), { className: 'axis-move cut-panel' });
  const fields = new Map<'min' | 'max' | 'speed', HTMLInputElement>();
  let last: 'min' | 'max' = 'max';
  // changing a limit stops it playing (it shows that limit); let go (a scrub, or the typed value taken), it plays on
  let held: { keep: boolean } | null = null;
  const hold = () => {
    const p = playing.get(id);
    if (!p || held) return;
    held = { keep: p.keep };
    playing.delete(id);
    showPlay();
  };
  const resume = () => {
    if (!held) return;
    const { keep } = held;
    held = null;
    start(id, keep);
    showPlay();
  };
  const field = (key: 'min' | 'max' | 'speed') => {
    const input = Object.assign(document.createElement('input'), { value: shown(now()[key]), spellcheck: false });
    input.dataset.complete = '';
    const set = (text: string) => {
      input.value = text;
      const ok = length(text || '0') !== null;
      input.classList.toggle('invalid', !ok);
      if (!ok) return;
      const x = key === 'speed' ? { e: text || '1', u: 'mm' as Unit } : expr(text || '0');
      if (key !== 'speed') hold();
      write(key === 'speed' ? { speed: x } : { [key]: x, value: x }); // a limit changed: the joint shows there
    };
    input.oninput = () => set(input.value);
    input.onchange = resume;
    addEventListener('pointerup', resume); // a scrub let go (it ends on a release anywhere)
    input.onfocus = () => key !== 'speed' && (last = key);
    input.onkeydown = (e) => {
      if (key !== 'speed' && wantsT(e, input)) e.preventDefault(), aim();
    };
    const label = Object.assign(document.createElement('span'), { className: 'scrub-label' });
    scrub(label, input, () => input.value, turns(now()) || key === 'speed' ? 'mm' : u, key === 'speed' ? 0.01 : settings.minStep, (text) => set(text), () => (input.focus(), input.select()));
    fields.set(key, input);
    return [label, input] as const;
  };
  const [minLabel, minInput] = field('min');
  const [maxLabel, maxInput] = field('max');
  const [speedLabel, speedInput] = field('speed');
  const labels = () => {
    const deg = turns(now()) ? ' °' : '';
    [minLabel.textContent, maxLabel.textContent] = [`Min${deg}`, `Max${deg}`];
    speedLabel.textContent = now().kind === 'revolve' ? 'RPM' : 'Speed ×';
  };
  /** To object: the next click sets the min or max (the last one typed in) to point the moving part at it, or reach it. */
  const aim = () => {
    const key = last;
    const at = (p: Vector3) => {
      const j = now();
      const axis = jointAxis(j);
      const moving = contents(history.current, j.children).filter((x) => history.current.bodies.some((b) => b.id === x));
      const ref = moving.map((x) => viewer.measure(x)?.box.getCenter(new Vector3())).find(Boolean);
      const v = jointValue(j, lookup);
      if (!ref) return v;
      if (j.kind === 'slider') return v + p.clone().sub(ref).dot(axis.dir);
      // from its rest direction (a lid's middle sits a little above its hinge, a block's beside the edge it turns on)
      const from = hingeRest(j)!.zero;
      const to = p.clone().sub(axis.at).projectOnPlane(axis.dir);
      return (Math.atan2(from.clone().cross(to).dot(axis.dir), from.dot(to)) * 180) / Math.PI;
    };
    const text = (v: number) => fmt(turns(now()) ? v : v / UNITS[u]);
    viewer.aiming = (a) => tips.cursorTip([a?.what, `The ${key} points the moving part at it`].filter(Boolean).join('\n'));
    viewer.aiming(viewer.aimHere());
    viewer.pickFace((face) => {
      viewer.aiming = null;
      viewer.aimAt(null);
      tips.cursorTip(null);
      if (face?.snap) {
        const t = text(at(face.snap));
        fields.get(key)!.value = t;
        write({ [key]: expr(t), value: expr(t) });
      }
      fields.get(key)!.focus();
    }, true);
  };
  const kinds = { hinge: ['Hinge', 'Turns around the axis, Min to Max'], slider: ['Slider', 'Moves along the axis'], revolve: ['Revolve', 'Turns around the axis endlessly, at its RPM (positive: clockwise seen from the tip of the axis)'] } as const;
  const choices = (['hinge', 'slider', 'revolve'] as const).map((k) => {
    const b = Object.assign(document.createElement('button'), { textContent: kinds[k][0], title: kinds[k][1], onclick: () => choose(k) });
    b.dataset.kind = k;
    return b;
  });
  // the first moving object becomes the one that stays: the axis counted in its coordinates as it sits at 0, turned
  // the other way so the same values make the same motion between them
  const swap = () => {
    const j = now();
    const [first, ...rest] = j.children;
    const at0 = jointed(history.current, ownPlaces, (x) => (x.id === j.id ? 0 : jointValue(x, lookup))).placed;
    const to = (at0.get(first) ?? new Matrix4()).clone().invert().multiply(at0.get(j.parent) ?? new Matrix4());
    const axis = { at: new Vector3(...j.axis.at).applyMatrix4(to).toArray(), dir: new Vector3(...j.axis.dir).transformDirection(to).negate().toArray() };
    write({ parent: first, children: [j.parent, ...rest], axis });
  };
  // a revolve has no limits
  const limits = [cell(minLabel, minInput), cell(maxLabel, maxInput, toObjectButton(aim, 'Click a point: the min or max (the last one typed in) points the moving part at it, or reaches it', measureField))];
  const choose = (k: keyof typeof kinds) => {
    const j = now();
    if (k !== j.kind) {
      const [lo, hi] = k === 'hinge' ? ['0', '180'] : k === 'revolve' ? ['0', '360'] : ['0', fmt(reach / UNITS[u])];
      const auto = /^(Hinge|Slider|Revolve) \d+$/.test(j.name); // a name it was given: kept
      const x = (t: string): Expr => ({ e: t, u: k === 'slider' ? u : 'mm' });
      // a revolve's speed is turns a minute, the others' a factor: switching between them starts it anew
      const speed = k === 'revolve' ? '30' : j.kind === 'revolve' ? '1' : null;
      write({ kind: k, min: x(lo), max: x(hi), value: x(lo), ...(speed ? { speed: { e: speed, u: 'mm' as Unit } } : {}), ...(auto ? { name: `${kinds[k][0]} ${history.current.joints.filter((o) => o.kind === k).length + 1}` } : {}) });
      [minInput.value, maxInput.value] = [lo, hi];
      if (speed) speedInput.value = speed;
    }
    choices.forEach((b) => b.classList.toggle('on', b.dataset.kind === k));
    for (const c of limits) c.style.display = k === 'revolve' ? 'none' : '';
    labels();
  };
  const segmented = Object.assign(document.createElement('span'), { className: 'segmented' });
  segmented.append(...choices);
  const finish = (ok: boolean) => {
    removeEventListener('pointerup', resume);
    if (previewing()) playing.delete(id);
    else if (held?.keep) resume(); // it was playing in the joints box: it plays on
    viewer.aiming = null;
    viewer.cancelFacePick();
    box.remove();
    removeEventListener('keydown', keys, { capture: true });
    viewer.showAxis(null);
    showHinge(null);
    toolHint = null;
    if (!ok && changed) return undo();
    render();
  };
  const keys = (e: KeyboardEvent) => {
    if (editingText()) return; // keys typed into a text area are its own
    if (e.defaultPrevented) return; // the view's Esc ending a pick
    if (!pressed(e, 'confirm') && !pressed(e, 'cancel')) return;
    e.stopImmediatePropagation();
    e.preventDefault();
    finish(pressed(e, 'confirm'));
  };
  const button = panelButton;
  // a toggle: plays from its min, back and forth, until clicked again (where it is now stays)
  const previewing = () => playing.get(id)?.keep === false;
  const play = button('▶ Play', 'Play it back and forth from its min to see it (where it is now stays)', () => {
    held = null;
    if (previewing()) playing.delete(id);
    else start(id, false);
    showPlay();
  });
  function showPlay() {
    play.textContent = previewing() ? '■ Stop' : '▶ Play';
    play.classList.toggle('on', previewing());
  }
  box.append(
    segmented,
    ...limits,
    cell(speedLabel, speedInput),
    button('⇄ Invert', 'Turn or move the other way round', () => write({ axis: { ...now().axis, dir: now().axis.dir.map((v) => -v) as [number, number, number] } })),
    button('⇅ Swap', 'Swap: the first moving object stays, the one that stayed moves (the same motion between them)', swap),
    play,
    button('✓', 'Keep the changes ({confirm}); {cancel}: Abort', () => finish(true)),
  );
  choose(now().kind as keyof typeof kinds);
  document.body.append(box);
  atTop(box);
  viewer.showAxis(jointAxis(now()), jointAxis(now()).at, 60);
  toolHint = `${now().name}: set up the joint · hinge, slider or revolve, its limits ({toObject}: to a point), speed or RPM, direction · [{confirm}] Finalize · [{cancel}] ${fresh ? 'removes the joint' : 'drops the changes'}`;
  render();
  setTimeout(() => (maxInput.focus(), maxInput.select()));
  addEventListener('keydown', keys, { capture: true });
}

/**
 * An attach's panel at the top middle of the view: Anchor (click a point: where it shows, orange while the panel is
 * open). Enter or ✓ keeps it, Esc drops the changes.
 */
function attachPanel(id: string) {
  let changed = false;
  const now = () => history.current.joints.find((j) => j.id === id)!;
  const anchor = () => new Vector3(...now().axis.at).applyMatrix4(bodyPlaces.get(now().parent) ?? groupPlace(now().parent));
  const write = (next: Partial<Joint>) => {
    const k = history.current.joints.findIndex((j) => j.id === id);
    const doc = setIn(history.current, ['joints', String(k)], { ...now(), ...next });
    if (changed) history.replace(doc);
    else history.push(doc), (changed = true);
    update();
    viewer.showMeasureLine(anchor());
  };
  const box = Object.assign(document.createElement('div'), { className: 'axis-move cut-panel' });
  const pick = panelButton('Anchor', 'Click a corner, centre or point on a face: where the entanglement shows', () => {
    viewer.aiming = (a) => tips.cursorTip(a ? `${a.what}\nThe anchor` : null);
    viewer.pickFace((face) => {
      viewer.aiming = null;
      viewer.aimAt(null);
      tips.cursorTip(null);
      if (face?.snap) write({ axis: { ...now().axis, at: face.snap.clone().applyMatrix4((bodyPlaces.get(now().parent) ?? groupPlace(now().parent)).clone().invert()).toArray() } });
    }, true);
  });
  const finish = (ok: boolean) => {
    viewer.aiming = null;
    viewer.cancelFacePick();
    box.remove();
    removeEventListener('keydown', keys, { capture: true });
    viewer.showMeasureLine(null);
    toolHint = null;
    if (!ok && changed) return undo();
    render();
  };
  const keys = (e: KeyboardEvent) => {
    if (editingText()) return; // keys typed into a text area are its own
    if (e.defaultPrevented || (!pressed(e, 'confirm') && !pressed(e, 'cancel'))) return;
    e.stopImmediatePropagation();
    e.preventDefault();
    finish(pressed(e, 'confirm'));
  };
  box.append(pick, panelButton('✓', 'Keep it ({confirm}); {cancel}: Abort', () => finish(true)));
  document.body.append(box);
  atTop(box);
  viewer.showMeasureLine(anchor());
  toolHint = `${now().name}: what goes along with ${[...history.current.bodies, ...history.current.groups].find((o) => o.id === now().parent)?.name}, moving as one · its anchor · [{confirm}] Finalize · [{cancel}] Abort`;
  render();
  addEventListener('keydown', keys, { capture: true });
}

/**
 * The joints box at the bottom right of the view (while there are joints): per joint its name (edited in place) with its
 * range in grey, ✎ its edit panel; ▶ / ❚❚ plays from where it is to its max and pauses (the pose stays: modelling
 * happens there), Repeat plays back and forth smoothly instead; the slider and the Now field follow it and set where it
 * is (either pauses it). Joints left still are reported below.
 */
const jointsBox = Object.assign(document.createElement('div'), { className: 'joints-box' });
const jointsDrawer = drawer('Joint animation', 'right', jointsBox);
// the drawers at the bottom right, side by side
const rightDrawers = Object.assign(document.createElement('div'), { className: 'drawers-right' });
rightDrawers.append(jointsDrawer);
viewer.el.append(rightDrawers);
// open, the joints sit under the tabs: the tabs ride on top of them
const liftTabs = () => rightDrawers.style.setProperty('--joints-up', jointsDrawer.classList.contains('open') ? `${jointsBox.offsetHeight}px` : '0px');
new ResizeObserver(liftTabs).observe(jointsBox);
new MutationObserver(liftTabs).observe(jointsDrawer, { attributes: true, attributeFilter: ['class'] });
let jointsKey = '';
/**
 * Joints playing: their phase (0 → 1 from min to max, 1 → 2 back; a revolve: its angle, 0–360°), where a single play
 * stops (1 or 2; a revolve: never), the last frame's time, and whether where it stops is kept (else it only showed it: the edit panel's Play).
 */
const playing = new Map<string, { phase: number; end: number; last: number; keep: boolean }>();
/** Joints that play once, not back and forth (this session; the others repeat). */
const once = new Set<string>();
function renderJoints() {
  const doc = history.current;
  const key = JSON.stringify([doc.joints.map((j) => [j.id, j.name, j.kind, j.min, j.max, j.kind === 'revolve' && j.speed]), jointProblems, [...playing.keys()], [...once], doc.units, !!drawings.open]);
  if (key !== jointsKey) {
    jointsKey = key;
    // an attach does not move: not here
    const moving = doc.joints.filter((j) => j.kind !== 'attach');
    jointsDrawer.hidden = !moving.length;
    jointsBox.replaceChildren(...moving.map(jointRow), ...jointProblems.map((p) => Object.assign(document.createElement('p'), { className: 'error', title: COPY_TIP, textContent: p })));
  }
  // the sliders and fields show where the joints are now (not the one being typed in); on a page in the drawings it sets
  const lookup = paramLookup(doc.params);
  const own = drawings.open ? (drawings.targets()[0]?.joints ?? {}) : {};
  for (const j of doc.joints) if (!playing.has(j.id)) (j.id in own ? showValue(j.id, own[j.id]) : showValue(j.id, jointValue(j, lookup), j.value.e));
}

/** A joint's slider and Now field at `v` (degrees or mm; `text`: as typed). */
function showValue(id: string, v: number, text?: string) {
  const j = history.current.joints.find((x) => x.id === id);
  const slider = jointsBox.querySelector<HTMLInputElement>(`input[type=range][data-joint="${id}"]`);
  const field = jointsBox.querySelector<HTMLInputElement>(`input.now[data-joint="${id}"]`);
  if (slider) slider.value = String(v);
  if (field && document.activeElement !== field) field.value = text ?? fmt(j?.kind === 'slider' ? v / UNITS[history.current.units] : v);
}

function jointRow(j: Joint) {
  const doc = history.current;
  const [lo, hi] = jointRange(j);
  const at = (id: string) => history.current.joints.findIndex((x) => x.id === id);
  /** Where it is now, written (no undo step; on a page: the drawings', one undo step per drag); it stops playing. */
  let dragging = false;
  const setValue = (text: string) => {
    if (drawings.open) {
      // on a page: the selected drawings' own position (none selected: all on it), one undo step per drag
      const v = resolve({ e: text, u: turns(j) ? 'mm' : doc.units }, paramLookup(history.current.params), 'joint', new Map());
      if (Number.isFinite(v)) drawings.setJoint(j.id, v, dragging);
      dragging = true;
      return;
    }
    playing.delete(j.id);
    const k = at(j.id);
    history.patch(setIn(history.current, ['joints', String(k)], { ...history.current.joints[k], value: { e: text, u: turns(j) ? 'mm' : doc.units } }));
    update();
    showHinge(history.current.joints.find((x) => x.id === j.id)!, jointValue(history.current.joints.find((x) => x.id === j.id)!, paramLookup(history.current.params)));
  };
  const name = Object.assign(document.createElement('input'), { className: 'joint-name', value: j.name, spellcheck: false, title: 'Its name' });
  name.onchange = () => commit(setIn(history.current, ['joints', String(at(j.id)), 'name'], name.value || j.name));
  const slider = Object.assign(document.createElement('input'), { type: 'range', min: String(Math.min(lo, hi)), max: String(Math.max(lo, hi)), step: 'any', title: 'Where it is now: drag to move it (model there)' });
  slider.dataset.joint = j.id;
  slider.oninput = () => setValue(fmt(turns(j) ? +slider.value : +slider.value / UNITS[doc.units]));
  slider.onchange = () => ((dragging = false), showHinge(null));
  const now = Object.assign(document.createElement('input'), { className: 'now', spellcheck: false, title: 'Where it is now (degrees or a length)' });
  Object.assign(now.dataset, { joint: j.id, complete: '', noMeasure: '' });
  now.oninput = () => length(now.value) !== null && setValue(now.value);
  now.onchange = () => ((dragging = false), showHinge(null));
  const nowLabel = Object.assign(document.createElement('span'), { textContent: turns(j) ? '°' : doc.units });
  scrub(nowLabel, now, () => now.value, turns(j) ? 'mm' : doc.units, settings.minStep, (text) => ((now.value = text), setValue(text)), () => (now.focus(), now.select()));
  const on = playing.has(j.id);
  const spins = j.kind === 'revolve';
  const play = Object.assign(document.createElement('button'), { className: `icon${on ? ' on' : ''}`, innerHTML: icon(on ? 'pause' : 'play'), title: on ? 'Pause (it stays there)' : spins ? 'Spin, endlessly at its RPM' : 'Play to the max (Repeat: back and forth)' });
  play.onclick = () => (on ? pause(j.id) : start(j.id));
  // a drawing stands still: on a page the slider sets where it stands
  if (drawings.open) Object.assign(play, { disabled: true, title: 'On a page: drag the slider to set where it stands in the selected drawings (none selected: all on the page)' });
  const repeat = Object.assign(document.createElement('button'), { className: `icon${once.has(j.id) ? '' : ' on'}`, innerHTML: icon('loop'), title: 'Repeat: play back and forth until paused' });
  repeat.onclick = () => (once.has(j.id) ? once.delete(j.id) : once.add(j.id), render());
  const edit = Object.assign(document.createElement('button'), { className: 'icon', innerHTML: icon('edit'), title: 'Edit the joint: kind, limits, speed, direction', onclick: () => jointPanel(j.id, false) });
  const row = Object.assign(document.createElement('div'), { className: 'joint-row' });
  // a revolve spins on until paused: nothing to repeat (its room kept, the columns stay in line)
  if (spins) repeat.style.visibility = 'hidden';
  row.append(name, Object.assign(document.createElement('span'), { className: 'range', textContent: rangeText(j) }), edit, play, repeat, slider, now, nowLabel);
  return row;
}

/** Plays joint `id` from where it is to its max (standing at its max: back to its min); `keep`: it stays where it stops. */
function start(id: string, keep = true) {
  const j = history.current.joints.find((x) => x.id === id);
  if (!j) return;
  if (j.kind === 'revolve') {
    playing.set(id, { phase: jointValue(j, paramLookup(history.current.params)), end: Infinity, last: performance.now(), keep });
    if (playing.size === 1) requestAnimationFrame(animate);
    return render();
  }
  const [lo, hi] = jointRange(j);
  const s = hi === lo ? 0 : Math.min(1, Math.max(0, (jointValue(j, paramLookup(history.current.params)) - lo) / (hi - lo)));
  // the phase whose eased position is s, going up (at the max: going down)
  // a preview plays from its min to its max
  const down = keep && s > 0.999;
  const phase = !keep ? 0 : down ? 1 : Math.acos(1 - 2 * s) / Math.PI;
  playing.set(id, { phase, end: down ? 2 : 1, last: performance.now(), keep });
  if (playing.size === 1) requestAnimationFrame(animate);
  render();
}

/** Stops joint `id` where it is now: that is where it stays (no undo step). */
function pause(id: string, at?: number) {
  const p = playing.get(id);
  playing.delete(id);
  const doc = history.current;
  const k = doc.joints.findIndex((x) => x.id === id);
  if (!p || k < 0) return render();
  const j = doc.joints[k];
  const v = at ?? eased(j, p.phase);
  history.patch(setIn(doc, ['joints', String(k), 'value'], { e: fmt(turns(j) ? v : v / UNITS[doc.units]), u: turns(j) ? 'mm' : doc.units }));
  update();
  clashAgain?.();
}

/** Where a joint is at `phase` (0 min, 1 max, 2 min again), easing in and out; a revolve: at its phase, its angle. */
function eased(j: Joint, phase: number) {
  if (j.kind === 'revolve') return phase;
  const [lo, hi] = jointRange(j);
  const t = phase % 2 > 1 ? 2 - (phase % 2) : phase % 2;
  return lo + (hi - lo) * (0.5 - 0.5 * Math.cos(Math.PI * t));
}

/** The joints playing, where they are now (without moving them on). */
function playingValues() {
  const doc = history.current;
  return new Map([...playing].flatMap(([id, p]) => {
    const j = doc.joints.find((x) => x.id === id);
    return j ? [[id, eased(j, p.phase)] as const] : [];
  }));
}

/** Places the bodies in the view with joints at `values` (the others where they are saved); nothing is rebuilt or written. */
function placeJoints(values: Map<string, number>) {
  const doc = history.current;
  const lookup = paramLookup(doc.params);
  const { placed } = jointed(doc, ownPlaces, (j) => values.get(j.id) ?? jointValue(j, lookup));
  for (const b of doc.bodies) {
    const m = placed.get(b.id);
    if (!m || !bodyPlaces.has(b.id)) continue;
    const [at, turn] = [new Vector3(), new Quaternion()];
    m.decompose(at, turn, new Vector3());
    viewer.setPlacement(b.id, at, turn);
  }
  viewer.placed(false);
}

/** One frame of the joints playing: their objects moved in the view only; at its max a joint that does not repeat stops. */
function animate(now: number) {
  const doc = history.current;
  const lookup = paramLookup(doc.params);
  const values = new Map<string, number>();
  for (const [id, p] of playing) {
    const j = doc.joints.find((x) => x.id === id);
    if (!j) {
      playing.delete(id);
      continue;
    }
    const seconds = (now - p.last) / 1000;
    p.last = now;
    if (j.kind === 'revolve') {
      // turns a minute, in real time: 6° a second per turn a minute
      p.phase = (((p.phase + seconds * rpm(j, lookup) * 6) % 360) + 360) % 360;
      values.set(id, p.phase);
      showValue(id, p.phase);
      continue;
    }
    let speed = 1;
    try {
      speed = evalLength(j.speed, lookup) || 1;
    } catch {
      /* not a number: speed 1 */
    }
    p.phase += seconds / Math.max(0.1, settings.jointSeconds / speed);
    // a preview (the joint panel's Play) repeats until stopped
    if (p.keep && once.has(id) && p.phase >= p.end) {
      pause(id, jointRange(j, lookup)[p.end === 1 ? 1 : 0]);
      continue;
    }
    p.phase %= 2; // back and forth: smooth at both ends
    values.set(id, eased(j, p.phase));
    showValue(id, values.get(id)!);
  }
  placeJoints(values);
  if (playing.size) requestAnimationFrame(animate);
  else renderJoints(); // the sliders and fields back to where the joints are
}

/** Tool first: the next clicked body gets `act`. */
function pickFor(tool: 'delete' | 'duplicate' | 'hide' | 'bake' | 'origin', act: () => void) {
  pending = {
    tool,
    pick(id) {
      cancelPending();
      selected = [id];
      act();
    },
  };
  toolHint = tool === 'origin' ? 'Click a body to set its origin · [{cancel}] Abort' : `Click ${tool === 'bake' ? 'a body' : 'a body or sketch'} to ${tool} it · [{cancel}] Abort`;
  render();
}

/**
 * Sketches lying on faces of `bodies` (baked or deleted) moved onto fixed planes where they lie now, in that body's group
 * (moving with it; a group going too: the world), as {sketch id: placement}; `unbuilt`: one whose face is not built (left out).
 */
function planesOff(doc: Doc, bodies: Set<string>, groupsGone = new Set<string>()) {
  const planes: Record<string, SketchPlacement> = {};
  let unbuilt: string | null = null;
  for (const s of doc.sketches) {
    const p = s.plane;
    if ((p.kind !== 'cap' && p.kind !== 'side') || !bodies.has(p.body)) continue;
    const w = frameOf(p as Resolved<SketchPlacement>);
    if (!w) {
      unbuilt ??= s.name;
      continue;
    }
    const g = doc.bodies.find((b) => b.id === p.body)!.group;
    const group = g && !groupsGone.has(g) ? g : null;
    const at = group ? placeFrame(toPlace(groupPlace(group)), w, true) : w;
    planes[s.id] = { kind: 'plane', o: at.o, x: at.x, y: at.y, n: at.n, ...(group ? { group } : {}) };
  }
  return { planes, unbuilt };
}

/** Bake (right-click on a body, command box): the selected bodies (a group: its bodies), else the one clicked next (see `bake`). */
function bakeTool() {
  const doc = history.current;
  const ids = contents(doc, selected).filter((id) => doc.bodies.some((b) => b.id === id));
  if (!ids.length) return pickFor('bake', bakeTool);
  void bake(ids);
}

/**
 * Bodies `ids` baked, one undo step (the `bake` command): each one's solid from the kernel as STEP, in its own
 * coordinates; sketches on their faces onto fixed planes where they are now, in the body's group (moving with it).
 * Their linked copies (a linked pattern's) too: each a body of its own then.
 */
async function bake(ids: string[]) {
  ids = [...new Set([...ids, ...history.current.bodies.filter((b) => b.link && ids.includes(b.link)).map((b) => b.id)])];
  const names = history.current.bodies.filter((b) => ids.includes(b.id)).map((b) => b.name);
  const what = names.length === 1 ? names[0] : `${names.length} bodies`;
  // the top bar's loader says what it does until it is done
  let label = `Baking ${what}: waiting for ${names.length === 1 ? 'it' : 'them'} to build…`;
  const say = (next: string) => (busy.delete(label), busy.add((label = next)), render());
  say(label);
  try {
    await bakeBuilt(ids, what, say);
  } finally {
    busy.delete(label);
    render();
  }
}

/** `bake` once its loader shows: waits for only these bodies' builds, then exports and bakes them (`say`: the loader's words). */
async function bakeBuilt(ids: string[], what: string, say: (label: string) => void) {
  await kernel.built(ids);
  const doc = history.current;
  const bodies = doc.bodies.filter((b) => ids.includes(b.id));
  const bad = bodies.find((b) => kernelErrors.has(b.id) || brokenSteps.get(b.id)?.left || !built.has(b.id) || meshOnly(b.id));
  if (bad) return fail(`${bad.name} is not baked: ${kernelErrors.has(bad.id) ? 'a step of it fails, fix that first' : brokenSteps.get(bad.id)?.left ? 'a step of it is left out (see its card), fix that first' : 'it has no solid'}`);
  say(`Baking ${what}…`);
  const shown = new Map(bodies.map((b) => [b.id, viewer.localBox(b.id)]));
  const none = toPlace(new Matrix4());
  // a linked copy with no steps of its own is its source's solid: exported once
  const from = (b: Body) => (b.link && !b.features.length && ids.includes(b.link) ? b.link : b.id);
  const sources = [...new Set(bodies.map(from))];
  const exported = await Promise.all(sources.map((id) => kernel.export('step', [{ name: bodies.find((b) => b.id === id)!.name, color: '#888888', features: built.get(id)!, place: none }], false, [id])));
  const made = bodies.map((b) => exported[sources.indexOf(from(b))]);
  if (history.current !== doc) return fail('The design changed while baking: bake again');
  const failed = bodies.filter((_, k) => !made[k].files.length);
  if (failed.length) return fail(`Not baked: the kernel could not make ${failed.map((b) => b.name).join(', ')}`);
  // sketches on its faces or on those of the tool bodies it deletes: fixed planes where they lie
  const { planes, unbuilt } = planesOff(doc, new Set([...ids, ...bakedAway(doc, ids)]));
  if (unbuilt) return fail(`Not baked: where ${unbuilt} lies is not built yet`);
  const count = history.current.bodies.length;
  cad.run('bake', { solids: Object.fromEntries(bodies.map((b, k) => [b.id, new TextDecoder().decode(made[k].files[0].data)])), planes });
  const tools = count - history.current.bodies.length;
  // the stored solids built again must be what was shown, or the bake goes again
  const baked = history.current;
  say(`Baking ${what}: checking…`);
  await kernel.built(ids);
  const same = (a: Box3 | null | undefined, b: Box3 | null) => !a || (!!b && a.min.distanceTo(b.min) + a.max.distanceTo(b.max) < 0.1 + 1e-3 * a.min.distanceTo(a.max));
  const off = bodies.filter((b) => kernelErrors.has(b.id) || !same(shown.get(b.id), viewer.localBox(b.id)));
  if (off.length) {
    const names = off.map((b) => b.name).join(', ');
    if (history.current !== baked) return fail(`Baked ${names} came out different from what was shown: Undo to get the steps back`);
    undo();
    return fail(`Not baked: ${names} would have come out different from what was shown; the steps stay`);
  }
  notify(`Baked ${what}: one solid each now${tools ? `; ${tools} tool bod${tools === 1 ? 'y' : 'ies'} deleted` : ''} (Undo brings it all back)`);
}

function cancelPending() {
  pending = null;
  viewer.lightBodies([]);
  toolHint = null;
}

/**
 * Deletes the selected part of a finish (or the fillets' and chamfers' faces picked), the selected shapes of the
 * selected sketch, else the selected bodies and sketches (not while other faces or edges are picked).
 */
function remove() {
  // picked walls of holes (not a fillet's or chamfer's faces): filled
  const holes = pickedPart?.kind === 'face' && !finishSel && !viewer.pickedFinishes() ? viewer.pickedFaceItems() : [];
  const finish = (s: { body: string; feature: string } | null) => !!s && history.current.bodies[stepsOf(history.current, s.body)]?.features.some((f) => f.id === s.feature && f.type === 'finish');
  if (holes.length && holes.every((f) => f.round && !f.round.shaft) && !viewer.pickedFaceSpots().map(stepAt).some(finish)) return fillHoles(holes);
  if (!selected.length) return pickFor('delete', remove);
  const parts = finishSel ? [finishSel] : pickedPart?.kind === 'face' ? viewer.pickedFinishes() : null;
  let doc = history.current;
  if (pickedPart && !parts) {
    // faces not known as parts of a finish: the fillet or chamfer steps that made them go whole
    const steps = viewer.pickedFaceSpots().map(stepAt);
    if (!steps.length || !steps.every(finish)) return fail('Only holes (their walls) and faces of fillets and chamfers are deleted: {deselect} lets the picked faces go, then {delete} deletes the body');
    viewer.dropPicked();
    for (const s of steps) {
      const k = stepsOf(doc, s!.body);
      doc = setIn(doc, ['bodies', String(k), 'features'], doc.bodies[k].features.filter((f) => f.id !== s!.feature));
    }
    return commit(doc);
  }
  if (stepSel && !parts) return removeStep(stepSel);
  if (parts) {
    // each part of a finish: its edge is left out (its last picked edge: the finish goes); the whole finish: it goes
    viewer.setFinishMark((finishSel = null));
    viewer.dropPicked();
    const last = (f: Extract<Feature, { type: 'finish' }>) => typeof f.edges === 'object' && f.edges.pts.length - f.skip.length <= 1;
    for (const { body, feature, mid } of parts) {
      const steps = doc.bodies[stepsOf(doc, body)]?.id; // a linked copy's finish is its source's
      const fresh = (f: Extract<Feature, { type: 'finish' }>) => !!mid && !f.skip.some((s) => s.every((v, k) => Math.abs(v - mid[k]) < 1e-6)); // a part seen twice (two faces of it) counts once
      doc = {
        ...doc,
        bodies: doc.bodies.map((b) =>
          b.id !== steps ? b : { ...b, features: b.features.flatMap((f) => (f.id !== feature || f.type !== 'finish' ? [f] : !mid ? [] : !fresh(f) ? [f] : last(f) ? [] : [{ ...f, skip: [...f.skip, mid] }])) },
        ),
      };
    }
    return commit(doc);
  }
  const sketch = activeSketch();
  if (sketch && shapeSel.length) {
    const gone = new Set(shapeSel);
    // bodies pulled from a shape that goes keep their shapes, so they still build
    const kept = shapesKept(doc.bodies, doc.sketches.filter((s) => s.id === sketch), gone);
    if (typeof kept === 'string') return fail(kept);
    shapeSel = [];
    commit({ ...doc, bodies: kept.bodies, sketches: doc.sketches.map((s) => (s.id === sketch ? { ...s, shapes: s.shapes.filter((q) => !gone.has(q.id)) } : s)) });
    if (kept.users.length) notify(`${kept.users.join(', ')} kept ${gone.size === 1 ? 'the deleted shape' : 'the deleted shapes'} as ${kept.users.length === 1 ? 'its' : 'their'} own (no longer following the sketch)`);
    return;
  }
  // a group goes with its contents, owned tool bodies with their owner, a body with its linked copies listed under it
  // (in its group); a deleted tool body takes its boolean along
  const owner = ownersOf(doc);
  const groups = new Set(selected.filter((id) => doc.groups.some((g) => g.id === id)).flatMap((id) => [...within(doc, id)]));
  const gone = new Set([...selected, ...contents(doc, selected)]);
  for (const b of doc.bodies) if (b.link && gone.has(b.link) && b.group === doc.bodies.find((s) => s.id === b.link)!.group) gone.add(b.id);
  // a linked copy staying takes over the owner's steps, and so its tool bodies: those stay
  const heir = (id: string) => doc.bodies.some((b) => b.link === id && !gone.has(b.id));
  for (const id of gone) if (!heir(id)) for (const [tool, o] of owner) if (o === id) gone.add(tool);
  // bodies staying that cut with tools going along with their owner (its pieces) get copies of them, sitting as they did
  const sharers = doc.bodies.filter((b) => !gone.has(b.id) && b.features.some((f) => f.type === 'boolean' && !f.linked && gone.has(f.body) && !selected.includes(f.body) && owner.get(f.body) !== b.id));
  if (sharers.length) doc = withOwnTools(doc, sharers.map((b) => b.id));
  const kept = unlinkedFrom(doc, gone); // linked copies of what goes take over its steps
  // only bodies losing a step become new objects (unchanged ones stay the same, as `commit` tells changes by that)
  const stays = (f: Feature) => (f.type !== 'boolean' && f.type !== 'fingers') || !gone.has(f.body);
  const left = kept.bodies.filter((b) => !gone.has(b.id)).map((b) => (b.features.every(stays) ? b : { ...b, features: b.features.filter(stays) }));
  // bodies pulled from a sketch that goes keep its shapes, so they still build
  const shapes = shapesKept(left, doc.sketches.filter((k) => gone.has(k.id)));
  if (typeof shapes === 'string') return fail(shapes);
  // sketches staying on faces of bodies going: fixed planes where they lie
  const { planes } = planesOff(doc, new Set(doc.bodies.filter((b) => gone.has(b.id)).map((b) => b.id)), groups);
  commit({ ...doc, bodies: shapes.bodies, joints: jointsWithout(doc.joints, gone), sketches: doc.sketches.filter((s) => !gone.has(s.id)).map((s) => (planes[s.id] ? { ...s, plane: planes[s.id] } : s)), groups: doc.groups.filter((g) => !groups.has(g.id)), planes: doc.planes.filter((w) => !gone.has(w.id)), images: doc.images.filter((im) => !gone.has(im.id)) });
  if (shapes.users.length) notify(`${shapes.users.join(', ')} kept the shapes of the deleted sketch as ${shapes.users.length === 1 ? 'its' : 'their'} own`);
}

/**
 * Extrusions and revolves of `bodies` pulled from one of `sketches` (being deleted; with `shapes`: those shapes of it,
 * and only steps left with no shape or area of their own without them) take a copy of its shapes, as Unlink does: on its base plane, on the body's own end face, else on a fixed plane
 * where the sketch lies now (body coordinates). `users`: the bodies that did. A string: a step that cannot hold shapes
 * of its own (loft, sweep, bulge, a cut by a shape) needs one of them, or its plane cannot be found now: nothing goes.
 */
function shapesKept(bodies: Body[], sketches: Sketch[], shapes?: Set<string>): { bodies: Body[]; users: string[] } | string {
  const byId = new Map(sketches.map((k) => [k.id, k]));
  const hit = (sketch: string, ids: string[]) => byId.has(sketch) && (!shapes || ids.some((q) => shapes.has(q)));
  const needs = (f: Feature): [string, string[]][] =>
    f.type === 'loft' ? f.sections.map((x) => [x.sketch, [x.shape, ...(x.lines ?? [])]]) : f.type === 'sweep' ? [f.profile, f.path].map((x) => [x.sketch, [x.shape]]) : f.type === 'bulge' && f.on.kind === 'sketch' ? [[f.on.sketch, f.on.shapes]] : f.type === 'split' && f.cutter.kind === 'shape' ? [[f.cutter.sketch, [f.cutter.shape]]] : [];
  for (const b of bodies)
    for (const f of b.features) {
      const k = needs(f).find(([id, ids]) => hit(id, ids));
      if (k) return `${shapes ? 'The shape' : byId.get(k[0])!.name} stays: ${b.name} needs it (a loft, sweep, bulge or cut by its shape)`;
    }
  const users = new Set<string>();
  let missing = '';
  const out = bodies.map((b) => {
    const features = b.features.map((f): Feature => {
      if ((f.type !== 'extrude' && f.type !== 'revolve') || f.source.kind !== 'sketch') return f;
      const alive = (id: string) => !shapes?.has(id);
      const lost = f.source.areas ? f.source.areas.every((a) => !a.in.every(alive)) : !f.source.shapes.some(alive);
      if (!byId.has(f.source.sketch) || (shapes && !lost)) return f;
      const k = byId.get(f.source.sketch)!;
      const p = k.plane;
      const at = p.kind !== 'base' && !(p.kind === 'cap' && p.body === b.id) && frameOf(p as Resolved<SketchPlacement>);
      const plane = p.kind === 'base' ? p : p.kind === 'cap' && p.body === b.id ? ({ kind: 'cap' as const, feature: p.feature, ...(p.start ? { start: true as const } : {}) }) : at && { kind: 'frame' as const, ...placeFrame(toPlace(parentPlace(b.id)), at, true) };
      if (!plane) return (missing = `${k.name} stays: where it lies is not built yet`), f;
      const ids = f.source.shapes;
      users.add(b.name);
      return { ...f, source: { kind: 'own', plane, profiles: structuredClone(k.shapes.filter((q) => ids.includes(q.id))), ...(f.source.areas ? { areas: f.source.areas } : {}) } } as Feature;
    });
    return features.every((f, i) => f === b.features[i]) ? b : { ...b, features };
  });
  return missing || { bodies: out, users: [...users] };
}

/**
 * Deletes a step of a body (in its steps: a linked copy's source's). A boolean's: a folded tool body goes with it, a
 * listed one becomes a body of its own (as freeing it does).
 */
function removeStep({ feature }: { body: string; feature: string }) {
  const doc = history.current;
  const k = doc.bodies.findIndex((b) => b.features.some((f) => f.id === feature)); // a linked copy's: its source's, or its own
  const step = doc.bodies[k]?.features.find((f) => f.id === feature);
  if (!step) return;
  selectStep(null);
  if (step.type !== 'boolean') return commit(setIn(doc, ['bodies', String(k), 'features'], doc.bodies[k].features.filter((f) => f !== step)));
  const tool = doc.bodies.find((b) => b.id === step.body);
  const free = freed(doc, step.body);
  commit(tool?.folded ? { ...free, bodies: free.bodies.filter((b) => b.id !== step.body) } : free);
}

/** Folds all tool bodies of `owner` that can fold (one step); a note names those that stay listed and why. */
function foldAll(owner: string) {
  let doc = history.current;
  const tools = [...ownersOf(doc)].flatMap(([t, o]) => (o === owner && !doc.bodies.find((b) => b.id === t)?.folded ? [t] : []));
  const kept: string[] = [];
  for (const t of tools) {
    const why = whyNotFold(doc, t);
    if (why) kept.push(`${doc.bodies.find((b) => b.id === t)!.name} (${why})`);
    else doc = { ...doc, bodies: doc.bodies.map((b) => (b.id === t ? { ...b, folded: true } : b)) };
  }
  selected = selected.filter((x) => !doc.bodies.find((b) => b.id === x)?.folded);
  if (doc !== history.current) commit(doc);
  if (kept.length) fail(`Not folded: ${kept.join(', ')}`);
}

/**
 * The right-click menu of body `id` (in the list or the view): Fold for a tool body, Unfold and Fold all for its body,
 * Break links, a new drawing page of it; `usual` (the list's): Duplicate, Show alone, Hide and Delete too; `first` on top. A group's:
 * the drawing page only.
 */
function bodyMenu(id: string, x: number, y: number, usual = false, first: MenuItem[] = []): boolean {
  const items = [...first, ...bodyItems(id, usual)];
  if (!items.length) return false;
  contextMenu(x, y, items);
  return true;
}

/** Body (or group) `id`'s right-click items (see `bodyMenu`; the view shows them under its face menu's). */
function bodyItems(id: string, usual = false): MenuItem[] {
  const doc = history.current;
  // a drawing page of it (a group's: of all in it)
  // of the selection if it is in it, else of it alone
  const page: MenuItem = { label: selected.includes(id) && selected.length > 1 ? 'New drawing page of these' : 'New drawing page of it', title: 'A page with front, top, side and angled drawings; drawing mode opens on it', run: () => (selected.includes(id) || ((selected = [id]), showSelection()), drawings.add(), render()) };
  const alone: MenuItem = { label: isolated?.body === id ? 'Show all again' : 'Show alone', title: isolated?.body === id ? 'Show what was shown before' : 'Hide all else', run: () => isolate(id) };
  if (doc.groups.some((g) => g.id === id)) return usual ? [page, alone] : [page];
  const owners = ownersOf(doc);
  const owner = owners.get(id);
  const tools = [...owners].flatMap(([t, o]) => (o === id ? [doc.bodies.find((b) => b.id === t)!] : []));
  const items: MenuItem[] = [
    ...(owner ? [{ label: `Fold into ${doc.bodies.find((b) => b.id === owner)?.name}`, title: 'It leaves the list, nothing is lost (Unfold brings it back)', run: () => foldTool(id, true) }] : []),
    ...tools.filter((t) => t.folded).map((t) => ({ label: `Unfold ${t.name}`, title: 'List it again, as an object of its own', run: () => foldTool(t.id, false) })),
    ...(tools.some((t) => !t.folded) ? [{ label: 'Fold all tool bodies', title: 'Fold every tool body of this one into its step', run: () => foldAll(id) }] : []),
    ...(doc.bodies.some((b) => b.link === id) ? [{ label: 'Break links', title: 'Its linked copies get their own steps; they go with it into a new group of its name', run: () => breakLinks(id) }] : []),
  ];
  // the list's: the usual actions too, on it (with the rest of the selection when it is selected); the view has its face menu
  const on = (act: () => void) => () => {
    if (!selected.includes(id)) (selected = [id]), showSelection();
    act();
  };
  items.push(page, { label: 'Bake', title: 'Bake it: its steps become one stored solid, nothing left to rebuild or fail; its tool bodies go (Undo brings it all back)', run: on(bakeTool) });
  if (usual) items.push(
    { label: 'Duplicate', title: 'Copy it in place: the move fields open to type where the copy goes', run: on(duplicate) },
    alone,
    { label: 'Hide', title: 'Hide it (the eye in the list shows it again)', run: on(toggleVisible) },
    { label: 'Delete', title: 'Delete it (Undo brings it back)', run: on(remove) },
  );
  return items;
}

/** A sketch's right-click menu: `first`, then its shapes exported as a drawing. */
function sketchMenu(id: string, x: number, y: number, first: MenuItem[] = []) {
  contextMenu(x, y, [...first, ...(['svg', 'dxf'] as const).map((format) => ({ label: `Export as ${format.toUpperCase()}`, title: 'Its shapes at 1:1 in mm (construction lines left out)', run: () => void run(() => exportSketch(id, format)) }))]);
}

/** A sketch's shapes as an SVG or DXF file, 1:1 in mm, into the laser files' folder. */
async function exportSketch(id: string, format: 'svg' | 'dxf') {
  const doc = history.current;
  const s = doc.sketches.find((x) => x.id === id)!;
  const cuts = sketchCuts(resolve(s, paramLookup(doc.params), '', new Map()).shapes);
  if (!cuts.length) return fail(`Nothing to export: ${s.name} has no shapes (construction lines stay out)`);
  await allowFolder('laser');
  const where = await keepFile('laser', new Blob([format === 'svg' ? svgOf(cuts) : dxfOf(cuts)], { type: format === 'svg' ? 'image/svg+xml' : 'image/vnd.dxf' }), `${s.name.replace(/[^\w.-]+/g, '_') || 'sketch'}.${format}`);
  notify(`${s.name} saved to ${where} as ${format.toUpperCase()}`);
}

/** Folds tool body `id` into its body's boolean step (it leaves the list, nothing is lost), or unfolds it again. */
function foldTool(id: string, fold: boolean) {
  const doc = history.current;
  const why = fold ? whyNotFold(doc, id) : null;
  if (why) return fail(`It does not fold: ${why}`);
  const i = doc.bodies.findIndex((b) => b.id === id);
  if (i < 0) return;
  const { folded: _, ...open } = doc.bodies[i];
  if (fold) selected = selected.filter((x) => x !== id);
  commit(setIn(doc, ['bodies', String(i)], fold ? { ...open, folded: true } : open));
}

/** Folded groups in the object list (the start design's all folded, as an opened file without saved folds, see `load`). */
const folded = new Set<string>(history.current.groups.map((g) => g.id));

/**
 * `doc` with objects put into a group (null: the top level) whose origin is at `target` (world mm). Bodies keep their
 * place in the world (their positions now count from that origin); a group cannot go into itself.
 */
function movedInto(doc: Doc, ids: string[], group: string | null, target: Matrix4 = groupPlace(group)): Doc {
  const lookup = paramLookup(doc.params);
  const bodies = doc.bodies.map((b) => {
    if (!ids.includes(b.id) || b.group === group) return b;
    const local = resolve(b.position, lookup, '', new Map());
    const now = new Vector3(...local).applyMatrix4(groupPlace(b.group)).applyMatrix4(target.clone().invert()).toArray();
    return { ...b, group, position: b.position.map((x, k) => plus(x, local[k], now[k] - local[k])) as Body['position'] };
  });
  const sketches = doc.sketches.map((s) => (ids.includes(s.id) ? { ...s, group } : s));
  const groups = doc.groups.map((g) => (ids.includes(g.id) && !(group && within(doc, g.id).has(group)) ? { ...g, parent: group } : g));
  // a joint's part put into a group beside the joint's other part: the group becomes that part (all in it moves with
  // it); its axis then counts in the group's coordinates
  const level = (id: string) => bodies.find((b) => b.id === id)?.group ?? groups.find((g) => g.id === id)?.parent ?? null;
  const beside = groups.find((g) => g.id === group)?.parent ?? null;
  const into = (id: string, others: string[]) => !!group && ids.includes(id) && others.every((o) => !ids.includes(o) && level(o) === beside);
  const joints = doc.joints.map((j) => {
    const children = [...new Set(j.children.map((c) => (into(c, [j.parent]) ? group! : c)))];
    if (!into(j.parent, j.children)) return { ...j, children };
    const to = target.clone().invert().multiply(bodyPlaces.get(j.parent) ?? groupPlace(j.parent));
    const axis = { at: new Vector3(...j.axis.at).applyMatrix4(to).toArray(), dir: new Vector3(...j.axis.dir).transformDirection(to).toArray() };
    return { ...j, parent: group!, children, axis };
  });
  return { ...doc, bodies, sketches, groups, joints };
}

/** A group's origin as typed in `next` (its fields, or Parent's origin), its contents staying where they are in the world; `live`: a scrub's step (replaced, not a new undo step). */
function moveOrigin(id: string, next: Doc, live = false) {
  const keep = (doc: Doc) => (live ? (history.replace(follow(history.current, doc)), update()) : commit(doc));
  const origin = next.groups.find((g) => g.id === id)!.origin;
  let local = new Matrix4();
  if (origin.kind === 'custom') {
    const lookup = paramLookup(next.params);
    const at = resolve(origin.position, lookup, '', new Map());
    const r = resolve(origin.rotation, lookup, '', new Map());
    if (![...at, r.rx, r.ry, r.rz].every(Number.isFinite)) return keep(next); // not a number yet: only what is typed
    local = new Matrix4().compose(new Vector3(...at), turnOf(r), new Vector3(1, 1, 1));
  }
  keep(originTo({ ...history.current, params: next.params }, id, parentPlace(id).clone().multiply(local), origin));
}

/**
 * Picks group or body `id`'s origin in the view: a corner, centre or point (snapping as To object does); a point on a
 * face also turns it, Z out of the face (X as close to the old X as the face allows). Nothing moves.
 */
function pickOrigin(id: string) {
  const q = new Quaternion();
  const body = history.current.bodies.find((b) => b.id === id);
  (body ? (bodyPlaces.get(id) ?? new Matrix4()).clone().multiply(bodyOrigin(body)) : groupPlace(id)).decompose(new Vector3(), q, new Vector3());
  pickFrame(q, `Origin: click where it goes · a corner, centre or edge: there, unturned · a face: there, Z out of the face · ${body ? 'the body stays' : 'its contents stay'} · [{cancel}] Abort`, (m) => {
    if (!m) return;
    const { at, turn } = placementOf(m);
    commit(runCommand(history.current, 'set-origin', { id, at, turn: [turn.rx, turn.ry, turn.rz] }).doc);
  });
}

/**
 * Lays body `id`'s overlay (see the `place-surface` command): its middle and turn picked in the view as an origin is
 * (a face: Z out of it, so rings and grain lie on it), the body showing it laid so while the pointer moves. Nothing moves.
 */
function placeSurface(id: string) {
  const b = history.current.bodies.find((x) => x.id === id);
  if (!b) return;
  const place = bodyPlaces.get(id) ?? new Matrix4();
  const turn = new Quaternion().setFromRotationMatrix(place).multiply(surfaceFrame(b)?.turn ?? new Quaternion());
  const local = (m: Matrix4) => {
    const [at, q] = [new Vector3(), new Quaternion()];
    place.clone().invert().multiply(m).decompose(at, q, new Vector3());
    return { at, turn: q };
  };
  pickFrame(
    turn,
    `Overlay of ${b.name}: click where its middle goes · a face: there, its rings and grain on that face · a corner, centre or edge: there, turned as it is · [{cancel}] Abort`,
    (m) => {
      viewer.previewSurface(id, null);
      if (!m) return;
      const { at, turn: t } = placementOf(m);
      commit(runCommand(history.current, 'place-surface', { id, at, turn: [t.rx, t.ry, t.rz] }).doc);
    },
    (m) => viewer.previewSurface(id, m ? local(m) : null),
  );
}

/** Origin (edit bar): the selected body or group gets its origin picked in the view (see `pickOrigin`); none selected: the body clicked next. */
function originTool() {
  const doc = history.current;
  const id = selected.length === 1 && [...doc.bodies, ...doc.groups].some((o) => o.id === selected[0]) ? selected[0] : null;
  if (!id) return pickFor('origin', originTool);
  showSelection();
  pickOrigin(id);
}

/**
 * A frame picked in the view, its axes shown where it would go: a corner, centre or point: there, turned as `turn`; a
 * point on a face: Z out of the face, X as near `turn`'s X as it allows. `done` gets it with what was clicked (null: none);
 * `preview` gets it while the pointer moves (null: off anything).
 */
function pickFrame(turn: Quaternion, hint: string, done: (m: Matrix4 | null, what: string) => void, preview?: (m: Matrix4 | null) => void) {
  toolHint = hint;
  render();
  const placedAt = (at: Vector3, out: Vector3 | null) => {
    const q = turn.clone();
    if (out) {
      const z = out.clone().normalize();
      const x = new Vector3(1, 0, 0).applyQuaternion(q).projectOnPlane(z);
      if (x.lengthSq() < 1e-6) x.copy(new Vector3(0, 1, 0).applyQuaternion(q).projectOnPlane(z));
      x.normalize();
      q.setFromRotationMatrix(new Matrix4().makeBasis(x, z.clone().cross(x), z));
    }
    return new Matrix4().compose(at, q, new Vector3(1, 1, 1));
  };
  viewer.aiming = (a) => {
    tips.cursorTip(a ? `${a.what}\nThe origin` : null);
    const m = a ? placedAt(a.at, a.what === 'on face' ? viewer.faceOutHere() : null) : null;
    viewer.previewOrigin(m);
    preview?.(m);
  };
  viewer.aiming(viewer.aimHere());
  viewer.pickFace((face) => {
    viewer.aiming = null;
    viewer.aimAt(null);
    viewer.previewOrigin(null);
    tips.cursorTip(null);
    toolHint = null;
    const at = face?.snap;
    if (!at) return render(), done(null, '');
    done(placedAt(at, face.what === 'on face' ? face.normal.clone().negate() : null), face.what ?? 'a point'); // its normal points into the face
  }, true);
}

/**
 * Align origins: the groups with an origin of their own among `ids` (and all they hold) get frames whose X, Y or Z
 * (the ones switched on) point as the drawing's, or take a frame picked in the view; nothing moves. Each shows its axes
 * as they will be (unchanged: as they are); ✓ or Enter aligns them (one undo step), Esc or ✕ leaves them. None switched
 * on first: the axes show as they are.
 */
function alignOriginsPanel(ids: string[]) {
  const doc = history.current;
  const groups = ownOrigins(doc, ids);
  if (!groups.length) return fail('No group with an origin of its own: nothing to align');
  let axes: number[] = [];
  let picked: { m: Matrix4; what: string } | null = null;
  const frames = () => alignedFrames(history.current, ids, axes, picked?.m);
  const box = Object.assign(document.createElement('div'), { className: 'axis-move cut-panel align-panel' });
  const end = (ok: boolean) => {
    const changes = frames();
    box.remove();
    removeEventListener('keydown', keys, { capture: true });
    viewer.previewOrigin(null);
    toolHint = null;
    if (!ok || !changes.size) return render();
    const to = picked && placementOf(picked.m);
    commit(runCommand(history.current, 'align-origins', { ids, axes: axes.map((k) => 'xyz'[k]).join(''), ...(to ? { at: to.at, turn: [to.turn.rx, to.turn.ry, to.turn.rz] } : {}) }).doc);
  };
  const keys = (e: KeyboardEvent) => {
    if (editingText()) return; // keys typed into a text area are its own
    if (e.defaultPrevented || (!pressed(e, 'confirm') && !pressed(e, 'cancel'))) return;
    e.stopImmediatePropagation();
    e.preventDefault();
    end(pressed(e, 'confirm'));
  };
  const draw = () => {
    // one set of axes per group: as they will be, unchanged ones as they point now (a Z pointing down points down)
    const changes = frames();
    viewer.previewOrigin(groups.map((id) => changes.get(id) ?? groupPlace(id)), 200);
    const n = changes.size;
    const toggles = Object.assign(document.createElement('span'), { className: 'segmented' });
    toggles.append(
      ...[0, 1, 2].map((k) =>
        Object.assign(document.createElement('button'), {
          innerHTML: axisHtml('XYZ'[k]),
          className: axes.includes(k) ? 'on' : '',
          title: axes.includes(k) ? `Leave ${'XYZ'[k]} as it is` : axes.length ? `Straighten ${'XYZ'[k]} too (two axes: the whole turn)` : `Straighten ${'XYZ'[k]}: point it as the drawing's, turned the least way`,
          onclick: () => ((axes = axes.includes(k) ? axes.filter((x) => x !== k) : [...axes, k].sort()), draw()),
        }),
      ),
    );
    const target = picked
      ? [Object.assign(document.createElement('span'), { className: 'check', textContent: `Origin: ${picked.what}` }), panelButton('×', "Back to the drawing's axes, each origin where it is", () => ((picked = null), draw()))]
      : [panelButton('Set new origin', 'Pick a point (a face: Z out of it); all of them get that origin', () => {
          pickFrame(new Quaternion(), 'Align origins: click their new origin · a corner, centre or edge: there, unturned · a face: there, Z out of the face · [{cancel}] Back', (m, what) => {
            if (m) picked = { m, what };
            draw();
          });
        })];
    const ok = Object.assign(panelButton('✓', n ? `Align ${n} origin${n === 1 ? '' : 's'}, nothing moves ({confirm}); {cancel}: leave them` : 'Nothing to change ({confirm} or {cancel}: close)', () => end(true)), { disabled: !n });
    box.replaceChildren(
      toggles,
      ...target,
      ok,
      closeButton('Close: leave them as they are ({cancel})', () => end(false)),
    );
    toolHint = `Align origins: X / Y / Z the axes to straighten, ${picked ? 'to the origin picked' : "as the drawing's"} · ${n} of ${groups.length} group origin${groups.length === 1 ? '' : 's'} change (axes shown as they will be) · nothing moves · [{confirm}] Align · [{cancel}] Leave them`;
    render();
    atTop(box);
  };
  document.body.append(box);
  addEventListener('keydown', keys, { capture: true });
  draw();
}

/** Group tool: ungroups a single selected group, groups the selection (groups too), or (nothing selected) groups the objects clicked next on Enter. */
function groupTool() {
  // on a page: what is selected on it
  if (drawings.open) return drawings.groupButton();
  const doc = history.current;
  // in sketch mode: shapes into a sub-group, or one sub-group selected apart
  if (sketching && shapeSel.length) {
    const s = doc.sketches.find((x) => x.id === sketching)!;
    const u = unitAt(s, shapeSel[0], sketchPath.at(-1) ?? null);
    return groupShapes(!!u?.group && u.shapes.length === shapeSel.length && u.shapes.every((id) => shapeSel.includes(id)));
  }
  // ungroup only a single selected group; several objects (groups too) get grouped
  if (selected.length === 1 && doc.groups.some((g) => g.id === selected[0])) return ungroup();
  if (selected.length) return groupSelection();
  pending = {
    tool: 'group',
    pick(id) {
      selected = selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id];
      showSelection();
    },
    apply() {
      cancelPending();
      if (selected.length) groupSelection();
    },
  };
  toolHint = 'Click the objects to group (a second click drops it) · [{confirm}] Finalize · [{cancel}] Abort';
  render();
}

/** A group's origin that places it at world matrix `m` inside a parent at world matrix `parent`. */
function originAt(m: Matrix4, parent: Matrix4): Group['origin'] {
  const local = parent.clone().invert().multiply(m);
  if (local.equals(new Matrix4())) return { kind: 'parent' };
  const [at, turn] = [new Vector3(), new Quaternion()];
  local.decompose(at, turn, new Vector3());
  const r = new Euler().setFromQuaternion(turn, 'ZYX');
  const deg = (v: number) => ex(fmt((v * 180) / Math.PI));
  return { kind: 'custom', position: at.toArray().map((v) => len(v)) as [Expr, Expr, Expr], rotation: { rx: deg(r.x), ry: deg(r.y), rz: deg(r.z) } };
}

/** Ungroups the selected groups (⇧⌘G): their contents move to each group's parent, staying where they are; the groups go. */
function ungroup() {
  let doc = history.current;
  const groups = doc.groups.filter((g) => selected.includes(g.id));
  const freed: string[] = [];
  for (const g of groups) {
    const bodiesAndSketches = [...doc.bodies, ...doc.sketches].filter((o) => o.group === g.id).map((o) => o.id);
    const children = doc.groups.filter((q) => q.parent === g.id);
    doc = movedInto(doc, bodiesAndSketches, g.parent);
    // groups inside keep their place: their origin now counts from the new parent
    doc = { ...doc, groups: doc.groups.map((q) => (children.includes(q) ? { ...q, parent: g.parent, origin: originAt(groupPlace(q.id), groupPlace(g.parent)) } : q)) };
    freed.push(...bodiesAndSketches, ...children.map((q) => q.id));
  }
  [selected, shapeSel] = [freed.filter((id) => !doc.sketches.some((s) => s.id === id)), []];
  commit({ ...doc, groups: doc.groups.filter((g) => !groups.includes(g)) });
}

/** Tool bodies dragged in the list: listed there from now on, under their body again if dragged back there (`under`: the body they were dropped by). */
function listedElsewhere(doc: Doc, ids: string[], under?: string): Doc {
  const owner = ownersOf(doc);
  const tools = ids.filter((id) => owner.has(id));
  if (!tools.length) return doc;
  const back = (id: string) => owner.get(id) === under;
  return {
    ...doc,
    bodies: doc.bodies.map((b) => ({
      ...b,
      // its eye starts off: hidden until selected, as under its body
      visible: tools.includes(b.id) && !back(b.id) ? false : tools.includes(b.id) ? true : b.visible,
      features: b.features.map((f) => {
        if (f.type !== 'boolean' || !tools.includes(f.body) || owner.get(f.body) !== b.id) return f;
        const { free: _, ...rest } = f;
        return b.id === under ? rest : { ...rest, free: true };
      }),
    })),
  };
}

/** Moves objects before or after another one in its list (into that one's group), or into a group; null: to the end of the top level. They stay in place. */
function arrange(ids: string[], target: string | null, where: 'before' | 'after' | 'into') {
  if (target !== null && ids.includes(target)) return;
  const owners = ownersOf(history.current);
  let doc = listedElsewhere(history.current, ids, target === null ? undefined : (owners.get(target) ?? (where === 'after' ? target : undefined)));
  const parent = target === null ? null : where === 'into' ? target : (doc.groups.find((g) => g.id === target)?.parent ?? doc.bodies.find((b) => b.id === target)?.group ?? null);
  doc = movedInto(doc, ids, parent);
  if (where !== 'into') {
    // that level's groups and bodies in their places, the moved ones right before or after the target, numbered anew
    const level = [...doc.groups.filter((g) => g.parent === parent), ...doc.bodies.filter((b) => b.group === parent)].map((o) => o.id).sort((a, b) => rank(doc, a) - rank(doc, b));
    const rest = level.filter((id) => !ids.includes(id));
    const i = target === null ? rest.length : rest.indexOf(target) + (where === 'after' ? 1 : 0);
    const order = new Map([...rest.slice(0, i), ...level.filter((id) => ids.includes(id)), ...rest.slice(i)].map((id, k) => [id, k]));
    const numbered = <T extends { id: string; order?: number }>(list: T[]) => list.map((o) => (order.has(o.id) ? { ...o, order: order.get(o.id) } : o));
    doc = { ...doc, bodies: numbered(doc.bodies), groups: numbered(doc.groups) };
  }
  commit(doc);
}

/** A new group around the selection (⌘G), in the group they share; empty when nothing is selected. */
function groupSelection() {
  const doc = history.current;
  const parents = new Set([
    ...[...doc.bodies, ...doc.sketches].filter((o) => selected.includes(o.id)).map((o) => o.group),
    ...doc.groups.filter((g) => selected.includes(g.id)).map((g) => g.parent),
  ]);
  const parent = parents.size === 1 ? [...parents][0] : null;
  // named after the first object picked, in its place in the list
  const first = [...doc.bodies, ...doc.groups, ...doc.sketches].find((o) => o.id === selected[0]);
  const group: Group = { id: newId(), name: first?.name ?? `Group ${doc.groups.length + 1}`, parent, visible: true, origin: { kind: 'parent' }, order: first && rank(doc, first.id) };
  const ids = selected;
  [selected, shapeSel] = [[group.id], []];
  commit(movedInto({ ...doc, groups: [...doc.groups, group] }, ids, group.id, groupPlace(parent)));
}

/**
 * A tool result: a drawn shape joins its sketch (a new sketch if needed); pulled shapes become a new body extruded
 * from them (linked). One undo step.
 */
function sketched(r: SketchResult): string {
  const { doc, id, ids, made } = withSketched(history.current, r);
  if (made) [selected, shapeSel] = [made, []];
  else [selected, shapeSel] = [[id], ids];
  commit(doc);
  return id;
}

/** Where a body pulled from sketch `id` goes to lie on it as shown: as the body that carries the sketch (see `carrierOf`); none: nothing carries it. */
function carriedPlace(doc: Doc, id: string) {
  const c = doc.bodies.find((b) => b.id === carrierOf(doc, id));
  return c ? { group: c.group, position: structuredClone(c.position), rotation: structuredClone(c.rotation) } : undefined;
}

/** `doc` with a drawn shape added to its sketch (a new one if needed) or pulled shapes and areas: the sketch, the shapes, the bodies made (null: none pulled). */
function withSketched(doc: Doc, r: SketchResult): { doc: Doc; id: string; ids: string[]; made: string[] | null } {
  const t = r.target;
  let sketches = doc.sketches;
  let bodies = doc.bodies;
  let joints = doc.joints;
  let id = t.sketch;
  if (!id) {
    const fresh = sketchAt(t, sketches.length);
    sketches = [...sketches, fresh];
    id = fresh.id;
  }
  let ids = r.shapes ?? [];
  if (r.drawn) {
    const profile = profileOf(r.drawn);
    sketches = sketches.map((s) => (s.id === id ? { ...s, shapes: [...s.shapes, profile] } : s));
    ids = [profile.id];
    // a line that closes a loop with others: they become one polygon, which can be extruded
    const shapes = sketches.find((s) => s.id === id)!.shapes;
    const loop = profile.kind === 'line' && !profile.construction && !lifted(profile) && closedLoop(shapes.flatMap((q) => (q.kind === 'line' && !q.construction && !lifted(q) ? [q] : [])), profile.id);
    if (loop) {
      const polygon: Profile = { id: newId(), kind: 'polygon', pts: loop.pts, ...(loop.curves ? { curves: loop.curves } : {}), r: len(0), rot: ex('0'), ...(profile.group ? { group: profile.group } : {}) };
      sketches = sketches.map((s) => (s.id === id ? { ...s, shapes: [...shapes.filter((q) => !loop.ids.includes(q.id)), polygon] } : s));
      ids = [polygon.id];
    }
  }
  if (r.depth || r.back) {
    const back = r.back ? { back: len(r.back, r.backTyped) } : {};
    const sketch = sketches.find((s) => s.id === id)!;
    // on a body (any face it was drawn on), joining or cutting it: one tool body of all the shapes, folded into that
    // body's boolean step (Unfold makes it an object); not on a linked copy (its booleans sit by its source)
    const into = bodies.find((b) => b.id === r.target.body);
    if (into && !into.link && (r.op === 'join' || r.op === 'cut')) {
      const source: ExtrudeSource = { kind: 'sketch', sketch: id, shapes: ids, ...(r.areas ? { areas: r.areas } : {}) };
      const pulled: Feature = { id: newId(), type: 'extrude', source, ...depthOf(r.depth, r.depthTyped), ...back, mode: 'add', through: false };
      const tool: Body = { ...newBody(bodies.length, [pulled], into.group), name: `${into.name} ${r.op}`, folded: true };
      const step: Feature = { id: newId(), type: 'boolean', op: r.op === 'cut' ? 'subtract' : 'union', body: tool.id };
      bodies = [...bodies.map((b) => (b === into ? { ...b, features: [...b.features, step] } : b)), tool];
      return { doc: { ...doc, sketches, bodies, joints }, id, ids, made: [into.id] };
    }
    // else new bodies, one per piece of shapes that do not overlap or touch
    const lookup = paramLookup(doc.params);
    const shown = sketch.shapes.filter((q) => ids.includes(q.id) && q.kind !== 'line').map((q) => resolve(q, lookup, '', new Map()) as DrawnProfile & { id: string });
    const parts = pieces(shown);
    // picked areas: each with the piece of its first shape (areas that lines enclose stay together)
    const areaParts = new Map<number, Area[]>();
    for (const a of r.areas ?? []) {
      const k = a.at || !a.in.length ? -1 : parts.findIndex((p) => p.includes(a.in[0]));
      (areaParts.get(k) ?? areaParts.set(k, []).get(k)!).push(a);
    }
    // on a base plane the bodies share the sketch's group (so both count from the same origin); drawn on a body, its group;
    // a sketch another body is pulled from (and so moves with): placed as that body, where the sketch is shown
    const on = sketch.plane.kind === 'cap' || sketch.plane.kind === 'side' ? sketch.plane.body : null;
    const host = doc.bodies.find((b) => b.id === (on ?? t.body));
    const carried = carriedPlace({ ...doc, sketches }, id);
    const group = carried ? carried.group : sketch.plane.kind === 'base' ? sketch.group : (host?.group ?? null);
    const made = (r.areas ? [...areaParts.values()].map((areas) => ({ shapes: ids, areas })) : parts.map((shapes) => ({ shapes, areas: undefined }))).map(({ shapes, areas }, k): Body => {
      const source: ExtrudeSource = { kind: 'sketch', sketch: id, shapes, areas };
      const feature: Feature = { id: newId(), type: 'extrude', source, ...depthOf(r.depth, r.depthTyped), ...back, mode: 'add', through: false };
      return { ...newBody(bodies.length + k, [feature], group), ...carried };
    });
    // drawn on a moving part of a joint: they move with it, beside it in the joint (in its moving group: by the group)
    const joint = on && doc.joints.find((j) => j.children.includes(on));
    if (joint) joints = doc.joints.map((j) => (j === joint ? { ...j, children: [...j.children, ...made.map((b) => b.id)] } : j));
    bodies = [...bodies, ...made];
    return { doc: { ...doc, sketches, bodies, joints }, id, ids, made: made.map((b) => b.id) };
  }
  return { doc: { ...doc, sketches, bodies, joints }, id, ids, made: null };
}

/** An extrusion's depth as stored: positive, `flip` when it goes the other way (`typed`: as typed). */
function depthOf(mm: number, typed?: string): { depth: Expr; flip?: true } {
  const depth = len(mm, typed);
  return mm < 0 ? { depth: { ...depth, e: negated(depth.e) }, flip: true } : { depth };
}

function profileOf(drawn: Drawn): Profile {
  const profile = shapeOf(drawn);
  return drawConstruction ? { ...profile, construction: true } : profile;
}

/** Points as stored: mm to 6 decimals (a point snapped onto a curve stays on it within 5e-7 mm). */
const roundPts = (pts: [number, number][]) => pts.map(([x, y]) => [+x.toFixed(6), +y.toFixed(6)] as [number, number]);
const roundCurves = (curves: (Curve | null)[]) => curves.map((c) => (!c ? null : 'c1' in c ? { c1: roundPts([c.c1])[0], c2: roundPts([c.c2])[0] } : { mid: roundPts([c.mid])[0] }));

function shapeOf({ profile: p, typed: t, sides }: Drawn): Profile {
  const id = newId();
  if (p.kind === 'rect') return { id, kind: 'rect', x: len(p.x), y: len(p.y), w: len(p.w, t.w), h: len(p.h, t.h), r: len(p.r), rot: ex(fmt(p.rot)) };
  if (p.kind === 'circle') return { id, kind: 'circle', x: len(p.x), y: len(p.y), d: len(p.d, t.d) };
  if (p.kind === 'ngon') return { id, kind: 'ngon', x: len(p.x), y: len(p.y), d: len(p.d, t.d), sides: ex(t.sides ?? fmt(p.sides)), rot: ex(fmt(p.rot)) };
  const u = history.current.units;
  const asked = (text: string | undefined) => (text === undefined ? {} : { e: text, u });
  const sizes = sides?.map((c) =>
    !c ? null : { ...(c.l !== undefined ? { l: asked(c.l) as Expr } : {}), ...(c.d !== undefined ? { d: asked(c.d) as Expr } : {}), ...(c.deg !== undefined ? { deg: ex(c.deg), base: c.base } : {}) },
  );
  const path = { pts: roundPts(p.pts), ...(p.curves ? { curves: roundCurves(p.curves) } : {}), ...(sizes?.some(Boolean) ? { sizes } : {}) };
  return p.kind === 'line' ? { id, kind: 'line', ...path, ...(lifted(p) ? { z: p.z!.map((z) => +z.toFixed(6)) } : {}) } : { id, kind: 'polygon', ...path, r: len(p.r), rot: ex(fmt(p.rot)) };
}

/** Title block `id` as the one new pages and designs get (this browser): a copy of it with its sketches (its lines). */
function rememberBlock(id: string) {
  const doc = history.current;
  const own = doc.titleBlocks?.some((b) => b.id === id);
  const sketches = doc.sketches.filter((s) => s.plane.kind === 'sheet' && s.plane.sheet === id);
  try {
    localStorage.setItem('makermaker.titleBlock', JSON.stringify(own ? { block: titleBlockOf(doc, id), sketches } : { id }));
  } catch {
    // no storage: new pages take the last page's
  }
}

/** The title block chosen last (see `rememberBlock`): `doc` with it and its sketches if it lacks them, its id; null: none kept. */
function rememberedBlock(doc: Doc): { doc: Doc; id: string } | null {
  let kept: { id?: string; block?: TitleBlock; sketches?: Sketch[] } | null = null;
  try {
    kept = JSON.parse(localStorage.getItem('makermaker.titleBlock') ?? 'null');
  } catch {
    return null;
  }
  if (!kept) return null;
  if (!kept.block) return kept.id ? { doc, id: kept.id } : null;
  const block = kept.block;
  if (doc.titleBlocks?.some((b) => b.id === block.id)) return { doc, id: block.id };
  return { doc: { ...doc, titleBlocks: [...(doc.titleBlocks ?? []), block], sketches: [...doc.sketches, ...(kept.sketches ?? []).filter((s) => !doc.sketches.some((x) => x.id === s.id))] }, id: block.id };
}

/** The Detail tool on a page: the circle tool's circles go to it (see `detailCircle`), not into a sketch. */
let detailing = false;

function stopTool() {
  if (projecting) viewer.cancelFacePick(); // Project ends
  if (detailing) (detailing = false), drawings.detailOff();
  [sketchGroup, viewer.drawFrame] = [null, null]; // a new sketch's group, if it was not made
  viewer.stopTool();
  extruding = null;
  extrudeRun++;
  toolMode = null;
  toolHint = null;
}

const toolHost: ToolHost = {
  ball(ball) {
    addSphere(ball);
    stopTool(); // else the tool's start again would be its next mode
    startTool('sphere');
  },
  measure: (use, done) => measureTool(use, done),
  length,
  number,
  lengthText: (mm) => `${fmt(mm / UNITS[history.current.units])}${history.current.units}`,
  /**
   * Tools stay on until Esc: in sketch mode a shape stays flat and the tool goes on; a direct shape left flat enters
   * sketch mode on its sketch, a pulled one starts the tool again; after a pull (E) the next face can be picked. A
   * picked plane gets a new sketch.
   */
  done(result) {
    const [was, kind] = [toolMode, viewer.activeTool];
    if (!result) return stopTool(), render();
    if (result.sphere) {
      toolHost.ball(result.sphere);
      return;
    }
    if (result.point) return drawings.textAt([result.point[0], result.point[1]], result.tip && [result.tip[0], result.tip[1]], result.elbow && [result.elbow[0], result.elbow[1]]);
    const q = result.drawn?.profile;
    if (detailing && q?.kind === 'circle') {
      // the first circle drawn: the second is drawn on the page itself (its scale shown while sized)
      if (drawings.detailCircle([q.x, q.y], q.d / 2)) (detailing = false), stopTool();
      return render();
    }
    if (was === 'plane') {
      const group = sketchGroup; // stopping the tool forgets it
      stopTool();
      // a click on a sketch (its shapes, or the plane it lies on) opens it
      if (result.target.sketch) return enterSketch(result.target.sketch);
      return newSketch(result.target, group);
    }
    const id = sketched(result);
    if (was === 'draw') return;
    stopTool();
    if (was === 'direct' && !result.depth && !result.back) return enterSketch(id, kind);
    if (sketching) exitSketch(); // an extrusion finishes the sketch
    if (was === 'direct' && kind) startTool(kind);
    else void startExtrude();
  },
  // the last shape drawn stays lit until the next one begins
  started() {
    if (!shapeSel.length) return;
    shapeSel = [];
    showSelection();
  },
  // the hint shows in the floating panel and the footer only (see showNote): nothing else to redraw
  hint(text) {
    if (text === toolHint) return;
    toolHint = text;
    showNote();
  },
  cursorTip: (text, more) => tips.cursorTip(text, more),
  cursorTipRect: () => tips.cursorTipRect(),
  construction: () => drawConstruction,
  toggleConstruction: () => ((drawConstruction = !drawConstruction), render()),
  modeChanged: () => render(),
  hide: (id) => toggleVisible([id]),
};

/** New sketch objects are drawn as construction lines (follows the last switch of an object, or the X key). */
let drawConstruction = false;

/** Switches what new sketch objects are drawn as; with sketch objects selected, they switch to it too. */
function toggleConstruction() {
  drawConstruction = !drawConstruction;
  const doc = history.current;
  const k = doc.sketches.findIndex((s) => s.id === activeSketch());
  if (k >= 0 && shapeSel.length) commit(setIn(doc, ['sketches', String(k), 'shapes'], doc.sketches[k].shapes.map((q) => (shapeSel.includes(q.id) ? { ...q, construction: drawConstruction } : q))));
  else if (!viewer.activeTool) notify(drawConstruction ? 'The next shapes are construction lines' : 'The next shapes are normal shapes');
  viewer.noteDrawMode();
}

/** The `count`-th body at the origin (of `group`), with a colour from a small palette. */
function newBody(count: number, features: Feature[], group: string | null = null, kind = 'Body', palette = ['#d8c3a0', '#a9c4d8', '#b8cfa1', '#d9a98f', '#c7b3dc', '#e3d48f']): Body {
  return { id: newId(), name: `${kind} ${count + 1}`, group, rotation: unturned(), color: palette[count % palette.length], visible: true, position: [len(0), len(0), len(0)], features, link: null };
}

/** A new, empty sketch at a picked target (the `count`-th sketch). */
function sketchAt(t: Target, count: number): Sketch {
  const plane: SketchPlacement = t.placement.kind === 'base' ? { ...t.placement, offset: len(t.placement.offset) } : t.placement;
  return { id: newId(), name: `Sketch ${count + 1}`, group: null, plane, shapes: [], groups: [], visible: true };
}

/** A sphere body centred where it was drawn. */
function addSphere({ center, d, typed }: NonNullable<SketchResult['sphere']>) {
  const doc = history.current;
  const sphere: Feature = { id: newId(), type: 'sphere', x: len(center[0]), y: len(center[1]), z: len(center[2]), d: len(d, typed) };
  const body = newBody(doc.bodies.length, [sphere], null, 'Ball');
  [selected, shapeSel] = [[body.id], []];
  commit({ ...doc, bodies: [...doc.bodies, body] });
}

/** R / C / N / P: in sketch mode into its sketch (flat), else one shape that is pulled right away. O: a sphere (not in sketch mode). */
/** Starts drawing tool `kind`; `button`: its toolbar button, which, pressed again, steps to its next drawing mode (its key keeps the mode). */
function startTool(kind: ToolKind, button = false) {
  if (viewer.activeTool === kind && (!button || viewer.nextDrawMode())) return;
  if (projecting) viewer.cancelFacePick(); // Project ends
  if (kind === 'sphere' && sketching) exitSketch();
  const s = viewer.sketches.find((v) => v.id === sketching);
  if (s) viewer.startTool(kind, toolHost, { kind: 'draw', target: { ...targetOf(s), body: null } });
  else viewer.startTool(kind, toolHost);
  toolMode = s ? 'draw' : 'direct';
  render();
}

/** `x` (`mm` now) changed by `by` mm: a plain number stays one, an expression gets `+ by` (`ply` becomes `ply + 5`). */
const plus = (x: Expr, mm: number, by: number) => lengthBy(x, mm, by, history.current.units);

/** A line's or polygon's sides' sizes after it changed from `old` to `next` (mm): as expressions, `+ delta`; an angle no longer right goes. */
function sizesAfter(shape: Extract<Profile, { pts: unknown }>, old: DrawnProfile, next: DrawnProfile) {
  if (!shape.sizes || !('pts' in old) || !('pts' in next) || old.pts.length !== next.pts.length) return undefined;
  return shape.sizes.map((s, i) => {
    if (!s) return null;
    const [a, b] = [sideNow(old, i), sideNow(next, i)];
    const { deg, base, ...out } = s;
    if (out.l) out.l = plus(out.l, a.l, b.l - a.l);
    if (out.d && a.d !== null && b.d !== null) out.d = plus(out.d, a.d, b.d - a.d);
    // an arc's sweep, a straight side's direction
    const kept = a.sweep !== null && b.sweep !== null ? Math.abs(a.sweep - b.sweep) < 1e-3 : Math.abs(a.dir - b.dir) < 1e-3;
    return deg && kept ? { ...out, deg, base } : out;
  });
}

/**
 * `shape` changed from `old` to `next` (mm): `keep` values are written as typed, other changed lengths keep their
 * expressions (`+ delta`), corners are plain numbers.
 */
function rewrite(shape: Profile, old: DrawnProfile, next: DrawnProfile, keep: Record<string, Expr> = {}): Profile {
  const out = { ...shape } as Record<string, unknown>;
  const was = old as Record<string, unknown>;
  for (const [key, v] of Object.entries(next))
    if (keep[key]) out[key] = keep[key];
    else if (key === 'pts') out.pts = roundPts(v as [number, number][]);
    else if (key === 'curves') out.curves = roundCurves(v as (Curve | null)[]);
    else if (typeof v === 'number' && !UNITLESS.includes(key)) out[key] = plus(out[key] as Expr, was[key] as number, v - (was[key] as number));
  if (shape.kind === 'polygon' || shape.kind === 'line') out.sizes = sizesAfter(shape, old, next);
  return out as Profile;
}

viewer.shapeRefs = shapeRefs;
/** Per shape (by id): whether its width and height change together. */
const linkedSizes = new Set<string>();

/**
 * A shape field typed or scrubbed (the shape at `path`): X / Y place the reference point, size and turn keep it
 * where it is; `live`: replaces the current undo step.
 */
function transformShape(path: string[], field: ShapeField, value: Expr, live: boolean) {
  const doc = history.current;
  const shape = getIn(doc, path) as Profile;
  const lookup = paramLookup(doc.params);
  const errors = new Map<string, string>();
  const v = resolve(value, lookup, field, errors) as number;
  if (errors.size) return fail(errors.get(field)!);
  const old = resolve(shape, lookup, '', new Map()) as DrawnProfile;
  const [w, h] = sizeOf(old);
  const ref = refOf(shape.id);
  const linkSize = linkedSizes.has(shape.id);
  let next: DrawnProfile;
  const keep: Record<string, Expr> = { [field]: value };
  if (field === 'x' || field === 'y') {
    const at = anchorAt(old, ref);
    at[field === 'x' ? 0 : 1] = v;
    next = placed(old, ref, at);
    if (!centred(old, ref)) delete keep[field]; // the stored centre is not what was typed
  } else if (field === 'rot') next = turnedTo(old, ref, v);
  else {
    // L or W below 0, typed: as big, the other way from the reference point (stored positive); meanwhile (scrubbing) not at all
    const flip = (field === 'w' || field === 'h') && v < 0;
    if (flip && live) return;
    const a = Math.abs(v);
    const size: [number, number] = field === 'd' ? [v, v] : field === 'w' ? [a, linkSize && w ? (h * a) / w : h] : [linkSize && h ? (w * a) / h : w, a];
    next = sizedTo(old, ref, size);
    if (flip) {
      const other: [number, number] = field === 'w' ? [-ref[0], ref[1]] : [ref[0], -ref[1]];
      next = placed(next, other, anchorAt(old, ref));
      keep[field] = { ...value, e: negated(value.e) };
    }
  }
  const changed = setIn(doc, path, rewrite(shape, old, next, keep));
  if (live) history.replace(changed);
  else history.push(changed);
  update();
}

/** A size of a line's or polygon's side set (`d`: an arc's, moving as its middle handle does; a free arc stays at least as wide as its ends): its points follow, the formula stays. */
function setSide(path: string[], side: number, key: 'l' | 'deg' | 'd', value: Expr, live: boolean) {
  const doc = history.current;
  const shape = getIn(doc, path) as Extract<Profile, { pts: unknown }>;
  const sizes = Array.from({ length: shape.pts.length }, (_, k) => shape.sizes?.[k] ?? null);
  sizes[side] = { ...sizes[side], [key]: value };
  const errors = new Map<string, string>();
  const asked = resolve({ ...shape, sizes }, paramLookup(doc.params), '', errors) as unknown as Extract<DrawnProfile, { pts: unknown }>;
  if (errors.size) return fail([...errors.values()][0]);
  if (key !== 'deg' && !(asked.sizes![side]![key]! > 0)) return fail(`${key === 'd' ? 'A diameter' : 'A length'} above 0`);
  const next = sizedAround(asked, shapeRefs.get(shape.id));
  // a plain number it could not reach: what it reached
  const reached = sideNow(next, side).d;
  if (key === 'd' && reached !== null && isPlain(value.e)) sizes[side] = { ...sizes[side], d: len(reached) };
  const changed = setIn(doc, path, { ...shape, sizes, pts: roundPts(next.pts), ...(next.curves ? { curves: roundCurves(next.curves) } : {}) });
  if (live) history.replace(changed);
  else history.push(changed);
  update();
}

/** The reference point is the stored centre: X / Y fields then edit the stored expressions. */
const centred = (p: DrawnProfile, ref: [number, number]) => !ref[0] && !ref[1] && p.kind !== 'polygon' && p.kind !== 'line';

/** Drags a finish's size from `at` (up: bigger; past 0 a fillet turns into a chamfer and back); release or a click ends it. */
function dragFinish(body: string, feature: string, at: Vector3) {
  const before = history.current;
  const i = stepsOf(before, body);
  const j = before.bodies[i]?.features.findIndex((f) => f.id === feature) ?? -1;
  const f = before.bodies[i]?.features[j];
  if (f?.type !== 'finish') return;
  // fillets count up from 0, chamfers down: dragging past 0 turns one into the other
  const mm = evalLength(f.size, paramLookup(before.params));
  const start = f.mode === 'fillet' ? mm : -mm;
  for (const kind of ['fillet', 'chamfer']) finishMax.delete(`${feature} ${kind}`); // learnt again while dragging
  const apply = (d: number) => {
    const v = clamped(feature, start + d);
    const mode = v >= 0 ? 'fillet' : 'chamfer';
    const size = mode === f.mode ? plus(f.size, mm, Math.max(Math.abs(v), 0.1) - mm) : len(Math.max(Math.abs(v), 0.1)); // same kind: the expression stays
    return setIn(before, ['bodies', String(i), 'features', String(j)], { ...f, mode, size });
  };
  let pushed = false;
  viewer.startFacePull(
    toolHost,
    viewer.screenDir(0, 1).toArray(),
    at,
    (d, phase) => {
      if (phase === 'cancel') {
        if (pushed) history.undo();
        stopTool();
        return update();
      }
      if (pushed || Math.abs(d) >= 0.1) {
        if (pushed) history.replace(apply(d));
        else history.push(apply(d));
        pushed = true;
        update();
      }
      if (phase === 'done') stopTool(), render();
    },
    {
      hint: 'Drag up: bigger, down: smaller · past 0 a fillet turns into a chamfer and back · [{constrain}] coarse · [{precise}] precise · type a change · release or [{confirm}]: done · [{cancel}] Abort',
      label: (d, typed) => {
        const v = clamped(feature, start + d);
        return `${v >= 0 ? 'Fillet' : 'Chamfer'} ${typed === undefined ? Math.abs(v).toFixed(2) : caret(typed)}`;
      },
      endOnUp: true,
    },
  );
}

/**
 * How a face pushes or pulls `doc` by `mm` along its outward normal: an end face changes its extrusion's depth, a side
 * moves that side of its shape (in the sketch, if linked and no other body is made from that shape); values keep their
 * expressions. Any other face gets a Push / pull step (round: a Diameter step). Null: a finish's face.
 */
function facePull(doc: Doc, face: FaceItem): ((d: Doc, mm: number) => Doc) | null {
  const features = built.get(face.body);
  const pl = bodyPlace(face.body);
  const pull = facePullOnly(doc, face, features, pl);
  if (!pull) return null;
  // the finishes' picked edges on that face go along with it
  const [at, n, i] = [unplaced(pl, face.point.toArray()), norm(unplaced(pl, face.n.toArray(), true)), stepsOf(doc, face.body)];
  return (d, mm) => movedEdges(pull(d, mm), i, at, n, mm);
}

/**
 * The finishes of body `i` with their picked edges (and left out edges) where a face moved: their points on its plane
 * (through `at`, square to `n`, body coordinates) moved `mm` along `n`; a straight edge stays straight between its ends.
 */
function movedEdges(doc: Doc, i: number, at: V3, n: V3, mm: number, tol = 0.01): Doc {
  const move = (p: V3): V3 => (Math.abs(dot(sub(p, at), n)) < tol ? add(p, scale(n, mm)) : p);
  const straight = (pts: V3[]) => pts.length < 3 || pts.every((p) => Math.hypot(...cross(sub(p, pts[0]), norm(sub(pts.at(-1)!, pts[0])))) < tol);
  const line = (pts: V3[]): V3[] => {
    const [a, b] = [move(pts[0]), move(pts.at(-1)!)];
    return straight(pts) ? pts.map((_, k) => add(a, scale(sub(b, a), k / (pts.length - 1 || 1)))) : pts.map(move);
  };
  const features = doc.bodies[i].features.map((f) => (f.type === 'finish' && typeof f.edges === 'object' ? { ...f, edges: { ...f.edges, pts: f.edges.pts.map(line) }, skip: f.skip.map(move) } : f));
  return setIn(doc, ['bodies', String(i), 'features'], features);
}

/** Whether a body but `doc.bodies[bi]` makes anything from shape `shape` of sketch `sketch` (linked copies share `bi`'s steps). */
function shapeShared(doc: Doc, bi: number, sketch: string, shape: string): boolean {
  const is = (s: { sketch: string; shape: string }) => s.sketch === sketch && s.shape === shape;
  return doc.bodies.some(
    (b, i) =>
      i !== bi &&
      b.features.some((f) => {
        if (f.type === 'extrude' || f.type === 'revolve') return f.source.kind === 'sketch' && f.source.sketch === sketch && f.source.shapes.includes(shape);
        if (f.type === 'loft') return f.sections.some(is);
        if (f.type === 'sweep') return is(f.profile) || is(f.path);
        return f.type === 'bulge' && f.on.kind === 'sketch' && f.on.sketch === sketch && f.on.shapes.includes(shape);
      }),
  );
}

/** A Diameter step for round face `round` (world) of a body placed at `pl`, at Ø `d` mm (0: a hole filled). */
const diameterStep = (pl: Place, round: NonNullable<FaceItem['round']>, d: number, id = newId()): Feature => ({ id, type: 'diameter', at: unplaced(pl, round.at.toArray()), dir: unplaced(pl, round.dir.toArray(), true), r: round.r, length: round.length, inside: !round.shaft, d: len(d) });

/** Picked walls of holes filled: a Diameter step at Ø 0 each (in the steps they belong to), one undo step. */
function fillHoles(faces: FaceItem[]) {
  let doc = history.current;
  for (const f of faces) {
    const i = stepsOf(doc, f.body);
    doc = setIn(doc, ['bodies', String(i), 'features'], [...doc.bodies[i].features, diameterStep(bodyPlace(f.body), f.round!, 0)]);
  }
  viewer.dropPicked();
  commit(doc);
}

/** How pulling a face (`face`) by mm changes the document, edges aside (see `facePull`); null: it cannot be pulled. */
function facePullOnly(doc: Doc, face: FaceItem, features: BuildFeature[] | undefined, pl: Place): ((d: Doc, mm: number) => Doc) | null {
  // any other flat face: a Push / pull step of its own (in the steps it belongs to: a linked copy's source's); a round
  // one a Diameter step (pulled out of a hole: smaller, out of a shaft: bigger)
  const push = () => {
    if (face.finish) return null;
    const [i, id] = [stepsOf(doc, face.body), newId()];
    const round = face.round;
    if (round) return (d: Doc, mm: number) => setIn(d, ['bodies', String(i), 'features'], [...d.bodies[i].features, diameterStep(pl, round, 2 * Math.max(0.01, round.r + (round.shaft ? mm : -mm)), id)]);
    const step = (mm: number): Feature => ({ id, type: 'push', at: unplaced(pl, face.point.toArray()), n: unplaced(pl, face.n.toArray(), true), distance: len(mm) });
    return (d: Doc, mm: number) => setIn(d, ['bodies', String(i), 'features'], [...d.bodies[i].features, step(mm)]);
  };
  const hit = features && faceAt(features, unplaced(pl, face.point.toArray()), unplaced(pl, face.n.toArray(), true));
  if (!hit) return push();
  const bi = doc.bodies.findIndex((b) => b.features.some((f) => f.id === hit.feature));
  const fi = doc.bodies[bi]?.features.findIndex((f) => f.id === hit.feature) ?? -1;
  const feature = doc.bodies[bi]?.features[fi];
  if (feature?.type !== 'extrude') return push();
  const lookup = paramLookup(doc.params);
  const featurePath = ['bodies', String(bi), 'features', String(fi)];
  const flip = feature.flip ? -1 : 1; // the stored depth against the way it grows
  if (hit.kind === 'cap') {
    const src = feature.source;
    if (hit.back && !feature.back) {
      // its own shapes on a base plane: the plane moves out, H grows as much (no Back); from a sketch: as before
      if (src.kind === 'sketch' || src.plane.kind !== 'base') return push();
      const off = src.plane.offset;
      const [d0, o0] = [feature.depth, off].map((x) => resolve(x, lookup, '', new Map()) as number);
      const s = Math.sign(flip * d0) || 1;
      return (d, mm) => setIn(setIn(d, [...featurePath, 'depth'], plus(feature.depth, d0, flip * s * mm * hit.rate)), [...featurePath, 'source', 'plane', 'offset'], plus(off, o0, -s * mm * hit.rate));
    }
    // the end face changes the depth (flipped: the other way), the face behind the plane how far it reaches back
    const key = hit.back ? 'back' : 'depth';
    const value = feature[key] ?? len(0);
    const mm0 = resolve(value, lookup, '', new Map()) as number;
    const k = hit.back ? 1 : flip;
    return (d, mm) => setIn(d, [...featurePath, key], plus(value, mm0, k * mm * hit.rate));
  }
  const src = feature.source;
  // a shape other bodies are made from too stays as it is: a step of this body's own
  if (src.kind === 'sketch' && shapeShared(doc, bi, src.sketch, hit.shape)) return push();
  const k = src.kind === 'sketch' ? doc.sketches.findIndex((s) => s.id === src.sketch) : -1;
  const list = src.kind === 'sketch' ? (doc.sketches[k]?.shapes ?? []) : src.profiles;
  const j = list.findIndex((q) => q.id === hit.shape);
  if (j < 0) return null;
  const path = src.kind === 'sketch' ? ['sketches', String(k), 'shapes', String(j)] : [...featurePath, 'source', 'profiles', String(j)];
  const old = resolve(list[j], lookup, '', new Map()) as DrawnProfile;
  return (d, mm) => setIn(d, path, rewrite(list[j], old, pushed(old, hit.edge, mm * hit.rate)));
}

/**
 * A new sketch on flat face `face` (the `count`-th), its outline and holes drawn in it (the outline first), with where it
 * sits; null: no place or outline found.
 */
async function faceSketch(face: FaceItem, count: number) {
  const t = placeOn({ body: face.body, point: face.point, normal: face.n.clone().negate() } as PickedFace, true);
  const steps = built.get(face.body);
  if (!t || !steps) return null;
  const pl = bodyPlace(face.body);
  const frame = { o: unplaced(pl, t.frame.o), x: unplaced(pl, t.frame.x, true), y: unplaced(pl, t.frame.y, true) };
  const loops = await kernel.outline(face.body, steps, unplaced(pl, face.point.toArray()), unplaced(pl, face.n.toArray(), true), frame);
  if (!loops.length) return null;
  const shapes = loops.map((l): Profile => (l.circle ? { id: newId(), kind: 'circle', x: len(l.circle.c[0]), y: len(l.circle.c[1]), d: len(2 * l.circle.r) } : { id: newId(), kind: 'polygon', pts: roundPts(l.pts), ...(l.curves.some(Boolean) ? { curves: roundCurves(l.curves) } : {}), r: len(0), rot: ex('0') }));
  return { t, sketch: { ...sketchAt({ ...t, sketch: null }, count), shapes } };
}

/**
 * Flat faces pulled into new bodies, `depth` out of them (`back` behind): each its outline and holes as a new sketch on
 * it (as if drawn there), pulled; one undo step, the bodies selected. A face with no outline found is left out.
 */
async function facesAsBodies(faces: FaceItem[], depth: number, back: number) {
  const doc0 = history.current;
  let doc = doc0;
  const made: string[] = [];
  for (const face of faces) {
    const on = await faceSketch(face, doc.sketches.length);
    if (!on) continue;
    const { t, sketch } = on;
    const shapes = sketch.shapes;
    // its plane may face into the body (a face behind an extrusion's plane): the pull still goes out of the face
    const way = new Vector3(...t.frame.n).dot(face.n) < 0 ? -1 : 1;
    const out = withSketched({ ...doc, sketches: [...doc.sketches, sketch] }, { target: { ...t, sketch: sketch.id }, shapes: shapes.map((q) => q.id), areas: [{ in: [shapes[0].id], out: shapes.slice(1).map((q) => q.id) }], depth: way * depth, back, op: 'new' });
    doc = out.doc;
    made.push(...(out.made ?? []));
  }
  if (history.current !== doc0) return; // changed meanwhile
  if (!made.length) return fail('No outline found on that face');
  [selected, shapeSel] = [made, []];
  commit(doc);
}

/** Areas of the shown sketches by id, kept while their shapes stay the same. */
const areaCache = new Map<string, { key: string; areas: AreaMesh[] }>();

async function areasOf(s: ViewSketch) {
  const shapes = s.shapes.filter((q) => !q.construction);
  const key = JSON.stringify(shapes);
  const kept = areaCache.get(s.id);
  if (kept?.key === key) return kept.areas;
  const areas = shapes.length ? await kernel.areas(shapes) : [];
  areaCache.set(s.id, { key, areas });
  return areas;
}

/** A shown sketch as the place to draw or pull on. */
const targetOf = (s: ViewSketch, name = 'the sketch'): Target => ({ sketch: s.id, placement: s.placement, frame: s.frame, body: s.placement.kind === 'cap' || s.placement.kind === 'side' ? s.placement.body : null, name });

/**
 * Extrude: picks faces of extrusions and areas of the shown sketches, then pulls them all by one distance (one undo
 * step): each sketch's areas become new bodies, each face pushes or pulls its extrusion. `faces`, or `sketch` (all its
 * areas), are picked already and pull at once; `focus`: the sketch in sketch mode. The tool stays on until Esc.
 */
async function startExtrude(start: { faces?: FaceItem[]; sketch?: string; shapes?: string[]; focus?: string } = {}) {
  stopTool();
  const run = extrudeRun;
  const groups = await Promise.all(viewer.sketches.map(async (s) => ({ target: targetOf(s), areas: await areasOf(s), picked: new Set<number>() })));
  if (run !== extrudeRun) return; // another tool started meanwhile
  const notPulled = "This face is not pushed or pulled (a fillet's or chamfer's: drag it for its size)";
  const accept = (f: FaceItem) => !!facePull(history.current, f) || (fail(notPulled), false);
  // the faces pull live: from the document before, as built then
  let pulls: { before: Doc; by: ((d: Doc, mm: number) => Doc)[] } | null = null;
  const pulledFaces = (faces: FaceItem[], mm: number) => {
    pulls ??= { before: history.current, by: faces.map((f) => facePull(history.current, f)!) };
    return pulls.by.reduce((d, by) => by(d, mm), pulls.before);
  };
  const undoLive = () => {
    if (pulls && history.current !== pulls.before) (history.undo(), update());
    pulls = null;
  };
  extruding = viewer.startExtrude(
    toolHost,
    {
      accept,
      live(faces, mm) {
        const was = pulls;
        const next = pulledFaces(faces, mm);
        if (was) history.replace(next);
        else history.push(next);
        update();
      },
      cancel: undoLive,
      resize: (f) => (stopTool(), dragFinish(f.body, f.finish!, f.point)),
      done(r) {
        if (!r) return stopTool(), render();
        // faces into new bodies: the faces' live pull taken back first (it grew their own body meanwhile)
        if (r.op === 'new' && r.faces.length && !r.groups.length) return undoLive(), void facesAsBodies(r.faces, r.depth, r.back).then(() => startExtrude());
        let doc = r.faces.length ? pulledFaces(r.faces, r.depth) : history.current;
        undoLive(); // the faces' live step: replaced by the whole pull
        const made: string[] = [];
        for (const g of r.groups) {
          const out = withSketched(doc, { ...g, depth: r.depth, depthTyped: r.depthTyped, back: r.back, backTyped: r.backTyped, op: r.op });
          doc = out.doc;
          made.push(...(out.made ?? []));
        }
        if (made.length) [selected, shapeSel] = [made, []];
        commit(doc);
        if (sketching) exitSketch(); // an extrusion finishes the sketch
        void startExtrude();
      },
    },
    groups.filter((g) => g.areas.length),
    (start.faces ?? []).filter(accept),
    start.focus,
  );
  if (start.sketch && !extruding.pickSketch(start.sketch, start.shapes)) fail('Nothing to extrude there: closed shapes or faces lines enclose');
  toolMode = 'pull';
  render();
}

/** Sketch mode on a sketch: R / C / P draw flat into it (`kind` starts one); `look` turns the camera to its plane, its shapes in the middle. */
function enterSketch(id: string, kind: ToolKind | null = null, look = false) {
  const doc = history.current;
  // hidden (its eye, a group's, or all sketches'): shown first, then opened
  if (!viewer.sketches.some((v) => v.id === id) && doc.sketches.some((k) => k.id === id)) {
    const sketch = doc.sketches.find((k) => k.id === id)!;
    const groups = new Set<string>();
    for (let g = sketch.group; g && !groups.has(g); g = doc.groups.find((x) => x.id === g)?.parent ?? null) groups.add(g);
    hideAll.sketches = false;
    commit({ ...doc, sketches: doc.sketches.map((k) => (k.id === id ? { ...k, visible: true } : k)), groups: doc.groups.map((g) => (groups.has(g.id) ? { ...g, visible: true } : g)) });
  }
  const s = viewer.sketches.find((v) => v.id === id);
  if (!s) return;
  if (sketching !== id) sketchPath = [];
  sketching = id;
  [selected, shapeSel] = [[id], shapeSel];
  if (look) {
    const box = new Box3().setFromPoints(sketchHull(s).map((p) => new Vector3(...p)));
    viewer.lookAlong(new Vector3(...s.frame.n), box.isEmpty() ? undefined : box.getCenter(new Vector3()), box);
  }
  viewer.setSketchGrid(s.frame, s.placement.kind === 'base');
  showSelection();
  if (kind) startTool(kind);
}

/** Leaves sketch mode; a sketch left empty (and used by no body) goes, in the same undo step. `rebuild`: the bodies it held build. */
function exitSketch(rebuild = update) {
  const doc = history.current;
  const left = doc.sketches.find((x) => x.id === sketching);
  const empty = left && !left.shapes.length && !doc.bodies.some((b) => b.features.some((f) => sourceSketch(f) === left.id));
  sketching = null;
  sketchPath = [];
  solid = new Set();
  SketchTool.dropGuides();
  stopTool();
  viewer.setSketchGrid(null);
  if (!empty) return rebuild();
  selected = selected.filter((id) => id !== left.id);
  history.replace({ ...doc, sketches: doc.sketches.filter((x) => x !== left) });
  update();
}

/** New sketch: on the face clicked before (on a selected body), else pick a face or empty space (the base plane facing the camera). */
function startNewSketch() {
  if (sketching) exitSketch();
  // a group selected (or what is selected alone in one): the sketch goes in it, on its base planes (its own origin)
  const doc = history.current;
  const g = selected.length === 1 && doc.groups.some((x) => x.id === selected[0]) ? selected[0] : selectedGroup(doc);
  [sketchGroup, viewer.drawFrame] = [g, g ? groupPlace(g) : null];
  const placed = viewer.lastTarget();
  if (placed) return newSketch({ sketch: null, ...placed }, g);
  viewer.startTool(null, toolHost, { kind: 'plane' });
  // the three base planes at the origin, 120 % of the origin axes on screen at any zoom: a click sketches on one
  if (!g) viewer.setAidPlanes(basePlanesAt([0, 0, 0], [1, 1, 1], 'base').map((p) => ({ ...p, px: 1.2 * viewer.originPx })));
  toolMode = 'plane';
  render();
}

/** An empty sketch where the plane was picked, in sketch mode, the camera looking at it. */
function newSketch(t: Target, group: string | null = null) {
  const doc = history.current;
  const sketch = { ...sketchAt(t, doc.sketches.length), group: t.placement.kind === 'base' ? group : null };
  [sketchGroup, viewer.drawFrame] = [null, null];
  commit({ ...doc, sketches: [...doc.sketches, sketch] });
  enterSketch(sketch.id, 'rect', true);
}

/**
 * E: picks what is selected, to pull on Enter (more can be picked first): faces picked with Alt-click, a sketch's
 * selected shapes or all of them (inner ones holes; in sketch mode the view turns from flat at once), the face last
 * clicked on a selected body. With nothing selected it waits for picks.
 */
function extrude() {
  const picked = viewer.pickedFaceItems();
  // a round edge picked: its end (a cylinder's) or floor (a hole's) pulls, so it gets longer or deeper
  const rim = picked.length ? null : viewer.roundEdgeFace();
  // nothing along it (a hole through): its circle pulls from the face beside it, extrude starts again after
  if (rim === 'none') return viewer.pullRim(toolHost) ? ((toolMode = 'pull'), render()) : fail('Nothing to pull along this edge: no flat face beside it');
  const faces = rim ? [rim] : picked;
  if (faces.length) viewer.dropPicked();
  const id = activeSketch();
  const s = id ? viewer.sketches.find((v) => v.id === id) : undefined;
  if (id && !s) return fail('Show the sketch to extrude it');
  if (s && sketching) viewer.unflatten(new Vector3(...s.frame.n));
  const last = id || faces.length ? null : viewer.lastFaceItem();
  void startExtrude({ faces: faces.length ? faces : last && selected.includes(last.body) ? [last] : [], sketch: s?.id, shapes: shapeSel, focus: sketching ?? undefined });
}

/** Picks a face; a section lies on it, removing the side towards the camera. */
function newSection() {
  toolHint = 'Section: click a face · empty space: the base plane facing you · it removes what is in front · [{cancel}] Abort';
  sections.picking(true);
  render();
  viewer.pickFace((face) => {
    toolHint = null;
    sections.picking(false);
    if (!face) return render();
    const doc = history.current;
    const section = {
      id: newId(),
      name: `Section ${doc.sections.length + 1}`,
      origin: face.point.toArray(),
      normal: face.normal.toArray(),
      offset: len(0),
      enabled: true,
    };
    commit({ ...doc, sections: [...doc.sections, section] });
  }, false, false, null, true);
}

/** Custom section `i`'s turn axis in the view: the line set, else the line in its plane it turns around (null: none). */
function showSectionAxis(i: number | null) {
  const c = i === null ? undefined : history.current.sections[i];
  if (!c) return viewer.showAxis(null);
  const n = new Vector3(...c.normal);
  const x = new Vector3(0, 0, 1).cross(n);
  if (x.lengthSq() < 1e-6) x.set(1, 0, 0);
  const offset = resolve(c.offset, paramLookup(history.current.params), '', new Map());
  const at = c.axis ? new Vector3(...c.axis.at) : new Vector3(...c.origin).addScaledVector(n, Number.isFinite(offset) ? offset : 0);
  viewer.showAxis({ at, dir: (c.axis ? new Vector3(...c.axis.dir) : x).normalize(), what: '' }, at, 100);
}

/** The next click sets what a custom section turns around (shown while hovering); Esc keeps it. */
function sectionAxis(i: number) {
  toolHint = 'Click what the section turns around · an edge or line, or a circle (its centre) · [{cancel}] keeps it';
  render();
  const id = history.current.sections[i].id;
  viewer.pickAxis(
    (a) => {
      toolHint = null;
      tips.cursorTip(null);
      viewer.showAxis(null);
      const doc = history.current;
      if (a) commit({ ...doc, sections: doc.sections.map((c) => (c.id === id ? { ...c, axis: { at: a.at.toArray(), dir: a.dir.toArray() } } : c)) });
      else render();
    },
    (a) => {
      tips.cursorTip(a ? `${a.what}\nThe section turns around it` : null);
      viewer.showAxis(a, a?.at, 100);
    },
  );
}

function setMaterialOf(ids: string[], material: string | undefined) {
  commit(runCommand(history.current, 'material', { ids, ...(material ? { material } : {}) }).doc);
}

/** The selection's bodies and groups. */
const lookTargets = () => [...history.current.bodies, ...history.current.groups].filter((x) => selected.includes(x.id));

/** The materials dialog on the selection; `fresh`: it gets a new material of the file first. */
function materialsDialog(fresh = false) {
  const ids = () => lookTargets().map((x) => x.id);
  /** A change: one undo step for a whole drag. */
  const put = (next: Doc, live: boolean) => {
    if (live) history.replace(next);
    else history.push(next);
    update();
  };
  if (fresh && ids().length) put(newMaterialFor(history.current, ids(), newId()), false);
  openMaterials({
    saved: () => history.current.materials,
    surfaces: () => history.current.surfaces ?? [],
    target() {
      const list = lookTargets();
      return list.length > 1 ? `${list.length} objects` : (list[0]?.name ?? null);
    },
    current() {
      const [first] = lookTargets();
      return { material: first?.material, look: setLook(history.current, first) ?? plainLook('color' in first ? first.color : '#d8c3a0') };
    },
    assign: (material) => setMaterialOf(ids(), material),
    changeLook: (patch, live) => put(changeLook(history.current, ids(), patch, newId()), live),
    add(look) {
      const id = newId();
      commit({ ...history.current, materials: [...history.current.materials, { ...(look ?? plainLook('#d8c3a0')), id, name: `Material ${history.current.materials.length + 1}` }] });
      return id;
    },
    edit: (id, patch, live) => put({ ...history.current, materials: history.current.materials.map((m) => (m.id === id ? { ...m, ...patch } : m)) }, live),
    remove: (id) => commit(dropMaterial(history.current, id)),
    async importFiles(files) {
      try {
        const { materials, surfaces, missing } = await busyWith('Importing materials', () => readMaterials(files));
        const { doc, added } = addMaterials(history.current, materials, surfaces);
        commit(doc);
        notify(`Imported ${added} new material${added === 1 ? '' : 's'}${missing.length ? `; pictures not found: ${missing.join(', ')}` : ''}`, missing.length > 0);
      } catch (e) {
        notify(`Material import failed: ${(e as Error).message}`, true);
      }
    },
    say: (message, error) => notify(message, error),
    adopt(material, surfaces) {
      const { doc, ids } = addMaterials(history.current, [{ ...material, id: newId() }], surfaces);
      commit(doc);
      return ids[0];
    },
    async exportFile() {
      const { blob, ext } = await busyWith('Exporting materials', () => packMaterials(history.current.materials, history.current.surfaces));
      download(blob, `${project()}_materials.${ext}`);
    },
    light: renderLight,
  });
}

/** The photo spheres added in this browser, for every design (see `photolibrary`). */
let library: PhotoSphere[] = [];
void loadPhotos().then((photos) => {
  library = photos;
  update();
});
/** Those of this document and of this browser. */
const allPhotos = () => [...history.current.photos, ...library.filter((p) => !history.current.photos.some((x) => x.id === p.id))];

function settingsDialog(start?: 'light' | 'light-render') {
  openSettings(
    // the background shown and changed is the design's; changed, it is also the one new designs start with
    { ...settings, background: history.current.background ?? settings.background },
    (next) => {
      const remesh = next.meshDetail !== settings.meshDetail;
      const bg = next.background;
      if (bg !== (history.current.background ?? settings.background)) {
        const doc = history.current;
        const from = library.find((p) => p.id === bg.photo); // a photo sphere of this browser goes into the file with it
        commit({ ...doc, background: bg, photos: from && !doc.photos.some((p) => p.id === from.id) ? [...doc.photos, from] : doc.photos });
      }
      const font = next.paperFont !== settings.paperFont || next.dateFormat !== settings.dateFormat;
      settings = next;
      applySettings();
      if (font) drawings.changed(); // pages in the new font or date format
      if (remesh) {
        kernel.setTolerance(next.meshDetail);
        update();
      }
    },
    {
      units: () => history.current.units,
      setUnits: (units) => commit({ ...history.current, units }),
      decimals: () => history.current.decimals,
      setDecimals: (decimals) => commit({ ...history.current, decimals }),
      dimStyle: () => history.current.dimStyle,
      setDimStyle: (dimStyle) => commit({ ...history.current, dimStyle }),
      renderLight: docRenderLight,
      setRenderLight(light) {
        // one undo step while the dialog keeps changing it
        const next = { ...history.current, renderLight: light };
        if (history.current === lightStep) history.replace(next);
        else history.push(next);
        lightStep = history.current;
        update();
      },
      photos: allPhotos,
      addPhoto,
      removePhoto(id) {
        library = library.filter((p) => p.id !== id);
        void dropPhoto(id);
        commit({ ...history.current, photos: history.current.photos.filter((p) => p.id !== id) });
      },
    },
    start,
  );
}

/** The document's render light, and the light renders take. */
const docRenderLight = () => history.current.renderLight ?? DEFAULT_RENDER_LIGHT;
const renderLight = () => effectiveLight(docRenderLight().same ? settings.light : docRenderLight());
/** The document the render light last changed: changing it again then stays in that undo step. */
let lightStep: Doc | null = null;

/** Keeps a photo sphere in the document, its long side at most 4096 px (it travels with every saved version). */
async function addPhoto(file: File) {
  const bitmap = await createImageBitmap(file);
  const k = Math.min(1, 4096 / bitmap.width);
  const canvas = Object.assign(document.createElement('canvas'), { width: Math.round(bitmap.width * k), height: Math.round(bitmap.height * k) });
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  if (Math.abs(bitmap.width / bitmap.height - 2) > 0.1) notify(`${file.name} is not about 2:1: a photo sphere covers all around, so this one looks stretched`);
  bitmap.close();
  const photo: PhotoSphere = { id: newId(), name: file.name.replace(/\.[^.]*$/, ''), data: canvas.toDataURL('image/jpeg', 0.85) };
  commit({ ...history.current, photos: [...history.current.photos, photo] });
  library = [...library, photo];
  await keepPhoto(photo);
  return photo.id;
}

/** Autosave writes in place a moment after the last change, a version only every `every` ms; it needs a file handle. */
function scheduleAutosave(delay = 1500, every = 5 * 60_000) {
  clearTimeout(autosaveTimer);
  if (!autosave || !file.handle || history.current === file.saved) return;
  autosaveTimer = window.setTimeout(
    () =>
      run(async () => {
        // a file opened (not saved) here may only be read: writing needs a click first
        const handle = file.handle!;
        if (!(await onlyHere(handle))) return;
        if ((await handle.queryPermission({ mode: 'readwrite' })) !== 'granted')
          return notify(`Autosave: click to allow writing to ${handle.name}`, false, async () => {
            status = '';
            statusAction = null;
            if ((await handle.requestPermission({ mode: 'readwrite' })) === 'granted') scheduleAutosave(0);
            else render();
          });
        const doc = history.current;
        const last = file.versions.at(-1);
        const changed = doc !== file.saved;
        const versions = changed && (!last || Date.now() - versionDate(last).getTime() > every) ? addVersion(file.versions, doc) : file.versions;
        await saveFile(await pack(withViews(doc), versions, kernel.cached(), drawings.savedDrawings()), file.name, file.handle);
        file = { ...file, saved: doc, versions, savedAt: new Date() };
        if (drawings.active) drawings.changed(); // {lastSaved}
        if (changed) notify(`Autosaved ${new Date().toLocaleTimeString()}`);
      }),
    delay,
  );
}

// closing or reloading with unsaved changes: the browser asks first, in its own words
addEventListener('beforeunload', (e) => {
  // unsaved, or the kernel at work; both ways: browsers still differ in which one they take
  if (history.current !== file.saved || kernel.working) e.preventDefault(), (e.returnValue = '');
});

/**
 * The versions saved in the file, newest first: a click shows one (in the view, one undo step), Enter or Restore keeps
 * it, Esc or the close button goes back. Each save keeps one, autosave one every few minutes.
 */
let versionsClose: (() => void) | null = null;
function versionsPanel() {
  if (versionsClose) return versionsClose();
  stopTool();
  if (sketching) exitSketch();
  const box = Object.assign(document.createElement('div'), { className: 'clash-panel', onmousedown: (e: MouseEvent) => e.stopPropagation() });
  const head = Object.assign(document.createElement('div'), { className: 'head' });
  head.append(Object.assign(document.createElement('h3'), { textContent: 'Versions' }), closeButton('Back to now ({cancel})', () => close(false)));
  const list = Object.assign(document.createElement('div'), { className: 'version-list' });
  const keep = Object.assign(panelButton('Restore this version', 'Keep the version shown: one undo step, your last state stays in the undo', () => close(true)), { hidden: true, className: 'primary' });
  let shown: Version | null = null;
  let pushed = false;
  const pluralOf = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;
  const row = (v: Version | null, when: string, what: string, title: string) => {
    const b = Object.assign(document.createElement('button'), { className: 'version', title: `${title} · double-click: ${v ? 'Name it' : 'Keep it as a version with a name'}`, onclick: () => show(v, b) });
    const head = Object.assign(document.createElement('b'), { textContent: v?.name ? `${v.name} · ${when}` : when });
    b.append(head, Object.assign(document.createElement('small'), { textContent: what }));
    // its name typed in place, kept on Enter or leaving the field (empty: none), Esc keeps the old one; Now named: kept as a version by that name
    b.ondblclick = () => {
      if (!v) show(null, b);
      const field = Object.assign(document.createElement('input'), { value: v?.name ?? '', placeholder: 'Name', spellcheck: false });
      head.replaceChildren(field);
      field.focus();
      const done = (keep: boolean) => {
        if (!field.isConnected) return;
        const name = field.value.trim();
        head.textContent = v?.name ? `${v.name} · ${when}` : when;
        if (!keep) return;
        if (v) return named(v, name);
        if (!name) return;
        const before = file.versions;
        const versions = addVersion(before, history.current);
        const kept = versions.at(-1)!;
        writeVersions(versions);
        named(kept, name);
        const rows = list.querySelectorAll('.version-row');
        if (versions === before) rows[0]?.remove(); // now was the last version already: that one, named
        else if (versions.length === before.length) rows[rows.length - 1]?.remove(); // the oldest dropped
        b.after(row(kept, dated(kept), counts(kept.doc), 'Preview this version'));
      };
      field.onkeydown = (e) => {
        e.stopPropagation(); // not the panel's Enter / Esc
        if (e.key === 'Enter' || e.key === 'Escape') done(e.key === 'Enter');
      };
      field.onblur = () => done(true);
    };
    if (!v) return b;
    const drop = deleteButton('Delete this version', () => remove(v, line));
    const line = Object.assign(document.createElement('div'), { className: 'version-row' });
    line.append(b, drop);
    return line;
  };
  // written at once when the file can be written in place, else with the next save
  const writeVersions = (versions: Version[]) => {
    file = { ...file, versions };
    if (file.handle) void run(async () => saveFile(await pack(withViews(file.saved), versions, kernel.cached(), drawings.savedDrawings()), file.name, file.handle!));
  };
  const remove = (v: Version, line: HTMLElement) => {
    if (shown === v) show(null, now);
    line.remove();
    writeVersions(file.versions.filter((x) => x !== v));
  };
  const named = (v: Version, name: string) => {
    if ((v.name ?? '') === name) return;
    if (name) v.name = name;
    else delete v.name;
    writeVersions([...file.versions]);
  };
  const show = (v: Version | null, el: HTMLElement) => {
    if (v === shown) return;
    if (!v) {
      undo();
      pushed = false;
    } else {
      if (pushed) history.replace(v.doc);
      else history.push(v.doc);
      pushed = true;
    }
    shown = v;
    [selected, shapeSel] = [[], []];
    for (const c of list.querySelectorAll('.version')) c.classList.toggle('on', c === el);
    keep.hidden = !v;
    update();
  };
  const dated = (v: Version) => versionDate(v).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
  const counts = (d: Doc) => `${pluralOf(d.bodies.length, 'body').replace('bodys', 'bodies')}, ${pluralOf(d.sketches.length, 'sketch').replace('sketchs', 'sketches')}`;
  const now = row(null, 'Now', counts(history.current), 'Back to where you are now');
  now.classList.add('on');
  list.append(now, ...[...file.versions].reverse().map((v) => row(v, dated(v), counts(v.doc), 'Preview this version')));
  const note = Object.assign(document.createElement('p'), { className: 'hint', textContent: file.versions.length ? 'Click one to see it. Nothing changes until you restore it.' : 'None yet: each save keeps a version, autosave one every few minutes.' });
  box.append(head, note, list, keep);
  document.body.append(box);
  const keys = (e: KeyboardEvent) => {
    if (editingText()) return; // keys typed into a text area are its own
    if (e.defaultPrevented || e.target instanceof HTMLInputElement || (!pressed(e, 'cancel') && !(pressed(e, 'confirm') && shown))) return; // a name being typed: its own Enter / Esc
    e.stopImmediatePropagation();
    e.preventDefault();
    close(pressed(e, 'confirm'));
  };
  addEventListener('keydown', keys, { capture: true });
  const close = (kept: boolean) => {
    if (pushed && !kept) undo();
    box.remove();
    removeEventListener('keydown', keys, { capture: true });
    versionsClose = null;
    notify(kept ? `Restored the version of ${dated(shown!)}. Undo brings the other back` : '');
    render();
  };
  versionsClose = () => close(false);
  render();
}

/** Once per unsaved design, after some undo steps: a click on the note saves it and turns autosave on. */
function offerAutosave() {
  if (offered || autosave || file.handle || history.steps < OFFER_AFTER) return;
  offered = true;
  notify('Save this design and turn autosave on? Click here', false, () => ((status = ''), (statusAction = null), void toggleAutosave()));
}

async function toggleAutosave() {
  autosave = !autosave;
  if (autosave && !window.showSaveFilePicker) {
    autosave = false;
    return fail('Autosave needs a Chromium browser');
  }
  if (autosave && !file.handle) await save(); // asks where to save once
  else if (autosave && !(await onlyHere(file.handle!))) autosave = false;
  if (!file.handle) autosave = false;
  localStorage.setItem('makermaker.autosave', autosave ? 'on' : 'off');
  scheduleAutosave();
  render();
}

/**
 * Copies the selected bodies and sketches in place and selects the copies; the move fields open at 5, 5, 0 mm (the
 * copies show moved there, the originals as ghosts), to type where the copies go.
 */
function duplicate() {
  const doc = history.current;
  const { bodies, sketches, groups } = takenOf(doc, selected);
  const copies = copiesOf(doc, bodies, sketches, null, false, groups);
  placeCopies(copies, [5, 5, 0], { sources: bodies.map((b) => b.id), copies: copies.bodies.map((b) => b.id) });
}





/** Duplicate: the selected shapes, else the selection, else what is clicked next. */
const duplicateAny = () => (shapeSel.length ? duplicateShapes() : selected.length ? duplicate() : pickFor('duplicate', duplicate));

/** The last move (Move fields) or turn (Rotate) kept, for Again; `copy`: it copied. */
let lastStep: { by: Vector3; copy: boolean; linked: boolean } | { turn: { pivot: Vector3; dir: Vector3; point: boolean }; angle: number; copy: boolean } | null = null;

/** ⌘D: the last move or turn once more on the selection (after a copying one the copies are selected: a row of them); none yet or nothing selected: Duplicate. */
function again() {
  const s = lastStep;
  if (!s || !selected.length) return duplicateAny();
  if ('by' in s) return s.copy ? copyMoved(s.by, s.linked) : moveBy(s.by);
  rotateTool(s.turn, s);
}

/** Adds copies (see `copiesOf`), selects them and opens the move fields at `start` (mm), to type where they go. */
function placeCopies({ bodies, sketches, groups, pairs }: ReturnType<typeof copiesOf>, start: Vec3, made?: { sources: string[]; copies: string[] }, doc = history.current, joints = doc.joints) {
  selected = topCopies({ bodies, sketches, groups });
  // a joint whose parent and moving parts all were copied joins the copies (its axis counts from its parent: it goes along)
  const to = new Map(pairs);
  const copiedJoints = joints.filter((j) => to.has(j.parent) && j.children.every((c) => to.has(c))).map((j) => ({ ...structuredClone(j), id: newId(), parent: to.get(j.parent)!, children: j.children.map((c) => to.get(c)!) }));
  commit(listedAfter(withOwnTools({ ...doc, bodies: [...doc.bodies, ...bodies], sketches: [...doc.sketches, ...sketches], groups: [...doc.groups, ...groups], joints: [...doc.joints, ...copiedJoints] }, bodies.map((b) => b.id)), pairs));
  if (selected.length) moveAlong(0, true, start, made);
}

/** Sketch mode's open sub-group: the view fades the rest and shows the way down (when it changed). */
let focused = '';
function syncFocus() {
  const s = history.current.sketches.find((x) => x.id === sketching);
  if (s) sketchPath = sketchPath.filter((id) => s.groups.some((g) => g.id === id)); // sub-groups undone meanwhile
  const doc = history.current;
  const names = s ? sketchPath.map((id) => s.groups.find((g) => g.id === id)?.name ?? '?') : [];
  // the sketch group, then the open sub-groups; each says what it is and how to get back to it
  const crumbs = s
    ? [
        { label: `Sketch: ${s.name}`, title: `${whose(doc, s.id)} · ${names.length ? 'click to go back to it' : '{deselect} leaves it'}` },
        ...names.map((name, i) => ({ label: name, title: `Sub-group of ${i ? names[i - 1] : s.name} · ${i < names.length - 1 ? 'click to go back to it' : '{deselect} goes up a level'}` })),
      ]
    : [];
  const key = `${sketching} ${sketchPath.join()} ${[...solid].join()} ${crumbs.map((c) => c.title).join('›')}`;
  if (key === focused) return;
  focused = key;
  viewer.setFocus(s ? { sketch: s.id, group: sketchPath.at(-1) ?? null, solid } : null, crumbs, (level) => {
    sketchPath = sketchPath.slice(0, level);
    shapeSel = [];
    showSelection();
  });
}

/** The rotation field in use (focused or scrubbed): its path. */
let rotationField: string | null = null;

/** The orange indicator for the rotation field in use: its turn, after those that come later in the order X, Y, Z. */
function showRotationField() {
  const m = rotationField?.match(/^(bodies|groups)\.(\d+)\.(?:origin\.)?rotation\.r([xyz])$/);
  const doc = history.current;
  const owner = m && doc[m[1] as 'bodies' | 'groups'][Number(m[2])];
  if (!m || !owner) return viewer.showTicks(null);
  const lookup = paramLookup(doc.params);
  const r = 'rotation' in owner ? owner.rotation : owner.origin.kind === 'custom' ? owner.origin.rotation : null;
  if (!r) return viewer.showTicks(null);
  const [rx, ry, rz] = [r.rx, r.ry, r.rz].map((x) => evalLength(x, lookup) / UNITS[x.u]); // degrees: the numbers as typed
  if (![rx, ry, rz].every(Number.isFinite)) return viewer.showTicks(null);
  const rad = Math.PI / 180;
  const k = 'xyz'.indexOf(m[3]);
  // while typing: what stands in the field, not yet in the document
  const typing = document.activeElement instanceof HTMLInputElement && document.activeElement.dataset.path === rotationField ? length(document.activeElement.value) : null;
  const before = new Quaternion().setFromRotationMatrix(parentPlace(owner.id));
  if (k < 2) before.multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), rz * rad));
  if (k < 1) before.multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), ry * rad));
  const unit = (i: number) => new Vector3().setComponent(i, 1).applyQuaternion(before);
  const at = new Vector3().setFromMatrixPosition(bodyPlaces.get(owner.id) ?? groupPlace(owner.id));
  viewer.showTicks({ at, dir: unit(k), from: at.clone().addScaledVector(unit((k + 1) % 3), 30), step: SketchTool.angleStep, angle: typing === null ? [rx, ry, rz][k] : typing / UNITS[doc.units] });
}

{
  const pathOf = (t: EventTarget | null) => (t instanceof Element ? (t.closest('label.field')?.querySelector('input') ?? t.closest('input'))?.dataset.path : undefined);
  const use = (path: string | undefined) => {
    const next = path && /\.rotation\.r[xyz]$/.test(path) ? path : null;
    if (next === rotationField) return;
    rotationField = next;
    showRotationField();
  };
  addEventListener('focusin', (e) => use(pathOf(e.target)));
  addEventListener('input', () => rotationField && showRotationField());
  addEventListener('focusout', () => use(undefined));
  addEventListener('pointerdown', (e) => pathOf(e.target) && use(pathOf(e.target)), { capture: true });
  addEventListener('pointerup', () => setTimeout(() => !document.activeElement?.closest('label.field') && use(undefined)));
}

function render() {
  if (rotationField) showRotationField();
  viewer.el.classList.toggle('picking', !!pending); // objects to pick: crosshair
  syncFocus();
  const info = infoOf();
  const doc = history.current;
  const lookup = paramLookup(doc.params);
  const ctx: UIContext = {
    // a cut being set up: its new chunk is not listed until the cut is kept
    doc: cutting ? { ...doc, bodies: doc.bodies.filter((b) => !cutting!.chunks.includes(b.id)) } : doc,
    selected,
    exprErrors,
    kernelErrors: new Map([...brokenSteps, ...kernelErrors, ...linkErrors].filter(([id]) => !cutting || ![...cutting.bodies, ...cutting.chunks].includes(id))),
    lostEdges: (body, feature) => lostEdges.get(body)?.[feature] ?? 0,
    capped: (body, feature) => cappedEdges.get(body)?.[feature] ?? [],
    splitCapped,
    title: file.name,
    dirty: doc !== file.saved,
    status,
    busy: [...new Set([...reading].filter(([id]) => doc.bodies.some((b) => b.id === id)).map(([, r]) => `Reading ${r.name}`)), ...busy],
    shapes: shapeSel,
    count: selectionCount(),
    active: projecting ? 'project' : pending?.tool ?? (toolMode === 'pull' && !viewer.activeTool ? 'extrude' : toolMode === 'plane' ? 'sketch' : viewer.activeTool),
    // the tool's own notes show in the top bar (see showNote); the footer has the hints for what is selected
    hint:
      (stepSel
        ? 'A step of this body (lit) · its sketch edits its outline, its faces push and pull it · [{delete}] removes it'
        : finishSel
        ? `${finishSel.mid ? 'A part of a finish' : 'A whole finish'} · drag it to resize (past 0: the other kind) · [{delete}] ${finishSel.mid ? 'leaves this edge out' : 'deletes it'} · double-click selects the whole finish`
        : pickedPart?.kind === 'edge'
          ? 'Drag a picked edge up: fillet, down: chamfer · [{parts}]-click another edge ([{add}]: more), double-click: its tangent chain (a circle, a rounded outline) · [{deselect}] deselect'
          : pickedPart?.kind === 'face' && viewer.pickedFinishes()
            ? 'Picked faces of fillets or chamfers · [{delete}] leaves their edges out (the last one: the whole finish goes) · [{deselect}] deselect'
            : null),
    autosave,
    notify: fail,
    cheer,
    statusError,
    info,
    minStep: settings.minStep,
    showSize,
    showCorner,
    lengthOf(x) {
      try {
        return evalLength(x, paramLookup(history.current.params));
      } catch {
        return null;
      }
    },
    showMeasure: (what) => (what === 'at' ? viewer.showPoint(info?.at ? new Vector3(...info.at) : null) : viewer.showMeasure(what === null ? null : (info?.box ?? null), what ?? 0)),
    solid,
    grouped: groupOf(history.current),
    setSolid(ids, on) {
      solid = new Set(on ? [...solid, ...ids] : [...solid].filter((x) => !ids.includes(x)));
      showSelection();
    },
    paramValue(name) {
      try {
        const q = lookup(name);
        return q.dim === 0 ? fmt(q.v) : q.dim === 1 ? `${fmt(q.v / UNITS[doc.units])} ${doc.units}` : '';
      } catch {
        return '';
      }
    },
    commit,
    setValue,
    setFinishSize(path, value, from, live) {
      // a drag past 0 has turned it into the other kind already: the value still counts from the kind it began as
      const f = history.current.bodies[+path[1]]?.features[+path[3]];
      const flip = f?.type === 'finish' && f.mode !== from;
      setValue(path, flip ? { ...value, e: negated(value.e) } : value, live);
    },
    shapeRef: refOf,
    linkSize: (id) => linkedSizes.has(id),
    setShapeRef(id, r) {
      shapeRefs.set(id, r);
      showSelection(); // the viewer marks it
    },
    toggleLinkSize(id) {
      if (!linkedSizes.delete(id)) linkedSizes.add(id);
      render();
    },
    measure(path) {
      const shape = getIn(history.current, path) as Profile;
      const p = resolve(shape, lookup, '', new Map()) as DrawnProfile;
      const ref = refOf(shape.id);
      const [x, y] = anchorAt(p, ref);
      const [w, h] = sizeOf(p);
      return { x, y, w, h, centred: centred(p, ref) };
    },
    transformShape,
    setSide,
    setDrawConstruction(on) {
      drawConstruction = on;
    },
    folded,
    hideAll,
    corner: viewer.corner,
    toggleHideAll(list) {
      hideAll[list] = !hideAll[list];
      update();
    },
    toggleFold(id) {
      if (!folded.delete(id)) folded.add(id);
      render(); // saved with the next save (see `withViews`)
    },
    moveInto: (ids, group) => commit(movedInto(listedElsewhere(history.current, ids), ids, group)),
    groupTool,
    moveTool: () => moveAlong(0, true),
    cutTool: () => cutTool(),
    revolveTool,
    sweepTool,
    planeTool,
    drawOn(id) {
      const { doc, result } = runCommand(history.current, 'sketch', { on: id });
      commit(doc);
      enterSketch(result as string, null, true);
    },
    offsetTool,
    clashTool,
    coatTool,
    bakeTool,
    originTool,
    sectionAxis,
    showSectionAxis,
    mirrorTool,
    projectTool,
    patternTool: () => patternTool(),
    threadTool,
    rotateTool: () => rotateTool(),
    scaleTool,
    alignObjects,
    previewAlign,
    jointTool: () => jointTool(),
    attachTool,
    breakAttach: (id) => {
      const j = history.current.joints.find((x) => x.id === id);
      commit(runCommand(history.current, 'detach', { id }).doc);
      notify(`${j?.name ?? 'The entanglement'} undone: its objects move on their own (Undo brings it back)`);
    },
    deleteJoint: async (id) => {
      const j = history.current.joints.find((x) => x.id === id);
      if (!j || (await ask(`Delete "${j.name}"?`, 'What it moved goes back to where it is without it (Undo brings it back).', ['Cancel', 'Delete'])) !== 1) return;
      commit(runCommand(history.current, 'deleteJoint', { id }).doc);
    },
    moveOrigin,
    pickOrigin,
    placeSurface,
    // the next of its quarter-turn looks
    spinSurface(id) {
      commit(runCommand(history.current, 'place-surface', { id, next: true }).doc);
    },
    alignOrigins: (id) => alignOriginsPanel([id]),
    editJoint: (id) => (history.current.joints.find((j) => j.id === id)?.kind === 'attach' ? attachPanel(id) : jointPanel(id, false)),
    moveJointEnd(id, from, to) {
      const doc = history.current;
      const k = doc.joints.findIndex((x) => x.id === id);
      const j = doc.joints[k];
      if (!j || to === j.parent || j.children.includes(to)) return fail('That object is already part of this joint');
      if (from !== j.parent) return commit(setIn(doc, ['joints', String(k), 'children'], j.children.map((c) => (c === from ? to : c))));
      // a new parent: the axis stays where it is in the world, counted in the new parent's coordinates
      const { at, dir } = jointAxis(j);
      const back = (bodyPlaces.get(to) ?? groupPlace(to)).clone().invert();
      commit(setIn(doc, ['joints', String(k)], { ...j, parent: to, axis: { at: at.applyMatrix4(back).toArray(), dir: dir.transformDirection(back).toArray() } }));
    },
    reach(path, insert) {
      const measure = measureAt(path);
      if (!measure) return false;
      viewer.aiming = (a) => tips.cursorTip([a?.what, 'To object: click, its value goes into the field'].filter(Boolean).join('\n'));
      viewer.aiming(viewer.aimHere());
      viewer.pickFace((face) => {
        viewer.aiming = null;
        viewer.aimAt(null);
        tips.cursorTip(null);
        if (face?.snap) insert(fmt(measure(face.snap) / UNITS[history.current.units]));
      }, true);
      return true;
    },
    jointRange: rangeText,
    lightSketch: (id) => viewer.lightSketch(id),
    lightPlane: (id) => viewer.lightPlane(id),
    lightImage: (id) => viewer.lightImage(id),
    calibrate,
    editPlane: (id) => planePanel(id),
    measureTool: () => measureTool(),
    fingerJoint,
    editFingers: fingersPanel,
    lightBodies: (ids) => viewer.lightBodies(ids ? contents(history.current, ids) : []),
    unlinkCopy,
    showJoint(id) {
      const j = history.current.joints.find((x) => x.id === id);
      viewer.showMeasureLine(j?.kind === 'attach' ? new Vector3(...j.axis.at).applyMatrix4(bodyPlaces.get(j.parent) ?? groupPlace(j.parent)) : null);
      if (j) viewer.select(contents(history.current, j.children));
      else showSelection();
    },
    loftTool,
    bulgeTool,
    draftTool,
    editStep,
    groupSelected: drawings.open ? drawings.groupChosen : selected.length === 1 && doc.groups.some((g) => g.id === selected[0]),
    arrange,
    select,
    selectedStep: stepSel?.feature ?? null,
    selectStep: (body, feature) => (selectStep(feature ? { body, feature } : null), render()),
    foldTool,
    foldAll,
    bodyMenu: (id, x, y, first) => bodyMenu(id, x, y, true, first),
    sketchMenu,
    revealInList,
    removeStep: (body, feature) => removeStep({ body, feature }),
    deselectAgain(id, how) {
      if (how || picks(id) || extruding?.picking() || selected.length !== 1 || selected[0] !== id) return false;
      select(null);
      return true;
    },
    isolated: isolated?.body ?? null,
    isolate,
    previewColor: (id, color) => viewer.previewColor(id, color),
    setMaterialOf,
    openMaterials: materialsDialog,
    startTool: (kind) => startTool(kind, true),
    drawModes: (kind) => viewer.drawModes(kind),
    drawOptions: (kind) => viewer.drawOptions(kind),
    pickDrawMode: (kind, id) => {
      if (viewer.activeTool !== kind) startTool(kind);
      viewer.pickDrawMode(id);
      render();
    },
    hoverDrawMode: (kind, id) => hoverMode(viewer.el, kind, id, drawConstruction),
    extrude,
    sketching,
    newSketch: startNewSketch,
    editSketch(id) {
      const pulling = extruding?.picking(); // Extrude first: the sketch gets pulled instead
      const picked = picks(id); // a waiting tool takes it
      select(id);
      if (!pulling && !picked) enterSketch(id, null, true);
    },
    exitSketch: () => exitSketch(),
    stopTool: () => (stopTool(), render()),
    align: alignShapes,
    boolean: applyBoolean,
    pickShape,
    pickShapes(sketch, ids, how) {
      if (activeSketch() !== sketch) [selected, shapeSel] = [[sketch], []];
      shapeSel = how === true ? (ids.every((id) => shapeSel.includes(id)) ? shapeSel.filter((id) => !ids.includes(id)) : [...new Set([...shapeSel, ...ids])]) : ids;
      showSelection();
    },
    lookAt(sketch) {
      const s = viewer.sketches.find((v) => v.id === sketch);
      if (s) viewer.lookAlong(new Vector3(...s.frame.n));
    },
    toggleAutosave: () => run(toggleAutosave),
    versions: versionsPanel,
    importFile: pickImport,
    exportPrint: () => void exportPanel('print'),
    exportLaser: () => void exportPanel('laser'),
    exportUnwrap: () => void exportPanel('unwrap'),
    exportDialog,
    placeTop: (el) => (atTop(el), belowHint()), drawings: { get open() { return drawings.open; }, typing: drawings.typing, get paperRef() { return drawings.paperRef; }, set paperRef(r) { drawings.paperRef = r; }, selectionBox: () => drawings.selectionBox(), get sizable() { return drawings.sizable; }, setBox: (f, v, live) => drawings.setBox(f, v, live), active: drawings.active, get chosen() { return drawings.chosen; }, toggle: () => (drawings.toggle(), render()), add: () => drawings.add(), addEmpty: () => drawings.addEmpty(), pick: drawings.pick, choose: (id, ids) => drawings.choose(id, ids), keepFrame: (id) => drawings.keepFrame(id), hideViews: (ids, hide) => drawings.hideViews(ids, hide), lock: (ids, on) => void drawings.lock(ids, on), removeViews: drawings.removeViews, remove: drawings.remove, exportAs: (f) => void busyWith(`Exporting ${f.toUpperCase()}`, () => drawings.exportAs(f)), addView: drawings.addView, moveViews: drawings.moveViews, targets: () => drawings.targets(), setCut: (fn) => drawings.setCut(fn), pages: drawings.pages, get placing() { return viewer.activeTool === 'text'; }, placeText: () => (drawings.dimOff(), startTool('text', true), render()), get detailing() { return (detailing && viewer.activeTool === 'circle') || drawings.detailPending; }, get breaking() { return drawings.breaking; }, breakTool: () => (stopTool(), drawings.dimOff(), drawings.breakTool(), render()), detailTool: () => (stopTool(), drawings.dimOff(), (detailing = true), startTool('circle'), render()), dimMode: drawings.dimMode, dimTool: () => (stopTool(), drawings.dimTool()), setDims: drawings.setDims, autoDimensions: drawings.autoDimensions, removeDimensions: drawings.removeDimensions, previewTexts: drawings.previewTexts, editBlock: drawings.editBlock, get editingBlock() { return drawings.editing; }, rememberBlock, defaults: { dimStyle: settings.dimStyle, decimals: settings.decimals } },
    toggleTheme() {
      const theme = viewer.isDark ? 'light' : 'dark';
      document.documentElement.dataset.theme = theme;
      localStorage.setItem('makermaker.theme', theme);
      viewer.applyTheme();
    },
    renders: {
      open: rendersOpen,
      jobs,
      toggle() {
        rendersOpen = !rendersOpen;
        render();
      },
      shoot: () => run(shoot),
      again: renderAgain,
      cancel(id) {
        const job = jobs.get(id);
        if (job?.state === 'waiting') Object.assign(job, { state: 'failed', error: 'Cancelled' });
        else if (job) job.cancel = true;
        render();
      },
      saveNow: (id) => run(() => saveRenderNow(id)),
      download: downloadRender,
      versions: (id) => run(() => showVersions(id)),
      useView: (id) => {
        const shot = history.current.renders.find((r) => r.id === id);
        if (shot) viewer.setCameraState(shot.camera);
      },
    },
    renderImage: () => run(snapshot),
    openSettings: () => settingsDialog(),
    terminal: { toggle: () => terminal.toggle(), open: terminal.isOpen() },
    exportFolder: exportFolderState,
    pickExportFolder: (kind, to, pick) => run(() => pickExportFolder(kind, to, pick)),
    reportBug: () => void reportBug(),
    pickedEdges: (body) => {
      const p = viewer.pickedEdgeSegs();
      return p?.body === body ? finishEdges(body, p.edges) : null;
    },
    openRenderLight: () => settingsDialog('light-render'),
    duplicate: duplicateAny,
    remove,
    newDoc: () => run(newDesign),
    open: () => run(openDesign),
    save: () => run(save),
    saveAs: () => run(() => save(true)),
    recent: canUseFolders() ? recentFiles().map((r) => ({ name: r.handle.name, at: r.at, open: () => run(() => openHandle(r.handle)) })) : null,
    clearRecent: () => void clearRecent().then(render),
    undo: () => undo(),
    redo: () => undo(true),
  };
  renderUI(ctx);
  renderJoints();
  syncDrawers();
  showNote();
}

/**
 * Exports one file per selected body (else per shown body), several as one ZIP; tool bodies are left out (their cuts
 * and joins are in their owners). stl: for 3D print, placed as in the world; svg: for the laser, the outline of the
 * body's biggest flat face at 1:1 without fillets and chamfers.
 */
/** The bodies an export takes: those of `of` (the selection; groups: their bodies), else all shown; tool bodies are part of their owner. */
function exportable(meshes = false, of = selected) {
  const doc = history.current;
  const tools = new Set(ownersOf(doc).keys());
  const chosen = contents(doc, of).filter((id) => doc.bodies.some((b) => b.id === id));
  return doc.bodies.filter((b) => (chosen.length ? chosen.includes(b.id) : b.visible) && !tools.has(b.id) && built.has(b.id) && meshOnly(b.id) === meshes);
}

/** What `exportable` leaves out for having no solid (imported meshes), said after a message; empty: none. */
function meshesLeft() {
  const n = exportable(true).length;
  return n ? `; ${n} mesh bod${n === 1 ? 'y' : 'ies'} left out (no solid)` : '';
}

/** Why an export found no bodies. */
const nothingToExport = () =>
  !selected.length && !history.current.bodies.some((b) => b.visible) ? 'No objects visible, toggle them on' : `Nothing to export: select bodies that build (tool bodies are part of their owner)${meshesLeft()}`;

/** STEP of the selection or of the whole document (all shown bodies), as asked when something is selected. */
/** The format Export used last (this browser); its button is the dialog's first in line (Enter). */
let exportFormat: 'step' | 'obj' | 'stl' | '3mf' = (localStorage.getItem('makermaker.exportFormat') as 'step' | null) ?? 'step';

/**
 * Export (top bar): a small dialog: the format (STEP, OBJ, STL, 3MF; the last used first), what it makes, and,
 * something selected, Only that (on first; off: all shown ones); Export (Enter) makes it, Esc or × closes it.
 */
function exportDialog() {
  const picked = exportable();
  const some = selected.length > 0 && picked.length > 0;
  const what = { step: 'Solids with their names and colours, for other CAD tools', obj: 'Meshes with their colours: an .obj and its .mtl beside it', stl: 'Meshes, one file per body (several in a ZIP)', '3mf': 'Meshes in one file, each body its own object' };
  const el = (tag: string, className = '', text = '') => Object.assign(document.createElement(tag), { className, textContent: text });
  const hint = el('p', 'hint');
  const formats = el('span', 'segmented');
  const choose = (f: typeof exportFormat) => {
    exportFormat = f;
    for (const b of formats.children) b.classList.toggle('on', (b as HTMLElement).dataset.format === f);
    hint.textContent = what[f];
  };
  for (const f of ['step', 'obj', 'stl', '3mf'] as const) {
    const b = el('button', '', f.toUpperCase());
    b.onclick = () => choose(f);
    b.dataset.format = f;
    formats.append(b);
  }
  const only = Object.assign(document.createElement('input'), { type: 'checkbox', checked: some, disabled: !some });
  const name = picked.length === 1 ? picked[0].name : `the ${picked.length} selected objects`;
  const close = () => (box.remove(), removeEventListener('keydown', keys, { capture: true }));
  const go = () => {
    close();
    localStorage.setItem('makermaker.exportFormat', exportFormat);
    void run(() => exportBodies(exportFormat, some && only.checked ? picked : exportable(false, [])));
  };
  const keys = (e: KeyboardEvent) => {
    if (!pressed(e, 'confirm') && !pressed(e, 'cancel')) return;
    e.stopImmediatePropagation();
    e.preventDefault();
    if (pressed(e, 'confirm')) go();
    else close();
  };
  const head = el('div', 'head');
  head.append(el('h2', '', 'Export'), closeButton('Close ({cancel})', close));
  const check = el('label', 'check');
  check.title = some ? 'Off: all shown objects' : 'Nothing is selected: all shown objects';
  check.append(only, some ? `Only ${name}` : 'Only the selected (nothing is)');
  const exportButton = Object.assign(el('button', 'primary', 'Export'), { title: 'Export ({confirm})', onclick: go });
  const answers = el('div', 'answers');
  answers.append(exportButton);
  const inner = el('div', 'box');
  inner.append(head, formats, hint, check, answers);
  const box = el('div', 'settings ask export-dialog');
  box.onclick = (e) => e.target === box && close();
  box.append(inner);
  choose(exportFormat);
  addEventListener('keydown', keys, { capture: true });
  document.body.append(box);
}

/** Exports bodies (default: `exportable`) as files (`extra`: a laser face and kerf per body). */
async function exportBodies(format: ExportFormat, bodies = exportable(), extra: (b: Body) => Partial<ExportBody> = () => ({})) {
  if (!bodies.length) return fail(nothingToExport());
  const taken = new Map<string, number>();
  const nameOf = (b: Body) => {
    const base = b.name.replace(/[^\w.-]+/g, '_') || 'body';
    const n = (taken.get(base) ?? 0) + 1;
    taken.set(base, n);
    return n > 1 ? `${base}_${n}` : base;
  };
  const names = bodies.map(nameOf);
  const sheet = format === 'svg' || format === 'dxf';
  const kind: ExportKind = sheet ? 'laser' : format === 'step' ? 'step' : 'print';
  await allowFolder(kind); // asked at the click, before the work
  // named after the one object exported, else the project (an OBJ names its .mtl so too)
  const { files, failed } = await busyWith(`Exporting ${format.toUpperCase()}`, () => kernel.export(format, bodies.map((b, i) => ({ name: names[i], label: b.name, color: lookOf(history.current, b).color, features: built.get(b.id)!, place: bodyPlace(b.id), ...extra(b) })), sheet && settings.filesApart, bodies.map((b) => b.id), bodies.length === 1 ? names[0] : project()));
  const type = { stl: 'model/stl', '3mf': 'model/3mf', obj: 'model/obj', step: 'model/step', svg: 'image/svg+xml', dxf: 'image/vnd.dxf' }[format];
  // laser: one sheet of all (named after the body when it is one), or a file per piece in a ZIP
  const keep = (blob: Blob, name: string) => keepFile(kind, blob, name);
  let where = '';
  if (format === 'obj') for (const f of files) where = await keep(new Blob([f.data], { type: f.name.endsWith('.mtl') ? 'text/plain' : type }), f.name); // the OBJ and its material file, named in full
  else if (sheet && files.length === 1) where = await keep(new Blob([files[0].data], { type }), `${bodies.length === 1 ? names[0] : project()}.${format}`);
  else if ((format === 'step' || format === '3mf') && files.length) where = await keep(new Blob([files[0].data], { type }), `${bodies.length === 1 ? names[0] : project()}.${format}`);
  else if (files.length === 1) where = await keep(new Blob([files[0].data], { type }), `${files[0].name}.${format}`);
  else if (files.length) where = await keep(new Blob([zipSync(Object.fromEntries(files.map((f) => [`${f.name}.${format}`, new Uint8Array(f.data)])))]), `${project()}_${format}.zip`);
  notify(`${where ? `Saved to ${where}: ` : ''}Exported ${format === 'step' || format === '3mf' || format === 'obj' || (sheet && files.length === 1) ? `${bodies.length - failed.length} bodies as one ${format.toUpperCase()} file` : `${files.length} ${format.toUpperCase()} file${files.length === 1 ? '' : 's'}`}${failed.length ? `; could not make: ${failed.join(', ')}` : ''}${meshesLeft()}`, failed.length > 0);
}

/** The top bar's loader says `label` while `task` runs. */
async function busyWith<T>(label: string, task: () => Promise<T>): Promise<T> {
  busy.add(label);
  render();
  try {
    return await task();
  } finally {
    busy.delete(label);
    render();
  }
}

/** Edges of `body` (world segments) as a finish takes them: polylines on the kernel's true curves and the faces' normals there, in body coordinates. */
function finishEdges(body: string, edges: [Vector3, Vector3][][]) {
  const pl = bodyPlace(body);
  const pts = edges.map((segs) => viewer.truePolyline(body, [segs[0][0], ...segs.map((s) => s[1])]).map((v) => unplaced(pl, v.toArray()).map((x) => +x.toFixed(6)) as [number, number, number]));
  const normals = edges.map((segs) => {
    const [a, b] = segs[segs.length >> 1];
    return viewer.facesAt(body, a.clone().lerp(b, 0.5)).map((n) => unplaced(pl, n.toArray(), true).map((x) => +x.toFixed(4)) as [number, number, number]);
  });
  return { pts, normals };
}

/** The export panels' choices, remembered in this browser (kerf and Max stretch: in the design, `Doc.cutting`). */
const exportChoice = { laser: 'svg' as 'svg' | 'dxf', unwrap: 'svg' as 'svg' | 'dxf', print: 'stl' as 'stl' | '3mf' | 'obj', ...(JSON.parse(localStorage.getItem('makermaker.export') ?? '{}') as object) };
/** The design's kerf and Max stretch as typed (see `Doc.cutting`). */
const sheetValues = () => ({ kerf: '0', stretch: '5', ...history.current.cutting });
/** A kerf or Max stretch typed: into the design, no undo step of its own. */
const setSheetValues = (patch: NonNullable<Doc['cutting']>) => history.replace({ ...history.current, cutting: { ...history.current.cutting, ...patch } });

/**
 * Laser, unwrap or 3D print export: a panel at the top lists the bodies it takes (see `exportable`), each switched on
 * (off: left out; hovering a row lights it). Laser: per body the face to cut (its biggest flat one, or one clicked),
 * the kerf, SVG or DXF. Unwrap: per body its nets and stretch, those switched on drawn below as they come out; SVG or
 * DXF. Print: per body whether it is closed, manifold and sound, its size; STL or 3MF. Export (Enter) makes the files.
 */
async function exportPanel(kind: 'laser' | 'print' | 'unwrap') {
  const bodies = exportable();
  if (!bodies.length) return fail(nothingToExport());
  // many bodies (all a group holds count) take long to unwrap: asked first, then all start switched off
  const many = kind === 'unwrap' && bodies.length >= 8;
  if (many && (await ask(`Unwrap ${bodies.length} bodies?`, 'Each one is unwrapped, which can take a while. The panel opens with all of them switched off: switch on the ones to unwrap.', ['Cancel', 'Proceed'])) !== 1) return;
  const doc = history.current;
  const on = new Set(many ? [] : bodies.map((b) => b.id));
  const faces = new Map<string, { at: Vec3; n: Vec3 }>();
  const box = Object.assign(document.createElement('div'), { className: 'axis-move cut-panel export-panel' });
  const close = () => {
    box.remove();
    removeEventListener('keydown', keys, { capture: true });
    viewer.lightBodies([]);
    viewer.cancelFacePick();
    toolHint = null;
    render();
  };
  const go = () => {
    const chosen = bodies.filter((b) => on.has(b.id));
    if (kind === 'unwrap' && !unwrappedSheet(chosen).length) return fail(chosen.some((b) => !unwraps.has(b.id)) ? 'Still unwrapping: a moment' : 'Nothing unwrapped to export');
    close();
    // still checking: a loader at the top until the checks are in, then it exports (the folder asked at the click)
    if (kind === 'print')
      return void run(async () => {
        if (checking) {
          await allowFolder('print'); // asked at the click
          await busyWith('Checking the bodies for 3D printing', () => checked.catch(() => {})); // failed: exported all the same
        }
        await exportBodies(exportChoice.print, chosen);
      });
    if (kind === 'unwrap')
      return void run(async () => {
        await allowFolder('unwrap'); // asked at the click
        // the key drawing too (of the keyed bodies; none keyed: none), waited for if it is still being drawn
        const pieces = unwrappedPieces(chosen);
        const key = chosen.some(keyed) ? await busyWith('Exporting: drawing the key', () => unwrapKey(chosen).piece) : null;
        const format = exportChoice.unwrap;
        const files = cutFiles([...pieces, ...(key ? [key] : [])], format, settings.filesApart);
        const name = `${chosen.length === 1 ? chosen[0].name.replace(/[^\w.-]+/g, '_') || 'body' : project()}_unwrapped`;
        const where =
          files.length === 1
            ? await keepFile('unwrap', new Blob([files[0].text], { type: format === 'svg' ? 'image/svg+xml' : 'image/vnd.dxf' }), `${name}.${format}`)
            : await keepFile('unwrap', new Blob([zipSync(Object.fromEntries(files.map((f) => [`${f.name}.${format}`, strToU8(f.text)])))]), `${name}.zip`);
        notify(`Saved to ${where}: exported ${pieces.length} flat piece${pieces.length === 1 ? '' : 's'} of ${chosen.length} bod${chosen.length === 1 ? 'y' : 'ies'}${key ? ' and a key drawing' : ''} as ${files.length === 1 ? `one ${format.toUpperCase()} file` : `${files.length} ${format.toUpperCase()} files in a ZIP`}`);
      });
    const kerf = length(sheetValues().kerf) ?? 0;
    void run(() => exportBodies(exportChoice.laser, chosen, (b) => ({ face: faces.get(b.id), kerf, keyed: keyed(b) })));
  };
  const keys = (e: KeyboardEvent) => {
    if (editingText()) return; // keys typed into a text area are its own
    if (e.defaultPrevented || (!pressed(e, 'confirm') && !pressed(e, 'cancel'))) return;
    e.stopImmediatePropagation();
    e.preventDefault();
    if (pressed(e, 'confirm')) go();
    else close();
  };
  // the checks for printing, filled in when they come; until then no export
  const checks = new Map<string, PrintCheck>();
  let checking = kind === 'print';
  let checked: Promise<unknown> = Promise.resolve();
  // the bodies unwrapped, filled in when they come; their pieces numbered across the sheet (one alone: not), each named after its body
  const unwraps = new Map<string, Unwrapped>();
  // a hollow body's side picked in its row (first: the kernel's choice); the stretch typed below (%; none: no gores);
  // each body unwrapped once switched on, again when its side or the stretch changes
  const sides = new Map<string, Side>();
  const limit = () => {
    const v = parseFloat(sheetValues().stretch);
    return v > 0 ? v / 100 : null;
  };
  const askedFor = (id: string) => JSON.stringify([sides.get(id) ?? null, limit()]);
  const unwrapAsked = new Map<string, string>();
  let stretchTimer = 0;
  let stretchShown = false;
  const unwrapAsk = () => {
    const todo = bodies.filter((b) => on.has(b.id) && unwrapAsked.get(b.id) !== askedFor(b.id));
    if (!todo.length) return;
    for (const b of todo) unwrapAsked.set(b.id, askedFor(b.id)), unwraps.delete(b.id);
    void kernel.unwrap(todo.map((b) => ({ name: b.id, features: built.get(b.id)!, side: sides.get(b.id), limit: limit() })), todo.map((b) => b.id)).then((results) => {
      for (const r of results) {
        if (unwrapAsked.get(r.name) !== askedFor(r.name)) continue; // asked again since
        unwraps.set(r.name, r);
        if (r.side) sides.set(r.name, r.side), unwrapAsked.set(r.name, askedFor(r.name));
      }
      if (box.isConnected) draw();
    });
  };
  // named "Plate 3" (one alone: no number), its stretch after it where it has some
  const unwrappedPieces = (of: Body[]) =>
    of
      .flatMap((body) => (unwraps.get(body.id)?.pieces ?? []).map((p) => ({ ...p, body })))
      .map((p, i, all) => {
        const most = Math.max(0, ...p.faces.map((f) => f.stretch));
        return { ...p, name: `${p.body.name}${all.length > 1 ? ` ${i + 1}` : ''}${most > 0.0005 ? ` · stretch ${fmt(+(most * 100).toFixed(1))} %` : ''}` };
      });
  const unwrappedSheet = (of: Body[]) => sheetOf(unwrappedPieces(of));
  // in the key drawing: a body of two or more pieces needs it (laser: a body in a group with another one taken); the checkbox overrides that (while the panel is open)
  const keyOn = new Map<string, boolean>();
  const keyed = (b: Body) =>
    keyOn.get(b.id) ?? (kind === 'laser' ? !!b.group && bodies.some((o) => o !== b && o.group === b.group && on.has(o.id)) : (unwraps.get(b.id)?.pieces.length ?? 0) > 1);
  // the key drawing of the keyed ones of those switched on, each piece's number (as on the sheet) on its face: asked once per set (all unwrapped)
  let keyAsked: { key: string; piece: Promise<Piece | null>; done?: Piece | null } = { key: '', piece: Promise.resolve(null) };
  const unwrapKey = (chosen: Body[]) => {
    const drawn = chosen.filter(keyed);
    const key = JSON.stringify([chosen.map((b) => [b.id, unwraps.get(b.id)?.side]), drawn.map((b) => b.id)]);
    if (key === keyAsked.key || chosen.some((b) => !unwraps.has(b.id))) return keyAsked;
    const at = new Map(drawn.map((b, i) => [b.id, i]));
    // a body's inside alone: all its numbers hidden, dotting them tells nothing (Both: dotted ones are the inside's)
    const anchors = unwrappedPieces(chosen)
      .map((p, i) => ({ n: i + 1, body: at.get(p.body.id)!, ...p.anchor, solid: unwraps.get(p.body.id)?.side === 'inside' }))
      .filter((a) => a.body !== undefined);
    const asked: typeof keyAsked = { key, piece: kernel.legend(drawn.map((b) => ({ features: built.get(b.id)!, place: bodyPlace(b.id) })), anchors, drawn.map((b) => b.id)) };
    void asked.piece.then((piece) => {
      asked.done = piece;
      if (keyAsked === asked && box.isConnected) showPreview();
    });
    return (keyAsked = asked);
  };
  // the laser pieces of the ones switched on, made anew when what goes in changes (the latest asked wins)
  let lasered: { pieces: Piece[]; failed: string[] } | null = null;
  let laserKey = '';
  let kerfTimer = 0;
  const laserAsk = () => {
    const chosen = bodies.filter((b) => on.has(b.id));
    const key = JSON.stringify([chosen.map((b) => [b.id, keyed(b)]), [...faces], sheetValues().kerf]);
    if (key === laserKey) return;
    laserKey = key;
    if (!chosen.length) return (lasered = null), showPreview();
    const kerf = length(sheetValues().kerf) ?? 0;
    void kernel.laser(chosen.map((b) => ({ name: b.id, label: b.name, color: b.color, features: built.get(b.id)!, place: bodyPlace(b.id), face: faces.get(b.id), kerf, keyed: keyed(b) })), chosen.map((b) => b.id)).then((r) => {
      if (key !== laserKey || !box.isConnected) return;
      lasered = r;
      showPreview();
    });
  };
  // what comes out, below the rows: the pieces of the ones switched on as they will lie on the sheet
  const preview = Object.assign(document.createElement('div'), { className: 'sheet-preview' });
  const showPreview = () => {
    // unwrapped faces are shaded by their stretch; laser pieces have none; the key drawing last, once it is there (none keyed: none)
    const shown = bodies.filter((b) => on.has(b.id));
    const unwrapped = kind === 'unwrap' ? unwrappedPieces(shown) : [];
    const key = kind === 'unwrap' && shown.some(keyed) ? unwrapKey(shown) : null;
    const pieces = kind === 'laser' ? (lasered?.pieces ?? []) : [...unwrapped, ...(key?.done ? [key.done] : [])];
    const sheet = sheetOf(pieces);
    preview.hidden = !sheet.length && !lasered?.failed.length;
    preview.innerHTML = sheet.length ? previewSvg(sheet, unwrapped.map((p) => p.faces), limit() ?? 0.1) : '';
    if (kind === 'laser' && lasered?.failed.length) preview.append(Object.assign(document.createElement('p'), { className: 'error', textContent: `Could not make: ${lasered.failed.join(', ')}` }));
  };
  const rows = () =>
    bodies.map((b) => {
      const tick = Object.assign(document.createElement('input'), { type: 'checkbox', checked: on.has(b.id), onchange: () => (tick.checked ? on.add(b.id) : on.delete(b.id), draw()) });
      const row = Object.assign(document.createElement('label'), { className: 'export-row', onmouseenter: () => viewer.lightBodies([b.id]), onmouseleave: () => viewer.lightBodies([]) });
      row.append(tick, Object.assign(document.createElement('span'), { className: 'name', textContent: b.name }));
      if (kind === 'laser') {
        const picked = faces.get(b.id);
        // what is cut now, then the button that changes it
        const state = Object.assign(document.createElement('span'), { className: 'check', textContent: picked ? 'Face picked' : 'Auto face', title: picked ? 'The face picked is cut out' : 'Its biggest flat face is cut out' });
        const faceButton = panelButton('Pick a face', picked ? 'Pick another face of it to cut out' : 'Pick the face of it to cut out (now: its biggest flat one)', () => {
          toolHint = `Laser: click the face of ${b.name} to cut out · [{cancel}] Abort`;
          render();
          viewer.pickFace((p) => {
            toolHint = '';
            if (p?.item?.body === b.id) {
              const pl = bodyPlace(b.id);
              faces.set(b.id, { at: unplaced(pl, p.item.point.toArray()), n: unplaced(pl, p.item.n.toArray(), true) });
            } else if (p) fail(`That is not a face of ${b.name}`);
            draw();
          });
        });
        row.append(state, faceButton, ...(picked ? [panelButton('×', 'Back to its biggest flat face', () => (faces.delete(b.id), draw()))] : []));
      } else if (kind === 'unwrap') {
        const u = unwraps.get(b.id);
        const n = u?.pieces.length ?? 0;
        // over the stretch typed: gores could not get under it
        const most = limit();
        const atBest = most !== null && (u?.stretch ?? 0) > most + 0.0005;
        const text = !u ? (on.has(b.id) ? 'unwrapping' : '') : u.error ? u.error : `${n} piece${n === 1 ? '' : 's'} · ${u.stretch > 0.0005 ? `stretched up to ${fmt(+(u.stretch * 100).toFixed(1))} %${atBest ? ' (at best)' : ''}` : 'no stretch'}`;
        row.append(Object.assign(document.createElement('span'), { className: `check${u?.error || (u?.stretch ?? 0) > (most ?? 0.1) ? ' bad' : ''}${!u && on.has(b.id) ? ' loading-dots' : ''}`, textContent: text, title: 'Flat faces as they are, cylinders and cones rolled out exactly, other faces flattened with a little stretch (orange below)' }));
        // a hollow body (a closed cavity inside): which of its faces
        if (u?.hollow) row.append(segmented<Side>([['outside', 'Outside'], ['inside', 'Inside'], ['both', 'Both']], () => sides.get(b.id) ?? 'inside', (v) => sides.set(b.id, v)));
      } else {
        const c = checks.get(b.id);
        const [x, y, z] = (c?.size ?? [0, 0, 0]).map((v) => fmt(+(v / UNITS[doc.units]).toFixed(1)));
        const problems = c ? [!c.closed && 'not closed', !c.manifold && 'not manifold', !c.sound && 'unsound', c.size.some((v) => v > 0 && v < 1) && 'under 1 mm: units?', c.size.some((v) => v > 1000) && 'over 1 m: units?', c.error].filter(Boolean) : [];
        row.append(Object.assign(document.createElement('span'), { className: problems.length ? 'check bad' : 'check', textContent: !c ? 'checking …' : problems.length ? problems.join(' · ') : `✓ closed, manifold · ${x} × ${y} × ${z} ${doc.units}` }));
      }
      return row;
    });
  const segmented = <T extends string>(choices: [T, string][], now: () => T, set: (v: T) => void) => {
    const el = Object.assign(document.createElement('span'), { className: 'segmented' });
    el.append(...choices.map(([v, label]) => Object.assign(document.createElement('button'), { textContent: label, className: now() === v ? 'on' : '', onclick: () => (set(v), draw()) })));
    return el;
  };
  const draw = () => {
    localStorage.setItem('makermaker.export', JSON.stringify(exportChoice)); // what was chosen, for next time
    if (kind === 'unwrap') unwrapAsk(); // first: the rows show what is being unwrapped
    // Max stretch only once some body needs stretch; kept as it was while unwrapping
    const taken = bodies.filter((b) => on.has(b.id));
    if (taken.every((b) => unwraps.has(b.id))) stretchShown = taken.some((b) => unwraps.get(b.id)!.stretch > 0.0005);
    const kerf = Object.assign(document.createElement('input'), {
      value: sheetValues().kerf,
      title: 'Kerf: how wide the beam cuts; the outline moves out by half, holes in, so the part comes out true',
      oninput: () => (setSheetValues({ kerf: kerf.value }), clearTimeout(kerfTimer), (kerfTimer = window.setTimeout(laserAsk, 300))),
    });
    Object.assign(kerf.dataset, { complete: '', noMeasure: '' });
    const stretch = Object.assign(document.createElement('input'), {
      value: sheetValues().stretch,
      className: 'stretch',
      title:
        '# Max stretch\nThe most a face may stretch flat (%). A face stretching more is cut into gores (narrow pieces), at best down to what its mesh allows. Lower: more pieces that lie truer; empty: no gores.\n\nAs a guide:\n- **Paper, card** 1–2 %\n- **Leather, felt** about 5 %\n- **Woven cloth** 5–10 %\n- **Stretchy fabric** (jersey, lycra) 10–20 %',
      oninput: () => (setSheetValues({ stretch: stretch.value }), clearTimeout(stretchTimer), (stretchTimer = window.setTimeout(draw, 400))),
    });
    // the key drawing: on by itself for bodies of two or more pieces; all on, all off, or half (some); a click sets all
    const chosen = bodies.filter((b) => on.has(b.id));
    const keyedCount = chosen.filter(keyed).length;
    const allKeyed = !!chosen.length && keyedCount === chosen.length;
    const keyToggle = Object.assign(document.createElement('label'), {
      className: 'export-toggle',
      title: allKeyed ? 'Leave the key drawing out' : `Add a key drawing of all of them, the bodies seen from two sides with each piece's number on it (on by itself for ${kind === 'laser' ? 'bodies in a group with others taken' : 'bodies of two or more pieces'})`,
    });
    keyToggle.append(
      Object.assign(document.createElement('input'), { type: 'checkbox', checked: allKeyed, indeterminate: !!keyedCount && !allKeyed, onchange: () => (chosen.forEach((b) => keyOn.set(b.id, !allKeyed)), draw()) }),
      document.createTextNode('Include key visual'),
    );
    const formats =
      kind === 'print' ? segmented([['stl', 'STL'], ['3mf', '3MF'], ['obj', 'OBJ']], () => exportChoice.print, (v) => (exportChoice.print = v)) : segmented([['svg', 'SVG'], ['dxf', 'DXF']], () => exportChoice[kind], (v) => (exportChoice[kind] = v));
    // its title centred, the close button at the right; "Available objects" over the rows; a footer: Kerf left, the formats and Export right
    const head = Object.assign(document.createElement('div'), { className: 'export-head' });
    head.append(Object.assign(document.createElement('h3'), { textContent: { laser: 'Laser export', unwrap: 'Unwrap export', print: '3D print export' }[kind] }), closeButton('Close ({cancel})', close));
    const foot = Object.assign(document.createElement('div'), { className: 'export-foot' });
    // their labels scrub them sideways, as every value field's
    const scrubbed = (input: HTMLInputElement, label: HTMLElement, u: Unit, perPx?: number) => {
      scrub(label, input, () => input.value, u, settings.minStep, (text) => ((input.value = text), input.dispatchEvent(new Event('input'))), () => (input.focus(), input.select()), false, undefined, perPx);
      return label;
    };
    const kerfLabel = scrubbed(kerf, Object.assign(document.createElement('span'), { textContent: 'Kerf' }), doc.units, 0.01); // tenths of a mm: 0.01 per px
    const stretchLabel = scrubbed(stretch, Object.assign(document.createElement('span'), { textContent: 'Max stretch', title: stretch.title }), 'mm', 0.1); // per cent, 0.1 per px
    foot.append(
      ...(kind === 'laser' ? [cell(kerfLabel, kerf), keyToggle] : []),
      ...(kind === 'unwrap' ? [...(stretchShown ? [cell(stretchLabel, stretch, Object.assign(document.createElement('span'), { textContent: '%' }))] : []), keyToggle] : []), Object.assign(formats, { className: 'segmented formats' }), Object.assign(panelButton('Export', checking ? 'Export once the bodies are checked (the panel closes, a loader shows meanwhile)' : `Export the ones switched on ({confirm})${kind === 'print' ? '' : `: ${settings.filesApart ? 'a file per piece, in a ZIP' : 'all on one sheet'} (Settings → Export)`}`, go), { className: 'primary' }));
    const typing = box.querySelector<HTMLInputElement>('input.stretch');
    const caret = typing && typing === document.activeElement ? typing.selectionStart : null;
    box.replaceChildren(head, Object.assign(document.createElement('h4'), { className: 'export-sub', textContent: 'Available objects' }), Object.assign(document.createElement('div'), { className: 'export-rows' }), foot);
    // on top: all on or none (some: shown half)
    const every = on.size === bodies.length;
    const all = Object.assign(document.createElement('input'), { type: 'checkbox', checked: every, indeterminate: !!on.size && !every, onchange: () => (bodies.forEach((b) => (every ? on.delete(b.id) : on.add(b.id))), draw()) });
    const allRow = Object.assign(document.createElement('label'), { className: 'export-row' });
    allRow.append(all, Object.assign(document.createElement('span'), { className: 'name', textContent: every ? 'Unselect all' : 'Select all' }));
    box.querySelector('.export-rows')!.append(...(bodies.length > 1 ? [allRow] : []), ...rows());
    if (kind !== 'print') box.insertBefore(preview, foot);
    // where the files go (a change shows here at once)
    box.insertBefore(Object.assign(document.createElement('div'), { className: 'export-save' }), foot).append(...folderRow({ exportFolder: exportFolderState, pickExportFolder: (k, to, pick) => void run(async () => (await pickExportFolder(k, to, pick), draw())) }, kind));
    showPreview();
    if (kind === 'laser') laserAsk();
    if (caret !== null) stretch.focus(), stretch.setSelectionRange(caret, caret);
    showNote(); // the hint row back
    atTop(box);
  };
  toolHint = ''; // the hint bar stays empty while it is open
  document.body.append(box);
  draw();
  render();
  addEventListener('keydown', keys, { capture: true });
  if (kind === 'print')
    await (checked = kernel
      .check(bodies.map((b) => ({ name: b.id, color: b.color, features: built.get(b.id)!, place: bodyPlace(b.id) })), bodies.map((b) => b.id))
      .then((results) => results.forEach((r) => checks.set(r.name, r)))
      .finally(() => {
        checking = false; // failed too: exporting is not held up
        if (box.isConnected) draw();
      }));
}

/** The right column shows the renders. */
let rendersOpen = false;
/** Renders of this session by shot id: waiting, rendering (the canvas it grows on), done (the picture) or failed. */
const jobs = new Map<string, RenderJob>();
let queueRunning = false;

/** A blob as a data URL. */
const dataUrl = (blob: Blob) =>
  new Promise<string>((done) => {
    const reader = new FileReader();
    reader.onload = () => done(reader.result as string);
    reader.readAsDataURL(blob);
  });

/**
 * A new render of the view as it is: its camera and the background of the settings are saved with it (so it can be
 * rendered again with newer model data), and a small picture taken at once. Returns its id.
 */
async function newShot(results: RenderShot['results'] = []) {
  const shot: RenderShot = { id: newId(), n: Math.max(0, ...history.current.renders.map(shotNumber)) + 1, at: new Date().toISOString(), camera: viewer.cameraState(), background: viewer.backdropColours(), thumbnail: await dataUrl(await viewer.thumbnail()), results };
  const doc = history.current;
  // a photo sphere of this browser goes with the render into the file
  const from = library.find((p) => p.id === shot.background.photo?.id);
  commit({ ...doc, photos: from && !doc.photos.some((p) => p.id === from.id) ? [...doc.photos, from] : doc.photos, renders: [shot, ...doc.renders] });
  return shot.id;
}

/**
 * A live render view's picture kept: a new version of render `shot` (none, or gone: a new render of that camera and
 * background), saved like every finished render. Returns the render's id.
 */
function saveLive(camera: CameraState, background: Backdrop, image: Blob, shot?: string) {
  const id = shot && history.current.renders.some((r) => r.id === shot) ? shot : newId();
  void run(async () => {
    await allowFolder('renders');
    const result = { at: new Date().toISOString(), preview: await previewOf(image), nice: true };
    const doc = history.current;
    const i = doc.renders.findIndex((r) => r.id === id);
    if (i >= 0) commit(setIn(doc, ['renders', String(i), 'results'], [result, ...doc.renders[i].results].slice(0, 8)));
    else commit({ ...doc, renders: [{ id, n: Math.max(0, ...doc.renders.map(shotNumber)) + 1, at: result.at, camera, background, thumbnail: result.preview, results: [result] }, ...doc.renders] });
    jobs.set(id, { state: 'done', done: 1, image, url: URL.createObjectURL(image) });
    await keepRender(id, image, true);
  });
  return id;
}
viewer.liveHost = {
  get light() {
    return renderLight();
  },
  get haze() {
    return docRenderLight();
  },
  queueBusy: () => [...jobs.values()].some((j) => j.state === 'rendering'),
  save: saveLive,
};

/** Render `id` again (nicely) with the model as it is now, queued; it saves itself. Its render under way stops first (it would run to its end, then this one). */
function renderAgain(id: string) {
  void allowFolder('renders');
  const running = jobs.get(id);
  if (running?.state === 'rendering') running.cancel = true;
  queueJob(id, { state: 'waiting', done: 0, again: true });
  render();
  run(renderQueue);
}

/** A render queued; the first after the queue was empty starts a new count for Render nice's "k/n images". */
function queueJob(id: string, job: RenderJob) {
  if (![...jobs.values()].some((j) => j.state === 'waiting' || j.state === 'rendering')) for (const j of jobs.values()) delete j.batch;
  jobs.set(id, { ...job, batch: true });
}

/** Render nice: a new render of the view, queued. */
async function shoot() {
  await allowFolder('renders');
  queueJob(await newShot(), { state: 'waiting', done: 0 });
  render();
  await renderQueue();
}

/** Snapshot: downloads the view as a PNG and keeps it in the renders (without opening them), ready to be rendered nicely. */
async function snapshot() {
  await allowFolder('renders');
  busy.add('Snapshot');
  render();
  await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))); // the bar shows before the work blocks
  try {
    const image = await viewer.snapshot(2);
    const id = await newShot([{ at: new Date().toISOString(), preview: await previewOf(image, 320, 'image/png'), nice: false }]);
    await keepRender(id, image, true);
  } finally {
    busy.delete('Snapshot');
    render();
  }
}

/** Renders the waiting shots one after another, oldest first; slower while the renders panel is closed; a live render first. */
async function renderQueue() {
  if (queueRunning) return;
  queueRunning = true;
  try {
    for (;;) {
      const shot = [...history.current.renders].reverse().find((r) => jobs.get(r.id)?.state === 'waiting');
      if (!shot) break;
      if (viewer.liveRendering()) {
        await new Promise((next) => setTimeout(next, 500));
        continue;
      }
      const job = jobs.get(shot.id)!;
      job.state = 'rendering';
      render();
      let shown = -1;
      try {
        const image = await viewer.renderNice(shotCamera(shot.camera, shot.aspect), viewer.backdropColours(), renderLight(), docRenderLight(), 256, {
          show: (canvas) => ((job.canvas = canvas), render()),
          progress(done) {
            job.done = done;
            if (Math.floor(done * 100) !== shown) (shown = Math.floor(done * 100)), showRenderProgress(shot.id, done);
          },
          cancelled: () => !!job.cancel || !history.current.renders.some((r) => r.id === shot.id),
          slow: () => !rendersOpen,
        });
        Object.assign(job, { state: 'done', image, url: URL.createObjectURL(image) });
        // a small copy goes into the document, so the result outlives the session (no undo step of its own)
        const preview = await previewOf(image);
        const doc = history.current;
        const i = doc.renders.findIndex((r) => r.id === shot.id);
        if (i >= 0) history.replace(setIn(doc, ['renders', String(i), 'results'], [{ at: new Date().toISOString(), preview, nice: true }, ...doc.renders[i].results].slice(0, 8)));
        await keepRender(shot.id, image, !!job.again);
      } catch (err) {
        Object.assign(job, { state: 'failed', error: (err as Error).message });
      }
      job.canvas = undefined;
      render();
    }
  } finally {
    queueRunning = false;
  }
}

/** A render's number in file names: its own, else counted from the oldest. */
const shotNumber = (shot: RenderShot) => shot.n ?? history.current.renders.length - history.current.renders.indexOf(shot);

/** A picture's file name: `<file>_render_<n>_<date>_<time>.png` (local time), every version its own. */
function renderName(id: string, at = new Date()) {
  const shot = history.current.renders.find((r) => r.id === id);
  const p = (k: number) => String(k).padStart(2, '0');
  const when = `${at.getFullYear()}-${p(at.getMonth() + 1)}-${p(at.getDate())}_${p(at.getHours())}-${p(at.getMinutes())}-${p(at.getSeconds())}`;
  return `${project()}_render_${shot ? shotNumber(shot) : 0}_${when}.png`;
}

/** Saves a finished render of this session to Downloads. */
function downloadRender(id: string) {
  const image = jobs.get(id)?.image;
  if (image) download(image, renderName(id));
}

/** Kinds whose folder failed to be written to (gone, renamed, no permission): their row says so until picked again. */
const folderLost = new Set<ExportKind>();
/** Where this browser keeps a kind's picked folder (outside the document's folder), and the folders documents of a file name are in: by that name. */
const pickedKey = (kind: ExportKind, name = file.name) => `${kind} ${name}`;
const docFoldersKey = (name = file.name) => `folders ${name}`;
/** Whether `dir` holds the file `doc` itself. */
const holds = async (dir: FileSystemDirectoryHandle, doc: FileSystemFileHandle) => (await dir.resolve(doc).catch(() => null))?.length === 1;

/** The folder the saved document is in, if this browser knows it (one of those remembered for its name that holds it); null: unknown. */
async function knownDocFolder(name = file.name, doc = file.handle) {
  if (!doc) return null;
  for (const dir of (await recall<FileSystemDirectoryHandle[]>(docFoldersKey(name))) ?? []) if (await holds(dir, doc)) return dir;
  return null;
}

/** `dir` remembered as a folder documents named `name` are in (several may share a name, in different folders). */
async function rememberDocFolder(dir: FileSystemDirectoryHandle, name = file.name) {
  const known = (await recall<FileSystemDirectoryHandle[]>(docFoldersKey(name))) ?? [];
  const others = [];
  for (const d of known) if (!(await d.isSameEntry(dir))) others.push(d);
  await remember(docFoldersKey(name), [dir, ...others]);
}

/** Where files of `kind` go, as their Save to row shows it (see `UIContext.exportFolder`). */
const exportFolderState = (kind: ExportKind) => ({ to: exportTarget(kind), lost: folderLost.has(kind), can: canUseFolders(), saved: !!file.handle, folder: settings.exportFolders[kind] });

/**
 * Where files of `kind` go: the design's choice; none chosen, its folder next to the document once saved; null:
 * Downloads. `path`: folders down from the document's (next to it: none; picked inside it: those), so a copy of the
 * document elsewhere saves next to itself; a picked folder without it lies outside the document's folder.
 */
function exportTarget(kind: ExportKind): { kind: ExportTo; name: string; path?: string[] } | null {
  const to = history.current.exportTo?.[kind] ?? (file.handle ? { kind: 'folder' as const, name: `./${settings.exportFolders[kind]}` } : undefined);
  return to && to.kind !== 'downloads' ? to : null;
}

/** The folder files of `kind` go to (`create`: its folder next to the document made if missing); none: Downloads, or this browser does not know it. */
async function exportDir(kind: ExportKind, create: boolean) {
  const to = exportTarget(kind);
  if (!to) return null;
  if (to.kind === 'picked' && !to.path) return recall<FileSystemDirectoryHandle>(pickedKey(kind));
  const folder = await knownDocFolder();
  if (!folder) return null;
  let dir = folder;
  for (const name of to.kind === 'folder' ? [settings.exportFolders[kind]] : (to.path ?? [])) dir = await dir.getDirectoryHandle(name, { create });
  return dir;
}

/**
 * A file of `kind` kept: in its folder (Downloads instead when that fails, why in what it returns); without a folder downloaded
 * when `fallback`, else only kept in the design (a render's small copy). Where it went, for a message.
 */
async function keepFile(kind: ExportKind, blob: Blob, name: string, fallback = true): Promise<string> {
  const where = exportTarget(kind)?.name;
  const downloaded = () => (fallback && download(blob, name), 'Downloads');
  if (!where) return downloaded();
  try {
    const dir = await exportDir(kind, true);
    // its default folder whose document folder was not given (the picker cancelled): Downloads, quietly
    if (!dir && !history.current.exportTo?.[kind]) return downloaded();
    if (!dir) throw new Error(`this browser does not know the folder "${where}" yet`);
    if ((await dir.queryPermission({ mode: 'readwrite' })) !== 'granted') throw new Error(`the folder "${where}" needs your permission again`);
    const writable = await (await dir.getFileHandle(name, { create: true })).createWritable();
    await writable.write(blob);
    await writable.close();
    folderLost.delete(kind);
    return where;
  } catch (err) {
    folderLost.add(kind);
    download(blob, name);
    // why, in the caller's message (renders have none: said here)
    const why = `${(err as Error).name === 'NotFoundError' ? `the folder "${where}" is gone` : (err as Error).message}; pick it again under Save to`;
    if (kind === 'renders') notify(`Saved to Downloads: ${why}`, true);
    return `Downloads (${why})`;
  } finally {
    render();
  }
}

/** Render `id`'s picture as far as it got (still rendering), kept as one of its results; the render goes on. */
async function saveRenderNow(id: string) {
  await allowFolder('renders');
  const canvas = jobs.get(id)?.canvas;
  const image = canvas && (await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/png')));
  if (!image) return;
  const preview = await previewOf(image);
  const doc = history.current;
  const i = doc.renders.findIndex((r) => r.id === id);
  if (i >= 0) history.replace(setIn(doc, ['renders', String(i), 'results'], [{ at: new Date().toISOString(), preview, nice: true }, ...doc.renders[i].results].slice(0, 8)));
  await keepRender(id, image, true);
  render();
}

/** A finished picture of render `id` kept in the render folder, every version (see `keepFile`). */
const keepRender = (id: string, image: Blob, fallback: boolean) => keepFile('renders', image, renderName(id), fallback);

/**
 * Render `id`'s versions in a gallery: every picture of it in the render folder (asking for permission, this is a
 * click), else the small copies the file keeps and this session's full picture.
 */
async function showVersions(id: string) {
  const shot = history.current.renders.find((r) => r.id === id);
  if (!shot) return;
  const urls: string[] = [];
  const url = (blob: Blob) => (urls.push(URL.createObjectURL(blob)), urls.at(-1)!);
  let versions: Picture[] = shot.results.map((r) => ({ at: new Date(r.at), nice: r.nice, url: async () => r.preview }));
  const image = jobs.get(id)?.image;
  if (image) versions[0] = { ...versions[0], url: async () => url(image) };
  const dir = await exportDir('renders', false).catch(() => null); // ./renderings not made yet: none there
  if (dir && (await dir.requestPermission({ mode: 'readwrite' }).catch(() => 'denied')) === 'granted') {
    // its files: `<file>_render_<n>_<date>_<time>.png`
    const name = project().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const named = new RegExp(`^${name}_render_${shotNumber(shot)}_(\\d{4})-(\\d\\d)-(\\d\\d)_(\\d\\d)-(\\d\\d)-(\\d\\d)\\.png$`);
    const found: Picture[] = [];
    try {
      for await (const entry of dir.values()) {
        const m = entry.kind === 'file' && entry.name.match(named);
        if (m) found.push({ at: new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]), nice: true, url: async () => url(await (entry as FileSystemFileHandle).getFile()) });
      }
      if (found.length) versions = found.sort((a, b) => +b.at - +a.at);
    } catch {
      folderLost.add('renders'); // gone: the copies in the file
    }
  }
  // its shape, camera and actions above its pictures (those starting something close it)
  let close = () => {};
  const act = (text: string, title: string, go: () => void) => Object.assign(document.createElement('button'), { textContent: text, title, onclick: () => (close(), go()) });
  const aspect = Object.assign(document.createElement('select'), { title: 'The shape of its picture (its next render)' });
  aspect.append(...Object.entries(ASPECTS).map(([v, text]) => new Option(text, v, false, v === (shot.aspect ?? '16:9'))));
  aspect.onchange = () => {
    const i = history.current.renders.findIndex((r) => r.id === id);
    if (i >= 0) commit(setIn(history.current, ['renders', String(i), 'aspect'], aspect.value));
  };
  const shape = Object.assign(document.createElement('label'), { className: 'aspect' });
  shape.append('Aspect', aspect);
  const nice = shot.results.some((r) => r.nice);
  const tools = [
    shape,
    act(nice ? 'Render again' : 'Render nice', 'Render this view nicely with the model as it is now (saves itself)', () => renderAgain(id)),
    act('Use view', 'Turn the 3D view to its camera', () => viewer.setCameraState(shot.camera)),
    deleteButton('Delete this render', () => (close(), commit({ ...history.current, renders: history.current.renders.filter((r) => r.id !== id) }))),
  ];
  close = openVersions(`Render ${shotNumber(shot)}`, versions, async (v) => download(await (await fetch(await v.url())).blob(), renderName(id, v.at)), () => urls.forEach((u) => URL.revokeObjectURL(u)), tools);
}

/**
 * Where files of `kind` are saved from now on (none: Downloads). A picked folder: the last one again, or picked (`pick`,
 * or none known yet). Next to the document and its folder there: the document's folder, which a page cannot see; picked
 * once (the picker starts there), checked to hold the document, then remembered for all kinds.
 */
async function pickExportFolder(kind: ExportKind, to: ExportTo, pick = false) {
  const set = (name: string, path?: string[]) => (folderLost.delete(kind), commit({ ...history.current, exportTo: { ...history.current.exportTo, [kind]: { kind: to, name, ...(path ? { path } : {}) } } }));
  if (to === 'downloads') return set('Downloads');
  if (to === 'picked') {
    const last = await recall<FileSystemDirectoryHandle>(pickedKey(kind));
    const dir = last && !pick ? last : await window.showDirectoryPicker!({ id: `makermaker-${kind}`, mode: 'readwrite', startIn: last ?? file.handle ?? 'documents' }).catch(() => null);
    if (!dir) return render(); // cancelled: stays as it is
    // inside the document's folder: kept as the way down from it (a copy of the document saves beside itself)
    const home = await knownDocFolder();
    const down = home && (await home.resolve(dir).catch(() => null));
    if (down) return set(`./${down.join('/')}`, down);
    await remember(pickedKey(kind), dir);
    return set(dir.name);
  }
  const folder = await documentFolder();
  if (!folder) return render();
  if (to === 'folder') await folder.getDirectoryHandle(settings.exportFolders[kind], { create: true });
  set(to === 'beside' ? folder.name : `${folder.name}/${settings.exportFolders[kind]}`);
}

/** The folder the saved document is in, with permission: known to this browser, else picked (checked to hold it) and remembered; null: none (unsaved, cancelled). */
async function documentFolder() {
  const doc = file.handle;
  if (!doc) return null;
  let folder = await knownDocFolder();
  if (!folder || (await folder.requestPermission({ mode: 'readwrite' })) !== 'granted') {
    folder = (await window.showDirectoryPicker!({ id: 'makermaker-document', mode: 'readwrite', startIn: doc }).catch(() => undefined)) ?? null;
    if (!folder) return null;
    if (!(await holds(folder, doc))) return notify(`"${folder.name}" does not hold ${file.name}: pick the folder the document is in`, true), null;
    await rememberDocFolder(folder);
  }
  return folder;
}

/**
 * Asked for at a click, so files of `kind` can be written later: permission for its folder, if one is set; a folder
 * found from the document's, which this browser does not know for this document yet (a copy, moved, new): a folder
 * picked now. The document's: remembered, the files go beside it as set; any other: these files go there from now on
 * (a picker cannot say what it asks for, so whatever is picked counts). Cancelled: Downloads, asked again next time.
 */
async function allowFolder(kind: ExportKind) {
  if (!canUseFolders()) return;
  const to = exportTarget(kind);
  const doc = file.handle;
  if (doc && to && (to.kind !== 'picked' || to.path) && !(await knownDocFolder())) {
    notify(`Pick the folder ${file.name} is in (${EXPORT_KINDS[kind].toLowerCase()} files then go to ./${settings.exportFolders[kind]} there), or any folder to put them in`);
    const dir = await window.showDirectoryPicker!({ id: 'makermaker-document', mode: 'readwrite', startIn: doc }).catch(() => null);
    [status, statusAction] = ['', null];
    if (!dir) return render();
    if (!(await holds(dir, doc))) {
      await remember(pickedKey(kind), dir);
      folderLost.delete(kind);
      commit({ ...history.current, exportTo: { ...history.current.exportTo, [kind]: { kind: 'picked', name: dir.name } } });
      return;
    }
    await rememberDocFolder(dir);
    if (!history.current.exportTo?.[kind]) return pickExportFolder(kind, 'folder');
  }
  const dir = await exportDir(kind, false).catch(() => null);
  if (dir && (await dir.queryPermission({ mode: 'readwrite' })) !== 'granted') await dir.requestPermission({ mode: 'readwrite' });
}

/** A small data URL of a picture, `width` px wide (JPEG; PNG keeps transparency). */
async function previewOf(image: Blob, width = 320, type = 'image/jpeg') {
  const bitmap = await createImageBitmap(image);
  const canvas = Object.assign(document.createElement('canvas'), { width, height: Math.round((bitmap.height * width) / bitmap.width) });
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return canvas.toDataURL(type, 0.8);
}

/**
 * Imports a mesh file's triangles as a mesh body at the origin (it stays a mesh). Most have no unit: `unit` is the
 * guess or what the file says (`known`), and a dialog lets it be changed while the body shows at that size.
 */
function importMesh(name: string, parts: MeshPart[], unit: Unit = 'mm', known = false) {
  const doc = history.current;
  const title = name.replace(/\.[^.]*$/, '');
  const group: Group | null = parts.length > 1 ? { id: newId(), name: title, parent: null, visible: true, origin: { kind: 'parent' } } : null;
  // the file's sub-assemblies inside it: those holding more than one part, but not all of them
  const holds = new Map<string, number>();
  for (const p of parts) for (const g of p.in ?? []) holds.set(g.id, (holds.get(g.id) ?? 0) + 1);
  const subs = new Map<string, Group>();
  const placeOf = (p: MeshPart) => {
    let parent = group?.id ?? null;
    for (const g of p.in ?? []) {
      const n = holds.get(g.id)!;
      if (n < 2 || n === parts.length) continue;
      if (!subs.has(g.id)) subs.set(g.id, { id: newId(), name: g.name || 'Group', parent, visible: true, origin: { kind: 'parent' } });
      parent = subs.get(g.id)!.id;
    }
    return parent;
  };
  // a texture: a material of the file with its picture, one per picture (see-through as its first part)
  const looks = new Map<string, Material>();
  for (const p of parts)
    if (p.picture && !looks.has(p.picture.url)) looks.set(p.picture.url, { ...plainLook('#ffffff'), id: newId(), name: p.picture.name || `${title} texture ${looks.size + 1}`, image: p.picture.url, ...(p.translucency ? { translucency: p.translucency } : {}) });
  // see-through without a texture: a material of the file per colour and how see-through, as a STEP file's
  const clear = (p: MeshPart) => `${p.color} ${p.translucency}`;
  for (const p of parts)
    if (!p.picture && p.translucency && !looks.has(clear(p))) looks.set(clear(p), { ...plainLook(p.color ?? '#d8c3a0'), id: newId(), name: `See-through ${p.color ?? ''}`.trim(), translucency: p.translucency });
  const bodies = parts.map((p, k) => {
    const mesh: Feature = { id: newId(), type: 'mesh', source: name, vertices: toBase64(p.vertices), triangles: toBase64(p.triangles), ...(p.uvs ? { uvs: toBase64(p.uvs) } : {}), scale: ex(fmt(UNITS[unit])) };
    const body = newBody(doc.bodies.length + k, [mesh], placeOf(p));
    const look = p.picture ? looks.get(p.picture.url) : p.translucency ? looks.get(clear(p)) : undefined;
    return { ...body, name: group ? p.name || `Part ${k + 1}` : title, ...(p.color ? { color: p.color } : {}), ...(look ? { material: look.id } : {}) };
  });
  [selected, shapeSel] = [group ? [group.id] : [bodies[0].id], []];
  commit({ ...doc, groups: group ? [...doc.groups, group, ...subs.values()] : doc.groups, bodies: [...doc.bodies, ...bodies], materials: [...doc.materials, ...looks.values()] });
  notify(`Imported ${name}: ${group ? `${parts.length} parts, ` : ''}${parts.reduce((n, p) => n + p.triangles.length, 0) / 3} triangles`);
  const all = new Float32Array(parts.reduce((n, p) => n + p.vertices.length, 0));
  parts.reduce((at, p) => (all.set(p.vertices, at), at + p.vertices.length), 0);
  meshUnits(bodies.map((b) => b.id), extents(all), unit, known);
}

/**
 * The size of an imported mesh (its file's unit, or none: a guess), all its parts as one: a small dialog with the units (its numbers are mm, cm …) and
 * its size along X, Y and Z: typing one scales it so, the others follow. The bodies show at each size as it is set (the
 * import's undo step, rewritten). ✓, Enter or Esc closes it.
 */
function meshUnits(bodies: string[], size: Vec3, unit: Unit, known: boolean) {
  const box = Object.assign(document.createElement('div'), { className: 'mesh-units' });
  const buttons = (['mm', 'cm', 'm', 'in'] as Unit[]).map((u) => Object.assign(document.createElement('button'), { textContent: u, onclick: () => scaleTo(UNITS[u]) }));
  const fields = size.map((_, k) => Object.assign(document.createElement('input'), { className: 'number', spellcheck: false, title: `Its size along ${'XYZ'[k]} (the others follow)` }));
  fields.forEach((f) => Object.assign(f.dataset, { complete: '', noMeasure: '' }));
  fields.forEach((f, k) => (f.oninput = () => {
    const mm = length(f.value);
    if (mm && mm > 0 && size[k] > 0) scaleTo(mm / size[k], k);
  }));
  const close = () => (box.remove(), removeEventListener('keydown', keys, { capture: true }));
  const keys = (e: KeyboardEvent) => !editingText() && (pressed(e, 'confirm') || pressed(e, 'cancel')) && (e.stopImmediatePropagation(), e.preventDefault(), close());
  /** Scales the body by `s` (mm per file unit); the sizes show, but not in the field typed into (`typed`). */
  const scaleTo = (s: number, typed?: number) => {
    const doc = history.current;
    const scaled = bodies.reduce((d, id) => {
      const i = d.bodies.findIndex((b) => b.id === id);
      return i < 0 ? d : setIn(d, ['bodies', String(i), 'features', '0', 'scale'], ex(fmt(s)));
    }, doc);
    if (scaled === doc && !doc.bodies.some((b) => bodies.includes(b.id))) return close();
    history.replace(scaled);
    update();
    buttons.forEach((b) => b.classList.toggle('on', Math.abs(UNITS[b.textContent as Unit] - s) < 1e-9));
    fields.forEach((f, k) => k !== typed && (f.value = fmt((size[k] * s) / UNITS[history.current.units])));
  };
  const axis = (k: number) => Object.assign(document.createElement('span'), { className: `axis-${'xyz'[k]}`, textContent: 'XYZ'[k] });
  const text = (t: string) => Object.assign(document.createElement('span'), { textContent: t });
  box.append(text(known ? 'Its real size, from the file. Its numbers are' : 'The file has no unit. Its numbers are'), ...buttons, text('or its size'), ...fields.flatMap((f, k) => [axis(k), f]), panelButton('✓', 'Done ({confirm})', close));
  scaleTo(UNITS[unit]);
  document.body.append(box);
  addEventListener('keydown', keys, { capture: true });
}

/**
 * Imports a STEP file at the origin (in mm, as the file says); the kernel reads it. An assembly or several solids: its
 * groups, bodies and materials. One solid, or what `readStep` cannot place: one body. `native`: converted from a
 * native CAD file, its top group named after the file; `note`: added to the notice.
 */
function importStep(name: string, data: string, native = false, note = '') {
  const doc = history.current;
  const tree = readStep(data);
  if (tree && (tree.children.length || tree.parts.length > 1)) {
    if (native) tree.name = '';
    let count = doc.bodies.length;
    const made = stepObjects(tree, name, doc.materials, (features, group) => newBody(count++, features, group));
    for (const id of made.folded) folded.add(id);
    [selected, shapeSel] = [[made.root], []];
    commit({ ...doc, bodies: [...doc.bodies, ...made.bodies], groups: [...doc.groups, ...made.groups], materials: [...doc.materials, ...made.materials] });
    notify(`Imported ${name}: ${made.bodies.length} bodies in ${made.groups.length} groups, ${made.materials.length} new materials${note}`);
    // once it is built: its groups turned other than the drawing (parts drawn another way up) offered to align
    void kernel.idle().then(() => {
      const turned = (id: string) => {
        const q = new Quaternion();
        groupPlace(id).decompose(new Vector3(), q, new Vector3());
        return Math.abs(q.w) < 1 - 1e-9;
      };
      if (history.current.groups.some((g) => g.id === made.root) && ownOrigins(history.current, [made.root]).some(turned)) alignOriginsPanel([made.root]);
    });
    return;
  }
  const step: Feature = { id: newId(), type: 'step', source: name, data };
  const body = { ...newBody(doc.bodies.length, [step]), name: name.replace(/\.[^.]*$/, '') };
  [selected, shapeSel] = [[body.id], []];
  commit({ ...doc, bodies: [...doc.bodies, body] });
  if (note) notify(`Imported ${name}${note}`);
}

const PICTURES = ['.png', '.jpg', '.jpeg', '.webp', '.gif'];
/**
 * A field's value measured instead of typed (the Distance measure key, or the button by To object). Not typed in since it came (or since the
 * last measure went in): it replaces that; typed in (+, a space …): it goes in at the cursor.
 */
function measureInto(field: HTMLInputElement) {
  const was = measured.get(field);
  const [from, to] = !typed.has(field) ? [0, field.value.length] : was && was.text === field.value ? [was.from, was.to] : [field.selectionStart ?? field.value.length, field.selectionEnd ?? field.value.length];
  measureTool((mm) => {
    field.focus();
    const text = fmt(+(mm / UNITS[history.current.units]).toFixed(4));
    field.setRangeText(text, from, to, 'end');
    measured.set(field, { text: field.value, from, to: from + text.length });
    field.dispatchEvent(new Event('input', { bubbles: true }));
    render();
  });
}
// a double click in a text field selects all of it (as ⌘A), not a word
addEventListener('dblclick', (e) => {
  const field = e.target;
  if (field instanceof HTMLInputElement && ['text', 'search', 'number', ''].includes(field.getAttribute('type') ?? '')) field.select();
});
/** Fields typed in (not only filled by the app), and where the last measured value went in each. */
const typed = new WeakSet<HTMLInputElement>();
const measured = new WeakMap<HTMLInputElement, { text: string; from: number; to: number }>();
addEventListener('input', (e) => e instanceof InputEvent && e.target instanceof HTMLInputElement && typed.add(e.target), { capture: true });

/** The value field last in use, for the Measure button beside To object. */
let lastField: HTMLInputElement | null = null;
addEventListener('focusin', (e) => {
  if (e.target instanceof HTMLInputElement && e.target.closest('.axis-move:not(.measure)')) lastField = e.target;
});
const measureField = () => lastField?.isConnected && measureInto(lastField);

// the Distance measure key in a value field, where To object would work (not in the middle of a name, nor where a parameter could begin): measure it
addEventListener(
  'keydown',
  (e) => {
    const field = e.target;
    if (!(field instanceof HTMLInputElement) || field.dataset.noMeasure !== undefined || !('complete' in field.dataset) || !wantsT(e, field, 'measureValue')) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    measureInto(field);
  },
  { capture: true },
);

const IMPORTS = ['.step', '.stp', '.stl', '.obj', '.3mf', '.glb', '.skp', '.svg', '.dxf', ...NATIVE, ...PICTURES];

/**
 * Imports a file by its extension; false: not one it takes. STEP, native CAD files (through STEP) and meshes become bodies; SVG and DXF a sketch,
 * 1:1, and pictures an image to calibrate: on what lies at client point `at` (a work plane, a flat face, else the
 * ground; none: the ground at the origin), a drawing centred there. `along`: the files dropped or picked with it: an
 * OBJ takes its .mtl files from them (those it names, else all) and the pictures those name.
 */
function importFile(f: File, at?: { x: number; y: number }, along: File[] = []) {
  const ext = f.name.toLowerCase().match(/\.[^.]*$/)?.[0] ?? '';
  if (!IMPORTS.includes(ext)) return false;
  const ground = { placement: { kind: 'base', axis: 'xy', offset: 0 } as const, frame: { o: [0, 0, 0], x: [1, 0, 0], y: [0, 1, 0], n: [0, 0, 1] } as Frame, body: null, name: 'the ground', point: null };
  const target = (at && viewer.dropTarget(at.x, at.y)) ?? ground;
  run(async () => {
    await loading(f.name, async () => {
      try {
        await read();
      } catch (err) {
        throw new Error(`${f.name} could not be imported, it may be damaged: ${(err as Error).message}`);
      }
    }, NATIVE.includes(ext));
    if (!PICTURES.includes(ext)) fit(); // built and drawn: the camera onto what came in (it is selected)
  });
  return true;

  async function read() {
    if (ext === '.svg' || ext === '.dxf') return importDrawing(f.name, ext === '.svg' ? svgShapes(await f.text()) : dxfShapes(await f.text()), target);
    if (PICTURES.includes(ext)) return importPicture(f, target.frame, target.point);
    if (NATIVE.includes(ext)) {
      const { step, losses } = await nativeToStep(f);
      const errors = losses.filter((l) => l.severity === 'error').length;
      const warnings = losses.length - errors;
      importStep(f.name, step, true, warnings ? `; ${warnings} warning${warnings === 1 ? '' : 's'} (details in the console)` : '');
      if (losses.length) console.warn(`${f.name}: what did not come across`, losses);
      if (errors) notify(`${f.name}: imported, but ${errors} thing${errors === 1 ? '' : 's'} could not be read (details in the console)`, true);
      return;
    }
    const plain = (mesh: { vertices: Float32Array; triangles: Uint32Array }): MeshPart[] => [{ ...mesh, name: '', color: null }];
    if (ext === '.stl') return importMesh(f.name, plain(parseStl(await f.arrayBuffer())));
    if (ext === '.glb') return importMesh(f.name, await parseGlb(await f.arrayBuffer()), 'm', true);
    if (ext === '.skp') return importMesh(f.name, await parseSkp(await f.arrayBuffer()), 'm', true);
    if (ext === '.3mf') {
      const { parts, unit } = await parse3mf(await f.arrayBuffer());
      return importMesh(f.name, parts, unit, true);
    }
    if (ext !== '.obj') return importStep(f.name, await f.text());
    const text = await f.text();
    const kind = objKind(text);
    const mtls = along.filter((m) => /\.mtl$/i.test(m.name));
    const named = mtls.filter((m) => mtlFiles(text).includes(m.name.toLowerCase()));
    const mtl = (await Promise.all((named.length ? named : mtls).map((m) => m.text()))).join('\n');
    const pictures = await Promise.all(along.filter((p) => mtlPictures(mtl).includes(p.name.toLowerCase())).map(async (p) => [p.name.toLowerCase(), `data:${p.type || 'image/png'};base64,${toBase64(new Uint8Array(await p.arrayBuffer()))}`]));
    importMesh(f.name, parseObj(text, kind.zUp, mtl || undefined, Object.fromEntries(pictures)), kind.unit);
  }
}

/** Of files dropped or picked together, those an OBJ among them takes along (see `importFile`): not imported on their own. */
async function objCompanions(files: File[]): Promise<Set<File>> {
  if (!files.some((f) => /\.obj$/i.test(f.name))) return new Set();
  const mtls = files.filter((f) => /\.mtl$/i.test(f.name));
  const named = (await Promise.all(mtls.map((f) => f.text()))).flatMap(mtlPictures);
  return new Set([...mtls, ...files.filter((f) => named.includes(f.name.toLowerCase()))]);
}

/** A drawing's shapes as a new sketch on `target`, 1:1, its middle at `target.point` (none: its own origin there). */
function importDrawing(name: string, shapes: Shape2[], target: { placement: Target['placement']; frame: Frame; body: string | null; name: string; point: Vector3 | null }) {
  if (!shapes.length) return fail(`${name}: nothing drawn in it that a sketch takes`);
  const boxes = shapes.map((q) => bounds(q.kind === 'circle' ? q : { ...q, r: 0, rot: 0 }));
  const [x0, y0, x1, y1] = [0, 1, 2, 3].map((k) => (k < 2 ? Math.min : Math.max)(...boxes.map((b) => b[k])));
  const [u, v] = target.point ? uvOf(target.frame, target.point) : [0, 0];
  const [dx, dy] = target.point ? [u - (x0 + x1) / 2, v - (y0 + y1) / 2] : [0, 0];
  const at = (pts: [number, number][]) => roundPts(pts.map(([x, y]) => [x + dx, y + dy]));
  const sides = (q: { curves?: (Curve | null)[] }) => (q.curves ? { curves: roundCurves(q.curves.map((c) => (!c ? null : 'mid' in c ? { mid: at([c.mid])[0] } : { c1: at([c.c1])[0], c2: at([c.c2])[0] }))) } : {});
  const doc = history.current;
  const sketch = { ...sketchAt({ sketch: null, ...target }, doc.sketches.length), name: name.replace(/\.[^.]*$/, '') };
  sketch.shapes = shapes.map((q): Profile => (q.kind === 'circle' ? { id: newId(), kind: 'circle', x: len(q.x + dx), y: len(q.y + dy), d: len(q.d) } : q.kind === 'polygon' ? { id: newId(), kind: 'polygon', pts: at(q.pts), ...sides(q), r: len(0), rot: ex('0') } : { id: newId(), kind: 'line', pts: at(q.pts), ...sides(q) }));
  [selected, shapeSel] = [[sketch.id], []];
  commit({ ...doc, sketches: [...doc.sketches, sketch] });
  notify(`${name}: ${shapes.length} shape${shapes.length === 1 ? '' : 's'} as sketch "${sketch.name}" on ${target.name}, 1:1`);
}

/** A picture as an image on `frame`, its middle at `point` (none: the frame's origin), 100 mm wide until calibrated. */
async function importPicture(f: File, frame: Frame, point: Vector3 | null) {
  const data = await new Promise<string>((done) => {
    const reader = new FileReader();
    reader.onload = () => done(reader.result as string);
    reader.readAsDataURL(f);
  });
  const doc = history.current;
  const image: ImageRef = { id: newId(), name: f.name.replace(/\.[^.]*$/, ''), data, frame: { ...frame, o: point ? point.toArray() : frame.o }, width: 100, opacity: 1, key: null, tolerance: 0.1, visible: true };
  [selected, shapeSel] = [[image.id], []];
  commit({ ...doc, images: [...doc.images, image] });
  calibrate(image.id);
}

/**
 * Calibrating an image: click two points on it, then type their real distance: it grows or shrinks about the first.
 * Enter or ✓ keeps it, Esc leaves it as it was.
 */
function calibrate(id: string) {
  const doc0 = history.current;
  const i = doc0.images.findIndex((im) => im.id === id);
  const im = doc0.images[i];
  if (!im) return;
  const [o, n] = [new Vector3(...im.frame.o), new Vector3(...im.frame.n)];
  const onPicture = () => {
    const p = viewer.pointer();
    return p && viewer.pointOnPlane({ clientX: p.x, clientY: p.y } as MouseEvent, o, n);
  };
  // a snap point or edge (a picture's corner …): onto the picture's plane; else the pointer there, along the guides
  const aimed = (at: Vector3 | undefined, what: string | undefined) => (at && what && !what.startsWith('on face') && what !== 'on picture' ? at.clone().addScaledVector(n, -at.clone().sub(o).dot(n)) : snapped(onPicture()));
  const pts: Vector3[] = [];
  const u = doc0.units;
  const [fx, fy] = [new Vector3(...im.frame.x), new Vector3(...im.frame.y)];
  // on the guide lines through the first point when near them
  const snapped = (p: Vector3 | null | undefined) => {
    if (!p || !pts[0]) return p;
    const by = p.clone().sub(pts[0]);
    const reach = viewer.reachAt(p);
    const [dx, dy] = [by.dot(fx), by.dot(fy)];
    return pts[0].clone().addScaledVector(fx, Math.abs(dx) < reach ? 0 : dx).addScaledVector(fy, Math.abs(dy) < reach ? 0 : dy);
  };
  const end = () => {
    viewer.aiming = null;
    viewer.cancelFacePick();
    viewer.showMeasureLine(null);
    viewer.showCrossGuides(null);
    tips.cursorTip(null);
    removeEventListener('keydown', skip, { capture: true });
  };
  // Enter: this step is done, the picture stays as it is
  const skip = (e: KeyboardEvent) => {
    if (editingText()) return; // keys typed into a text area are its own
    if (!pressed(e, 'confirm')) return;
    e.stopImmediatePropagation();
    e.preventDefault();
    end();
    toolHint = null;
    render();
  };
  addEventListener('keydown', skip, { capture: true });
  const pick = () =>
    viewer.pickFace((face) => {
      const p = face && aimed(face.snap, face.what);
      if (!face) return end(), (toolHint = null), render();
      if (!p) return pick();
      pts.push(p);
      viewer.showMeasureLine(pts[0], pts[1] ?? null);
      if (pts.length === 1) viewer.showCrossGuides(p, fx, fy);
      if (pts.length < 2) return pick();
      end();
      // the distance as it is now; typing the real one scales the image about the first point
      const now = pts[0].distanceTo(pts[1]);
      valuePanel(
        [{ label: 'Distance', value: fmt(+(now / UNITS[u]).toFixed(3)), title: 'Distance: how far apart the two points really are' }],
        ([t]) => {
          const real = length(t);
          if (!real || real <= 0) return;
          const k = real / now;
          const next = { ...im, width: im.width * k, frame: { ...im.frame, o: pts[0].clone().add(o.clone().sub(pts[0]).multiplyScalar(k)).toArray() as Vec3 } };
          const doc = withResizedImage(doc0, next);
          if (history.current === doc0) history.push(doc);
          else history.replace(doc);
          update();
        },
        (ok) => (ok ? render() : history.current !== doc0 ? undo() : render()),
        'Calibrate: the real distance between the two points · [{confirm}] Finalize · [{cancel}] Abort',
      );
    }, true);
  viewer.aiming = (a) => {
    if (a?.what.startsWith('on face')) viewer.aimAt(null); // the point lies on the picture, not on that face
    const p = aimed(a?.at, a?.what);
    viewer.showMeasureLine(pts[0] ?? p, pts[0] ? p : null);
    tips.cursorTip([a && a.what !== 'on picture' && !a.what.startsWith('on face') ? a.what : null, pts.length ? 'Click the second point' : 'Click a point on the picture whose distance to another you know'].filter(Boolean).join('\n'));
  };
  toolHint = 'Calibrate: click two points on the picture whose distance you know · then type it · [{confirm}] skips, it stays as it is';
  render();
  pick();
}

const selectedImages = () => history.current.images.filter((im) => selected.includes(im.id));

/** The selected images, each changed from how it was at the start of a tool, one undo step; Esc puts them back. */
function imagePanel(fields: Parameters<typeof valuePanel>[0], change: (im: ImageRef, values: string[]) => ImageRef | null, hint: string, done = () => {}) {
  const doc0 = history.current;
  return valuePanel(
    fields,
    (values) => {
      const doc = { ...doc0, images: doc0.images.map((im) => (selected.includes(im.id) ? (change(im, values) ?? im) : im)) };
      if (history.current === doc0) history.push(doc);
      else history.replace(doc);
      update();
    },
    (ok) => (done(), ok ? render() : history.current !== doc0 ? undo() : render()),
    hint,
  );
}

/** Move on images: X / Y / Z distances, live, starting at `by` (mm: a drag's, shown moved at once). */
function moveImages(by: Vec3 = [0, 0, 0]) {
  const u = history.current.units;
  const label = (k: number) => 'XYZ'[k];
  const panel = imagePanel(
    [0, 1, 2].map((k) => ({ label: label(k), value: fmt(by[k] / UNITS[u]), title: `How far along ${label(k)}, in ${u}` })),
    (im, values) => {
      const by = values.map((t) => length(t));
      return by.every((v) => v !== null) ? { ...im, frame: { ...im.frame, o: im.frame.o.map((v, k) => v + by[k]!) as Vec3 } } : null;
    },
    'Move the picture: X, Y, Z · [{confirm}] Finalize · [{cancel}] Abort · or drag it in the view',
  );
  if (by.some(Boolean)) panel.inputs[0].dispatchEvent(new Event('input'));
  return panel;
}

/** Rotate on images: each turns about its middle, in its plane, the angle shown as for a line. */
function turnImages() {
  const [first] = selectedImages();
  const [at, n, x] = [new Vector3(...first.frame.o), new Vector3(...first.frame.n), new Vector3(...first.frame.x)];
  imagePanel(
    [{ label: 'Turn °', value: '0', raw: true, title: 'Degrees, around its middle' }],
    (im, [t]) => {
      const angle = Number(t);
      if (!Number.isFinite(angle)) return null;
      const rad = (angle * Math.PI) / 180;
      const axis = new Vector3(...im.frame.n);
      const turned = (v: Vec3) => new Vector3(...v).applyAxisAngle(axis, rad).toArray() as Vec3;
      return { ...im, frame: { ...im.frame, x: turned(im.frame.x), y: turned(im.frame.y) } };
    },
    `Rotate the picture around its middle: move the pointer, or type · ${angleKeys()} · click or [{confirm}] Finalize · [{cancel}] Abort`,
    () => angles.end(),
  );
  // as Rotate does for bodies: the pointer turns it at once, the same arc and steps
  const input = document.querySelector<HTMLInputElement>('.axis-move:not(.measure) input')!;
  const angles = angleControl({ input, axis: () => ({ at, dir: n, zero: x }) });
  angles.arm();
}

/** Asks for files to import (an OBJ with its .mtl and pictures). */
function pickImport() {
  const input = Object.assign(document.createElement('input'), { type: 'file', multiple: true, accept: [...IMPORTS, '.mtl'].join(',') });
  input.onchange = () =>
    run(async () => {
      const files = [...(input.files ?? [])];
      const taken = await objCompanions(files);
      for (const f of files) if (!taken.has(f)) importFile(f, undefined, files);
    });
  input.click();
}

/** The open file's name without its extension. */
const project = () => file.name.replace(/\.[^.]*$/, '');

/** Saves `blob` as a download named `name`. */
function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  Object.assign(document.createElement('a'), { href: url, download: name }).click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** A note in the top bar (`error`: something was refused or failed, shown in red; `action`: what a click on it does). */
function notify(message: string, error = false, action: (() => void) | null = null) {
  noteActivity(error ? 'error' : 'note', message);
  status = message;
  statusError = error;
  statusGood = false;
  statusAction = action;
  render();
  // an error shows a while, a plain note a little longer, then the tool's note again; one to click stays
  if (error) setTimeout(() => status === message && statusError && ((statusError = false), (status = ''), render()), 5000);
  else if (!action) setTimeout(() => status === message && !statusError && !statusAction && ((status = ''), render()), 8000);
}

const hintRow = Object.assign(document.createElement('div'), { className: 'tool-hint' });
let hintShown = '';
const hintPanel = Object.assign(document.createElement('div'), { className: 'axis-move cut-panel hint-only' });
// its ×: the Cancel key (Esc unless set otherwise), sent from the page itself: every tool ends as on that key
hintPanel.append(
  closeButton('Close: as {cancel}, the tool ends', () => send('cancel')),
);

const noteHtml = (t: string) => axisHtml(withKeys(t)).replace(/\[(.+?)\]/g, '<kbd>$1</kbd>');

/**
 * The top bar's note: an error (red), else good news (green: its first part big, the rest small below), else the last
 * message (grey; a click copies it, as an error's), else nothing. The tool's hint goes to the floating panel.
 */
function showNote() {
  const el = document.querySelector<HTMLElement>('#topbar .status');
  if (!el) return;
  // a tool waiting for a face: Tab reaches the faces behind the one lit
  const tab = keysOf('cycle')[0];
  const behind = toolHint && tab && viewer.picksFace ? `[${comboText(tab)}] Face behind` : null;
  // on a drawing sheet with no tool running: what can be done there
  // on a page with no tool running its hint stays in the footer (no floating box over the paper)
  const paper = drawings.open && !viewer.activeTool && !toolHint && !behind && !pointerNote;
  showHint(paper ? '' : [toolHint, behind, pointerNote].filter(Boolean).join(' · '));
  if (paper) document.getElementById('hint-text')!.innerHTML = noteHtml(drawings.hint);
  const [text, kind] = statusError && status ? [status, 'error'] : statusGood && status ? [status, 'note'] : [status, ''];
  const [head, ...rest] = kind === 'note' ? text.split(' · ') : [text];
  const action = !kind && statusAction;
  el.className = `status${kind ? ` ${kind}` : action ? ' offer' : text ? ' info' : ''}`;
  el.onclick = action || null;
  el.title = text.replaceAll(' · ', '\n') + (kind === 'error' || (!kind && !action) ? `\n${COPY_TIP}` : ''); // cut short when long: all of it on hover
  el.innerHTML = rest.length ? `<b>${noteHtml(head)}</b><small>${noteHtml(rest.join(' · '))}</small>` : noteHtml(head);
}

/**
 * The tool's hint (what to do, its keys, the pointer's other keys): its first part as the last row of the floating
 * panel open at the top (a tool without one gets a panel holding only that), the rest in the footer instead of the
 * selection's hints.
 */
function showHint(text: string) {
  const panel = [...document.querySelectorAll<HTMLElement>('.cut-panel:not(.hint-only)')].at(-1);
  const [head, ...rest] = text ? text.split(' · ') : [];
  const foot = document.getElementById('hint-text')!;
  foot.innerHTML = text ? noteHtml(rest.join(' · ')) : (foot.dataset.base ?? '');
  if (!text) return hintRow.remove(), hintPanel.remove(), belowHint();
  const changed = text !== hintShown;
  if (changed) {
    noteActivity('tool', text);
    hintRow.innerHTML = `<b>${noteHtml(head)}</b>`;
    hintShown = text;
  }
  const host = panel ?? hintPanel;
  if (host.lastElementChild !== hintRow) {
    host.append(hintRow);
    if (panel && !panel.classList.contains('measure')) atTop(panel); // wider with it (its min-width): centred again
  }
  if (panel) return hintPanel.remove(), belowHint();
  if (hintPanel.isConnected && !changed) return;
  document.body.append(hintPanel);
  atTop(hintPanel);
  belowHint();
}

/** A page's floating panel (see `drawingsPanel`) below a tool's hint at the top of the view, not over it. */
function belowHint() {
  const float = document.querySelector<HTMLElement>('.page-float');
  if (!float) return;
  atTop(float);
  if (hintPanel.isConnected) float.style.top = `${hintPanel.getBoundingClientRect().bottom + 6}px`;
}

// a floating panel added or removed later (after the hint was placed): the hint goes into it, or back to its own
new MutationObserver(() => showNote()).observe(document.body, { childList: true });

const fail = (message: string) => notify(message, true);

/** Good news in the top bar, green, a while over the last message. */
function cheer(message: string) {
  notify(message);
  statusGood = true;
  render();
  setTimeout(() => status === message && statusGood && ((statusGood = false), (status = ''), render()), 5000);
}

async function run(task: () => Promise<unknown>) {
  try {
    await task();
  } catch (err) {
    fail((err as Error).message);
  }
}

function load(opened: Doc, f: Omit<typeof file, 'saved'>) {
  // a design without its own background keeps the one last chosen from now on (a later choice does not change it)
  const doc = opened.background ? opened : { ...opened, background: settings.background };
  // its shapes' reference points as chosen when saved
  shapeRefs.clear();
  for (const [id, r] of Object.entries(doc.shapeRefs ?? {})) shapeRefs.set(id, r);
  // its lists folded as when saved; none saved: all groups folded
  folded.clear();
  for (const k of doc.folded ?? doc.groups.map((g) => g.id)) folded.add(k);
  history.reset(doc);
  file = { ...f, saved: doc, savedAt: f.versions.length ? versionDate(f.versions.at(-1)!) : undefined };
  void remember('lastDesign', f.handle); // opened again on the next start (`reopenLast`); a new design: none
  if (f.handle) void addRecent(f.handle);
  autosave = !!f.handle && localStorage.getItem('makermaker.autosave') === 'on';
  if (f.handle) void onlyHere(f.handle, true);
  offered = false;
  selected = [];
  status = '';
  statusAction = null;
  sketching = null;
  isolated = null;
  stopTool();
  viewer.setSketchGrid(null);
  viewer.fitNext(viewer.setViews(doc.views)); // fitted into view, a saved view keeps its direction
  update();
  void kernel.idle().then(() => viewer.holdFit(false)); // also when nothing needed building (the same file again)
}

function loadFile({ name, bytes, handle }: OpenedFile) {
  try {
    const { doc, versions, meshes, drawings: pictures } = unpack(bytes);
    kernel.useCache(meshes);
    drawings.useSaved(pictures);
    load(doc, { name, handle, versions });
  } catch (err) {
    throw new Error(`${name} could not be opened: ${(err as Error).message}`);
  }
}

/** The top bar's loader while a file is read (or `converted` first) and what it brought is built. */
async function loading<T>(name: string, task: () => Promise<T> | T, converted = false) {
  const label = `${converted ? 'Converting' : 'Opening'} ${name}`;
  const drawing = `${label}: drawing it`;
  busy.add(label);
  render();
  await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))); // the bar shows before the work blocks
  try {
    const out = await task();
    await kernel.idle();
    // built: the view takes it in (meshes, edges) a while longer, the page not answering meanwhile
    busy.delete(label);
    busy.add(drawing);
    render();
    await settled();
    return out;
  } finally {
    busy.delete(label);
    busy.delete(drawing);
    render();
  }
}

/** When the page draws smoothly again: 5 frames in a row under 60 ms apart (30 s at most). */
function settled() {
  return new Promise<void>((done) => {
    const start = performance.now();
    let [last, calm] = [start, 0];
    const tick = (t: number) => {
      calm = t - last < 60 ? calm + 1 : 0;
      last = t;
      if (calm >= 5 || t - start > 30000) done();
      else requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}

/** Whether the design on screen may make way: unchanged since saved, else asked (save it first, discard it, or cancel). */
async function mayReplace() {
  if (history.current === file.saved) return true;
  const answer = await ask('Unsaved changes', `${file.name} has changes that are not saved yet.`, ['Cancel', 'Discard them', 'Save']);
  if (answer === 2) await save();
  return answer === 1 || history.current === file.saved; // saved: it may go; the save cancelled: it stays
}

/** Open: a design; a file it imports goes into a new, empty design. */
async function openDesign() {
  const f = await openFile(IMPORTS);
  if (!f || !(await mayReplace())) return;
  if (f.name.toLowerCase().endsWith(EXTENSION)) return loading(f.name, () => loadFile(f));
  load(emptyDoc(history.current.units), { name: `${f.name.replace(/\.[^.]*$/, '')}${EXTENSION}`, versions: [] });
  importFile(new File([f.bytes as BlobPart], f.name));
}

function undo(redo = false) {
  const was = history.current;
  if (!(redo ? history.redo() : history.undo())) return;
  // where the joints stand is no undo step: they stay there
  const at = new Map(was.joints.map((j) => [j.id, j.value]));
  const doc = history.current;
  const joints = doc.joints.map((j) => (at.has(j.id) && at.get(j.id) !== j.value ? { ...j, value: at.get(j.id)! } : j));
  if (joints.some((j, i) => j !== doc.joints[i])) history.patch({ ...doc, joints });
  update();
}

/** The document as its file keeps it: with how it is looked at now (no undo step: looking around changes nothing). */
const withViews = (doc: Doc): Doc => ({ ...doc, views: viewer.viewsState(), openSheet: drawings.last ?? doc.openSheet, shapeRefs: Object.fromEntries(shapeRefs), folded: [...folded] });

/** `as`: into a new file, picked. */
async function save(as = false) {
  if (!as && file.handle && !(await onlyHere(file.handle))) return;
  const doc = history.current;
  const versions = addVersion(file.versions, doc);
  const saved = await saveFile(await pack(withViews(doc), versions, kernel.cached(), drawings.savedDrawings()), file.name, as ? undefined : file.handle);
  if (!saved) return;
  // saved under another name: its picked export folders go along, its folder if it is still the one it is in
  if (saved.name !== file.name) {
    for (const kind of Object.keys(EXPORT_KINDS) as ExportKind[]) {
      const picked = await recall<FileSystemDirectoryHandle>(pickedKey(kind));
      if (picked) await remember(pickedKey(kind, saved.name), picked);
    }
    const folder = await knownDocFolder();
    if (folder && saved.handle && (await holds(folder, saved.handle))) await rememberDocFolder(folder, saved.name);
  }
  file = { ...saved, versions, saved: doc, savedAt: new Date() };
  // saved as a file another tab has open: that tab lets it go
  if (as && saved.handle && (await openElsewhere(saved.handle))) takeOver(saved.handle);
  if (drawings.active) drawings.changed(); // {lastSaved}, {documentName}
  if (saved.handle) {
    void remember('lastDesign', saved.handle);
    void addRecent(saved.handle);
  }
  notify(`Saved ${new Date().toLocaleTimeString()}`);
}

const TOOL_KEYS: [Action, ToolKind][] = [
  ['rect', 'rect'],
  ['circle', 'circle'],
  ['ngon', 'ngon'],
  ['line', 'line'],
  ['sphere', 'sphere'],
];
/** Arrow actions and their screen direction. */
const NUDGES: [Action, [number, number]][] = [
  ['nudgeLeft', [-1, 0]],
  ['nudgeRight', [1, 0]],
  ['nudgeUp', [0, 1]],
  ['nudgeDown', [0, -1]],
];

// ⌘← / ⌘→ outside text fields (typing into a size label): not the browser's back and forward
addEventListener('keydown', (e) => {
  const field = e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || (e.target instanceof HTMLElement && e.target.isContentEditable);
  if (e.metaKey && (e.key === 'ArrowLeft' || e.key === 'ArrowRight') && !field) e.preventDefault();
}, { capture: true });

// app shortcuts (their keys: KEYS in ui/keys); tools, moves and picks in the 3D view see keys first
addEventListener('keydown', (e) => {
  const tool = TOOL_KEYS.find(([a]) => pressed(e, a))?.[1];
  const arrow = NUDGES.find(([a]) => pressed(e, a))?.[1];
  const axis = (['moveX', 'moveY', 'moveZ'] as const).findIndex((a) => pressed(e, a));
  if (pressed(e, 'save')) run(save);
  else if (pressed(e, 'saveAs')) run(() => save(true));
  else if (pressed(e, 'open')) run(openDesign);
  else if (pressed(e, 'reportBug')) e.preventDefault(), void reportBug();
  else if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement || e.target instanceof HTMLTextAreaElement || (e.target instanceof HTMLElement && e.target.isContentEditable)) return;
  else if (e.key === 'Tab' && e.target instanceof HTMLElement && e.target.matches(':focus-visible')) return; // a button reached by Tab: on to the next
  else if (pressed(e, 'commandBox')) e.repeat || viewer.holdNav(true); // opens when let go (`keyup` below)
  else if (pressed(e, 'newDoc')) run(newDesign);
  else if (pressed(e, 'alignOrigins')) alignOriginsPanel(selected.length ? selected : history.current.groups.filter((g) => !g.parent).map((g) => g.id));
  else if (pressed(e, 'terminal')) terminal.toggle();
  else if (pressed(e, 'moreSnaps') || pressed(e, 'fewerSnaps')) notify(`${comboText(keysOf('moreSnaps')[0])} / ${comboText(keysOf('fewerSnaps')[0])} split a line into more or fewer snap points: with a drawing tool, the Distance measure or To object on, put the pointer on the line`);
  else if (pressed(e, 'measureValue')) measureTool();
  else if (pending && pressed(e, 'confirm')) pending.apply?.();
  else if (pending && pressed(e, 'cancel')) cancelPending(), render();
  else if (pressed(e, 'undo')) undo();
  else if (pressed(e, 'redo')) undo(true);
  else if (pressed(e, 'fit')) fit();
  else if (pressed(e, 'home')) viewer.home();
  else if (pressed(e, 'lookAtFace')) viewer.lookAtFace();
  else if (pressed(e, 'noLight')) saveSettings((settings = { ...settings, noLight: !settings.noLight })), applySettings();
  else if (tool) void (viewer.activeTool === tool ? viewer.nextDrawMode() : startTool(tool)); // pressed again: its next mode
  else if (pressed(e, 'construction')) toggleConstruction();
  else if (pressed(e, 'extrude')) extrude();
  else if (pressed(e, 'revolve')) revolveTool();
  else if (pressed(e, 'rotate')) rotateTool();
  else if (pressed(e, 'offset')) offsetTool();
  // on a page: its Dimension and Text tools
  else if (drawings.active && pressed(e, 'dimension')) stopTool(), drawings.dimTool(), render();
  else if (drawings.active && pressed(e, 'pageText')) drawings.dimOff(), startTool('text', true), render();
  else if (pressed(e, 'joint')) jointTool();
  else if (pressed(e, 'loft')) loftTool();
  else if (pressed(e, 'bake')) bakeTool();
  else if (pressed(e, 'project')) projectTool();
  else if (pressed(e, 'sketch')) startNewSketch();
  else if (sketching && pressed(e, 'deselect')) sketchPath.length ? ((sketchPath = sketchPath.slice(0, -1)), (shapeSel = []), showSelection()) : exitSketch(); // up one sub-group, else out
  // on a page: through what lies under the pointer there
  else if (pressed(e, 'cycle')) (drawings.active && drawings.cycle(1)) || viewer.cycle(1);
  else if (pressed(e, 'cycleBack')) (drawings.active && drawings.cycle(-1)) || viewer.cycle(-1);
  else if (axis >= 0) (e.preventDefault(), moveAlong(axis, true)); // all three fields, the cursor in this one (the key is not typed into it)
  else if (pressed(e, 'move')) (e.preventDefault(), moveAlong(0, true));
  // arrows: 1 mm, Shift 10, Ctrl the minimum step
  else if (shapeSel.length && arrow) nudgeShapes(viewer.screenDir(...arrow), role(e, 'precise') ? settings.minStep : role(e, 'constrain') ? 10 : 1);
  // nudges along the world axis nearest to the arrow's screen direction
  else if (selected.length && arrow) nudge(viewer.screenAxis(...arrow).multiplyScalar(role(e, 'precise') ? settings.minStep : role(e, 'constrain') ? 10 : 1).toArray());
  else if (pressed(e, 'selectAll')) selectAll();
  // nothing selected: the next click picks what it acts on
  else if (pressed(e, 'toggleVisible')) selected.length ? toggleVisible() : pickFor('hide', toggleVisible);
  else if (pressed(e, 'delete')) remove();
  else if (selected.length && pressed(e, 'deselect')) select(null);
  else if (pressed(e, 'join')) applyBoolean('union');
  else if (pressed(e, 'subtract')) applyBoolean('subtract');
  else if (pressed(e, 'intersect')) applyBoolean('intersect');
  else if (pressed(e, 'duplicate')) duplicateAny();
  else if (pressed(e, 'again')) again();
  else if (textPicked() && (pressed(e, 'copy') || pressed(e, 'cut'))) return; // text marked on the page: the browser copies it
  else if (pressed(e, 'copy')) return void copy(false); // the browser's copy event follows (see `clip`)
  else if (pressed(e, 'cut')) return void copy(true);
  // a file in the clipboard goes to the 'paste' event; it comes right after this key if there is one
  else if (pressed(e, 'paste') || pressed(e, 'pasteInPlace')) {
    pasteHere = pressed(e, 'pasteInPlace');
    return void (pasteSoon = window.setTimeout(() => paste(pasteHere), 60));
  }
  else if (pressed(e, 'ungroup')) sketching && shapeSel.length ? groupShapes(true) : ungroup();
  else if (pressed(e, 'group')) sketching && shapeSel.length ? groupShapes() : groupTool();
  else return;
  e.preventDefault();
});

/** The parameters as the command box lists them: their value, what they are typed as if not a plain number. */
const paramRows = () =>
  Object.entries(history.current.params).map(([name, x]) => {
    const v = calculated(name);
    const value = v === null ? x.e : `${v} ${history.current.units}`;
    return { name, hint: isPlain(x.e) || v === null ? value : `${x.e}  = ${value}` };
  });

// the command box's key let go: the box opens, unless the pointer moved the view meanwhile
addEventListener('keyup', (e) => {
  if (!viewer.navHeld || keyOf(e) !== keysOf('commandBox')[0]?.key) return;
  e.preventDefault();
  if (!viewer.holdNav(false)) openCommandBox(commands(), (text) => (isPlain(text) ? fmt(+text) : calculated(text)), paramRows);
});

/**
 * The command API at work in the app (see src/api/commands.ts): each command one undo step, and what it made
 * selected. `window.makermaker` in the browser console (scripts and LLM tools will go through it).
 */
const cad = {
  /** Every command: its name, what it does, its parameters. */
  commands: describeCommands,
  /** Runs a command; its result (a new object's id, or what `list` tells). */
  run(name: string, args: Args = {}) {
    const from = history.current;
    const { doc, result } = runCommand(from, name, args);
    if (doc === from) return result;
    if (typeof result === 'string' && [...doc.bodies, ...doc.sketches, ...doc.groups].some((o) => o.id === result)) [selected, shapeSel] = [[result], []];
    commit(doc);
    return result;
  },
  select(ids: string[]) {
    [selected, shapeSel] = [ids, []];
    showSelection();
  },
  selection: () => [...selected],
  undo: () => undo(),
  redo: () => undo(true),
};
(window as unknown as { makermaker: typeof cad }).makermaker = cad;

// the browser checks (scripts/e2e): the app's state and where things are on the page; dev only
if (import.meta.env.DEV) {
  const page = (p: Vector3) => {
    const [x, y] = viewer.toScreen(p);
    const r = viewer.el.getBoundingClientRect();
    return [r.left + x, r.top + y];
  };
  (window as unknown as { makermakerTest: unknown }).makermakerTest = {
    reset: () => load(emptyDoc('mm'), { name: 'e2e', versions: [] }),
    /** The test pieces (src/doc/sample.ts, the ZOO) instead of an empty design. */
    zoo: () => load(sampleDoc(), { name: 'zoo', versions: [] }),
    doc: () => history.current,
    selected: () => [...selected],
    shapes: () => [...shapeSel],
    folded: () => [...folded],
    view: () => viewer.probe(),
    /** The sketches the view shows (ids). */
    sketches: () => viewer.sketches.map((s) => s.id),
    idle: () => kernel.idle(),
    /** The top bar's loader for `ms`, saying `label`. */
    busy: (label: string, ms: number) => busyWith(label, () => new Promise((done) => setTimeout(done, ms))),
    /** A world point (mm) on the page. */
    at: (p: Vec3) => page(new Vector3(...p)),
    /** A point (mm) of sketch `id`'s plane on the page. */
    inSketch: (id: string, u: number, v: number) => {
      const f = viewer.sketches.find((s) => s.id === id)?.frame;
      return f ? page(new Vector3(...toWorld(f, u, v))) : null;
    },
    /** Body `id` as last built: volume (mm³), box, separate pieces, the step that failed or broke it, a kernel error. */
    solid: (id: string) => {
      const m = viewer.measure(id);
      return { volume: m?.volume ?? 0, box: m ? [m.box.min.toArray(), m.box.max.toArray()] : null, pieces: pieceCounts.get(id) ?? 0, broken: brokenSteps.get(id)?.error ?? null, error: kernelErrors.get(id)?.error ?? null };
    },
    /** Body `id`'s texture coordinates' range (see `Viewer.uvRange`). */
    uvRange: (id: string) => viewer.uvRange(id),
    /** Body `id`'s middle on the page. */
    body: (id: string) => {
      const b = viewer.measure(id)?.box;
      return b ? page(b.getCenter(new Vector3())) : null;
    },
    /** Looks along `n` (from the scene to the eye) at all bodies and the origin (or box `around`), fitted. */
    look: (n: Vec3, around?: [Vec3, Vec3]) => {
      const box = around ? new Box3(new Vector3(...around[0]), new Vector3(...around[1])) : history.current.bodies.reduce((b, x) => b.union(viewer.measure(x.id)?.box ?? new Box3()), new Box3().expandByPoint(new Vector3()));
      viewer.lookAlong(new Vector3(...n).normalize(), box.getCenter(new Vector3()), box.isEmpty() || box.min.equals(box.max) ? undefined : box);
    },
    tool: { pattern: () => patternTool(), bake: () => bakeTool() },
    /** Opens a design (.mmk) or imports any other file, by its path in the project (testdata/…); waits until built. */
    async open(path: string) {
      const name = path.split('/').pop()!;
      const bytes = new Uint8Array(await (await fetch(`/${path}`)).arrayBuffer());
      if (name.toLowerCase().endsWith(EXTENSION)) loadFile({ name, bytes });
      else importFile(new File([bytes], name));
      await kernel.idle();
    },
  };
}

const terminal = pythonTerminal(
  viewer.el,
  rightDrawers,
  {
    doc: () => history.current,
    selection: cad.selection,
    async apply(start, { doc, selection, moves }, join) {
      await letGo();
      if (history.current !== start) return false;
      if (doc) commit(shared(start, doc), join);
      for (let k = 0; k < Math.abs(moves); k++) undo(moves > 0);
      if (selection) cad.select(selection);
      render();
      return true;
    },
    async measures() {
      await kernel.idle();
      const bodies = history.current.bodies;
      const placeOf = (id: string) => {
        const [offset, turn] = [new Vector3(), new Quaternion()];
        (bodyPlaces.get(id) ?? new Matrix4()).decompose(offset, turn, new Vector3());
        const half = Math.acos(Math.min(1, Math.abs(turn.w)));
        const axis = half > 1e-9 ? new Vector3(turn.x, turn.y, turn.z).normalize().multiplyScalar(Math.sign(turn.w) || 1) : new Vector3(0, 0, 1);
        return { angle: (2 * half * 180) / Math.PI, axis: axis.toArray(), offset: offset.toArray() };
      };
      const real = await kernel.measure(bodies.map((b) => ({ of: 'solid', body: b.id, place: placeOf(b.id) })));
      return Object.fromEntries(
        bodies.flatMap((b, k) => {
          const solid = real[k] as SolidMeasure | null;
          if (solid) return [[b.id, { volume: solid.volume, min: solid.min, max: solid.max }]];
          const m = viewer.measure(b.id); // a mesh: its triangles are all there is
          return m ? [[b.id, { volume: m.volume, min: m.box.min.toArray(), max: m.box.max.toArray() }]] : [];
        }),
      );
    },
    stopCheck: () => kernel.stopClash(),
    async check({ ids, clearance, joints }) {
      await kernel.idle();
      const doc = history.current;
      const { ask } = clashAsk(doc, ids, clearance, joints, []);
      const { hits, error } = ask.of.length ? await kernel.clash(ask) : { hits: [], error: undefined };
      if (error) throw new Error(`check: not all checked (${error})`); // a partial list would pass for the whole
      const name = (id?: string) => [...doc.bodies, ...doc.joints].find((o) => o.id === id)?.name;
      return hits.map((h) => ({ a: h.a, b: h.b, a_name: name(h.a), b_name: name(h.b), volume: h.volume, closest: h.closest ?? null, joint: h.joint ?? null, joint_name: name(h.joint) ?? null, value: h.value ?? null }));
    },
    async snapshots(shots) {
      busy.add('Snapshots');
      render();
      await kernel.idle();
      await new Promise((done) => requestAnimationFrame(done)); // what the build brought is in the view
      try {
        const files: Record<string, Uint8Array> = {};
        for (const { ids, from, name } of shots) files[`${project()}_${name.replace(/[\\/:*?"<>|]/g, '-')}.png`] = new Uint8Array(await (await viewer.snapshotOf(ids, from)).arrayBuffer());
        // several as one zip: browsers stop a burst of downloads
        const names = Object.keys(files);
        if (names.length === 1) download(new Blob([files[names[0]] as BlobPart], { type: 'image/png' }), names[0]);
        else download(new Blob([zipSync(files, { level: 0 }) as BlobPart], { type: 'application/zip' }), `${project()}_snapshots.zip`);
      } finally {
        busy.delete('Snapshots');
        render();
      }
    },
  },
  () => render(),
);

let pasteSoon = 0;
/** The last paste key was Paste in place. */
let pasteHere = false;
/** Whether text is marked on the page (outside fields), for ⌘C to copy instead of the selected objects. */
const textPicked = () => !!getSelection()?.toString().trim();
// a click into the view unmarks text, so ⌘C copies objects again
addEventListener('pointerdown', (e) => (e.target as Element).closest?.('canvas') && getSelection()?.removeAllRanges(), true);
// ⌘C / ⌘X: what they took goes into the system clipboard too, for other tabs
for (const type of ['copy', 'cut'] as const)
  addEventListener(type, (e) => {
    if (!clip || (e.target as HTMLElement).closest?.('input, textarea')) return;
    e.clipboardData?.setData(CLIP, clip);
    e.preventDefault();
    clip = '';
  });

// ⌘V with objects copied in another tab: pasted where they were; a file in the clipboard (a picture copied elsewhere): imported where the pointer is
addEventListener('paste', (e) => {
  if ((e.target as HTMLElement).closest?.('input, textarea')) return;
  // on a page: pictures onto it, text as a text there
  if (drawings.open) {
    // items copied on a page; else pictures onto it, text as a text there (not the model's ⌘V meanwhile)
    clearTimeout(pasteSoon);
    const items = e.clipboardData?.getData(PAGE_CLIP);
    if (items) return e.preventDefault(), drawings.pasteItems(JSON.parse(items) as PageClip);
    const files = [...(e.clipboardData?.files ?? [])];
    const text = e.clipboardData?.getData('text/plain') ?? '';
    if (files.length || text.trim()) return e.preventDefault(), drawings.paste(files, text);
  }
  const data = e.clipboardData?.getData(CLIP);
  if (data) {
    clearTimeout(pasteSoon);
    e.preventDefault();
    const c = JSON.parse(data) as Clip;
    return c.token === copied?.token ? paste(pasteHere) : pasteFrom(c);
  }
  const f = e.clipboardData?.files[0];
  if (!f) return;
  clearTimeout(pasteSoon);
  e.preventDefault();
  const name = f.name.includes('.') ? f : new File([f], `pasted.${f.type.split('/')[1] ?? 'png'}`, { type: f.type });
  if (!importFile(name, viewer.pointer() ?? undefined)) fail(`${f.name} is not a file that can be imported`);
});

addEventListener('dragover', (e) => e.preventDefault());
addEventListener('drop', (e) => {
  e.preventDefault();
  // only readable during the event, so all of it now
  const dropped = [...(e.dataTransfer?.items ?? [])].filter((item) => item.kind === 'file').map((item) => ({ folder: !!item.webkitGetAsEntry?.()?.isDirectory, file: item.getAsFile(), handle: item.getAsFileSystemHandle?.() }));
  const at = { x: e.clientX, y: e.clientY };
  run(async () => {
    const scripts: FileSystemFileHandle[] = [];
    const files = dropped.flatMap((d) => (d.file && !d.folder ? [d.file] : []));
    const taken = await objCompanions(files);
    for (const { folder, file: f, handle } of dropped) {
      const name = f?.name ?? 'That';
      if (f && taken.has(f)) continue;
      if (folder) fail(`"${name}" is a folder, and a folder cannot be opened or imported here. Drop files, or drop a folder of Python scripts on the Scripts list in the terminal.`);
      else if (!f) fail(`${name} could not be read.`);
      else if (/\.py$/i.test(f.name)) {
        const h = await handle;
        if (h instanceof FileSystemFileHandle) scripts.push(h);
        else fail(`${f.name}: Python scripts as files need Chrome or Edge.`);
      } else if (importFile(f, at, files)) continue;
      else if (f.name.toLowerCase().endsWith(EXTENSION)) {
        if (!(await mayReplace())) continue;
        await loading(f.name, async () => {
          const h = await handle;
          loadFile(h instanceof FileSystemFileHandle ? await readHandle(h) : { name: f.name, bytes: new Uint8Array(await f.arrayBuffer()) });
        });
      } else fail(`${f.name}: this kind of file cannot be opened or imported. These can: ${EXTENSION.slice(1).toUpperCase()}, STEP, STL, OBJ, 3MF, GLB, SketchUp, SVG, DXF, pictures, Python scripts.`);
    }
    if (scripts.length) await terminal.addFiles(scripts);
  });
});

// a click on an error note or a message copies all of it
addEventListener(
  'click',
  (e) => {
    const el = (e.target as Element).closest?.('#topbar .status.error, #topbar .status.info, p.error, span.error, .terminal-error');
    if (!el) return;
    const bar = el.matches('#topbar .status');
    navigator.clipboard.writeText(bar ? status : (el.textContent ?? '').trim()).then(
      () => notify('Copied the message'),
      () => fail('The browser did not allow copying'),
    );
  },
  { capture: true },
);

if (import.meta.env.PROD && 'serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js');

async function newDesign() {
  if (!(await mayReplace())) return;
  load(cubeDoc(history.current.units), { name: `untitled${EXTENSION}`, versions: [] });
}

/**
 * Whether this tab keeps `handle`: open in another tab too (two tabs saving one file overwrite each other), asked in a
 * dialog. Just opened (`opening`): this tab closes (the browser refusing: a new design instead) or takes the file over;
 * about to save: it takes it over, or does not save it (autosave off).
 */
async function onlyHere(handle: FileSystemFileHandle, opening = false): Promise<boolean> {
  if (!(await openElsewhere(handle))) return true;
  showElsewhere(handle); // its title flashes: a page cannot bring another tab to the front
  const text = 'Two tabs saving the same file overwrite each other.';
  if (!opening) {
    const take = (await ask(`${handle.name} is open in another tab`, `${text} Take it over here (the other tab lets it go), or do not save it here.`, ['Cancel', 'Take over'])) === 1;
    if (take) takeOver(handle);
    else (autosave = false), render();
    return take;
  }
  if ((await ask(`${handle.name} is already open in another tab`, `${text} Close this tab and go on in the other one (its title flashes), or take the file over here: the other tab lets it go.`, ['Take over', 'Close this tab'])) === 0) {
    takeOver(handle);
    return true;
  }
  window.close();
  // a tab the browser keeps open (it has a history): a new design instead
  load(cubeDoc(history.current.units), { name: `untitled${EXTENSION}`, versions: [] });
  await ask('Switch to the other tab', `${handle.name} stays open there (its title flashes). This tab shows a new design now.`, ['OK']);
  return false;
}

// another tab took this tab's file over: it lets it go (unsaved changes stay, as an untitled design)
answerTabs(
  () => file.handle,
  () => {
    const [name, unchanged] = [file.name, history.current === file.saved];
    clearTimeout(autosaveTimer);
    autosave = false;
    if (unchanged) load(cubeDoc(history.current.units), { name: `untitled${EXTENSION}`, versions: [] });
    else (file = { name: `untitled${EXTENSION}`, versions: [], saved: file.saved }), render();
    void ask(`${name} was taken over by another tab`, unchanged ? 'This tab let it go and shows a new design now.' : 'This tab let it go. What was not saved yet stays here as an untitled design: Save as keeps it in a new file.', ['OK']);
  },
);

/** A design by its handle, permission asked for first if it takes that; not there any more: off the recent files. */
async function openHandle(h: FileSystemFileHandle) {
  if ((await h.requestPermission({ mode: 'readwrite' })) !== 'granted' || !(await mayReplace())) return;
  const f = await readHandle(h).catch(async (err) => {
    if (!(err instanceof DOMException && err.name === 'NotFoundError')) throw err;
    await dropRecent(h);
    throw new Error(`${h.name} is not there any more (moved, renamed or deleted): taken off the recent files`);
  });
  await loading(f.name, () => loadFile(f));
}

/** The design opened or saved last, opened again; when the browser wants to ask first, a click on the note does. */
async function reopenLast() {
  const h = canUseFolders() ? await recall<FileSystemFileHandle>('lastDesign').catch(() => undefined) : undefined;
  if (!h || (await openElsewhere(h))) return; // open in another tab: this one starts with a new design
  const open = () => run(() => openHandle(h));
  if ((await h.queryPermission({ mode: 'readwrite' })) !== 'granted') return notify(`Open ${h.name} again`, false, () => ((status = ''), (statusAction = null), void open()));
  if (history.current === file.saved) await open(); // nothing changed meanwhile
}
void reopenLast();

update();
document.getElementById('loading')?.remove(); // the static one in index.html, shown until the app runs
