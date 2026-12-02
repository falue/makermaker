import { anchorAt, centreMoved, placed, pointMoved } from '../viewer/shapes';
import { arcOf, type DrawnProfile } from './profiles';
import { paramLookup, resolve } from './resolve';
import type { Curve, Doc } from './types';

type UV = [number, number];
type Pathed = Extract<DrawnProfile, { pts: UV[] }>;

/** A side of a resolved line or polygon as it is now: length (straight), diameter and sweep (an arc; radians), direction (radians). */
export function sideNow(p: Pathed, i: number) {
  const [a, b] = [p.pts[i], p.pts[(i + 1) % p.pts.length]];
  const c = p.curves?.[i];
  const arc = c && 'mid' in c ? arcOf(a, c.mid, b) : null;
  return { l: Math.hypot(b[0] - a[0], b[1] - a[1]), d: arc ? arc.r * 2 : null, sweep: arc ? Math.abs(arc.a1 - arc.a0) : null, dir: Math.atan2(b[1] - a[1], b[0] - a[0]), straight: !c };
}

/**
 * Point `from` moved by `by`, and what follows it along with it, up to `to` (all rigid); the side after `to` takes up the
 * change (a line's end: none, it all moves).
 */
function followingMoved(p: Pathed, from: number, to: number, by: UV): Pathed {
  const at = (v: UV): UV => [v[0] + by[0], v[1] + by[1]];
  const whole = p.kind === 'line' && to === p.pts.length - 1;
  const moved = whole ? p : pointMoved(p, to, at(p.pts[to]));
  // what lies before `from` and after `to` stays, though moving `to` held tangents through it
  const curves = moved.curves?.map((c, k) => (k < from - 1 || k > to ? p.curves![k] : c));
  for (let k = from; k < to; k++) {
    const c = p.curves?.[k];
    if (curves) curves[k] = !c ? null : 'c1' in c ? { c1: at(c.c1), c2: at(c.c2) } : { mid: at(c.mid) };
  }
  return { ...moved, pts: moved.pts.map((v, k) => (k < from || k > to ? p.pts[k] : k < to || whole ? at(p.pts[k]) : v)), ...(curves ? { curves } : {}) };
}

/**
 * Side `i`'s end moved to `end`, what follows along; on a polygon a side with no size takes up the change: the one before
 * its last point, else the closing one, else the nearest before them (none: the one before its last point); `mid`: the
 * side becomes the arc through it.
 */
function endMoved(q: Pathed, i: number, end: UV, mid?: UV): Pathed {
  const n = q.pts.length;
  const next = (i + 1) % n;
  const free = (k: number) => !q.sizes?.[k] || (!q.sizes[k]!.l && q.sizes[k]!.deg === undefined && !q.sizes[k]!.d);
  const order = [n - 2, n - 1, ...Array.from({ length: n - 2 }, (_, j) => n - 3 - j)];
  const last = q.kind === 'polygon' ? (order.find((k) => k >= next && free(k)) ?? n - 2) : n - 1;
  if (Math.hypot(end[0] - q.pts[next][0], end[1] - q.pts[next][1]) > 1e-7) q = next && next < last ? followingMoved(q, next, last, [end[0] - q.pts[next][0], end[1] - q.pts[next][1]]) : pointMoved(q, next, end);
  return mid ? { ...q, curves: q.curves!.map((c, k) => (k === i ? { mid } : c)) } : q;
}

/**
 * The points as a resolved line's or polygon's sides' sizes say, side after side, as if each were dragged there; what
 * follows a changed side moves along. A polygon stays closed: a side with no size takes up the change (see `endMoved`). An arc with a sweep angle keeps its start and the way it leaves it (at its diameter, if one
 * is set), its end moving.
 */
export function sized<T extends Pathed>(p: T): T {
  if (!p.sizes?.some(Boolean)) return p;
  let q: Pathed = p.kind === 'polygon' ? { ...p, rot: 0 } : p;
  p.sizes.forEach((s, i) => {
    if (!s || i >= q.pts.length) return;
    const now = sideNow(q, i);
    const deg = s.deg !== undefined && Number.isFinite(s.deg) ? s.deg : null;
    if (now.d !== null && deg) {
      const a = q.pts[i];
      const arc = arcOf(a, (q.curves![i] as { mid: UV }).mid, q.pts[(i + 1) % q.pts.length])!;
      const r = s.d && s.d > 0 ? s.d / 2 : arc.r;
      const m: UV = [a[0] + ((arc.c[0] - a[0]) * r) / arc.r, a[1] + ((arc.c[1] - a[1]) * r) / arc.r];
      const turn = Math.sign(arc.a1 - arc.a0) * Math.min((Math.abs(deg) * Math.PI) / 180, 2 * Math.PI - 0.01);
      const round = (k: number): UV => [m[0] + r * Math.cos(arc.a0 + k), m[1] + r * Math.sin(arc.a0 + k)];
      q = endMoved(q, i, round(turn), round(turn / 2));
    } else if (now.d !== null && s.d && s.d > 0) q = centreMoved(q, i, [0, 0], s.d / 2);
    else if (now.straight && (s.l || deg !== null)) {
      const typedDir = deg === null ? null : (s.base ?? 0) + (deg * Math.PI) / 180;
      const l = s.l && Number.isFinite(s.l) ? (typedDir === null ? Math.abs(s.l) : s.l) : now.l;
      const dir = typedDir ?? now.dir;
      const a = q.pts[i];
      q = endMoved(q, i, [a[0] + l * Math.cos(dir), a[1] + l * Math.sin(dir)]);
    }
  });
  return { ...p, pts: q.pts, ...(q.curves ? { curves: q.curves } : {}) };
}

/**
 * `sized`; a polygon keeps its reference point `ref` (see `anchorAt`; undefined: none chosen) in place: a turned one
 * always (none chosen: its centre, as its turn's middle moves), an unturned one when one is chosen (else its last point).
 */
export const sizedAround = <T extends Pathed>(p: T, ref?: UV): T => (p.kind === 'polygon' && (p.rot || ref) ? (placed(sized(p), ref ?? [0, 0], anchorAt(p, ref ?? [0, 0])) as T) : sized(p));

const round = (q: UV): UV => [+q[0].toFixed(4), +q[1].toFixed(4)];
export const roundedCurves = (curves: (Curve | null)[]) => curves.map((c) => (!c ? null : 'c1' in c ? { c1: round(c.c1), c2: round(c.c2) } : { mid: round(c.mid) }));

/**
 * Parameters changed: every line and polygon follows its sides' sizes; a polygon keeps its reference point (`refOf`, by
 * shape id: the one chosen, if any; see `sizedAround`). What does not move stays the same object.
 */
export function followSizes(next: Doc, prev: Doc, refOf: (id: string) => UV | undefined = () => undefined): Doc {
  if (next.params === prev.params) return next;
  const lookup = paramLookup(next.params);
  const walk = <T>(o: T): T => {
    if (typeof o !== 'object' || !o) return o;
    if (Array.isArray(o)) {
      const out = o.map(walk);
      return out.some((v, k) => v !== o[k]) ? (out as T) : o;
    }
    const shape = o as unknown as { id: string; sizes?: unknown; pts?: UV[] };
    if (shape.sizes && shape.pts) {
      const errors = new Map<string, string>();
      const r = resolve(o, lookup, '', errors) as unknown as Pathed;
      if (errors.size) return o;
      const s = sizedAround(r, refOf(shape.id));
      const pts = s.pts.map(round);
      if (pts.every((q, k) => Math.hypot(q[0] - shape.pts![k][0], q[1] - shape.pts![k][1]) < 1e-4)) return o;
      return { ...o, pts, ...(s.curves ? { curves: roundedCurves(s.curves) } : {}) };
    }
    let out: Record<string, unknown> | null = null;
    for (const [k, v] of Object.entries(o)) {
      const w = walk(v);
      if (w !== v) (out ??= { ...(o as Record<string, unknown>) })[k] = w;
    }
    return (out ?? o) as T;
  };
  const [sketches, bodies] = [walk(next.sketches), walk(next.bodies)];
  return sketches === next.sketches && bodies === next.bodies ? next : { ...next, sketches, bodies };
}
