import { turned } from './frames';
import { parentOf } from './groups';
import { newId } from './sample';
import { PLAIN_TEXT, type TextStyle } from './text';
import type { Doc, PageImage, Paper, Sheet, SheetText, SheetView, TitleBlock, ViewCut, ViewDir } from './types';

type V3 = [number, number, number];
type P2 = [number, number];

/** Paper sizes, portrait (mm). */
export const PAPERS: Record<Paper, P2> = { A4: [210, 297], A3: [297, 420], A2: [420, 594], A1: [594, 841], A0: [841, 1189], Letter: [215.9, 279.4], Tabloid: [279.4, 431.8] };

/** A sheet's paper, width and height as it lies (mm). */
export const paperSize = (s: Pick<Sheet, 'paper' | 'landscape' | 'size'>): P2 => {
  if (s.size) return s.size;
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

/** Each view's name in the lists. */
export const VIEW_NAMES: Record<ViewDir, string> = { front: 'Front', back: 'Back', top: 'Top', bottom: 'Bottom', left: 'From the left', right: 'From the right', iso: 'Angled' };

/** Each view's right (its picture's x), in the axes it is seen along. */
export const VIEW_X: Record<ViewDir, V3> = { front: [1, 0, 0], back: [-1, 0, 0], top: [1, 0, 0], bottom: [1, 0, 0], left: [0, -1, 0], right: [0, 1, 0], iso: [Math.SQRT1_2, Math.SQRT1_2, 0] };

/** Where each view looks from: toward the viewer. */
export const EYES: Record<ViewDir, V3> = { front: [0, -1, 0], back: [0, 1, 0], top: [0, 0, 1], bottom: [0, 0, -1], left: [-1, 0, 0], right: [1, 0, 0], iso: [1, -1, 1] };

/** The sheet's border (ISO 5457: 20 mm on the left for filing, 10 on the others); `gap` around and between auto views. */
export const FRAME = { left: 20, margin: 10, gap: 15 };

/**
 * A preset's cell: its box ([x, y, w, h] mm from the block's bottom left), its label small at the top left (none: no
 * label), its variable's value (`value`: its text, else `{key}`) below it, or `at` (from the cell's bottom left) in `look`.
 */
type Cell = { box: [number, number, number, number]; key?: string; label?: string; value?: string; at?: P2; look?: Partial<TextStyle> };

/** Segments of `lines` on one line merged where they touch or overlap (level and upright ones; slanted ones as they are). */
function merged(lines: [P2, P2][]): [P2, P2][] {
  const runs = new Map<string, [number, number][]>();
  const slanted = lines.filter(([a, b]) => a[0] !== b[0] && a[1] !== b[1]);
  for (const [a, b] of lines) {
    if (a[0] !== b[0] && a[1] !== b[1]) continue;
    const level = a[1] === b[1];
    const key = level ? `y${a[1]}` : `x${a[0]}`;
    const [s, e] = level ? [a[0], b[0]] : [a[1], b[1]];
    runs.set(key, [...(runs.get(key) ?? []), [Math.min(s, e), Math.max(s, e)]]);
  }
  return [...runs].flatMap(([key, list]) => {
    const at = +key.slice(1);
    const out: [P2, P2][] = [];
    for (const [s, e] of list.sort((p, q) => p[0] - q[0])) {
      const last = out.at(-1);
      const end = last && (key[0] === 'y' ? last[1][0] : last[1][1]);
      if (last && end! >= s - 1e-9) {
        if (e > end!) key[0] === 'y' ? (last[1] = [e, at]) : (last[1] = [at, e]);
      } else out.push(key[0] === 'y' ? [[s, at], [e, at]] : [[at, s], [at, e]]);
    }
    return out;
  }).concat(slanted);
}

/** A preset title block from its cells (their lines merged), its texts in the look of ISO 7200: labels 1.8 mm, values 3.5 mm. */
function preset(id: string, name: string, size: P2, cells: Cell[]): TitleBlock {
  const lines = merged(cells.flatMap(({ box: [x, y, w, h] }) => [[[x, y], [x + w, y]], [[x + w, y], [x + w, y + h]], [[x, y + h], [x + w, y + h]], [[x, y], [x, y + h]]] as [P2, P2][]));
  // a label top left of its cell
  const texts = cells.flatMap(({ key, label, value, at, look, box: [x, y, , h] }): SheetText[] => [
    ...(label ? [{ ...PLAIN_TEXT, id: `${key ?? label} label`, at: [x + 1.2, y + h - 2.4] as P2, text: label, size: 1.8 }] : []),
    ...(key ? [{ ...PLAIN_TEXT, ...look, id: key, at: [x + (at?.[0] ?? 1.2), y + (at?.[1] ?? 1.8)] as P2, text: value ?? `{${key}}` }] : []),
  ]);
  return { id, name, size, lines, texts, images: [], border: true };
}

/** ISO 7200's lower part from `x` on (its title, identification number, revision, date of issue, language, sheet): 106 wide, 18 high. */
const isoLower = (x: number): Cell[] => [
  { box: [x, 0, 55, 18], key: 'title', label: 'Title', at: [1.2, 11.5], look: { wrap: 52 } },
  { box: [x + 55, 9, 51, 9], key: 'identification number', at: [2, 2.6], look: { size: 4.5 } },
  { box: [x + 55, 0, 9, 9], key: 'rev', label: 'Rev' },
  { box: [x + 64, 0, 24, 9], key: 'date', label: 'Date of issue', value: '{date}' },
  { box: [x + 88, 0, 9, 9], key: 'lang', label: 'Lang' },
  { box: [x + 97, 0, 9, 9], key: 'sheet', label: 'Sheet', value: '{sheet}/{sheets}' },
];
/** Legal owner and logo, its value in the middle of box `box`. */
const owner = (box: Cell['box']): Cell => ({ box, key: 'legal owner', at: [box[2] / 2, box[3] / 2 + 1.2], look: { align: 'center' } });

/**
 * The built-in title blocks: ISO 7200 compact (180 × 27, the default) and with the names on a line of their own
 * (180 × 36, room for the legal owner, a free cell top right), a small one-row block, the border only.
 */
export const PRESETS: Record<string, TitleBlock> = {
  iso: preset('iso', 'ISO 7200 (180 × 27)', [180, 27], [
    { box: [0, 18, 32, 9], key: 'responsible dept', label: 'Responsible dept.' },
    { box: [32, 18, 42, 9], key: 'technical reference', label: 'Technical reference' },
    { box: [74, 18, 61, 9], key: 'document type', label: 'Document type' },
    { box: [135, 18, 45, 9], key: 'document status', label: 'Document status' },
    owner([0, 0, 32, 18]),
    { box: [32, 9, 42, 9], key: 'created by', label: 'Created by' },
    { box: [32, 0, 42, 9], key: 'approved by', label: 'Approved by' },
    ...isoLower(74),
  ]),
  iso36: preset('iso36', 'ISO 7200 with names (180 × 36)', [180, 36], [
    { box: [0, 27, 32, 9], key: 'responsible dept', label: 'Responsible dept.' },
    { box: [32, 27, 42, 9], key: 'technical reference', label: 'Technical reference' },
    { box: [74, 27, 42, 9], key: 'created by', label: 'Created by' },
    { box: [116, 27, 42, 9], key: 'approved by', label: 'Approved by' },
    { box: [158, 27, 22, 9] },
    owner([0, 0, 74, 27]),
    { box: [74, 18, 55, 9], key: 'document type', label: 'Document type' },
    { box: [129, 18, 51, 9], key: 'document status', label: 'Document status' },
    ...isoLower(74),
  ]),
  // the customer small at the title cell's top right (a label's place and size)
  small: preset('small', 'Small title block (140 × 10)', [140, 10], [
    { box: [0, 0, 60, 10], key: 'title', label: 'Title' },
    { box: [0, 0, 60, 10], key: 'customer', at: [58.8, 7.6], look: { size: 1.8, align: 'right' } },
    { box: [60, 0, 30, 10], key: 'created by', label: 'Created by' },
    { box: [90, 0, 13, 10], key: 'scale', label: 'Scale', value: '{scale}' },
    { box: [103, 0, 12, 10], key: 'sheet', label: 'Sheet', value: '{sheet}/{sheets}' },
    { box: [115, 0, 25, 10], key: 'date', label: 'Date', value: '{date}' },
  ]),
  none: preset('none', 'No title block', [0, 0], []),
};

/** The title blocks to choose from: the presets (as edited in `doc`), then those made in it. */
export const titleBlocks = (doc: Doc): TitleBlock[] => [...Object.values(PRESETS).map((p) => doc.titleBlocks?.find((b) => b.id === p.id) ?? p), ...(doc.titleBlocks ?? []).filter((b) => !(b.id in PRESETS))];

/** `doc` keeping title block `b` (an edited preset under its id). */
export const withBlock = (doc: Doc, b: TitleBlock): Doc => {
  const list = doc.titleBlocks ?? [];
  return { ...doc, titleBlocks: list.some((x) => x.id === b.id) ? list.map((x) => (x.id === b.id ? b : x)) : [...list, b] };
};

/** Title block `id` of `doc` (gone: the ISO one). */
export const titleBlockOf = (doc: Doc, id: string): TitleBlock => doc.titleBlocks?.find((b) => b.id === id) ?? PRESETS[id] ?? PRESETS.iso;

/** Variables filled in by themselves, in any case (the title is the page's name, typed as a value). */
export const AUTO = ['scale', 'sheet', 'sheets', 'date', 'name', 'documentname', 'lastsaved'];

/** The {variables} a text on page `s` can hold: those filled in by themselves, then its title block's values. */
export const textVariables = (doc: Doc, s: Sheet) => [...new Set(['title', 'scale', 'sheet', 'sheets', 'date', 'documentName', 'lastSaved', ...variables(titleBlockOf(doc, s.titleBlock).texts)])];

/** A variable's value when a page types none. */
export const FIELDS: Record<string, string> = {};

/** The {variables} in `texts`, each once, in order (`AUTO` ones left out: they fill in by themselves; `{$…}` is a parameter's value). */
export const variables = (texts: { text: string }[]) => [...new Set(texts.flatMap((t) => [...t.text.matchAll(/\{([^{}$]+)\}/g)].map((m) => m[1].trim())))].filter((k) => !AUTO.includes(k.toLowerCase()));

/** Sheet `s` with variable `key` set to `text`: the title renames it (not to nothing), a default value is left out. */
export function withValue(s: Sheet, key: string, text: string): Sheet {
  if (key === 'title') return text.trim() ? { ...s, name: text } : s;
  const { [key]: _, ...rest } = s.fields;
  return { ...s, fields: text === (FIELDS[key] ?? '') ? rest : { ...rest, [key]: text } };
}

/**
 * `sheets` with variable `key` set to `text` on sheets `ids`, and on from each to the sheets after it that had the same
 * value (a page's own value stays); the title only on those.
 */
export function withValueOnward(sheets: Sheet[], ids: string[], key: string, text: string): Sheet[] {
  const set = new Set(ids);
  if (key !== 'title')
    for (const id of ids) {
      const k = sheets.findIndex((s) => s.id === id);
      const was = fieldOf(sheets[k], key);
      for (const s of sheets.slice(k + 1)) if (fieldOf(s, key) === was) set.add(s.id);
    }
  return sheets.map((s) => (set.has(s.id) ? withValue(s, key, text) : s));
}

/** Variable `key`'s value on sheet `s`: the title its name, else typed or its default. */
export const fieldOf = (s: Sheet, key: string) => (key === 'title' ? s.name : (s.fields[key] ?? FIELDS[key] ?? ''));

/**
 * A sheet's border (if its title block has one) and title block `block`: their lines (paper mm), the block's texts (ids `hdr:` and the text's),
 * variables not filled in, and its pictures; `origin`: the block's bottom left there (its own page's sketches go there).
 */
export function frame(s: Sheet, block: TitleBlock): { lines: P2[][]; texts: SheetText[]; images: PageImage[]; origin: P2 } {
  const [w, h] = paperSize(s);
  const [x0, y0, x1, y1] = [FRAME.left, FRAME.margin, w - FRAME.margin, h - FRAME.margin];
  const [ox, oy] = s.blockAt ?? [x1 - block.size[0], y0];
  const at = ([x, y]: P2): P2 => [ox + x, oy + y];
  return {
    origin: at([0, 0]),
    lines: [...((s.border ?? block.border) ? [[[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]] as P2[]] : []), ...block.lines.map(([a, b]) => [at(a), at(b)])],
    texts: block.texts.map((t) => ({ ...t, id: `hdr:${t.id}`, at: at(t.at) })),
    images: block.images.map((im) => ({ ...im, at: at(im.at) })),
  };
}

/**
 * Views placed automatically in first-angle projection (ISO): front top left, the top view below it, the view from the
 * left to its right, the angled one in the corner left; `sizes`: each view's width and height at 1:1. The largest
 * standard scale at which all fit in the sheet's frame above its title block (`block` mm high), the grid in its middle, `gap` between
 * views; `at`: each view's middle. Null when nothing fits even at the smallest scale.
 */
export function autoLayout(sizes: Partial<Record<ViewDir, P2>>, paper: P2, block = PRESETS.iso.size[1]): { scale: number; at: Partial<Record<ViewDir, P2>> } | null {
  const size = (d: ViewDir): P2 => sizes[d] ?? [0, 0];
  const cols = [Math.max(size('front')[0], size('top')[0]), Math.max(size('left')[0], size('iso')[0])];
  const rows = [Math.max(size('front')[1], size('left')[1]), Math.max(size('top')[1], size('iso')[1])];
  const [x0, x1] = [FRAME.left + FRAME.gap, paper[0] - FRAME.margin - FRAME.gap];
  const [y0, y1] = [FRAME.margin + block + FRAME.gap, paper[1] - FRAME.margin - FRAME.gap];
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

/** Where a design is: its file's name (no extension), when it was saved last (null: not yet); how dates are written (see `dateText`). */
export type DesignFile = { name: string; saved: Date | null; dateFormat?: string };

/** How {date} is written unless this computer says otherwise (Settings). */
export const DATE_FORMAT = 'YYYY MM. DD.';
/** Date `d` written in `format`: YYYY, MM, DD, HH, mm, ss its parts (local time), the rest as it stands. */
export const dateText = (d: Date, format = DATE_FORMAT) => {
  const two = (n: number) => String(n).padStart(2, '0');
  const parts: Record<string, string> = { YYYY: String(d.getFullYear()), MM: two(d.getMonth() + 1), DD: two(d.getDate()), HH: two(d.getHours()), mm: two(d.getMinutes()), ss: two(d.getSeconds()) };
  return format.replace(/YYYY|MM|DD|HH|mm|ss/g, (k) => parts[k]);
};

/** The id of a page's linear scale, as one thing on it (see `Sheet.scaleBar`). */
export const SCALE_BAR = 'scale-bar';
/** The id of drawing `view`'s squircle behind its shadows, as one thing on the page (see `SheetView.backdrop`). */
export const backdropId = (view: string) => `${view}:squircle`;
/** The drawing whose squircle `id` is, else null. */
export const backdropView = (id: string) => (id.endsWith(':squircle') ? id.slice(0, -':squircle'.length) : null);

/** Whether drawing `v` is seen straight (not turned, angled or in perspective): measured in it, its scale is the page's. */
export const straightView = (v: SheetView) => !v.perspective && !v.orbit[0] && !v.orbit[1] && v.dir !== 'iso';

/**
 * `text` on sheet `sheet` with its variables filled in (`AUTO`, in any case): {scale} (each straight drawing's, once,
 * in order), {sheet}, {sheets} (hidden sheets not counted), {date} (in `file`'s format), {name}, {documentName} and
 * {lastSaved} (of `file`; "–" not yet), {title}, the others its values; then `params` fills in parameters (see
 * `withParams`), also in those values.
 */
export function filled(text: string, sheet: Sheet, sheets: Sheet[], params: (text: string) => string = (t) => t, date = new Date(), file: DesignFile = { name: '', saved: null }): string {
  const scales = [...new Set(sheet.views.filter(straightView).map((v) => scaleText(v.scale)))];
  const shown = sheets.filter((s) => !s.hidden);
  const format = file.dateFormat ?? DATE_FORMAT;
  const values: Record<string, string> = { scale: scales.join(', '), sheet: String(shown.indexOf(sheet) + 1 || '–'), sheets: String(shown.length), date: dateText(date, format), name: sheet.name, documentname: file.name, lastsaved: file.saved ? dateText(file.saved, `${format} HH:mm`) : '–' };
  return params(text.replace(/\{([^{}$]+)\}/g, (_, k: string) => values[k.trim().toLowerCase()] ?? fieldOf(sheet, k.trim())));
}

/** A page's paper and title block, and their values. */
export type PageLook = Pick<Sheet, 'paper' | 'landscape' | 'titleBlock' | 'fields'>;
/** What a first page looks like. */
export const FIRST_PAGE: PageLook = { paper: 'A3', landscape: true, titleBlock: 'iso', fields: {} };

/** A new sheet named `name` (also its title) looking like `look`. */
export const newSheet = (name: string, look: PageLook = FIRST_PAGE, views: SheetView[] = []): Sheet => ({ id: newId(), name, ...look, hidden: false, views, texts: [], dims: [] });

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

/** A drawing's section that cuts nothing. */
export const NO_CUT: ViewCut = { sections: { x: [null, null], y: [null, null], z: [null, null] }, inverted: { x: false, y: false, z: false }, custom: [] };

/** Which objects a view shows (see `SheetView`). */
export type Shown = Pick<SheetView, 'show' | 'hide' | 'fresh'>;

/**
 * A new sheet named `name` looking like `look` with front, top, side and angled views of `objects` (their world box
 * `lo`–`hi`, in the axes of `group`, the world's if null), placed by `autoLayout` above its title block (`block` mm
 * high), seen along those axes.
 */
export function autoSheet(name: string, objects: Shown, lo: V3, hi: V3, look: PageLook = FIRST_PAGE, block = PRESETS.iso.size[1], group: string | null = null) {
  const layout = autoLayout(boxSizes(lo, hi), paperSize(look), block);
  const views: SheetView[] = AUTO_VIEWS.map((dir) => ({ id: newId(), ...objects, dir, scale: layout?.scale ?? SCALES.at(-1)!, at: layout?.at[dir] ?? [0, 0], hiddenLines: false, locked: null, cut: NO_CUT, joints: {}, group, orbit: [0, 0], perspective: false }));
  return newSheet(name, look, views);
}

/** Body or group `id`'s group, null at the top. */
const upOf = (doc: Doc, id: string) => parentOf(doc, doc.bodies.find((b) => b.id === id)?.group ?? doc.groups.find((g) => g.id === id)?.parent ?? null);

/** Whether view `v` shows body or group `id`: the nearest of it and its groups listed decides, none: `fresh`. */
export function showsIn(doc: Doc, v: Shown, id: string): boolean {
  for (let at: string | null = id; at; at = upOf(doc, at)) {
    if (v.hide.includes(at)) return false;
    if (v.show.includes(at)) return true;
  }
  return v.fresh;
}

/** The bodies view `v` shows. */
export const shownBodies = (doc: Doc, v: Shown) => doc.bodies.filter((b) => showsIn(doc, v, b.id)).map((b) => b.id);

/** View `v` with body or group `id` shown (`on`) or hidden, all inside it too (their own entries go); kept when `fresh` changes. */
export function withShown<T extends Shown>(doc: Doc, v: T, id: string, on: boolean): T {
  const inside = (o: string) => {
    for (let at: string | null = o; at; at = upOf(doc, at)) if (at === id) return true;
    return false;
  };
  const [show, hide] = [v.show.filter((o) => !inside(o)), v.hide.filter((o) => !inside(o))];
  return on ? { ...v, show: [...show, id], hide } : { ...v, show, hide: [...hide, id] };
}

/** Where view `v` looks from and its right, in the axes it is seen along (its `dir` turned by its `orbit`). */
export function viewAxes(v: Pick<SheetView, 'dir' | 'orbit'>): { eye: V3; right: V3 } {
  const [yaw, pitch] = v.orbit;
  const e0 = EYES[v.dir];
  const n = Math.hypot(...e0);
  const [eye, right] = [turned(e0.map((c) => c / n) as V3, [0, 0, 1], yaw), turned(VIEW_X[v.dir], [0, 0, 1], yaw)];
  return { eye: turned(eye, right, -pitch), right };
}

/** A drawing for sheet `s`: from the front, the objects, section, joints and scale of its first drawing (none: all at 1:1), in the middle of its paper. */
export function newView(s: Sheet): SheetView {
  const [w, h] = paperSize(s);
  const first = s.views[0];
  const like = first ? { show: first.show, hide: first.hide, fresh: first.fresh, cut: first.cut, joints: first.joints, group: first.group } : { show: [], hide: [], fresh: true, cut: NO_CUT, joints: {}, group: null };
  return { id: newId(), ...like, dir: 'front', scale: first?.scale ?? 1, at: [(FRAME.left + w - FRAME.margin) / 2, h / 2], hiddenLines: false, locked: null, orbit: [0, 0], perspective: false };
}
