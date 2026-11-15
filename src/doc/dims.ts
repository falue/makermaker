import type { Dimension } from './types';

type P2 = [number, number];

/**
 * ISO 129 dimensions on paper (mm): thin lines, oblique ticks 1.5 mm long (drawn twice as thick: the TICK pen)
 * ending linear dimension lines, which run on past their extension lines as far as the ticks reach; extension lines
 * 4 mm off the feature and 2 mm past the dimension line, values 3.5 mm high above it (aligned: a vertical
 * line's left of it, reading upwards), arrows 3 mm on diameter and radius leaders with a 5 mm shoulder; parallel (cumulative) lines 7 mm apart.
 */
export const DIM = { tick: 1.5, gap: 1, off: 4, over: 2, text: 3.5, lift: 1, arrow: 3, shoulder: 5, step: 7 };

/** A dimension as it goes on paper: its lines and ticks (paper mm; `curves`: its first line's sides, an angle's arc), its value's text (its anchor, how it aligns there). */
export type DimDrawn = { lines: P2[][]; ticks: P2[][]; curves?: ({ mid: P2 } | null)[]; text: { at: P2; text: string; align: 'left' | 'center' | 'right'; turn?: number } };

const sub = (a: P2, b: P2): P2 => [a[0] - b[0], a[1] - b[1]];
const add = (a: P2, b: P2, k = 1): P2 => [a[0] + b[0] * k, a[1] + b[1] * k];
const len = (v: P2) => Math.hypot(v[0], v[1]);
const dot = (a: P2, b: P2) => a[0] * b[0] + a[1] * b[1];
const unit = (v: P2): P2 => {
  const l = len(v) || 1;
  return [v[0] / l, v[1] / l];
};

/** A value as written: mm to `places` decimals at most, no trailing zeros. */
export const dimText = (v: number, places = 2) => String(+v.toFixed(places));

/** A linear dimension's measured size (model mm, in its drawing's picture) between `a` and `b`. */
export const linearSize = (d: Pick<Dimension, 'dir'>, a: P2, b: P2) => (d.dir === 'h' ? Math.abs(b[0] - a[0]) : d.dir === 'v' ? Math.abs(b[1] - a[1]) : len(sub(b, a)));

/**
 * A linear dimension between paper points `a` and `b`: its dimension line `offset` paper mm from `a` (across `dir`:
 * horizontal: up, vertical: right, aligned: to the left of a→b), extension lines from both points, oblique ticks
 * where they meet, the value above the line, turned along it (`width`: its width, mm). A value `width` mm wide that does not fit between
 * the ticks goes past the far one, the line carried on under it (beside it, a vertical one).
 */
export function linear(dir: Dimension['dir'], a: P2, b: P2, offset: number, value: string, width = 0): DimDrawn {
  // along the dimension line (u) and across it (n), and where the line runs through a and b
  const u: P2 = dir === 'h' ? [1, 0] : dir === 'v' ? [0, 1] : unit(sub(b, a));
  const n: P2 = dir === 'v' ? [1, 0] : dir === 'h' ? [0, 1] : [-u[1], u[0]];
  const level = a[0] * n[0] + a[1] * n[1] + offset;
  const onLine = (p: P2): P2 => add(p, n, level - (p[0] * n[0] + p[1] * n[1]));
  const [p1, p2] = [onLine(a), onLine(b)];
  const ext = (p: P2, q: P2) => {
    const s = Math.sign(level - (p[0] * n[0] + p[1] * n[1])) || 1;
    return [add(p, n, s * DIM.off), add(q, n, s * DIM.over)];
  };
  // ticks: the line turned 45° counter-clockwise (a vertical one's from top left to bottom right), through where the extension lines meet it
  const t = unit(add(u, [-u[1], u[0]]));
  const tick = (p: P2) => [add(p, t, -DIM.tick / 2), add(p, t, DIM.tick / 2)];
  const ticks = [tick(p1), tick(p2)];
  // the line on past both extension lines, as far as a tick reaches along it
  const reach = (DIM.tick / 2) * Math.SQRT1_2;
  const [lo, hi] = dot(p2, u) >= dot(p1, u) ? [p1, p2] : [p2, p1];
  const mid: P2 = [(p1[0] + p2[0]) / 2, (p1[1] + p2[1]) / 2];
  // the value centred on `at`, above the line as it reads: turned along it, never upside down (a vertical one's reads upwards on its left)
  const r: P2 = u[0] > 1e-9 || (Math.abs(u[0]) <= 1e-9 && u[1] > 0) ? u : [-u[0], -u[1]];
  const turn = +((Math.atan2(r[1], r[0]) * 180) / Math.PI).toFixed(6);
  const placed = (at: P2): DimDrawn['text'] => ({ at: add(add(at, [-r[1], r[0]], DIM.lift), r, -width / 2), text: value, align: 'left', ...(turn ? { turn } : {}) });
  const along = len(sub(p2, p1));
  if (width + 2 * DIM.gap <= along) return { lines: [ext(a, p1), ext(b, p2), [add(lo, u, -reach), add(hi, u, reach)]], ticks, text: placed(mid) };
  // too short: past the end further along the line
  return { lines: [ext(a, p1), ext(b, p2), [add(lo, u, -reach), add(hi, u, width + 2 * DIM.gap)]], ticks, text: placed(add(hi, u, DIM.gap + width / 2)) };
}

/**
 * An angle between two straight lines meeting at paper point `c`, from direction `a` counter-clockwise to `b` (units):
 * an arc `r` paper mm from `c` with an arrow at each end, extension lines from the lines' far ends (`reach`: how far
 * each line runs out along its direction) where the arc lies past them, the value outside the arc's middle, upright
 * (`width`: its width, mm).
 */
export function angular(c: P2, a: P2, b: P2, r: number, reach: [number, number], value: string, width = 0): DimDrawn {
  const [ta, tb0] = [Math.atan2(a[1], a[0]), Math.atan2(b[1], b[0])];
  const tb = tb0 < ta ? tb0 + 2 * Math.PI : tb0;
  const on = (t: number, k = r): P2 => [c[0] + k * Math.cos(t), c[1] + k * Math.sin(t)];
  const [p, q, m] = [on(ta), on(tb), on((ta + tb) / 2)];
  // arrows along the arc, each pointing out at its end
  const lines: P2[][] = [[p, q], arrowHead(p, on(ta + DIM.arrow / r)), arrowHead(q, on(tb - DIM.arrow / r))];
  for (const [t, d] of [[ta, reach[0]], [tb, reach[1]]]) if (r > d + DIM.off) lines.push([on(t, d + DIM.off), on(t, r + DIM.over)]);
  // clear of the arc: as far out as half its box reaches along the middle's direction
  const tm = (ta + tb) / 2;
  const out = on(tm, r + DIM.lift + (width / 2) * Math.abs(Math.cos(tm)) + (DIM.text / 2) * Math.abs(Math.sin(tm)));
  return { lines, ticks: [], curves: [{ mid: m }], text: { at: [out[0] - width / 2, out[1] - DIM.text / 2], text: value, align: 'left' } };
}

/** An arrowhead at `tip` pointing away from `from`: two strokes `size` mm back towards it, 20° apart. */
export function arrowHead(tip: P2, from: P2, size = DIM.arrow): P2[] {
  const back = unit(sub(from, tip));
  const wing = (deg: number): P2 => {
    const a = (deg * Math.PI) / 180;
    return add(tip, [back[0] * Math.cos(a) - back[1] * Math.sin(a), back[0] * Math.sin(a) + back[1] * Math.cos(a)], size);
  };
  return [wing(10), tip, wing(-10)];
}

/**
 * A diameter (`across`) or radius dimension of a circle around paper point `c`, `r` paper mm, its value at `at`
 * (paper, from `c`). Outside the circle: a leader from the rim, an arrow there, a shoulder towards that side and the
 * value on it. Inside: the line across the circle through its centre (a radius: from the centre), arrows at the rim,
 * the value on it at `at`, turned along it (`width`: its width, mm).
 */
export function round(c: P2, r: number, at: P2, value: string, width = 0, across = true): DimDrawn {
  const d = unit(at);
  const rim = add(c, d, r);
  const end = add(c, at);
  if (len(at) <= r) {
    // read along the line, never upside down; the value above it, centred on `at`
    const u: P2 = d[0] > 1e-9 || (Math.abs(d[0]) <= 1e-9 && d[1] > 0) ? d : [-d[0], -d[1]];
    const turn = +((Math.atan2(u[1], u[0]) * 180) / Math.PI).toFixed(6);
    const from = across ? add(c, d, -r) : c;
    const text: DimDrawn['text'] = { at: add(add(end, [-u[1], u[0]], DIM.lift), u, -width / 2), text: value, align: 'left', ...(turn ? { turn } : {}) };
    return { lines: [[from, rim], arrowHead(rim, c), ...(across ? [arrowHead(from, c)] : [])], ticks: [], text };
  }
  const tip = rim;
  const side = (end[0] >= c[0] ? 1 : -1) as 1 | -1;
  const shoulder: P2 = [end[0] + side * DIM.shoulder, end[1]];
  return { lines: [[tip, end, shoulder], arrowHead(tip, end)], ticks: [], text: { at: [side > 0 ? end[0] : shoulder[0], end[1] + DIM.lift], text: value, align: 'left' } };
}
