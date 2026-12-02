import { strToU8, zipSync } from 'fflate';
import { Vector3 } from 'three';
import type { DrawnProfile } from '../doc/profiles';
import { backdropId, backdropView, EYES, fieldOf, filled, SCALE_BAR, straightView as straight, frame, FRAME, newView, nearestScale, SCALES, scaleText, paperSize, titleBlockOf, textVariables, variables, VIEW_X, withBlock, withValueOnward } from '../doc/sheets';
import { isPicture, picturesFrom } from './pictures';
import { newId } from '../doc/sample';
import type { Curve, Dimension, Doc, PageImage, SectionMark, Sheet, SheetText, SheetView, TitleBlock, ViewCut } from '../doc/types';
import { angular, arrowFill, arrowHead, DIM, dimText, linear, type DimStyle, linearSize, round, type DimDrawn } from '../doc/dims';
import { arcOf } from '../doc/profiles';
import type { TextStyle } from '../doc/text';
import { boxOf, sketchCuts, type Cut } from '../io/cutfile';
import { backdropBox, inSquircle, insideBox, insideCircle, mapCut, pageDxf, pagesPdf, pageSvg, PENS, placedShading, squircle, placedView, viewMiddle, winAnsi, type Fill, type Page } from '../io/drawings';
import { hash } from '../kernel/meshCache';
import type { SavedDrawing } from '../io/design';
import { DOT_PX, type PaperOverlay } from '../viewer/paper';
import { modeNote, SketchTool } from '../viewer/sketch';
import { pixelsOf } from '../io/raster';
import { paramLookup } from '../doc/resolve';
import { dimLabel, FRAME_GAP, framesOf, layout, linesBox, plain, PLAIN_TEXT, restyled, textBox, withParams, type Frame, type TextLine } from '../doc/text';
import { fallbackFont, fromBase64, shippedFont } from './fonts';
import { editInPlace, measureWidth } from './textStyle';
import type { ViewDrawing } from '../kernel/drawing';
import { pressed, role } from './keys';

type P2 = [number, number];
type V3 = [number, number, number];
type Box = [number, number, number, number];

/** What the Drawings workspace needs from the app. */
export interface DrawingsHost {
  doc(): Doc;
  commit(next: Doc, join?: boolean): void;
  /** The panels drawn again (what is selected on the paper changed). */
  refresh(): void;
  /** A view as the model is built now (its bodies, section and joints) and what it depends on; null: nothing of it built. */
  project(v: SheetView): { key: string; drawing: () => Promise<ViewDrawing> } | null;
  /** The bodies drawing `v` shows and where it looks from (`ViewDrawing`'s picture axes: eye, x `right`); null: none. */
  seenAs(v: SheetView): { ids: string[]; eye: V3; right: V3 } | null;
  /** The threads seen end on in view `v`: their axis (picture mm), nominal radius and size ("M6"). */
  threadsOf(v: SheetView): { c: P2; r: number; size: string }[];
  /** The shapes of the sketches on sheet `id` (resolved, plane mm). */
  sheetShapes(id: string): DrawnProfile[];
  /** The selected bodies and groups. */
  selection(): string[];
  /** A new sheet of the selection (`all`: of all shown objects; the `drawing` command); its id, or null (said why). */
  newSheet(all?: boolean): string | null;
  /** A new empty page (looking as the last one, else the first page's look), its id. */
  emptySheet(): string;
  /** Title block `id` kept as the one new pages and designs get (this browser). */
  rememberBlock(id: string): void;
  /** This computer's dimension style and decimal places (Settings), where a document sets none. */
  defaults(): { dimStyle: DimStyle; decimals: number; dateFormat: string };
  /** Front, top, side and angled views of objects `ids` for sheet `s`, laid out on its paper (see `autoSheet`); null: nothing to draw. */
  viewsFor(ids: string[], s: Sheet): SheetView[] | null;
  viewer: {
    el: HTMLElement;
    activeTool: unknown;
    setPaper(id: string | null, page: Page | null, overlay?: PaperOverlay): void;
    /** The pages besides the open one, see-through, each at `at` (paper mm from the open page's corner). */
    setOtherPages(pages: { id: string; page: Page; at: P2 }[]): void;
    /** The view's switches top left: mode notes go above them. */
    toggles: HTMLElement;
    pointOnPlane(e: MouseEvent, at: Vector3, n: Vector3): Vector3 | null;
    pixelsPerMm(at: Vector3): number;
    /** The command box's key (Space) is held. */
    navHeld: boolean;
    toScreen(p: Vector3): [number, number];
    /** On paper, told where the view looks whenever it moved (paper mm from the open page's corner). */
    onPaperView: ((rect: [number, number, number, number]) => void) | null;
    /** On paper: the view onto that box (paper mm). */
    framePaper(box: [number, number, number, number]): void;
    /** The view moved by `dx`, `dy` mm, its look kept. */
    shiftView(dx: number, dy: number): void;
    paperModel(p: { ids: string[]; eye: V3; right: V3; mid: [number, number] | null; pan: [number, number]; at: [number, number]; scale: number } | null): void;
  };
  /** Opening and closing the workspace: the camera onto the paper, or back (and the model shown again). */
  enter(size: P2): void;
  leave(): void;
  /** Another page opened (the workspace open already): its own sketches show instead of the last one's. */
  opened(): void;
  /** An exported file kept in the drawings' folder (see main's `keepFile`); where it went. */
  keep(blob: Blob, name: string): Promise<string>;
  /** Asked for at the click: the drawings' folder's permission. */
  allowFolder(): Promise<void>;
  name(): string;
  /** When the design was saved last (null: not yet). */
  saved(): Date | null;
  notify(text: string, bad?: boolean): void;
  /** What the pages are working on, for the top bar's loader; null: nothing. */
  working(label: string | null): void;
}

/** The clipboard type of items copied on a page (see `PageClip`). */
export const PAGE_CLIP = 'application/x-makermaker-page';
/** Items copied on a page (from page `from`): drawings, texts, dimensions, pictures, section lines, their groups. */
export type PageClip = { from: string; views: SheetView[]; texts: SheetText[]; dims: Dimension[]; images: PageImage[]; marks: SectionMark[]; groups: string[][] };

/** The look of selection on the paper: its handles' reach, how near a dragged view snaps (px); degrees a turning point's pixel turns, and its steps. */
const PICK = { px: 8, snap: 6, orbit: 0.5, orbitStep: 5 };

/** What lies on the paper: a view, a text, a dimension, a section line, a picture, a title block text holding a value (`hdr:` and its id), or the rest of the title block (`BLOCK`). */
type Hit = { kind: 'view' | 'text' | 'dim' | 'mark' | 'image' | 'field' | 'block' | 'backdrop'; id: string };

/** The Dimension tool's modes: one at a time, a chain (each from the last point, on one line), cumulative (each from the first point, stacked). */
export const DIM_MODES = ['linear', 'chain', 'cumulative', 'angle'] as const;
export type DimMode = (typeof DIM_MODES)[number];
/** Each mode's name in its note (see `modeNote`). */
const DIM_NAMES: Record<DimMode, string> = { linear: 'Dimension: one at a time', chain: 'Dimension: chain (each from the last point, on one line)', cumulative: 'Dimension: cumulative (each from the first point, stacked)', angle: 'Dimension: an angle (two straight lines, then where its arc goes)' };
/** A round line in a drawing: its centre and radius (picture mm), a whole circle or an arc; `seen`: all round as seen lines; `at`: a model circle's centre (world mm; seen slanted, an ellipse in an angled drawing). */
/** A circle or arc of a drawing; `along`: its own points as drawn (picture mm): an arc's, an angled drawing's ellipse's; none: a whole circle. */
type Round = { c: P2; r: number; full: boolean; seen: boolean; at?: V3; along?: P2[] };
/** A model circle as an angled drawing shows it: its centre (picture and world mm), radius, the ellipse it makes (picture points). */
type Ellipse = { c: P2; at: V3; r: number; pts: P2[]; full: boolean };
/**
 * What a drawing offers dimensions (picture mm): the points to snap to, its circles and arcs, its model corners (their
 * picture point, world point); its picture to paper; `straight`: measured in the picture (else between corners in 3D).
 */
type Geometry = { pts: P2[]; rounds: Round[]; segs: [P2, P2][]; corners: { p: P2; at: V3 }[]; ellipses: Ellipse[]; axes?: [V3, V3]; map: (p: P2) => P2; scale: number; straight: boolean };
/**
 * How far a dimension got in the Dimension tool: its first point, both (being placed), a circle (being placed), or a
 * chain or cumulative series' points picked so far (a click beside them places it).
 */
type DimStep =
  | { kind: 'a'; view: string; a: P2 }
  | { kind: 'ab'; view: string; a: P2; b: P2 }
  | { kind: 'round'; view: string; round: Round }
  | { kind: 'points'; view: string; pts: P2[] }
  | { kind: 'line'; view: string; a: [P2, P2] }
  | { kind: 'lines'; view: string; a: [P2, P2]; b: [P2, P2] };

/** A dimension's value as written (ISO 129: 3.5 mm). */
const DIM_LOOK = { ...PLAIN_TEXT, size: DIM.text };
/** Dimensions go on straight drawings: not turned, not in perspective, not the angled one. */
const dot2 = (a: P2, b: P2) => a[0] * b[0] + a[1] * b[1];
const dist = (a: P2, b: P2) => Math.hypot(a[0] - b[0], a[1] - b[1]);
/** How far `p` lies from segment a–b. */
const segDist = (p: P2, a: P2, b: P2) => {
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1)));
  return dist(p, [a[0] + t * dx, a[1] + t * dy]);
};
/** A linear dimension's direction across which its offset counts (see `linear`). */
const across = (dir: Dimension['dir'], a: P2, b: P2): P2 => {
  if (dir === 'h') return [0, 1];
  if (dir === 'v') return [1, 0];
  const l = dist(a, b) || 1;
  return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l];
};

/** The arc from `a` through `mid` to `b` as points, for a preview. */
function arcPoints(a: P2, mid: P2, b: P2): P2[] {
  const o = arcOf(a, mid, b);
  if (!o) return [a, b];
  return Array.from({ length: 33 }, (_, i) => [o.c[0] + o.r * Math.cos(o.a0 + ((o.a1 - o.a0) * i) / 32), o.c[1] + o.r * Math.sin(o.a0 + ((o.a1 - o.a0) * i) / 32)] as P2);
}

/**
 * A way from `a` to `b` clear of boxes `avoid`: straight (null), else a round arc bowing to one side, a little first,
 * then more (its middle); straight when none is clear.
 */
function shyWay(a: P2, b: P2, avoid: Box[]): { mid: P2 } | null {
  const clear = (pts: P2[]) => !avoid.some((box) => pts.slice(1).some((q, i) => crosses(pts[i], q, box)));
  if (clear([a, b])) return null;
  const d = dist(a, b);
  const n: P2 = [-(b[1] - a[1]) / d, (b[0] - a[0]) / d];
  for (let k = 0.1; k <= 0.6; k += 0.05)
    for (const side of [1, -1]) {
      const mid: P2 = [(a[0] + b[0]) / 2 + n[0] * side * k * d, (a[1] + b[1]) / 2 + n[1] * side * k * d];
      if (clear(arcPoints(a, mid, b))) return { mid };
    }
  return null;
}

/**
 * A label's leader from `end` to `tip`: never through `keep` (texts, dimension values), across as few drawing lines as
 * it can (`crossings` counts them along a way); straight, or straight from `end` and straight into the tip, at least
 * `straight` mm each, an arc between meeting both tangentially (`from` … `to`, `mid`: its middle), both straight parts
 * turned off the line to the tip alike, the less the better (fewer crossings first); null: the straight line.
 */
function shyLeader(end: P2, tip: P2, keep: Box[], crossings: (pts: P2[]) => number, straight = 10): { from: P2; mid: P2; to: P2 } | null {
  const clear = (pts: P2[]) => !keep.some((box) => pts.slice(1).some((q, i) => crosses(pts[i], q, box)));
  const direct = clear([end, tip]) ? crossings([end, tip]) : Infinity;
  if (dist(end, tip) <= 2 * straight || direct === 0) return null;
  const to = Math.atan2(tip[1] - end[1], tip[0] - end[0]);
  let best: { from: P2; mid: P2; to: P2; cost: number } | null = null;
  for (let deg = 10; deg <= 80; deg += 5)
    for (const side of [1, -1]) {
      const t = (side * deg * Math.PI) / 180;
      // out of `end` turned by t, into the tip turned back by t: the two lines meet at a corner, rounded off
      const [d1, d2]: P2[] = [[Math.cos(to + t), Math.sin(to + t)], [Math.cos(to - t), Math.sin(to - t)]];
      const corner = meet([end, [end[0] + d1[0], end[1] + d1[1]]], [tip, [tip[0] - d2[0], tip[1] - d2[1]]]);
      if (!corner) continue;
      const k = Math.min(dist(end, corner), dist(corner, tip)) - straight; // the corner's tangent length
      if (k <= 0) continue;
      const from: P2 = [corner[0] - d1[0] * k, corner[1] - d1[1] * k];
      const into: P2 = [corner[0] + d2[0] * k, corner[1] + d2[1] * k];
      // the arc's middle: from the corner toward the circle's centre, along the bisector
      const half = (Math.PI - 2 * deg * (Math.PI / 180)) / 2; // half the corner's inner angle
      const w = [-d1[0] + d2[0], -d1[1] + d2[1]];
      const lw = Math.hypot(w[0], w[1]) || 1;
      const out = k / Math.cos(half) - k * Math.tan(half);
      const mid: P2 = [corner[0] + (w[0] / lw) * out, corner[1] + (w[1] / lw) * out];
      const way = [end, ...arcPoints(from, mid, into), tip];
      if (!clear(way)) continue;
      const cost = crossings(way);
      if (cost < (best?.cost ?? direct)) best = { from, mid, to: into, cost };
      if (cost === 0) return best;
    }
  return best;
}

/**
 * How many of `segs` (paper mm) a way crosses, the last half millimetre before its end left out (its tip sits on a
 * line); the segments sorted into a grid once, so many ways are counted quickly.
 */
function crossCounter(segs: [P2, P2][], cell = 5): (pts: P2[]) => number {
  const grid = new Map<string, number[]>();
  const key = (i: number, j: number) => `${i},${j}`;
  const cells = (a: P2, b: P2, f: (k: string) => void) => {
    for (let i = Math.floor(Math.min(a[0], b[0]) / cell); i <= Math.floor(Math.max(a[0], b[0]) / cell); i++)
      for (let j = Math.floor(Math.min(a[1], b[1]) / cell); j <= Math.floor(Math.max(a[1], b[1]) / cell); j++) f(key(i, j));
  };
  segs.forEach(([a, b], n) => cells(a, b, (k) => (grid.get(k) ?? grid.set(k, []).get(k)!).push(n)));
  const side = (a: P2, b: P2, p: P2) => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
  const cut = (p: P2, q: P2, [a, b]: [P2, P2]) => side(p, q, a) * side(p, q, b) < 0 && side(a, b, p) * side(a, b, q) < 0;
  return (pts) => {
    const way = pts.slice();
    const [p, q] = way.slice(-2);
    const l = dist(p, q);
    if (l > 0.5) way[way.length - 1] = [q[0] - ((q[0] - p[0]) * 0.5) / l, q[1] - ((q[1] - p[1]) * 0.5) / l];
    const hit = new Set<number>();
    way.slice(1).forEach((b, i) => {
      const a = way[i];
      cells(a, b, (k) => grid.get(k)?.forEach((n) => !hit.has(n) && cut(a, b, segs[n]) && hit.add(n)));
    });
    return hit.size;
  };
}

/** Where the lines through segments a and b meet; null: parallel. */
function meet([a0, a1]: [P2, P2], [b0, b1]: [P2, P2]): P2 | null {
  const [d1, d2] = [[a1[0] - a0[0], a1[1] - a0[1]], [b1[0] - b0[0], b1[1] - b0[1]]];
  const den = d1[0] * d2[1] - d1[1] * d2[0];
  if (Math.abs(den) < 1e-9 * Math.hypot(...d1) * Math.hypot(...d2)) return null;
  const t = ((b0[0] - a0[0]) * d2[1] - (b0[1] - a0[1]) * d2[0]) / den;
  return [a0[0] + t * d1[0], a0[1] + t * d1[1]];
}

/**
 * The direction (paper, unit) a dimension between model points `a3` and `b3`, drawn from paper `a` to `b`, takes its
 * extension lines in: of the model's axes not along the measured line, the one that looks most across it in a picture
 * with axes `ax` (so they lie in the plane it is measured in); null: none.
 */
function slantOf(ax: [V3, V3] | undefined, [a3, b3]: V3[], a: P2, b: P2, pick = 0): P2 | null {
  if (!ax) return null;
  const v: V3 = [b3[0] - a3[0], b3[1] - a3[1], b3[2] - a3[2]];
  const lv = Math.hypot(...v) || 1;
  const lu = dist(a, b) || 1;
  const u: P2 = [(b[0] - a[0]) / lu, (b[1] - a[1]) / lu];
  // the model axes the extension lines may run along, the one most across first; `pick`: the next one, round
  const ways: { e: P2; score: number }[] = [];
  for (const k of [0, 1, 2]) {
    if (Math.abs(v[k]) / lv > 0.98) continue;
    const e: P2 = [ax[0][k], ax[1][k]];
    const le = Math.hypot(...e);
    if (le < 0.2) continue;
    const score = Math.abs(u[0] * e[1] - u[1] * e[0]) / le;
    if (score > 0.15) ways.push({ e: [e[0] / le, e[1] / le], score });
  }
  ways.sort((x, y) => y.score - x.score);
  return ways.length ? ways[pick % ways.length].e : null;
}
/** How far along `e` (paper, unit) vector `w` reaches across a line along `u`: an offset counted along slanted extension lines. */
const along = (w: P2, e: P2, u: P2) => (w[0] * u[1] - w[1] * u[0]) / (e[0] * u[1] - e[1] * u[0] || 1);

/**
 * Drawing `l` with bands cut out (`cut`, by `from`): each line kept where it lies outside them, what lies beyond a band
 * moved back by its `shift` (picture mm); cut faces' corners so too.
 */
function brokenDrawing(l: ViewDrawing, cut: { k: number; from: number; to: number; shift: number }[]): ViewDrawing {
  const big = 1e9;
  let lines: Page['lines'] = l.lines.map((d) => ({ cut: d, pen: d.hidden ? 'hidden' : 'seen' }));
  // the furthest band first: what lies beyond it moves before nearer ones cut
  for (const b of [...cut].reverse()) {
    const [lo, hi]: Box[] = b.k ? [[-big, -big, big, b.from], [-big, b.to, big, big]] : [[-big, -big, b.from, big], [b.to, -big, big, big]];
    const move = (p: P2): P2 => (b.k ? [p[0], p[1] - b.shift] : [p[0] - b.shift, p[1]]);
    lines = [...insideBox(lines, lo), ...insideBox(lines, hi).map((x) => ({ ...x, cut: mapCut(x.cut, move) }))];
  }
  // each corner of a cut face moved as what lies beyond its band
  const hatch = l.hatch.map((tris) => tris.map((c, i) => c - cut.filter((b) => b.k === i % 2 && c >= b.to).reduce((s, b) => s + b.shift, 0)));
  return { ...l, lines: lines.map(({ cut: c, pen }) => ({ ...c, ...(pen === 'hidden' ? { hidden: true } : {}) })), hatch };
}

/** A break line (picture mm) across a broken view at `x` along axis `k`, from `lo` to `hi` across, a Z in its middle (2 paper mm at `scale`). */
function breakLine(x: number, lo: number, hi: number, k: number, scale: number): P2[] {
  const [z, m, over] = [2 / scale, (lo + hi) / 2, 2 / scale];
  const pts: P2[] = [[x, lo - over], [x, m - z], [x + z, m - z / 3], [x - z, m + z / 3], [x, m + z], [x, hi + over]];
  return k ? pts.map(([a, b]) => [b, a]) : pts;
}

/** Model circle `o` (world mm) in a picture with axes `ax`: its centre there and its ellipse (48 points; an arc: its own points). */
function ellipseOf(o: { c: V3; r: number; n: V3; pts?: V3[] }, [x, y]: [V3, V3]): Ellipse {
  const pic = (p: V3): P2 => [p[0] * x[0] + p[1] * x[1] + p[2] * x[2], p[0] * y[0] + p[1] * y[1] + p[2] * y[2]];
  if (o.pts) return { c: pic(o.c), at: o.c, r: o.r, pts: o.pts.map(pic), full: false };
  // two directions in its plane
  const a: V3 = Math.abs(o.n[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0];
  const cr = (p: V3, q: V3): V3 => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]];
  const u = cr(o.n, a);
  const lu = Math.hypot(...u);
  const e1 = u.map((k) => k / lu) as V3;
  const e2 = cr(o.n, e1);
  const pts = Array.from({ length: 48 }, (_, i) => {
    const t = (i / 48) * 2 * Math.PI;
    return pic([0, 1, 2].map((k) => o.c[k] + o.r * (Math.cos(t) * e1[k] + Math.sin(t) * e2[k])) as V3);
  });
  return { c: pic(o.c), at: o.c, r: o.r, pts, full: true };
}

/** A unit vector along `v`. */
const unit2 = (v: P2): P2 => [v[0] / (Math.hypot(...v) || 1), v[1] / (Math.hypot(...v) || 1)];

/**
 * How a plane across world `axis` shows in a picture with axes `ax`: edge on, a line across picture x (`across` 1:
 * at a picture y) or y (`across` 0: at a picture x); `sign`: that picture axis along the world one or against it;
 * null: not edge on.
 */
function planeIn([x, y]: [V3, V3], axis: 'x' | 'y' | 'z') {
  const k = 'xyz'.indexOf(axis);
  if (Math.abs(x[k]) > 0.999) return { across: 0 as const, sign: Math.sign(x[k]) };
  if (Math.abs(y[k]) > 0.999) return { across: 1 as const, sign: Math.sign(y[k]) };
  return null;
}

/** Whether segment p–q passes through box `b` (x0, y0, x1, y1). */
function crosses(p: P2, q: P2, [x0, y0, x1, y1]: Box) {
  // the part of the segment inside the box, by its parameter range (Liang–Barsky)
  let [t0, t1] = [0, 1];
  const d: P2 = [q[0] - p[0], q[1] - p[1]];
  for (const [num, den] of [[p[0] - x0, -d[0]], [x1 - p[0], d[0]], [p[1] - y0, -d[1]], [y1 - p[1], d[1]]]) {
    if (Math.abs(den) < 1e-12) {
      if (num < 0) return false;
      continue;
    }
    const t = num / den;
    if (den < 0) t0 = Math.max(t0, t);
    else t1 = Math.min(t1, t);
    if (t0 > t1) return false;
  }
  return true;
}

/** A drawing's points, circles and arcs (picture mm): line ends, corners and straight sides' middles, circles' centres and quadrants, arcs' centres and quadrants; arcs going round together a whole circle. */
function geometryOf(l: ViewDrawing): Pick<Geometry, 'pts' | 'rounds' | 'segs'> {
  const pts: P2[] = [];
  const segs: [P2, P2][] = [];
  const rounds: Round[] = [];
  const arcs: { c: P2; r: number; a0: number; a1: number; turn: number; hidden: boolean }[] = [];
  for (const c of l.lines) {
    if (c.circle) {
      const { c: m, r } = c.circle;
      rounds.push({ c: m, r, full: true, seen: !c.hidden });
      pts.push(m, [m[0] + r, m[1]], [m[0] - r, m[1]], [m[0], m[1] + r], [m[0], m[1] - r]);
      continue;
    }
    pts.push(...c.pts);
    c.curves.forEach((q, i) => {
      const [a, b] = [c.pts[i], c.pts[(i + 1) % c.pts.length]];
      if (!q && (i < c.pts.length - 1 || !c.open)) pts.push([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]), segs.push([a, b]);
      const arc = q && 'mid' in q ? arcOf(a, q.mid, b) : null;
      if (!arc) return;
      arcs.push({ ...arc, turn: Math.abs(arc.a1 - arc.a0), hidden: !!c.hidden });
      pts.push(arc.c);
      // its quadrant points along it (a slot's ends: the widest)
      const q4 = Math.PI / 2;
      for (let k = Math.ceil(Math.min(arc.a0, arc.a1) / q4); k * q4 <= Math.max(arc.a0, arc.a1); k++) pts.push([arc.c[0] + arc.r * Math.cos(k * q4), arc.c[1] + arc.r * Math.sin(k * q4)]);
    });
  }
  // arcs on one circle (as halves, say): a whole one when together they go all round
  const same = (a: { c: P2; r: number }) => arcs.filter((b) => dist(a.c, b.c) < 1e-3 && Math.abs(a.r - b.r) < 1e-3);
  const round = (of: typeof arcs) => of.reduce((n, b) => n + b.turn, 0) > 2 * Math.PI - 0.01;
  for (const a of arcs) {
    const full = round(same(a));
    const along = full ? undefined : Array.from({ length: 25 }, (_, k) => a.a0 + ((a.a1 - a.a0) * k) / 24).map((t): P2 => [a.c[0] + a.r * Math.cos(t), a.c[1] + a.r * Math.sin(t)]);
    rounds.push({ c: a.c, r: a.r, full, seen: round(same(a).filter((b) => !b.hidden)), along });
  }
  return { pts, rounds, segs };
}
/** What can be done on the paper with no tool on, for the hint bar. */
const DRAG_HINT = "Drag a view, text or dimension to move it (a view snaps in line with the others, guides show where) · [{add}] or [{addOne}] click: add one · drag a selected view's corner: its scale ([Shift] the standard ones) · double-click a text, title block value or dimension: edit it ({value}: the measurement), empty paper: a new text · [{delete}] removes · drawing tools draw on the paper · right-drag pans, wheel zooms";
/** The title block's id among what is selected on the paper. */
const BLOCK = 'title-block';

/** The Drawings workspace (see STATUS "Drawings plan"): the open sheet on the paper in the view. */
export function drawingsUI(host: DrawingsHost) {
  let open: string | null = null;
  /** The views and texts selected on the open sheet (none: the sheet itself). */
  let chosen: string[] = [];
  /** The sheets selected in the Drawings tab (the open one among them; several: their settings set together). */
  let pages: string[] = [];
  /** The Dimension tool's mode (null: off), how far its dimension got, and Tab's switch (Ø ↔ R, along the points ↔ level). */
  let dimMode: DimMode | null = null;
  /** The mode the tool comes back in (as a line tool's: this session). */
  let dimKept: DimMode = 'linear';
  let dimStep: DimStep | null = null;
  let flip = false;
  /** Tab between model corners: which model axis their extension lines run along (see `slantOf`). */
  let slantPick = 0;
  /** Shift held with the Dimension tool: a linear dimension (or series) slanted, along its points. */
  let slanted = false;
  /** The pointer's last move over the paper, to draw the preview again when Shift is pressed or let go. */
  let lastMove: PointerEvent | null = null;
  /** The Dimension tool's preview and the snap point it would take (paper mm), its value at the pointer. */
  let preview: P2[][] = [];
  let rings: P2[] = [];
  const valueLabel = Object.assign(document.createElement('div'), { className: 'orbit-label' });
  /** The straight drawings of the open page as last drawn: what dimensions snap to, and their picture to paper. */
  let geometry = new Map<string, Geometry>();
  /** Drawings' points and circles, worked out once per drawing. */
  const geometries = new WeakMap<ViewDrawing, Pick<Geometry, 'pts' | 'rounds' | 'segs'>>();
  /** The paper's own pointer, key and drop handlers are on. */
  let listening = false;
  /** Drawing mode: a page open, or none yet (`empty` shows instead). */
  let active = false;
  /** The page open last: the switch opens it again (kept in the design when saved, `Doc.openSheet`). */
  let last: string | null = null;
  /** What drawing mode shows while the design has no pages. */
  const empty = Object.assign(document.createElement('div'), { className: 'drawings-empty' });
  empty.append(
    Object.assign(document.createElement('p'), { textContent: 'No pages yet' }),
    Object.assign(document.createElement('button'), { className: 'primary', textContent: 'New page', title: 'A page of the selected objects (else all shown), its drawings placed by themselves', onclick: () => add() }),
  );
  /** Views by what they depend on (see `project`), asked once. */
  const lines = new Map<string, ViewDrawing | Promise<ViewDrawing>>();
  /** Drawings saved with the file, by the hash of their key (see `SavedDrawing`): taken instead of working them out. */
  let saved = new Map<string, ViewDrawing>();
  /** Where each view and text lies on the open sheet (paper mm), as last drawn. */
  let boxes = new Map<string, Box>();
  /** The selection's boxes as the panels last showed them (see `show`). */
  let chosenBoxes = '';
  /** The reference diamond's point (see `paperRef`); whether a field is being scrubbed (its steps join). */
  let paperRef: P2 = [0, 0];
  let scrubbing = false;

  const sheets = () => host.doc().sheets ?? [];
  /** The title block being edited on its own page (see `blockPage`), and the page it was opened from. */
  let editing: { block: string; from: string | null } | null = null;
  /** Title block `b` as a page of its own: its paper the block, its texts and pictures the block's (its lines are sketches on it). */
  const blockPage = (b: TitleBlock): Sheet => ({ id: b.id, name: b.name, paper: 'A4', landscape: false, size: b.size, titleBlock: '', fields: {}, hidden: true, views: [], texts: b.texts, dims: [], images: b.images, block: true });
  /** A sheet's border and title block (see `frame`); a title block's own page: its preset lines, nothing else. */
  const borderOf = (s: Sheet) => (s.block ? { lines: titleBlockOf(host.doc(), s.id).lines as P2[][], texts: [], images: [], origin: [0, 0] as P2 } : frame(s, titleBlockOf(host.doc(), s.titleBlock)));
  const sheet = () => (editing && open === editing.block ? blockPage(titleBlockOf(host.doc(), editing.block)) : sheets().find((s) => s.id === open));
  const changeSheet = (id: string, fn: (s: Sheet) => Sheet, join = false) => {
    const doc = host.doc();
    // the title block's own page: its texts and pictures go back into the block
    if (editing?.block === id) {
      const b = titleBlockOf(doc, id);
      const next = fn(blockPage(b));
      return host.commit(withBlock(doc, { ...b, texts: next.texts, images: next.images ?? [] }), join);
    }
    host.commit({ ...doc, sheets: (doc.sheets ?? []).map((s) => (s.id === id ? fn(s) : s)) }, join);
  };
  const change = (fn: (s: Sheet) => Sheet, join = false) => open && changeSheet(open, fn, join);
  const changeText = (id: string, fn: (t: SheetText) => SheetText, join = false) => change((s) => ({ ...s, texts: s.texts.map((t) => (t.id === id ? fn(t) : t)) }), join);

  /**
   * Dimension `d` on paper, in drawing `g`: its value measured in the picture (model mm), or between its model corners
   * (their true distance, at their picture points now); a diameter or radius of the circle around its centre as drawn
   * now (else as picked), a thread's size where one is seen end on there.
   */
  /** A linear dimension's two points on paper now (between model corners: where those are drawn now). */
  const endsOf = (d: Dimension, g: Geometry): [P2, P2] => {
    const now = d.pts3 ? d.pts3.map((at, i) => g.corners.find((c) => Math.hypot(c.at[0] - at[0], c.at[1] - at[1], c.at[2] - at[2]) < 1e-4)?.p ?? d.pts[i]) : d.pts;
    return [g.map(now[0]), g.map(now[1])];
  };
  const dimDrawn = (d: Dimension, g: Geometry, threads: () => { c: P2; r: number; size: string }[], places = 2, style: DimStyle = 'iso129', bendOf?: (elbow: P2, tip: P2) => { from: P2; mid: P2; to: P2 } | null): DimDrawn => {
    if (d.kind === 'linear') {
      const pts3 = d.pts3;
      const size = pts3 ? Math.hypot(pts3[1][0] - pts3[0][0], pts3[1][1] - pts3[0][1], pts3[1][2] - pts3[0][2]) : linearSize(d, d.pts[0], d.pts[1]);
      const value = d.text ? dimLabel(d.text, size, places, paramLookup(host.doc().params)) : dimText(size, places);
      const [a, b] = endsOf(d, g);
      return linear(d.dir, a, b, d.offset, value, measureWidth(value, DIM_LOOK), (pts3 && slantOf(g.axes, pts3, a, b, d.slant)) ?? undefined, style, d.gaps);
    }
    if (d.kind === 'angle') return angleDrawn(d, g, places, style);
    // a model circle in an angled drawing: its true size, the leader to its ellipse
    const e = d.pts3 && g.ellipses.find((o) => Math.hypot(o.at[0] - d.pts3![0][0], o.at[1] - d.pts3![0][1], o.at[2] - d.pts3![0][2]) < 1e-4 && Math.abs(o.r - d.r) < 1e-4);
    const c = e ? e.c : d.pts[0];
    const now = e ? e.r : radiusNow(d, g);
    const thread = e ? null : threadOf(d, now, threads);
    const value = d.text ? dimLabel(d.text, d.kind === 'diameter' ? 2 * now : now, places, paramLookup(host.doc().params)) : thread ? thread.size : d.kind === 'diameter' ? `Ø${dimText(2 * now, places)}` : `R${dimText(now, places)}`;
    const along = Math.atan2(d.at[1], d.at[0]);
    const tip = e && e.pts.map(g.map).reduce((best, q) => {
      const t = Math.abs(((Math.atan2(q[1] - g.map(c)[1], q[0] - g.map(c)[0]) - along + 3 * Math.PI) % (2 * Math.PI)) - Math.PI);
      return t < best.t ? { q, t } : best;
    }, { q: g.map(c), t: Infinity }).q;
    // a label's leader: round what lies between (`bendOf`), as a label's
    const [cp, r] = [g.map(c), now * g.scale];
    const rim: P2 = tip ?? [cp[0] + (r * d.at[0]) / (Math.hypot(...d.at) || 1), cp[1] + (r * d.at[1]) / (Math.hypot(...d.at) || 1)];
    const elbow: P2 = [cp[0] + d.at[0], cp[1] + d.at[1]];
    const bend = bendOf?.(elbow, rim);
    return round(cp, r, d.at, value, rim, style, measureWidth(value, DIM_LOOK), bend ? [elbow, ...arcPoints(bend.from, bend.mid, bend.to), rim] : undefined);
  };
  /**
   * Angle dimension `d` on paper: between its two lines (picture mm, `pts` two each), its arc around where they meet
   * through `at` (paper mm from there), in the sector `at` lies in.
   */
  const angleDrawn = (d: Dimension, g: Geometry, places: number, style: DimStyle): DimDrawn => {
    const [a0, a1, b0, b1] = d.pts.map(g.map);
    const c = meet([a0, a1], [b0, b1]) ?? a0;
    const unit = (v: P2): P2 => [v[0] / (Math.hypot(...v) || 1), v[1] / (Math.hypot(...v) || 1)];
    const [u, w] = [unit([a1[0] - a0[0], a1[1] - a0[1]]), unit([b1[0] - b0[0], b1[1] - b0[1]])];
    // the two rays (one of each line, either way) whose counter-clockwise sector holds `at`
    const t = Math.atan2(d.at[1], d.at[0]);
    const turn = (x: number) => ((x % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
    const rays = ([u, [-u[0], -u[1]]] as P2[]).flatMap((ra) => ([w, [-w[0], -w[1]]] as P2[]).flatMap((rb) => [[ra, rb, 0, 1], [rb, ra, 1, 0]] as [P2, P2, number, number][]));
    const [ra, rb, ia, ib] = rays.find(([p, q]) => turn(Math.atan2(q[1], q[0]) - Math.atan2(p[1], p[0])) < Math.PI && turn(t - Math.atan2(p[1], p[0])) <= turn(Math.atan2(q[1], q[0]) - Math.atan2(p[1], p[0]))) ?? rays[0];
    const ends = [[a0, a1], [b0, b1]];
    const reach = (k: number, r: P2) => Math.max(0, ...ends[k].map((p) => dot2([p[0] - c[0], p[1] - c[1]], r)));
    const deg = (turn(Math.atan2(rb[1], rb[0]) - Math.atan2(ra[1], ra[0])) * 180) / Math.PI;
    const value = d.text ? dimLabel(d.text, deg, places, paramLookup(host.doc().params)) : `${dimText(deg, places)}°`;
    return angular(c, ra, rb, Math.hypot(...d.at), [reach(ia, ra), reach(ib, rb)], value, measureWidth(value, DIM_LOOK), style);
  };
  /** A round dimension's circle's radius as drawn now (the one around its centre nearest its own), else as picked. */
  const radiusNow = (d: Dimension, g: Geometry) => {
    const r = g.rounds.filter((o) => dist(o.c, d.pts[0]) < 0.01).reduce((best, o) => (Math.abs(o.r - d.r) < Math.abs(best - d.r) ? o.r : best), Infinity);
    return Number.isFinite(r) ? r : d.r;
  };
  /** The thread a diameter dimension of radius `r` measures (seen end on there, near its size), if any. */
  const threadOf = (d: Dimension, r: number, threads: () => { c: P2; r: number; size: string }[]) => (d.kind === 'diameter' && threads().find((t) => dist(t.c, d.pts[0]) < 0.05 && Math.abs(t.r - r) < t.r * 0.3)) || null;
  /** The decimal places dimension `d` on sheet `s` shows: its own, else its drawing's, its page's, the document's, this computer's. */
  const placesOf = (s: Sheet, d: Dimension) => d.decimals ?? s.views.find((v) => v.id === d.view)?.decimals ?? s.decimals ?? host.doc().decimals ?? host.defaults().decimals;
  /** The style dimension `d` on sheet `s` takes: its own, else its drawing's, its page's, the document's, this computer's. */
  const styleOf = (s: Sheet, d: Dimension) => d.dimStyle ?? s.views.find((v) => v.id === d.view)?.dimStyle ?? s.dimStyle ?? host.doc().dimStyle ?? host.defaults().dimStyle;
  /** A shape drawn on a page as it goes on it: its lines in its own look (`LinePen`), an open line's arrowheads too. */
  const shapeOnPage = (q: DrawnProfile) => {
    const pen = q.pen;
    const look = pen && { width: pen.width ?? PENS.drawn.width, color: pen.color ?? '#000000', dash: pen.dash ?? null };
    const cuts = sketchCuts([q]).map((c) => mapCut(c, ([x, y]) => [x, -y]));
    // arrowheads along its first and last side (an arc: towards its middle, a curve: its handle), longer for a wider line
    const size = DIM.arrow * Math.max(1, (look?.width ?? 0) / 0.35);
    const toward = (pts: P2[], c: Curve | null | undefined, last: boolean): P2 => (c ? ('mid' in c ? c.mid : last ? c.c2 : c.c1) : last ? pts.at(-2)! : pts[1]);
    const heads = q.kind === 'line' && pen && q.pts.length > 1 ? [pen.start && arrowHead(q.pts[0], toward(q.pts, q.curves?.[0], false), size), pen.end && arrowHead(q.pts.at(-1)!, toward(q.pts, q.curves?.[q.pts.length - 2], true), size)].filter((h): h is P2[] => !!h) : [];
    const lines = cuts.map((cut) => ({ cut, pen: 'drawn' as const, ...(look ? { look } : {}) }));
    // arrowheads solid, even on a dashed line
    return [...lines, ...heads.map((pts) => ({ cut: { hole: false, pts, curves: [null, null], open: true }, pen: 'drawn' as const, look: { ...look!, dash: null } }))];
  };
  /** A drawn dimension's lines and value as they go on a page, and where it lies for picking (its dimension line or leader and value). */
  const dimOnPage = (drawn: DimDrawn, shift: P2 = [0, 0]) => {
    const at: P2 = [drawn.text.at[0] + shift[0], drawn.text.at[1] + shift[1]];
    const texts = layout(drawn.text.text, at, { ...DIM_LOOK, align: drawn.text.align }, measureWidth).map((l) => (drawn.text.turn ? { ...l, turn: drawn.text.turn } : l));
    const cut = (pts: P2[], curves?: ({ mid: P2 } | null)[]) => ({ hole: false, pts, curves: curves ?? pts.slice(1).map(() => null), open: true });
    const lines = [
      ...drawn.lines.map((pts, i) => ({ cut: cut(pts, i ? undefined : drawn.curves), pen: 'dim' as const })),
      ...drawn.ticks.map((pts) => ({ cut: cut(pts), pen: 'tick' as const })),
      ...(drawn.fills ?? []).map((pts) => ({ cut: { hole: false, pts, curves: pts.map(() => null) }, pen: 'dim' as const, fill: true })),
    ];
    const [x0, y0, x1, y1] = linesBox(texts);
    // a linear one's dimension line (after its two extension lines), a round one's leader or line across
    const main = drawn.lines[drawn.ticks.length ? 2 : 0];
    const box: Box = [Math.min(x0, ...main.map((p) => p[0])), Math.min(y0, ...main.map((p) => p[1])), Math.max(x1, ...main.map((p) => p[0])), Math.max(y1, ...main.map((p) => p[1]))];
    return { lines, texts, box, textBox: [x0, y0, x1, y1] as Box };
  };

  /** A view's drawing: its locked one, else asked once per state of what it shows. */
  /** Per view: the drawing last shown (it stands in while the next is worked out: nothing flickers), and whether one is being worked out. */
  const lastShown = new Map<string, ViewDrawing>();
  const busy = new Set<string>();
  /** Texts of the open page shown in another look while it is being chosen (scrubbed, picked; not kept yet). */
  let textLook: { ids: string[]; patch: Partial<TextStyle> } | null = null;
  /**
   * A view being turned by its blue point: its turn so far, drawn by the graphics card instead of its lines (see
   * `paperModel`; no drawing worked out meanwhile); `done`: let go, until its drawing turned so is in.
   */
  let live: { id: string; orbit: [number, number]; done?: boolean } | null = null;
  let modelShown = false;
  /** The drawing being turned (see `live`) drawn by the graphics card, as turned now; none: away. */
  const turnModel = () => {
    const v = live && sheet()?.views.find((x) => x.id === live!.id);
    const look = v && host.seenAs({ ...v, orbit: live!.orbit });
    if (look || modelShown) host.viewer.paperModel(look ? { ...look, mid: v.mid ?? null, pan: v.pan ?? [0, 0], at: v.at, scale: v.scale } : null);
    modelShown = !!look;
  };
  /**
   * A view's drawing: its locked one, else asked once per state of what it shows (being turned: as turned now), one
   * at a time per view; null: its last one is still being worked out (the newest is asked once that one is in).
   */
  const linesOf = (v: SheetView): ViewDrawing | Promise<ViewDrawing> | null => {
    if (v.locked) return v.locked;
    if (live?.id === v.id && !live.done) return null; // being turned: drawn by the graphics card
    const asked = host.project(v);
    if (!asked) return { lines: [], hatch: [], holes: [], corners: [] };
    const got = lines.get(asked.key);
    if (got) return got;
    if (busy.has(v.id)) return null;
    const kept = saved.size ? saved.get(hash(asked.key)) : undefined;
    if (kept) return lines.set(asked.key, kept), kept;
    busy.add(v.id);
    sayBusy();
    const p = asked.drawing();
    lines.set(asked.key, p);
    void p.then((l) => (lines.set(asked.key, l), busy.delete(v.id), drawnVersion++, sayBusy(), show()));
    return p;
  };
  /** The top bar's loader while drawings are worked out (and their main sizes wait for them). */
  const sayBusy = () => {
    const n = busy.size;
    host.working(n ? `Drawing ${n} object${n === 1 ? '' : 's'}${autoFor.size ? ', adding auto measurements' : ''}…` : null);
  };
  /** View `v`'s breaks (see `SheetView.breaks`): along which axis, the band, how far what lies beyond moves, its gap (6 paper mm), by `from`. */
  const breaksOf = (v: SheetView) => (v.breaks ?? []).map((b) => ({ k: b.dir === 'h' ? 0 : 1, from: b.from, to: b.to, gap: 6 / v.scale, shift: b.to - b.from - 6 / v.scale })).sort((a, b) => a.from - b.from);
  /** The picture point view `v` puts at its `at`: a detail's circle's middle, else its drawing's middle moved by its pan. */
  const middleOf = (v: SheetView, l: ViewDrawing): P2 => {
    if (v.detail) return v.detail.c;
    const m = v.mid ?? viewMiddle(l.lines);
    return v.pan ? [m[0] + v.pan[0], m[1] + v.pan[1]] : m;
  };
  /** A view's drawing to show (`fresh`: the one for what it shows now; else its last one stands in). */
  const viewLines = (v: SheetView): { drawing: ViewDrawing | null; fresh: boolean } => {
    const l = linesOf(v);
    if (l && !(l instanceof Promise)) return lastShown.set(v.id, l), { drawing: l, fresh: true };
    return { drawing: lastShown.get(v.id) ?? null, fresh: false };
  };

  /** A sheet as it goes on paper, where its views and texts lie, and how many views are still being worked out (left out). */
  /**
   * Section line `m` on sheet `s` (its drawings' geometry `geo`), as it goes on paper (see `SectionMark`): across its
   * drawing where the plane cuts it, 6 mm past; null: that section gone, or not seen edge on there.
   */
  const markOf = (m: SectionMark, s: Sheet, geo: Map<string, Geometry>) => {
    const of = s.views.find((v) => v.id === m.of);
    const at = of?.cut.sections[m.axis][m.end];
    const g = geo.get(m.on);
    const plane = at === null || at === undefined || !g?.axes ? null : planeIn(g.axes, m.axis);
    if (!plane || !g!.pts.length) return null;
    const { across, sign } = plane;
    // along the line in the picture: as far as the drawing reaches that way
    const ks = g!.pts.map((p) => p[1 - across]);
    const pic = (k: number): P2 => (across ? [k, at! * sign] : [at! * sign, k]) as P2;
    const [a0, b0] = [g!.map(pic(Math.min(...ks))), g!.map(pic(Math.max(...ks)))];
    const u = unit2([b0[0] - a0[0], b0[1] - a0[1]]);
    const [a, b]: P2[] = [[a0[0] - u[0] * 6, a0[1] - u[1] * 6], [b0[0] + u[0] * 6, b0[1] + u[1] * 6]];
    // what is kept: on the plane's high side (inverted: the low), the other way round for its high end
    const kept = (m.end ? -1 : 1) * (of!.cut.inverted[m.axis] ? -1 : 1) * sign;
    const p0 = pic(ks[0]);
    const step = [...p0] as P2;
    step[across] += kept;
    const [q0, q1] = [g!.map(p0), g!.map(step)];
    const w = unit2([q1[0] - q0[0], q1[1] - q0[1]]);
    const line = (pts: P2[], width: number, dash: 'dashdot' | null = null, fill = false): Page['lines'][number] => ({ cut: { hole: false, pts, curves: pts.map(() => null), open: !fill }, pen: 'drawn', look: { width, color: '#000000', dash }, ...(fill ? { fill } : {}) });
    const off = (p: P2, v: P2, k: number): P2 => [p[0] + v[0] * k, p[1] + v[1] * k];
    const lines = [line([off(a, u, 7), off(b, u, -7)], 0.25, 'dashdot'), line([a, off(a, u, 7)], 0.7), line([b, off(b, u, -7)], 0.7)];
    const texts: TextLine[] = [];
    for (const [e, out] of [[a, -1], [b, 1]] as [P2, number][]) {
      const tip = off(e, w, 8);
      lines.push(line([e, tip], 0.35), line(arrowFill(tip, e), 0.35, null, true));
      const c = off(tip, u, out * 3.5);
      texts.push(...layout(of!.name || m.letter, [c[0], c[1] - 1.75], { ...PLAIN_TEXT, size: 5, bold: true, align: 'center' }, measureWidth));
    }
    const pts = [...lines.flatMap((l) => l.cut.pts), ...texts.flatMap((t) => [t.at, [t.at[0] + t.width, t.at[1] + t.size] as P2])];
    return { lines, texts, box: [Math.min(...pts.map((p) => p[0])), Math.min(...pts.map((p) => p[1])), Math.max(...pts.map((p) => p[0])), Math.max(...pts.map((p) => p[1]))] as Box };
  };
  /**
   * The linear scales of sheet `s` from `at` (bottom left, paper mm) up: per scale its straight drawings have (once,
   * as {scale} lists them) a bar a round model length long (40–80 mm on paper), its first half in five blocks black and
   * white, its second one white; 0, half and the whole above it, its scale beside it.
   */
  const scaleBars = (s: Sheet, at: P2) => {
    const scales = [...new Set(s.views.filter((v) => !v.hidden && straight(v)).map((v) => v.scale))];
    const lines: Page['lines'] = [];
    const texts: TextLine[] = [];
    const places = s.decimals ?? host.doc().decimals ?? host.defaults().decimals;
    const look = { ...PLAIN_TEXT, size: 2.5 };
    const rect = (x0: number, y0: number, x1: number, y1: number, fill: boolean): Page['lines'][number] => ({ cut: { hole: false, pts: [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], curves: [null, null, null, null], open: false }, pen: 'drawn', look: { width: 0.25, color: '#000000', dash: null }, ...(fill ? { fill } : {}) });
    let right = at[0];
    scales.forEach((k, n) => {
      // the model length: 1, 2 or 5 times a power of ten, 40–80 mm on paper
      const steps = [1, 2, 5].flatMap((m) => [-2, -1, 0, 1, 2, 3, 4].map((e) => m * 10 ** e)).sort((a, b) => a - b);
      const model = steps.find((m) => m * k >= 40) ?? steps.at(-1)!;
      const len = model * k;
      const [x, y] = [at[0], at[1] + n * 9];
      for (let i = 0; i < 5; i++) lines.push(rect(x + (i * len) / 10, y, x + ((i + 1) * len) / 10, y + 1.5, i % 2 === 0));
      lines.push(rect(x + len / 2, y, x + len, y + 1.5, false));
      for (const [f, align] of [[0, 'left'], [0.5, 'center'], [1, 'right']] as const) texts.push(...layout(f ? (model * f).toFixed(places) : '0', [x + len * f, y + 2.5], { ...look, align }, measureWidth));
      texts.push(...layout(scaleText(k), [x + len + 3, y], look, measureWidth));
      right = Math.max(right, x + len + 3 + measureWidth(scaleText(k), look));
    });
    if (!scales.length) return null;
    return { lines, texts, box: [at[0], at[1], right, at[1] + (scales.length - 1) * 9 + 5.5] as Box };
  };
/** Drawing `v`'s frame on paper when cropped (see `SheetView.crop`), else null. */
  const cropOf = (v: SheetView): Box | null => (v.crop ? [v.at[0] + v.crop[0] * v.scale, v.at[1] + v.crop[1] * v.scale, v.at[0] + v.crop[2] * v.scale, v.at[1] + v.crop[3] * v.scale] : null);
/** Sheet `s`'s border (ISO 5457) as a box, drawn or not (paper mm). */
  const borderBox = (s: Sheet): Box => {
    const [w, h] = paperSize(s);
    return [FRAME.left, FRAME.margin, w - FRAME.margin, h - FRAME.margin];
  };
  const pageOf = (s: Sheet, all: Sheet[]): { page: Page; boxes: Map<string, Box>; waiting: number; geo: Map<string, Geometry>; dimLines: Map<string, P2[][]>; dimValues: Map<string, { at: P2; turn: number }>; tips: Map<string, P2> } => {
    const out = new Map<string, Box>();
    const dimLines = new Map<string, P2[][]>();
    const dimValues = new Map<string, { at: P2; turn: number }>();
    if (s.id === open) valueBoxes.clear();
    /** Each label's arrow tip on the paper. */
    const tips = new Map<string, P2>();
    const geo = new Map<string, Geometry>();
    /** Each drawn view's picture (model mm) to the paper. */
    const toPaper = new Map<string, (p: P2) => P2>();
    let waiting = 0;
    const border = borderOf(s);
    // the title block's own sketches at its place on the page (on its own page they are the page's)
    const [ox, oy] = border.origin;
    const blockShapes = s.block ? [] : host.sheetShapes(s.titleBlock).flatMap(shapeOnPage).map((l) => ({ ...l, cut: mapCut(l.cut, ([x, y]) => [x + ox, y + oy]) }));
    const drawn = [...border.lines.map((pts) => ({ cut: { hole: false, pts, curves: pts.slice(1).map(() => null), open: true }, pen: 'drawn' as const })), ...blockShapes, ...host.sheetShapes(s.id).flatMap(shapeOnPage)];
    const fills: Fill[] = []; // the drawings' shading, drawn first
    const backdrops: Fill[] = []; // under it: each shaded drawing's squircle, before all of them (one never covers another's faces)
    const shade = (v: SheetView, faces: Fill[]) => {
      if (!faces.length) return;
      fills.push(...faces);
      shadedFaces.set(v.id, faces);
      if (v.backdrop === false) return;
      const own = v.backdrop && ([v.at[0] + v.backdrop[0] * v.scale, v.at[1] + v.backdrop[1] * v.scale, v.at[0] + v.backdrop[2] * v.scale, v.at[1] + v.backdrop[3] * v.scale] as Box);
      const box = own || backdropBox(faces);
      backdrops.push(squircle(box));
      out.set(backdropId(v.id), box);
    };
    const views = s.views.flatMap((v) => {
      if (v.hidden) return []; // its eye off
      const { drawing: l, fresh } = viewLines(v);
      // being turned (or let go, its drawing not in yet): the graphics card draws it, its box as it was
      if (live?.id === v.id && !(live.done && fresh)) {
        if (boxes.has(v.id)) out.set(v.id, boxes.get(v.id)!);
        return [];
      }
      if (live?.id === v.id) live = null;
      if (!fresh) waiting++;
      if (!l) return [];
      // a straight drawing's lines, circles and corners; a turned or angled one's corners (none in perspective)
      const mid = middleOf(v, l);
      // a broken view: what lies beyond each band moved up to its gap
      const cut = breaksOf(v);
      const shifted = (p: P2): P2 => {
        const q: P2 = [p[0], p[1]];
        for (const b of cut) q[b.k] = p[b.k] >= b.to ? q[b.k] - b.shift : p[b.k] > b.from ? q[b.k] - (p[b.k] - b.from) : q[b.k];
        return q;
      };
      const inBand = (p: P2) => cut.some((b) => p[b.k] > b.from + 1e-6 && p[b.k] < b.to - 1e-6);
      toPaper.set(v.id, (p) => {
        const q = shifted(p);
        return [v.at[0] + (q[0] - mid[0]) * v.scale, v.at[1] + (q[1] - mid[1]) * v.scale];
      });
      if (!v.perspective && l.lines.length) {
        const flat = straight(v);
        if (!geometries.has(l)) geometries.set(l, flat ? geometryOf(l) : { pts: [], rounds: [], segs: [] });
        const own = geometries.get(l)!;
        // points only where the drawing has lines (a model edge it draws nothing of, a nearly straight curve's far
        // centre: none; they would also count as its size)
        const [x0, y0, x1, y1] = boxOf(l.lines) as Box;
        const within = (p: P2) => p[0] >= x0 - 1e-3 && p[0] <= x1 + 1e-3 && p[1] >= y0 - 1e-3 && p[1] <= y1 + 1e-3 && !inBand(p);
        const corners = l.corners.filter((c) => within(c.p));
        // an angled drawing's model circles as the ellipses it shows
        const ax = l.axes;
        const ellipses = flat || !ax ? [] : (l.circles ?? []).map((o) => ellipseOf(o, ax)).filter((e) => within(e.c));
        geo.set(v.id, { pts: [...own.pts.filter(within), ...corners.map((c) => c.p), ...ellipses.map((e) => e.c)], rounds: own.rounds, segs: own.segs, corners, ellipses, axes: ax, straight: flat, scale: v.scale, map: toPaper.get(v.id)! });
      }
      // broken: its bands left out, the rest moved up, break lines at each gap
      if (cut.length) {
        const placed = placedView(v, brokenDrawing(l, cut), 2, mid);
        const [x0, y0, x1, y1] = boxOf(l.lines) as Box;
        const plain = (p: P2): P2 => [v.at[0] + (p[0] - mid[0]) * v.scale, v.at[1] + (p[1] - mid[1]) * v.scale];
        const marks = cut.flatMap((b) => {
          const at = cut.filter((o) => o.from < b.from).reduce((k, o) => k - o.shift, b.from);
          const [lo, hi] = b.k ? [x0, x1] : [y0, y1];
          return [at, at + b.gap].map((x) => ({ cut: { hole: false, pts: breakLine(x, lo, hi, b.k, v.scale).map(plain), curves: Array(5).fill(null), open: true }, pen: 'seen' as const }));
        });
        const all = [...placed, ...marks];
        // cropped too: only what lies in its frame
        const f = cropOf(v);
        out.set(v.id, f ?? (boxOf(all.map((p) => p.cut)) as Box));
        return f ? insideBox(all, f) : all;
      }
      // a detail view: only what lies in its circle, the circle round it
      if (v.detail) {
        const R = v.detail.r * v.scale;
        const ring = { cut: { hole: false, pts: [], curves: [], circle: { c: v.at, r: R } }, pen: 'dim' as const };
        out.set(v.id, [v.at[0] - R, v.at[1] - R, v.at[0] + R, v.at[1] + R]);
        return [...insideCircle(placedView(v, l, 2, mid), v.at, R), ...(v.detail.ring === false ? [] : [ring])];
      }
      // cropped: only what lies in its frame
      const f = cropOf(v);
      if (f) {
        out.set(v.id, f);
        shade(v, placedShading(v, l, mid, (p) => p[0] >= f[0] && p[0] <= f[2] && p[1] >= f[1] && p[1] <= f[3]));
        return insideBox(placedView(v, l, 2, mid), f);
      }
      shade(v, placedShading(v, l, mid));
      const placed = placedView(v, l, 2, mid);
      // while turned by its point: its box as it was until let go
      if (placed.length) out.set(v.id, live?.id === v.id && boxes.has(v.id) ? boxes.get(v.id)! : (boxOf(placed.map((p) => p.cut)) as Box));
      return placed;
    });
    // each text laid out with its variables and parameters filled in; where it lies, for picking
    const doc = host.doc();
    const params = (text: string) => withParams(text, paramLookup(doc.params), doc.units);
    const own = textLook ? s.texts.map((t) => (textLook!.ids.includes(t.id) ? restyled(t, textLook!.patch, measureWidth) : t)) : s.texts;
    const leaders: { id: string; on?: string; tip: P2; box: Box; elbow?: P2 }[] = [];
    const frames: Frame[] = [];
    const texts = [...border.texts, ...own].flatMap((t) => {
      // a title block's own page: its {variables} as typed
      const lines = layout(s.block ? t.text : filled(t.text, s, all, params, undefined, { name: host.name(), saved: host.saved(), dateFormat: host.defaults().dateFormat }), t.at, t, measureWidth).filter((l) => l.text);
      frames.push(...framesOf(lines, t));
      if (lines.length) out.set(t.id, textBox(t, lines));
      // a title block value left empty: where it would be, to find and double-click
      else if (variables([t]).length) out.set(t.id, linesBox(layout(t.text, t.at, t, measureWidth)));
      // being typed (still empty): its arrow already, its line from the elbow
      if (t.leader && (lines.length || t.elbow)) leaders.push({ id: t.id, on: t.on, tip: (t.on && toPaper.get(t.on)?.(t.leader)) || t.leader, box: lines.length ? linesBox(lines) : [t.at[0], t.at[1], t.at[0], t.at[1]], ...(t.elbow ? { elbow: [t.at[0] + t.elbow[0], t.at[1] + t.elbow[1]] as P2 } : {}) });
      return lines;
    });
    // dimensions on drawings drawn now (on others they wait)
    const crossings = crossCounter(views.filter((l) => l.pen !== 'dim' && l.pen !== 'hatch' && l.pen !== 'tick').flatMap(({ cut }) => {
      const c = cut as Cut;
      const o = c.circle;
      const pts = o ? Array.from({ length: 25 }, (_, k): P2 => [o.c[0] + o.r * Math.cos((k * Math.PI) / 12), o.c[1] + o.r * Math.sin((k * Math.PI) / 12)]) : c.open ? c.pts : [...c.pts, c.pts[0]];
      return pts.slice(1).map((q, i): [P2, P2] => [pts[i], q]);
    }));
    // labels steer round dimensions' values as ISO 129-1 places them, whatever their style (the same way in each)
    const steer = new Map<string, Box>();
    // a diameter's or radius's leader as a label's: never through a text or a value before it, few drawing lines
    const bendOf = (elbow: P2, tip: P2) => {
      const holds = (b: Box) => tip[0] >= b[0] && tip[0] <= b[2] && tip[1] >= b[1] && tip[1] <= b[3];
      return shyLeader(elbow, tip, [...s.texts.flatMap((t) => (out.has(t.id) ? [out.get(t.id)!] : [])), ...steer.values()].filter((b) => !holds(b)), crossings);
    };
    const dims = s.dims.flatMap((d) => {
      const g = geo.get(d.view);
      if (!g) return [];
      const threads = () => host.threadsOf(s.views.find((v) => v.id === d.view)!);
      const style = styleOf(s, d);
      const placed = dimOnPage(dimDrawn(d, g, threads, placesOf(s, d), style, bendOf), d.textShift);
      steer.set(d.id, style === 'iso129' ? placed.textBox : dimOnPage(dimDrawn(d, g, threads, placesOf(s, d), 'iso129', bendOf), d.textShift).textBox);
      valueBoxes.set(d.id, placed.textBox);
      out.set(d.id, placed.box);
      dimLines.set(d.id, placed.lines.map((l) => l.cut.pts));
      if (placed.texts[0]) dimValues.set(d.id, { at: placed.texts[0].at, turn: placed.texts[0].turn ?? 0 });
      return [placed];
    });
    // section lines where their sections are
    const markTexts: TextLine[] = [];
    const markLines = (s.marks ?? []).flatMap((m) => {
      const drawn = markOf(m, s, geo);
      if (!drawn) return [];
      out.set(m.id, drawn.box);
      dimLines.set(m.id, drawn.lines.map((l) => l.cut.pts));
      markTexts.push(...drawn.texts);
      return drawn.lines;
    });
    const [bw, bh] = titleBlockOf(host.doc(), s.titleBlock).size;
    if (bw && bh && !s.block) out.set(BLOCK, [ox, oy, ox + bw, oy + bh]);
    // the linear scale: a bar per scale, stacked
    const bars = s.scaleBar && !s.block ? scaleBars(s, s.scaleBar.at) : null;
    if (bars) out.set(SCALE_BAR, bars.box);
    // a label: the line it stands on (bent: from its elbow along under the text), the leader from its elbow or the line's
    // nearer end to the tip, round past what lies between (not the drawing it points at) after 10 mm straight, a
    // filled arrowhead there (ISO 129-1, as dimensions have)
    for (const { id, tip } of leaders) tips.set(id, tip);
    const labels = leaders.flatMap(({ id, on, tip, box: [x0, y0, x1], elbow }) => {
      const end: P2 = elbow ?? [tip[0] < (x0 + x1) / 2 ? x0 : x1, y0];
      const shelf: P2[] = elbow ? [elbow, [Math.abs(x0 - elbow[0]) > Math.abs(x1 - elbow[0]) ? x0 : x1, elbow[1]]] : [[x0, y0], [x1, y0]];
      // never through a text (its own too: shrunk, its line starts at it) or a dimension's value, across few drawing lines
      const holds = (b: Box) => tip[0] >= b[0] && tip[0] <= b[2] && tip[1] >= b[1] && tip[1] <= b[3];
      const own = out.get(id);
      const keep = [...s.texts.filter((t) => t.id !== id).flatMap((t) => (out.has(t.id) ? [out.get(t.id)!] : [])), ...steer.values(), ...(own ? [[own[0] + 0.3, own[1] + 0.3, own[2] - 0.3, own[3] - 0.3] as Box] : [])].filter((b) => !holds(b));
      const bend = shyLeader(end, tip, keep, crossings);
      const back = bend ? bend.to : end;
      const open = (pts: P2[], curves?: ({ mid: P2 } | null)[]) => ({ cut: { hole: false, pts, curves: curves ?? pts.slice(1).map(() => null), open: true }, pen: 'dim' as const });
      // its tip as its style has it: ISO 129-1 a filled triangle, SIA 400 two lines
      const sia = ((on && s.views.find((v) => v.id === on)?.dimStyle) || s.dimStyle || host.doc().dimStyle || host.defaults().dimStyle) === 'sia400';
      const fill = arrowFill(tip, back);
      const arrow = sia ? open(arrowHead(tip, back)) : { cut: { hole: false, pts: fill, curves: fill.map(() => null) }, pen: 'dim' as const, fill: true };
      return [open(shelf), ...(bend ? [open([end, bend.from]), open([bend.from, bend.to], [{ mid: bend.mid }]), open([bend.to, tip])] : [open([end, tip])]), arrow];
    });
    // each detail's circle on the drawing it shows again, and the line between them
    const marks = s.views.flatMap((v) => {
      const from = v.detail && toPaper.get(v.detail.of);
      if (!v.detail || !from) return [];
      const of = s.views.find((x) => x.id === v.detail!.of)!;
      const [c, r] = [from(v.detail.c), v.detail.r * of.scale];
      const ring = { hole: false, pts: [], curves: [], circle: { c, r } };
      const R = v.detail.r * v.scale;
      const d = dist(c, v.at) || 1;
      const u: P2 = [(v.at[0] - c[0]) / d, (v.at[1] - c[1]) / d];
      const [a, b]: P2[] = [[c[0] + u[0] * r, c[1] + u[1] * r], [v.at[0] - u[0] * R, v.at[1] - u[1] * R]];
      // round past what lies between (the two drawings it joins left out)
      const link = v.detail.link && d > r + R ? [{ hole: false, pts: [a, b], curves: [shyWay(a, b, [...out].filter(([id]) => ![v.id, of.id].includes(id) && ![v.id, of.id].includes(s.dims.find((x) => x.id === id)?.view ?? '')).map(([, x]) => x))], open: true }] : [];
      return [ring, ...link].map((cut) => ({ cut, pen: 'dim' as const }));
    });
    // its own pictures, for picking too
    const images = s.images ?? [];
    for (const im of images) out.set(im.id, [im.at[0], im.at[1], im.at[0] + im.size[0], im.at[1] + im.size[1]]);
    return { page: { size: paperSize(s), lines: [...drawn, ...views, ...marks, ...labels, ...dims.flatMap((d) => d.lines), ...markLines, ...(bars?.lines ?? [])], texts: [...texts, ...dims.flatMap((d) => d.texts), ...markTexts, ...(bars?.texts ?? [])], frames, images: [...border.images, ...images], ...(fills.length ? { fills: [...backdrops, ...fills] } : {}) }, boxes: out, waiting, geo, dimLines, dimValues, tips };
  };

  /** The open sheet drawn on the paper, the selected views and texts marked. */
  /** Drawings worked out so far (counts up as each comes in): the other pages are laid out again then. */
  let drawnVersion = 0;
  /** The other pages as last laid out (by sheet id): drawn again only when their sheet or a drawing changed. */
  const otherPages = new Map<string, { sheet: Sheet; version: number; page: Page }>();
  /** Where the pages lie, one above the other (paper mm from the open page's corner): for clicks on them. */
  let stack: { id: string; box: Box }[] = [];
  /** All pages one above the other, 80 mm apart, in their order; the open one as it is, the others see-through behind it. */
  function stackPages(s: Sheet) {
    const all = sheets();
    if (editing || !all.some((x) => x.id === s.id)) return (stack = []), host.viewer.setOtherPages([]);
    const bottoms: number[] = [];
    all.reduce((top, x) => (bottoms.push(top - paperSize(x)[1]), top - paperSize(x)[1] - 80), 0);
    const mine = bottoms[all.findIndex((x) => x.id === s.id)];
    stack = all.map((x, k) => ({ id: x.id, box: [0, bottoms[k] - mine, paperSize(x)[0], bottoms[k] - mine + paperSize(x)[1]] as Box }));
    const pages = all.flatMap((x, k) => {
      if (x.id === s.id) return [];
      const kept = otherPages.get(x.id);
      const page = kept?.sheet === x && kept.version === drawnVersion ? kept.page : pageOf(x, all).page;
      otherPages.set(x.id, { sheet: x, version: drawnVersion, page });
      return [{ id: x.id, page, at: [0, bottoms[k] - mine] as P2 }];
    });
    host.viewer.setOtherPages(pages);
  }

  // scrolled or zoomed until one page alone is in view: that one opens, the view staying where it is
  host.viewer.onPaperView = (r) => {
    if (!open || editing || host.viewer.activeTool) return;
    const seen = stack.filter((x) => x.box[0] < r[2] && x.box[2] > r[0] && x.box[1] < r[3] && x.box[3] > r[1]);
    if (seen.length !== 1 || seen[0].id === open) return;
    const [x0, y0] = seen[0].box;
    go(seen[0].id);
    host.viewer.shiftView(-x0, -y0);
    host.refresh(); // its tab row and settings
  };

  function show() {
    const s = sheet();
    if (!s) return;
    // a text typed in place: its field in its look now (changed in the floating panel), where it is
    const typed = typing?.field.open && s.texts.find((x) => x.id === typing!.id);
    if (typed) typing!.field.restyle(...screenOf(typed), typed.size * pxPerMm(), typed);
    const { page, boxes: b, geo, dimLines: lines, dimValues, tips } = pageOf(s, sheets());
    turnModel();
    [values, labelTips, dimLines] = [dimValues, tips, lines];
    // what drawing tools snap to besides drawings: the border and title block, dimensions' lines, texts' outlines
    const around = ([x0, y0, x1, y1]: Box): P2[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]];
    // drawings' seen straight edges too: guides from a drawing's corners across to the next
    const edges = page.lines.filter((l) => (l.pen === 'seen' || l.pen === 'inner' || l.pen === 'section') && !l.cut.circle).flatMap(({ cut: c }) => c.curves.flatMap((q, i) => (q || (c.open && i === c.pts.length - 1) ? [] : [[c.pts[i], c.pts[(i + 1) % c.pts.length]]])));
    const unframed = !s.block && !(s.border ?? titleBlockOf(host.doc(), s.titleBlock).border);
    const snaps = [...borderOf(s).lines, ...(unframed ? [around(borderBox(s))] : []), ...page.lines.filter((l) => l.pen === 'dim' && l.cut.pts.length > 1).map((l) => l.cut.pts), ...s.texts.flatMap((t) => (b.has(t.id) ? [around(b.get(t.id)!)] : [])), ...edges];
    // the selection's box changed (its drawing came in, or moved): the panels show it anew
    const seen = JSON.stringify(chosen.map((id) => b.get(id)));
    if (seen !== chosenBoxes) (chosenBoxes = seen), queueMicrotask(() => host.refresh());
    [boxes, geometry] = [b, geo];
    chosen = chosen.filter((id) => s.views.some((v) => v.id === id) || s.texts.some((t) => t.id === id) || s.dims.some((d) => d.id === id) || (s.marks ?? []).some((m) => m.id === id) || (id === SCALE_BAR && b.has(SCALE_BAR)) || (s.images ?? []).some((im) => im.id === id) || (id === BLOCK && b.has(BLOCK)) || (!!backdropView(id) && b.has(id)));
    const one = chosen.length === 1 && s.views.some((v) => v.id === chosen[0]);
    const sizing = one || (chosen.length === 1 && !!backdropView(chosen[0]));
    // one drawing selected: its blue point to turn it by, in its middle
    const box = one ? b.get(chosen[0]) : undefined;
    dot = box ? [(box[0] + box[2]) / 2, (box[1] + box[3]) / 2] : null;
    // selected dimensions: their own lines orange, the rest an orange box
    // a whole group selected: one box round it
    const whole = (s.groups ?? []).filter((g) => g.every((id) => chosen.includes(id)));
    const inWhole = new Set(whole.flat());
    const round = (ids: string[]): Box[] => {
      const bs = ids.flatMap((id) => (b.has(id) ? [b.get(id)!] : []));
      return bs.length ? [[Math.min(...bs.map((x) => x[0])), Math.min(...bs.map((x) => x[1])), Math.max(...bs.map((x) => x[2])), Math.max(...bs.map((x) => x[3]))]] : [];
    };
    stackPages(s);
    host.viewer.setPaper(s.id, page, { marks: [...whole.flatMap(round), ...[...chosen.filter((id) => !inWhole.has(id)), ...(hovered ? [hovered] : [])].flatMap((id) => (b.has(id) && !dimLines.has(id) ? [b.get(id)!] : []))], corners: sizing, dot, guides, orange: [...preview, ...chosen.flatMap((id) => dimLines.get(id) ?? [])], rings: [...rings, ...chosen.flatMap((id) => (tips.has(id) ? [tips.get(id)!] : [])), ...pointHandles().map((h) => h.at)], blueRings: [...gapHandles().flatMap((h) => (`${h.id}:${h.k}` === onExt ? [h.at] : [])), ...valueHome(), ...elbowHandle()], snaps });
    autoDim(s);
  }

  /** Drawings just made, waiting to be drawn for their main sizes (see `mainDims`); the design right after they were made. */
  const autoFor = new Set<string>();
  let autoDoc: Doc | null = null;
  const autoDims = (ids: string[]) => {
    for (const id of ids) autoFor.add(id);
    autoDoc = host.doc();
  };
  /** Sheet `s`'s drawings waiting in `autoFor`, once all are drawn: their main sizes added (into their undo step if nothing came between). */
  function autoDim(s: Sheet) {
    const waiting = s.views.filter((v) => autoFor.has(v.id));
    if (!waiting.length || waiting.some((v) => straight(v) && !lastShown.has(v.id))) return;
    for (const v of waiting) autoFor.delete(v.id);
    const made = mainDims(s, waiting, true);
    const join = host.doc() === autoDoc;
    if (made.length) queueMicrotask(() => changeSheet(s.id, (x) => ({ ...x, dims: [...x.dims, ...made.filter((d) => x.views.some((v) => v.id === d.view))] }), join));
  }
  /**
   * The main sizes of drawings `vs` on sheet `s`, as last drawn: each one's width and height, `away` paper mm outside
   * it (below or above, right or left: where nothing lies), unless a drawing of the same objects on the page has that
   * size (along the same axis) already, or an earlier one of `vs`; and a Ø (a thread's size where one is seen there)
   * on one hole of each size seen end on, unless one of that size has one already, its leader outwards. `alone`: each
   * drawing on its own (the others' sizes not counted).
   */
  function mainDims(s: Sheet, vs: SheetView[], alone = false, away = 10): Dimension[] {
    // the axis a straight drawing's width or height runs along, with what it shows (alone: the drawing itself)
    const objects = (v: SheetView) => (alone ? [v.id] : [[...v.show].sort(), [...v.hide].sort(), v.fresh]);
    const keyOf = (v: SheetView, dir: Dimension['dir']) => {
      const [x, eye] = [VIEW_X[v.dir], EYES[v.dir]].map((a) => a.findIndex((c) => c !== 0));
      return JSON.stringify([...objects(v), v.group, dir === 'h' ? x : 3 - x - eye]);
    };
    const holeKey = (v: SheetView, r: number) => JSON.stringify([...objects(v), 'Ø', dimText(2 * r)]);
    const taken = new Set(s.dims.flatMap((d) => {
      const v = s.views.find((x) => x.id === d.view);
      if (!v) return [];
      return d.kind === 'linear' ? (d.dir !== 'aligned' ? [keyOf(v, d.dir)] : []) : [holeKey(v, d.r)];
    }));
    const [w, h] = paperSize(s);
    const out: Dimension[] = [];
    const bands: Box[] = [];
    for (const v of vs) {
      const [g, box] = [geometry.get(v.id), boxes.get(v.id)];
      if (!g || !box || !straight(v)) continue;
      const others = [...[...boxes].filter(([id]) => id !== v.id).map(([, b]) => b), ...bands];
      // a box inside the border, clear of the rest
      const clear = (b: Box) => b[0] >= FRAME.left && b[1] >= FRAME.margin && b[2] <= w - FRAME.margin && b[3] <= h - FRAME.margin && others.every((o) => o[0] > b[2] || o[2] < b[0] || o[1] > b[3] || o[3] < b[1]);
      for (const dir of ['h', 'v'] as const) {
        // k: along the dimension, c: across it
        const [k, c] = dir === 'h' ? [0, 1] : [1, 0];
        const along = g.pts.map((p) => p[k]);
        const [lo, hi] = [Math.min(...along), Math.max(...along)];
        const key = keyOf(v, dir);
        if (hi - lo < 1e-6 || taken.has(key)) continue;
        taken.add(key);
        // its line and value's room on a side (−1: below / left), clear of the rest and inside the border
        const bandOf = (side: number): Box => {
          const level = side < 0 ? box[c] - away : box[c + 2] + away;
          const [a0, a1] = [level - DIM.text - 2 * DIM.gap, level + DIM.text + 2 * DIM.gap];
          return dir === 'h' ? [box[0], a0, box[2], a1] : [a0, box[1], a1, box[3]];
        };
        const sides = dir === 'h' ? [-1, 1] : [1, -1];
        const side = sides.find((sd) => clear(bandOf(sd))) ?? sides[0];
        // from its outermost points, those nearest that side
        const end = (at: number) => g.pts.filter((p) => Math.abs(p[k] - at) < 1e-6).reduce((a, p) => (side * (p[c] - a[c]) > 0 ? p : a));
        const [a, b] = [end(lo), end(hi)];
        const level = side < 0 ? box[c] - away : box[c + 2] + away;
        out.push({ id: newId(), view: v.id, kind: 'linear', pts: [a, b], dir, offset: +(level - g.map(a)[c]).toFixed(2), r: 0, at: [0, 0] });
        bands.push(bandOf(side));
        others.push(bandOf(side));
      }
      // the drawing's own lines on the paper (curves by their chords) and circles, for values kept clear of them
      const placed = placedView(v, lastShown.get(v.id)!).map((p) => p.cut);
      const segs = placed.flatMap((k) => k.pts.slice(1).map((q, i) => [k.pts[i], q] as [P2, P2]));
      const circles = placed.flatMap((k) => (k.circle ? [k.circle] : []));
      // a circle's line passes through box b: its centre's nearest point in b inside it, its farthest corner outside
      const onCircle = ({ c: [x, y], r }: { c: P2; r: number }, b: Box) => Math.hypot(Math.max(b[0] - x, 0, x - b[2]), Math.max(b[1] - y, 0, y - b[3])) <= r && Math.max(...[[b[0], b[1]], [b[2], b[1]], [b[0], b[3]], [b[2], b[3]]].map(([u, w]) => Math.hypot(u - x, w - y))) >= r;
      // holes seen whole as circles, by size: the one furthest out, its leader away from the drawing's middle
      const mid: P2 = [(box[0] + box[2]) / 2, (box[1] + box[3]) / 2];
      const holes = (lastShown.get(v.id)?.holes ?? []).flatMap((h) => g.rounds.filter((o) => o.seen && o.full && dist(o.c, h.c) < 1e-3 && Math.abs(o.r - h.r) < 1e-3).slice(0, 1));
      for (const h of holes.sort((a, b) => dist(g.map(b.c), mid) - dist(g.map(a.c), mid))) {
        const key = holeKey(v, h.r);
        if (taken.has(key)) continue;
        taken.add(key);
        const c = g.map(h.c);
        const rp = h.r * g.scale;
        const text = measureWidth(`Ø${dimText(2 * h.r)}`, DIM_LOOK);
        // room inside for the value on its shoulder: there, its leader to the rim down left
        if (2 * rp >= text + DIM.shoulder + 4 * DIM.gap) {
          out.push({ id: newId(), view: v.id, kind: 'diameter', pts: [h.c], dir: 'h', offset: 0, r: h.r, at: [+(-rp * 0.35).toFixed(2), +(-rp * 0.35).toFixed(2)] });
          continue;
        }
        // else at 45°: just past the rim where its value lies clear of the drawing's lines and the rest, else past the
        // drawing (away from its middle first)
        const [sx, sy] = [Math.sign(c[0] - mid[0]) || 1, Math.sign(c[1] - mid[1]) || 1];
        const wide = DIM.shoulder + text;
        const dirs = [[sx, sy], [-sx, sy], [sx, -sy], [-sx, -sy]] as P2[];
        // from just past the rim outwards in 3 mm steps, each diagonal at each step, then past the drawing
        const way = ([x, y]: P2, far: boolean, reach: number) => {
          const u: P2 = [x * Math.SQRT1_2, y * Math.SQRT1_2];
          const exit = Math.min(...([0, 1] as const).map((k) => ((u[k] > 0 ? box[k + 2] : box[k]) - c[k]) / u[k]));
          const at: P2 = [0, 1].map((k) => u[k] * (far ? Math.max(rp, exit) + away / 2 : reach)) as P2;
          const end: P2 = [c[0] + at[0], c[1] + at[1]];
          const label: Box = [Math.min(end[0], end[0] + x * wide), end[1] - DIM.gap, Math.max(end[0], end[0] + x * wide), end[1] + DIM.lift + DIM.text + DIM.gap];
          return { at, label, inside: !far && end[0] > box[0] && end[0] < box[2] && end[1] > box[1] && end[1] < box[3] };
        };
        const near = Array.from({ length: 8 }, (_, i) => rp + 4 + 3 * i).flatMap((reach) => dirs.map((d) => way(d, false, reach))).filter((o) => o.inside);
        const ways = [...near, ...dirs.map((d) => way(d, true, 0))];
        const { at, label } = ways.find((o) => clear(o.label) && !segs.some(([p, q]) => crosses(p, q, o.label)) && !circles.some((k) => onCircle(k, o.label))) ?? ways[near.length];
        out.push({ id: newId(), view: v.id, kind: 'diameter', pts: [h.c], dir: 'h', offset: 0, r: h.r, at: [+at[0].toFixed(2), +at[1].toFixed(2)] });
        bands.push(label);
        others.push(label);
      }
    }
    return out;
  }

  /** The point of a straight drawing nearest paper point `p` (within `PICK.snap` px; of drawing `only` if given): its drawing and picture point. */
  function pointAt(p: P2, only?: string): { view: string; pt: P2 } | null {
    let best: { view: string; pt: P2 } | null = null;
    let near = PICK.snap / pxPerMm();
    for (const [view, g] of geometry)
      if (!only || view === only)
        for (const pt of g.pts) {
          const d = dist(g.map(pt), p);
          if (d < near) [near, best] = [d, { view, pt }];
        }
    return best;
  }
  /**
   * A point the Dimension tool takes at paper point `p` (of drawing `only` if given), picture mm: a drawing's point
   * (`pointAt`), else the nearest point of a straight drawing's line, else (`free`) where `p` is on a straight
   * drawing, kept on it (it moves with it).
   */
  function dimPointAt(p: P2, only?: string, free = true): { view: string; pt: P2 } | null {
    const named = pointAt(p, only);
    if (named) return named;
    const line = segAt(p, only);
    if (line) {
      const g = geometry.get(line.view)!;
      const [a, b] = line.seg;
      const [pa, pb] = [g.map(a), g.map(b)];
      const d: P2 = [pb[0] - pa[0], pb[1] - pa[1]];
      const t = Math.max(0, Math.min(1, dot2([p[0] - pa[0], p[1] - pa[1]], d) / (dot2(d, d) || 1)));
      return { view: line.view, pt: [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])] };
    }
    const v = free ? [...(sheet()?.views ?? [])].reverse().find((x) => (!only || x.id === only) && geometry.get(x.id)?.straight && ((b) => !!b && p[0] >= b[0] && p[0] <= b[2] && p[1] >= b[1] && p[1] <= b[3])(boxes.get(x.id))) : undefined;
    if (!v) return null;
    // the drawing's picture point there: its paper map turned back (it is a scale and a shift)
    const g = geometry.get(v.id)!;
    const o = g.map([0, 0]);
    const [ex, ey] = [g.map([1, 0]), g.map([0, 1])].map((q): P2 => [q[0] - o[0], q[1] - o[1]]);
    const det = ex[0] * ey[1] - ex[1] * ey[0];
    const q: P2 = [p[0] - o[0], p[1] - o[1]];
    return { view: v.id, pt: [+((q[0] * ey[1] - q[1] * ey[0]) / det).toFixed(4), +((ex[0] * q[1] - ex[1] * q[0]) / det).toFixed(4)] };
  }
  /** The straight line of a straight drawing nearest paper point `p` (within `PICK.snap` px; of drawing `only` if given): its drawing and picture ends. */
  function segAt(p: P2, only?: string): { view: string; seg: [P2, P2] } | null {
    let best: { view: string; seg: [P2, P2] } | null = null;
    let near = PICK.snap / pxPerMm();
    for (const [view, g] of geometry)
      if (!only || view === only)
        for (const seg of g.segs) {
          const [a, b] = seg.map(g.map);
          const d = [b[0] - a[0], b[1] - a[1]];
          const t = Math.max(0, Math.min(1, dot2([p[0] - a[0], p[1] - a[1]], d as P2) / (dot2(d as P2, d as P2) || 1)));
          const e = dist(p, [a[0] + t * d[0], a[1] + t * d[1]]);
          if (e < near) [near, best] = [e, { view, seg }];
        }
    return best;
  }
  /** The circle or arc of a straight drawing whose line passes nearest paper point `p` (within `PICK.snap` px; an arc: along itself, not its whole circle). */
  function roundAt(p: P2): { view: string; round: Round } | null {
    let best: { view: string; round: Round } | null = null;
    let near = PICK.snap / pxPerMm();
    for (const [view, g] of geometry) {
      for (const round of g.rounds) {
        const d = Math.abs(dist(g.map(round.c), p) - round.r * g.scale);
        if (d < near && (!round.along || Math.min(...round.along.map((q) => dist(g.map(q), p))) < near + (round.r * g.scale * Math.PI) / 24)) [near, best] = [d, { view, round }];
      }
      // an angled drawing's ellipses: by their nearest point
      for (const e of g.ellipses) {
        const d = Math.min(...e.pts.map((q) => dist(g.map(q), p)));
        if (d < near) [near, best] = [d, { view, round: { c: e.c, r: e.r, full: e.full, seen: true, at: e.at, along: e.full ? [...e.pts, e.pts[0]] : e.pts } }];
      }
    }
    return best;
  }
  /** Along which a dimension between paper points `a` and `b` runs, placed at `p`: across the side `p` lies beside, else the longer way. */
  const autoDir = (a: P2, b: P2, p: P2): Dimension['dir'] => {
    const within = (k: 0 | 1) => p[k] > Math.min(a[k], b[k]) && p[k] < Math.max(a[k], b[k]);
    if (within(0) !== within(1)) return within(0) ? 'h' : 'v';
    return Math.abs(b[0] - a[0]) >= Math.abs(b[1] - a[1]) ? 'h' : 'v';
  };
  /** The dimension a click at paper point `p` makes now in the Dimension tool; null: none yet. */
  function wouldMake(p: P2): Dimension | null {
    const st = dimStep;
    const g = st && geometry.get(st.view);
    if (!st || !g) return null;
    const made = { id: '', view: st.view, dir: 'h' as Dimension['dir'], offset: 0, r: 0, at: [0, 0] as P2 };
    if (st.kind === 'round') {
      const c = g.map(st.round.c);
      return { ...made, kind: st.round.full !== flip ? 'diameter' : 'radius', pts: [st.round.c], ...(st.round.at ? { pts3: [st.round.at] } : {}), r: st.round.r, at: [+(p[0] - c[0]).toFixed(2), +(p[1] - c[1]).toFixed(2)] };
    }
    if (st.kind === 'lines') {
      const c = meet(st.a.map(g.map) as [P2, P2], st.b.map(g.map) as [P2, P2]);
      return c && { ...made, kind: 'angle', pts: [...st.a, ...st.b], at: [+(p[0] - c[0]).toFixed(2), +(p[1] - c[1]).toFixed(2)] };
    }
    if (st.kind === 'ab') {
      const [a, b] = [g.map(st.a), g.map(st.b)];
      // a turned or angled drawing: between model corners, along the line between them
      const pts3 = g.straight ? null : [st.a, st.b].map((q) => g.corners.find((c) => dist(c.p, q) < 1e-6)?.at);
      const dir = !g.straight || slanted ? 'aligned' : autoDir(a, b, p);
      // between model points: its extension lines along a model axis, the offset along them
      const e = pts3?.every(Boolean) ? slantOf(g.axes, pts3 as V3[], a, b, slantPick) : null;
      const offset = +(e ? along([p[0] - a[0], p[1] - a[1]], e, [(b[0] - a[0]) / (dist(a, b) || 1), (b[1] - a[1]) / (dist(a, b) || 1)]) : dot2([p[0] - a[0], p[1] - a[1]], across(dir, a, b))).toFixed(2);
      return { ...made, kind: 'linear', pts: [st.a, st.b], ...(pts3?.every(Boolean) ? { pts3: pts3 as V3[], ...(slantPick ? { slant: slantPick } : {}) } : {}), dir, offset };
    }
    return null;
  }
  /**
   * The series picked (`st`) placed with its line at paper point `p`: a chain between each point and the next, on one
   * line; cumulative from the first to each, a line further out each (`DIM.step`); along `autoDir` of its ends (a
   * turned or angled drawing, or Tab: slanted, between model corners there). One `chain` id for all.
   */
  function seriesAt(st: Extract<DimStep, { kind: 'points' }>, p: P2): Dimension[] {
    const g = geometry.get(st.view)!;
    const at = st.pts.map(g.map);
    const [a0, z] = [at[0], at[at.length - 1]];
    const dir = !g.straight || slanted ? 'aligned' : autoDir(a0, z, p);
    const n = across(dir, a0, z);
    const level = dot2(p, n);
    const side = Math.sign(level - dot2(a0, n)) || 1;
    const chain = newId();
    const pairs = dimMode === 'cumulative' ? at.slice(1).map((_, i) => [0, i + 1]) : at.slice(1).map((_, i) => [i, i + 1]);
    return pairs.map(([i, j], k) => {
      const pts3 = g.straight ? null : [st.pts[i], st.pts[j]].map((q) => g.corners.find((c) => dist(c.p, q) < 1e-6)?.at);
      const line = dimMode === 'cumulative' ? level + side * DIM.step * k : level;
      return { id: newId(), view: st.view, kind: 'linear', pts: [st.pts[i], st.pts[j]], ...(pts3?.every(Boolean) ? { pts3: pts3 as V3[] } : {}), dir, offset: +(line - dot2(at[i], across(dir, at[i], at[j]))).toFixed(2), r: 0, at: [0, 0], chain };
    });
  }
  /** The series picked placed at paper point `p` (see `seriesAt`), and the tool ready for the next. */
  function placeSeries(p: P2) {
    const st = dimStep;
    if (st?.kind !== 'points' || st.pts.length < 2) return;
    const made = seriesAt(st, p);
    change((s) => ({ ...s, dims: [...s.dims, ...made] }));
    [dimStep, flip] = [null, false];
  }
  /** The Dimension tool following the pointer: the snap point under it, the dimension a click would make (orange), its value beside it. */
  function track(e: PointerEvent) {
    if (!open) return;
    const p = paperAt(e);
    if (!p) return;
    [lastMove, slanted] = [e, e.shiftKey];
    // the Detail tool's first circle drawn: it stays orange; where the second would go, at the next standard scale
    if (detailFrom) {
      detailPreview(p, detailFrom.r * nextScale());
      return;
    }
    if (host.viewer.activeTool) return;
    // no tool: the pointer as what a press does there (crop an edge, scale by a corner, turn by the point); a title
    // block value under it lit (an empty one is found so)
    if (!dimMode) {
      const edge = edgeAt(p);
      const b = cornerAt(p) && boxes.get(chosen[0]);
      const corner = b && (p[0] - (b[0] + b[2]) / 2) * (p[1] - (b[1] + b[3]) / 2) > 0 ? 'nesw-resize' : 'nwse-resize';
      const onDot = dot && dist(p, dot) < DOT_PX / pxPerMm();
      if (!e.buttons) canvas().style.cursor = b ? corner : edge >= 0 ? (edge % 2 ? 'ns-resize' : 'ew-resize') : onDot ? 'grab' : ''; // a drag keeps its own
      const hit = under(p);
      const field = hit?.kind === 'field' ? hit.id : null;
      const ext = extUnder(p);
      if (field !== hovered || ext !== onExt) (hovered = field), (onExt = ext), (trackFrame ||= requestAnimationFrame(() => ((trackFrame = 0), show())));
      return;
    }
    const st = dimStep;
    const g = st && geometry.get(st.view);
    const before = JSON.stringify([preview, rings]);
    preview = [];
    rings = [];
    // what a click takes next: a point (from the same drawing once one is picked), or a circle's line
    const first = !st && !roundAt(p) ? dimPointAt(p) : null;
    const next = st && (st.kind === 'a' || st.kind === 'points') ? dimPointAt(p, st.view, st.kind === 'a') : first;
    if (next) rings = [geometry.get(next.view)!.map(next.pt)];
    // an angle: the line under the pointer and those picked, orange
    if (dimMode === 'angle' && st?.kind !== 'lines') {
      const hit = segAt(p, st?.view);
      const lit = [...(st?.kind === 'line' ? [{ view: st.view, seg: st.a }] : []), ...(hit ? [hit] : [])];
      preview.push(...lit.map(({ view, seg }) => seg.map(geometry.get(view)!.map)));
    }
    // a series: its points stay marked; beside them, the series as a click there places it
    if (st?.kind === 'points' && g) {
      rings.push(...st.pts.map(g.map));
      if (!next && st.pts.length > 1) for (const dm of seriesAt(st, p)) {
        const drawn = dimDrawn(dm, g, () => [], placesOf(sheet()!, dm), styleOf(sheet()!, dm));
        preview.push(...drawn.lines, ...drawn.ticks);
      }
    }
    else if (!st) {
      const o = roundAt(p);
      const og = o && geometry.get(o.view)!;
      // as drawn: an arc, an ellipse; else its whole circle
      if (o) preview = [o.round.along?.map(og!.map) ?? Array.from({ length: 49 }, (_, k) => [og!.map(o.round.c)[0] + o.round.r * og!.scale * Math.cos((k * Math.PI) / 24), og!.map(o.round.c)[1] + o.round.r * og!.scale * Math.sin((k * Math.PI) / 24)] as P2)];
    }
    if (st?.kind === 'a' && g) preview = [[g.map(st.a), next ? geometry.get(next.view)!.map(next.pt) : p]];
    const d = wouldMake(p);
    const drawn = d && g && dimDrawn(d, g, () => host.threadsOf(sheet()!.views.find((v) => v.id === d.view)!), placesOf(sheet()!, d), styleOf(sheet()!, d));
    if (drawn) preview = [...(drawn.curves ? [arcPoints(drawn.lines[0][0], drawn.curves[0]!.mid, drawn.lines[0][1]), ...drawn.lines.slice(1)] : drawn.lines), ...drawn.ticks];
    valueLabel.textContent = drawn ? drawn.text.text : '';
    if (drawn) Object.assign(valueLabel.style, { left: `${e.clientX + 14}px`, top: `${e.clientY + 14}px` }), document.body.append(valueLabel);
    else valueLabel.remove();
    // drawn again only when the preview changed, once a frame
    if (JSON.stringify([preview, rings]) !== before) trackFrame ||= requestAnimationFrame(() => ((trackFrame = 0), show()));
  }
  let trackFrame = 0;
  /** The Break tool on: the next drag across a straight drawing cuts a band out of it. */
  let breaking = false;
  /**
   * A drag from paper point `p` across drawing `v` (the Break tool): along the way it goes most (across x or y), the
   * band it covers shows orange; let go, it is cut out of the drawing (in its picture, existing breaks counted), the
   * tool ends.
   */
  function breakDrag(v: SheetView, p: P2) {
    const l = lastShown.get(v.id)!;
    const mid = middleOf(v, l);
    const box = boxes.get(v.id)!;
    // a paper coordinate along axis k back to the picture's (a gap of an earlier break: its start)
    const picture = (x: number, k: number) => {
      let c = mid[k] + (x - v.at[k]) / v.scale;
      for (const b of breaksOf(v)) if (b.k === k && c > b.from) c = c < b.from + b.gap ? b.from : c + b.shift;
      return +c.toFixed(3);
    };
    let q = p;
    const k = () => (Math.abs(q[0] - p[0]) >= Math.abs(q[1] - p[1]) ? 0 : 1);
    const move = (m: PointerEvent) => {
      q = paperAt(m) ?? q;
      const [a, b] = [Math.min(p[k()], q[k()]), Math.max(p[k()], q[k()])];
      const band: P2[] = k() ? [[box[0], a], [box[2], a], [box[2], b], [box[0], b], [box[0], a]] : [[a, box[1]], [b, box[1]], [b, box[3]], [a, box[3]], [a, box[1]]];
      preview = [band];
      trackFrame ||= requestAnimationFrame(() => ((trackFrame = 0), show()));
    };
    const up = () => {
      removeEventListener('pointermove', move, { capture: true });
      removeEventListener('pointerup', up, { capture: true });
      [preview, breaking] = [[], false];
      const [from, to] = [picture(Math.min(p[k()], q[k()]), k()), picture(Math.max(p[k()], q[k()]), k())];
      if (to - from > 6 / v.scale) change((x) => ({ ...x, views: x.views.map((y) => (y.id === v.id ? { ...y, breaks: [...(y.breaks ?? []), { dir: k() ? 'v' : 'h', from, to }] } : y)) }));
      else show();
      host.refresh();
    };
    addEventListener('pointermove', move, { capture: true });
    addEventListener('pointerup', up, { capture: true });
  }
  /** The first standard scale above the Detail tool's drawing's (its second circle's at first). */
  const nextScale = () => {
    const k = sheet()?.views.find((v) => v.id === detailFrom?.view)?.scale ?? 1;
    return SCALES.filter((x) => x > k).at(-1) ?? k * 2;
  };
  /** The Detail tool's two circles orange (the second around paper point `c`, `R` mm), a line between their edges. */
  function detailPreview(c: P2, R: number) {
    if (!detailFrom) return;
    const { at, R: R0 } = detailFrom;
    const ring = (m: P2, r: number) => Array.from({ length: 65 }, (_, k) => [m[0] + r * Math.cos((k * Math.PI) / 32), m[1] + r * Math.sin((k * Math.PI) / 32)] as P2);
    const d = dist(at, c) || 1;
    const u: P2 = [(c[0] - at[0]) / d, (c[1] - at[1]) / d];
    preview = [ring(at, R0), ring(c, R), ...(d > R0 + R ? [[[at[0] + u[0] * R0, at[1] + u[1] * R0], [c[0] - u[0] * R, c[1] - u[1] * R]] as P2[]] : [])];
    trackFrame ||= requestAnimationFrame(() => ((trackFrame = 0), show()));
  }
  /**
   * The Detail tool's second circle: pressed at its middle, dragged to its size: the scale it gives shows beside the
   * pointer, almost any (three digits; Shift: the standard ones); let go, the detail is made there (a click: at the next
   * standard scale), selected.
   */
  function placeDetail(c: P2) {
    const from = detailFrom!;
    let scale = nextScale();
    const move = (m: PointerEvent) => {
      const q = paperAt(m);
      if (!q || dist(c, q) < 1) return;
      const k = dist(c, q) / from.r;
      scale = m.shiftKey ? nearestScale(k) : +k.toPrecision(3);
      showScale(m, scale);
      detailPreview(c, from.r * scale);
    };
    const up = () => {
      removeEventListener('pointermove', move, { capture: true });
      removeEventListener('pointerup', up, { capture: true });
      valueLabel.remove();
      [detailFrom, preview] = [null, []];
      const src = sheet()?.views.find((x) => x.id === from.view);
      if (!src) return show();
      const v: SheetView = { ...src, id: newId(), at: [+c[0].toFixed(2), +c[1].toFixed(2)], scale, detail: { of: src.id, c: from.c, r: from.r, link: true } };
      change((x) => ({ ...x, views: [...x.views, v] }));
      chosen = [v.id];
      picked();
    };
    addEventListener('pointermove', move, { capture: true });
    addEventListener('pointerup', up, { capture: true });
  }
  /** The Detail tool's first circle (paper `at`, `R` mm): what it shows of drawing `view` (picture `c`, `r` model mm). */
  let detailFrom: { view: string; c: P2; r: number; at: P2; R: number } | null = null;
  /** The title block value under the pointer (no tool on), lit. */
  let hovered: string | null = null;
  /**
   * A click with the Dimension tool at paper point `p`: a point or circle picked, or the dimension made; a chain or
   * cumulative series takes points until a click beside them (or a drag's letting go there) places it.
   */
  function dimClick(p: P2) {
    const st = dimStep;
    // an angle: two lines (not parallel), then where its arc goes
    if (dimMode === 'angle' && st?.kind !== 'lines') {
      const hit = segAt(p, st?.view);
      if (!hit) return void (under(p)?.kind === 'view' && host.notify('Angles go between straight lines of straight drawings', true));
      if (!st) dimStep = { kind: 'line', view: hit.view, a: hit.seg };
      else if (st.kind === 'line' && hit.seg !== st.a) {
        const g = geometry.get(st.view)!;
        if (meet(st.a.map(g.map) as [P2, P2], hit.seg.map(g.map) as [P2, P2])) dimStep = { kind: 'lines', view: st.view, a: st.a, b: hit.seg };
        else host.notify('These lines are parallel: no angle between them', true);
      }
      return;
    }
    if (st?.kind === 'points') {
      const hit = dimPointAt(p, st.view, false); // a click where nothing snaps places the series
      if (hit && !st.pts.some((q) => dist(q, hit.pt) < 1e-6)) st.pts.push(hit.pt);
      else if (!hit && st.pts.length > 1) placeOnRelease();
      return;
    }
    if (!st) {
      // a drawing's point, else the circle or arc under the pointer, else a point on a line or anywhere on a straight drawing
      const o = !pointAt(p) && roundAt(p);
      const hit = o ? null : dimPointAt(p);
      if (hit && dimMode !== 'linear') dimStep = { kind: 'points', view: hit.view, pts: [hit.pt] };
      else if (hit) dimStep = { kind: 'a', view: hit.view, a: hit.pt };
      else if (o) dimStep = { kind: 'round', view: o.view, round: o.round };
      else if (under(p)?.kind === 'view') host.notify(sheet()!.views.find((v) => v.id === under(p)!.id)?.perspective ? 'Dimensions go on drawings not in perspective' : 'On a turned or angled drawing a dimension goes between its corners and edge middles (they snap)', true);
      return;
    }
    if (st.kind === 'a') {
      const hit = dimPointAt(p, st.view);
      if (hit && dist(hit.pt, st.a) > 1e-6) dimStep = { kind: 'ab', view: st.view, a: st.a, b: hit.pt };
      return;
    }
    const d = wouldMake(p);
    if (!d) return;
    change((s) => ({ ...s, dims: [...s.dims, { ...d, id: newId() }] }));
    [dimStep, flip] = [null, false];
  }
  /** The series placed where the pointer is let go (a click, or a drag beside its points). */
  function placeOnRelease() {
    const up = (e: PointerEvent) => {
      removeEventListener('pointerup', up, { capture: true });
      const q = paperAt(e);
      if (q) placeSeries(q);
      picked();
    };
    addEventListener('pointerup', up, { capture: true });
  }
  /** The Dimension tool's mode shown for a moment, as the drawing tools' (top left). */
  const dimNote = () => dimMode && modeNote(host.viewer.toggles, `dimension-${dimMode}`, DIM_NAMES[dimMode], 'Change with this button or Alt · Shift held: slanted');
  /** The Dimension tool's next mode (`by` -1: the one before), kept; a series going on ends, picked points stay. */
  function dimSwitch(by: number) {
    if (!dimMode) return;
    dimMode = dimKept = DIM_MODES[(DIM_MODES.indexOf(dimMode) + by + DIM_MODES.length) % DIM_MODES.length];
    if (dimStep?.kind === 'points' || dimMode === 'angle' || dimStep?.kind === 'line' || dimStep?.kind === 'lines') dimStep = null;
    dimNote();
    picked();
  }
  /** The Dimension tool's picks dropped (its preview too); `off`: the tool too. */
  function dimReset(off = false) {
    [dimStep, flip, slantPick, preview, rings] = [null, false, 0, [], []];
    valueLabel.remove();
    if (off) dimMode = null;
  }
  /** The selected drawing's turning point (paper mm), as last drawn; the lines a dragged view snapped to. */
  let dot: P2 | null = null;
  let guides: [P2, P2][] = [];

  /**
   * View `id` dragged from `from` (its box `start` then) to `at`: its box's edges and middle snap to the other views'
   * (within `PICK.snap` px), each axis on its own; the lines they meet on as guides across the paper.
   */
  function snapped(id: string, start: Box | undefined, from: P2, at: P2): P2 {
    guides = [];
    if (!start) return at;
    const [dx, dy] = [at[0] - from[0], at[1] - from[1]];
    const mine = [start[0] + dx, start[1] + dy, start[2] + dx, start[3] + dy];
    // the other drawings, the paper's edges, the border
    const s = sheet()!;
    const [w, h] = paperSize(s);
    // the border also where it is not drawn (switched off): an invisible line to snap to
    const others = [...[...boxes].filter(([k]) => k !== id && s.views.some((v) => v.id === k)).map(([, b]) => b), [0, 0, w, h], ...(s.block ? [] : [borderBox(s)])];
    const reach = PICK.snap / pxPerMm();
    const out: P2 = [...at];
    for (const k of [0, 1] as const) {
      const lines = (b: number[]) => [b[k], (b[k] + b[k + 2]) / 2, b[k + 2]];
      let best: { by: number; on: number } | null = null;
      for (const o of others) for (const a of lines(mine)) for (const c of lines(o)) if (Math.abs(c - a) < reach && (!best || Math.abs(c - a) < Math.abs(best.by))) best = { by: c - a, on: c };
      if (!best) continue;
      out[k] += best.by;
      guides.push(k ? [[0, best.on], [w, best.on]] : [[best.on, 0], [best.on, h]]);
    }
    return [+out[0].toFixed(2), +out[1].toFixed(2)];
  }

  /** The selected drawing turned by dragging its blue point (`PICK.orbit` degrees a pixel, in `PICK.orbitStep` steps; Alt: any); kept when let go. */
  function orbit(e: PointerEvent, v: SheetView) {
    const [x0, y0] = [e.clientX, e.clientY];
    document.body.style.cursor = canvas().style.cursor = 'grabbing';
    const label = Object.assign(document.createElement('div'), { className: 'orbit-label' });
    document.body.append(label);
    let turn = v.orbit;
    let frame = 0;
    const move = (m: PointerEvent) => {
      const step = m.altKey ? 1 : PICK.orbitStep;
      const round = (d: number) => Math.round(d / step) * step;
      turn = [round(v.orbit[0] + (m.clientX - x0) * PICK.orbit), Math.max(-90, Math.min(90, round(v.orbit[1] - (m.clientY - y0) * PICK.orbit)))];
      label.textContent = `↻ ${turn[0]}°  ↕ ${turn[1]}°`;
      Object.assign(label.style, { left: `${m.clientX + 14}px`, top: `${m.clientY + 14}px` });
      // shown turned at once, by the graphics card (the page drawn anew only the first time: without its lines)
      const first = !live || live.id !== v.id || !!live.done;
      live = { id: v.id, orbit: turn };
      frame ||= requestAnimationFrame(() => ((frame = 0), first ? show() : turnModel()));
    };
    const up = () => {
      removeEventListener('pointermove', move, { capture: true });
      removeEventListener('pointerup', up, { capture: true });
      label.remove();
      document.body.style.cursor = canvas().style.cursor = '';
      if (turn === v.orbit) return (live = null), show();
      live = { id: v.id, orbit: turn, done: true };
      change((s) => ({ ...s, views: s.views.map((x) => (x.id === v.id ? { ...x, orbit: turn } : x)) }));
    };
    addEventListener('pointermove', move, { capture: true });
    addEventListener('pointerup', up, { capture: true });
  }
  /** A drawing's scale while its corner is dragged, beside the pointer (the Dimension tool's value label, free then). */
  const showScale = (m: PointerEvent, scale: number) => {
    valueLabel.textContent = scaleText(scale);
    Object.assign(valueLabel.style, { left: `${m.clientX + 14}px`, top: `${m.clientY + 14}px` });
    document.body.append(valueLabel);
  };
  /** The selection on the paper changed: drawn again, the panels too. */
  const picked = () => (show(), host.refresh());

  const paperAt = (e: MouseEvent): P2 | null => {
    const p = host.viewer.pointOnPlane(e, new Vector3(), new Vector3(0, 0, 1));
    return p && [p.x, p.y];
  };
  const pxPerMm = () => host.viewer.pixelsPerMm(new Vector3());
  /** The view's canvas (its pointer shows what a press does). */
  const canvas = () => host.viewer.el.querySelector('canvas') ?? host.viewer.el;
  /**
   * Everything under paper point `p`, the first what a click takes: dimensions (the nearest first), section lines, texts,
   * pictures, drawings (inside their box), a drawing's squircle where it is seen (outside its drawing's box), the
   * linear scale, the title block (its values first); Tab steps through the rest (see `cycle`).
   */
  const hitsAt = (p: P2): Hit[] => {
    const s = sheet()!;
    const reach = PICK.px / pxPerMm();
    const inBox = (b: Box | undefined) => !!b && p[0] >= b[0] - reach && p[0] <= b[2] + reach && p[1] >= b[1] - reach && p[1] <= b[3] + reach;
    // a dimension: within 10 px of its lines (one over another: the one pointed at first), or its value
    const near = (id: string) => Math.min(Infinity, ...(dimLines.get(id) ?? []).flatMap((pts) => pts.slice(1).map((q, i) => segDist(p, pts[i], q))));
    const dims = s.dims.map((d) => ({ d, k: near(d.id) })).filter(({ d, k }) => k < 10 / pxPerMm() || inBox(valueBoxes.get(d.id))).sort((a, b) => a.k - b.k);
    const views = [...s.views].reverse();
    const field = borderOf(s).texts.find((t) => variables([t]).length && inBox(boxes.get(t.id)));
    return [
      ...dims.map(({ d }): Hit => ({ kind: 'dim', id: d.id })),
      ...(s.marks ?? []).filter((m) => (dimLines.get(m.id) ?? []).some((pts) => pts.some((q, i) => i > 0 && segDist(p, pts[i - 1], q) < reach))).map((m): Hit => ({ kind: 'mark', id: m.id })),
      ...s.texts.filter((t) => inBox(boxes.get(t.id))).map((t): Hit => ({ kind: 'text', id: t.id })),
      ...[...(s.images ?? [])].reverse().filter((im) => inBox(boxes.get(im.id))).map((im): Hit => ({ kind: 'image', id: im.id })),
      ...views.filter((v) => inBox(boxes.get(v.id))).map((v): Hit => ({ kind: 'view', id: v.id })),
      ...views.filter((v) => {
        const b = boxes.get(backdropId(v.id));
        return b && inSquircle(p, b) && !onFaces(v.id, p);
      }).map((v): Hit => ({ kind: 'backdrop', id: backdropId(v.id) })),
      ...(inBox(boxes.get(SCALE_BAR)) ? [{ kind: 'image', id: SCALE_BAR } as Hit] : []),
      ...(field ? [{ kind: 'field', id: field.id } as Hit] : []),
      ...(inBox(boxes.get(BLOCK)) ? [{ kind: 'block', id: BLOCK } as Hit] : []),
    ];
  };
  /** What a click at paper point `p` takes (see `hitsAt`). */
  const under = (p: P2): Hit | null => hitsAt(p)[0] ?? null;
  /** Tab on a page (`dir` 1, Shift: -1): the next of what lies under the pointer selected (see `hitsAt`); false: nothing there. */
  function cycle(dir: 1 | -1) {
    const p = lastMove && paperAt(lastMove);
    const hits = p ? hitsAt(p).filter((h) => h.kind !== 'field') : [];
    if (!hits.length) return false;
    const at = hits.findIndex((h) => chosen.includes(h.id));
    chosen = [hits[(at + dir + hits.length) % hits.length].id];
    picked();
    return true;
  }
  /** Drawing `view`'s shaded faces as last drawn (paper mm), to tell its squircle from it. */
  const shadedFaces = new Map<string, Fill[]>();
  /** Whether paper point `p` lies on drawing `view`'s shaded faces. */
  const onFaces = (view: string, p: P2) =>
    (shadedFaces.get(view) ?? []).some(({ tris: t }) => {
      for (let k = 0; k < t.length; k += 6) {
        const s1 = (t[k + 2] - t[k]) * (p[1] - t[k + 1]) - (t[k + 3] - t[k + 1]) * (p[0] - t[k]);
        const s2 = (t[k + 4] - t[k + 2]) * (p[1] - t[k + 3]) - (t[k + 5] - t[k + 3]) * (p[0] - t[k + 2]);
        const s3 = (t[k] - t[k + 4]) * (p[1] - t[k + 5]) - (t[k + 1] - t[k + 5]) * (p[0] - t[k + 4]);
        if ((s1 >= 0 && s2 >= 0 && s3 >= 0) || (s1 <= 0 && s2 <= 0 && s3 <= 0)) return true;
      }
      return false;
    });
  /** The only selected view's corner under `p`, if any. */
  /** The edge of the selected view's box at paper point `p` (0 left, 1 bottom, 2 right, 3 top; its corners not), else -1. */
  const edgeAt = (p: P2) => {
    const b = chosen.length === 1 && sheet()!.views.some((v) => v.id === chosen[0]) && boxes.get(chosen[0]);
    if (!b || cornerAt(p)) return -1;
    const reach = PICK.px / pxPerMm();
    const inX = p[0] > b[0] && p[0] < b[2];
    const inY = p[1] > b[1] && p[1] < b[3];
    return inY && Math.abs(p[0] - b[0]) < reach ? 0 : inX && Math.abs(p[1] - b[1]) < reach ? 1 : inY && Math.abs(p[0] - b[2]) < reach ? 2 : inX && Math.abs(p[1] - b[3]) < reach ? 3 : -1;
  };
  const cornerAt = (p: P2) => {
    const b = chosen.length === 1 && (sheet()!.views.some((v) => v.id === chosen[0]) || !!backdropView(chosen[0])) && boxes.get(chosen[0]);
    if (!b) return false;
    const reach = PICK.px / pxPerMm();
    return [b[0], b[2]].some((x) => Math.abs(p[0] - x) < reach) && [b[1], b[3]].some((y) => Math.abs(p[1] - y) < reach);
  };

  /**
   * Moving a view or text, or resizing the selected view by a corner (its scale; standard ones unless Alt is held);
   * Shift or ⌘ / Ctrl adds one to the selection or takes it away.
   */
  function press(e: PointerEvent) {
    // the view's drawers and buttons lie over the paper: only the paper itself counts
    if (!open || e.button !== 0 || host.viewer.activeTool || !(e.target instanceof HTMLCanvasElement)) return;
    const p = paperAt(e);
    if (!p) return;
    // one label selected: its elbow grabbed moves (its text beside it)
    const elbow = !dimMode && !breaking && !detailFrom ? elbowHandle()[0] : undefined;
    if (elbow && dist(elbow, p) < PICK.px / pxPerMm()) {
      e.stopPropagation();
      e.preventDefault();
      return dragElbow(chosen[0]);
    }
    // a selected linear dimension (a chain: each): a point it measures from grabbed snaps to another; the start of the
    // extension line under the pointer moves along it (the nearer of the two)
    if (!dimMode && !breaking && !detailFrom) {
      const reach = PICK.px / pxPerMm();
      const end = pointHandles().map((h) => ({ h, d: dist(h.at, p) })).sort((x, y) => x.d - y.d)[0];
      const gap = gapHandles().filter((h) => `${h.id}:${h.k}` === onExt).map((h) => ({ h, d: dist(h.at, p) }))[0];
      const pick = [end, gap].filter((x) => x && x.d < reach).sort((x, y) => x!.d - y!.d)[0];
      if (pick) {
        e.stopPropagation();
        e.preventDefault();
        return pick === gap ? dragGap(gap.h.id, gap.h.k, gap.h.dir, p) : dragPoint(end!.h.ends);
      }
    }
    // a selected dimension's value grabbed moves by itself
    const value = !dimMode && !breaking && !detailFrom ? chosen.find((id) => {
      const b = valueBoxes.get(id);
      return b && p[0] >= b[0] - 0.5 && p[0] <= b[2] + 0.5 && p[1] >= b[1] - 0.5 && p[1] <= b[3] + 0.5;
    }) : undefined;
    if (value) {
      e.stopPropagation();
      e.preventDefault();
      return dragValue(value, p);
    }
    // a click on another page of the stack opens it
    const other = stack.find((x) => x.id !== open && p[0] >= x.box[0] && p[0] <= x.box[2] && p[1] >= x.box[1] && p[1] <= x.box[3]);
    if (other && !breaking && !detailFrom && !dimMode) {
      e.stopPropagation();
      e.preventDefault();
      go(other.id);
      host.viewer.framePaper([0, 0, ...paperSize(sheet()!)] as [number, number, number, number]); // centred on it
      return host.refresh();
    }
    // the Break tool: a band dragged across a straight drawing is cut out of it
    if (breaking) {
      e.stopPropagation();
      e.preventDefault();
      const hit = under(p);
      const v = hit?.kind === 'view' && sheet()!.views.find((x) => x.id === hit.id);
      if (!v || !straight(v) || !lastShown.has(v.id)) return host.notify('Break: drag across a straight drawing, along its long side', true);
      return breakDrag(v, p);
    }
    // the Detail tool's second circle
    if (detailFrom) {
      e.stopPropagation();
      e.preventDefault();
      return placeDetail(p);
    }
    // the Dimension tool on, nothing picked yet: a dimension clicked where nothing snaps is selected as without it
    const onDim = dimMode && !dimStep && under(p)?.kind === 'dim' && !(dimMode === 'angle' ? segAt(p) : pointAt(p) ?? roundAt(p));
    if (dimMode && !onDim) {
      e.stopPropagation();
      e.preventDefault();
      dimClick(p);
      host.refresh(); // its hint
      return track(e);
    }
    // a selected label's tip: dragged anywhere (onto the drawing under it)
    const tipOf = chosen.find((id) => labelTips.has(id) && dist(labelTips.get(id)!, p) < PICK.px / pxPerMm());
    if (tipOf) {
      e.stopPropagation();
      e.preventDefault();
      let first = true;
      const move = (m: PointerEvent) => {
        const q = paperAt(m);
        if (q) changeText(tipOf, (t) => ({ ...t, ...tipAt(q) }), !first), (first = false);
      };
      const up = () => (removeEventListener('pointermove', move, { capture: true }), removeEventListener('pointerup', up, { capture: true }));
      addEventListener('pointermove', move, { capture: true });
      addEventListener('pointerup', up, { capture: true });
      return;
    }
    // the selected drawing's blue point: turning it
    const turning = dot && Math.hypot(p[0] - dot[0], p[1] - dot[1]) < DOT_PX / pxPerMm() && sheet()!.views.find((v) => v.id === chosen[0]);
    if (turning) {
      e.stopPropagation();
      e.preventDefault();
      return orbit(e, turning);
    }
    // an edge of the selected drawing's box: dragged, it crops it
    const edge = edgeAt(p);
    if (edge >= 0) {
      e.stopPropagation();
      e.preventDefault();
      document.body.style.cursor = edge % 2 ? 'ns-resize' : 'ew-resize';
      const v = sheet()!.views.find((x) => x.id === chosen[0])!;
      const b = boxes.get(v.id)!;
      const start = v.crop ?? ([b[0] - v.at[0], b[1] - v.at[1], b[2] - v.at[0], b[3] - v.at[1]].map((k) => k / v.scale) as Box);
      let first = true;
      const move = (m: PointerEvent) => {
        const q = paperAt(m);
        if (!q) return;
        const crop = [...start] as Box;
        crop[edge as 0 | 1 | 2 | 3] = +((q[edge % 2] - v.at[edge % 2]) / v.scale).toFixed(3);
        if (crop[2] - crop[0] < 1 || crop[3] - crop[1] < 1) return;
        change((x) => ({ ...x, views: x.views.map((y) => (y.id === v.id ? { ...y, crop } : y)) }), !first);
        first = false;
      };
      const up = () => (removeEventListener('pointermove', move, { capture: true }), removeEventListener('pointerup', up, { capture: true }), (document.body.style.cursor = ''));
      addEventListener('pointermove', move, { capture: true });
      addEventListener('pointerup', up, { capture: true });
      return;
    }
    // Space held: a drawing dragged shows what lies beside (its frame stays; a detail's circle too)
    const panned = host.viewer.navHeld && under(p);
    if (panned && panned.kind === 'view') {
      e.stopPropagation();
      e.preventDefault();
      const v = sheet()!.views.find((x) => x.id === panned.id)!;
      let first = true;
      const move = (m: PointerEvent) => {
        const q = paperAt(m);
        if (!q) return;
        const [dx, dy] = [(q[0] - p[0]) / v.scale, (q[1] - p[1]) / v.scale];
        const moved = (y: SheetView): SheetView => (y.detail ? { ...y, detail: { ...y.detail, c: [+(v.detail!.c[0] - dx).toFixed(3), +(v.detail!.c[1] - dy).toFixed(3)] } } : { ...y, pan: [+((v.pan?.[0] ?? 0) - dx).toFixed(3), +((v.pan?.[1] ?? 0) - dy).toFixed(3)] });
        change((x) => ({ ...x, views: x.views.map((y) => (y.id === v.id ? moved(y) : y)) }), !first);
        first = false;
      };
      const up = () => (removeEventListener('pointermove', move, { capture: true }), removeEventListener('pointerup', up, { capture: true }));
      addEventListener('pointermove', move, { capture: true });
      addEventListener('pointerup', up, { capture: true });
      return;
    }
    const resizing = cornerAt(p);
    const hit: Hit | null = resizing ? { kind: backdropView(chosen[0]) ? 'backdrop' : 'view', id: chosen[0] } : under(p);
    if (!hit) return chosen.length && ((chosen = []), picked());
    e.stopPropagation();
    e.preventDefault();
    // the title block: selected (the page's settings show), dragged anywhere; its values edited by a double click
    if (hit.kind === 'field' || hit.kind === 'block') {
      chosen = [BLOCK];
      picked();
      const s0 = sheet()!;
      const [from, start] = [borderOf(s0).origin, boxes.get(BLOCK)];
      let first = true;
      // snapping to the drawings, the paper's edges and the border as a drawing does
      const move = (m: PointerEvent) => {
        const q = paperAt(m);
        if (!q) return;
        const at = snapped(BLOCK, start, from, [from[0] + q[0] - p[0], from[1] + q[1] - p[1]]);
        change(shifted(s0, [BLOCK], at[0] - from[0], at[1] - from[1]), !first);
        first = false;
      };
      const up = () => (removeEventListener('pointermove', move, { capture: true }), removeEventListener('pointerup', up, { capture: true }), (guides = []), show());
      addEventListener('pointermove', move, { capture: true });
      addEventListener('pointerup', up, { capture: true });
      return;
    }
    // a dimension of a series: the whole series
    // in a group: the whole group (with the Faces and edges key: that one)
    const of = sheet()!.dims.find((x) => x.id === hit.id);
    const chain = of?.chain && !role(e, 'parts') ? sheet()!.dims.filter((x) => x.chain === of.chain).map((x) => x.id) : [hit.id];
    const together = role(e, 'parts') ? undefined : sheet()!.groups?.find((g) => g.includes(hit.id));
    const group = [...new Set([...chain, ...(together ?? [])])];
    if (role(e, 'add') || role(e, 'addOne')) return (chosen = chosen.includes(hit.id) ? chosen.filter((id) => !group.includes(id)) : [...chosen, ...group]), picked();
    const many = chosen.includes(hit.id) && chosen.length > group.length; // a click without a drag selects it alone
    if (!many) (chosen = group), picked();
    const s = sheet()!;
    const v = s.views.find((x) => x.id === hit.id);
    const t = s.texts.find((x) => x.id === hit.id);
    const im = s.images?.find((x) => x.id === hit.id);
    // what moves: the selection (a series' dimensions with it)
    const moving = many ? chosen : group;
    const from: P2 = (v ?? t ?? im)?.at ?? p;
    const start = boxes.get(hit.id);
    let first = true;
    const move = (m: PointerEvent) => {
      const q = paperAt(m);
      if (!q) return;
      const join = !first;
      first = false;
      const bgOf = backdropView(hit.id);
      if (resizing && bgOf && start) {
        // as a rectangle: the corner across stays (Alt: the middle)
        const mid: P2 = [(start[0] + start[2]) / 2, (start[1] + start[3]) / 2];
        const anchor: P2 = m.altKey ? mid : [p[0] < mid[0] ? start[2] : start[0], p[1] < mid[1] ? start[3] : start[1]];
        const corner: P2 = m.altKey ? [2 * mid[0] - q[0], 2 * mid[1] - q[1]] : anchor;
        const box: Box = [Math.min(q[0], corner[0]), Math.min(q[1], corner[1]), Math.max(q[0], corner[0]), Math.max(q[1], corner[1])];
        if (box[2] - box[0] > 1 && box[3] - box[1] > 1) change((s) => ({ ...s, views: s.views.map((x) => (x.id === bgOf ? { ...x, backdrop: ownBackdrop(x, box) } : x)) }), join);
        return;
      }
      if (resizing && v && start) {
        // as a rectangle: the corner across stays (Alt: the middle); almost any scale, Shift: the standard ones
        const anchor: P2 = m.altKey ? v.at : [p[0] < (start[0] + start[2]) / 2 ? start[2] : start[0], p[1] < (start[1] + start[3]) / 2 ? start[3] : start[1]];
        const k0 = dist(q, anchor) / (dist(p, anchor) || 1);
        const scale = m.shiftKey ? nearestScale(v.scale * k0) : +(v.scale * k0).toPrecision(3);
        const k = scale / v.scale;
        const at: P2 = [+(anchor[0] + (v.at[0] - anchor[0]) * k).toFixed(2), +(anchor[1] + (v.at[1] - anchor[1]) * k).toFixed(2)];
        showScale(m, scale);
        change((s) => ({ ...s, views: s.views.map((x) => (x.id === v.id ? { ...x, scale, at } : x)) }), join);
        return;
      }
      // everything selected moves along (one alone snaps in line with the drawings, the paper's edges, the border)
      let [dx, dy] = [q[0] - p[0], q[1] - p[1]];
      if (moving.length === 1) {
        const at = snapped(hit.id, start, from, [from[0] + dx, from[1] + dy]);
        [dx, dy] = [at[0] - from[0], at[1] - from[1]];
      }
      change(shifted(s, moving, dx, dy), join);
    };
    // the view's own handling never sees this press: its letting go and click go nowhere else
    const swallow = (x: Event) => x.stopPropagation();
    if (resizing) document.body.style.cursor = canvas().style.cursor; // the corner's, while dragged
    const up = () => {
      document.body.style.cursor = '';
      removeEventListener('pointermove', move, { capture: true });
      removeEventListener('pointerup', up, { capture: true });
      setTimeout(() => ['pointerup', 'click'].forEach((k) => host.viewer.el.removeEventListener(k, swallow, { capture: true })));
      valueLabel.remove();
      guides = [];
      if (many && first) chosen = [hit.id];
      picked();
    };
    ['pointerup', 'click'].forEach((k) => host.viewer.el.addEventListener(k, swallow, { capture: true }));
    addEventListener('pointermove', move, { capture: true });
    addEventListener('pointerup', up, { capture: true });
  }

  /**
   * Items `moving` of sheet `s` (as it was when they started moving) moved by `dx`, `dy` paper mm: views, texts,
   * pictures, the title block (`BLOCK`); a linear dimension's line further off or nearer, a leader's or arc's end along
   * (one whose drawing moves too goes along with it as it is: moved once more it went astray, as after a paste).
   */
  /** Drawing `v`'s squircle filling paper box `b`, as it keeps it (picture mm from its middle). */
  const ownBackdrop = (v: SheetView, b: Box): [number, number, number, number] => [0, 1, 2, 3].map((k) => +((b[k] - v.at[k % 2]) / v.scale).toFixed(3)) as [number, number, number, number];
  /** The boxes as they were when sheet `s` was (a drag's start), for squircles moved from there. */
  const boxesAt = new WeakMap<Sheet, Map<string, Box>>();
  function shifted(s: Sheet, moving: string[], dx: number, dy: number) {
    const was0 = boxesAt.get(s) ?? boxesAt.set(s, new Map(boxes)).get(s)!;
    const by = (a: P2): P2 => [+(a[0] + dx).toFixed(2), +(a[1] + dy).toFixed(2)];
    const was = <T extends { id: string }>(list: T[] | undefined, id: string) => list?.find((x) => x.id === id);
    return (x: Sheet): Sheet => ({
      ...x,
      ...(moving.includes(BLOCK) ? { blockAt: by(borderOf(s).origin) } : {}),
      ...(moving.includes(SCALE_BAR) && s.scaleBar ? { scaleBar: { at: by(s.scaleBar.at) } } : {}),
      views: x.views.map((y) => {
        if (moving.includes(y.id)) return { ...y, at: by(was(s.views, y.id)!.at) };
        const b = moving.includes(backdropId(y.id)) && was0.get(backdropId(y.id));
        return b ? { ...y, backdrop: ownBackdrop(y, [b[0] + dx, b[1] + dy, b[2] + dx, b[3] + dy]) } : y;
      }),
      texts: x.texts.map((y) => (moving.includes(y.id) ? { ...y, at: by(was(s.texts, y.id)!.at) } : y)),
      ...(x.images ? { images: x.images.map((y) => (moving.includes(y.id) ? { ...y, at: by(was(s.images, y.id)!.at) } : y)) } : {}),
      dims: x.dims.map((y) => {
        const o = moving.includes(y.id) && was(s.dims, y.id);
        if (!o || moving.includes(o.view)) return y;
        if (o.kind !== 'linear') return { ...y, at: by(o.at) };
        const g = geometry.get(o.view);
        if (!g) return y;
        const [a, b] = [g.map(o.pts[0]), g.map(o.pts[1])];
        const e = o.pts3 && slantOf(g.axes, o.pts3, a, b, o.slant);
        const u: P2 = [(b[0] - a[0]) / (dist(a, b) || 1), (b[1] - a[1]) / (dist(a, b) || 1)];
        return { ...y, offset: +(o.offset + (e ? along([dx, dy], e, u) : dot2([dx, dy], across(o.dir, a, b)))).toFixed(2) };
      }),
    });
  }

  /** A double click: a text or title block value edited in place; on empty paper a new text there. */
  function twice(e: MouseEvent) {
    if (!open || host.viewer.activeTool || !(e.target instanceof HTMLCanvasElement)) return;
    const p = paperAt(e);
    if (!p) return;
    const hit = under(p);
    if (dimMode || hit?.kind === 'view' || hit?.kind === 'block') return;
    e.stopPropagation();
    if (hit?.kind === 'dim') return editDim(hit.id);
    if (hit?.kind === 'field') return editField(hit.id);
    if (hit) return editText(hit.id);
    newText(p);
  }

  /** A new text at paper point `p`, typed in place (left empty it goes). */
  /**
   * A label's text beside its elbow (paper mm), away from its tip: on the line through the elbow, 2 mm clear of it,
   * left-aligned to its right, right-aligned to its left.
   */
  function besideElbow(elbow: P2, tip: P2): Pick<SheetText, 'at' | 'elbow' | 'align'> {
    const left = tip[0] > elbow[0];
    const at: P2 = [+(elbow[0] + (left ? -2 : 2)).toFixed(2), +(elbow[1] + 1).toFixed(2)];
    return { at, elbow: [+(elbow[0] - at[0]).toFixed(2), +(elbow[1] - at[1]).toFixed(2)], align: left ? 'right' : 'left' };
  }

  function newText(p: P2, tip?: P2, elbow?: P2) {
    const t: SheetText = { ...PLAIN_TEXT, id: newId(), at: [+p[0].toFixed(1), +p[1].toFixed(1)], text: '', ...(tip ? tipAt(tip) : {}), ...(tip && elbow ? besideElbow(elbow, tip) : {}) };
    change((s) => ({ ...s, texts: [...s.texts, t] }));
    editText(t.id);
  }

  /** A field over text `t` on the paper (at its first line), typing `value`: Enter (or leaving it) hands `done` what was typed, Esc what it was; `rich`: parts of it in looks of their own. */
  function editOnPaper(t: SheetText, value: string, done: (text: string) => void, turn = 0, rich = false) {
    const [x, y] = screenOf(t);
    const doc = host.doc();
    return editInPlace(x, y, t.size * pxPerMm(), t, value, (text) => (done(text), show()), turn, rich, { variables: () => textVariables(doc, sheet()!), params: () => Object.keys(doc.params) });
  }
  /** Where text `t` is anchored on screen (its first line's baseline at its start, end or middle as aligned, px). */
  const screenOf = (t: SheetText): P2 => {
    const r = host.viewer.el.getBoundingClientRect();
    const [sx, sy] = host.viewer.toScreen(new Vector3(t.at[0], t.at[1], 0));
    return [r.left + sx, r.top + sy];
  };

  /** Where each dimension's value starts on the open page (its first line's baseline), and each label's arrow tip, as last drawn. */
  let values = new Map<string, { at: P2; turn: number }>();
  /** The open page's dimensions' values: where each lies (paper mm), to grab one by itself (see `dragValue`). */
  const valueBoxes = new Map<string, Box>();
  /** One label selected: its elbow, a handle (moved: its text goes beside it again, see `besideElbow`). */
  function elbowHandle(): P2[] {
    const t = chosen.length === 1 ? sheet()?.texts.find((x) => x.id === chosen[0] && x.elbow) : undefined;
    return t ? [[t.at[0] + t.elbow![0], t.at[1] + t.elbow![1]]] : [];
  }
  /** The selected label's elbow dragged: its text beside the new elbow, one undo step; with the Constrain key its leader turned to the angle step. */
  function dragElbow(id: string) {
    const tip = labelTips.get(id);
    if (!tip) return;
    let first = true;
    const move = (e: PointerEvent) => {
      let p = paperAt(e);
      if (!p) return;
      if (role(e, 'constrain')) {
        const step = (SketchTool.angleStep * Math.PI) / 180;
        const a = Math.round(Math.atan2(p[1] - tip[1], p[0] - tip[0]) / step) * step;
        const r = dist(p, tip);
        p = [tip[0] + r * Math.cos(a), tip[1] + r * Math.sin(a)];
      }
      change((x) => ({ ...x, texts: x.texts.map((t) => (t.id === id ? { ...t, ...besideElbow([+p[0].toFixed(2), +p[1].toFixed(2)], tip) } : t)) }), !first);
      first = false;
    };
    const up = () => (removeEventListener('pointermove', move, { capture: true }), removeEventListener('pointerup', up, { capture: true }));
    addEventListener('pointermove', move, { capture: true });
    addEventListener('pointerup', up, { capture: true });
  }
  /** The selected linear dimension's extension line under the pointer ("id:k", see `gapHandles`): its start's handle shows. */
  let onExt: string | null = null;
  const extUnder = (p: P2): string | null => {
    const h = gapHandles().find((x) => {
      const [a, b] = dimLines.get(x.id)![x.k];
      return segDist(p, a, b) < PICK.px / pxPerMm();
    });
    return h ? `${h.id}:${h.k}` : null;
  };
  /** The points the selected linear dimensions measure from, each a handle; a point two of a chain share: one for both. */
  function pointHandles(): { at: P2; ends: { id: string; k: 0 | 1 }[] }[] {
    const out: { at: P2; ends: { id: string; k: 0 | 1 }[] }[] = [];
    for (const d of sheet()?.dims ?? []) {
      const g = d.kind === 'linear' && chosen.includes(d.id) ? geometry.get(d.view) : undefined;
      if (!g) continue;
      endsOf(d, g).forEach((at, k) => {
        const end = { id: d.id, k: k as 0 | 1 };
        const same = out.find((h) => dist(h.at, at) < 1e-6);
        if (same) same.ends.push(end);
        else out.push({ at, ends: [end] });
      });
    }
    return out;
  }
  /**
   * The dimensions' points `ends` dragged, live: each where the Dimension tool would pick one (a point, on a line, free on a straight drawing), one
   * undo step; a horizontal or vertical one's line stays where it is, a gap moved stays as it is.
   */
  function dragPoint(ends: { id: string; k: 0 | 1 }[]) {
    const s0 = sheet()!;
    const view = s0.dims.find((d) => d.id === ends[0].id)!.view;
    const g = geometry.get(view)!;
    let first = true;
    const move = (e: PointerEvent) => {
      const p = paperAt(e);
      const hit = p && dimPointAt(p, view); // as the tool picks: a point, else on a line, else free on a straight drawing
      if (!hit) return;
      const at3 = g.straight ? undefined : g.corners.find((c) => dist(c.p, hit.pt) < 1e-6)?.at;
      const moved = (d: Dimension): Dimension => {
        const mine = ends.filter((x) => x.id === d.id);
        if (!mine.length) return d;
        const pts = d.pts.map((q, k) => (mine.some((x) => x.k === k) ? hit.pt : q)) as P2[];
        if (dist(pts[0], pts[1]) < 1e-6) return d; // its two points one: as it was
        const pts3 = d.pts3?.map((q, k) => (mine.some((x) => x.k === k) ? at3 : q));
        const { pts3: _, slant: __, ...rest } = d;
        const next: Dimension = { ...rest, pts, ...(pts3?.every(Boolean) ? { pts3: pts3 as V3[], ...(d.slant ? { slant: d.slant } : {}) } : {}) };
        if (d.dir === 'aligned') return next;
        const n = across(d.dir, [0, 0], [0, 0]);
        const [a0, a1] = [endsOf(d, g)[0], endsOf(next, g)[0]];
        return { ...next, offset: +(d.offset + (a0[0] - a1[0]) * n[0] + (a0[1] - a1[1]) * n[1]).toFixed(2) };
      };
      change((x) => ({ ...x, dims: x.dims.map((d) => moved(s0.dims.find((o) => o.id === d.id) ?? d)) }), !first);
      first = false;
    };
    const up = () => (removeEventListener('pointermove', move, { capture: true }), removeEventListener('pointerup', up, { capture: true }));
    addEventListener('pointermove', move, { capture: true });
    addEventListener('pointerup', up, { capture: true });
  }
  /** The selected linear dimensions' extension lines' starts, each a handle (`k`: which, `dir`: along it, away from its point). */
  function gapHandles(): { id: string; k: 0 | 1; at: P2; dir: P2 }[] {
    const linear = new Set(sheet()?.dims.filter((x) => x.kind === 'linear').map((x) => x.id));
    return chosen.flatMap((id) => {
      const ext = linear.has(id) ? dimLines.get(id) : undefined;
      if (!ext || ext.length < 3) return [];
      return ([0, 1] as const).map((k) => {
        const [a, b] = ext[k];
        const l = dist(a, b) || 1;
        return { id, k, at: a, dir: [(b[0] - a[0]) / l, (b[1] - a[1]) / l] as P2 };
      });
    });
  }
  /** Dimension `id`'s extension line `k` started further from or nearer its point, dragged along it from `from`: its `gaps`, one undo step; near its usual start it snaps back there. */
  function dragGap(id: string, k: 0 | 1, dir: P2, from: P2) {
    const start = sheet()?.dims.find((d) => d.id === id)?.gaps ?? [0, 0];
    let first = true;
    const move = (e: PointerEvent) => {
      const p = paperAt(e);
      if (!p) return;
      const gaps = [...start] as [number, number];
      const g = start[k] + (p[0] - from[0]) * dir[0] + (p[1] - from[1]) * dir[1];
      gaps[k] = Math.abs(g) < PICK.snap / pxPerMm() ? 0 : +g.toFixed(2);
      change((x) => ({ ...x, dims: x.dims.map((d) => (d.id === id ? { ...d, gaps } : d)) }), !first);
      first = false;
    };
    const up = () => (removeEventListener('pointermove', move, { capture: true }), removeEventListener('pointerup', up, { capture: true }));
    addEventListener('pointermove', move, { capture: true });
    addEventListener('pointerup', up, { capture: true });
  }
  /** The selected dimensions' values' own places (where each is drawn unmoved), snap points. */
  function valueHome(): P2[] {
    return (sheet()?.dims ?? []).flatMap((d) => {
      const b = chosen.includes(d.id) && (d.kind === 'linear' || d.kind === 'angle') && valueBoxes.get(d.id);
      if (!b) return [];
      const [sx, sy] = d.textShift ?? [0, 0];
      return [[(b[0] + b[2]) / 2 - sx, (b[1] + b[3]) / 2 - sy] as P2];
    });
  }
  /**
   * A selected dimension's value dragged by itself from `from` (paper mm): its `textShift`, one undo step; near its own
   * place it snaps back there, near the line its own place's baseline runs along onto that line (a guide shows it).
   */
  function dragValue(id: string, from: P2) {
    const d0 = sheet()?.dims.find((d) => d.id === id);
    // a diameter or radius: as a label's text, its elbow moves along (the value stays beside it)
    if (d0 && d0.kind !== 'linear' && d0.kind !== 'angle') {
      let first = true;
      const move = (e: PointerEvent) => {
        const p = paperAt(e);
        if (!p) return;
        const at: [number, number] = [+(d0.at[0] + p[0] - from[0]).toFixed(2), +(d0.at[1] + p[1] - from[1]).toFixed(2)];
        change((x) => ({ ...x, dims: x.dims.map((d) => (d.id === id ? { ...d, at } : d)) }), !first);
        first = false;
      };
      const up = () => (removeEventListener('pointermove', move, { capture: true }), removeEventListener('pointerup', up, { capture: true }));
      addEventListener('pointermove', move, { capture: true });
      addEventListener('pointerup', up, { capture: true });
      return;
    }
    const start = d0?.textShift ?? [0, 0];
    const value = values.get(id);
    const [ux, uy] = value ? [Math.cos((value.turn * Math.PI) / 180), Math.sin((value.turn * Math.PI) / 180)] : [1, 0];
    const base: P2 = value ? [value.at[0] - start[0], value.at[1] - start[1]] : [0, 0]; // its own place's baseline start
    let first = true;
    const move = (e: PointerEvent) => {
      const p = paperAt(e);
      if (!p) return;
      const tol = PICK.snap / pxPerMm();
      let shift: P2 = [start[0] + p[0] - from[0], start[1] + p[1] - from[1]];
      const along = shift[0] * ux + shift[1] * uy;
      const onLine = Math.abs(-shift[0] * uy + shift[1] * ux) < tol;
      if (onLine) shift = [along * ux, along * uy];
      const home = Math.hypot(...shift) < tol;
      shift = [+shift[0].toFixed(2), +shift[1].toFixed(2)];
      const [a, b] = [Math.min(0, along) - 10, Math.max(0, along) + 10];
      guides = onLine && !home && value ? [[[base[0] + a * ux, base[1] + a * uy], [base[0] + b * ux, base[1] + b * uy]]] : [];
      change((x) => ({ ...x, dims: x.dims.map((d) => (d.id !== id ? d : home ? (({ textShift: _, ...rest }) => rest)(d) : { ...d, textShift: shift })) }), !first);
      first = false;
    };
    const up = () => (removeEventListener('pointermove', move, { capture: true }), removeEventListener('pointerup', up, { capture: true }), (guides = []), show());
    addEventListener('pointermove', move, { capture: true });
    addEventListener('pointerup', up, { capture: true });
  }
  /** Each dimension's and section line's lines on the open page, as last drawn (selected: orange). */
  let dimLines = new Map<string, P2[][]>();
  let labelTips = new Map<string, P2>();
  /** A label's tip at paper point `p`: on the drawing under it or within picking reach of it (picture mm, it moves with it), else on the paper. */
  const tipAt = (p: P2): Pick<SheetText, 'leader' | 'on'> => {
    const s = sheet();
    const r = PICK.px / pxPerMm(); // its outline's corners and edges count (they are the box's edges)
    const v = s && [...s.views].reverse().find((x) => {
      const b = boxes.get(x.id);
      return b && lastShown.has(x.id) && p[0] >= b[0] - r && p[0] <= b[2] + r && p[1] >= b[1] - r && p[1] <= b[3] + r;
    });
    if (!v) return { leader: [+p[0].toFixed(2), +p[1].toFixed(2)], on: undefined };
    const mid = middleOf(v, lastShown.get(v.id)!);
    return { leader: [+(mid[0] + (p[0] - v.at[0]) / v.scale).toFixed(3), +(mid[1] + (p[1] - v.at[1]) / v.scale).toFixed(3)], on: v.id };
  };
  /**
   * Dimension `id`'s text edited on the paper: {value} is the measurement (see `dimLabel`); left empty, or typed as it
   * was made, it goes back to the plain measurement.
   */
  function editDim(id: string) {
    const d = sheet()?.dims.find((x) => x.id === id);
    const value = values.get(id);
    if (!d || !value) return;
    // as it shows now: a thread its size
    const g = geometry.get(d.view);
    const thread = g && threadOf(d, radiusNow(d, g), () => host.threadsOf(sheet()!.views.find((v) => v.id === d.view)!));
    const plain = thread ? thread.size : d.kind === 'linear' ? '{value}' : d.kind === 'diameter' ? 'Ø{value}' : d.kind === 'radius' ? 'R{value}' : '{value}°';
    editOnPaper({ ...DIM_LOOK, align: 'left', id: '', at: value.at, text: '' }, d.text ?? plain, (text) => {
      const own = text.trim() && text !== plain ? text : undefined;
      if (own !== d.text) change((s) => ({ ...s, dims: s.dims.map((x) => (x.id === id ? { ...x, text: own } : x)) }));
    }, value.turn);
  }

  /** The text typed in place now (its id; its look in the floating panel), its field (to follow its look); null: none. */
  let typing: { id: string; field: ReturnType<typeof editInPlace> } | null = null;
  /** Text `id` edited on the paper, its look in the floating panel meanwhile; left empty it goes. */
  function editText(id: string) {
    const t = sheet()?.texts.find((x) => x.id === id);
    if (!t) return;
    chosen = [id];
    const field = editOnPaper(t, t.text, (text) => {
      typing = null;
      const now = sheet()?.texts.find((x) => x.id === id);
      if (!now) return host.refresh();
      if (!plain(text).trim()) change((s) => ({ ...s, texts: s.texts.filter((x) => x.id !== id) }), !t.text);
      else if (text !== now.text) changeText(id, (x) => ({ ...x, text }));
      else host.refresh();
    }, 0, true);
    typing = { id, field };
    picked();
  }

  /** The value of title block text `id`'s (first) variable edited on the paper. */
  function editField(id: string) {
    const s = sheet()!;
    const t = borderOf(s).texts.find((x) => x.id === id)!;
    const key = variables([t])[0];
    // on the pages after it too, where they had the same value
    editOnPaper(t, fieldOf(s, key), (text) => text !== fieldOf(s, key) && host.commit({ ...host.doc(), sheets: withValueOnward(sheets(), [s.id], key, text) }));
  }

  /** Shift pressed or let go with the Dimension tool: its preview slanted or not at once. */
  function shift(e: KeyboardEvent) {
    if (e.key === 'Shift' && !e.repeat && dimMode && lastMove) track(new PointerEvent('pointermove', { clientX: lastMove.clientX, clientY: lastMove.clientY, shiftKey: e.type === 'keydown' }));
  }

  /** Delete removes the selected views and texts; Deselect (Esc) lets go of them. */
  function keys(e: KeyboardEvent) {
    if (breaking && pressed(e, 'cancel')) return e.stopPropagation(), (breaking = false), (preview = []), picked();
    if (detailFrom && pressed(e, 'cancel')) return e.stopPropagation(), (detailFrom = null), (preview = []), picked();
    if (dimMode && !(e.target as HTMLElement).closest('input, textarea, select, [contenteditable]')) {
      // Alt: the next mode, Shift + Alt the one before (as the drawing tools)
      if (e.key === 'Alt' && !e.repeat) return e.preventDefault(), dimSwitch(e.shiftKey ? -1 : 1);
      // Esc: the picks go, else the tool; Tab: Ø ↔ R, or along the points ↔ level
      if (pressed(e, 'cancel')) return e.stopPropagation(), dimReset(!dimStep), picked();
      if (pressed(e, 'otherSide') && dimStep?.kind === 'round') return e.stopPropagation(), e.preventDefault(), (flip = !flip), host.refresh();
      // between model corners (a turned or angled drawing): its extension lines along the next model axis, another plane
      if (pressed(e, 'otherSide') && dimStep?.kind === 'ab') return e.stopPropagation(), e.preventDefault(), slantPick++, lastMove && track(lastMove), host.refresh();
    }
    // a slider or switch left focused (a section dragged) types nothing: the keys still go to the page; a field with
    // rich text (contenteditable) types
    if (!open || !chosen.length || (e.target as HTMLElement).closest('input:not([type=range], [type=checkbox]), textarea, select, [contenteditable]')) return;
    if (pressed(e, 'deselect')) return e.stopPropagation(), (chosen = []), picked();
    if (pressed(e, 'ungroup') || pressed(e, 'group')) return e.stopPropagation(), e.preventDefault(), group(pressed(e, 'ungroup'));
    // V: the selected drawings hidden on the page, or shown again
    if (pressed(e, 'toggleVisible') && s0().views.some((v) => chosen.includes(v.id))) return e.stopPropagation(), e.preventDefault(), hideViews(chosen, !s0().views.find((v) => chosen.includes(v.id))!.hidden);
    // ⌘C / ⌘X: into the clipboard by the copy event that follows (see `takeCopy`)
    if (pressed(e, 'copy') || pressed(e, 'cut')) return e.stopPropagation(), takeCopy(pressed(e, 'cut'));
    if (!pressed(e, 'delete')) return;
    e.stopPropagation();
    e.preventDefault();
    removeViews(chosen);
  }

  /** Drawings `ids` (on any page) hidden (`hide`), or shown again. */
  function hideViews(ids: string[], hide: boolean) {
    const doc = host.doc();
    host.commit({ ...doc, sheets: (doc.sheets ?? []).map((x) => (x.views.some((v) => ids.includes(v.id)) ? { ...x, views: x.views.map((v) => (ids.includes(v.id) ? { ...v, hidden: hide || undefined } : v)) } : x)) });
  }
  const s0 = () => sheet()!;

  /** What ⌘C or ⌘X took on a page, for the copy event (see `PAGE_CLIP`); '' none waiting. */
  let pageClip = '';
  /**
   * What is selected on the page taken for the clipboard (a drawing with its dimensions and the section lines on it;
   * the groups among them); `cut`: deleted too.
   */
  function takeCopy(cut: boolean) {
    const s = sheet();
    if (!s) return;
    const ids = new Set(chosen);
    const pick = <T extends { id: string }>(list: T[] | undefined, also: (x: T) => boolean = () => false) => (list ?? []).filter((x) => ids.has(x.id) || also(x));
    const views = pick(s.views);
    const has = (id: string) => views.some((v) => v.id === id);
    const items: PageClip = { from: s.id, views, texts: pick(s.texts), dims: pick(s.dims, (d) => has(d.view)), images: pick(s.images), marks: pick(s.marks, (m) => has(m.on)), groups: (s.groups ?? []).filter((g) => g.every((id) => ids.has(id))) };
    pageClip = JSON.stringify(items);
    if (cut) removeViews([...chosen]);
  }
  /** The copy event: what ⌘C / ⌘X took on the page into the clipboard (as `PAGE_CLIP`; its texts' words as plain text). */
  function clipboard(e: ClipboardEvent) {
    if (!pageClip) return;
    e.clipboardData?.setData(PAGE_CLIP, pageClip);
    e.clipboardData?.setData('text/plain', (JSON.parse(pageClip) as PageClip).texts.map((t) => plain(t.text)).join('\n'));
    e.preventDefault();
    e.stopImmediatePropagation();
    pageClip = '';
  }
  /**
   * Items copied on a page (`PAGE_CLIP`) pasted onto the open one as new ones, selected: 10 mm aside while what they
   * were copied from is still there (after ⌘X: where they were); what they point at among them pointing at the copies.
   */
  function pasteItems(c: PageClip) {
    const s = sheet();
    if (!s) return;
    const ids = new Map<string, string>([...c.views, ...c.texts, ...c.dims, ...c.images, ...c.marks].map((x) => [x.id, newId()]));
    const still = [...s.views, ...s.texts, ...s.dims, ...(s.images ?? [])].some((x) => ids.has(x.id));
    const by = (a: P2): P2 => (still ? [+(a[0] + 10).toFixed(2), +(a[1] - 10).toFixed(2)] : a);
    const to = (id: string) => ids.get(id) ?? id;
    const there = new Set([...s.views.map((v) => v.id), ...c.views.map((v) => v.id)]);
    const chains = new Map<string, string>();
    const views = c.views.map((v) => ({ ...v, id: to(v.id), at: by(v.at), ...(v.detail ? { detail: { ...v.detail, of: to(v.detail.of) } } : {}) }));
    const texts = c.texts.map((t) => ({ ...t, id: to(t.id), at: by(t.at), ...(t.on ? { on: to(t.on) } : {}), ...(t.leader && !t.on ? { leader: by(t.leader) } : {}) }));
    const dims = c.dims.filter((d) => there.has(d.view)).map((d) => ({ ...d, id: to(d.id), view: to(d.view), ...(d.chain ? { chain: chains.get(d.chain) ?? (chains.set(d.chain, newId()), chains.get(d.chain)!) } : {}) }));
    const images = c.images.map((im) => ({ ...im, id: to(im.id), at: by(im.at) }));
    const marks = c.marks.filter((m) => there.has(m.on) && there.has(m.of)).map((m) => ({ ...m, id: to(m.id), on: to(m.on), of: to(m.of) }));
    const groups = c.groups.map((g) => g.map(to));
    change((x) => ({ ...x, views: [...x.views, ...views], texts: [...x.texts, ...texts], dims: [...x.dims, ...dims], ...(images.length ? { images: [...(x.images ?? []), ...images] } : {}), ...(marks.length ? { marks: [...(x.marks ?? []), ...marks] } : {}), ...(groups.length ? { groups: [...(x.groups ?? []), ...groups] } : {}) }));
    chosen = [...views, ...texts, ...dims, ...images, ...marks].map((x) => x.id);
    picked();
  }

  /** What is selected on the page grouped (the groups it holds part of joined in), or (`apart`) its groups undone. */
  function group(apart = false) {
    const s = sheet();
    if (!s || s.block) return;
    const holds = (g: string[]) => g.some((id) => chosen.includes(id));
    if (apart) {
      if (!s.groups?.some(holds)) return host.notify('Ungroup: select a group on the page', true);
      return change((x) => ({ ...x, groups: (x.groups ?? []).filter((g) => !holds(g)) }));
    }
    const ids = [...new Set([...chosen, ...(s.groups ?? []).filter(holds).flat()])].filter((id) => id !== BLOCK);
    if (ids.length < 2) return host.notify('Group: select two or more things on the page', true);
    change((x) => ({ ...x, groups: [...(x.groups ?? []).filter((g) => !holds(g)), ids] }));
    host.notify(`Grouped ${ids.length}: a click selects them all (with the Faces and edges key: one)`);
  }

  /** Views and texts `ids` of the open sheet deleted. */
  function removeViews(ids: string[]) {
    chosen = chosen.filter((id) => !ids.includes(id));
    change((s) => ({ ...s, views: s.views.filter((v) => !ids.includes(v.id)).map((v) => (ids.includes(backdropId(v.id)) ? { ...v, backdrop: false as const } : v)), ...(s.marks ? { marks: s.marks.filter((m) => ![m.id, m.of, m.on].some((id) => ids.includes(id))) } : {}), ...(s.groups ? { groups: s.groups.map((g) => g.filter((id) => !ids.includes(id))).filter((g) => g.length > 1) } : {}), ...(ids.includes(SCALE_BAR) ? { scaleBar: undefined } : {}), texts: s.texts.filter((t) => !ids.includes(t.id)), dims: s.dims.filter((d) => !ids.includes(d.id) && !ids.includes(d.view)), ...(s.images ? { images: s.images.filter((im) => !ids.includes(im.id)) } : {}) }));
  }

  /** Every shown sheet, once all their views are worked out: one PDF, or an SVG or DXF each (several in a ZIP). */
  async function exportAs(format: 'pdf' | 'svg' | 'dxf') {
    const all = sheets();
    const of = all.filter((s) => !s.hidden);
    if (!of.length) return host.notify('Export: all pages are hidden', true);
    await host.allowFolder();
    for (let tries = 0; tries < 600; tries++) {
      const laid = of.map((s) => pageOf(s, all));
      const pages = laid.map((l) => l.page);
      if (laid.every((l) => !l.waiting)) {
        const count = `${of.length} page${of.length === 1 ? '' : 's'}`;
        // the design's fonts the texts use
        const used = [...(host.doc().fonts ?? []), ...(shippedFont() ? [shippedFont()!] : [])].filter((font) => pages.some((p) => p.texts.some((t) => t.font === font.id)));
        if (format === 'pdf') {
          // the pictures' pixels, each once; the fonts' files
          const srcs = [...new Set(pages.flatMap((p) => p.images.map((im) => im.src)))];
          const pixels = new Map(await Promise.all(srcs.map(async (src) => [src, await pixelsOf(src)] as const)));
          const fonts = new Map(used.map((font) => [font.id, { name: font.name, data: fromBase64(font.data), format: font.format }] as const));
          // letters the built-in fonts lack: a font of this computer that has them stands in
          const lacking = [...new Set(pages.flatMap((p) => p.texts.filter((t) => !fonts.has(t.font)).flatMap((t) => [...t.text].filter((ch) => winAnsi(ch) === undefined))))];
          const fallback = lacking.length ? await fallbackFont(lacking) : null;
          const where = await host.keep(new Blob([pagesPdf(pages, pixels, fonts, fallback ?? undefined)], { type: 'application/pdf' }), `${host.name()}.pdf`);
          if (lacking.length && !fallback) return host.notify(`Saved to ${where}: exported ${count} as one PDF; ${lacking.slice(0, 5).join(' ')} became ? (no font of this computer could be read for them: add one to the design for these texts)`, true);
          return host.notify(`Saved to ${where}: exported ${count} as one PDF${fallback ? `; ${fallback.name} stands in for ${lacking.slice(0, 5).join(' ')}${lacking.length > 5 ? ' …' : ''}` : ''}`);
        }
        const faces = new Map(used.map((font) => [font.id, font]));
        const files = pages.map((p, k) => ({ name: `${host.name()} ${of[k].name}.${format}`, text: format === 'svg' ? pageSvg(p, faces) : pageDxf(p) }));
        const where =
          files.length === 1
            ? await host.keep(new Blob([files[0].text], { type: format === 'svg' ? 'image/svg+xml' : 'application/dxf' }), files[0].name)
            : await host.keep(new Blob([zipSync(Object.fromEntries(files.map((f) => [f.name, strToU8(f.text)])))], { type: 'application/zip' }), `${host.name()}_${format}.zip`);
        return host.notify(`Saved to ${where}: exported ${count} as ${files.length === 1 ? `one ${format.toUpperCase()}` : `${format.toUpperCase()} files in a ZIP`}`);
      }
      await new Promise((r) => setTimeout(r, 100));
    }
    host.notify('Export: the views are still being worked out, try again in a moment', true);
  }

  /** Opens sheet `id`. */
  function go(id: string) {
    const s = sheets().find((x) => x.id === id);
    if (!s) return;
    const first = !open; // from the model or from no pages: the camera onto the paper
    const other = open !== id;
    active = true;
    open = last = id;
    chosen = [];
    pages = [id];
    dimReset();
    empty.remove();
    if (!listening) {
      listening = true;
      host.viewer.el.addEventListener('pointerdown', press, { capture: true });
      host.viewer.el.addEventListener('dblclick', twice, { capture: true });
      host.viewer.el.addEventListener('pointermove', track);
      host.viewer.el.addEventListener('dragover', over);
      host.viewer.el.addEventListener('drop', drop);
      addEventListener('keydown', keys, { capture: true });
      for (const k of ['copy', 'cut'] as const) addEventListener(k, clipboard, { capture: true });
      for (const k of ['keydown', 'keyup'] as const) addEventListener(k, shift);
    }
    if (first) host.enter(paperSize(s));
    else if (other) host.opened();
    show();
  }

  /** Objects dragged from the Objects tab (their ids as JSON text) over the open page: they may be dropped; files too (pictures for its title block). */
  const objectsIn = (e: DragEvent) => open && e.dataTransfer?.types.includes('text/plain') && !e.dataTransfer.types.includes('Files');
  const filesIn = (e: DragEvent) => open && e.dataTransfer?.types.includes('Files');
  function over(e: DragEvent) {
    if (objectsIn(e) || filesIn(e)) e.preventDefault();
  }
  /**
   * Dropped onto the open page: objects get their own front, top, side and angled views, their middle where they land,
   * selected; picture files go onto the page where they land (a title block's own page: into the block), selected.
   */
  function drop(e: DragEvent) {
    if (!objectsIn(e) && !filesIn(e)) return;
    if (filesIn(e) && ![...e.dataTransfer!.files].every(isPicture)) return; // not only pictures (a design, a model): the app's drop opens or imports them
    e.preventDefault();
    e.stopPropagation(); // not the app's drop (it opens files)
    const s = sheet()!;
    const p = paperAt(e);
    if (filesIn(e)) {
      if (!p) return;
      // 15 mm high in a title block (at most its height less 2), 40 mm on a page
      const high = s.block ? Math.min(15, paperSize(s)[1] - 2) : 40;
      void picturesFrom([...e.dataTransfer!.files], high, [+p[0].toFixed(1), +p[1].toFixed(1)], host.notify).then((added) => {
        if (!added.length) return;
        changeSheet(s.id, (x) => ({ ...x, images: [...(x.images ?? []), ...added] }));
        chosen = added.map((im) => im.id);
        picked();
      });
      return;
    }
    const ids = JSON.parse(e.dataTransfer!.getData('text/plain')) as string[];
    const views = p && host.viewsFor(ids, s);
    if (!views) return host.notify('Nothing to draw of what was dropped', true);
    const mid = [0, 1].map((k) => views.reduce((n, v) => n + v.at[k], 0) / views.length);
    const placed = views.map((v) => ({ ...v, at: [+(v.at[0] + p[0] - mid[0]).toFixed(2), +(v.at[1] + p[1] - mid[1]).toFixed(2)] as P2 }));
    chosen = placed.map((v) => v.id);
    change((x) => ({ ...x, views: [...x.views, ...placed] }));
    autoDims(chosen);
  }

  /** A new sheet of the selection (`all`: of all shown objects), opened. */
  function add(all = false) {
    const id = host.newSheet(all);
    if (!id) return;
    autoDims(sheets().find((s) => s.id === id)!.views.map((v) => v.id));
    go(id);
    host.refresh();
  }

  /** A new empty page, opened. */
  function addEmpty() {
    go(host.emptySheet());
    host.refresh();
  }

  /** Drawing mode without pages: the model hidden, `empty` over the view. */
  function noPages() {
    active = true;
    open = null;
    [chosen, pages] = [[], []];
    host.enter([420, 297]);
    host.viewer.setPaper(null, null);
    host.viewer.el.append(empty);
    host.refresh();
  }

  /**
   * Title block `id` edited on a page of its own (`blockPage`): its lines become sketches there (a preset's: once, the
   * design's copy then), so every drawing tool, the Text tool and dropped pictures work on it; the page it was opened
   * from comes back with the ✓.
   */
  function editBlock(id: string) {
    const doc = host.doc();
    const b = titleBlockOf(doc, id);
    if (b.lines.length) {
      const shapes = b.lines.map(([a, c]) => ({ id: newId(), kind: 'line' as const, pts: [[...a], [...c]] as [number, number][] }));
      const sketch = { id: newId(), name: b.name, group: null, plane: { kind: 'sheet' as const, sheet: id }, shapes, groups: [], visible: true };
      host.commit({ ...withBlock(doc, { ...b, lines: [] }), sketches: [...doc.sketches, sketch] });
    }
    editing = { block: id, from: open };
    open = id;
    chosen = [];
    dimReset(true);
    host.enter(b.size);
    show();
    host.refresh();
  }
  /** Back from a title block's own page to the page it was opened from. */
  function leaveBlock() {
    // the block edited: the one new pages get from now on
    if (editing) host.rememberBlock(editing.block);
    const from = editing?.from;
    editing = null;
    open = null;
    if (from && sheets().some((s) => s.id === from)) go(from);
    else close();
    host.refresh();
  }

  function close() {
    if (!active) return;
    editing = null;
    active = false;
    open = null;
    chosen = [];
    empty.remove();
    dimReset(true);
    listening = false;
    host.viewer.el.removeEventListener('pointerdown', press, { capture: true });
    host.viewer.el.removeEventListener('dblclick', twice, { capture: true });
    host.viewer.el.removeEventListener('pointermove', track);
    host.viewer.el.removeEventListener('dragover', over);
    host.viewer.el.removeEventListener('drop', drop);
    removeEventListener('keydown', keys, { capture: true });
    for (const k of ['copy', 'cut'] as const) removeEventListener(k, clipboard, { capture: true });
    for (const k of ['keydown', 'keyup'] as const) removeEventListener(k, shift);
    host.viewer.setPaper(null, null);
    host.leave();
  }

  return {
    cycle,
    /** Drawings saved with a file opened (see `SavedDrawing`), taken where what they show is the same still. */
    useSaved(list: SavedDrawing[]) {
      saved = new Map(list.map((d) => [d.key, d.drawing]));
    },
    /** The pages' drawings worked out as they show now, to save with the file. */
    savedDrawings(): SavedDrawing[] {
      const out = new Map<string, ViewDrawing>();
      for (const v of sheets().flatMap((s) => s.views)) {
        const key = !v.locked && host.project(v)?.key;
        const d = key && lines.get(key);
        if (d && !(d instanceof Promise)) out.set(hash(key), d);
      }
      return [...out].map(([key, drawing]) => ({ key, drawing }));
    },
    /** What can be done on the paper, for the hint bar (the Dimension tool on: what it does next). */
    get hint() {
      if (dimMode) {
        const st = dimStep;
        const mode = { linear: 'Dimension', chain: 'Chain dimensions', cumulative: 'Cumulative dimensions', angle: 'Angle' }[dimMode];
        if (dimMode === 'angle') return `${mode}: ${!st ? 'click a straight line of a straight drawing' : st.kind === 'line' ? 'click the second line' : 'click where its arc goes (the side it lies on: which angle)'} · the button again or [Alt]: the next mode · [{cancel}] ${st ? 'starts over' : 'stops'}`;
        if (!st) return `${mode}: click a point of a drawing${dimMode === 'linear' ? ', or a circle or arc (its Ø or R; a thread: its size)' : ''} · the button again or [Alt]: the next mode · [{cancel}] stops`;
        if (st.kind === 'a') return `${mode}: click the second point · [{cancel}] starts over`;
        if (st.kind === 'round') return `${mode}: click where its value goes · [{otherSide}] ${flip !== st.round.full ? 'R' : 'Ø'} instead · [{cancel}] starts over`;
        if (st.kind === 'ab') return geometry.get(st.view)?.straight === false ? `${mode}: click where its line goes · [{otherSide}] its extension lines along another model axis (another plane) · [{cancel}] starts over` : `${mode}: click where its line goes (beside them: vertical, above or below: horizontal) · [Shift] held: slanted, along the points · [{cancel}] starts over`;
        if (st.kind !== 'points') return '';
        return `${mode}: click the next point${st.pts.length > 1 ? ', or click (or drag to) beside them where the line goes' : ''} · [Shift] held: slanted · [{cancel}] starts over`;
      }
      return DRAG_HINT;
    },
    /** The Dimension tool's mode (null: off), and switching it (the toolbar's Dimension: on, then the next mode, round). */
    get dimMode() {
      return dimMode;
    },
    dimTool() {
      if (dimMode) return dimSwitch(1);
      dimReset();
      dimMode = dimKept;
      dimNote();
      picked();
    },
    /**
     * The Detail tool's first circle (around paper point `p`, `r` mm, drawn as the circle tool draws): over a drawing it
     * marks what the detail shows (see `placeDetail` for the second); whether it did.
     */
    detailCircle(p: P2, r: number): boolean {
      const s = sheet();
      const inBox = (b: Box | undefined) => b && p[0] >= b[0] && p[0] <= b[2] && p[1] >= b[1] && p[1] <= b[3];
      const v = s && [...s.views].reverse().find((x) => !x.detail && lastShown.has(x.id) && inBox(boxes.get(x.id)));
      if (!v) return host.notify('Detail: draw the first circle over a drawing', true), false;
      const mid = middleOf(v, lastShown.get(v.id)!);
      detailFrom = { view: v.id, c: [+(mid[0] + (p[0] - v.at[0]) / v.scale).toFixed(3), +(mid[1] + (p[1] - v.at[1]) / v.scale).toFixed(3)], r: +(r / v.scale).toFixed(3), at: p, R: r };
      show();
      return true;
    },
    /** Pasted onto the open page, where the pointer was (else its middle): pictures as dropped ones, else text as a new text. */
    paste(files: File[], text: string) {
      const s = sheet();
      if (!s) return;
      const [w, h] = paperSize(s);
      const p = (lastMove && paperAt(lastMove)) || [w / 2, h / 2];
      if (files.length) {
        void picturesFrom(files, s.block ? Math.min(15, h - 2) : 40, [+p[0].toFixed(1), +p[1].toFixed(1)], host.notify).then((added) => {
          if (!added.length) return;
          changeSheet(s.id, (x) => ({ ...x, images: [...(x.images ?? []), ...added] }));
          chosen = added.map((im) => im.id);
          picked();
        });
        return;
      }
      const t: SheetText = { ...PLAIN_TEXT, id: newId(), at: [+p[0].toFixed(1), +p[1].toFixed(1)], text: text.trim() };
      change((x) => ({ ...x, texts: [...x.texts, t] }));
      chosen = [t.id];
      picked();
    },
    pasteItems,
    /** The Break tool (see `breakDrag`): on, and switching it. */
    get breaking() {
      return breaking;
    },
    breakTool() {
      breaking = !breaking;
      dimReset(true);
      host.refresh();
    },
    /** The Detail tool waiting for its second circle. */
    get detailPending() {
      return !!detailFrom;
    },
    /** The Detail tool's first circle dropped (the tool ended). */
    detailOff() {
      if (!detailFrom) return;
      [detailFrom, preview] = [null, []];
      show();
    },
    /** Drawings `ids` of the open page get again the automatic dimensions each lacks (see `mainDims`). */
    autoDimensions(ids: string[]) {
      const s = sheet();
      const made = s ? mainDims(s, s.views.filter((v) => ids.includes(v.id) && straight(v)), true) : [];
      if (made.length) change((x) => ({ ...x, dims: [...x.dims, ...made] }));
      else host.notify(s?.views.some((v) => ids.includes(v.id) && straight(v)) ? 'Nothing to add: they have their automatic dimensions' : 'Automatic dimensions go on straight drawings: not turned, not in perspective, not the angled one', true);
    },
    /**
     * What is selected on the open page aligned by its boxes on the paper (as the model's Align: min, middle or max
     * along X or Y onto that of all, equal gaps, or middles onto the first one's); a drawing's box with its dimensions,
     * which go along with it. Z: nothing.
     */
    align(how: string) {
      const s = sheet();
      const k = how === 'first' ? -1 : 'XY'.indexOf(how.at(-1)!);
      if (!s || (how !== 'first' && k < 0)) return;
      const views = new Set(s.views.map((v) => v.id));
      const units = chosen.filter((id) => boxes.has(id) && !s.dims.some((d) => d.id === id && chosen.includes(d.view)));
      if (units.length < 2) return host.notify('Align: select two things on the page or more', true);
      const boxOf = (id: string): Box => {
        const all = [boxes.get(id)!, ...(views.has(id) ? s.dims.filter((d) => d.view === id && boxes.has(d.id)).map((d) => boxes.get(d.id)!) : [])];
        return [Math.min(...all.map((b) => b[0])), Math.min(...all.map((b) => b[1])), Math.max(...all.map((b) => b[2])), Math.max(...all.map((b) => b[3]))];
      };
      const bs = units.map(boxOf);
      const lo = (b: Box, a: number) => b[a];
      const hi = (b: Box, a: number) => b[a + 2];
      const mid = (b: Box, a: number) => (b[a] + b[a + 2]) / 2;
      const shifts = bs.map((): P2 => [0, 0]);
      if (how === 'first') bs.forEach((b, i) => (shifts[i] = [mid(bs[0], 0) - mid(b, 0), mid(bs[0], 1) - mid(b, 1)]));
      else if (how.startsWith('spread')) {
        const [from, to] = [Math.min(...bs.map((b) => lo(b, k))), Math.max(...bs.map((b) => hi(b, k)))];
        const gap = (to - from - bs.reduce((n, b) => n + hi(b, k) - lo(b, k), 0)) / (bs.length - 1);
        let at = from;
        for (const i of bs.map((_, i) => i).sort((i, j) => lo(bs[i], k) - lo(bs[j], k))) {
          shifts[i][k] = at - lo(bs[i], k);
          at += hi(bs[i], k) - lo(bs[i], k) + gap;
        }
      } else {
        const target = how.startsWith('min') ? Math.min(...bs.map((b) => lo(b, k))) : how.startsWith('max') ? Math.max(...bs.map((b) => hi(b, k))) : (Math.min(...bs.map((b) => lo(b, k))) + Math.max(...bs.map((b) => hi(b, k)))) / 2;
        bs.forEach((b, i) => (shifts[i][k] = target - (how.startsWith('min') ? lo(b, k) : how.startsWith('max') ? hi(b, k) : mid(b, k))));
      }
      change((x) => units.reduce((y, id, i) => shifted(s, [id], shifts[i][0], shifts[i][1])(y), x));
    },
    /** Drawings `ids` of the open page without their dimensions (all of them: automatic and placed by hand). */
    removeDimensions(ids: string[]) {
      const s = sheet();
      const n = s?.dims.filter((d) => ids.includes(d.view)).length ?? 0;
      if (!n) return host.notify('Nothing to remove: they have no dimensions', true);
      change((x) => ({ ...x, dims: x.dims.filter((d) => !ids.includes(d.view)) }));
      host.notify(`Removed ${n} dimension${n === 1 ? '' : 's'}`);
    },
    /** Which point of the selection's box X / Y give and sizing keeps (-1, 0, 1 per axis; the reference diamond). */
    get paperRef() {
      return paperRef;
    },
    set paperRef(r: P2) {
      paperRef = r;
      host.refresh();
    },
    /** The box (paper mm: x0, y0, x1, y1) round what is selected on the open page; null: nothing. */
    selectionBox(): Box | null {
      const bs = chosen.flatMap((id) => (boxes.has(id) ? [boxes.get(id)!] : []));
      return bs.length ? [Math.min(...bs.map((b) => b[0])), Math.min(...bs.map((b) => b[1])), Math.max(...bs.map((b) => b[2])), Math.max(...bs.map((b) => b[3]))] : null;
    },
    /** Whether the selection can be sized: one drawing, text or picture. */
    /** Which sizes of the selection can be set: one drawing's, picture's or text's (a text: where it wraps, how high at least), else none. */
    get sizable(): ('w' | 'h')[] {
      const s = sheet();
      if (chosen.length !== 1 || !s) return [];
      if (s.texts.some((t) => t.id === chosen[0])) return ['w', 'h'];
      return [...s.views, ...(s.images ?? [])].some((x) => x.id === chosen[0]) ? ['w', 'h'] : [];
    },
    /**
     * The selection placed so its reference point lies at `value` (X / Y), or (see `sizable`) sized to that width or
     * height: a drawing or picture its shape kept (a drawing by its scale), a text wrapped at that width (its letters
     * as they are); the reference point staying. `live`: a field scrubbed, its steps one undo step.
     */
    setBox(field: 'x' | 'y' | 'w' | 'h', value: number, live: boolean) {
      const s = sheet();
      const b = this.selectionBox();
      if (!s || !b) return;
      const join = scrubbing;
      scrubbing = live;
      const point = (x: Box): P2 => [x[0] + ((x[2] - x[0]) * (paperRef[0] + 1)) / 2, x[1] + ((x[3] - x[1]) * (paperRef[1] + 1)) / 2];
      const p = point(b);
      if (field === 'x' || field === 'y') return change(shifted(s, chosen, field === 'x' ? value - p[0] : 0, field === 'y' ? value - p[1] : 0), join);
      if (!this.sizable.includes(field) || !(value > 0)) return;
      const id = chosen[0];
      const moved = (a: P2, q: P2): P2 => [+(a[0] + p[0] - q[0]).toFixed(2), +(a[1] + p[1] - q[1]).toFixed(2)];
      const t = s.texts.find((x) => x.id === id);
      if (t) {
        // L: its words wrapped at the width its letters may take (a frame's padding left out); H: its box at least that
        // high, never less than its lines take; its box as it changes
        const g = t.border || t.background ? (t.padding ?? FRAME_GAP) : 0;
        const next: SheetText = field === 'w' ? { ...t, wrap: +Math.max(1, value - 2 * g).toFixed(2) } : { ...t, height: +value.toFixed(2) };
        const [a, c] = [textBox(t, layout(t.text, t.at, t, measureWidth)), textBox(next, layout(t.text, t.at, next, measureWidth))];
        const q = point([b[0] + c[0] - a[0], b[1] + c[1] - a[1], b[2] + c[2] - a[2], b[3] + c[3] - a[3]]);
        return changeText(id, (x) => ({ ...x, wrap: next.wrap, height: next.height, at: moved(x.at, q) }), join);
      }
      const k = value / (field === 'w' ? b[2] - b[0] : b[3] - b[1]);
      const o = [...s.views, ...(s.images ?? [])].find((x) => x.id === id)!.at;
      // scaled round its own point (`at`), then moved so the reference point stays
      const q = point([o[0] + (b[0] - o[0]) * k, o[1] + (b[1] - o[1]) * k, o[0] + (b[2] - o[0]) * k, o[1] + (b[3] - o[1]) * k]);
      change((x) => ({
        ...x,
        views: x.views.map((y) => (y.id === id ? { ...y, scale: +(y.scale * k).toPrecision(4), at: moved(y.at, q) } : y)),
        ...(x.images ? { images: x.images.map((y) => (y.id === id ? { ...y, size: [+(y.size[0] * k).toFixed(2), +(y.size[1] * k).toFixed(2)] as [number, number], at: moved(y.at, q) } : y)) } : {}),
      }), join);
    },
    /** Drawing `id` held where and as big as it is now (its middle and frame kept), for showing or hiding objects in it. */
    keepFrame(id: string): Pick<SheetView, 'mid' | 'crop'> {
      const v = sheet()?.views.find((x) => x.id === id);
      const l = lastShown.get(id);
      const b = boxes.get(id);
      if (!v || !l || !b || v.detail) return {};
      return { mid: v.mid ?? viewMiddle(l.lines), crop: v.crop ?? ([b[0] - v.at[0], b[1] - v.at[1], b[2] - v.at[0], b[3] - v.at[1]].map((k) => +(k / v.scale).toFixed(3)) as Box) };
    },
    hideViews,
    /** The text typed in place on the open page (its id); null: none. */
    get typing() {
      return typing?.field.open ? typing.id : null;
    },
    /** The selection on the page is exactly one group (the Group button then ungroups). */
    get groupChosen() {
      const g = sheet()?.groups?.find((x) => x.some((id) => chosen.includes(id)));
      return !!g && g.length === chosen.length && g.every((id) => chosen.includes(id));
    },
    /** The Group button on a page: one group selected, ungrouped; else the selection grouped. */
    groupButton() {
      group(this.groupChosen);
    },
    /** Dimensions `ids` of the open page changed by `fn`. */
    setDims(ids: string[], fn: (d: Dimension) => Dimension) {
      change((s) => ({ ...s, dims: s.dims.map((d) => (ids.includes(d.id) ? fn(d) : d)) }));
    },
    /** The open sheet's id (null: the model is shown). */
    get open() {
      return open;
    },
    /** The views and texts selected on the open sheet. */
    get chosen() {
      return chosen;
    },
    /** The sheets selected in the Drawings tab. */
    get pages() {
      return pages;
    },
    /** The toolbar button: the selection's sheet (made if there is none), else the last one; again: back to the model. */
    /** Drawing mode, from the model or back to it (the toolbar button): the page open last, else the first, else none yet; it never makes one. */
    toggle() {
      if (editing) return leaveBlock();
      if (active) return close();
      // the page open last; none yet: one of all shown objects
      const s = sheets().find((x) => x.id === (last ?? host.doc().openSheet)) ?? sheets()[0];
      if (s) go(s.id);
      else add(true);
    },
    editBlock,
    /** The title block edited on its own page (its id), else null. */
    get editing() {
      return editing?.block ?? null;
    },
    /** The open page's paper (mm, as it lies), for Fit; null: none open. */
    paper: (): P2 | null => (sheet() ? paperSize(sheet()!) : null),
    /** Texts `ids` of the open page shown in look `patch` at once (null: as they are). */
    previewTexts(ids: string[], patch: Partial<TextStyle> | null) {
      textLook = patch && { ids, patch };
      show();
    },
    /** The Text tool's point (paper mm): a new text there, typed in place (after the click, so its focus stays). */
    textAt(p: P2, tip?: P2, elbow?: P2) {
      dimReset(true);
      // on a dimension: its text edited instead; a label: its arrow from `tip`, bent at `elbow`
      const hit = tip ? null : under([p[0], p[1]]);
      requestAnimationFrame(() => (hit?.kind === 'dim' ? editDim(hit.id) : newText([p[0], p[1]], tip, elbow)));
    },
    /** The Dimension tool off (the Text tool or a drawing tool starts). */
    dimOff() {
      dimReset(true);
      show();
    },
    /** Whether drawing mode is on (a page open or none yet). */
    get active() {
      return active;
    },
    /** The page open last (see `last`). */
    get last() {
      return last;
    },
    add,
    addEmpty,
    close,
    /**
     * Sheet `id` opened (if it was not) and `view` selected on it as in a list (`how`: Shift a range, ⌘ / Ctrl one
     * more or less), null: the sheet itself.
     */
    pick(id: string, view: string | null, how: boolean | 'range' = false) {
      // pages: Shift a range, ⌘ / Ctrl one more or less; the open one stays open
      if (!view && how && open) {
        const order = sheets().map((s) => s.id);
        const last = pages.at(-1) ?? open;
        const [a, b] = [order.indexOf(last), order.indexOf(id)].sort((x, y) => x - y);
        pages = how === 'range' ? [...new Set([...pages, ...order.slice(a, b + 1)])] : pages.includes(id) ? pages.filter((x) => x !== id) : [...pages, id];
        if (!pages.length) pages = [open];
        chosen = [];
        return picked();
      }
      if (id !== open) go(id);
      pages = [id];
      // a page's row: the view onto it whole, centred (zoom and scroll reset)
      if (!view) host.viewer.framePaper([0, 0, ...paperSize(sheet()!)] as [number, number, number, number]);
      const order = sheet()?.views.map((v) => v.id) ?? [];
      const last = chosen.at(-1);
      if (!view) chosen = [];
      else if (how === 'range' && last && order.includes(last)) {
        const [a, b] = [order.indexOf(last), order.indexOf(view)].sort((x, y) => x - y);
        chosen = [...new Set([...chosen, ...order.slice(a, b + 1)])];
      } else if (how) chosen = chosen.includes(view) ? chosen.filter((x) => x !== view) : [...chosen, view];
      else chosen = [view];
      picked();
    },
    /** Sheet `id` opened (if it was not) with `ids` selected on it. */
    choose(id: string, ids: string[]) {
      if (id !== open) go(id);
      [pages, chosen] = [[id], ids];
      picked();
    },
    /** Views `ids` of the open sheet locked (their lines kept as they are now) or following the model again. */
    async lock(ids: string[], on: boolean) {
      const s = sheet();
      if (!s) return;
      const views = s.views.filter((v) => ids.includes(v.id));
      const got = new Map(await Promise.all(views.map(async (v) => [v.id, on ? ((await linesOf(v)) ?? lastShown.get(v.id) ?? { lines: [], hatch: [], holes: [], corners: [] }) : null] as const)));
      changeSheet(s.id, (x) => ({ ...x, views: x.views.map((v) => (got.has(v.id) ? { ...v, locked: got.get(v.id)! } : v)) }));
    },
    removeViews,
    exportAs,
    /** The drawings the Section view and Joint animation drawers set: the selected ones, else all on the open page (locked ones left out). */
    targets(): SheetView[] {
      const views = sheet()?.views ?? [];
      const picked = views.filter((v) => chosen.includes(v.id));
      return (picked.length ? picked : views).filter((v) => !v.locked);
    },
    /** The target drawings' section (see `targets`) changed by `fn`; `join`: into the last undo step (a drag). */
    setCut(fn: (c: ViewCut) => ViewCut, join = false) {
      const ids = this.targets().map((v) => v.id);
      if (!ids.length) return;
      change((s) => {
        // a plane just set: a section line on each straight drawing seeing it edge on, a new letter for each plane; one
        // per plane on a drawing (several drawings cut by it at once each added theirs before)
        const marks = [...(s.marks ?? [])];
        const lined = new Set<string>();
        for (const v of s.views.filter((x) => ids.includes(x.id))) {
          const after = fn(v.cut);
          for (const axis of ['x', 'y', 'z'] as const)
            for (const end of [0, 1] as const) {
              if (v.cut.sections[axis][end] !== null || after.sections[axis][end] === null) continue;
              const on = s.views.filter((o) => o.id !== v.id && !lined.has(`${o.id}:${axis}:${end}`) && !o.detail && straight(o) && geometry.get(o.id)?.axes && planeIn(geometry.get(o.id)!.axes!, axis));
              for (const o of on) lined.add(`${o.id}:${axis}:${end}`);
              const letter = [...'ABCDEFGHJKLMNPRSTUVWXYZ'].find((l) => !marks.some((m) => m.letter === l)) ?? '?';
              marks.push(...on.map((o) => ({ id: newId(), of: v.id, on: o.id, axis, end, letter })));
            }
        }
        return { ...s, views: s.views.map((v) => (ids.includes(v.id) ? { ...v, cut: fn(v.cut) } : v)), ...(marks.length ? { marks } : {}) };
      }, join);
    },
    /** Joint `id` at `value` (degrees or mm) in the target drawings; `join`: into the last undo step (a drag). */
    setJoint(id: string, value: number, join = false) {
      const ids = this.targets().map((v) => v.id);
      if (ids.length) change((s) => ({ ...s, views: s.views.map((v) => (ids.includes(v.id) ? { ...v, joints: { ...v.joints, [id]: value } } : v)) }), join);
    },
    /** A drawing added to sheet `id` (see `newView`), opened and selected. */
    addView(id: string) {
      const s = sheets().find((x) => x.id === id);
      if (!s) return;
      const v = newView(s);
      changeSheet(id, (x) => ({ ...x, views: [...x.views, v] }));
      autoDims([v.id]);
      go(id);
      chosen = [v.id];
      picked();
    },
    /** Drawings `ids` (from any sheets) moved onto sheet `to`, where they lie on the paper; it opens with them selected. */
    moveViews(ids: string[], to: string) {
      const doc = host.doc();
      const moving = (doc.sheets ?? []).flatMap((s) => (s.id === to ? [] : s.views.filter((v) => ids.includes(v.id))));
      if (!moving.length) return;
      // their dimensions go with them
      const dims = (doc.sheets ?? []).flatMap((s) => (s.id === to ? [] : s.dims.filter((d) => ids.includes(d.view))));
      host.commit({ ...doc, sheets: doc.sheets!.map((s) => (s.id === to ? { ...s, views: [...s.views, ...moving], dims: [...s.dims, ...dims] } : { ...s, views: s.views.filter((v) => !ids.includes(v.id)), dims: s.dims.filter((d) => !ids.includes(d.view)) })) });
      go(to);
      chosen = moving.map((v) => v.id);
      picked();
    },
    /** Deletes sheet `id` and its sketches; deleting the open one opens another, else the model shows again. */
    remove(id: string) {
      const doc = host.doc();
      const left = (doc.sheets ?? []).filter((s) => s.id !== id);
      if (id === open) [open, chosen] = [left.at(-1)?.id ?? open, []];
      host.commit({ ...doc, sheets: left, sketches: doc.sketches.filter((k) => !(k.plane.kind === 'sheet' && k.plane.sheet === id)) });
    },
    /** The design changed (or was built): the open sheet drawn again; its views asked anew where their bodies changed. */
    changed() {
      // views of objects all deleted go with them (into the same undo step); those showing new objects or locked stay
      const doc = host.doc();
      const there = new Set([...doc.bodies, ...doc.groups].map((o) => o.id));
      const gone = (v: SheetView) => !v.fresh && !v.locked && !v.show.some((id) => there.has(id));
      if ((doc.sheets ?? []).some((s) => s.views.some(gone))) return host.commit({ ...doc, sheets: doc.sheets!.map((s) => ({ ...s, views: s.views.filter((v) => !gone(v)), dims: s.dims.filter((d) => !s.views.some((v) => v.id === d.view && gone(v))) })) }, true);
      if (!active) return;
      // the open page gone: the last one opened (else the first), else none left
      const now = sheet();
      if (!now) {
        const next = sheets().find((s) => s.id === last) ?? sheets()[0];
        if (next) return go(next.id);
        if (open) noPages();
        return;
      }
      pages = pages.filter((id) => doc.sheets?.some((s) => s.id === id));
      if (!pages.length) pages = [now.id];
      if (lines.size > 200) lines.clear(); // old versions' views
      show();
    },
  };
}
