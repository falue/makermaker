import type { Dimension } from './types';

type P2 = [number, number];

/**
 * Dimensions on paper (mm), in two styles: ISO 129-1 (filled arrowheads 3 mm long ending the dimension line inside its
 * extension lines, outside when it is too short; extension lines 2 mm off the feature) and SIA 400 (oblique ticks 1.5
 * mm long, twice as thick: the TICK pen, the line on past its extension lines as far as they reach; extension lines 4
 * mm off). Both: thin lines, extension lines 2 mm past the dimension line, values 3.5 mm high above it (a vertical
 * line's left of it, reading upwards), leaders with a 5 mm shoulder (ISO: a filled arrow, SIA: an open one); parallel
 * (cumulative) lines 7 mm apart.
 */
export const DIM = { tick: 1.5, gap: 1, off: 4, offIso: 2, over: 2, text: 3.5, lift: 1, arrow: 3, shoulder: 5, step: 7 };

/** How dimensions look (see `DIM`). */
export type DimStyle = 'iso129' | 'sia400';
/** The styles by name, as the lists show them. */
export const DIM_STYLES: Record<DimStyle, string> = { iso129: 'ISO 129-1', sia400: 'SIA 400' };

/**
 * A dimension as it goes on paper: its lines, ticks and filled shapes (paper mm; `curves`: its first line's sides, an
 * angle's arc), its value's text (its anchor, how it aligns there).
 */
export type DimDrawn = { lines: P2[][]; ticks: P2[][]; fills?: P2[][]; curves?: ({ mid: P2 } | null)[]; text: { at: P2; text: string; align: 'left' | 'center' | 'right'; turn?: number } };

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
 * the ticks goes past the far one, the line carried on under it (beside it, a vertical one). `slant`: an aligned one's
 * extension lines along this direction (a model axis in an angled drawing), `offset` counted along it.
 */
export function linear(dir: Dimension['dir'], a: P2, b: P2, offset: number, value: string, width = 0, slant?: P2, style: DimStyle = 'iso129', gaps: [number, number] = [0, 0]): DimDrawn {
  const iso = style === 'iso129';
  const off = iso ? DIM.offIso : DIM.off;
  // along the dimension line (u) and across it (n), and where the line runs through a and b
  const u: P2 = dir === 'h' ? [1, 0] : dir === 'v' ? [0, 1] : unit(sub(b, a));
  const n: P2 = dir === 'v' ? [1, 0] : dir === 'h' ? [0, 1] : [-u[1], u[0]];
  const level = a[0] * n[0] + a[1] * n[1] + offset;
  const onLine = (p: P2): P2 => (slant ? add(p, slant, offset) : add(p, n, level - (p[0] * n[0] + p[1] * n[1])));
  const [p1, p2] = [onLine(a), onLine(b)];
  // an extension line from its point (`k`: a's 0, b's 1; its own gap more there, see `Dimension.gaps`) on past the dimension line
  const ext = (p: P2, q: P2, k: 0 | 1) => {
    const room = len(sub(q, p)) - 0.5; // its start stays short of the dimension line
    if (slant) {
      const s = Math.sign(offset) || 1;
      return [add(p, slant, s * Math.min(room, off + gaps[k])), add(q, slant, s * DIM.over)];
    }
    const s = Math.sign(level - (p[0] * n[0] + p[1] * n[1])) || 1;
    return [add(p, n, s * Math.min(room, off + gaps[k])), add(q, n, s * DIM.over)];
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
  if (iso) {
    // arrows inside the extension lines where they fit, else outside pointing in, the line on past them
    const inside = along >= 2 * DIM.arrow + DIM.gap;
    const fills = inside ? [arrowFill(lo, add(lo, u, 1)), arrowFill(hi, add(hi, u, -1))] : [arrowFill(lo, add(lo, u, -1)), arrowFill(hi, add(hi, u, 1))];
    const past = inside ? 0 : DIM.arrow + 2 * DIM.gap;
    if (width + 2 * DIM.gap <= along) return { lines: [ext(a, p1, 0), ext(b, p2, 1), [add(lo, u, -past), add(hi, u, past)]], ticks: [], fills, text: placed(mid) };
    return { lines: [ext(a, p1, 0), ext(b, p2, 1), [add(lo, u, -past), add(hi, u, past + width + 2 * DIM.gap)]], ticks: [], fills, text: placed(add(hi, u, past + DIM.gap + width / 2)) };
  }
  if (width + 2 * DIM.gap <= along) return { lines: [ext(a, p1, 0), ext(b, p2, 1), [add(lo, u, -reach), add(hi, u, reach)]], ticks, text: placed(mid) };
  // too short: past the end further along the line
  return { lines: [ext(a, p1, 0), ext(b, p2, 1), [add(lo, u, -reach), add(hi, u, width + 2 * DIM.gap)]], ticks, text: placed(add(hi, u, DIM.gap + width / 2)) };
}

/**
 * An angle between two straight lines meeting at paper point `c`, from direction `a` counter-clockwise to `b` (units):
 * an arc `r` paper mm from `c` with an arrow at each end, extension lines from the lines' far ends (`reach`: how far
 * each line runs out along its direction) where the arc lies past them, the value outside the arc's middle, upright
 * (`width`: its width, mm).
 */
export function angular(c: P2, a: P2, b: P2, r: number, reach: [number, number], value: string, width = 0, style: DimStyle = 'iso129'): DimDrawn {
  const [ta, tb0] = [Math.atan2(a[1], a[0]), Math.atan2(b[1], b[0])];
  const tb = tb0 < ta ? tb0 + 2 * Math.PI : tb0;
  const on = (t: number, k = r): P2 => [c[0] + k * Math.cos(t), c[1] + k * Math.sin(t)];
  const [p, q, m] = [on(ta), on(tb), on((ta + tb) / 2)];
  // arrows along the arc, each pointing out at its end
  const [pa, qa] = [on(ta + DIM.arrow / r), on(tb - DIM.arrow / r)];
  const iso = style === 'iso129';
  const lines: P2[][] = [[p, q], ...(iso ? [] : [arrowHead(p, pa), arrowHead(q, qa)])];
  const off = iso ? DIM.offIso : DIM.off;
  for (const [t, d] of [[ta, reach[0]], [tb, reach[1]]]) if (r > d + off) lines.push([on(t, d + off), on(t, r + DIM.over)]);
  // clear of the arc: as far out as half its box reaches along the middle's direction
  const tm = (ta + tb) / 2;
  const out = on(tm, r + DIM.lift + (width / 2) * Math.abs(Math.cos(tm)) + (DIM.text / 2) * Math.abs(Math.sin(tm)));
  return { lines, ticks: [], ...(iso ? { fills: [arrowFill(p, pa), arrowFill(q, qa)] } : {}), curves: [{ mid: m }], text: { at: [out[0] - width / 2, out[1] - DIM.text / 2], text: value, align: 'left' } };
}

/** A filled arrowhead at `tip` pointing away from `from` (ISO 129-1): a closed triangle `size` mm long, 30° wide. */
export function arrowFill(tip: P2, from: P2, size = DIM.arrow): P2[] {
  const back = unit(sub(from, tip));
  const w = size * Math.tan((15 * Math.PI) / 180);
  const base = add(tip, back, size);
  return [tip, add(base, [-back[1], back[0]], w), add(base, [back[1], -back[0]], w)];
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
 * A diameter or radius as a label: its value on a shelf beside the elbow `c` + `at` (paper mm), away from the tip, a
 * leader from the elbow to `rim` on the circle (`way`: bent round what lies between, elbow to rim; else straight),
 * its tip ISO 129-1 a filled arrowhead, SIA 400 two lines. `width`: the value's width (mm).
 */
export function round(c: P2, r: number, at: P2, value: string, rim = add(c, unit(at), r), style: DimStyle = 'iso129', width = 0, way?: P2[]): DimDrawn {
  const elbow = add(c, at);
  const leader = way ?? [elbow, rim];
  const left = rim[0] > elbow[0]; // the value on the side away from the tip
  const far: P2 = [elbow[0] + (left ? -1 : 1) * (DIM.shoulder / 2 + width), elbow[1]];
  const back = leader[leader.length - 2];
  const iso = style === 'iso129';
  return { lines: [[elbow, far], leader, ...(iso ? [] : [arrowHead(rim, back)])], ticks: [], ...(iso ? { fills: [arrowFill(rim, back)] } : {}), text: { at: [left ? far[0] : elbow[0] + DIM.shoulder / 2, elbow[1] + DIM.lift], text: value, align: 'left' } };
}
