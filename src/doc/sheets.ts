import { newId } from './sample';
import type { Paper, Profile, Sheet, SheetText, SheetView, Sketch, ViewDir } from './types';

type V3 = [number, number, number];
type P2 = [number, number];

/** Paper sizes, portrait (mm). */
export const PAPERS: Record<Paper, P2> = { A4: [210, 297], A3: [297, 420], A2: [420, 594], A1: [594, 841], A0: [841, 1189], Letter: [215.9, 279.4], Tabloid: [279.4, 431.8] };

/** A sheet's paper, width and height as it lies (mm). */
export const paperSize = (s: Pick<Sheet, 'paper' | 'landscape'>): P2 => {
  const [w, h] = PAPERS[s.paper];
  return s.landscape ? [h, w] : [w, h];
};

/** Standard scales (ISO 5455), largest first. */
export const SCALES = [50, 20, 10, 5, 2, 1, 1 / 2, 1 / 5, 1 / 10, 1 / 20, 1 / 50, 1 / 100, 1 / 200, 1 / 500, 1 / 1000];

/** A scale as written on a drawing: 1:2, 1:1, 2:1. */
export const scaleText = (s: number) => (s >= 1 ? `${+s.toFixed(3)}:1` : `1:${+(1 / s).toFixed(3)}`);

/** A typed scale ("1:2", "2:1", "0.5", "1/2"); null if it is none. */
export function parseScale(t: string): number | null {
  const m = t.trim().match(/^(\d*\.?\d+)\s*[:/]\s*(\d*\.?\d+)$/);
  const s = m ? +m[1] / +m[2] : +t;
  return Number.isFinite(s) && s > 0 ? s : null;
}

/** The standard scale nearest to `s` (by ratio). */
export const nearestScale = (s: number) => SCALES.reduce((a, b) => (Math.abs(Math.log(b / s)) < Math.abs(Math.log(a / s)) ? b : a));

/** Where each view looks from: toward the viewer. */
export const EYES: Record<ViewDir, V3> = { front: [0, -1, 0], back: [0, 1, 0], top: [0, 0, 1], bottom: [0, 0, -1], left: [-1, 0, 0], right: [1, 0, 0], iso: [1, -1, 1] };

/** The sheet's border (ISO 5457: 20 mm on the left for filing, 10 on the others) and title block (at its bottom right). */
export const FRAME = { left: 20, margin: 10, title: [180, 30] as P2, gap: 15 };

/**
 * Views placed automatically in first-angle projection (ISO): front top left, the top view below it, the view from the
 * left to its right, the angled one in the corner left; `sizes`: each view's width and height at 1:1. The largest
 * standard scale at which all fit in the sheet's frame above its title block, the grid in its middle, `gap` between
 * views; `at`: each view's middle. Null when nothing fits even at the smallest scale.
 */
export function autoLayout(sizes: Partial<Record<ViewDir, P2>>, paper: P2): { scale: number; at: Partial<Record<ViewDir, P2>> } | null {
  const size = (d: ViewDir): P2 => sizes[d] ?? [0, 0];
  const cols = [Math.max(size('front')[0], size('top')[0]), Math.max(size('left')[0], size('iso')[0])];
  const rows = [Math.max(size('front')[1], size('left')[1]), Math.max(size('top')[1], size('iso')[1])];
  const [x0, x1] = [FRAME.left + FRAME.gap, paper[0] - FRAME.margin - FRAME.gap];
  const [y0, y1] = [FRAME.margin + FRAME.title[1] + FRAME.gap, paper[1] - FRAME.margin - FRAME.gap];
  const gaps = [cols[1] ? FRAME.gap : 0, rows[1] ? FRAME.gap : 0];
  const scale = SCALES.find((s) => (cols[0] + cols[1]) * s + gaps[0] <= x1 - x0 && (rows[0] + rows[1]) * s + gaps[1] <= y1 - y0);
  if (!scale) return null;
  const [w, h] = [(cols[0] + cols[1]) * scale + gaps[0], (rows[0] + rows[1]) * scale + gaps[1]];
  const [left, top] = [(x0 + x1 - w) / 2, (y0 + y1 + h) / 2];
  // column and row middles: the front's column and row shared with the views beside and below it
  const cx = [left + (cols[0] * scale) / 2, left + cols[0] * scale + gaps[0] + (cols[1] * scale) / 2];
  const cy = [top - (rows[0] * scale) / 2, top - rows[0] * scale - gaps[1] - (rows[1] * scale) / 2];
  const cell: Record<'front' | 'left' | 'top' | 'iso', P2> = { front: [cx[0], cy[0]], left: [cx[1], cy[0]], top: [cx[0], cy[1]], iso: [cx[1], cy[1]] };
  const at: Partial<Record<ViewDir, P2>> = {};
  for (const d of Object.keys(sizes) as ViewDir[]) if (d in cell) at[d] = cell[d as keyof typeof cell];
  return { scale, at };
}

/** The views auto placement makes, in first-angle order. */
export const AUTO_VIEWS: ViewDir[] = ['front', 'top', 'left', 'iso'];

/** A sheet's texts with {scale}, {sheet}, {sheets}, {date} and {name} filled in. */
export function filled(t: SheetText, sheet: Sheet, sheets: Sheet[], date = new Date()): string {
  const main = sheet.views[0]?.scale;
  const values: Record<string, string> = { scale: main ? scaleText(main) : '', sheet: String(sheets.indexOf(sheet) + 1), sheets: String(sheets.length), date: date.toISOString().slice(0, 10), name: sheet.name };
  return t.text.replace(/\{(\w+)\}/g, (all, k: string) => values[k] ?? all);
}

const line = (pts: P2[]): Profile => ({ id: newId(), kind: 'line', pts });

/**
 * A new sheet: its paper, the default title block's texts, and its lines as a sketch on it (border and title block),
 * `name` the sheet's and the title's.
 */
export function newSheet(name: string, paper: Paper = 'A3', landscape = true, views: SheetView[] = []): { sheet: Sheet; sketch: Sketch } {
  const id = newId();
  const [w, h] = paperSize({ paper, landscape });
  const [x0, y0, x1, y1] = [FRAME.left, FRAME.margin, w - FRAME.margin, h - FRAME.margin];
  const [tw, th] = FRAME.title;
  const tx = x1 - tw;
  const row = th / 3;
  const cols = [tx, tx + 60, tx + 120, x1];
  const shapes: Profile[] = [
    // the border as a line: no area inside it to pick by a click on the paper
    line([[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]]),
    line([[tx, y0], [tx, y0 + th], [x1, y0 + th]]),
    line([[tx, y0 + row], [x1, y0 + row]]),
    line([[tx, y0 + 2 * row], [x1, y0 + 2 * row]]),
    line([[cols[1], y0], [cols[1], y0 + 2 * row]]),
    line([[cols[2], y0], [cols[2], y0 + th]]),
  ];
  // a label small at each cell's top left, its value below it
  const cell = (c: number, r: number, label: string, text: string): SheetText[] => [
    { id: newId(), at: [cols[c] + 1.5, y0 + (r + 1) * row - 3], text: label, size: 2 },
    { id: newId(), at: [cols[c] + 1.5, y0 + r * row + 2], text, size: 3.5 },
  ];
  const texts = [...cell(0, 2, 'Title', '{name}'), ...cell(2, 2, 'Scale', '{scale}'), ...cell(0, 1, 'Part no.', ''), ...cell(1, 1, 'Material', ''), ...cell(2, 1, 'Sheet', '{sheet} / {sheets}'), ...cell(0, 0, 'Drawn by', ''), ...cell(1, 0, 'Date', '{date}'), ...cell(2, 0, 'Projection', 'First angle')];
  return {
    sheet: { id, name, paper, landscape, views, texts },
    sketch: { id: newId(), name: `${name} title block`, group: null, plane: { kind: 'sheet', sheet: id }, shapes, groups: [], visible: true },
  };
}

/** Each auto view's width and height at 1:1 for a world box (`lo`, `hi`): the box seen from there (the angled one: its corners). */
export function boxSizes(lo: V3, hi: V3): Record<'front' | 'top' | 'left' | 'iso', P2> {
  const d = [0, 1, 2].map((k) => hi[k] - lo[k]);
  const [x, y] = [[Math.SQRT1_2, Math.SQRT1_2, 0], [-1 / Math.sqrt(6), 1 / Math.sqrt(6), 2 / Math.sqrt(6)]];
  const corners = [0, 1, 2, 3, 4, 5, 6, 7].map((k) => [k & 1 ? d[0] : 0, k & 2 ? d[1] : 0, k & 4 ? d[2] : 0]);
  const span = (axis: number[]) => {
    const v = corners.map((c) => c[0] * axis[0] + c[1] * axis[1] + c[2] * axis[2]);
    return Math.max(...v) - Math.min(...v);
  };
  return { front: [d[0], d[2]], top: [d[0], d[1]], left: [d[1], d[2]], iso: [span(x), span(y)] };
}

/** A new sheet named `name` with front, top, side and angled views of `of` (their world box `lo`–`hi`), placed by `autoLayout`. */
export function autoSheet(name: string, of: string[], lo: V3, hi: V3, paper: Paper = 'A3', landscape = true) {
  const sizes = boxSizes(lo, hi);
  const layout = autoLayout(sizes, paperSize({ paper, landscape }));
  const views: SheetView[] = AUTO_VIEWS.map((dir) => ({ id: newId(), of, dir, scale: layout?.scale ?? SCALES.at(-1)!, at: layout?.at[dir] ?? [0, 0], hidden: false }));
  return newSheet(name, paper, landscape, views);
}

/**
 * The sheet's views with view `id` moved to `at`, projected views kept in line with the front view of the same objects:
 * the front takes them along; a view from above or below only moves up and down, one from a side only sideways.
 */
export function movedViews(views: SheetView[], id: string, at: P2): SheetView[] {
  const v = views.find((x) => x.id === id)!;
  const same = (x: SheetView) => x.of.length === v.of.length && x.of.every((o) => v.of.includes(o));
  const front = views.find((x) => x.dir === 'front' && same(x));
  if (!front || v.dir === 'iso') return views.map((x) => (x === v ? { ...x, at } : x));
  if (v === front) {
    const [dx, dy] = [at[0] - v.at[0], at[1] - v.at[1]];
    return views.map((x) => (x === v ? { ...x, at } : same(x) && x.dir !== 'iso' ? { ...x, at: [x.at[0] + dx, x.at[1] + dy] } : x));
  }
  const upDown = v.dir === 'top' || v.dir === 'bottom';
  return views.map((x) => (x === v ? { ...x, at: upDown ? [v.at[0], at[1]] : [at[0], v.at[1]] } : x));
}

/** The sheet's views with view `id` at `scale`; projected views of the same objects as a front view all take it together. */
export function scaledViews(views: SheetView[], id: string, scale: number): SheetView[] {
  const v = views.find((x) => x.id === id)!;
  const same = (x: SheetView) => x.of.length === v.of.length && x.of.every((o) => v.of.includes(o));
  const linked = v.dir !== 'iso' && views.some((x) => x.dir === 'front' && same(x));
  return views.map((x) => (x === v || (linked && same(x) && x.dir !== 'iso') ? { ...x, scale } : x));
}
