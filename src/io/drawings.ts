import { strToU8, zlibSync } from 'fflate';
import { arcOf } from '../doc/profiles';
import type { SheetView } from '../doc/types';
import { BOLD_STROKE, builtIn, cssFamily, FONTS, strokedBold, type Frame, type TextLine } from '../doc/text';
import type { DrawLine, ViewDrawing } from '../kernel/drawing';
import { boxOf, dxfOf, svgShape, xml, type Cut } from './cutfile';
import type { Pixels } from './raster';
import { fontMetrics } from './sfnt';

type P2 = [number, number];

/** Pens (ISO 128): a view's seen edges medium (those within a part's face thin), its cut faces' outlines thick, its hidden ones thin dashed, its cut faces' hatching and dimensions thin, what is drawn on the sheet medium. */
export const PENS = { seen: { width: 0.35 }, inner: { width: 0.25 }, section: { width: 0.7 }, hidden: { width: 0.25, dash: [3, 1.5] }, hatch: { width: 0.18 }, dim: { width: 0.25 }, tick: { width: 0.5 }, drawn: { width: 0.35 } } as const;
export type Pen = keyof typeof PENS;

/** A line's own look on a page (a drawn shape's pen, see `LinePen`): width (mm), colour, dashes. */
export type LineLook = { width: number; color: string; dash: 'dashed' | 'dotted' | 'dashdot' | null };

/**
 * A sheet as it goes on paper (mm, y up from its bottom left): its lines with their pens (or their own look), its
 * texts' lines as laid out (see `layout`) and what is drawn with them (`framesOf`: over the lines, under the texts),
 * its pictures (bottom left, size mm, data URL).
 */
/** Triangles (paper mm, x, y per corner) filled in one colour: a drawing's shading. */
export type Fill = { tris: number[]; color: string };
export type Page = { size: P2; lines: { cut: Cut; pen: Pen; look?: LineLook; fill?: boolean }[]; texts: TextLine[]; frames?: Frame[]; images: { at: P2; size: P2; src: string }[]; /** drawn first, in order (the later over the earlier) */ fills?: Fill[] };

/**
 * A page's lines by how they are drawn: each pen's (black), then each own look's; `dash`: mm on and off (dotted: a
 * dot each, with round ends; dash-dot: the dashed line's dash, then the dotted line's dot and its spacing) or null; `fill`: closed shapes filled in their colour too (an arrowhead).
 */
export function strokes(page: Page): { width: number; color: string; dash: number[] | null; fill: boolean; cuts: Cut[] }[] {
  const out = new Map<string, { width: number; color: string; dash: number[] | null; fill: boolean; cuts: Cut[] }>();
  for (const { cut, pen, look, fill = false } of page.lines) {
    const p = PENS[pen];
    const width = look?.width ?? p.width;
    const dash = look ? (look.dash === 'dashed' ? [3, 1.5].map((d) => d * Math.max(1, width / 0.35)) : look.dash === 'dotted' ? [0, 2.5 * width] : look.dash === 'dashdot' ? [3 * Math.max(1, width / 0.35), 2.5 * width, 0, 2.5 * width] : null) : 'dash' in p ? [...p.dash] : null;
    const color = look?.color ?? '#000000';
    const key = JSON.stringify([width, color, dash, fill]);
    (out.get(key) ?? out.set(key, { width, color, dash, fill, cuts: [] }).get(key)!).cuts.push(cut);
  }
  return [...out.values()];
}

/** Which of a font's four PDF faces a line's look takes. */
const face = (t: Pick<TextLine, 'bold' | 'italic'>) => +t.bold + 2 * +t.italic;

/** `c` with each point mapped by `f`, a circle's radius times `k`. */
export function mapCut(c: Cut, f: (p: P2) => P2, k = 1): Cut {
  const curves = c.curves.map((q) => (!q ? null : 'mid' in q ? { mid: f(q.mid) } : { c1: f(q.c1), c2: f(q.c2) }));
  return { ...c, pts: c.pts.map(f), curves, ...(c.circle ? { circle: { c: f(c.circle.c), r: c.circle.r * k } } : {}) };
}

/** The middle of a view's seen lines (model mm, in its picture plane); hidden ones lie within them. */
export function viewMiddle(lines: DrawLine[]): P2 {
  const seen = lines.filter((l) => !l.hidden);
  if (!seen.length) return [0, 0];
  const [x0, y0, x1, y1] = boxOf(seen);
  return [(x0 + x1) / 2, (y0 + y1) / 2];
}

/** A grey (0 black … 1 white) as #rrggbb. */
const grey = (k: number) => `#${Math.round(255 * Math.min(1, Math.max(0, k))).toString(16).padStart(2, '0').repeat(3)}`;

/** A view's shaded faces on the sheet (see `ViewDrawing.shading`), placed as `placedView` places its lines; `keep`: which triangles (by their middle). */
export function placedShading(view: Pick<SheetView, 'at' | 'scale'>, { lines, shading }: ViewDrawing, middle = viewMiddle(lines), keep: (p: P2) => boolean = () => true): Fill[] {
  const [mx, my] = middle;
  const faces = (shading ?? []).flatMap(({ tris, tone }) => {
    const out: number[] = [];
    for (let t = 0; t < tris.length; t += 6) {
      const pts = [0, 1, 2].map((j): P2 => [view.at[0] + (tris[t + 2 * j] - mx) * view.scale, view.at[1] + (tris[t + 2 * j + 1] - my) * view.scale]);
      if (keep([(pts[0][0] + pts[1][0] + pts[2][0]) / 3, (pts[0][1] + pts[1][1] + pts[2][1]) / 3])) out.push(...pts.flat());
    }
    return out.length ? [{ tris: out, color: grey(tone) }] : [];
  });
  return faces;
}

/**
 * The box of the light grey squircle behind a drawing's shaded faces `fills` (paper mm): their box plus `pad` of its
 * longer side all round, then `size` of that round its middle (the drawing pokes out in places).
 */
export function backdropBox(fills: Fill[], pad = 0.06, size = 0.75): [number, number, number, number] {
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const { tris } of fills)
    for (let i = 0; i < tris.length; i += 2) [x0, y0, x1, y1] = [Math.min(x0, tris[i]), Math.min(y0, tris[i + 1]), Math.max(x1, tris[i]), Math.max(y1, tris[i + 1])];
  const m = pad * Math.max(x1 - x0, y1 - y0);
  const [cx, cy, a, b] = [(x0 + x1) / 2, (y0 + y1) / 2, size * ((x1 - x0) / 2 + m), size * ((y1 - y0) / 2 + m)];
  return [cx - a, cy - b, cx + a, cy + b];
}

/** Whether paper point `p` lies in the squircle filling box `b` (|x/a|⁴ + |y/b|⁴ ≤ 1). */
export const inSquircle = (p: P2, [x0, y0, x1, y1]: [number, number, number, number]) =>
  ((2 * p[0] - x0 - x1) / (x1 - x0)) ** 4 + ((2 * p[1] - y0 - y1) / (y1 - y0)) ** 4 <= 1;

/** The squircle filling box `[x0, y0, x1, y1]` (paper mm), light grey, as a fan of triangles from its middle. */
export function squircle([x0, y0, x1, y1]: [number, number, number, number], color = '#f6f6f6', steps = 96): Fill {
  const [cx, cy, a, b] = [(x0 + x1) / 2, (y0 + y1) / 2, (x1 - x0) / 2, (y1 - y0) / 2];
  const at = (k: number): P2 => {
    const t = (2 * Math.PI * k) / steps;
    return [cx + a * Math.sign(Math.cos(t)) * Math.sqrt(Math.abs(Math.cos(t))), cy + b * Math.sign(Math.sin(t)) * Math.sqrt(Math.abs(Math.sin(t)))];
  };
  return { tris: Array.from({ length: steps }, (_, k) => [cx, cy, ...at(k), ...at(k + 1)]).flat(), color };
}

/**
 * A view on the sheet: its lines scaled around their middle (or `middle`, picture mm), which goes to its `at`; its parts' cut faces hatched
 * (`gap` paper mm apart), touching ones differently (see `hatchStyles`).
 */
export function placedView(view: Pick<SheetView, 'at' | 'scale'>, { lines, hatch }: ViewDrawing, gap = 2, middle = viewMiddle(lines)): Page['lines'] {
  const [mx, my] = middle;
  const f = ([x, y]: P2): P2 => [view.at[0] + (x - mx) * view.scale, view.at[1] + (y - my) * view.scale];
  const parts = hatch.map((tris) => tris.map((v, i) => (i % 2 ? view.at[1] + (v - my) * view.scale : view.at[0] + (v - mx) * view.scale)));
  const styles = hatchStyles(parts);
  const hatched = parts.flatMap((tris, k) => hatchLines(tris, gap * styles[k].gap, styles[k].flip)).map((pts) => ({ cut: { hole: false, pts, curves: [null], open: true }, pen: 'hatch' as const }));
  // hidden first, seen ones over them where they lie on each other, cut faces' outlines over those
  // seen through a see-through body: grey, as dark as it shows, under all the rest (the lightest first)
  const rank = (l: DrawLine) => (l.shade !== undefined ? -1 + l.shade : l.hidden ? 0 : l.section ? 2 : 1);
  const dark = (k: number) => grey(1 - k);
  return [
    ...hatched,
    ...[...lines]
      .sort((a, b) => rank(a) - rank(b))
      .map(({ hidden, section, shade, inner, ...c }) => ({ cut: mapCut(c, f, view.scale), pen: hidden ? ('hidden' as const) : section ? ('section' as const) : inner ? ('inner' as const) : ('seen' as const), ...(shade !== undefined && !hidden ? { look: { width: PENS[inner ? 'inner' : 'seen'].width, color: dark(shade), dash: null } } : {}) })),
  ];
}

/** A cut as points along it (arcs and curves in `steps` pieces, a circle in twice as many), for the screen and for clipping. */
export function polylineOf(c: Cut, steps = 48): P2[] {
  if (c.circle) {
    const { c: m, r } = c.circle;
    return Array.from({ length: steps + 1 }, (_, i) => [m[0] + r * Math.cos((i / steps) * 2 * Math.PI), m[1] + r * Math.sin((i / steps) * 2 * Math.PI)]);
  }
  const out: P2[] = c.pts.length ? [c.pts[0]] : [];
  (c.open ? c.pts.slice(0, -1) : c.pts).forEach((a, i) => {
    const [b, q] = [c.pts[(i + 1) % c.pts.length], c.curves[i]];
    const arc = q && 'mid' in q ? arcOf(a, q.mid, b) : null;
    const n = q ? steps / 2 : 1;
    for (let k = 1; k <= n; k++) {
      const t = k / n;
      if (arc) out.push(k === n ? b : [arc.c[0] + arc.r * Math.cos(arc.a0 + (arc.a1 - arc.a0) * t), arc.c[1] + arc.r * Math.sin(arc.a0 + (arc.a1 - arc.a0) * t)]);
      else if (q && 'c1' in q) out.push([0, 1].map((m) => (1 - t) ** 3 * a[m] + 3 * (1 - t) ** 2 * t * q.c1[m] + 3 * (1 - t) * t ** 2 * q.c2[m] + t ** 3 * b[m]) as P2);
      else out.push(b);
    }
  });
  return out;
}

/** Lines kept where `inside` says each piece of them lies (its parameter range on p–q, null: none): pieces of straight lines, pens kept. */
function clipped<L extends { cut: Cut; pen: Pen }>(lines: L[], inside: (p: P2, q: P2) => [number, number] | null): L[] {
  const out: L[] = [];
  for (const line of lines) {
    const pts = polylineOf(line.cut);
    let run: P2[] = [];
    const flush = () => (run.length > 1 && out.push({ ...line, cut: { hole: false, pts: run, curves: run.slice(1).map(() => null), open: true } }), (run = []));
    pts.slice(1).forEach((q, i) => {
      const p = pts[i];
      const span = inside(p, q);
      if (!span || span[0] >= span[1]) return flush();
      const [t0, t1] = span;
      const at = (t: number): P2 => [p[0] + t * (q[0] - p[0]), p[1] + t * (q[1] - p[1])];
      if (!run.length || t0 > 0) flush(), run.push(at(t0));
      run.push(at(t1));
      if (t1 < 1) flush();
    });
    flush();
  }
  return out;
}

/** Lines kept inside the circle around `c`, `r` (a detail view's). */
export function insideCircle<L extends { cut: Cut; pen: Pen }>(lines: L[], c: P2, r: number): L[] {
  return clipped(lines, (p, q) => {
    // where |p + t (q − p) − c| = r
    const [dx, dy, fx, fy] = [q[0] - p[0], q[1] - p[1], p[0] - c[0], p[1] - c[1]];
    const [A, B, C] = [dx * dx + dy * dy, 2 * (fx * dx + fy * dy), fx * fx + fy * fy - r * r];
    const disc = B * B - 4 * A * C;
    if (A < 1e-18 || disc <= 0) return null;
    return [Math.max(0, (-B - Math.sqrt(disc)) / (2 * A)), Math.min(1, (-B + Math.sqrt(disc)) / (2 * A))];
  });
}

/** Lines kept inside box `b` (x0, y0, x1, y1; a cropped view's), and on its sides within `near` mm (a crop is kept to 3 decimals: an outline on the edge stays). */
export function insideBox<L extends { cut: Cut; pen: Pen }>(lines: L[], b: [number, number, number, number], near = 1e-3): L[] {
  const [x0, y0, x1, y1] = [b[0] - near, b[1] - near, b[2] + near, b[3] + near];
  return clipped(lines, (p, q) => {
    // Liang–Barsky: the parameter range inside each side's half
    let [t0, t1] = [0, 1];
    const d = [q[0] - p[0], q[1] - p[1]];
    for (const [num, den] of [[p[0] - x0, -d[0]], [x1 - p[0], d[0]], [p[1] - y0, -d[1]], [y1 - p[1], d[1]]]) {
      if (Math.abs(den) < 1e-12) {
        if (num < 0) return null;
        continue;
      }
      const t = num / den;
      if (den < 0) t0 = Math.max(t0, t);
      else t1 = Math.min(t1, t);
    }
    return t0 < t1 ? [t0, t1] : null;
  });
}

/**
 * How each part's cut faces (triangles, paper mm) are hatched: 45° or (`flip`) 135°, the gap times `gap`; each the
 * first of 45°, 135°, then both half as far apart, that no part it touches has (by their boxes, 0.1 mm apart or less).
 */
export function hatchStyles(parts: number[][]): { flip: boolean; gap: number }[] {
  const STYLES = [{ flip: false, gap: 1 }, { flip: true, gap: 1 }, { flip: false, gap: 0.5 }, { flip: true, gap: 0.5 }];
  const boxes = parts.map((t) => [0, 1].flatMap((k) => { const v = t.filter((_, i) => i % 2 === k); return [Math.min(...v), Math.max(...v)]; }));
  const touch = (a: number[], b: number[]) => a[0] <= b[1] + 0.1 && b[0] <= a[1] + 0.1 && a[2] <= b[3] + 0.1 && b[2] <= a[3] + 0.1;
  const picked: number[] = [];
  boxes.forEach((b, k) => {
    const taken = new Set(boxes.slice(0, k).flatMap((o, j) => (touch(b, o) ? [picked[j]] : [])));
    const free = STYLES.findIndex((_, s) => !taken.has(s));
    picked.push(free < 0 ? 0 : free);
  });
  return picked.map((s) => STYLES[s]);
}

/** Hatching over triangles (x0, y0, x1, y1, x2, y2 …): lines at 45° (`flip`: 135°), `gap` apart, each one piece where triangles meet. */
export function hatchLines(tris: number[], gap: number, flip = false): P2[][] {
  // 135°: the 45° hatching of the mirror image, mirrored back
  if (flip) return hatchLines(tris.map((v, i) => (i % 2 ? v : -v)), gap).map((l) => l.map(([x, y]) => [-x, y] as P2));
  const r = Math.SQRT1_2;
  // along u (up right), the lines at v = k · gap (v: up left)
  const spans = new Map<number, [number, number][]>();
  for (let i = 0; i + 5 < tris.length; i += 6) {
    const uv = [0, 1, 2].map((j) => [(tris[i + 2 * j] + tris[i + 2 * j + 1]) * r, (tris[i + 2 * j + 1] - tris[i + 2 * j]) * r]);
    const vs = uv.map((p) => p[1]);
    for (let k = Math.ceil(Math.min(...vs) / gap); k * gap <= Math.max(...vs); k++) {
      const v = k * gap;
      const us = [[0, 1], [1, 2], [2, 0]].flatMap(([a, b]) => ((uv[a][1] - v) * (uv[b][1] - v) <= 0 && uv[a][1] !== uv[b][1] ? [uv[a][0] + ((uv[b][0] - uv[a][0]) * (v - uv[a][1])) / (uv[b][1] - uv[a][1])] : []));
      if (us.length >= 2) spans.set(k, [...(spans.get(k) ?? []), [Math.min(...us), Math.max(...us)]]);
    }
  }
  const out: P2[][] = [];
  for (const [k, list] of spans) {
    const v = k * gap;
    const at = (u: number): P2 => [(u - v) * r, (u + v) * r];
    list.sort((a, b) => a[0] - b[0]);
    let [s, e] = list[0];
    for (const [a, b] of [...list.slice(1), [Infinity, Infinity]]) {
      if (a <= e + 1e-6) e = Math.max(e, b);
      else {
        if (e - s > 1e-6) out.push([at(s), at(e)]);
        [s, e] = [a, b];
      }
    }
  }
  return out;
}

const f = (x: number) => +x.toFixed(4);

/** The page as an SVG at true size (mm); the design's fonts its texts use (by id: file in base64, kind) embedded. */
export function pageSvg(page: Page, fonts = new Map<string, { name: string; data: string; format: 'truetype' | 'opentype' }>()): string {
  // an embedded font by its own name too (an app ignoring @font-face, as Illustrator, takes it if installed)
  const family = (id: string) => (fonts.has(id) ? `'mm-${id}', '${fonts.get(id)!.name.replace(/'/g, '')}', Helvetica, Arial, sans-serif` : cssFamily(id));
  const [w, h] = page.size;
  const down = ([x, y]: P2): P2 => [x, h - y];
  const groups = strokes(page).map(({ width, color, dash, fill, cuts }) => `\n  <g fill="${fill ? color : 'none'}" stroke="${color}" stroke-width="${f(width)}" stroke-linecap="round" stroke-linejoin="round"${dash ? ` stroke-dasharray="${dash.map(f).join(' ')}"` : ''}>\n    ${cuts.map((c) => svgShape(mapCut(c, down))).join('\n    ')}\n  </g>`);
  const texts = page.texts.filter((t) => t.text).map((t) => `\n  <text x="${f(t.at[0])}" y="${f(h - t.at[1])}" font-size="${f(t.size)}" font-family="${xml(family(t.font))}"${strokedBold(t) ? ` stroke="${t.color}" stroke-width="${f(t.size * BOLD_STROKE)}" stroke-linejoin="round"` : t.bold ? ' font-weight="bold"' : ''}${t.italic ? ' font-style="italic"' : ''} fill="${t.color}"${t.turn ? ` transform="rotate(${f(-t.turn)} ${f(t.at[0])} ${f(h - t.at[1])})"` : ''}>${xml(t.text)}</text>`);
  const frames = (page.frames ?? []).map((fr) => `\n  <${fr.closed ? 'polygon' : 'polyline'} points="${fr.pts.map((p) => down(p).map(f).join(',')).join(' ')}" fill="${fr.fill ?? 'none'}"${fr.stroke ? ` stroke="${fr.stroke}" stroke-width="${f(fr.width ?? 0.35)}"` : ''}/>`);
  // the drawings' shading first, in order; a hairline of the same grey closes the seams between triangles
  const tri = (t: number[], k: number) => `M${f(t[k])} ${f(h - t[k + 1])}L${f(t[k + 2])} ${f(h - t[k + 3])}L${f(t[k + 4])} ${f(h - t[k + 5])}Z`;
  const fills = (page.fills ?? []).map(({ tris, color }) => `\n  <path fill="${color}" stroke="${color}" stroke-width="0.05" d="${Array.from({ length: tris.length / 6 }, (_, k) => tri(tris, 6 * k)).join('')}"/>`);
  const images = page.images.map((im) => `\n  <image x="${f(im.at[0])}" y="${f(h - im.at[1] - im.size[1])}" width="${f(im.size[0])}" height="${f(im.size[1])}" preserveAspectRatio="none" xlink:href="${xml(im.src)}"/>`);
  const used = [...new Set(page.texts.map((t) => t.font))].filter((id) => fonts.has(id));
  const faces = used.length ? `\n  <style>${used.map((id) => `@font-face { font-family: "mm-${id}"; src: url(data:font/${fonts.get(id)!.format === 'truetype' ? 'ttf' : 'otf'};base64,${fonts.get(id)!.data}); }`).join(' ')}</style>` : '';
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${f(w)}mm" height="${f(h)}mm" viewBox="0 0 ${f(w)} ${f(h)}">${faces}
  <rect width="${f(w)}" height="${f(h)}" fill="#ffffff"/>${images.join('')}${fills.join('')}${groups.join('')}${frames.join('')}${texts.join('')}
</svg>
`;
}

/** A cut as PDF path operators (mm): arcs and circles as cubic beziers (within 0.03 % of the radius), closed loops closed. */
function pdfPath(c: Cut): string {
  const n = (x: number) => String(f(x));
  const pt = (p: P2) => `${n(p[0])} ${n(p[1])}`;
  /** An arc from angle a0 to a1 around `m`, as beziers of at most a quarter turn each. */
  const arc = (m: P2, r: number, a0: number, a1: number) => {
    const steps = Math.max(1, Math.ceil(Math.abs(a1 - a0) / (Math.PI / 2) - 1e-9));
    const da = (a1 - a0) / steps;
    const k = (4 / 3) * Math.tan(da / 4) * r;
    const at = (a: number): P2 => [m[0] + r * Math.cos(a), m[1] + r * Math.sin(a)];
    return Array.from({ length: steps }, (_, i) => {
      const [s, e] = [a0 + i * da, a0 + (i + 1) * da];
      const [p0, p1] = [at(s), at(e)];
      return `${pt([p0[0] - k * Math.sin(s), p0[1] + k * Math.cos(s)])} ${pt([p1[0] + k * Math.sin(e), p1[1] - k * Math.cos(e)])} ${pt(p1)} c`;
    }).join('\n');
  };
  if (c.circle) {
    const { c: m, r } = c.circle;
    return `${pt([m[0] + r, m[1]])} m\n${arc(m, r, 0, 2 * Math.PI)}\nh S`;
  }
  if (!c.pts.length) return '';
  const sides = (c.open ? c.pts.slice(0, -1) : c.pts).map((a, i) => {
    const [b, q] = [c.pts[(i + 1) % c.pts.length], c.curves[i]];
    const round = q && 'mid' in q ? arcOf(a, q.mid, b) : null;
    if (round) return arc(round.c, round.r, round.a0, round.a1);
    return q && 'c1' in q ? `${pt(q.c1)} ${pt(q.c2)} ${pt(b)} c` : `${pt(b)} l`;
  });
  return `${pt(c.pts[0])} m\n${sides.join('\n')}\n${c.open ? 'S' : 'h S'}`;
}

/** WinAnsi's letters from 128 to 159 (where Latin-1 has none): € ‚ ƒ „ … † ‡ ˆ ‰ Š ‹ Œ Ž ‘ ’ “ ” • – — ˜ ™ š › œ ž Ÿ, by code point. */
const WIN_ANSI = new Map([0x20ac, 0, 0x201a, 0x192, 0x201e, 0x2026, 0x2020, 0x2021, 0x2c6, 0x2030, 0x160, 0x2039, 0x152, 0, 0x17d, 0, 0, 0x2018, 0x2019, 0x201c, 0x201d, 0x2022, 0x2013, 0x2014, 0x2dc, 0x2122, 0x161, 0x203a, 0x153, 0, 0x17e, 0x178].flatMap((cp, k) => (cp ? [[cp, 0x80 + k] as const] : [])));
/** A letter's code in WinAnsi, the built-in fonts' encoding; undefined: they lack it. */
export const winAnsi = (ch: string): number | undefined => {
  const cp = ch.codePointAt(0)!;
  return cp < 0x80 || (cp >= 0xa0 && cp < 0x100) ? cp : WIN_ANSI.get(cp);
};
/** A text as the built-in fonts take it: letters they lack become ?, ( ) \\ escaped. */
const pdfText = (t: string) => [...t].map((ch) => String.fromCharCode(winAnsi(ch) ?? 63)).join('').replace(/[\\()]/g, '\\$&');

/** A font the PDF embeds (one of the design's, or one standing in for letters the built-in fonts lack): its name, file and kind. */
export type PdfFont = { name: string; data: Uint8Array; format: 'truetype' | 'opentype' };
/** The key of the font standing in for the built-in ones (see `pagesPdf`'s `fallback`). */
const FALLBACK = '*fallback';

/** A ToUnicode CMap (glyph to letters, for copying text out of the PDF) of glyphs `used` (glyph → code point). */
function toUnicode(used: Map<number, number>) {
  const hex = (n: number) => n.toString(16).padStart(4, '0');
  const utf16 = (cp: number) => (cp > 0xffff ? hex(0xd800 + ((cp - 0x10000) >> 10)) + hex(0xdc00 + ((cp - 0x10000) & 0x3ff)) : hex(cp));
  const pairs = [...used].map(([g, cp]) => `<${hex(g)}> <${utf16(cp)}>`);
  const blocks = Array.from({ length: Math.ceil(pairs.length / 100) }, (_, k) => pairs.slice(100 * k, 100 * k + 100)).map((b) => `${b.length} beginbfchar\n${b.join('\n')}\nendbfchar`);
  return `/CIDInit /ProcSet findresource begin 12 dict begin begincmap /CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def /CMapName /Adobe-Identity-UCS def /CMapType 2 def\n1 begincodespacerange <0000> <FFFF> endcodespacerange\n${blocks.join('\n')}\nendcmap CMapName currentdict /CMap defineresource pop end end`;
}

/** Bytes as a string of one character each (PDF streams in a Latin-1 file). */
const bytes = (b: Uint8Array) => Array.from({ length: Math.ceil(b.length / 8192) }, (_, k) => String.fromCharCode(...b.subarray(k * 8192, (k + 1) * 8192))).join('');

/**
 * Pages as one PDF, each at true size when printed at 100 % (mm); their pictures from `pixels` (by data URL; one
 * missing: left out). Texts in PDF's built-in fonts (nothing embedded), in the design's fonts `added` (embedded, every
 * letter they have); a line in a built-in font holding letters it lacks in `fallback` (embedded), none: those become ?.
 */
export function pagesPdf(pages: Page[], pixels = new Map<string, Pixels>(), added = new Map<string, PdfFont>(), fallback?: PdfFont): Uint8Array<ArrayBuffer> {
  const objects: string[] = [];
  const add = (body: string) => objects.push(body);
  add('<< /Type /Catalog /Pages 2 0 R >>');
  add(''); // the page tree, once the pages are known
  const stream = (dict: string, data: Uint8Array) => {
    const packed = zlibSync(data);
    return `<< ${dict} /Filter /FlateDecode /Length ${packed.length} >>\nstream\n${bytes(packed)}\nendstream`;
  };
  // each font the texts use, once: a built-in face by its name; an embedded one (the design's, the fallback) by its
  // glyphs (Identity-H: two bytes a glyph), its faces drawn (see `textOps`)
  const embedded = new Map([...added, ...(fallback ? [[FALLBACK, fallback] as const] : [])]);
  const fontKey = (t: TextLine) => {
    if (added.has(t.font)) return t.font;
    if (fallback && [...t.text].some((ch) => winAnsi(ch) === undefined)) return FALLBACK;
    return (builtIn(t.font) ? FONTS[t.font] : FONTS.sans).pdf[face(t)];
  };
  // per embedded font: its metrics, the glyphs used (glyph → code point)
  const metrics = new Map([...embedded].map(([k, font]) => [k, fontMetrics(font.data)]));
  const used = new Map<string, Map<number, number>>();
  const glyphs = (key: string, text: string) => {
    const m = metrics.get(key)!;
    const seen = used.get(key) ?? used.set(key, new Map()).get(key)!;
    return [...text].map((ch) => {
      const g = m.glyph(ch.codePointAt(0)!);
      if (g) seen.set(g, ch.codePointAt(0)!);
      return g;
    });
  };
  const texts = pages.flatMap((p) => p.texts).filter((t) => t.text);
  for (const t of texts) if (embedded.has(fontKey(t))) glyphs(fontKey(t), t.text);
  const fonts = new Map<string, number>();
  for (const key of new Set(texts.map(fontKey))) {
    const font = embedded.get(key);
    if (!font) add(`<< /Type /Font /Subtype /Type1 /BaseFont /${key} /Encoding /WinAnsiEncoding >>`);
    else {
      const name = font.name.replace(/[^A-Za-z0-9-]/g, '') || 'Font';
      const tt = font.format === 'truetype';
      const m = metrics.get(key)!;
      const list = [...(used.get(key) ?? [])].sort((a, b) => a[0] - b[0]);
      add(stream(tt ? `/Length1 ${font.data.length}` : '/Subtype /OpenType', font.data));
      add(`<< /Type /FontDescriptor /FontName /${name} /Flags 32 /FontBBox [-500 -300 1500 1000] /ItalicAngle 0 /Ascent 900 /Descent -250 /CapHeight 700 /StemV 80 /${tt ? 'FontFile2' : 'FontFile3'} ${objects.length} 0 R >>`);
      const widths = list.map(([g]) => `${g} [${Math.round((m.advance(g) * 1000) / m.em)}]`).join(' ');
      add(`<< /Type /Font /Subtype /${tt ? 'CIDFontType2' : 'CIDFontType0'} /BaseFont /${name} /CIDSystemInfo << /Registry (Adobe) /Ordering (Identity) /Supplement 0 >> /FontDescriptor ${objects.length} 0 R /DW 0 /W [${widths}]${tt ? ' /CIDToGIDMap /Identity' : ''} >>`);
      const cid = objects.length;
      add(stream('', strToU8(toUnicode(new Map(list)))));
      add(`<< /Type /Font /Subtype /Type0 /BaseFont /${name} /Encoding /Identity-H /DescendantFonts [${cid} 0 R] /ToUnicode ${objects.length} 0 R >>`);
    }
    fonts.set(key, objects.length);
  }
  const fontDict = [...fonts.values()].map((n) => `/F${n} ${n} 0 R`).join(' ');
  const rgb = (hex: string) => [1, 3, 5].map((k) => f(parseInt(hex.slice(k, k + 2), 16) / 255)).join(' ');
  /** A text line as PDF operators: in a font of the design, bold by stroking its letters too, italic by slanting them. */
  const textOps = (t: TextLine) => {
    const key = fontKey(t);
    const own = embedded.has(key);
    const bold = own && t.bold ? `${rgb(t.color)} RG 2 Tr ${f(t.size * BOLD_STROKE)} w ` : '';
    // slanted (an embedded font's italic), then turned
    const [k, c, s] = [own && t.italic ? 0.21 : 0, Math.cos(((t.turn ?? 0) * Math.PI) / 180), Math.sin(((t.turn ?? 0) * Math.PI) / 180)];
    const at = k || t.turn ? `${[c, s, k * c - s, k * s + c, ...t.at].map(f).join(' ')} Tm` : `${f(t.at[0])} ${f(t.at[1])} Td`;
    const shown = own ? `<${glyphs(key, t.text).map((g) => g.toString(16).padStart(4, '0')).join('')}>` : `(${pdfText(t.text)})`;
    return `q ${rgb(t.color)} rg ${bold}BT /F${fonts.get(key)} ${f(t.size)} Tf ${at} ${shown} Tj ET Q`;
  };
  const kids: number[] = [];
  const pt = 72 / 25.4;
  // each picture once, its alpha as a soft mask
  const pictures = new Map<string, number>();
  for (const src of new Set(pages.flatMap((p) => p.images.map((im) => im.src)))) {
    const px = pixels.get(src);
    if (!px) continue;
    const size = `/Type /XObject /Subtype /Image /Width ${px.w} /Height ${px.h} /BitsPerComponent 8`;
    const mask = px.alpha ? (add(stream(`${size} /ColorSpace /DeviceGray`, px.alpha)), ` /SMask ${objects.length} 0 R`) : '';
    add(stream(`${size} /ColorSpace /DeviceRGB${mask}`, px.rgb));
    pictures.set(src, objects.length);
  }
  for (const page of pages) {
    const ops = [`${f(pt)} 0 0 ${f(pt)} 0 0 cm`, '1 J 1 j'];
    const shown = page.images.filter((im) => pictures.has(im.src));
    for (const im of shown) ops.push(`q ${f(im.size[0])} 0 0 ${f(im.size[1])} ${f(im.at[0])} ${f(im.at[1])} cm /Im${pictures.get(im.src)} Do Q`);
    // the drawings' shading first, in order (filled and outlined in its grey: no seams)
    for (const { tris, color } of page.fills ?? []) {
      ops.push(`${rgb(color)} rg ${rgb(color)} RG 0.05 w [] 0 d`);
      for (let k = 0; k < tris.length; k += 6) ops.push(`${f(tris[k])} ${f(tris[k + 1])} m ${f(tris[k + 2])} ${f(tris[k + 3])} l ${f(tris[k + 4])} ${f(tris[k + 5])} l h B`);
    }
    for (const { width, color, dash, fill, cuts } of strokes(page)) ops.push(`${rgb(color)} RG ${fill ? `${rgb(color)} rg ` : ''}${f(width)} w`, dash ? `[${dash.map(f).join(' ')}] 0 d` : '[] 0 d', ...cuts.map((c) => (fill ? pdfPath(c).replace(/h S$/, 'b') : pdfPath(c))).filter(Boolean));
    for (const fr of page.frames ?? []) {
      const path = `${fr.pts.map((p, k) => `${f(p[0])} ${f(p[1])} ${k ? 'l' : 'm'}`).join(' ')}${fr.closed ? ' h' : ''}`;
      const paint = fr.fill && fr.stroke ? 'B' : fr.fill ? 'f' : 'S';
      ops.push(`${fr.fill ? `${rgb(fr.fill)} rg ` : ''}${fr.stroke ? `${rgb(fr.stroke)} RG ${f(fr.width ?? 0.35)} w [] 0 d ` : ''}${path} ${paint}`);
    }
    for (const t of page.texts) if (t.text) ops.push(textOps(t));
    const stream = ops.join('\n');
    add(`<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`);
    const xobjects = shown.length ? ` /XObject << ${[...new Set(shown.map((im) => pictures.get(im.src)!))].map((n) => `/Im${n} ${n} 0 R`).join(' ')} >>` : '';
    add(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${f(page.size[0] * pt)} ${f(page.size[1] * pt)}] /Resources << /Font << ${fontDict} >>${xobjects} >> /Contents ${objects.length} 0 R >>`);
    kids.push(objects.length);
  }
  objects[1] = `<< /Type /Pages /Kids [${kids.map((k) => `${k} 0 R`).join(' ')}] /Count ${kids.length} >>`;
  // every character is one byte (Latin-1): offsets are string positions
  let out = '%PDF-1.4\n';
  const at: number[] = [];
  objects.forEach((body, i) => {
    at.push(out.length);
    out += `${i + 1} 0 obj\n${body}\nendobj\n`;
  });
  const xref = out.length;
  out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${at.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('')}`;
  out += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Uint8Array.from(out, (ch) => ch.charCodeAt(0));
}

/** The page as a DXF (mm, y up): each pen a layer (SEEN, HIDDEN, DRAWN; all black), broken lines with their line type, its texts on layer LABEL; pictures left out. */
export function pageDxf(page: Page): string {
  const down = ([x, y]: P2): P2 => [x, -y]; // the writer takes y down
  // hidden lines dashed, own looks broken as they are
  const pens = new Map(
    page.lines.map(({ cut, pen, look }) => {
      const dash = look ? look.dash : pen === 'hidden' ? 'dashed' : null;
      return [{ ...mapCut(cut, down), ...(dash ? { dash } : {}) }, pen] as const;
    }),
  );
  return dxfOf([...pens.keys()], page.texts.filter((t) => t.text).map((t) => ({ ...t, at: down(t.at) })), (c) => [pens.get(c)!.toUpperCase(), 7], 7);
}
