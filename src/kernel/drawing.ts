import { cast, getOC, makeBox, ProjectionCamera, type Edge, type Shape3D } from 'replicad';
import { arcOf, biarcs } from '../doc/profiles';
import type { Cut } from '../io/cutfile';
import { placed as inWorld, unplaced, type Place } from '../doc/frames';
import { placeShape } from './build';

type V3 = [number, number, number];
type P2 = [number, number];

const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (v: V3): V3 => {
  const l = Math.hypot(...v);
  return [v[0] / l, v[1] / l, v[2] / l];
};

/**
 * The picture's axes seen from `eye` (toward the viewer): x right (`right` if given: a group's turned view), y up;
 * else world z up, seen along z world x right.
 */
export function pictureAxes(eye: V3, right?: V3) {
  const e = unit(eye);
  const side = cross([0, 0, 1], e);
  const x = right ? unit(right) : Math.hypot(...side) < 1e-9 ? ([1, 0, 0] as V3) : unit(side);
  return { eye: e, x, y: cross(e, x) };
}

/** Which of OpenCascade's hidden-line results: sharp edges, smooth ones (tangent: Rg1), seams (RgN), outlines; seen or hidden. */
export type LineKind = 'sharp' | 'smooth' | 'seam' | 'outline';

/**
 * OpenCascade's hidden line removal of `shape` seen from `eye`: `each` gets every edge of the kinds asked for (seen, and
 * hidden when `hidden`), in the picture plane (its x and y are the picture's, see `pictureAxes`). Edges are freed after.
 */
export function hiddenLines(shape: Shape3D, eye: V3, kinds: LineKind[], hidden: boolean, each: (edge: Edge, seen: boolean, kind: LineKind) => void, right?: V3, persp?: Perspective) {
  const oc = getOC();
  const { eye: e, x } = pictureAxes(eye, right);
  // in perspective the picture plane goes through its middle, the eye `persp.far` in front of it; the shape is moved
  // there to the origin first (far from it OpenCascade gets curved faces' outlines wrong), the picture stays the same
  const camera = new ProjectionCamera([0, 0, 0], e, x);
  const moved = persp && shape.clone().translate(persp.at.map((v) => -v) as V3);
  const algo = new oc.HLRBRep_Algo();
  algo.Add((moved || shape).wrapped, 0);
  const projector = persp ? new oc.HLRAlgo_Projector(camera.wrapped, persp.far) : new oc.HLRAlgo_Projector(camera.wrapped);
  algo.Projector(projector);
  algo.Update();
  algo.Hide();
  const shapes = new oc.HLRBRep_HLRToShape(algo);
  const parts = {
    sharp: [() => shapes.VCompound(), () => shapes.HCompound()],
    smooth: [() => shapes.Rg1LineVCompound(), () => shapes.Rg1LineHCompound()],
    seam: [() => shapes.RgNLineVCompound(), () => shapes.RgNLineHCompound()],
    outline: [() => shapes.OutLineVCompound(), () => shapes.OutLineHCompound()],
  };
  for (const k of kinds)
    for (const seen of hidden ? [true, false] : [true]) {
      const part = parts[k][seen ? 0 : 1]();
      if (part.IsNull()) continue;
      for (const edge of cast(part).edges) {
        oc.BRepLib.BuildCurves3d(edge.wrapped);
        each(edge, seen, k);
        edge.delete();
      }
      part.delete();
    }
  [shapes, projector, algo, camera, ...(moved ? [moved] : [])].forEach((o) => o.delete());
}

/** A drawing's line: a path (arcs exact) or a circle, `hidden`: behind the shape (drawn thin dashed), `section`: a cut face's outline (drawn thick). */
export type DrawLine = Cut & { hidden?: boolean; section?: boolean; /** seen through a see-through body: how dark (1: black) */ shade?: number; /** within a part's face, not its contour: drawn thin */ inner?: boolean };

/** A perspective: the middle the picture plane goes through, how far in front of it the eye is (mm). */
type Perspective = { at: V3; far: number };

/**
 * A drawing view: its lines, its cut faces as triangles to hatch, per part (x0, y0, x1, y1, x2, y2 … in the picture
 * plane, model mm), its holes seen end on (see `holesOf`), its corners and circles (see `cornersOf`) and its picture's
 * x and y in the world (`axes`); those not in perspective.
 */
export type ViewDrawing = { lines: DrawLine[]; /** faces shaded, farthest first: picture triangles (x, y per corner) in one grey each (0 black … 1 white) */ shading?: { tris: number[]; tone: number }[]; hatch: number[][]; holes: { c: P2; r: number }[]; corners: { p: P2; at: V3 }[]; circles?: { c: V3; r: number; n: V3; pts?: V3[] }[]; axes?: [V3, V3] };

/**
 * A section of a drawing (mm): what is kept is the union of `boxes` (per axis [from, to], null open; in the axes of
 * `place`, a group's turned origin, else the world's), each cut by `planes` (world; each keeps the side its normal
 * points to), as the 3D view's section shows it.
 */
export type DrawCut = { boxes: [number | null, number | null][][]; planes: { point: V3; normal: V3 }[]; place?: Place };

/** `shape` with `cut` taken off; null: nothing left. Its cut planes, for the faces lying on them (see `cutFaces`). */
function sectioned(shape: Shape3D, cut: DrawCut): { shape: Shape3D; planes: { point: V3; normal: V3 }[] } | null {
  const [lo, hi] = shape.boundingBox.bounds as [V3, V3];
  const reach = Math.hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) + 1;
  // the boxes in their own axes, open ends past the shape all round, then turned into place
  const middle = (cut.place ? unplaced(cut.place, lo.map((c, i) => (c + hi[i]) / 2) as V3) : lo.map((c, i) => (c + hi[i]) / 2)) as V3;
  const keep = cut.boxes.map((box) => {
    const [a, b] = [0, 1].map((k) => box.map(([f, t], i) => (k ? (t ?? middle[i] + reach) : (f ?? middle[i] - reach))) as V3);
    const made = makeBox(a, b) as Shape3D;
    return cut.place ? placeShape(made, cut.place) : made;
  });
  const halves = cut.planes.map(({ point, normal }) => {
    const n = unit(normal);
    const r = reach + Math.hypot(...point.map((v, i) => v - (lo[i] + hi[i]) / 2));
    const axis = cross([0, 0, 1], n);
    const turned = Math.hypot(...axis) < 1e-9 ? (n[2] > 0 ? null : ([1, 0, 0] as V3)) : unit(axis);
    const box = makeBox([-r, -r, 0], [r, r, 2 * r]) as Shape3D;
    const angle = (Math.acos(Math.max(-1, Math.min(1, n[2]))) * 180) / Math.PI;
    return (turned ? box.rotate(angle, [0, 0, 0], turned) : box).translate(...point);
  });
  let kept = keep.reduce((a, b) => a.fuse(b));
  for (const h of halves) kept = kept.intersect(h);
  const out = shape.intersect(kept);
  kept.delete();
  if (!out.faces.length) return out.delete(), null;
  const planes = [...cut.planes.map((p) => ({ point: p.point, normal: unit(p.normal) }))];
  // the boxes' cut planes, in the world
  const world = (p: V3, direction = false) => (cut.place ? inWorld(cut.place, p, direction) : p);
  for (const box of cut.boxes)
    box.forEach(([f, t], i) => {
      const n: V3 = [0, 0, 0];
      n[i] = 1;
      for (const [v, s] of [[f, 1], [t, -1]] as const) if (v !== null) planes.push({ point: world(n.map((c) => c * v) as V3), normal: world(n.map((c) => c * s) as V3, true) });
    });
  return { shape: out, planes };
}

/** A model point (world mm) in the picture as `hiddenLines` sets it: straight along the eye, or (perspective) toward it. */
function pictureOf(eye: V3, right?: V3, persp?: Perspective) {
  const { eye: e, x, y } = pictureAxes(eye, right);
  const dot = (a: number[], b: number[]) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const from = persp && persp.at.map((c, i) => c + e[i] * persp.far);
  return (p: number[]): P2 => {
    if (!from) return [dot(p, x), dot(p, y)];
    const r = p.map((c, i) => c - from[i]);
    const k = persp!.far / -dot(r, e);
    return [dot(r, x) * k, dot(r, y) * k];
  };
}

/**
 * The outlines of the faces of `shape` lying on one of `planes` (its cut faces), drawn thick (`section`): straight
 * edges and, on a face square to the eye, circles and arcs exact; other curves as points 1/64 of them apart.
 */
function cutOutlines(shape: Shape3D, planes: { point: V3; normal: V3 }[], eye: V3, right?: V3, persp?: Perspective): DrawLine[] {
  const picture = pictureOf(eye, right, persp);
  const square = (n: V3) => !persp && Math.abs(Math.abs(n[0] * eye[0] + n[1] * eye[1] + n[2] * eye[2]) / Math.hypot(...eye) - 1) < 1e-6;
  const out: DrawLine[] = [];
  for (const face of cutOn(shape, planes, eye)) {
    const flat = square(face.normalAt().normalized().toTuple() as V3);
    for (const edge of face.edges) {
      const at = (t: number) => {
        const v = edge.pointAt(t);
        const p = picture(v.toTuple());
        v.delete();
        return p;
      };
      const [a, b] = [at(0), at(1)];
      if (edge.geomType === 'LINE') out.push({ hole: false, pts: [a, b], curves: [null], open: true, section: true });
      else if (edge.geomType === 'CIRCLE' && flat) {
        const whole = Math.hypot(a[0] - b[0], a[1] - b[1]) < 1e-7;
        const arc = whole && arcOf(a, at(1 / 3), at(2 / 3));
        out.push(arc ? { hole: false, pts: [], curves: [], circle: { c: arc.c, r: arc.r }, section: true } : { hole: false, pts: [a, b], curves: [{ mid: at(0.5) }], open: true, section: true });
      } else {
        const pts = Array.from({ length: 65 }, (_, i) => at(i / 64));
        out.push({ hole: false, pts, curves: pts.slice(1).map(() => null), open: true, section: true });
      }
      edge.delete();
    }
    face.delete();
  }
  return out;
}

/** The plane faces of `shape` lying on one of `planes` (its cut faces) that `eye` does not see edge-on. */
function cutOn(shape: Shape3D, planes: { point: V3; normal: V3 }[], eye: V3) {
  const dot = (a: number[], b: number[]) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const e = pictureAxes(eye).eye;
  return shape.faces.filter((face) => {
    if (face.geomType !== 'PLANE') return false;
    const n = face.normalAt().normalized().toTuple();
    const c = face.center.toTuple();
    return planes.some((p) => Math.abs(Math.abs(dot(n, p.normal)) - 1) < 1e-6 && Math.abs(dot(c.map((v, i) => v - p.point[i]), p.normal)) < 1e-6) && Math.abs(dot(n, e)) >= 0.05;
  });
}

/** The faces of `shape` lying on one of `planes` (its cut faces) seen from `eye`, as triangles in the picture plane; edge-on ones left out. */
function cutFaces(shape: Shape3D, planes: { point: V3; normal: V3 }[], eye: V3, right?: V3, persp?: Perspective): number[] {
  const picture = pictureOf(eye, right, persp);
  const out: number[] = [];
  for (const face of cutOn(shape, planes, eye)) {
    const m = face.mesh({ tolerance: 0.05, angularTolerance: 0.2 });
    for (const k of m.triangles) out.push(...picture([m.vertices[3 * k], m.vertices[3 * k + 1], m.vertices[3 * k + 2]]));
    face.delete();
  }
  return out;
}

/**
 * In perspective (see `hiddenLines`): a picture edge drawn again exactly from the curved model edge of `shape` it lies
 * on (its ends and middle on that edge's picture, within 1 % of the shape's size), fitted by arcs; null: none found.
 */
function perspectiveCurves(shape: Shape3D, eye: V3, right: V3 | undefined, persp: Perspective) {
  const { eye: e, x, y } = pictureAxes(eye, right);
  const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const picture = (p: V3): P2 => {
    const q: V3 = [p[0] - persp.at[0], p[1] - persp.at[1], p[2] - persp.at[2]];
    const k = persp.far / (persp.far - dot(q, e));
    return [dot(q, x) * k, dot(q, y) * k];
  };
  const [lo, hi] = shape.boundingBox.bounds as [V3, V3];
  const tol = 0.01 * Math.hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]);
  // each curved edge: where it runs in the picture, sampled
  const N = 256;
  const sources = shape.edges.flatMap((edge) => {
    if (edge.geomType === 'LINE') return edge.delete(), [];
    const at = (t: number) => {
      const v = edge.pointAt(t);
      const p = picture([v.x, v.y, v.z]);
      v.delete();
      return p;
    };
    const pts = Array.from({ length: N + 1 }, (_, i) => at(i / N));
    const closed = Math.hypot(pts[0][0] - pts[N][0], pts[0][1] - pts[N][1]) < 1e-6;
    return [{ edge, at, pts, closed }];
  });
  const near = (pts: P2[], [u, v]: P2) => pts.reduce((best, p, i) => (Math.hypot(p[0] - u, p[1] - v) < best.d ? { i, d: Math.hypot(p[0] - u, p[1] - v) } : best), { i: 0, d: Infinity });
  // the parameter of `at` nearest picture point q, from sample i on (a ternary search between its neighbours)
  const exactly = (at: (t: number) => P2, i: number, [u, v]: P2) => {
    let [l, r] = [Math.max(0, i - 1) / N, Math.min(N, i + 1) / N];
    const d = (t: number) => Math.hypot(at(t)[0] - u, at(t)[1] - v);
    for (let k = 0; k < 30; k++) {
      const [p, q] = [l + (r - l) / 3, r - (r - l) / 3];
      if (d(p) < d(q)) r = q;
      else l = p;
    }
    return (l + r) / 2;
  };
  const line = (edge: Edge): Cut | null => {
    const end = (t: number): P2 => {
      const v = edge.pointAt(t);
      return [v.x, v.y];
    };
    const [a, m, b] = [end(0), end(0.5), end(1)];
    for (const s of sources) {
      const [ia, ib, im] = [near(s.pts, a), near(s.pts, b), near(s.pts, m)];
      if (ia.d > tol || ib.d > tol || im.d > tol) continue;
      // the parameters along it; a closed edge whole, or the way round through the middle's
      let [t0, t1] = [exactly(s.at, ia.i, a), exactly(s.at, ib.i, b)];
      const whole = s.closed && Math.hypot(a[0] - b[0], a[1] - b[1]) < 1e-6;
      if (whole) [t0, t1] = [0, 1];
      else if (s.closed && !(im.i > Math.min(ia.i, ib.i) && im.i < Math.max(ia.i, ib.i))) t1 += t1 > t0 ? -1 : 1;
      const wrap = (t: number) => ((t % 1) + 1) % 1;
      const along = (u: number) => s.at(wrap(t0 + (t1 - t0) * u));
      const fit = biarcs(along, (u) => {
        const [p, q] = [along(Math.max(0, u - 1e-4)), along(Math.min(1, u + 1e-4))];
        return [q[0] - p[0], q[1] - p[1]];
      });
      return { hole: false, pts: fit.pts, curves: fit.curves, open: true };
    }
    return null;
  };
  return { line, done: () => sources.forEach((s) => s.edge.delete()) };
}

/** An edge in the picture plane as a path: straight, an arc (or a whole circle) exact, any other curve as arcs within 1 µm. */
function lineOf(edge: Edge): Cut {
  const at = (t: number): P2 => {
    const p = edge.pointAt(t);
    return [p.x, p.y];
  };
  if (edge.geomType === 'LINE') return { hole: false, pts: [at(0), at(1)], curves: [null], open: true };
  const [a, b] = [at(0), at(1)];
  if (edge.geomType === 'CIRCLE') {
    if (Math.hypot(a[0] - b[0], a[1] - b[1]) < 1e-7) {
      const arc = arcOf(a, at(1 / 3), at(2 / 3));
      if (arc) return { hole: false, pts: [], curves: [], circle: { c: arc.c, r: arc.r } };
    }
    return { hole: false, pts: [a, b], curves: [{ mid: at(0.5) }], open: true };
  }
  const fit = biarcs(at, (t) => {
    const d = edge.tangentAt(t);
    return [d.x, d.y];
  });
  return { hole: false, pts: fit.pts, curves: fit.curves, open: true };
}

/** `span` less the parts `covers` cover (1D, from-to pairs), pieces shorter than `tol` left out. */
function spansLeft(span: [number, number], covers: [number, number][], tol: number): [number, number][] {
  let left = [span];
  for (const [c0, c1] of covers) left = left.flatMap(([a, b]): [number, number][] => (c1 <= a || c0 >= b ? [[a, b]] : [...(c0 > a ? [[a, c0] as [number, number]] : []), ...(c1 < b ? [[c1, b] as [number, number]] : [])]));
  return left.filter(([a, b]) => b - a > tol);
}

/**
 * Hidden lines less where seen lines lie on them (printed, a dashed line under a solid one looks solid), and where
 * hidden ones kept already do (two dashed lines on each other, their dashes apart, look like one solid): straight ones
 * trimmed by straight ones along the same line, arcs and circles by ones on the same circle (within `tol` mm).
 */
export function withoutDoubled(lines: DrawLine[], tol = 1e-4): DrawLine[] {
  const seen = lines.filter((l) => !l.hidden);
  const straight = (l: DrawLine) => !l.circle && l.pts.length === 2 && !l.curves[0];
  const round = (l: DrawLine) => (l.circle ? { c: l.circle.c, r: l.circle.r, from: 0, turn: 2 * Math.PI } : l.pts.length === 2 && l.curves[0] && 'mid' in l.curves[0] ? arcSpan(l.pts[0], l.curves[0].mid, l.pts[1]) : null);
  // what covers a hidden line: the seen ones, and the hidden ones (their pieces) kept before it
  const seenStraight = seen.filter(straight);
  const seenRound = seen.flatMap((l) => round(l) ?? []);
  const kept = (pieces: DrawLine[]) => {
    for (const p of pieces) {
      if (straight(p)) seenStraight.push(p);
      else {
        const r = round(p);
        if (r) seenRound.push(r);
      }
    }
    return pieces;
  };
  return lines.flatMap((l): DrawLine[] => (l.hidden ? kept(trimmed(l)) : [l]));
  function trimmed(l: DrawLine): DrawLine[] {
    if (straight(l)) {
      const [a, b] = l.pts;
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (len < tol) return [l];
      const u: P2 = [(b[0] - a[0]) / len, (b[1] - a[1]) / len];
      const along = (p: P2) => (p[0] - a[0]) * u[0] + (p[1] - a[1]) * u[1];
      const off = (p: P2) => Math.abs((p[0] - a[0]) * u[1] - (p[1] - a[1]) * u[0]);
      const covers = seenStraight.filter((o) => o.pts.every((p) => off(p) < tol)).map((o) => [along(o.pts[0]), along(o.pts[1])].sort((x, y) => x - y) as [number, number]);
      const at = (t: number): P2 => [a[0] + u[0] * t, a[1] + u[1] * t];
      return spansLeft([0, len], covers, tol).map(([t0, t1]) => ({ ...l, pts: [at(t0), at(t1)], curves: [null] }));
    }
    const arc = round(l);
    if (!arc) return [l];
    const covers = seenRound
      .filter((o) => Math.hypot(o.c[0] - arc.c[0], o.c[1] - arc.c[1]) < tol && Math.abs(o.r - arc.r) < tol)
      .flatMap((o): [number, number][] => {
        const rel = (((o.from - arc.from) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
        return [[rel, rel + o.turn], [rel - 2 * Math.PI, rel - 2 * Math.PI + o.turn]];
      });
    const left = spansLeft([0, arc.turn], covers, tol / arc.r);
    if (left.length === 1 && left[0][1] - left[0][0] >= arc.turn - tol / arc.r) return [l];
    const at = (t: number): P2 => [arc.c[0] + arc.r * Math.cos(arc.from + t), arc.c[1] + arc.r * Math.sin(arc.from + t)];
    return left.map(([t0, t1]) => ({ hidden: true, hole: false, pts: [at(t0), at(t1)], curves: [{ mid: at((t0 + t1) / 2) }], open: true }));
  }
}

/** An arc through `a`, `mid`, `b` as its circle and the angles it covers counter-clockwise (from, turn). */
function arcSpan(a: P2, mid: P2, b: P2) {
  const arc = arcOf(a, mid, b);
  if (!arc) return null;
  const [from, to] = arc.a1 >= arc.a0 ? [arc.a0, arc.a1] : [arc.a1, arc.a0];
  return { c: arc.c as P2, r: arc.r, from, turn: to - from };
}

/**
 * `shape`'s faces seen from `eye` shaded: each triangle facing the eye a grey by how it faces the light (from the top
 * left, a little toward the eye): 0.725 turned away … 1 facing it, all lighter alike so the lightest is white. Painted
 * farthest first, triangle by triangle (one reaching far toward the eye cut along its longest side until it reaches
 * no more than `piece` of the model's size, so a long rod does not paint over a cap in front of its middle);
 * neighbours in one tone kept together.
 */
function shadingOf(shape: Shape3D, eye: V3, right?: V3, persp?: Perspective, piece = 1 / 12): { tris: number[]; tone: number }[] {
  const picture = pictureOf(eye, right, persp);
  const { eye: e, x, y } = pictureAxes(eye, right);
  const dot = (a: number[], b: number[]) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const l = [0, 1, 2].map((i) => 0.6 * e[i] + 0.55 * y[i] - 0.45 * x[i]);
  const light = l.map((v) => v / Math.hypot(...l));
  const [lo, hi] = shape.boundingBox.bounds as [V3, V3];
  const size = Math.hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]);
  const tolerance = Math.min(0.2, Math.max(0.02, 1e-3 * size));
  const reach = Math.max(size * piece, 1e-6);
  const pieces: { pts: number[]; tone: number; depth: number }[] = [];
  const add = (a: number[], b: number[], c: number[], tone: number): void => {
    // reaching further toward the eye than `reach`: cut in two at the middle of its longest side
    const [da, db, dc] = [dot(a, e), dot(b, e), dot(c, e)];
    if (Math.max(da, db, dc) - Math.min(da, db, dc) > reach) {
      const sides = [[a, b, c], [b, c, a], [c, a, b]].map(([p, q, r]) => ({ p, q, r, len: Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) }));
      const s = sides.reduce((m, k) => (k.len > m.len ? k : m));
      const m = [(s.p[0] + s.q[0]) / 2, (s.p[1] + s.q[1]) / 2, (s.p[2] + s.q[2]) / 2];
      add(s.p, m, s.r, tone);
      add(m, s.q, s.r, tone);
      return;
    }
    pieces.push({ pts: [...picture(a), ...picture(b), ...picture(c)], tone, depth: dot([(a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3, (a[2] + b[2] + c[2]) / 3], e) });
  };
  for (const face of shape.faces) {
    const m = face.mesh({ tolerance, angularTolerance: 0.2 });
    face.delete();
    for (let t = 0; t < m.triangles.length; t += 3) {
      const [a, b, c] = [0, 1, 2].map((j) => [m.vertices[3 * m.triangles[t + j]], m.vertices[3 * m.triangles[t + j] + 1], m.vertices[3 * m.triangles[t + j] + 2]]);
      const [u, v] = [b.map((q, i) => q - a[i]), c.map((q, i) => q - a[i])];
      const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      const len = Math.hypot(...n) || 1;
      if (dot(n, e) / len <= 1e-6) continue; // turned away: not seen
      add(a, b, c, 0.725 + (0.275 * Math.round(11 * Math.max(0, dot(n, light) / len))) / 11); // 12 steps, 0.725 to 1 (soft)
    }
  }
  pieces.sort((p, q) => p.depth - q.depth);
  const lift = 1 - Math.max(...pieces.map((p) => p.tone));
  const out: { tris: number[]; tone: number }[] = [];
  for (const p of pieces) {
    const tone = +(p.tone + lift).toFixed(4);
    if (out.at(-1)?.tone === tone) out.at(-1)!.tris.push(...p.pts);
    else out.push({ tris: [...p.pts], tone });
  }
  return out;
}

/**
 * Whether a seen line of `shape`'s drawing lies within a part's face (a chamfer's or fillet's edge, two faces
 * meeting) rather than on a contour: just beside its middle, both sides inside the same parts as seen from `eye` (each
 * solid's triangles, off by a 2000th of its size at most (0.01 to 0.2 mm), looked up in a grid of cells; beside: 3
 * times that). A contour has a part on one side only.
 */
function innerEdges(shape: Shape3D, eye: V3, right?: V3, persp?: Perspective, key?: string): (line: Cut) => boolean {
  const picture = pictureOf(eye, right, persp);
  const N = 48;
  // its solids' fine meshes: the same seen from anywhere, so kept by `key` (a drawing turned needs none anew)
  const solids =
    (key && meshes.get(key)) ||
    shape.solids.map((solid) => {
      const [lo, hi] = solid.boundingBox.bounds as [V3, V3];
      const tolerance = Math.min(0.2, Math.max(0.01, 5e-4 * Math.hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2])));
      const { vertices, triangles } = solid.mesh({ tolerance, angularTolerance: 0.1 });
      solid.delete();
      return { vertices, triangles, tolerance };
    });
  if (key) {
    meshes.delete(key);
    meshes.set(key, solids);
    if (meshes.size > 16) meshes.delete(meshes.keys().next().value!);
  }
  let off = 0.01;
  const parts = solids.map((m) => {
    off = Math.max(off, m.tolerance);
    // its corners in the picture (x, y each) and their box, in plain loops (a fine mesh has very many)
    const n = m.vertices.length / 3;
    const at = new Float64Array(2 * n);
    const box = [Infinity, Infinity, -Infinity, -Infinity];
    for (let k = 0; k < n; k++) {
      const [x, y] = picture([m.vertices[3 * k], m.vertices[3 * k + 1], m.vertices[3 * k + 2]]);
      at[2 * k] = x;
      at[2 * k + 1] = y;
      if (x < box[0]) box[0] = x;
      if (y < box[1]) box[1] = y;
      if (x > box[2]) box[2] = x;
      if (y > box[3]) box[3] = y;
    }
    const [w, h] = [(box[2] - box[0]) / N || 1, (box[3] - box[1]) / N || 1];
    const cell = (v: number, lo: number, d: number) => Math.max(0, Math.min(N - 1, Math.floor((v - lo) / d)));
    const grid = Array.from({ length: N * N }, () => [] as number[]);
    const tr = m.triangles;
    for (let t = 0; t < tr.length; t += 3) {
      const [a, b, c] = [2 * tr[t], 2 * tr[t + 1], 2 * tr[t + 2]];
      const [i0, i1] = [cell(Math.min(at[a], at[b], at[c]), box[0], w), cell(Math.max(at[a], at[b], at[c]), box[0], w)];
      const [j0, j1] = [cell(Math.min(at[a + 1], at[b + 1], at[c + 1]), box[1], h), cell(Math.max(at[a + 1], at[b + 1], at[c + 1]), box[1], h)];
      for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) grid[j * N + i].push(t);
    }
    const side = (a: number, b: number, u: number, v: number) => (at[b] - at[a]) * (v - at[a + 1]) - (at[b + 1] - at[a + 1]) * (u - at[a]);
    return ([u, v]: P2) => {
      if (u < box[0] || u > box[2] || v < box[1] || v > box[3]) return false;
      return grid[cell(v, box[1], h) * N + cell(u, box[0], w)].some((t) => {
        const [a, b, c] = [2 * tr[t], 2 * tr[t + 1], 2 * tr[t + 2]];
        const [d1, d2, d3] = [side(a, b, u, v), side(b, c, u, v), side(c, a, u, v)];
        return !((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0));
      });
    };
  });
  const eps = 3 * off; // beside the line: more than the triangles stray from the true outline
  return (line) => {
    // its middle and the way across it there
    let p: P2;
    let along: P2;
    if (line.circle) [p, along] = [[line.circle.c[0] + line.circle.r, line.circle.c[1]], [0, 1]];
    else {
      const i = Math.max(0, Math.floor((line.pts.length - 1) / 2));
      const [a, b] = [line.pts[i], line.pts[(i + 1) % line.pts.length]];
      const c = line.curves[i];
      p = c && 'mid' in c ? c.mid : [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      along = [b[0] - a[0], b[1] - a[1]];
    }
    const l = Math.hypot(...along) || 1;
    const across: P2 = [-along[1] / l, along[0] / l];
    const [s1, s2]: P2[] = [[p[0] + across[0] * eps, p[1] + across[1] * eps], [p[0] - across[0] * eps, p[1] - across[1] * eps]];
    return parts.every((inside) => inside(s1) === inside(s2));
  };
}

/**
 * Whether a drawn line lies on a seam of `shape`: where a round face (a cylinder, cone, sphere …) closes on itself.
 * OpenCascade draws a face's seam as a sharp edge (two faces meeting smoothly, as a circle's two halves pulled, do
 * not show); its points all within a hair of a seam as seen from `eye`. A seam where the face turns away from the eye
 * is its outline there too: kept.
 */
function seamsOf(shape: Shape3D, eye: V3, right?: V3, persp?: Perspective): (line: Cut) => boolean {
  const oc = getOC();
  const picture = pictureOf(eye, right, persp);
  const e = pictureAxes(eye, right).eye;
  const seams: P2[][] = [];
  /** Whether the face turns away from the eye along the edge (at its middle): the seam is an outline there. */
  const outline = (face: Shape3D['faces'][number], edge: Edge) => {
    const at = edge.pointAt(0.5);
    const n = face.normalAt(at);
    const side = Math.abs(n.x * e[0] + n.y * e[1] + n.z * e[2]) < 1e-3;
    [at, n].forEach((v) => v.delete());
    return side;
  };
  for (const face of shape.faces) {
    for (const edge of face.edges) {
      if (oc.BRep_Tool.IsClosed(edge.wrapped, face.wrapped) && !oc.BRep_Tool.Degenerated(edge.wrapped) && !outline(face, edge))
        seams.push(
          Array.from({ length: 33 }, (_, i) => {
            const v = edge.pointAt(i / 32);
            const p = picture(v.toTuple());
            v.delete();
            return p;
          }),
        );
      edge.delete();
    }
    face.delete();
  }
  if (!seams.length) return () => false;
  const [lo, hi] = shape.boundingBox.bounds as [V3, V3];
  const tol = Math.max(1e-4, 1e-5 * Math.hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]));
  const near = ([u, v]: P2, pts: P2[]) =>
    pts.slice(1).some((b, i) => {
      const a = pts[i];
      const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
      const t = Math.max(0, Math.min(1, ((u - a[0]) * dx + (v - a[1]) * dy) / (dx * dx + dy * dy || 1)));
      return Math.hypot(u - a[0] - t * dx, v - a[1] - t * dy) <= tol;
    });
  return (line) => {
    if (line.circle) return false;
    const pts = [...line.pts, ...line.curves.flatMap((c) => (!c ? [] : 'mid' in c ? [c.mid] : []))];
    return seams.some((s) => pts.every((p) => near(p, s)));
  };
}

/**
 * A drawing view of `shape` seen from `eye` (toward the viewer): its sharp and smooth edges and outlines where they show,
 * and (`hidden`) where they are hidden behind it, in the picture plane (mm; x right, y up, see `pictureAxes`; `right`: its x); with `cut`
 * what it keeps, its cut faces to hatch (all of them, also where they lie behind other parts).
 */
export function project(shape: Shape3D, eye: V3, hidden = false, cut: DrawCut | null = null, right?: V3, perspective = false, shadows = false, key?: string): ViewDrawing {
  const part = cut ? sectioned(shape, cut) : { shape, planes: [] };
  if (!part) return { lines: [], hatch: [], holes: [], corners: [] };
  // perspective: the eye twice the shape's size away from its middle
  const [lo, hi] = part.shape.boundingBox.bounds as [V3, V3];
  const persp = perspective ? { at: lo.map((c, i) => (c + hi[i]) / 2) as V3, far: 2 * Math.hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) || 1 } : undefined;
  const lines: DrawLine[] = [];
  // in perspective OpenCascade gives curves as coarse polygons: each drawn again from the model edge it lies on
  const exact = persp ? perspectiveCurves(part.shape, eye, right, persp) : null;
  const seam = seamsOf(part.shape, eye, right, persp);
  hiddenLines(part.shape, eye, ['sharp', 'smooth', 'outline'], hidden, (edge, seen, kind) => {
    const line = (edge.geomType !== 'LINE' && exact?.line(edge)) || lineOf(edge);
    if (kind === 'sharp' && seam(line)) return; // where a round face closes on itself: no edge of the model (an outline there stays)
    lines.push(seen ? line : { ...line, hidden: true });
  }, right, persp);
  exact?.done();
  // seen edges within a part's face (chamfers, fillets, faces meeting) thin; its contour as it is
  const inner = innerEdges(part.shape, eye, right, persp, key);
  for (const l of lines) if (!l.hidden && inner(l)) l.inner = true;
  // per solid: touching parts are hatched differently
  const solids = part.planes.length ? part.shape.solids : [];
  const hatch = solids.map((s) => cutFaces(s, part.planes, eye, right, persp)).filter((t) => t.length);
  lines.push(...solids.flatMap((s) => cutOutlines(s, part.planes, eye, right, persp)));
  solids.forEach((s) => s.delete());
  const holes = perspective ? [] : holesOf(part.shape, eye, right);
  const { corners, circles } = perspective ? { corners: [], circles: [] } : cornersOf(part.shape, eye, right);
  const { x, y } = pictureAxes(eye, right);
  const shading = shadows ? shadingOf(part.shape, eye, right, persp) : undefined;
  if (part.shape !== shape) part.shape.delete();
  return { lines: hidden ? withoutDoubled(lines) : lines, ...(shading ? { shading } : {}), hatch, holes, corners, circles, ...(perspective ? {} : { axes: [x, y] as [V3, V3] }) };
}

/** Fine meshes of drawn shapes by their key (see `project`), the newest last, at most 16. */
const meshes = new Map<string, { vertices: number[]; triangles: number[]; tolerance: number }[]>();

/**
 * The drawing of `shapes` as one (each hides what lies behind it of the others, see `project`); see-through ones
 * (`opacity` under 1, in steps): per step drawn again without those that see-through or more, what then shows added
 * under the rest with a `shade`, the darker the less there was in front of it (1, black, behind a clear one).
 * `shadows`: the fully opaque ones' faces shaded (see `shadingOf`). `key`: what `shapes` and `cut` are (the same: their meshes are kept, see `innerEdges`).
 */
export function projectSeeing(shapes: Shape3D[], opacity: number[], eye: V3, hidden: boolean, cut: DrawCut | null, right?: V3, perspective = false, shadows = false, key?: string): ViewDrawing {
  const as = (of: Shape3D[], hide: boolean, shade = false) => {
    const one = drawingShape(of);
    try {
      return project(one, eye, hide, cut, right, perspective, shade, key && `${key}|${of.map((s) => shapes.indexOf(s)).join()}`);
    } finally {
      one.delete();
    }
  };
  // shading only on what is fully opaque (a see-through body's grey would cover what shows through it)
  const opaque = shapes.filter((_, k) => opacity[k] >= 1);
  let drawing = as(shapes, hidden, shadows && opaque.length === shapes.length);
  if (shadows && opaque.length && opaque.length < shapes.length) drawing = { ...drawing, shading: as(opaque, false, true).shading };
  for (const step of [...new Set(opacity.filter((o) => o < 1))].sort((a, b) => b - a)) {
    const behind = shapes.filter((_, k) => opacity[k] > step);
    if (behind.length) drawing = { ...drawing, lines: [...as(behind, false).lines.map((l) => ({ ...l, shade: 1 - step })), ...drawing.lines] };
  }
  return drawing;
}

/**
 * The corners of `shape` (its edges' ends and middles, each once): where they lie in the picture seen from `eye` (see
 * `pictureAxes`) and in the model; and its circles (round edges: centre, radius, normal; model mm; an arc: its points
 * along it).
 */
export function cornersOf(shape: Shape3D, eye: V3, right?: V3): { corners: { p: P2; at: V3 }[]; circles: { c: V3; r: number; n: V3; pts?: V3[] }[] } {
  const { x, y } = pictureAxes(eye, right);
  const seen = new Map<string, V3>();
  const circles: { c: V3; r: number; n: V3; pts?: V3[] }[] = [];
  const arcs: { key: string; c: V3; r: number; n: V3; pts: V3[]; turn: number }[] = [];
  const point = (edge: Edge, t: number) => {
    const v = edge.pointAt(t);
    const at = v.toTuple() as V3;
    v.delete();
    return at;
  };
  for (const edge of shape.edges) {
    for (const t of [0, 0.5, 1]) {
      const at = point(edge, t);
      seen.set(at.map((c) => c.toFixed(5)).join(), at);
    }
    if (edge.geomType === 'CIRCLE') {
      // through three points: its centre and plane
      const [a, b, c] = [0, 1 / 3, 2 / 3].map((t) => point(edge, t));
      const [u, w]: V3[] = [[a[0] - c[0], a[1] - c[1], a[2] - c[2]], [b[0] - c[0], b[1] - c[1], b[2] - c[2]]];
      const n = cross(u, w);
      const nn = n[0] ** 2 + n[1] ** 2 + n[2] ** 2;
      const uu = u[0] ** 2 + u[1] ** 2 + u[2] ** 2;
      const ww = w[0] ** 2 + w[1] ** 2 + w[2] ** 2;
      if (nn > 1e-12) {
        const q = cross([w[0] * uu - u[0] * ww, w[1] * uu - u[1] * ww, w[2] * uu - u[2] * ww], n);
        const m: V3 = [c[0] + q[0] / (2 * nn), c[1] + q[1] / (2 * nn), c[2] + q[2] / (2 * nn)];
        const key = (v: number[]) => v.map((k) => k.toFixed(4)).join();
        const r = Math.hypot(a[0] - m[0], a[1] - m[1], a[2] - m[2]);
        // its points along it, how far round it goes
        const pts = Array.from({ length: 25 }, (_, i) => point(edge, i / 24));
        const turn = pts.slice(1).reduce((sum, p, i) => {
          const [u0, u1] = [pts[i].map((k, j) => k - m[j]), p.map((k, j) => k - m[j])];
          return sum + Math.acos(Math.max(-1, Math.min(1, (u0[0] * u1[0] + u0[1] * u1[1] + u0[2] * u1[2]) / (r * r))));
        }, 0);
        arcs.push({ key: `${key(m)}|${r.toFixed(4)}`, c: m, r, n: unit(n), pts, turn });
      }
    }
    edge.delete();
  }
  // arcs of one circle going all round together (a circle in halves): a whole one; else each an arc
  const byCircle = new Map<string, typeof arcs>();
  for (const o of arcs) byCircle.set(o.key, [...(byCircle.get(o.key) ?? []), o]);
  for (const same of byCircle.values()) {
    const [{ c, r, n }] = same;
    if (same.reduce((sum, o) => sum + o.turn, 0) > 2 * Math.PI - 0.01) circles.push({ c, r, n });
    else for (const o of same) circles.push({ c, r, n, pts: o.pts });
  }
  const corners = [...seen.values()].map((at) => ({ p: [at[0] * x[0] + at[1] * x[1] + at[2] * x[2], at[0] * y[0] + at[1] * y[1] + at[2] * y[2]] as P2, at }));
  return { corners, circles };
}

/**
 * `shapes` as one to draw: where they overlap or touch, their faces split along each other (OpenCascade's general
 * fuse; each stays a solid of its own, the overlap one more), so where one runs into another is an edge drawn too;
 * none meeting (by their boxes), a plain compound.
 */
export function drawingShape(shapes: Shape3D[]): Shape3D {
  const boxes = shapes.map((s) => s.boundingBox.bounds as [V3, V3]);
  const meet = boxes.some(([lo, hi], i) => boxes.slice(i + 1).some(([lo2, hi2]) => [0, 1, 2].every((k) => lo[k] <= hi2[k] + 1e-6 && lo2[k] <= hi[k] + 1e-6)));
  const oc = getOC();
  // a compound of them, leaving them as they are (replicad's makeCompound frees what it is given)
  const compound = () => {
    const c = new oc.TopoDS_Compound();
    const builder = new oc.TopoDS_Builder();
    builder.MakeCompound(c);
    for (const s of shapes) builder.Add(c, s.wrapped);
    builder.delete();
    return cast(c) as Shape3D;
  };
  if (!meet) return compound();
  const list = new oc.NCollection_List_TopoDS_Shape();
  for (const s of shapes) list.Append(s.wrapped);
  const fuse = new oc.BRepAlgoAPI_BuilderAlgo();
  fuse.SetArguments(list);
  fuse.SetNonDestructive(true);
  fuse.Build();
  const out = fuse.HasErrors() ? compound() : (cast(fuse.Shape()) as Shape3D);
  fuse.delete();
  list.delete();
  return out;
}

/**
 * The holes of `shape` seen end on from `eye`: its cylinder faces around an axis along the eye that curve inward (their
 * normal towards the axis); their axis in the picture (mm, see `pictureAxes`) and radius.
 */
export function holesOf(shape: Shape3D, eye: V3, right?: V3): { c: P2; r: number }[] {
  const { eye: e, x, y } = pictureAxes(eye, right);
  const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const take = <T>(v: { toTuple(): T; delete(): void }) => {
    const t = v.toTuple();
    v.delete();
    return t;
  };
  const out: { c: P2; r: number }[] = [];
  for (const face of shape.faces) {
    if (face.geomType === 'CYLINDRE') {
      // three points round it: its circle's centre (circumcentre) and axis
      const [p1, p2, p3] = [0, 0.4, 0.8].map((u) => take(face.pointOnSurface(u, 0.5)) as V3);
      const [a, b] = [sub(p1, p3), sub(p2, p3)];
      const n = cross(a, b);
      const nn = dot(n, n);
      if (nn > 1e-12 && Math.abs(dot(n, e)) / Math.sqrt(nn) > 1 - 1e-6) {
        const k = cross(sub(b.map((v) => v * dot(a, a)) as V3, a.map((v) => v * dot(b, b)) as V3), n).map((v) => v / (2 * nn));
        const c: V3 = [p3[0] + k[0], p3[1] + k[1], p3[2] + k[2]];
        if (dot(take(face.normalAt(p1)) as V3, sub(c, p1)) > 0) out.push({ c: [dot(c, x), dot(c, y)], r: Math.hypot(...sub(p1, c)) });
      }
    }
    face.delete();
  }
  return out;
}
