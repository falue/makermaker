import type { ExactEdge } from '../kernel/exact';
import { add, cross, dot, norm, scale, sub, type Frame, type V3 } from './frames';
import { fewerCubics } from './profiles';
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
 * `circle`), a circle or ellipse at an angle in cubics within `tol` mm, any other curve as few cubics as stay within
 * `tol` of its path. An edge standing square to the plane: no sides.
 */
export function projectEdge(e: ExactEdge, f: Frame, tol = 1e-3): Side[] | { circle: { c: P2; r: number } } {
  const closed = same(e.a, e.b);
  if (e.kind === 'line') {
    const [from, to] = [uv(f, e.a), uv(f, e.b)];
    return Math.hypot(to[0] - from[0], to[1] - from[1]) < NEAR ? [] : [{ from, to, curve: null }];
  }
  if (e.kind === 'circle' && Math.abs(dot(norm(e.n), f.n)) > 1 - 1e-9) return closed ? { circle: { c: uv(f, e.c), r: e.r } } : [{ from: uv(f, e.a), to: uv(f, e.b), curve: { mid: uv(f, e.mid) } }];
  if (e.kind === 'circle' || e.kind === 'ellipse') {
    // c + x rx cos t + y ry sin t, from a through mid to b; a closed one all the way round
    const [x, rx, ry] = e.kind === 'circle' ? [norm(sub(e.a, e.c)), e.r, e.r] : [norm(e.x), e.major, e.minor];
    const y = cross(norm(e.n), x);
    const at = (t: number) => add(e.c, add(scale(x, rx * Math.cos(t)), scale(y, ry * Math.sin(t))));
    const along = (t: number) => add(scale(x, -rx * Math.sin(t)), scale(y, ry * Math.cos(t)));
    const angle = (p: V3) => Math.atan2(dot(sub(p, e.c), y) / ry, dot(sub(p, e.c), x) / rx);
    const t0 = angle(e.a);
    const from = (p: V3) => (((angle(p) - t0) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
    const mid = e.kind === 'circle' ? e.mid : e.path.pts[e.path.pts.length >> 1];
    const [tb, tm] = [from(e.b), from(mid)];
    const sweep = closed ? 2 * Math.PI : tm < tb ? tb : tb - 2 * Math.PI;
    // seen edge on: straight, there and back between where it goes farthest each way
    if (Math.abs(dot(norm(e.n), f.n)) < 1e-9) {
      const d = cross(norm(e.n), f.n);
      const far = Math.atan2(ry * dot(y, d), rx * dot(x, d));
      const turns = [0, Math.PI].map((k) => ((((far + k - t0) * Math.sign(sweep)) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)).filter((t) => t > 1e-9 && t < Math.abs(sweep) - 1e-9);
      const ts = [0, ...turns.sort((u, w) => u - w), Math.abs(sweep)].map((t) => t0 + t * Math.sign(sweep));
      return ts.slice(1).map((t, i) => ({ from: uv(f, at(ts[i])), to: uv(f, at(t)), curve: null })).filter((q) => Math.hypot(q.to[0] - q.from[0], q.to[1] - q.from[1]) > NEAR);
    }
    // a quarter turn's cubic strays 2.7e-4 of the radius, less by the step's sixth power
    const step = (Math.PI / 2) * Math.min(1, (tol / (2.7e-4 * Math.max(rx, ry))) ** (1 / 6));
    const n = Math.ceil(Math.abs(sweep) / step - 1e-9);
    const k = (4 / 3) * Math.tan(sweep / n / 4);
    return Array.from({ length: n }, (_, i) => {
      const [u, w] = [t0 + (i * sweep) / n, t0 + ((i + 1) * sweep) / n];
      return cubic(f, at(u), add(at(u), scale(along(u), k)), sub(at(w), scale(along(w), k)), at(w));
    });
  }
  // a free curve: its path's Hermite pieces (handles a third of the chord along its directions), as few as fit
  const { pts, dirs } = e.path;
  const piece = (i: number) => {
    const [p, q] = [pts[i], pts[i + 1]];
    const l = Math.hypot(...sub(q, p)) / 3;
    return cubic(f, p, add(p, scale(dirs[i], l)), sub(q, scale(dirs[i + 1], l)), q);
  };
  const sides = pts.slice(1).map((_, i) => piece(i)).filter((s) => Math.hypot(s.to[0] - s.from[0], s.to[1] - s.from[1]) > NEAR);
  if (!sides.length) return [];
  const fewer = fewerCubics([sides[0].from, ...sides.map((s) => s.to)], sides.map((s) => s.curve as { c1: P2; c2: P2 }), tol);
  return fewer.curves.map((curve, i) => ({ from: fewer.pts[i], to: fewer.pts[i + 1], curve }));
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
  // there and back along one straight line (a face standing square to the plane, a circle seen edge on): that line,
  // between its two points farthest apart
  if (round && !kept.some((s) => s.curve)) {
    const far = (from: P2) => pts.reduce((a, b) => (Math.hypot(b[0] - from[0], b[1] - from[1]) > Math.hypot(a[0] - from[0], a[1] - from[1]) ? b : a));
    const b = far(pts[0]);
    const a = far(b);
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const off = (p: P2) => Math.abs((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])) / (l || 1);
    if (pts.every((p) => off(p) < 1e-6)) return { kind: 'line', pts: [a, b], curves: [null] };
  }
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
