import type { Dimension } from './types';

type P2 = [number, number];

/**
 * ISO 129 dimensions on paper (mm): thin lines, oblique ticks 3 mm long ending linear dimension lines, extension
 * lines 1 mm off the feature and 2 mm past the dimension line, values 3.5 mm high above it (unidirectional: always
 * upright), arrows 3 mm on diameter and radius leaders with a 5 mm shoulder; parallel (cumulative) lines 7 mm apart.
 */
export const DIM = { tick: 3, gap: 1, over: 2, text: 3.5, lift: 1, arrow: 3, shoulder: 5, step: 7 };

/** A dimension as it goes on paper: its lines (paper mm) and its value's text (its anchor, how it aligns there). */
export type DimDrawn = { lines: P2[][]; text: { at: P2; text: string; align: 'left' | 'center' | 'right' } };

const sub = (a: P2, b: P2): P2 => [a[0] - b[0], a[1] - b[1]];
const add = (a: P2, b: P2, k = 1): P2 => [a[0] + b[0] * k, a[1] + b[1] * k];
const len = (v: P2) => Math.hypot(v[0], v[1]);
const dot = (a: P2, b: P2) => a[0] * b[0] + a[1] * b[1];
const unit = (v: P2): P2 => {
  const l = len(v) || 1;
  return [v[0] / l, v[1] / l];
};

/** A value as written: mm to two places at most, no trailing zeros. */
export const dimText = (v: number) => String(+v.toFixed(2));

/** A linear dimension's measured size (model mm, in its drawing's picture) between `a` and `b`. */
export const linearSize = (d: Pick<Dimension, 'dir'>, a: P2, b: P2) => (d.dir === 'h' ? Math.abs(b[0] - a[0]) : d.dir === 'v' ? Math.abs(b[1] - a[1]) : len(sub(b, a)));

/**
 * A linear dimension between paper points `a` and `b`: its dimension line `offset` paper mm from `a` (across `dir`:
 * horizontal: up, vertical: right, aligned: to the left of a→b), extension lines from both points, oblique ticks
 * where they meet, the value above the line (beside a vertical one). A value `width` mm wide that does not fit between
 * the ticks goes past the far one, the line carried on under it.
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
    return [add(p, n, s * DIM.gap), add(q, n, s * DIM.over)];
  };
  // ticks: 45° to the line, through where the extension lines meet it
  const t = unit(add(u, n));
  const tick = (p: P2) => [add(p, t, -DIM.tick / 2), add(p, t, DIM.tick / 2)];
  const mid: P2 = [(p1[0] + p2[0]) / 2, (p1[1] + p2[1]) / 2];
  // room along the line: the value's width, or a vertical one's height
  const along = len(sub(p2, p1));
  if ((dir === 'v' ? DIM.text : width) + 2 * DIM.gap <= along) {
    const text: DimDrawn['text'] = dir === 'v' ? { at: [mid[0] - DIM.lift, mid[1] - DIM.text / 2], text: value, align: 'right' } : { at: add(mid, n, DIM.lift), text: value, align: 'center' };
    return { lines: [ext(a, p1), ext(b, p2), [p1, p2], tick(p1), tick(p2)], text };
  }
  // too short: past the end further along the line
  const far = dot(p2, u) >= dot(p1, u) ? p2 : p1;
  const near = far === p2 ? p1 : p2;
  const reach = dir === 'v' ? DIM.text : width;
  const end = add(far, u, reach + 2 * DIM.gap);
  const text: DimDrawn['text'] = dir === 'v' ? { at: [far[0] - DIM.lift, far[1] + DIM.gap], text: value, align: 'right' } : { at: add(add(far, u, DIM.gap + reach / 2), n, DIM.lift), text: value, align: 'center' };
  return { lines: [ext(a, p1), ext(b, p2), [near, end], tick(p1), tick(p2)], text };
}

/**
 * A diameter or radius dimension of a circle around paper point `c`, `r` paper mm: a leader from the rim towards
 * `at` (paper, from `c`), an arrow at the rim pointing at it, a shoulder towards that side and the value on it.
 */
export function round(c: P2, r: number, at: P2, value: string): DimDrawn {
  const d = unit(at);
  const rim = add(c, d, r);
  const end = add(c, at);
  // inside the circle: the leader goes out through the rim the other way
  const outside = len(at) > r;
  const tip = outside ? rim : add(c, d, -r);
  const side = (end[0] >= c[0] ? 1 : -1) as 1 | -1;
  const shoulder: P2 = [end[0] + side * DIM.shoulder, end[1]];
  // the arrow at the rim: two strokes back along the leader, 20° apart
  const back = unit(sub(end, tip));
  const wing = (deg: number): P2 => {
    const a = (deg * Math.PI) / 180;
    return add(tip, [back[0] * Math.cos(a) - back[1] * Math.sin(a), back[0] * Math.sin(a) + back[1] * Math.cos(a)], DIM.arrow);
  };
  return { lines: [[tip, end, shoulder], [wing(10), tip, wing(-10)]], text: { at: [side > 0 ? end[0] : shoulder[0], end[1] + DIM.lift], text: value, align: 'left' } };
}
