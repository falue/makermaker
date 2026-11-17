import type { ExactEdge } from '../kernel/exact';
import { add, cross, dot, norm, scale, sub, type Frame, type V3 } from './frames';
import type { Curve } from './types';

type P2 = [number, number];
/** A side of a projected line, from `from` to `to`: straight, a cubic or a round arc (see `Curve`). */
export type Side = { from: P2; to: P2; curve: Curve | null };
/** Projected geometry: a whole circle, an open line or a closed outline, in the plane's coordinates. */
export type Projected = { kind: 'circle'; c: P2; r: number } | { kind: 'line' | 'polygon'; pts: P2[]; curves: (Curve | null)[] };

const NEAR = 1e-6;
const uv = (f: Frame, p: V3): P2 => [dot(sub(p, f.o), f.x), dot(sub(p, f.o), f.y)];
const same = (a: V3, b: V3) => Math.hypot(...sub(a, b)) < 1e-5;

/** The sides of a cubic from `p` to `q` with handles `c1`, `c2` (world), seen square onto `f`. */
const cubic = (f: Frame, p: V3, c1: V3, c2: V3, q: V3): Side => ({ from: uv(f, p), to: uv(f, q), curve: { c1: uv(f, c1), c2: uv(f, c2) } });

/**
 * Edge `e` (world) seen square onto plane `f`: a line as it is, a circle or arc facing the plane as one (a whole circle:
 * `circle`), any other curve in cubic pieces (an arc a quarter turn at most each, an ellipse or free curve by its
 * path). An edge standing square to the plane: no sides.
 */
export function projectEdge(e: ExactEdge, f: Frame): Side[] | { circle: { c: P2; r: number } } {
  const closed = same(e.a, e.b);
  if (e.kind === 'line') {
    const [from, to] = [uv(f, e.a), uv(f, e.b)];
    return Math.hypot(to[0] - from[0], to[1] - from[1]) < NEAR ? [] : [{ from, to, curve: null }];
  }
  if (e.kind === 'circle') {
    const facing = Math.abs(dot(norm(e.n), f.n)) > 1 - 1e-9;
    if (facing) return closed ? { circle: { c: uv(f, e.c), r: e.r } } : [{ from: uv(f, e.a), to: uv(f, e.b), curve: { mid: uv(f, e.mid) } }];
    // the arc from a through mid to b around its axis, in pieces of a quarter turn at most
    const u = norm(sub(e.a, e.c));
    const v = cross(norm(e.n), u);
    const angle = (p: V3) => {
      const t = Math.atan2(dot(sub(p, e.c), v), dot(sub(p, e.c), u));
      return t < 0 ? t + 2 * Math.PI : t;
    };
    const [tb, tm] = [angle(e.b), angle(e.mid)];
    const sweep = closed ? 2 * Math.PI : tm < tb ? tb : tb - 2 * Math.PI;
    const n = Math.ceil(Math.abs(sweep) / (Math.PI / 2) - 1e-9);
    const step = sweep / n;
    const at = (t: number) => add(e.c, add(scale(u, e.r * Math.cos(t)), scale(v, e.r * Math.sin(t))));
    const along = (t: number) => add(scale(u, -e.r * Math.sin(t)), scale(v, e.r * Math.cos(t)));
    const k = (4 / 3) * Math.tan(step / 4);
    return Array.from({ length: n }, (_, i) => {
      const [t0, t1] = [i * step, (i + 1) * step];
      return cubic(f, at(t0), add(at(t0), scale(along(t0), k)), sub(at(t1), scale(along(t1), k)), at(t1));
    });
  }
  // an ellipse or free curve: its path's Hermite pieces (handles a third of the chord along its directions)
  const { pts, dirs } = e.path;
  return pts.slice(1).map((q, i) => {
    const p = pts[i];
    const l = Math.hypot(...sub(q, p)) / 3;
    return cubic(f, p, add(p, scale(dirs[i], l)), sub(q, scale(dirs[i + 1], l)), q);
  });
}

const reversed = (sides: Side[]): Side[] => sides.map((s) => ({ from: s.to, to: s.from, curve: s.curve && 'c1' in s.curve ? { c1: s.curve.c2, c2: s.curve.c1 } : s.curve })).reverse();

/** Sides end to end as a line, or a closed outline when they come back to their start. */
function joined(sides: Side[]): Projected | null {
  // sides that shrank to a point (an edge square to the plane, in a loop) fall away
  const kept = sides.filter((s) => s.curve || Math.hypot(s.to[0] - s.from[0], s.to[1] - s.from[1]) > NEAR);
  if (!kept.length) return null;
  const end = kept.at(-1)!.to;
  const round = kept.length > 1 && Math.hypot(end[0] - kept[0].from[0], end[1] - kept[0].from[1]) < 1e-5;
  const pts = [kept[0].from, ...kept.map((s) => s.to)];
  // there and back along one straight line (a face standing square to the plane): that line
  if (round && kept.length === 2 && !kept.some((s) => s.curve)) return { kind: 'line', pts: pts.slice(0, 2), curves: [null] };
  return { kind: round ? 'polygon' : 'line', pts: round ? pts.slice(0, -1) : pts, curves: kept.map((s) => s.curve) };
}

/** An edge (world) seen square onto plane `f` as one shape; null: it stands square to the plane. */
export function projectedEdge(e: ExactEdge, f: Frame): Projected | null {
  const p = projectEdge(e, f);
  return 'circle' in p ? { kind: 'circle', ...p.circle } : joined(p);
}

/**
 * A face's loops of edges (world, each loop in any order and either way round) seen square onto plane `f`: each loop
 * one closed outline (a loop of one whole circle facing the plane: that circle); an open chain one line from one free
 * end to the other; edges that do not meet end to end: each edge on its own.
 */
export function projectedLoops(loops: ExactEdge[][], f: Frame): Projected[] {
  return loops.flatMap((loop): Projected[] => {
    if (loop.length === 1) return [projectedEdge(loop[0], f)].filter((p): p is Projected => !!p);
    // end to end in the world: each next edge starts (or, turned round, ends) where the last one ended; an open chain
    // from an end no other edge meets
    const free = (p: V3) => loop.filter((e) => same(e.a, p) || same(e.b, p)).length === 1;
    const left = [...loop];
    const [first] = left.splice(Math.max(0, left.findIndex((e) => free(e.a) || free(e.b))), 1);
    const turned = !free(first.a) && free(first.b);
    const chain: { e: ExactEdge; flip: boolean }[] = [{ e: first, flip: turned }];
    let end = turned ? first.a : first.b;
    while (left.length) {
      const k = left.findIndex((e) => same(e.a, end) || same(e.b, end));
      if (k < 0) return loop.flatMap((e) => [projectedEdge(e, f)].filter((p): p is Projected => !!p));
      const [e] = left.splice(k, 1);
      const flip = !same(e.a, end);
      chain.push({ e, flip });
      end = flip ? e.a : e.b;
    }
    const sides = chain.flatMap(({ e, flip }) => {
      const p = projectEdge(e, f);
      const s = 'circle' in p ? [] : p;
      return flip ? reversed(s) : s;
    });
    const out = joined(sides);
    return out ? [out] : [];
  });
}

/** An exact edge (body coordinates) placed into the world by `place` (a 4×4 column-major matrix, turn and move only). */
export function edgeInWorld(e: ExactEdge, place: ArrayLike<number>): ExactEdge {
  const m = place;
  const point = (p: V3): V3 => [m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13], m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14]];
  const dir = (d: V3): V3 => [m[0] * d[0] + m[4] * d[1] + m[8] * d[2], m[1] * d[0] + m[5] * d[1] + m[9] * d[2], m[2] * d[0] + m[6] * d[1] + m[10] * d[2]];
  const path = (p: { pts: V3[]; dirs: V3[] }) => ({ pts: p.pts.map(point), dirs: p.dirs.map(dir) });
  const ends = { a: point(e.a), b: point(e.b), length: e.length };
  if (e.kind === 'line') return { kind: 'line', ...ends };
  if (e.kind === 'circle') return { kind: 'circle', c: point(e.c), n: dir(e.n), r: e.r, mid: point(e.mid), ...ends };
  if (e.kind === 'ellipse') return { kind: 'ellipse', c: point(e.c), n: dir(e.n), x: dir(e.x), major: e.major, minor: e.minor, path: path(e.path), ...ends };
  return { kind: 'curve', path: path(e.path), ...ends };
}
