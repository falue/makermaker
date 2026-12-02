import { arcOf, biarcs, bounds, segments, type DrawnProfile } from '../doc/profiles';
import type { Curve } from '../doc/types';

type P2 = [number, number];

/**
 * One cut: a loop of corners with its sides' curves (side i from corner i to i + 1; arcs exact), or a circle (kept as
 * one); `hole`: inside the outline; `open`: a path from its first point to its last (a sketch's line), not closed;
 * `mark`: a line drawn, not cut (where a slanted part meets the face: for sanding, for orientation); `key`: a line of
 * the key drawing (which piece is where), orange like the names, neither cut nor marked; `thick`: its sheet's thickness (mm).
 */
export type Cut = { hole: boolean; pts: P2[]; curves: (Curve | null)[]; circle?: { c: P2; r: number }; open?: boolean; mark?: boolean; key?: boolean; /** drawn broken, still one line */ dash?: Dash; thick?: number };
export type Dash = 'dashed' | 'dotted' | 'dashdot';
/** Each dash pattern, mm on and off (a dot: 0 long). */
const DASHES: Record<Dash, number[]> = { dashed: [3, 1.5], dotted: [0, 1], dashdot: [3, 1, 0, 1] };

/** A sketch's shapes (mm, in its plane) as cuts, y down as the writers take them: circles as one, lines open; construction lines left out. */
export function sketchCuts(shapes: DrawnProfile[]): Cut[] {
  const down = ([u, v]: P2): P2 => [u, -v];
  return shapes.flatMap((q): Cut[] => {
    if (q.construction) return [];
    if (q.kind === 'circle') return [{ hole: false, pts: [], curves: [], circle: { c: down([q.x, q.y]), r: q.d / 2 } }];
    const sides = segments(q);
    if (!sides.length) return [];
    const open = q.kind === 'line';
    const curves = sides.map(({ c }) => (!c ? null : 'mid' in c ? { mid: down(c.mid) } : { c1: down(c.c1), c2: down(c.c2) }));
    return [{ hole: false, pts: [...sides.map((g) => down(g.a)), ...(open ? [down(sides.at(-1)!.b)] : [])], curves, ...(open ? { open } : {}) }];
  });
}

const f = (x: number) => +x.toFixed(4);

/** A piece's name on the sheet: its baseline's left end (y down), its height (mm). */
export type Label = { at: P2; text: string; size: number; turn?: number };

/** A label's box: its letters taken as 0.6 of its height wide. */
const labelBox = (l: Label) => [l.at[0], l.at[1] - l.size, l.at[0] + l.text.length * l.size * 0.6, l.at[1] + l.size * 0.25];

/** The cuts' and labels' box (min x, min y, max x, max y). */
export function boxOf(cuts: Cut[], labels: Label[] = []) {
  const all = [...cuts.map((c) => (c.circle ? [c.circle.c[0] - c.circle.r, c.circle.c[1] - c.circle.r, c.circle.c[0] + c.circle.r, c.circle.c[1] + c.circle.r] : bounds({ kind: 'polygon', pts: c.pts, curves: c.curves, r: 0, rot: 0 }))), ...labels.map(labelBox)];
  return [0, 1, 2, 3].map((k) => (k < 2 ? Math.min : Math.max)(...all.map((b) => b[k])));
}

/** `c` moved by (dx, dy). */
function moved(c: Cut, dx: number, dy: number): Cut {
  const m = ([x, y]: P2): P2 => [x + dx, y + dy];
  const curves = c.curves.map((k) => (!k ? null : 'mid' in k ? { mid: m(k.mid) } : { c1: m(k.c1), c2: m(k.c2) }));
  return { ...c, pts: c.pts.map(m), curves, ...(c.circle ? { circle: { c: m(c.circle.c), r: c.circle.r } } : {}) };
}

/**
 * A piece placed on a sheet: its cuts and its name over them, `notes`: more text on it (a key drawing's numbers);
 * `shift`: how far it was moved there; `from`: its place among the pieces given.
 */
export type Placed = { label: Label; cuts: Cut[]; notes: Label[]; shift: P2; from: number };

/**
 * Pieces side by side on one sheet: in rows, tallest first, the rows about as wide as the sheet is tall; `gap` mm
 * between them, each one's name `text` mm high over its top left.
 */
export function sheetOf(pieces: { name: string; cuts: Cut[]; notes?: Label[] }[], gap = 20, text = 4): Placed[] {
  const sized = pieces.flatMap((p, from) => {
    if (!p.cuts.length) return [];
    const [x0, y0, x1, y1] = boxOf(p.cuts, p.notes);
    // as wide as its name at least: names of small pieces side by side do not run into each other
    const name = labelBox({ at: [0, 0], text: p.name, size: text });
    return [{ ...p, from, x0, y0, w: Math.max(x1 - x0, name[2]), h: y1 - y0 + text + 1 }];
  });
  const area = sized.reduce((n, p) => n + (p.w + gap) * (p.h + gap), 0);
  const width = Math.max(...sized.map((p) => p.w), Math.sqrt(area));
  const out: Placed[] = [];
  let [x, y, row] = [0, 0, 0];
  for (const p of sized.sort((a, b) => b.h - a.h)) {
    if (x > 0 && x + p.w > width) [x, y, row] = [0, y + row + gap, 0];
    const shift: P2 = [x - p.x0, y + text + 1 - p.y0];
    const notes = (p.notes ?? []).map((l) => ({ ...l, at: [l.at[0] + shift[0], l.at[1] + shift[1]] as P2 }));
    out.push({ label: { at: [x, y + text], text: p.name, size: text }, cuts: p.cuts.map((c) => moved(c, ...shift)), notes, shift, from: p.from });
    [x, row] = [x + p.w + gap, Math.max(row, p.h)];
  }
  return out;
}

export const xml = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** A side's arc: radius, more than half round, running with rising angle (as SVG's flags have it); null: straight or a bezier. */
function arcFlags(a: P2, c: Curve | null, b: P2) {
  const arc = c && 'mid' in c ? arcOf(a, c.mid, b) : null;
  return arc && { r: arc.r, large: Math.abs(arc.a1 - arc.a0) > Math.PI, rising: arc.a1 > arc.a0, turn: arc.a1 - arc.a0 };
}

/** One cut as an SVG element: arcs as arcs, beziers as cubics. */
export function svgShape(c: Cut) {
  const shape = svgPath(c);
  return c.dash ? shape.replace('/>', ` stroke-dasharray="${DASHES[c.dash].map(f).join(' ')}" stroke-linecap="round"/>`) : shape;
}

function svgPath(c: Cut) {
  if (c.circle) return `<circle cx="${f(c.circle.c[0])}" cy="${f(c.circle.c[1])}" r="${f(c.circle.r)}"/>`;
  const sides = (c.open ? c.pts.slice(0, -1) : c.pts).map((a, i) => {
    const [b, k] = [c.pts[(i + 1) % c.pts.length], c.curves[i]];
    const arc = arcFlags(a, k, b);
    if (arc) return `A${f(arc.r)} ${f(arc.r)} 0 ${+arc.large} ${+arc.rising} ${f(b[0])} ${f(b[1])}`;
    return k && 'c1' in k ? `C${f(k.c1[0])} ${f(k.c1[1])} ${f(k.c2[0])} ${f(k.c2[1])} ${f(b[0])} ${f(b[1])}` : `L${f(b[0])} ${f(b[1])}`;
  });
  if (c.open) return `<path d="M${f(c.pts[0][0])} ${f(c.pts[0][1])}${sides.join('')}"/>`;
  return `<path d="M${f(c.pts[0][0])} ${f(c.pts[0][1])}${sides.slice(0, -1).join('')}${sides.at(-1)!.startsWith('L') ? '' : sides.at(-1)}Z"/>`;
}

/** Not lasered (key drawings, names): orange, SVG and DXF (ACI). */
const ORANGE = ['#ff8000', 30] as const;

/**
 * A cut's layer and colour (SVG, DXF ACI): key lines orange, marks green, cuts by their sheet's thickness (1 mm cyan,
 * 3 mm blue, 8 mm red, others magenta; none known: red).
 */
function colourOf(c: Cut): [string, string, number] {
  if (c.key) return ['KEY', ...ORANGE];
  if (c.mark) return ['MARK', '#00ff00', 3];
  if (c.thick === undefined) return ['CUT', '#ff0000', 1];
  const sheets: [number, string, number][] = [[1, '#00ffff', 4], [3, '#0000ff', 5], [8, '#ff0000', 1]];
  const [, svg, aci] = sheets.find(([mm]) => Math.abs(mm - c.thick!) < 0.05) ?? [0, '#ff00ff', 6];
  return [`CUT_${String(+c.thick.toFixed(1)).replace('.', '_')}MM`, svg, aci];
}

/** The cuts, each colour (see `colourOf`) in a group of its own (`stroke` mm wide): cuts first, then marks, then key lines; indented by `pad`. */
function svgCuts(cuts: Cut[], stroke: number, pad: string) {
  const groups = new Map<string, Cut[]>();
  const rank = (c: Cut) => (c.key ? 2 : c.mark ? 1 : 0);
  for (const c of [...cuts].sort((a, b) => rank(a) - rank(b))) {
    const colour = colourOf(c)[1];
    groups.set(colour, [...(groups.get(colour) ?? []), c]);
  }
  return [...groups].map(([colour, of]) => `\n${pad}<g fill="none" stroke="${colour}" stroke-width="${f(stroke)}">\n${pad}  ${of.map(svgShape).join(`\n${pad}  `)}\n${pad}</g>`).join('');
}

/** A text in orange (not lasered), `pad` before it. */
const svgText = (l: Label, pad: string) => `\n${pad}<text x="${f(l.at[0])}" y="${f(l.at[1])}" font-size="${f(l.size)}" font-family="sans-serif" fill="${ORANGE[0]}">${xml(l.text)}</text>`;

/** An SVG document `margin` around `box` (min x, min y, max x, max y; mm) holding `body`. */
const svgFile = ([x0, y0, x1, y1]: number[], margin: number, body: string) => `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${f(x1 - x0 + 2 * margin)}mm" height="${f(y1 - y0 + 2 * margin)}mm" viewBox="${f(x0 - margin)} ${f(y0 - margin)} ${f(x1 - x0 + 2 * margin)} ${f(y1 - y0 + 2 * margin)}">${body}
</svg>
`;

/** An SVG of the cuts at 1:1 in mm (`margin` around them): 1 pt lines (`stroke` mm), coloured as `colourOf` says. */
export const svgOf = (cuts: Cut[], margin = 2, stroke = 25.4 / 72) => svgFile(boxOf(cuts), margin, svgCuts(cuts, stroke, '  '));

/** An SVG of a sheet (see `sheetOf`): each piece a group (named by its id) of its cuts and its name in orange. */
export function sheetSvg(pieces: Placed[], margin = 2, stroke = 25.4 / 72): string {
  const taken = new Set<string>();
  const id = (name: string) => {
    const base = name.replace(/[^\w-]+/g, '_').replace(/^(?=\d|-|$)/, 'p');
    let out = base;
    for (let k = 2; taken.has(out); k++) out = `${base}_${k}`;
    return taken.add(out), out;
  };
  const groups = pieces.map(({ label, cuts, notes }) => `\n  <g id="${id(label.text)}">${svgCuts(cuts, stroke, '    ')}${[label, ...notes].map((l) => svgText(l, '    ')).join('')}\n  </g>`);
  return svgFile(boxOf(pieces.flatMap((p) => p.cuts), pieces.flatMap((p) => [p.label, ...p.notes])), margin, groups.join(''));
}

/**
 * A DXF (R12, mm) of the cuts: closed (or open) polylines (arcs as bulges, beziers as arcs within 1 µm) and circles,
 * y up as DXF has it, broken ones with their line type, on the layers and in the colours `colourOf` gives (cuts on a layer
 * per thickness); the labels as text on layer LABEL in `labelColour` (orange); `layerOf`: a cut's layer and colour instead. Written whole
 * as AutoCAD R12 writes it, for strict readers (Illustrator): its version, line type, layer and text style tables, an
 * empty blocks section, codes right-aligned, CRLF, letters outside ASCII as \U+ escapes.
 */
export function dxfOf(cuts: Cut[], labels: Label[] = [], layerOf?: (c: Cut) => [string, number], labelColour: number = ORANGE[1]): string {
  const out: (string | number)[] = [];
  const layers = new Map<string, number>(labels.length ? [['LABEL', labelColour]] : []);
  for (const c of cuts) {
    const [layer, colour] = layerOf?.(c) ?? [colourOf(c)[0], colourOf(c)[2]];
    if (!layers.has(layer)) layers.set(layer, colour);
    const type = c.dash ? [6, c.dash.toUpperCase()] : [];
    if (c.circle) {
      out.push(0, 'CIRCLE', 8, layer, ...type, 62, colour, 10, f(c.circle.c[0]), 20, f(-c.circle.c[1]), 30, 0, 40, f(c.circle.r));
      continue;
    }
    out.push(0, 'POLYLINE', 8, layer, ...type, 62, colour, 66, 1, 10, 0, 20, 0, 30, 0, 70, c.open ? 0 : 1);
    const vertex = ([x, y]: P2, bulge = 0) => out.push(0, 'VERTEX', 8, layer, 10, f(x), 20, f(-y), 30, 0, ...(bulge ? [42, +bulge.toFixed(9)] : []));
    // a bulge: tan of a quarter of the arc's angle, counter-clockwise positive (y flipped: turned round)
    const bulge = (a: P2, k: Curve | null, b: P2) => {
      const arc = arcFlags(a, k, b);
      return arc ? -Math.tan(arc.turn / 4) : 0;
    };
    c.pts.forEach((a, i) => {
      // an open path's last point ends it
      if (c.open && i === c.pts.length - 1) return vertex(a);
      const [b, k] = [c.pts[(i + 1) % c.pts.length], c.curves[i]];
      if (!k || !('c1' in k)) return vertex(a, bulge(a, k, b));
      // a bezier as arcs within 1 µm
      const bez = (t: number, d = 0): P2 => [0, 1].map((m) => (d ? 3 * (1 - t) ** 2 * (k.c1[m] - a[m]) + 6 * (1 - t) * t * (k.c2[m] - k.c1[m]) + 3 * t ** 2 * (b[m] - k.c2[m]) : (1 - t) ** 3 * a[m] + 3 * (1 - t) ** 2 * t * k.c1[m] + 3 * (1 - t) * t ** 2 * k.c2[m] + t ** 3 * b[m])) as P2;
      const fit = biarcs((t) => bez(t), (t) => bez(t, 1));
      fit.curves.forEach((c, j) => vertex(fit.pts[j], bulge(fit.pts[j], c, fit.pts[j + 1])));
    });
    out.push(0, 'SEQEND', 8, layer);
  }
  const ascii = (t: string) => [...t].map((ch) => (ch.charCodeAt(0) < 128 ? ch : `\\U+${ch.codePointAt(0)!.toString(16).toUpperCase().padStart(4, '0')}`)).join('');
  for (const l of labels) out.push(0, 'TEXT', 8, 'LABEL', 62, labelColour, 10, f(l.at[0]), 20, f(-l.at[1]), 30, 0, 40, f(l.size), 1, ascii(l.text), ...(l.turn ? [50, f(l.turn)] : []), 7, 'STANDARD');
  const table = (name: string, rows: (string | number)[][]) => [0, 'TABLE', 2, name, 70, rows.length, ...rows.flat(), 0, 'ENDTAB'];
  const head = [
    ...[0, 'SECTION', 2, 'HEADER', 9, '$ACADVER', 1, 'AC1009', 9, '$DWGCODEPAGE', 3, 'ANSI_1252', 9, '$INSUNITS', 70, 4, 0, 'ENDSEC'],
    ...[0, 'SECTION', 2, 'TABLES'],
    ...table('LTYPE', [
      [0, 'LTYPE', 2, 'CONTINUOUS', 70, 0, 3, 'Solid line', 72, 65, 73, 0, 40, 0],
      // on positive, off negative
      ...(Object.entries(DASHES) as [Dash, number[]][]).map(([name, d]) => [0, 'LTYPE', 2, name.toUpperCase(), 70, 0, 3, name, 72, 65, 73, d.length, 40, f(d.reduce((a, b) => a + b, 0)), ...d.flatMap((x, i) => [49, f(i % 2 ? -x : x)])]),
    ]),
    ...table('LAYER', [['0', 7], ...layers].map(([name, colour]) => [0, 'LAYER', 2, name, 70, 0, 62, colour, 6, 'CONTINUOUS'])),
    ...table('STYLE', [[0, 'STYLE', 2, 'STANDARD', 70, 0, 40, 0, 41, 1, 50, 0, 71, 0, 42, 2.5, 3, 'txt', 4, '']]),
    ...[0, 'ENDSEC', 0, 'SECTION', 2, 'BLOCKS', 0, 'ENDSEC', 0, 'SECTION', 2, 'ENTITIES'],
  ];
  const all = [...head, ...out, 0, 'ENDSEC', 0, 'EOF'];
  // pairs of lines: the code right-aligned in three, then its value
  return all.map((v, k) => (k % 2 ? String(v) : String(v).padStart(3))).join('\r\n') + '\r\n';
}


/**
 * Pieces as SVG or DXF files: all on one sheet (named `sheet`), or (`apart`) each a file of its own, named after it
 * (up to a " · " note, made unique).
 */
export function cutFiles(pieces: { name: string; cuts: Cut[]; notes?: Label[] }[], format: 'svg' | 'dxf', apart = false): { name: string; text: string }[] {
  const write = (sheet: Placed[]) => (format === 'svg' ? sheetSvg(sheet) : dxfOf(sheet.flatMap((p) => p.cuts), sheet.flatMap((p) => [p.label, ...p.notes])));
  if (!apart) return pieces.length ? [{ name: 'sheet', text: write(sheetOf(pieces)) }] : [];
  const taken = new Map<string, number>();
  return pieces.flatMap((p) => {
    if (!p.cuts.length) return [];
    const base = p.name.split(' · ')[0].replace(/[^\w.-]+/g, '_') || 'piece'; // its name, not its notes
    const n = (taken.get(base) ?? 0) + 1;
    taken.set(base, n);
    return [{ name: n > 1 ? `${base}_${n}` : base, text: write(sheetOf([p])) }];
  });
}

/**
 * A sheet drawn to look at (not to cut): each piece's faces filled (`faces`, by the pieces given to `sheetOf`: white, more
 * orange the more they stretch, full at `full`: 0.1 is 10 %), its cuts dark red, its folds dashed green, key lines dark grey, its texts;
 * lines one pixel wide at any size.
 */
export function previewSvg(pieces: Placed[], faces: { loops: P2[][]; stretch: number }[][], full = 0.1): string {
  const shade = (s: number) => `hsl(24 95% ${Math.round(100 - Math.min(1, s / full) * 38)}%)`;
  const path = (loops: P2[][], [dx, dy]: P2) => loops.map((l) => `M${l.map(([x, y]) => `${f(x + dx)} ${f(y + dy)}`).join('L')}Z`).join('');
  const fills = pieces.flatMap((p) => (faces[p.from] ?? []).map((g) => `<path d="${path(g.loops, p.shift)}" fill="${shade(g.stretch)}" fill-rule="evenodd"/>`));
  const lines = (kind: 'cut' | 'mark' | 'key') => pieces.flatMap((p) => p.cuts.filter((c) => (c.mark ? 'mark' : c.key ? 'key' : 'cut') === kind).map(svgShape)).join('');
  const labels = pieces.flatMap((p) => [p.label, ...p.notes]).map((l) => `<text x="${f(l.at[0])}" y="${f(l.at[1])}" font-size="${f(l.size)}" font-family="sans-serif" fill="#333">${xml(l.text)}</text>`);
  const [x0, y0, x1, y1] = boxOf(pieces.flatMap((p) => p.cuts), pieces.flatMap((p) => [p.label, ...p.notes]));
  const m = Math.max(x1 - x0, y1 - y0) * 0.02;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${f(x0 - m)} ${f(y0 - m)} ${f(x1 - x0 + 2 * m)} ${f(y1 - y0 + 2 * m)}">${fills.join('')}<g fill="none" stroke="#b42318" stroke-width="1">${lines('cut')}</g><g fill="none" stroke="#16a34a" stroke-width="1" stroke-dasharray="4 3">${lines('mark')}</g><g fill="none" stroke="#333" stroke-width="1">${lines('key')}</g>${labels.join('')}</svg>`;
}
