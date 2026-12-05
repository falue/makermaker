import { assembleWire, basicFaceExtrusion, cast, makeBox, makeCompound, makeVertex, draw, drawCircle, drawRectangle, FaceFinder, makeBSplineApproximation, makeCircle, makeFace, measureVolume, makeLine, revolution, getOC, importSTEP, makeCylinder, makePolygon, makeSolid, makeSphere, measureArea, measureShapeVolumeProperties, Vector, Plane, Sketch, Sketches, Transformation, type Drawing, type Edge, type Face as BRepFace, type Shape3D } from 'replicad';
import { add, cross, cutPlane, dot, extent, frames, norm, scale, stepsOn, sub, toWorld, type Frame, type Place } from '../doc/frames';
import type { AnyShape, DrawingPen } from 'replicad';
import { bakeTurn, bounds, centre, cornerCuts, cornerRadii, segments, curved, inside, lifted, mapPoints, movedLine, nesting, sideDirs, type DrawnProfile } from '../doc/profiles';
import type { Geom_BSplineSurface, TopoDS_Shape } from 'replicad-opencascadejs';
import { lineUses } from '../doc/arrangement';
import { byHash, exactOf, surfaceKey, type Exact } from './exact';
import { stepTexts } from './key';
import { boreFor } from '../doc/threads';
import type { Resolved } from '../doc/resolve';
import type { Area, BooleanOp, BuildIn, Curve, EdgeRule, Profile } from '../doc/types';

/** A boolean with its tool body's features at hand, placed as the tool body sits in this body's coordinates. */
/** A joint's way: turning about or sliding along an axis, `amount` degrees or mm (above 0). */
export type Sweep = { kind: 'hinge' | 'slider'; at: [number, number, number]; dir: [number, number, number]; amount: number };
export type BooleanBuild = { id: string; type: 'boolean'; op: BooleanOp; features: BuildFeature[]; place: Place; grow?: number; sweep?: Sweep };
/** A finger joint as the kernel builds it: the other body's features (without its finger joint) where it sits, the finger count or width, which fingers stay. */
export type FingersBuild = { id: string; type: 'fingers'; features: BuildFeature[]; place: Place; count: number; width: number; from?: V3; first: boolean; clearance?: number };
export type BuildFeature = Resolved<BuildIn> | BooleanBuild | FingersBuild;
type Of<T extends BuildFeature['type']> = Extract<BuildFeature, { type: T }>;

export interface BodyMesh {
  vertices: Float32Array;
  normals: Float32Array;
  indices: Uint32Array;
  edges: Float32Array;
  /** Per B-rep face: start and count in `indices`. */
  faces: Uint32Array;
  /** B-rep vertices (edge ends), xyz, each once: snap points, not rounded to the view's precision. */
  corners: Float64Array;
  /** Per B-rep edge: start and count of its points in `edges` (segment pairs). */
  edgeGroups: Uint32Array;
  /** Per B-rep edge: 1 if an unbaked finish made it. */
  finishEdges: Uint8Array;
  /** Per B-rep face: the index in `finishes` of the finished edge it rounds or chamfers, else -1. */
  finishFaces: Int32Array;
  /** Edges unbaked finishes worked on: the feature and a point on the edge (its middle; `skip` takes these). */
  finishes: { feature: string; mid: V3 }[];
  /** The first step that left a broken solid (see `Finishing.broken`). */
  broken?: string;
  /** The first step left out, and why (see `Finishing.failed`). */
  failed?: { id: string; error: string };
  /** By finish: how many of its picked edges could not be found any more. */
  lostEdges: Record<string, number>;
  /** By step: picked areas found away from their stored point (see `Finishing.anchors`). */
  anchors?: Record<string, Anchor[]>;
  /** By finish: its edges held at the largest size they take (see `Finishing.capped`). */
  capped: Record<string, CappedEdge[]>;
  /** Per B-rep face: the step that made it ('': not known; a body of one step: none). */
  steps?: string[];
  /** Cosmetic threads' lines (segment pairs, xyz, body coordinates): drawn, not in the solid. */
  cosmetic?: Float32Array;
  /** An imported mesh's texture coordinates (u, v per vertex). */
  uvs?: Float32Array;
  /** How many separate solids it is in (a mesh: 1). */
  pieces?: number;
  /** Its faces', edges' and own exact numbers, per face and edge group (null: too many faces; a mesh: none). */
  exact?: Exact | null;
  /** Its exact numbers left for later (`meshBody` without them): the face and edge ids `exactOf` takes. */
  later?: { faces: number[]; edges: number[] };
}

type V3 = [number, number, number];

/** What unbaked finishes start from and which edges they work on (sampled points), filled by `buildBody`. */
export interface Finishing {
  /** The solid before each run of unbaked finishes; an edge's `base` is its run's. */
  bases: Shape3D[];
  edges: { feature: string; size: number; mid: V3; pts: V3[]; base: number }[];
  /** The first step that left a broken solid from a sound one (OpenCascade does not always fail). */
  broken?: string;
  /** The first step left out (a modelled thread whose groove fails: the hole only fitted), and why: the body still shows. */
  failed?: { id: string; error: string };
  /** By finish: how many of its picked edges could not be found any more. */
  lost?: Record<string, number>;
  /** By step: picked areas its point no longer lies in, each with the point of the area taken instead. */
  anchors?: Record<string, Anchor[]>;
  /** By finish: its edges that could not take its size, each at the largest it takes (`max`), with its faces' normals (as picked edges store them). */
  capped?: Record<string, CappedEdge[]>;
  /** By surface (`surfaceKey`) of the solid so far: the step that made it, the first one it has been on since (not kept for one step, or too many faces). */
  steps?: Map<string, string>;
}

/** A picked area's stored point (`from`) and the point of the area taken for it (`to`). */
export type Anchor = { from: [number, number]; to: [number, number] };

/** A finished edge held at the largest size it takes (`max`, mm): its line before the finish and its faces' normals there. */
export type CappedEdge = { pts: V3[]; normals: V3[]; max: number };

export class FeatureError extends Error {
  /** `max`: the largest size that works (a finish too big), for clamping to. */
  constructor(
    readonly featureId: string,
    message: string,
    readonly max?: number,
  ) {
    super(message);
  }
}

/** [cx, cy, r] of vertical cylindrical faces; their seam and tangent lines are never finished. */
type Circle = [number, number, number];

const EPS = 1e-3;
/** A solid of more faces than this: which step made each is not followed (a big import). */
const STEPS_MOST = 2000;
/** How near (mm) a point from the view's triangles lies to the face it was picked on (replicad's own 1e-6 misses it far from the origin). */
const ON_FACE = 1e-3;

/** A build's state after a step: the solid, the circles drawn so far, whether it is still sound, the finishes run early, what unbaked finishes did, and the steps' ids it was made with. */
type Saved = { shape: Shape3D; circles: Circle[]; sound: boolean; early: string[]; finishing?: Finishing; ids: string[] };

/**
 * States after each step by what made them (every step so far, its ids as places (see `stepTexts`), how unbaked finishes
 * treat them, whether the build tracks finishes), in this worker: a build starts from the furthest one it finds, so a change redoes only the steps from
 * it on, and bodies or tool bodies with the same first steps (pieces of one body, copies) build those once. Solids share
 * their shapes with the build's (a clone is a handle), so a state costs little; the least used go past `MOST`.
 */
const steps = { saved: new Map<string, Saved>(), MOST: 600, reused: 0, oc: null as unknown };

const finishingCopy = (f: Finishing): Finishing => ({ bases: f.bases.map((b) => b.clone()), edges: [...f.edges], broken: f.broken, failed: f.failed && { ...f.failed }, lost: f.lost && { ...f.lost }, anchors: f.anchors && { ...f.anchors }, capped: f.capped && { ...f.capped }, steps: f.steps && new Map(f.steps) });
const dropSaved = (s: Saved) => (s.shape.delete(), s.finishing?.bases.forEach((b) => b.delete()));

/** Forgets every saved state (for tests; a worker keeps them). */
export function forgetSteps() {
  if (steps.oc === getOC()) steps.saved.forEach(dropSaved);
  steps.saved.clear();
}

/** How many builds started from a saved state (for tests). */
export const stepsReused = () => steps.reused;

/** A text's hash, 106 bits as text (two seeds of cyrb53): states are found by it. */
function hashOf(text: string) {
  const one = (seed: number) => {
    let [a, b] = [0xdeadbeef ^ seed, 0x41c6ce57 ^ seed];
    for (let i = 0; i < text.length; i++) {
      const c = text.charCodeAt(i);
      a = Math.imul(a ^ c, 2654435761);
      b = Math.imul(b ^ c, 1597334677);
    }
    a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
    b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
    return (2097152 * (b >>> 0) + (a >>> 0)).toString(36);
  };
  return `${one(1)}.${one(2)}`;
}

/**
 * Features run in order, except unbaked finishes: one on picked edges waits for the pushes and drafts after it (it
 * follows the faces they move) and runs before the next other step; one by a rule (all, top, ...) runs last, so it also
 * finishes edges of later steps. A baked finish stays in place. A shell, coat, mirror or join takes the unbaked finishes
 * before it along (a mirror also the modeled threads). `finishing` gets what the unbaked ones did and is checked for
 * broken solids. It starts from the furthest state saved for these steps (see `steps`).
 * `slow`: told when a shell or coat starts (its id) and ends (null): OpenCascade can work on one for minutes.
 */
export function buildBody(features: BuildFeature[], finishing?: Finishing, slow?: (feature: string | null) => void): Shape3D {
  // states of another OpenCascade (a test starting a fresh one) are of no use
  if (steps.oc !== getOC()) forgetSteps(), (steps.oc = getOC());
  const plan = frames(features.filter((f) => f.type !== 'boolean' && f.type !== 'fingers'));
  const circles: Circle[] = [];
  let shape: Shape3D | null = null;
  // the body up to a finger joint without the finger joints before it, where it is worked out (as its other body is);
  // `steps`: how many other steps it holds
  let bare: { steps: number; shape: Shape3D } | undefined;
  // the first step to break a sound solid is told (a lone step, as a big STEP file, is not checked); finishes check themselves
  const tracked = !!finishing && features.length > 1;
  let sound = tracked;
  // which step made each surface: a surface keeps the step it came with (a mirror's faces: those they mirror)
  const track = (id: string, before: Shape3D | null, next: Shape3D, mirror: boolean) => {
    const was = finishing?.steps;
    if (!was) return;
    const keysOf = (shape: Shape3D) => {
      const faces = facesIn(shape);
      const keys = faces.length > STEPS_MOST ? null : faces.map(surfaceKey);
      faces.forEach((f) => f.delete());
      return keys;
    };
    const keys = keysOf(next);
    if (!keys) return void (finishing!.steps = undefined);
    const from = (mirror && before && keysOf(before)) || keys;
    finishing!.steps = new Map(keys.map((k, i) => [k, was.get(from[i] ?? k) ?? id]));
  };
  if (tracked) finishing!.steps ??= new Map();
  const apply = (id: string, fn: (s: Shape3D | null) => Shape3D, check = true, mirror = false) => {
    const next = run(id, () => fn(shape));
    if (sound && check && !valid(next)) {
      sound = false;
      if (shape) finishing!.broken = id;
    }
    track(id, shape, next, mirror);
    shape?.delete();
    shape = next;
  };
  /** A step left out and why, told once (the first). */
  const leftOut = (id: string) => (error: string) => finishing && (finishing.failed ??= { id, error });
  // a picked area away from its point: the area taken instead, or none (left out)
  const missed = (id: string) => (from: [number, number], to: [number, number] | null) => {
    if (!finishing) return;
    if (!to) return void leftOut(id)('a picked area is no longer closed by its lines: left out');
    const all = (finishing.anchors ??= {});
    all[id] = [...(all[id] ?? []), { from, to }];
  };
  // unbaked finishes wait (see above; their edges picked on the body before them), except those before a shell, coat
  // , mirror or scale: they run before it, so it hollows, mirrors or scales them too (a mirror or scale: the modeled threads before it too)
  let early = new Set<string>();
  // a join keeps the finishes before it on what was there: the joined body's edges stay as they are
  const carries = (s: BuildFeature) => s.type === 'mirror' || s.type === 'scale';
  const takesFinishes = (s: BuildFeature) => s.type === 'shell' || s.type === 'coat' || carries(s) || (s.type === 'boolean' && s.op === 'union');
  const before = (is: (s: BuildFeature) => boolean) => new Set(features.flatMap((s, n) => (is(s) ? features.slice(0, n).map((f) => f.id) : [])));
  const [shelled, mirrored] = [before(takesFinishes), before(carries)];
  const unbaked = (s: BuildFeature): s is Of<'finish'> => s.type === 'finish' && s.enabled && !s.baked && !shelled.has(s.id);
  const waits = (s: BuildFeature) => s.type === 'push' || s.type === 'diameter' || s.type === 'draft' || (s.type === 'finish' && !(s.enabled && s.baked));
  // picked edges' finishes with another step to come: they run before it, one run (`queue`) at a time
  const inline = new Set(features.flatMap((s, n) => (unbaked(s) && typeof s.edges === 'object' && features.slice(n + 1).some((f) => !waits(f)) ? [s.id] : [])));
  const late = (s: BuildFeature) => (unbaked(s) && !inline.has(s.id)) || (s.type === 'thread' && !mirrored.has(s.id));
  const tail = [...features.filter((s) => s.type === 'finish' && late(s)), ...features.filter((s) => s.type === 'thread' && late(s))];
  // each state's key: the one before it and this step, as it is treated
  const texts = stepTexts(features);
  const keys: string[] = [];
  let key = finishing ? (tracked ? 'tracked' : 'finishing') : 'plain';
  for (const [n, s] of features.entries()) keys.push((key = hashOf(`${key}\n${texts[n]}${inline.has(s.id) ? ' inline' : late(s) ? ' late' : unbaked(s) ? ' unbaked' : ''}`)));
  const endKey = (key = hashOf(`${key}\nend`));
  const tailKeys = tail.map((s) => (key = hashOf(`${key}\n${texts[features.indexOf(s)]}`)));
  const save = (k: string) => {
    if (steps.saved.has(k) || !shape) return;
    if (steps.saved.size >= steps.MOST) {
      const [oldest, gone] = steps.saved.entries().next().value!;
      dropSaved(gone);
      steps.saved.delete(oldest);
    }
    steps.saved.set(k, { shape: shape.clone(), circles: [...circles], sound, early: [...early], finishing: finishing && finishingCopy(finishing), ids: features.map((f) => f.id) });
  };
  // the furthest state saved: its steps are done
  const all = [...keys, endKey, ...tailKeys];
  const from = all.findLastIndex((k) => steps.saved.has(k));
  if (from >= 0) {
    const k = all[from];
    const s = steps.saved.get(k)!;
    steps.saved.delete(k);
    steps.saved.set(k, s); // used last
    shape = s.shape.clone();
    circles.push(...s.circles);
    // made by steps alike with other ids (a piece, a copy): told by this body's ids
    const ids = new Map(s.ids.map((id, i) => [id, features[i]?.id ?? id]));
    const own = (id: string) => ids.get(id) ?? id;
    const byOwn = <T>(r?: Record<string, T>) => r && Object.fromEntries(Object.entries(r).map(([id, v]) => [own(id), v]));
    [sound, early] = [s.sound, new Set(s.early.map(own))];
    if (finishing) {
      const f = finishingCopy(s.finishing!);
      Object.assign(finishing, { ...f, edges: f.edges.map((e) => ({ ...e, feature: own(e.feature) })), broken: f.broken && own(f.broken), failed: f.failed && { ...f.failed, id: own(f.failed.id) }, lost: byOwn(f.lost), anchors: byOwn(f.anchors), capped: byOwn(f.capped), steps: f.steps && new Map([...f.steps].map(([k, id]) => [k, own(id)])) });
    }
    steps.reused++;
  }
  try {
    if (from < features.length) {
      // a run of unbaked finishes, from the solid as it is now
      const finishAll = (run: Of<'finish'>[]) => {
        if (run.length && finishing) finishing.bases.push(shape!.clone());
        for (const f of run) apply(f.id, (cur) => finish(cur, f, circles, finishing), false);
      };
      let queue: Of<'finish'>[] = [];
      for (const [n, s] of features.entries()) {
        if (n <= from) continue;
        if (inline.has(s.id)) {
          queue.push(s as Of<'finish'>);
          continue;
        }
        if (!waits(s)) {
          finishAll(queue);
          queue = [];
        }
        if (takesFinishes(s)) {
          const run = features.slice(0, n).filter((f): f is Of<'finish'> => f.type === 'finish' && f.enabled && !f.baked && !early.has(f.id));
          finishAll(run);
          for (const f of run) early.add(f.id);
        }
        if (s.type === 'mirror' || s.type === 'scale') {
          for (const f of features.slice(0, n)) if (f.type === 'thread' && !early.has(f.id)) apply(f.id, (cur) => thread(cur, f, leftOut(f.id)), false), early.add(f.id);
          apply(s.id, (cur) => carried(cur!.clone(), s), false, true);
          if (finishing) {
            finishing.bases = finishing.bases.map((b) => carried(b, s));
            // their lines where they are now (`mid` stays: left out edges are matched before the step)
            const to = (p: V3) => (s.type === 'mirror' ? sub(p, scale(norm(s.n), 2 * dot(sub(p, s.o), norm(s.n)))) : add(s.at, scale(sub(p, s.at), s.by)));
            finishing.edges = finishing.edges.map((e) => ({ ...e, pts: e.pts.map(to) }));
          }
        }
        if (s.type === 'extrude') apply(s.id, (cur) => extrude(cur, s, plan.get(s.id), circles, missed(s.id)));
        if (s.type === 'sphere') apply(s.id, (cur) => sphere(cur, s));
        if (s.type === 'step') apply(s.id, (cur) => step(cur, s));
        if (s.type === 'boolean') apply(s.id, (cur) => boolean(cur, s));
        if (s.type === 'split') apply(s.id, (cur) => split(cur, s));
        if (s.type === 'revolve') apply(s.id, (cur) => revolve(cur, s, plan.get(s.id), missed(s.id)));
        if (s.type === 'loft') apply(s.id, (cur) => loft(cur, s));
        if (s.type === 'sweep') apply(s.id, (cur) => sweep(cur, s));
        if (s.type === 'shell' || s.type === 'coat') {
          slow?.(s.id);
          try {
            apply(s.id, (cur) => (s.type === 'shell' ? shell(cur, s) : coat(cur, s, features.slice(0, n))));
          } finally {
            slow?.(null);
          }
        }
        if (s.type === 'bulge') apply(s.id, (cur) => bulge(cur, s));
        if (s.type === 'push') apply(s.id, (cur) => push(cur, s));
        if (s.type === 'diameter') apply(s.id, (cur) => diameter(cur, s));
        if (s.type === 'draft' && s.angle) apply(s.id, (cur) => draft(cur, s)); // 0: as if it were not there
        if (s.type === 'fingers') {
          const before = features.slice(0, n).filter((f) => f.type !== 'fingers');
          if (bare?.steps !== before.length) bare?.shape.delete(), (bare = { steps: before.length, shape: buildBody(before) });
          apply(s.id, (cur) => fingers(cur, s, bare!.shape));
        }
        if (s.type === 'piece') apply(s.id, (cur) => piece(cur, s));
        if (s.type === 'finish' && s.enabled && s.baked) apply(s.id, (cur) => finish(cur, s, circles, undefined, finishing), false);
        if (!queue.length) save(keys[n]); // finishes waiting for the next step: no state to start from
      }
      if (!shape) throw new FeatureError(features[0]?.id ?? '', 'a body needs an added extrusion');
      if (finishing && tail.some((s) => s.type === 'finish')) finishing.bases.push((shape as Shape3D).clone());
      save(endKey);
    }
    // threads after the finishes: an edge rule (vertical, top …) would take the groove's hundreds of edges; cosmetic ones are drawn only (`cosmeticOf`)
    for (const [j, s] of tail.entries()) {
      if (features.length + 1 + j <= from) continue;
      apply(s.id, (cur) => (s.type === 'finish' ? finish(cur, s, circles, finishing) : thread(cur, s as Of<'thread'>, leftOut(s.id))), false);
      save(tailKeys[j]);
    }
  } catch (err) {
    (shape as Shape3D | null)?.delete();
    throw err;
  } finally {
    bare?.shape.delete();
  }
  if (!shape) throw new FeatureError(features[0]?.id ?? '', 'a body needs an added extrusion');
  return shape;
}

/** Whether OpenCascade finds `shape` sound (it can hand back a broken solid instead of failing). */
function valid(shape: Shape3D) {
  const check = new (getOC().BRepCheck_Analyzer)(shape.wrapped, true, false, false);
  try {
    return check.IsValid();
  } finally {
    check.delete();
  }
}

/** Distance from `p` to a polyline (points; `pairs`: separate segments a-b, c-d, ...). */
function toLine(p: V3, pts: ArrayLike<number>, pairs: boolean) {
  let best = Infinity;
  for (let i = 0; i + 5 < pts.length; i += pairs ? 6 : 3) {
    const a = [pts[i], pts[i + 1], pts[i + 2]];
    const d = [pts[i + 3] - a[0], pts[i + 4] - a[1], pts[i + 5] - a[2]];
    const l = d[0] * d[0] + d[1] * d[1] + d[2] * d[2] || 1;
    const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * d[0] + (p[1] - a[1]) * d[1] + (p[2] - a[2]) * d[2]) / l));
    best = Math.min(best, Math.hypot(p[0] - a[0] - t * d[0], p[1] - a[1] - t * d[1], p[2] - a[2] - t * d[2]));
  }
  return best;
}

/**
 * The mesh of a body; `finishing` (from `buildBody`) marks the edges and faces its unbaked finishes made. `tolerance`:
 * how far (mm) the drawn surface may stray from the real one; display only, exports mesh for themselves. `exact`: false
 * leaves the exact numbers for later (`later`), as they take a while.
 */
export function meshBody(shape: Shape3D, finishing?: Finishing, tolerance = 0.05, exact = true): BodyMesh {
  const opts = { tolerance, angularTolerance: Math.max(0.1, tolerance * 4) };
  const { m, e } = meshOf(shape, opts);
  const point = (xyz: ArrayLike<number>, i: number): V3 => [xyz[i * 3], xyz[i * 3 + 1], xyz[i * 3 + 2]];
  // a finish face lies wholly within its size of the edge it replaced
  const lines = finishing?.edges.map((f) => f.pts.flat()) ?? [];
  // an edge a finish made lies that near an edge it finished, on no edge of the solid its run started from
  const baseLines = new Map<number, ArrayLike<number>>();
  const linesOf = (b: number) => baseLines.get(b) ?? baseLines.set(b, finishing!.bases[b].meshEdges(opts).lines).get(b)!;
  const finishEdges = new Uint8Array(
    e.edgeGroups.map((g) => {
      const p = point(e.lines, g.start + (g.count >> 1));
      const runs = new Set(finishing?.edges.flatMap((f, k) => (toLine(p, lines[k], false) <= f.size * 1.5 + 0.05 ? [f.base] : [])));
      return +[...runs].some((b) => toLine(p, linesOf(b), true) > 0.05);
    }),
  );
  const finishFaces = new Int32Array(
    m.faceGroups.map((g) => {
      if (!lines.length) return -1;
      const corners = Array.from(m.triangles.slice(g.start, g.start + g.count), (v) => point(m.vertices, v));
      let best = -1;
      let worst = Infinity;
      finishing?.edges.forEach((f, k) => {
        const far = Math.max(...corners.map((c) => toLine(c, lines[k], false)));
        if (far <= f.size * 1.5 + 0.05 && far < worst) [best, worst] = [k, far];
      });
      return best;
    }),
  );
  // edge groups count points: an edge's ends are its group's first and last point
  const ends = new Map<string, number[]>();
  for (const g of e.edgeGroups)
    for (const i of [g.start, g.start + g.count - 1]) {
      const p = Array.from(e.lines.subarray(i * 3, i * 3 + 3));
      ends.set(p.map((v) => v.toFixed(3)).join(), p);
    }
  return {
    vertices: new Float32Array(m.vertices),
    normals: new Float32Array(m.normals),
    indices: new Uint32Array(m.triangles),
    edges: new Float32Array(e.lines),
    faces: new Uint32Array(m.faceGroups.flatMap((g) => [g.start, g.count])),
    corners: new Float64Array([...ends.values()].flat()),
    edgeGroups: new Uint32Array(e.edgeGroups.flatMap((g) => [g.start, g.count])),
    finishEdges,
    finishFaces,
    ...(finishing?.broken ? { broken: finishing.broken } : {}),
    ...(finishing?.failed ? { failed: finishing.failed } : {}),
    finishes: finishing?.edges.map(({ feature, mid }) => ({ feature, mid })) ?? [],
    lostEdges: finishing?.lost ?? {},
    ...(finishing?.anchors ? { anchors: finishing.anchors } : {}),
    capped: finishing?.capped ?? {},
    ...(finishing?.steps ? { steps: stepsOf(shape, m.faceGroups, finishing.steps) } : {}),
    pieces: shape.solids.length,
    ...((ids) => (exact ? { exact: exactOf(shape, ids.faces, ids.edges) } : { later: ids }))({ faces: m.faceGroups.map((g) => g.faceId), edges: e.edgeGroups.map((g) => g.edgeId) }),
  };
}

/**
 * `shape.mesh` and `shape.meshEdges`, a solid at a time (then shells and faces outside solids): OpenCascade meshing a
 * whole shape keeps every face's working data till it is done ("LIO v110mm.step" as one body, 7,948 faces: its worker
 * 1.9 GB, a solid at a time 0.5 GB). An edge in two of them comes from the first.
 */
function meshOf(shape: Shape3D, opts: { tolerance: number; angularTolerance: number }) {
  const oc = getOC();
  const { TopAbs_SOLID, TopAbs_SHELL, TopAbs_FACE } = oc.TopAbs_ShapeEnum;
  const pieces: AnyShape[] = [];
  for (const [kind, outside] of [[TopAbs_SOLID, oc.TopAbs_ShapeEnum.TopAbs_SHAPE], [TopAbs_SHELL, TopAbs_SOLID], [TopAbs_FACE, TopAbs_SHELL]]) {
    const explorer = new oc.TopExp_Explorer(shape.wrapped, kind, outside);
    for (; explorer.More(); explorer.Next()) pieces.push(owned<AnyShape>(explorer.Current()));
    explorer.delete();
  }
  const parts = pieces.map((p) => ({ m: p.mesh(opts), e: p.meshEdges(opts) }));
  pieces.forEach((p) => p.delete());
  const total = (of: (p: (typeof parts)[number]) => ArrayLike<number>) => parts.reduce((n, p) => n + of(p).length, 0);
  const m = { vertices: new Float32Array(total((p) => p.m.vertices)), normals: new Float32Array(total((p) => p.m.normals)), triangles: new Uint32Array(total((p) => p.m.triangles)), faceGroups: [] as { start: number; count: number; faceId: number }[] };
  const seen = new Set<number>();
  const kept = parts.flatMap((p) => p.e.edgeGroups.filter((g) => !seen.has(g.edgeId) && seen.add(g.edgeId)).map((g) => ({ g, lines: p.e.lines })));
  const e = { lines: new Float32Array(kept.reduce((n, k) => n + k.g.count * 3, 0)), edgeGroups: [] as { start: number; count: number; edgeId: number }[] };
  let [v, t] = [0, 0];
  for (const { m: pm } of parts) {
    m.vertices.set(pm.vertices, v * 3);
    m.normals.set(pm.normals, v * 3);
    for (let i = 0; i < pm.triangles.length; i++) m.triangles[t + i] = pm.triangles[i] + v;
    for (const g of pm.faceGroups) m.faceGroups.push({ ...g, start: g.start + t });
    [v, t] = [v + pm.vertices.length / 3, t + pm.triangles.length];
  }
  let at = 0;
  for (const { g, lines } of kept) {
    e.lines.set(lines.slice(g.start * 3, (g.start + g.count) * 3), at * 3);
    e.edgeGroups.push({ ...g, start: at });
    at += g.count;
  }
  return { m, e };
}

/** Per mesh face group: the step that made its face (see `Finishing.steps`). */
function stepsOf(shape: Shape3D, groups: { faceId: number }[], steps: Map<string, string>): string[] {
  const faces = byHash<BRepFace>(shape, 'face');
  const out = groups.map((g) => (faces.has(g.faceId) ? (steps.get(surfaceKey(faces.get(g.faceId)!)) ?? '') : ''));
  faces.forEach((f) => f.delete());
  return out;
}

function run<T>(featureId: string, fn: () => T): T {
  try {
    return fn();
  } catch (err) {
    if (err instanceof FeatureError) throw err;
    throw Object.assign(new FeatureError(featureId, err instanceof Error ? err.message : 'geometry operation failed'), { cause: err });
  }
}

function positive(v: number, name: string) {
  if (!(v > 0)) throw new Error(`${name} must be greater than 0`);
}

function drawing(p: Resolved<Profile>): Drawing {
  switch (p.kind) {
    case 'rect':
      positive(p.w, 'width');
      positive(p.h, 'height');
      return rounded(p);
    case 'circle':
      positive(p.d, 'diameter');
      return drawCircle(p.d / 2).translate(p.x, p.y);
    case 'ngon':
      positive(p.d, 'diameter');
      if (!(p.sides >= 3)) throw new Error('a regular polygon needs 3 sides');
      return rounded(p);
    case 'line':
      throw new Error('an open line cannot be extruded');
    case 'polygon':
      if (p.pts.length < (curved(p) ? 2 : 3)) throw new Error('a polygon needs 3 corners');
      return rounded(p);
  }
}

/**
 * A shape with corners, each rounded by its own radius or chamfered (`cornerRadii`: as asked, at most what the corner
 * takes): drawn from its exact sides (`segments`), the corners where the sketch has them (tangent to curved sides too).
 */
function rounded(p: Resolved<Profile>): Drawing {
  const segs = segments(p);
  const pen = draw(segs[0].a);
  segs.forEach(({ b, c }, i) => {
    if (i === segs.length - 1 && !c) return; // close() draws it
    if (!c) pen.lineTo(b);
    else if ('c1' in c) pen.cubicBezierCurveTo(b, c.c1, c.c2);
    else pen.threePointsArcTo(b, c.mid);
  });
  return pen.close();
}

/** `pen` (at the first point) drawn on along the sides; `closed`: the last one back to the first point. */
function sidesDrawn(pen: DrawingPen, { pts, curves }: { pts: [number, number][]; curves?: (Curve | null)[] }, closed = false): DrawingPen {
  const ends = closed ? [...pts.slice(1), pts[0]] : pts.slice(1);
  ends.forEach((b, i) => {
    const c = curves?.[i];
    if (closed && i === ends.length - 1 && !c) return; // close() draws it
    if (!c) pen.lineTo(b);
    else if ('c1' in c) pen.cubicBezierCurveTo(b, c.c1, c.c2);
    else pen.threePointsArcTo(b, c.mid);
  });
  return pen;
}

/** Profiles inside an odd number of others are holes (even-odd), so a circle drawn inside a rectangle cuts it. */
function combine(ps: Resolved<Profile>[]): Drawing {
  const depth = nesting(ps);
  const [first, ...rest] = ps.map((_, i) => i).sort((a, b) => depth[a] - depth[b]);
  return rest.reduce((acc, i) => (depth[i] % 2 ? acc.cut(drawing(ps[i])) : acc.fuse(drawing(ps[i]))), drawing(ps[first]));
}

const filled = (d: Drawing) => d.toSVGPaths().length > 0;

/** One area: inside all its `in` shapes, outside all its `out` shapes. */
function area(byId: Map<string, Resolved<Profile>>, a: Area): Drawing {
  const get = (id: string) => {
    const p = byId.get(id);
    if (!p) throw new Error('a shape of a picked area is gone');
    return drawing(p);
  };
  const inside = a.in.map(get).reduce((x, y) => touching('intersect', x, y));
  return a.out.reduce((d, id) => (byId.has(id) ? touching('cut', d, get(id)) : d), inside);
}

/** `raw` as a replicad shape, `raw` itself freed: `cast` takes a copy, and a handle left over keeps its shape alive. */
export function owned<T = Shape3D>(raw: TopoDS_Shape): T {
  const out = cast(raw) as T;
  raw.delete();
  return out;
}

/** The faces of a shape (a compound of them, or one). */
function facesIn(shape: { wrapped: TopoDS_Shape }): BRepFace[] {
  const oc = getOC();
  const out: BRepFace[] = [];
  const explorer = new oc.TopExp_Explorer(shape.wrapped, oc.TopAbs_ShapeEnum.TopAbs_FACE, oc.TopAbs_ShapeEnum.TopAbs_SHAPE);
  for (; explorer.More(); explorer.Next()) out.push(owned<BRepFace>(explorer.Current()));
  explorer.delete();
  return out;
}

/** A face's triangles in its plane (x, y per corner; the face on XY). */
function trisOf(face: BRepFace): Float32Array {
  const m = face.mesh({ tolerance: 0.05, angularTolerance: 0.2 });
  const out = new Float32Array(m.triangles.length * 2);
  m.triangles.forEach((v, i) => out.set([m.vertices[v * 3], m.vertices[v * 3 + 1]], i * 2));
  return out;
}

/** Of an area's pieces, the one around plane point `at`; none there (the shapes moved): the nearest. */
function pieceAt(faces: BRepFace[], at: [number, number]) {
  const tris = faces.map(trisOf);
  const hit = tris.findIndex((t) => inTris(t, at));
  if (hit >= 0) return faces[hit];
  const gap = (t: Float32Array) => Math.min(...Array.from({ length: t.length / 2 }, (_, k) => Math.hypot(t[2 * k] - at[0], t[2 * k + 1] - at[1])));
  const gaps = tris.map(gap);
  return faces[gaps.indexOf(Math.min(...gaps))];
}

/** Whether plane point (u, v) lies in triangles `t` (see `trisOf`). */
function inTris(t: Float32Array, [u, v]: [number, number]) {
  for (let k = 0; k + 5 < t.length; k += 6) {
    const d1 = (u - t[k + 2]) * (t[k + 1] - t[k + 3]) - (t[k] - t[k + 2]) * (v - t[k + 3]);
    const d2 = (u - t[k + 4]) * (t[k + 3] - t[k + 5]) - (t[k + 2] - t[k + 4]) * (v - t[k + 5]);
    const d3 = (u - t[k]) * (t[k + 5] - t[k + 1]) - (t[k + 4] - t[k]) * (v - t[k + 1]);
    if (!((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0))) return true;
  }
  return false;
}

/**
 * The faces a sketch's lines and the shapes they reach enclose, exact (plane coordinates, on XY): a face larger than
 * all of them split by their true curves (lines open, the shapes' outlines with their rounded corners), those clear
 * of its rim (the rest is outside); each with its triangles, a point inside it (its largest triangle's middle) and
 * the shapes it lies in. `uses`: the lines and shapes taking part (`lineUses`).
 */
function lineFacesExact(ps: Resolved<Profile>[]): { faces: { face: BRepFace; tris: Float32Array; at: [number, number]; in: string[] }[]; uses: string[] } {
  const uses = lineUses(ps);
  const taking = ps.filter((p) => uses.includes(p.id) && (p.kind !== 'line' || p.pts.length > 1));
  if (!taking.some((p) => p.kind === 'line')) return { faces: [], uses };
  const oc = getOC();
  const tools = new oc.NCollection_List_TopoDS_Shape();
  // each edge a tool of its own: the splitter crosses tools with each other, not a wire with itself (a line crossing
  // itself would close nothing)
  for (const p of taking) {
    const sketch = (p.kind === 'line' ? sidesDrawn(draw(p.pts[0]), p).done() : drawing(p)).sketchOnPlane('XY');
    const wire = sketch instanceof Sketches ? sketch.wires().wrapped : (sketch as Sketch).wire.wrapped;
    const edges = new oc.TopExp_Explorer(wire, oc.TopAbs_ShapeEnum.TopAbs_EDGE, oc.TopAbs_ShapeEnum.TopAbs_SHAPE);
    for (; edges.More(); edges.Next()) {
      const edge = edges.Current();
      tools.Append(edge);
      edge.delete();
    }
    edges.delete();
  }
  // the rim: all of them inside it, with room
  const box = taking.map((p) => bounds(p as DrawnProfile)).reduce((a, b) => [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])]);
  const room = 1 + 0.1 * Math.max(box[2] - box[0], box[3] - box[1]);
  const [x0, y0, x1, y1] = [box[0] - room, box[1] - room, box[2] + room, box[3] + room];
  const rim = (drawRectangle(x1 - x0, y1 - y0).translate((x0 + x1) / 2, (y0 + y1) / 2).sketchOnPlane('XY') as Sketch).face();
  const args = new oc.NCollection_List_TopoDS_Shape();
  args.Append(rim.wrapped);
  const splitter = new oc.BRepAlgoAPI_Splitter();
  splitter.SetArguments(args);
  splitter.SetTools(tools);
  splitter.SetFuzzyValue(1e-3); // a stored point (rounded) lies that near the curve it was snapped to: it meets it
  splitter.Build();
  const done = !splitter.HasErrors();
  const pieces = done ? facesIn({ wrapped: splitter.Shape() }) : [];
  [splitter, args, tools].forEach((x) => x.delete());
  if (!done) throw new Error('the lines could not be split into areas');
  const inner = pieces.filter((f) => {
    const [[a, b], [c, d]] = f.boundingBox.bounds;
    return a > x0 + 1e-6 && b > y0 + 1e-6 && c < x1 - 1e-6 && d < y1 - 1e-6;
  });
  return {
    uses,
    faces: inner.map((face) => {
      const tris = trisOf(face);
      let [best, at]: [number, [number, number]] = [-1, [0, 0]];
      for (let k = 0; k + 5 < tris.length; k += 6) {
        const area = Math.abs((tris[k + 2] - tris[k]) * (tris[k + 5] - tris[k + 1]) - (tris[k + 4] - tris[k]) * (tris[k + 3] - tris[k + 1]));
        if (area > best) [best, at] = [area, [(tris[k] + tris[k + 2] + tris[k + 4]) / 3, (tris[k + 1] + tris[k + 3] + tris[k + 5]) / 3]];
      }
      return { face, tris, at, in: taking.filter((p) => p.kind !== 'line' && inside(p as DrawnProfile, ...at)).map((p) => p.id) };
    }),
  };
}

/**
 * The picked areas as faces on frame `f` moved `offset` along its normal, exact: overlapping shapes' areas from their
 * drawings, areas lines close from `lineFacesExact` (the one around each area's point; lines that reach its shapes no
 * more: the area those draw). Each a face of its own: they are joined as solids (`madeOf`). `missed`: told of each
 * area its point no longer lies in.
 */
function areaFaces(ps: Resolved<Profile>[], areas: Area[], f: Frame, offset = 0, missed?: Missed): BRepFace[] {
  const byId = new Map(ps.map((p) => [p.id, p]));
  const place = new Transformation().coordSystemChange({ origin: add(f.o, scale(f.n, offset)), zDir: f.n, xDir: f.x }, 'reference');
  let lined: ReturnType<typeof lineFacesExact>['faces'] | null = null;
  // the area its shapes draw (of several pieces the one around `at`, else `piece`)
  const drawn = (a: Area): BRepFace[] => {
    const d = area(byId, a);
    if (!filled(d)) return [];
    const sketch = d.sketchOnPlane('XY');
    const all = sketch instanceof Sketches ? facesIn(sketch.faces()) : [(sketch as Sketch).face()];
    const at = a.at ?? a.piece;
    return at && all.length > 1 ? [pieceAt(all, at)] : all;
  };
  const faces = areas.flatMap((a): BRepFace[] => {
    if (!a.at) return drawn(a);
    lined ??= lineFacesExact(ps).faces;
    const hit = lined.find((x) => inTris(x.tris, a.at!));
    if (hit) return [hit.face];
    // none there (its shapes moved or changed size): the nearest one inside the same shapes; none (the lines reach
    // them no more): the area its shapes draw; no shapes or one gone: left out
    const [u, v] = a.at;
    const like = lined.filter((x) => x.in.length === a.in.length && a.in.every((id) => x.in.includes(id)));
    const near = like.sort((x, y) => Math.hypot(x.at[0] - u, x.at[1] - v) - Math.hypot(y.at[0] - u, y.at[1] - v))[0];
    const own = !near && a.in.length && a.in.every((id) => byId.has(id)) ? drawn(a) : [];
    if (!own.length) missed?.(a.at, near?.at ?? null);
    return near ? [near.face] : own;
  });
  if (!faces.length) throw new Error(areas.every((a) => a.at) ? 'its picked areas are no longer closed by their lines' : 'the picked areas are empty');
  return [...new Set(faces)].map((face) => owned<BRepFace>(place.transform(face.wrapped)));
}

/** Told of a picked area its point no longer lies in: the point of the area taken instead, or null (left out). */
type Missed = (from: [number, number], to: [number, number] | null) => void;

/** `make` of each one (the picked areas' faces, or all the shapes as one drawing), joined. */
function madeOf<T>(ds: T[], make: (d: T) => Shape3D): Shape3D {
  return ds.map(make).reduce((x, y) => {
    try {
      return x.fuse(y);
    } finally {
      x.delete();
      y.delete();
    }
  });
}

/** A drawing's areas, as triangles in its plane (x, y per corner); `uses`: the shapes and lines a line-closed area needs. */
export interface AreaMesh extends Area {
  tris: Float32Array;
  uses?: string[];
}

/**
 * The areas of a sketch's shapes, with triangles to show and pick them: where lines take part, the faces they and the
 * shapes they reach enclose (see `lineFaces`); elsewhere the exact areas of overlapping shapes (see `shapeAreas`).
 */
export function areasOf(ps: Resolved<Profile>[]): AreaMesh[] {
  const { faces, uses } = lineFacesExact(ps);
  const lined = faces.map((f): AreaMesh => ({ in: f.in, out: [], at: f.at, uses, tris: f.tris }));
  return [...shapeAreas(ps.filter((p) => p.kind !== 'line' && !uses.includes(p.id))), ...lined];
}

/**
 * `op` on `a` and `b`; where their outlines only touch OpenCascade's 2D booleans can fail ("point not on curve"): then
 * again with `b` a millionth smaller round its middle (touching shapes: nothing in common, nothing cut off).
 */
function touching(op: 'cut' | 'intersect' | 'fuse', a: Drawing, b: Drawing): Drawing {
  try {
    return a.clone()[op](b.clone());
  } catch {
    const [lo, hi] = b.boundingBox.bounds;
    return a.clone()[op](b.clone().scale(1 - 1e-6, [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2]));
  }
}

/**
 * Splits overlapping shapes into areas: each area lies inside some shapes and outside the others (an even/odd
 * independent overlay); a shape that still fails (see `touching`) is left out alone, the others keep their areas.
 */
function shapeAreas(ps: Resolved<Profile>[]): AreaMesh[] {
  let bodies: { in: string[]; out: string[]; d: Drawing }[] = [];
  let all: Drawing | null = null;
  const seen: string[] = [];
  for (const p of ps) {
    try {
      const d = drawing(p);
      const next: typeof bodies = [];
      for (const r of bodies) {
        const both = touching('intersect', r.d, d);
        if (filled(both)) next.push({ in: [...r.in, p.id], out: r.out, d: both });
        const rest = touching('cut', r.d, d);
        if (filled(rest)) next.push({ in: r.in, out: [...r.out, p.id], d: rest });
      }
      const fresh = all ? touching('cut', d, all) : d.clone();
      if (filled(fresh)) next.push({ in: [p.id], out: [...seen], d: fresh });
      all = all ? touching('fuse', all, d) : d;
      seen.push(p.id);
      bodies = next;
    } catch {
      // left out: the other shapes' areas stay
    }
  }
  // later shapes count as outside too: an area keeps its place when shapes are added; one falling apart: each piece apart
  return bodies.flatMap((r): AreaMesh[] => {
    const [inn, out] = [r.in, seen.filter((id) => !r.in.includes(id))];
    const sketch = r.d.sketchOnPlane('XY');
    const faces = sketch instanceof Sketches ? facesIn(sketch.faces()) : [];
    if (faces.length < 2) return [{ in: inn, out, tris: triangles(r.d) }];
    return faces.map((face) => {
      const tris = trisOf(face);
      return { in: inn, out, piece: [(tris[0] + tris[2] + tris[4]) / 3, (tris[1] + tris[3] + tris[5]) / 3], tris };
    });
  });
}

function triangles(d: Drawing): Float32Array {
  // one piece gives a sketch (its face), several give sketches (their faces)
  const sketched = d.sketchOnPlane('XY') as unknown as { faces?(): Shape3D; face?(): Shape3D };
  const faces = sketched.faces ? sketched.faces() : sketched.face!();
  const m = faces.mesh({ tolerance: 0.05, angularTolerance: 0.2 });
  const out = new Float32Array(m.triangles.length * 2);
  m.triangles.forEach((v, i) => out.set([m.vertices[v * 3], m.vertices[v * 3 + 1]], i * 2));
  return out;
}

/** Cylindrical faces standing on an XY-parallel plane (circles, rounded corners, tangent seams), for the edge rules. */
function addCircles(p: Resolved<Profile>, f: Frame, circles: Circle[]) {
  if (Math.abs(Math.abs(f.n[2]) - 1) > EPS) return;
  const at = (u: number, v: number, r: number) => {
    const [x, y] = toWorld(f, u, v);
    circles.push([x, y, r]);
  };
  if (p.kind === 'circle') at(p.x, p.y, p.d / 2);
  // rounded corners: each arc's centre, as the outline has it (`cornerCuts`)
  const radii = cornerRadii(p);
  cornerCuts(p).forEach((cut, i) => cut?.centre && at(cut.centre[0], cut.centre[1], radii[i]));
  // where curved sides run on without a corner: a seam, as a circle of no size
  if (p.kind === 'polygon' && curved(p)) {
    const q = bakeTurn(p);
    q.pts.forEach((pt, i) => {
      const n = q.pts.length;
      const [, d0] = sideDirs(q.pts[(i - 1 + n) % n], q.curves?.[(i - 1 + n) % n], pt);
      const [d1] = sideDirs(pt, q.curves?.[i], q.pts[(i + 1) % n]);
      if (d0[0] * d1[0] + d0[1] * d1[1] > 0.99996 * Math.hypot(...d0) * Math.hypot(...d1)) at(pt[0], pt[1], 0);
    });
  }
}

/** Joins, cuts or intersects with the tool body (built here from its features). */
function boolean(shape: Shape3D | null, s: Of<'boolean'>): Shape3D {
  let built = buildBody(s.features);
  if (s.grow) {
    const wider = offsetShape(built, s.grow, true);
    built.delete();
    built = wider;
  }
  const tool = placeShape(built, s.place);
  try {
    if (!shape) {
      if (s.op !== 'union') throw new Error('nothing to cut or intersect yet');
      return tool.clone();
    }
    if (s.op === 'subtract' && s.sweep) {
      // all it goes through: where it starts, and what its faces pass on the way
      let out = shape.cut(tool);
      for (const piece of swept(tool, s.sweep)) {
        const next = out.cut(piece);
        out.delete();
        piece.delete();
        out = next;
      }
      return out;
    }
    return combined(shape, tool, s.op);
  } finally {
    tool.delete();
  }
}

/**
 * The space a shape goes through on `way`, as overlapping solids. OpenCascade sweeps faces, not solids. A flat face sliding
 * sweeps exactly; a curved one can cancel itself out (front against back) and a turning one can fold, so with those the
 * shape itself also stands at each step (`stepsOn`): ridges between them stay tiny. What stays inside the
 * shape all along is its own at the start: the caller's.
 */
export function swept(shape: Shape3D, way: Sweep): Shape3D[] {
  const oc = getOC();
  const dir = new oc.gp_Dir(way.dir[0], way.dir[1], way.dir[2]);
  const pnt = new oc.gp_Pnt(way.at[0], way.at[1], way.at[2]);
  const axis = new oc.gp_Ax1(pnt, dir);
  const hinge = way.kind === 'hinge';
  const by = new oc.gp_Vec(way.dir[0] * way.amount, way.dir[1] * way.amount, way.dir[2] * way.amount);
  const out: Shape3D[] = [];
  let curved = false;
  for (const face of shape.faces) {
    if (face.geomType === 'PLANE')
      try {
        const made = hinge ? new oc.BRepPrimAPI_MakeRevol(face.wrapped, axis, Math.min((way.amount * Math.PI) / 180, 2 * Math.PI), false) : new oc.BRepPrimAPI_MakePrism(face.wrapped, by, false, true);
        const piece = owned(made.Shape());
        made.delete();
        if (Math.abs(measureVolume(piece)) > 1e-3) out.push(piece);
        else piece.delete();
      } catch {
        curved = true; // this face does not sweep: the steps tell
      }
    else curved = true;
    face.delete();
  }
  [dir, pnt, axis, by].forEach((x) => x.delete());
  if (hinge || curved) {
    const n = stepsOn(hinge, way.amount);
    for (let k = 1; k <= n; k++) out.push(moveBy(shape.clone(), way, (way.amount * k) / n));
  }
  return out;
}

/** `shape` moved `t` along `way` (degrees or mm; consumed as in `placeShape`). */
export const moveBy = (shape: Shape3D, way: Sweep, t: number) =>
  way.kind === 'hinge' ? shape.rotate(t, way.at, way.dir) : shape.translate(way.dir[0] * t, way.dir[1] * t, way.dir[2] * t);

/** `shape` turned and moved by `pl` (replicad's transforms consume the shape they are called on). */
export function placeShape(shape: Shape3D, pl: Place): Shape3D {
  const turned = pl.angle ? shape.rotate(pl.angle, [0, 0, 0], pl.axis) : shape;
  return pl.offset.some((v) => v) ? turned.translate(...pl.offset) : turned;
}

/** STEP solids by feature id, read once (`loadImports`) before building; null: the file could not be read. */
const imported = new Map<string, Shape3D | null>();

/** Reads the STEP files of `features` (tool and finger bodies' too) not read yet: reading is async, building is not. */
export async function loadImports(features: BuildFeature[]) {
  for (const f of features) {
    if (f.type === 'boolean' || f.type === 'fingers') await loadImports(f.features);
    if (f.type !== 'step' || imported.has(f.id)) continue;
    imported.set(f.id, await importSTEP(new Blob([f.data])).then((s) => s as Shape3D, () => null));
  }
}

function step(shape: Shape3D | null, s: Of<'step'>): Shape3D {
  const solid = imported.get(s.id)?.clone();
  if (!solid) throw new Error('the STEP file could not be read');
  if (!shape) return solid;
  try {
    return shape.fuse(solid);
  } finally {
    solid.delete();
  }
}

function sphere(shape: Shape3D | null, s: Of<'sphere'>): Shape3D {
  positive(s.d, 'diameter');
  const ball = makeSphere(s.d / 2).translate(s.x, s.y, s.z);
  if (!shape) return ball;
  try {
    return shape.fuse(ball);
  } finally {
    ball.delete();
  }
}

function extrude(shape: Shape3D | null, s: Of<'extrude'>, f: Frame | undefined, circles: Circle[], missed?: Missed): Shape3D {
  if (!f) throw new Error('sketch plane lost: the face it was on is gone');
  if (!shape && s.mode === 'cut') throw new Error('nothing to cut yet');
  if (!s.profiles.length) throw new Error('no profile to extrude');
  if (!s.through && s.depth === 0 && !s.back) throw new Error('depth must not be 0');
  // span along the normal; through: beyond the body on both sides
  const box = shape?.boundingBox;
  const far = box ? Math.hypot(box.width, box.height, box.depth) + Math.hypot(...f.o) + 1 : 0;
  const [from, to] = s.through ? [-far, far] : extent(s.depth, s.back);
  const tool = s.areas
    ? madeOf(areaFaces(s.profiles, s.areas, f, from, missed), (face) => basicFaceExtrusion(face, new Vector(scale(f.n, to - from))) as Shape3D)
    : madeOf([combine(s.profiles)], (d) => d.sketchOnPlane(new Plane(add(f.o, scale(f.n, from)), f.x, f.n)).extrude(to - from) as Shape3D);
  for (const p of s.profiles) addCircles(p, f, circles);
  return joined(shape, tool, s.mode);
}

/** Shapes turned around their axis (in their plane), joined to or cut from the body. */
function revolve(shape: Shape3D | null, s: Of<'revolve'>, f: Frame | undefined, missed?: Missed): Shape3D {
  if (!f) throw new Error('sketch plane lost: the face it was on is gone');
  if (!shape && s.mode === 'cut') throw new Error('nothing to cut yet');
  if (!s.profiles.length) throw new Error('no profile to revolve');
  if (!s.angle) throw new Error('the angle must not be 0');
  const dir = add(scale(f.x, s.axis.dir[0]), scale(f.y, s.axis.dir[1]));
  const [origin, angle] = [toWorld(f, ...s.axis.at), Math.max(-360, Math.min(360, s.angle))];
  const tool = s.areas
    ? madeOf(areaFaces(s.profiles, s.areas, f, 0, missed), (face) => revolution(face, origin, dir, angle) as Shape3D)
    : madeOf([combine(s.profiles)], (d) => d.sketchOnPlane(new Plane(f.o, f.x, f.n)).revolve(dir, { origin, angle }) as Shape3D);
  return joined(shape, tool, s.mode);
}

/** A solid through its shapes in order, joined to the body (the first one makes it). */
function loft(shape: Shape3D | null, s: Of<'loft'>): Shape3D {
  if (s.sections.length < 2) throw new Error('a loft needs two shapes or more');
  // run against the first shape's normal, it comes out inside-out (a shell then fails): the same solid, built the other way
  const middle = ({ frame: f, profile }: Of<'loft'>['sections'][number]) => toWorld(f, ...centre(profile));
  const against = dot(sub(middle(s.sections.at(-1)!), middle(s.sections[0])), s.sections[0].frame.n) < 0;
  const [first, ...rest] = (against ? s.sections.toReversed() : s.sections).map(({ frame: f, profile }) => drawing(profile).sketchOnPlane(new Plane(f.o, f.x, f.n)) as Sketch);
  return joined(shape, first.loftWith(rest, { ruled: s.ruled }), 'add');
}

/** The profile (its middle on the path's start, square to it) swept along the path, joined to the body. */
function sweep(shape: Shape3D | null, s: Of<'sweep'>): Shape3D {
  const { frame: f, profile: path } = s.path;
  const p = s.profile;
  if (p.kind === 'line') throw new Error('the profile must be a closed shape');
  // the profile centred on its own origin: the path's start
  const [cx, cy] = centre(p);
  const centred = p.kind === 'polygon' ? mapPoints(p, ([x, y]) => [x - cx, y - cy]) : { ...p, x: 0, y: 0 };
  const spine = path.kind === 'line' && lifted(path) ? spaceLine(f, path) : ((path.kind === 'line' ? sidesDrawn(draw(path.pts[0]), path).done() : drawing(path)).sketchOnPlane(new Plane(f.o, f.x, f.n)) as Sketch);
  const tool = spine.sweepSketch((plane) => drawing(centred).sketchOnPlane(plane) as Sketch, { transitionMode: 'right' });
  return joined(shape, tool, 'add');
}

/** A 3D line (points off its plane) as a sweep's spine: straight sides through its points. */
function spaceLine(f: Frame, { pts, z }: { pts: [number, number][]; z?: number[] }): Sketch {
  const at = pts.map(([u, v], i) => toWorld(f, u, v, z?.[i] ?? 0));
  const wire = assembleWire(at.slice(1).map((b, i) => makeLine(at[i], b)));
  // the profile's x: square to the first side (`sweepSketch` crosses it with this)
  const first = norm(sub(at[1], at[0]));
  return new Sketch(wire, { defaultDirection: Math.abs(dot(first, f.n)) > 0.9 ? f.x : f.n });
}

/** The body hollowed to walls `thickness` thick inside it, the faces through the `open` points taken away; none open: a closed body, hollow inside. */
function shell(shape: Shape3D | null, s: Of<'shell'>): Shape3D {
  if (!shape) throw new Error('nothing to hollow yet');
  if (!(s.thickness > 0)) throw new Error('the wall thickness must be greater than 0');
  // whatever OpenCascade throws on the way, the wall did not fit
  try {
    return hollowed(shape, s.thickness, s.open);
  } catch (e) {
    throw e instanceof Error && /^(walls|it is not)/.test(e.message) ? e : new Error(`walls ${s.thickness} mm thick do not fit this body: try thinner ones`);
  }
}

/**
 * `shape`'s box from a mesh `near` mm close to its faces (it may come out up to that much smaller), for checks: OpenCascade's
 * own box of a trimmed spline face can reach mm past it (a bulged box's walls: 3 mm below the body).
 */
function meshBox(shape: Shape3D, near: number): [V3, V3] {
  const oc = getOC();
  new oc.BRepMesh_IncrementalMesh(shape.wrapped, near, false, 0.5, false).delete();
  const box = new oc.Bnd_Box();
  try {
    oc.BRepBndLib.AddOptimal(shape.wrapped, box, true, false);
    return [
      [box.GetXMin(), box.GetYMin(), box.GetZMin()],
      [box.GetXMax(), box.GetYMax(), box.GetZMax()],
    ];
  } finally {
    box.delete();
  }
}

/** The largest tolerance (mm) of `shape`'s edges: how far a face's boundary may lie from them. */
function loosest(shape: Shape3D) {
  const oc = getOC();
  return Math.max(0, ...shape.edges.map((e) => oc.BRep_Tool.Tolerance(oc.TopoDS.Edge(e.wrapped))));
}

/** How far (mm) a `meshBox` may come out bigger besides its mesh's closeness: a coarser mesh the shape had already, the box's own margin. */
const MARGIN = 0.1;

/** How close (mm) `meshBox` meshes `shape` for checks: 0.01 mm, coarser on big bodies (a ten-thousandth of their size). */
const nearOf = (shape: Shape3D) => Math.max(0.01, 1e-4 * Math.hypot(...shape.boundingBox.bounds[1].map((v, k) => v - shape.boundingBox.bounds[0][k])));

/** Half the smallest size of `shape`'s tightest box, turned any way: walls that thick (or a cavity shrunk that much) fill it. */
function halfThinnest(shape: Shape3D) {
  const box = new (getOC().Bnd_OBB)();
  try {
    getOC().BRepBndLib.AddOBB(shape.wrapped, box, false, true, false);
    return Math.min(box.XHSize(), box.YHSize(), box.ZHSize());
  } finally {
    box.delete();
  }
}

/** The solids `shape` holds (a fillet hands back a compound of one). */
function solidsOf(shape: Shape3D): Shape3D[] {
  const oc = getOC();
  const out: Shape3D[] = [];
  const explorer = new oc.TopExp_Explorer(shape.wrapped, oc.TopAbs_ShapeEnum.TopAbs_SOLID, oc.TopAbs_ShapeEnum.TopAbs_SHAPE);
  for (; explorer.More(); explorer.Next()) out.push(owned(explorer.Current()));
  explorer.delete();
  return out;
}

/** Whether `shape` is solids only, no loose faces (OpenCascade's offsets can hand back a shell). */
function isSolid(shape: Shape3D) {
  const { TopAbs_FACE, TopAbs_SOLID } = getOC().TopAbs_ShapeEnum;
  const loose = new (getOC().TopExp_Explorer)(shape.wrapped, TopAbs_FACE, TopAbs_SOLID);
  const solid = new (getOC().TopExp_Explorer)(shape.wrapped, TopAbs_SOLID, getOC().TopAbs_ShapeEnum.TopAbs_SHAPE);
  try {
    return !loose.More() && solid.More();
  } finally {
    loose.delete();
    solid.delete();
  }
}

/** A deep copy of `shape`: its own faces, edges and geometry. */
function copied(shape: Shape3D): Shape3D {
  const oc = getOC();
  const trsf = new oc.gp_Trsf();
  const maker = new oc.BRepBuilderAPI_Transform(shape.wrapped, trsf, true, false);
  try {
    return owned(maker.Shape());
  } finally {
    maker.delete();
    trsf.delete();
  }
}

/** `make` run on each solid of `shape` alone (each the right way out), the results fused. */
function perSolid(shape: Shape3D, make: (solid: Shape3D) => Shape3D): Shape3D {
  if (!isSolid(shape)) throw new Error('it is not all closed solids (an open surface?)');
  // a copy: OpenCascade's offsets and fixes change their input in place (tolerances, orientations), and `shape` can be
  // shared (a STEP file's solid, kept steps); an inside-out one (a loft picked backwards) turned right way out
  const own = copied(shape);
  const solids = solidsOf(own).map((s) => (measureVolume(s) < 0 ? rightWayOut(s) : s));
  own.delete();
  try {
    return solids.map(make).reduce((a, b) => {
      try {
        return a.fuse(b);
      } finally {
        a.delete();
        b.delete();
      }
    });
  } finally {
    for (const s of solids) s.delete();
  }
}

/**
 * `shape` hollowed to walls `t` thick, `open` faces left open, each solid alone. With faces open OpenCascade's shell
 * first: adjacent faces only intersected, failing that all against all (a face that gets too narrow for the walls then
 * goes); then the body less its inside (`hollowedByOffset`); then the body within `t` of its faces (`rolled`); then a
 * loft's walls (`loftWalls`). A broken result, or one not smaller, does not count.
 */
function hollowed(shape: Shape3D, t: number, open: V3[]): Shape3D {
  // of several solids, one the walls would fill stays whole (all wall); all of them: an error as for one
  const solids = solidsOf(shape);
  const many = solids.length > 1 && solids.some((s) => t < halfThinnest(s));
  for (const s of solids) s.delete();
  return perSolid(shape, (solid) => (many && t >= halfThinnest(solid) ? solid.clone() : hollowedSolid(solid, t, open.length ? new FaceFinder().either(open.map((p) => (g: FaceFinder) => g.near(p, ON_FACE))).find(solid) : [])));
}

function hollowedSolid(shape: Shape3D, t: number, open: BRepFace[]): Shape3D {
  const oc = getOC();
  // an open face takes the walls' place on its side: across it they may be the whole thickness
  if (t >= (open.length ? 2 : 1) * halfThinnest(shape)) throw new Error(`walls ${t} mm thick do not fit: they would fill the whole body`);
  const before = Math.abs(measureVolume(shape)); // an inside-out solid (a loft picked backwards) counts negative
  // a sound result as big as the body: the walls fill it
  let full = false;
  const near = nearOf(shape);
  const slack = MARGIN + 2 * near;
  const [lo, hi] = meshBox(shape, near);
  const smaller = (out: Shape3D | null) => {
    const v = out ? Math.abs(measureVolume(out)) : 0;
    const [a, b] = out ? meshBox(out, near) : [[], []];
    // the walls stay within the body's box (OpenCascade can hand back a sound but wrong solid), give or take twice their
    // edges' tolerance (a loose edge's face meshes that far past it: a loft's walls, 0.19 mm, 0.39 mm past)
    const fits = (pad: number) => [0, 1, 2].every((k) => a[k] > lo[k] - pad && b[k] < hi[k] + pad);
    const within = !!out && (fits(slack) || fits(slack + 2 * loosest(out)));
    if (v > 1e-9 && v < before - 1e-6 && within) return out;
    full ||= v >= before - 1e-6 && within;
    out?.delete();
    return null;
  };
  for (const all of open.length ? [false, true] : []) {
    const faces = new oc.NCollection_List_TopoDS_Shape();
    for (const f of open) faces.Append(f.wrapped);
    const maker = new oc.BRepOffsetAPI_MakeThickSolid();
    const progress = new oc.Message_ProgressRange();
    try {
      maker.MakeThickSolidByJoin(shape.wrapped, faces, -t, 1e-3, oc.BRepOffset_Mode.BRepOffset_Skin, all, false, oc.GeomAbs_JoinType.GeomAbs_Arc, false, progress);
      const out = smaller(sound(owned(maker.Shape())));
      if (out) return out;
    } catch {
      // the next way
    } finally {
      faces.delete();
      maker.delete();
      progress.delete();
    }
  }
  const out =
    smaller(sound(attempt(() => hollowedByOffset(shape, t, open)))) ??
    // closed, the inside tried that already (`offsetSolid`)
    (open.length ? smaller(sound(attempt(() => withRolled(shape, t, false, open, (band) => combined(shape, band, 'intersect'))))) : null) ??
    smaller(sound(loftWay(shape, t, open)));
  if (out) return out;
  throw new Error(`walls ${t} mm thick do not fit: ${full ? 'they would fill the whole body' : (why(shape) ?? 'try thinner ones')}`);
}

/** `loftWalls`, null when OpenCascade throws; its own error (the sides bend too tight) goes on. */
function loftWay(shape: Shape3D, t: number, open: BRepFace[]): Shape3D | null {
  try {
    return loftWalls(shape, t, open);
  } catch (e) {
    if (e instanceof Error && e.message.startsWith('walls')) throw e;
    return null;
  }
}

/**
 * The other way (OpenCascade's shell fails on some lofts): `shape` less its inside, `t` in from its faces (see
 * `offsetSolid`). The open (flat) faces open through the inside of the body mirrored across each of them in turn: its walls
 * meet on each plane, intersected, so the opening ends flush along them, slanted ones too. A face whose plane the body
 * (so far mirrored) reaches past or has other faces in has the inside's face across pushed out straight instead (a
 * slanted wall there keeps a lip of `t` times its slope). All cut away one after the other (fused first, the faces they
 * share hung OpenCascade). Null: no inside, or an open face without a way through.
 */
export function hollowedByOffset(shape: Shape3D, t: number, open: BRepFace[]): Shape3D | null {
  if (open.some((f) => f.geomType !== 'PLANE')) return null;
  const inside = attempt(() => offsetSolid(shape, -t, true, true));
  if (!inside) return null;
  const cuts: Shape3D[] = [inside];
  let body = shape.clone();
  try {
    const planes = open.map((f) => [f, f.center, f.normalAt().normalized()] as const);
    let straight: typeof planes = [];
    // mirrored only where all faces are flat: on rounded bodies OpenCascade's offset or cut of it hung
    const flat = shape.faces.every((f) => f.geomType === 'PLANE');
    for (const p of planes) {
      const next = flat ? mirroredAcross(body, shape, ...p) : null;
      if (!next) straight.push(p);
      else {
        body.delete();
        body = next;
      }
    }
    if (straight.length < open.length) {
      const way = offset(body, -t, true, false);
      // it holds the inside too (the body mirrored holds the body): cut alone, their shared faces could hang the cut
      if (way) cuts.splice(0, 1, way);
      else straight = planes;
    }
    for (const [, c, n] of straight) {
      const across = inside.faces.find((g) => g.geomType === 'PLANE' && g.normalAt().normalized().dot(n) > 1 - 1e-6 && Math.abs(g.center.sub(c).dot(n) + t) < 1e-3);
      if (!across) return null;
      cuts.push(basicFaceExtrusion(across.clone() as BRepFace, n.multiply(2 * t)) as Shape3D);
    }
    // the openings first, the inside last (the other way round, the slanted filleted body's cut hung)
    let out = shape.clone();
    for (const cut of [...cuts.slice(1), cuts[0]]) {
      const next = combined(out, cut, 'subtract');
      out.delete();
      out = next;
    }
    return out;
  } finally {
    body.delete();
    for (const c of cuts) c.delete();
  }
}

/**
 * The walls of a loft between two outlines (OpenCascade's offset fails where its side faces meet): its inside, the
 * body less the side faces thickened inwards (run on past the ends, so an opening ends flush) and less each flat face
 * not left open thickened inwards, taken from the body. Null: another kind of body (curved faces of another kind, flat
 * faces meeting, a curved face left open, sides running almost along an open end), or OpenCascade failed. An error:
 * the sides bend tighter than the walls are thick (no walls fit there; other CAD programs refuse that too).
 */
function loftWalls(shape: Shape3D, t: number, open: BRepFace[]): Shape3D | null {
  const oc = getOC();
  const sides = shape.faces.filter((f) => f.geomType !== 'PLANE');
  if (!sides.length || sides.some((f) => f.geomType !== 'BSPLINE_SURFACE') || open.some((f) => f.geomType !== 'PLANE')) return null;
  if (edgeFaces(shape).some(({ faces: [a, b] }) => a.geomType === 'PLANE' && b?.geomType === 'PLANE')) return null;
  // copies: the body's own surfaces stay as they are
  const surfaces = sides.map((f) => {
    const s = oc.BRep_Tool.Surface(f.wrapped);
    const out = oc.GeomConvert.SurfaceToBSplineSurface(s);
    s.delete();
    return out;
  });
  const parts: Shape3D[] = [];
  try {
    // each side a surface through two rows of poles (its ends), straight between them, all of the face
    const whole = (s: Geom_BSplineSurface, f: BRepFace) => {
      const { U1, U2, V1, V2 } = s.Bounds(0, 0, 0, 0);
      const b = f.UVBounds;
      return [b.uMin - U1, U2 - b.uMax, b.vMin - V1, V2 - b.vMax].every((d) => Math.abs(d) < 1e-9);
    };
    if (surfaces.some((s, n) => s.VDegree() !== 1 || s.NbVPoles() !== 2 || s.IsURational() || s.IsVRational() || !whole(s, sides[n]))) return null;
    const outward = sides.map((f) => (f.wrapped.Orientation() === oc.TopAbs_Orientation.TopAbs_REVERSED ? -1 : 1));
    const tight = (bend: { r: number; at: Vector }) => bend.r <= t;
    const drawn = minBy(surfaces.map((s, n) => outwardBend(s, outward[n])));
    if (tight(drawn)) {
      const at = drawn.at.toTuple().map((v) => +v.toFixed(1)).join(', ');
      throw new Error(`walls ${t} mm thick do not fit: the side bends round about ${+drawn.r.toPrecision(2)} mm near ${at} (its outline's tightest bend): walls must stay thinner`);
    }
    const pole = (s: Geom_BSplineSurface, i: number, j: number) => {
      const p = s.Pole(i, j);
      const out = new Vector([p.X(), p.Y(), p.Z()]);
      p.delete();
      return out;
    };
    // each end row with the way out of it (from the other row)
    const ends = surfaces.flatMap((s) =>
      [1, 2].map((j) => Array.from({ length: s.NbUPoles() }, (_, i) => ({ at: pole(s, i + 1, j), out: pole(s, i + 1, j).sub(pole(s, i + 1, 3 - j)) }))),
    );
    // the sides run on by `k` times their length: at least `t`, past an open end so far that the walls' inner faces end
    // past its plane (a side's run there is a mix of its rows' ways out: its slant and length within theirs)
    let k = t / Math.min(...ends.flat().map((e) => e.out.Length));
    for (const f of open) {
      const [c, m] = [f.center, f.normalAt().normalized()];
      for (const row of ends.filter((r) => r.every((e) => Math.abs(e.at.sub(c).dot(m)) < 1e-4))) {
        if (row.some((e) => e.out.dot(m) < 0.2 * e.out.Length)) return null;
        const along = Math.min(...row.map((e) => e.out.dot(m)));
        k = Math.max(k, (t * Math.max(...row.map((e) => e.out.cross(m).Length))) / along ** 2 + (0.1 * t) / along);
      }
    }
    for (const s of surfaces)
      for (const j of [1, 2])
        for (let i = 1; i <= s.NbUPoles(); i++) {
          const [p, q] = [pole(s, i, j), pole(s, i, 3 - j)];
          const at = new oc.gp_Pnt(...p.add(p.sub(q).multiply(k)).toTuple());
          s.SetPole(i, j, at);
          at.delete();
        }
    // run on, a side can bend tighter (an outline's corners do, past it)
    if (tight(minBy(surfaces.map((s, n) => outwardBend(s, outward[n]))))) return null;
    const sew = new oc.BRepBuilderAPI_Sewing(1e-6, true, true, true, false);
    // the band from `t` outside to `t` inside: no face of it on the body's (those made the booleans fail; a tenth of `t`
    // outside left it broken now and then)
    const gap = t;
    const offset = new oc.BRepOffsetAPI_MakeOffsetShape();
    const thick = new oc.BRepOffsetAPI_MakeThickSolid();
    try {
      surfaces.forEach((s, n) => {
        // turned as the side is in the body: the band grows against its outward normals
        const maker = new oc.BRepBuilderAPI_MakeFace(s, 1e-6);
        const face = maker.Face();
        sew.Add(outward[n] < 0 ? face.Reversed() : face);
        maker.delete();
      });
      sew.Perform(new oc.Message_ProgressRange());
      offset.PerformBySimple(sew.SewedShape(), gap);
      thick.MakeThickSolidBySimple(offset.Shape(), -t - gap);
      const band = sound(owned(thick.Shape()));
      if (!band) return null;
      parts.push(band);
    } finally {
      [sew, offset, thick].forEach((x) => x.delete());
    }
    // each flat face not open: from `gap` outside to `t` inside
    for (const f of shape.faces) {
      if (f.geomType !== 'PLANE' || open.some((g) => g.isSame(f))) continue;
      const n = f.normalAt().normalized();
      parts.push(basicFaceExtrusion(f.clone().translate(n.multiply(gap)) as BRepFace, n.multiply(-t - gap)) as Shape3D);
    }
    // the booleans on offset faces leave edges' tolerances too tight for the next: widened to fit
    const fit = (x: Shape3D) => (oc.BRepLib.SameParameter(x.wrapped, 1e-5, true), oc.BRepLib.UpdateTolerances(x.wrapped, true), x);
    let inside = fit(combined(shape, parts[0], 'subtract'));
    for (const slab of parts.slice(1)) {
      const next = fit(combined(inside, slab, 'subtract'));
      inside.delete();
      inside = next;
    }
    try {
      return fit(combined(shape, inside, 'subtract'));
    } finally {
      inside.delete();
    }
  } finally {
    for (const s of surfaces) s.delete();
    for (const p of parts) p.delete();
  }
}

/** The one of `bends` with the smallest radius. */
const minBy = (bends: { r: number; at: Vector }[]) => bends.reduce((a, b) => (b.r < a.r ? b : a));

/**
 * About the tightest radius (mm) surface `s`, straight along v, bends outwards along u (seen along its outward normal:
 * its own times `outward`, +1 or -1), and where: from three points at a time, along five lines across it.
 */
function outwardBend(s: Geom_BSplineSurface, outward: number) {
  const { U1, U2, V1, V2 } = s.Bounds(0, 0, 0, 0);
  const at = (u: number, v: number) => {
    const q = s.Value(u, v);
    const out = new Vector([q.X(), q.Y(), q.Z()]);
    q.delete();
    return out;
  };
  const N = 48;
  let best = { r: Infinity, at: at(U1, V1) };
  for (const v of [0, 0.25, 0.5, 0.75, 1].map((f) => V1 + f * (V2 - V1))) {
    const pts = Array.from({ length: N + 1 }, (_, i) => at(U1 + ((U2 - U1) * i) / N, v));
    for (let i = 1; i < N; i++) {
      const u = U1 + ((U2 - U1) * i) / N;
      const [a, b, c] = [pts[i - 1], pts[i], pts[i + 1]];
      // towards the circle's middle (none: straight there)
      const middle = a.add(c).multiply(0.5).sub(b);
      const normal = c.sub(a).cross(at(u, V2).sub(at(u, V1)));
      if (middle.Length < 1e-12 || normal.Length < 1e-12) continue;
      const r = (b.sub(a).Length * c.sub(a).Length * c.sub(b).Length) / (2 * b.sub(a).cross(c.sub(a)).Length);
      // bent towards its inside: the middle lies against the outward normal
      const inward = -middle.normalized().dot(normal.normalized()) * outward;
      if (inward > 0.05 && r / inward < best.r) best = { r: r / inward, at: b };
    }
  }
  return best;
}

/**
 * `body` joined with its mirror image across the plane of `shape`'s face `f` (at `c`, facing `n`); null when `body`
 * reaches past that plane (they overlap) or another face of `shape` lies in it.
 */
function mirroredAcross(body: Shape3D, shape: Shape3D, f: BRepFace, c: Vector, n: Vector): Shape3D | null {
  const inPlane = (g: BRepFace) => g.geomType === 'PLANE' && g.normalAt().normalized().dot(n) > 1 - 1e-6 && Math.abs(g.center.sub(c).dot(n)) < 1e-6;
  if (shape.faces.some((g) => !g.isSame(f) && inPlane(g))) return null;
  const twin = body.clone().mirror(n.toTuple(), c.toTuple());
  const both = body.fuse(twin);
  twin.delete();
  const v = Math.abs(measureVolume(body));
  if (Math.abs(Math.abs(measureVolume(both)) - 2 * v) <= 1e-6 * v) return both;
  both.delete();
  return null;
}

/** `shape` offset by `d` (above 0: grown, below: shrunk), edges `round` (else sharp; `either`: the other edges too), each solid alone (see `offsetSolid`). */
export function offsetShape(shape: Shape3D, d: number, round: boolean, either = false): Shape3D {
  return perSolid(shape, (solid) => offsetSolid(solid, d, round, either));
}

/**
 * Solid `shape` offset by `d` (above 0: grown, below: shrunk), the same ways both ways, the first that works:
 * - hollow inside: its outside offset, less each cavity offset the other way (`offsetHollow`);
 * - faces a hair wide sewn shut (`withoutSlivers`), and what the offset swallows anyway taken away: grown, holes and
 *   concave rounds up to `|d|` in radius first (`withoutSmallHollows`); shrunk, such convex rounds once all failed
 *   without (`withoutSmallRounds`); each then through `offsetWays`:
 *   - OpenCascade's offset of adjacent faces, then with the other edges where they may (`either`, or where round and
 *     sharp are the same: no ridges to grow, no grooves to shrink); past `slow` ms no further way;
 *   - all faces against all (shrunk sharp, that hung OpenCascade: round then where it may, else not at all);
 *   - a ball rolled over its faces (`rolled`), joined to it or cut from it: when round, or where it may be.
 * A broken result, one not bigger (smaller), or one whose box does not reach `|d|` past (lie `|d|` within) the body's
 * every way, does not count: OpenCascade can hand back a sound but wrong solid.
 */
function offsetSolid(shape: Shape3D, d: number, round: boolean, either = false, slow = 5000): Shape3D {
  const [t, grow] = [Math.abs(d), d > 0];
  const verb = grow ? 'grow' : 'shrink';
  if (!grow && t >= halfThinnest(shape)) throw new Error(`it vanishes shrunk by ${t} mm`);
  const [outer, ...hollows] = skins(shape);
  try {
    const out = hollows.length ? attempt(() => offsetHollow(outer, hollows, d, round, either)) : null;
    if (out) return out;
  } finally {
    for (const s of [outer, ...hollows]) s.delete();
  }
  const clean = withoutSlivers(shape);
  const filled = (grow ? withoutSmallHollows : withoutSmallRounds)(clean, t);
  // grown, the offset gets those wrong as often as it fails on them: filled first; shrunk, filled only once it failed
  const bases = grow || filled === clean ? [filled] : [clean, filled];
  try {
    for (const base of bases) {
      const out = offsetWays(base, d, round, either, slow);
      if (out === 'slow') throw new Error(`it cannot ${verb} by ${t} mm: ${why(base) ?? 'the offset alone took too long to try further ways'}`);
      if (out) return out;
    }
    throw new Error(`it cannot ${verb} by ${t} mm: ${why(filled) ?? (grow ? 'try less (corners may meet)' : 'try less')}`);
  } finally {
    for (const b of new Set([clean, filled])) if (b !== shape) b.delete();
  }
}

/** The offset ways of `offsetSolid` on `base`, the first that counts; 'slow': the first took over `slow` ms. */
function offsetWays(base: Shape3D, d: number, round: boolean, either: boolean, slow: number): Shape3D | null | 'slow' {
  const [t, grow] = [Math.abs(d), d > 0];
  const before = measureVolume(base);
  const near = nearOf(base);
  const slack = MARGIN + 2 * near;
  const [lo, hi] = meshBox(base, near);
  // `inset`: how far within the body's box a shrunk one lies
  const counts = (got: Shape3D | null, inset = t) => {
    // shrunk, OpenCascade hands back some inside out
    const out = got && !grow && measureVolume(got) < 0 ? rightWayOut(got) : got;
    const [a, b] = out ? meshBox(out, near) : [[], []];
    const v = out ? measureVolume(out) : 0;
    const ok = grow
      ? v > before && [0, 1, 2].every((k) => a[k] < lo[k] - t + slack && b[k] > hi[k] + t - slack)
      : v > 1e-9 && v < before && [0, 1, 2].every((k) => a[k] > lo[k] + inset - slack && b[k] < hi[k] - inset + slack);
    if (ok) return out;
    out?.delete();
    return null;
  };
  // the other edges too when they may: asked so, or the same here (no ridges to grow, no grooves to shrink)
  const other = either || smooth(base, grow);
  const start = performance.now();
  const first = counts(offset(base, d, false, round)) ?? (other ? counts(offset(base, d, false, !round)) : null);
  if (first) return first;
  if (performance.now() - start > slow) return 'slow';
  return (
    (grow || round || other ? counts(offset(base, d, true, grow ? round : true)) : null) ??
    // exact as made, but the mesh box of its pipe faces can reach past the shrunk box: only within the body's then
    (round || other ? counts(sound(attempt(() => withRolled(base, t, grow, [], (band) => combined(base, band, grow ? 'union' : 'subtract')))), 0) : null)
  );
}

/** Why an offset of `shape` may fail: its narrowest face if a sliver (`width` mm or less across, area over half its rim). */
function why(shape: Shape3D, width = 0.01): string | null {
  const thin = shape.faces
    .map((f) => ({ f, across: (2 * measureArea(f)) / f.edges.reduce((n, e) => n + e.length, 0) }))
    .sort((a, b) => a.across - b.across)[0];
  if (!thin || thin.across > width) return null;
  const at = thin.f.center.toTuple().map((v) => +v.toFixed(2)).join(', ');
  const across = thin.across < 1e-6 ? 'under 0.000001' : `only ${+thin.across.toPrecision(2)}`;
  return `a sliver face ${across} mm across near ${at} (two faces almost meeting) is in the way`;
}

/**
 * `shape` with its faces under `width` mm across (two faces a hair apart: an earlier boolean's float noise) left out
 * and the gap sewn shut, when that is a sound solid of the same volume; else `shape` itself.
 */
function withoutSlivers(shape: Shape3D, width = 1e-4): Shape3D {
  const across = (f: BRepFace) => (2 * measureArea(f)) / f.edges.reduce((n, e) => n + e.length, 0);
  const faces = shape.faces;
  const keep = faces.filter((f) => across(f) > width);
  if (keep.length === faces.length) return shape;
  const oc = getOC();
  const sew = new oc.BRepBuilderAPI_Sewing(10 * width, true, true, true, false);
  try {
    for (const f of keep) sew.Add(f.wrapped);
    sew.Perform(new oc.Message_ProgressRange());
    const sewn = sew.SewedShape();
    const closed = sewn.ShapeType() === oc.TopAbs_ShapeEnum.TopAbs_SHELL && !sew.NbFreeEdges();
    const solid = closed ? sound(solidOf(sewn)) : null;
    sewn.delete();
    if (solid && Math.abs(measureVolume(solid) - measureVolume(shape)) < 1e-6 * Math.abs(measureVolume(shape))) return solid;
    solid?.delete();
    return shape;
  } catch {
    return shape;
  } finally {
    sew.delete();
  }
}

/** A solid hollow inside offset by `d` (OpenCascade's offset fails on that): its `outer` skin, less each of its `hollows` offset by -`d` (one grown shut left out). */
function offsetHollow(outer: Shape3D, hollows: Shape3D[], d: number, round: boolean, either: boolean): Shape3D {
  let out = offsetSolid(outer, d, round, either);
  for (const h of hollows) {
    if (d >= halfThinnest(h)) continue; // it closes
    const cavity = attempt(() => offsetSolid(h, -d, round, either));
    if (!cavity) throw (out.delete(), new Error('a cavity cannot be offset'));
    const next = combined(out, cavity, 'subtract');
    out.delete();
    cavity.delete();
    out = next;
  }
  return out;
}

/** `solid`'s skins (its outside first, then its cavities' walls), each made a solid of its own. */
function skins(solid: Shape3D): Shape3D[] {
  const oc = getOC();
  const out: Shape3D[] = [];
  const explorer = new oc.TopExp_Explorer(solid.wrapped, oc.TopAbs_ShapeEnum.TopAbs_SHELL, oc.TopAbs_ShapeEnum.TopAbs_SHAPE);
  for (; explorer.More(); explorer.Next()) {
    const raw = explorer.Current();
    out.push(solidOf(raw));
    raw.delete();
  }
  explorer.delete();
  return out.sort((a, b) => Math.abs(measureVolume(b)) - Math.abs(measureVolume(a)));
}

/** `shape` offset by `d` (below 0: inwards), `all` faces intersected against each other (else adjacent ones), edges `round` (else sharp); null: OpenCascade failed or handed back something unsound. */
function offset(shape: Shape3D, d: number, all: boolean, round: boolean): Shape3D | null {
  const oc = getOC();
  const maker = new oc.BRepOffsetAPI_MakeOffsetShape();
  const progress = new oc.Message_ProgressRange();
  try {
    maker.PerformByJoin(shape.wrapped, d, 1e-6, oc.BRepOffset_Mode.BRepOffset_Skin, all, false, round ? oc.GeomAbs_JoinType.GeomAbs_Arc : oc.GeomAbs_JoinType.GeomAbs_Intersection, false, progress);
    const raw = maker.Shape();
    // a closed shell now and then instead of a solid: the solid it bounds
    if (raw.ShapeType() !== oc.TopAbs_ShapeEnum.TopAbs_SHELL) return sound(owned(raw));
    const solid = solidOf(raw);
    raw.delete();
    return sound(solid);
  } catch {
    return null;
  } finally {
    maker.delete();
    progress.delete();
  }
}

/** The solid closed shell `shell` bounds, the right way out (`shell` itself is left as it is: it can be another body's). */
function solidOf(shell: TopoDS_Shape): Shape3D {
  const make = new (getOC().BRepBuilderAPI_MakeSolid)(getOC().TopoDS.Shell(shell));
  try {
    const solid = owned(make.Solid());
    return measureVolume(solid) < 0 ? rightWayOut(solid) : solid;
  } finally {
    make.delete();
  }
}

/** `solid` (let go of) turned round: an inside-out one right way out. */
function rightWayOut(solid: Shape3D): Shape3D {
  const out = owned(solid.wrapped.Reversed());
  solid.delete();
  return out;
}

/** `shape` if it is solids only and OpenCascade finds it sound, else null (and `shape` let go of). */
function sound(shape: Shape3D | null): Shape3D | null {
  if (shape && isSolid(shape) && valid(shape)) return shape;
  shape?.delete();
  return null;
}

/**
 * `shape` without its holes, dents and concave rounds of radius `by` or less (see `hollowFill`). Grown by `by` they fill
 * up anyway, so the grown shape stays the same, but OpenCascade's offset fails on them or gets them wrong. A round cut
 * back can leave another (a torus corner leaves the round it turned along, down to the floor): so again, at most 3
 * times. `shape` itself when it has none.
 */
function withoutSmallHollows(shape: Shape3D, by: number): Shape3D {
  let out = shape;
  for (let pass = 0; pass < 3; pass++) {
    const fills = out.faces.flatMap((f) => hollowFill(out, f, by) ?? []);
    if (!fills.length) break;
    for (const { solid, add } of fills) {
      const next = add ? out.fuse(solid) : out.cut(solid);
      solid.delete();
      if (out !== shape) out.delete();
      out = next;
    }
  }
  if (out === shape) return out;
  // a boolean hands back a compound; the offset needs the solid itself
  const solids = solidsOf(out);
  if (solids.length !== 1) return (solids.forEach((s) => s.delete()), out);
  out.delete();
  return solids[0];
}

/**
 * What takes `shape`'s face `f` away when it is a hollow `by` or less in radius (its outward normal pointing to its
 * centre): a hole (a cylinder half way round or more) or a dent (closed by one flat rim) filled (`add`); a round in a
 * corner cut back to the corner, what lies between them, on its side of its flat neighbours: a cylinder's corner where
 * its sides' tangents meet, a torus's where its tube's do (turned round its axis), a sphere's or other round's where the
 * planes touching it at its corners meet. Null: not such a hollow.
 */
function hollowFill(shape: Shape3D, f: BRepFace, by: number): { solid: Shape3D; add: boolean } | null {
  const type = f.geomType;
  if (type === 'PLANE' || type === 'CONE') return null;
  const oc = getOC();
  const surface = new oc.BRepAdaptor_Surface(f.wrapped, false);
  const { uMin, uMax, vMin, vMax } = f.UVBounds;
  const [u, v] = [(uMin + uMax) / 2, (vMin + vMax) / 2];
  const vec = (p: { X(): number; Y(): number; Z(): number }) => new Vector([p.X(), p.Y(), p.Z()]);
  const cut = (solid: Shape3D) => ({ solid: withinFlatNeighbours(shape, f, solid), add: false });
  try {
    if (type === 'CYLINDRE') {
      const cyl = surface.Cylinder();
      const r = cyl.Radius();
      const ax = cyl.Position();
      const [o, d, x, y] = [ax.Location(), ax.Direction(), ax.XDirection(), ax.YDirection()].map(vec);
      const at = (a: number, b: number) => o.add(x.multiply(r * Math.cos(a))).add(y.multiply(r * Math.sin(a))).add(d.multiply(b));
      const mid = at(u, v);
      if (r > by + 1e-9 || f.normalAt(mid).dot(o.add(d.multiply(v)).sub(mid)) <= 0) return null;
      const base = o.add(d.multiply(vMin));
      const rod = makeCylinder(r, vMax - vMin, base.toTuple(), d.toTuple()) as Shape3D;
      const span = uMax - uMin;
      if (span >= Math.PI - 1e-6) return { solid: rod, add: true }; // a hole or a slot's end
      const corner = base.add(x.multiply(Math.cos(u)).add(y.multiply(Math.sin(u))).multiply(r / Math.cos(span / 2)));
      const wedge = basicFaceExtrusion(makePolygon([corner.toTuple(), at(uMin, vMin).toTuple(), base.toTuple(), at(uMax, vMin).toTuple()]), d.multiply(vMax - vMin)) as Shape3D;
      const between = wedge.cut(rod);
      [wedge, rod].forEach((s) => s.delete());
      return cut(between);
    }
    if (type === 'TORUS') {
      // its tube (u turns round the axis, v round the tube) and axis from circles through its points: the bindings
      // cannot hand out a torus
      const at = (a: number, b: number) => {
        const p = surface.Value(a, b);
        const out = vec(p);
        p.delete();
        return out;
      };
      const tube = (a: number) => circleThrough(at(a, vMin), at(a, v), at(a, vMax));
      const { c, r } = tube(u);
      const axis = circleThrough(...[0, 1, 2].map((k) => tube(uMin + ((uMax - uMin) * k) / 3).c) as [Vector, Vector, Vector]);
      const [mid, span] = [at(u, v), vMax - vMin];
      // concave across its tube, which turns less than half way (a groove's is left)
      if (r > by + 1e-9 || span >= Math.PI - 1e-6 || f.normalAt(mid).dot(c.sub(mid)) <= 0) return null;
      // the tube's corner, turned round the axis; only behind the face itself
      const kite = [c, at(u, vMin), c.add(mid.sub(c).normalized().multiply(r / Math.cos(span / 2))), at(u, vMax)];
      const out = c.sub(axis.c).sub(axis.n.multiply(c.sub(axis.c).dot(axis.n))).normalized();
      if (kite.some((p) => p.sub(axis.c).dot(out) <= 1e-9)) return null;
      const ring = revolution(makePolygon(kite.map((p) => p.toTuple())), axis.c.toTuple(), axis.n.toTuple()) as Shape3D;
      const behind = thick(f, -r * (1 / Math.cos(span / 2) - 1) * 1.01 - 1e-6);
      const between = ring.intersect(behind);
      [ring, behind].forEach((s) => s.delete());
      return cut(between);
    }
    // a sphere or other round: its centre and radius, or how it bends at its middle
    const mid = f.pointOnSurface(0.5, 0.5);
    const n = f.normalAt(mid).normalized();
    let r: number | null;
    if (type === 'SPHERE') {
      const sph = surface.Sphere();
      r = n.dot(vec(sph.Location()).sub(mid)) > 0 ? sph.Radius() : null;
    } else r = bentIn(f, mid, n);
    if (r === null || r > by + 1e-9) return null;
    const lid = f.wires.length === 1 ? flatLid(f) : null;
    if (lid) return { solid: makeSolid([f, lid]) as unknown as Shape3D, add: true }; // a dent
    // the planes touching it at its corners, on its side
    const b = shape.boundingBox;
    const far = 2 * Math.hypot(b.width, b.height, b.depth) + 10;
    const corners: Vector[] = [];
    for (const e of f.edges) for (const p of [e.startPoint, e.endPoint]) if (!corners.some((q) => q.sub(p).Length < 1e-6)) corners.push(p);
    const planes = corners.map((p) => [p, f.normalAt(p).normalized()] as const).filter(([p, m], i, all) => all.findIndex(([q, k]) => k.dot(m) > 1 - 1e-9 && Math.abs(q.sub(p).dot(m)) < 1e-6) === i);
    if (planes.length < 2) return null;
    let between = thick(f, -2 * r);
    for (const [p, m] of planes) {
      const side = sideOf(p, m, far);
      const next = between.intersect(side);
      [side, between].forEach((s) => s.delete());
      between = next;
    }
    return cut(between);
  } finally {
    surface.delete();
  }
}

/** The smallest radius `f` bends in with at `mid` (its outward normal `n` turning towards it), along u or v; null: none. */
function bentIn(f: BRepFace, mid: Vector, n: Vector, h = 1e-3): number | null {
  const radii = [[0.5 + h, 0.5], [0.5, 0.5 + h]].map(([a, b]) => {
    const p = f.pointOnSurface(a, b);
    const [dp, dn] = [p.sub(mid), f.normalAt(p).normalized().sub(n)];
    return dp.dot(dn) < 0 ? dp.Length / Math.max(dn.Length, 1e-12) : Infinity;
  });
  const r = Math.min(...radii);
  return r < Infinity ? r : null;
}

/** The flat face `f`'s rim closes (its edges but seams), if it is closed and flat. */
function flatLid(f: BRepFace): BRepFace | null {
  const oc = getOC();
  let rim;
  try {
    rim = assembleWire(f.edges.filter((e) => !oc.BRep_Tool.IsClosed(e.wrapped, f.wrapped) && !oc.BRep_Tool.Degenerated(e.wrapped)));
  } catch {
    return null; // not one closed rim
  }
  const maker = new oc.BRepBuilderAPI_MakeFace(rim.wrapped, true);
  try {
    return maker.IsDone() ? owned<BRepFace>(maker.Face()) : null;
  } finally {
    maker.delete();
    rim.delete();
  }
}

/** The circle through three points: its centre, the normal of its plane and its radius. */
function circleThrough(p: Vector, q: Vector, s: Vector): { c: Vector; n: Vector; r: number } {
  const [a, b] = [p.sub(s), q.sub(s)];
  const n = a.cross(b);
  const c = s.add(b.multiply(a.dot(a)).sub(a.multiply(b.dot(b))).cross(n).multiply(1 / (2 * n.dot(n))));
  return { c, n: n.normalized(), r: c.sub(p).Length };
}

/** A box `far` big on the side of the plane through `c` that `m` points to. */
function sideOf(c: Vector, m: Vector, far: number): Shape3D {
  const x = Math.abs(m.z) < 0.9 ? new Vector([0, 0, 1]).cross(m).normalized() : new Vector([1, 0, 0]).cross(m).normalized();
  return drawRectangle(2 * far, 2 * far).sketchOnPlane(new Plane(c.toTuple(), x.toTuple(), m.toTuple())).extrude(far) as Shape3D;
}

/** `solid` (used up) on the side of each flat neighbour of `shape`'s face `f` (across an edge) that `f` lies on. */
function withinFlatNeighbours(shape: Shape3D, f: BRepFace, solid: Shape3D): Shape3D {
  const b = shape.boundingBox;
  const far = 2 * Math.hypot(b.width, b.height, b.depth) + 10;
  const mid = f.pointOnSurface(0.5, 0.5);
  let out = solid;
  for (const g of shape.faces) {
    if (g.geomType !== 'PLANE' || !g.edges.some((e) => f.edges.some((h) => h.isSame(e)))) continue;
    const c = g.center;
    const n = g.normalAt(c).normalized();
    const side = sideOf(c, mid.sub(c).dot(n) < 0 ? n.multiply(-1) : n, far);
    const next = out.intersect(side);
    side.delete();
    out.delete();
    out = next;
  }
  return out;
}

/**
 * `shape` with its convex rounds (cylinders) of radius `by` or less filled out to their corner: shrunk by `by` they
 * vanish anyway, so the inside stays the same, but OpenCascade's offset fails on them. Only rounds ending square to
 * their axis (else the corner would stick out). `shape` itself when it has none.
 */
function withoutSmallRounds(shape: Shape3D, by: number): Shape3D {
  let out = shape;
  for (const f of shape.faces) {
    if (f.geomType !== 'CYLINDRE' || f.edges.some((e) => e.geomType !== 'LINE' && e.geomType !== 'CIRCLE')) continue;
    const fill = attempt(() => roundFill(f, by));
    if (!fill) continue;
    const next = combined(out, fill, 'union');
    fill.delete();
    if (out !== shape) out.delete();
    out = next;
  }
  if (out === shape) return out;
  const solids = solidsOf(out);
  if (solids.length !== 1) return (solids.forEach((s) => s.delete()), out);
  out.delete();
  return solids[0];
}

/** What lies between convex cylinder face `f` (radius `by` or less, less than half round) and its corner, where its sides' tangents meet. */
function roundFill(f: BRepFace, by: number): Shape3D | null {
  const surface = new (getOC().BRepAdaptor_Surface)(f.wrapped, false);
  const cyl = surface.Cylinder();
  const r = cyl.Radius();
  const ax = cyl.Position();
  const [o, d, x, y] = [ax.Location(), ax.Direction(), ax.XDirection(), ax.YDirection()].map((p) => new Vector([p.X(), p.Y(), p.Z()]));
  [cyl, ax, surface].forEach((h) => h.delete());
  const { uMin, uMax, vMin, vMax } = f.UVBounds;
  const at = (u: number, v: number) => o.add(x.multiply(r * Math.cos(u))).add(y.multiply(r * Math.sin(u))).add(d.multiply(v));
  const mid = at((uMin + uMax) / 2, (vMin + vMax) / 2);
  // convex: its outward normal points away from the axis
  const span = uMax - uMin;
  if (r > by + 1e-9 || span >= Math.PI - 1e-6 || f.normalAt(mid).dot(o.add(d.multiply((vMin + vMax) / 2)).sub(mid)) >= 0) return null;
  const base = o.add(d.multiply(vMin));
  const rod = makeCylinder(r, vMax - vMin, base.toTuple(), d.toTuple()) as Shape3D;
  const u = (uMin + uMax) / 2;
  const corner = base.add(x.multiply(Math.cos(u)).add(y.multiply(Math.sin(u))).multiply(r / Math.cos(span / 2)));
  const wedge = basicFaceExtrusion(makePolygon([corner.toTuple(), at(uMin, vMin).toTuple(), base.toTuple(), at(uMax, vMin).toTuple()]), d.multiply(vMax - vMin)) as Shape3D;
  try {
    return wedge.cut(rod);
  } finally {
    wedge.delete();
    rod.delete();
  }
}

/**
 * What a ball `t` in radius sweeps rolled over the faces of `solid` (`skip` left out) on one side (`outside`, else
 * inside), as solids to fuse, all exact: each face thickened, a tube along each edge where faces meet at an angle
 * towards that side (a ridge outside, a groove inside), a ball at those edges' ends. A round face more curved than `t`
 * is thickened halfway to its axis (beyond, its own sides reach); inside, a fillet not at all (the faces it rounds off
 * reach all it would). Null: a face that cannot be thickened.
 */
function rolled(solid: Shape3D, t: number, outside: boolean, skip: BRepFace[] = []): Shape3D[] | null {
  const parts: Shape3D[] = [];
  const keep = (f: BRepFace) => !skip.some((g) => g.isSame(f));
  for (const f of solid.faces.filter(keep)) {
    let piece = thickened(f, t, outside);
    const r = piece ? Infinity : roundness(f);
    if (!piece && r < t) {
      // inside a fillet more curved than that the faces it rounds off reach all it would (thickened it breaks the fuse)
      const { uMin, uMax, vMin, vMax } = f.UVBounds;
      if (!outside && (f.geomType === 'CYLINDRE' ? uMax - uMin : f.geomType === 'TORUS' ? vMax - vMin : Infinity) < Math.PI) continue;
      piece = thickened(f, r / 2, outside);
    }
    if (!piece) {
      for (const p of parts) p.delete();
      return null;
    }
    parts.push(piece);
  }
  const ends: Vector[] = [];
  for (const { edge, faces } of edgeFaces(solid)) {
    if (!faces.some(keep)) continue;
    // the faces' own cover it where they meet smoothly, or bend away from the side it rolls on
    if (faces[1] && (tangent(edge, faces) || convex(edge, faces) !== outside)) continue;
    parts.push(tube(edge, t));
    for (const p of [edge.startPoint, edge.endPoint]) if (!ends.some((q) => q.sub(p).Length < 1e-7)) ends.push(p);
  }
  for (const p of ends) parts.push(makeSphere(t).translate(p.x, p.y, p.z));
  return parts;
}

/** Each edge of `solid` with the faces it bounds (a seam: its face twice), but those shrunk to a point (a sphere's pole). */
function edgeFaces(solid: Shape3D) {
  const byHash = new Map<number, { edge: Edge; faces: BRepFace[] }[]>();
  for (const f of solid.faces)
    for (const e of f.edges) {
      if (getOC().BRep_Tool.Degenerated(e.wrapped)) continue;
      const same = byHash.get(e.hashCode) ?? [];
      byHash.set(e.hashCode, same);
      const known = same.find((k) => k.edge.isSame(e));
      if (known) known.faces.push(f);
      // a seam is listed once among its face's edges
      else same.push({ edge: e, faces: getOC().BRep_Tool.IsClosed(e.wrapped, f.wrapped) ? [f, f] : [f] });
    }
  return [...byHash.values()].flat();
}

/** Whether the two faces at edge `e` meet smoothly (at its middle). */
function tangent(e: Edge, [a, b]: BRepFace[]) {
  const mid = e.pointAt(0.5);
  return !!b && a.normalAt(mid).normalized().dot(b.normalAt(mid).normalized()) > 1 - 1e-6; // not always unit long
}

/** Whether the two faces at edge `e` (as the first face holds it) meet at a ridge, not in a groove (at its middle). */
function convex(e: Edge, [a, b]: BRepFace[]) {
  const mid = e.pointAt(0.5);
  const along = e.tangentAt(0.5).multiply(e.wrapped.Orientation() === getOC().TopAbs_Orientation.TopAbs_REVERSED ? -1 : 1);
  // a face lies left of its edges, seen from outside
  return a.normalAt(mid).cross(along).dot(b.normalAt(mid)) < 0;
}

/** Whether `solid` has no ridges (`outside`, else no grooves): offset that way, sharp or round is the same. */
const smooth = (solid: Shape3D, outside: boolean) => edgeFaces(solid).every(({ edge, faces }) => !!faces[1] && (tangent(edge, faces) || convex(edge, faces) !== outside));

/** Face `f` thickened by `d` to one side (`outside`, else inside); null: not sound (a round face more curved than `d`). */
function thickened(f: BRepFace, d: number, outside: boolean): Shape3D | null {
  const maker = new (getOC().BRepOffsetAPI_MakeThickSolid)();
  try {
    // inwards along its normal; the face turned round for outwards
    const face = outside ? f.wrapped.Reversed() : f.wrapped;
    maker.MakeThickSolidBySimple(face, -d);
    if (outside) face.delete();
    const out = owned(maker.Shape());
    if (isSolid(out) && valid(out) && measureVolume(out) > 0) return out;
    out.delete();
  } catch {
    // not sound
  } finally {
    maker.delete();
  }
  return null;
}

/** The radius a round face bends at (a torus: its tube's); Infinity for other faces. */
function roundness(f: BRepFace) {
  if (f.geomType === 'TORUS') {
    // its tube's circle through three points across it (v runs round the tube)
    const [p, q, r] = [0, 0.5, 1].map((v) => f.pointOnSurface(0.5, v));
    const [a, b, c] = [q.sub(p), r.sub(p), r.sub(q)];
    return (a.Length * b.Length * c.Length) / (2 * a.cross(b).Length);
  }
  if (f.geomType !== 'CYLINDRE' && f.geomType !== 'SPHERE') return Infinity;
  const surface = new (getOC().BRepAdaptor_Surface)(f.wrapped, false);
  try {
    return f.geomType === 'CYLINDRE' ? surface.Cylinder().Radius() : surface.Sphere().Radius();
  } finally {
    surface.delete();
  }
}

/** A solid round bar `r` in radius along edge `e`, its ends flat. */
function tube(e: Edge, r: number): Shape3D {
  const [a, b] = [e.startPoint, e.endPoint];
  if (e.geomType === 'LINE') return makeCylinder(r, b.sub(a).Length, a.toTuple(), b.sub(a).normalized().toTuple()) as Shape3D;
  const spine = assembleWire([e]);
  const ring = makeFace(assembleWire([makeCircle(r, a.toTuple(), e.tangentAt(0).toTuple())]));
  const pipe = new (getOC().BRepOffsetAPI_MakePipe)(spine.wrapped, ring.wrapped);
  try {
    return owned(pipe.Shape());
  } finally {
    pipe.delete();
    spine.delete();
    ring.delete();
  }
}

/**
 * `make` given what a ball `t` in radius sweeps rolled over `solid`'s faces (see `rolled`), as one solid; null: no such
 * solid, or more than `most` parts or `free` free-form faces (their fuse then takes minutes and mostly fails).
 */
function withRolled(solid: Shape3D, t: number, outside: boolean, skip: BRepFace[], make: (band: Shape3D) => Shape3D, most = 60, free = 6): Shape3D | null {
  if (solid.faces.filter((f) => !['PLANE', 'CYLINDRE', 'CONE', 'SPHERE', 'TORUS'].includes(f.geomType)).length > free) return null;
  const parts = rolled(solid, t, outside, skip);
  if (!parts || parts.length > most) return parts?.forEach((p) => p.delete()), null;
  const band = fusedAll(parts);
  try {
    // the fuse can lose parts among many touching ones: then it is no bigger than its biggest part, or broken
    const sizes = parts.map((p) => measureVolume(p));
    const v = measureVolume(band);
    if (!isSolid(band) || !valid(band) || v < Math.max(...sizes) * (1 - 1e-6) || v > sizes.reduce((a, b) => a + b) * (1 + 1e-6)) return null;
    return make(band);
  } finally {
    band.delete();
    for (const p of parts) p.delete();
  }
}

/** What `make` hands back; null when it throws (OpenCascade fails by throwing too). */
function attempt(make: () => Shape3D | null): Shape3D | null {
  try {
    return make();
  } catch {
    return null;
  }
}

/** `shapes` fused in one go (OpenCascade's general fuse), faces lying in one surface merged. */
function fusedAll(shapes: Shape3D[]): Shape3D {
  const oc = getOC();
  const [args, tools] = [new oc.NCollection_List_TopoDS_Shape(), new oc.NCollection_List_TopoDS_Shape()];
  args.Append(shapes[0].wrapped);
  for (const s of shapes.slice(1)) tools.Append(s.wrapped);
  const fuse = new oc.BRepAlgoAPI_Fuse();
  const progress = new oc.Message_ProgressRange();
  try {
    fuse.SetArguments(args);
    fuse.SetTools(tools);
    fuse.Build(progress);
    if (!fuse.IsDone()) throw new Error('the fuse failed');
    fuse.SimplifyResult(true, true, MERGE.rad);
    return owned(fuse.Shape());
  } finally {
    fuse.delete();
    args.delete();
    tools.delete();
    progress.delete();
  }
}

/** `before`: the body's steps before the coat (a round coat failing on the whole body grows the parts it was joined from). */
function coat(shape: Shape3D | null, s: Of<'coat'>, before: BuildFeature[] = []): Shape3D {
  if (!shape) throw new Error('nothing to coat yet');
  if (s.thickness === 0) return shape.clone(); // while its faces are being picked
  positive(s.thickness, 'thickness');
  const round = s.corners === 'round';
  let out: Shape3D;
  try {
    out = offsetShape(shape, s.thickness, round);
  } catch (err) {
    const parts = round ? attempt(() => roundByParts(before, s.thickness)) : null;
    if (!parts) throw err;
    out = parts;
  }
  for (const { at, n } of s.exclude)
    for (const f of excludedAt(shape, at, n, s.thickness)) {
      const next = withoutGrownOf(out, f, s.thickness);
      out.delete();
      out = next;
    }
  if (s.exclude.length && !valid(out)) throw (out.delete(), new Error('the coat comes out broken with those faces left out: try Round, Sharp or other faces'));
  if (!s.skin) return out;
  const skin = out.cut(shape);
  out.delete();
  return skin;
}

const unbakedFinish = (s: BuildFeature): s is Of<'finish'> => s.type === 'finish' && s.enabled && !s.baked;

/** Whether `shape` is under 0.1 µm thick on average (float noise of a cut along a face), or empty. */
const thin = (shape: Shape3D) => !(2 * measureVolume(shape) > 1e-4 * measureArea(shape));

/**
 * The body `features` build (its steps before the coat) grown round by `t` as the parts it was joined from
 * (`joinedParts`), each grown alone, the coats joined: a ball rolled over a join is the join of the ball rolled over
 * each part, exactly (grown sharp it is not: a part's corner inside another would stick out). Its unbaked finishes ran
 * last, right before the coat, so they come last here. Null: no join to take apart.
 */
function roundByParts(features: BuildFeature[], t: number): Shape3D | null {
  // a finish before an earlier shell, coat or mirror ran before that
  if (features.some((s, n) => unbakedFinish(s) && features.slice(n + 1).some((f) => f.type === 'shell' || f.type === 'coat' || f.type === 'mirror' || f.type === 'scale'))) return null;
  const parts = joinedParts([...features.filter((s) => !unbakedFinish(s)), ...features.filter(unbakedFinish)]);
  if (!parts) return null;
  const coats: Shape3D[] = [];
  try {
    for (const [k, p] of [...parts.entries()].reverse()) if (thin(p)) parts.splice(k, 1), p.delete();
    if (parts.length < 2) return null;
    for (const p of parts) coats.push(offsetShape(p, t, true));
    // in one go; that can lose parts among many touching ones (no bigger than the biggest then), or come out empty:
    // then one by one
    const most = Math.max(...coats.map((c) => measureVolume(c))) * (1 - 1e-6);
    const whole = (out: Shape3D | null) => (out && measureVolume(out) >= most ? out : (out?.delete(), null));
    const once = whole(sound(fusedAll(coats)));
    if (once) return once;
    let out = coats[0].clone();
    try {
      for (const c of coats.slice(1)) {
        const next = combined(out, c, 'union');
        out.delete();
        out = next;
      }
    } catch (err) {
      out.delete();
      throw err;
    }
    return whole(sound(out));
  } finally {
    for (const s of [...parts, ...coats]) s.delete();
  }
}

/**
 * The solids `features` joined, each built alone, together making the body: the body before its last join and the
 * joined body, each taken apart the same way again, then all cut by the steps after that join (a cut, intersection,
 * split, mirror or scale of a join is the join of each part's; one taking off only a layer under 0.1 µm thick, float noise
 * along a face it just touches, is left out there). A finish on picked edges among those takes from each part what it
 * took from the joined body, and what it added is a part of its own (`finishChange`). Null: no join, another step
 * after it, or a finish by a rule or a modelled thread (they run last, on the joined body).
 */
function joinedParts(features: BuildFeature[]): Shape3D[] | null {
  const j = features.findLastIndex((s) => s.type === 'boolean' && s.op === 'union');
  const cuts = (s: BuildFeature) => (s.type === 'boolean' && s.op !== 'union') || s.type === 'split' || s.type === 'mirror' || s.type === 'scale' || ((s.type === 'extrude' || s.type === 'revolve') && s.mode === 'cut' && s.plane.kind !== 'cap');
  const picked = (s: BuildFeature) => s.type === 'finish' && (!s.enabled || typeof s.edges === 'object');
  if (j < 0 || !features.slice(j + 1).every((s) => cuts(s) || picked(s))) return null;
  if (features.some((s) => (unbakedFinish(s) && !picked(s)) || s.type === 'thread')) return null;
  const join = features[j] as Of<'boolean'>;
  let parts: Shape3D[] = [];
  try {
    if (j) parts = joinedParts(features.slice(0, j)) ?? [buildBody(features.slice(0, j))];
    const from = parts.length;
    parts.push(...(joinedParts(join.features) ?? [buildBody(join.features)]));
    for (let k = from; k < parts.length; k++) {
      if (join.grow) {
        const grown = offsetShape(parts[k], join.grow, true);
        parts[k].delete();
        parts[k] = grown;
      }
      parts[k] = placeShape(parts[k], join.place);
    }
    for (const [n, s] of features.entries()) {
      if (n <= j || (s.type === 'finish' && !s.enabled)) continue;
      if (s.type === 'finish') {
        const change = finishChange(features.slice(0, n), s);
        if (!change) throw new Error('its change is not found');
        const old = parts.length;
        parts.push(change.added);
        try {
          for (let k = 0; k < old; k++) {
            const next = combined(parts[k], change.away, 'subtract');
            parts[k].delete();
            parts[k] = next;
          }
        } finally {
          change.away.delete();
        }
        continue;
      }
      const frame = s.type === 'extrude' || s.type === 'revolve' ? frames([s]).get(s.id) : undefined;
      for (const [k, p] of parts.entries()) {
        const next =
          s.type === 'boolean' ? boolean(p, s)
          : s.type === 'split' ? (attempt(() => split(p, s)) ?? (makeCompound([]) as unknown as Shape3D)) // nothing kept
          : s.type === 'mirror' || s.type === 'scale' ? carried(p.clone(), s)
          : s.type === 'extrude' ? extrude(p, s, frame, [])
          : revolve(p, s as Of<'revolve'>, frame);
        // what it took off when that is next to nothing, worked out the other way round (a cut of two alike solids fails)
        const rest =
          Math.abs(measureVolume(p) - measureVolume(next)) >= 1e-5 * measureVolume(p) ? null
          : s.type === 'split' ? attempt(() => split(p, { ...s, side: s.side === 1 ? -1 : 1 }))
          : s.type === 'boolean' && !s.sweep ? attempt(() => boolean(p, { ...s, op: s.op === 'subtract' ? 'intersect' : 'subtract' }))
          : null;
        if (rest && thin(rest)) next.delete();
        else (parts[k] = next), p.delete();
        rest?.delete();
      }
    }
    return parts;
  } catch {
    for (const p of parts) p.delete();
    return null;
  }
}

/**
 * What finish `f` (on picked edges) took from (`away`) and added to the body `before` builds, each looked for within a
 * box round its edges: booleans of the two whole bodies, alike all over, fail. Null when those do not make up the whole
 * change in volume.
 */
function finishChange(before: BuildFeature[], f: Of<'finish'>): { away: Shape3D; added: Shape3D } | null {
  const boxes = (f.edges as Exclude<EdgeRule, string>).pts.map((pts) => {
    const m = 2 * f.size + 1;
    const [lo, hi] = [Math.min, Math.max].map((most, side) => [0, 1, 2].map((k) => most(...pts.map((p) => p[k])) + (side ? m : -m)) as V3);
    return makeBox(lo, hi) as Shape3D;
  });
  const near = boxes.length > 1 ? fusedAll(boxes) : boxes[0].clone();
  const [was, now] = [buildBody(before), buildBody([...before, f])];
  const [wasNear, nowNear] = [combined(was, near, 'intersect'), combined(now, near, 'intersect')];
  const [away, added] = [combined(wasNear, nowNear, 'subtract'), combined(nowNear, wasNear, 'subtract')];
  try {
    if (Math.abs(measureVolume(was) - measureVolume(away) + measureVolume(added) - measureVolume(now)) <= 1e-6 * measureVolume(now)) return { away, added };
    away.delete();
    added.delete();
    return null;
  } finally {
    for (const s of [...boxes, near, was, now, wasNear, nowNear]) s.delete();
  }
}

/**
 * The faces of `shape` left out by a click at `p` (on a face or `t` out from it, facing `n`): the flat face facing that
 * way, else the curved face there with those of its kind running on smoothly (a round side's halves).
 */
function excludedAt(shape: Shape3D, p: V3, n: V3, t: number): BRepFace[] {
  const flat = shape.faces.find((f) => {
    if (f.geomType !== 'PLANE') return false;
    const c = f.center;
    const m = f.normalAt(c);
    const off = (p[0] - c.x) * m.x + (p[1] - c.y) * m.y + (p[2] - c.z) * m.z;
    const [[x0, y0, z0], [x1, y1, z1]] = f.boundingBox.bounds;
    const reach = t + 1e-3;
    const over = p[0] > x0 - reach && p[0] < x1 + reach && p[1] > y0 - reach && p[1] < y1 + reach && p[2] > z0 - reach && p[2] < z1 + reach;
    return m.x * n[0] + m.y * n[1] + m.z * n[2] > 0.999 && (Math.abs(off) < 1e-3 || Math.abs(off - t) < 1e-3) && over;
  });
  if (flat) return [flat];
  const round = curvedAt(shape, p, t);
  if (!round) throw new Error('no face of the body there: click it again to take it back');
  return smoothKin(shape, round);
}

/**
 * `grown` (a body grown by `t`) less exactly what grew out of its `face`: the layer `t` thick over the face's surface
 * (run on as far as it goes) is cut apart along the surfaces of the grown faces beside the face's own grown faces, run
 * on too, and the parts under those own faces go. So the coat of a face rising beside it stays, down to its surface,
 * and what grew past its edges goes, flush with it. `grown` as it was when nothing of it is left there.
 */
function withoutGrownOf(grown: Shape3D, face: BRepFace, t: number): Shape3D {
  const oc = getOC();
  const b = grown.boundingBox;
  const far = Math.hypot(b.width, b.height, b.depth) + 10;
  // its own grown faces: where its points land moved `t` out
  const steps = [0.1, 0.3, 0.5, 0.7, 0.9];
  const landed = steps.flatMap((u) => steps.map((v) => face.pointOnSurface(u, v))).filter((q) => gap(q, face) < 1e-7).map((q) => q.add(face.normalAt(q).normalized().multiply(t)));
  const own = grown.faces.filter((g) => {
    const [lo, hi] = g.boundingBox.bounds;
    return landed.some((q) => q.toTuple().every((x, i) => x > lo[i] - 1e-6 && x < hi[i] + 1e-6) && gap(q, g) < 1e-6);
  });
  if (!own.length) return grown.clone();
  const beside = grown.faces.filter((g) => !own.some((o) => o.isSame(g)) && g.edges.some((e) => own.some((o) => o.edges.some((h) => h.isSame(e)))));
  const layer = grownOver(face, t + 0.01, far);
  const over = grown.intersect(layer);
  layer.delete();
  const [args, tools] = [new oc.NCollection_List_TopoDS_Shape(), new oc.NCollection_List_TopoDS_Shape()];
  args.Append(over.wrapped);
  const blades = beside.map((g) => extended(g, far));
  for (const g of blades) tools.Append(g.wrapped);
  const splitter = new oc.BRepAlgoAPI_Splitter();
  splitter.SetArguments(args);
  splitter.SetTools(tools);
  splitter.Build();
  const parts = splitter.HasErrors() ? [] : owned(splitter.Shape()).solids;
  [splitter, args, tools, over, ...blades].forEach((x) => x.delete());
  if (!parts.length) throw new Error('this face cannot be excluded');
  // under its own grown faces: the parts reaching into those faces thickened half a thickness either way
  const skins = own.flatMap((o) => [thick(o, t / 2), thick(o, -t / 2)]);
  const meets = (p: Shape3D, s: Shape3D) => {
    const both = p.intersect(s);
    const v = Math.abs(measureVolume(both));
    both.delete();
    return v > 1e-9;
  };
  const under = parts.filter((p) => skins.some((s) => meets(p, s)));
  try {
    return under.length ? grown.cut(makeCompound(under) as unknown as Shape3D) : grown.clone();
  } finally {
    [...parts, ...skins].forEach((x) => x.delete());
  }
}

/** The distance between point `p` and `shape`. */
function gap(p: Vector | V3, shape: { wrapped: TopoDS_Shape }): number {
  const oc = getOC();
  const point = makeVertex(p instanceof Vector ? p.toTuple() : p);
  const tool = new oc.BRepExtrema_DistShapeShape();
  tool.LoadS1(point.wrapped);
  tool.LoadS2(shape.wrapped);
  tool.Perform();
  const d = tool.IsDone() ? tool.Value() : Infinity;
  tool.delete();
  point.delete();
  return d;
}

/** The distance between point `p` and `shape`, and the nearest point on it. */
function nearest(p: Vector, shape: { wrapped: TopoDS_Shape }): [number, Vector] {
  const oc = getOC();
  const point = makeVertex(p.toTuple());
  const tool = new oc.BRepExtrema_DistShapeShape();
  tool.LoadS1(point.wrapped);
  tool.LoadS2(shape.wrapped);
  tool.Perform();
  try {
    if (!tool.IsDone() || tool.NbSolution() < 1) return [Infinity, p];
    const q = tool.PointOnShape2(1);
    const at = new Vector([q.X(), q.Y(), q.Z()]);
    q.delete();
    return [tool.Value(), at];
  } finally {
    tool.delete();
    point.delete();
  }
}

/** The curved face of `shape` with point `p` on it or `t` out from it (the nearest), if any. */
function curvedAt(shape: Shape3D, p: V3, t: number): BRepFace | undefined {
  const far = (f: BRepFace) => {
    const d = gap(p, f);
    return Math.min(d, Math.abs(d - t));
  };
  const near = shape.faces.filter((f) => f.geomType !== 'PLANE').map((f) => [f, far(f)] as const).filter(([, d]) => d < 1e-3).sort((a, b) => a[1] - b[1]);
  return near[0]?.[0];
}

/** `face` and the faces of its kind running on from it smoothly, across shared edges (a round side split in halves). */
function smoothKin(shape: Shape3D, face: BRepFace): BRepFace[] {
  const out = [face];
  const others = shape.faces.filter((f) => f.geomType === face.geomType && !f.isSame(face));
  for (let i = 0; i < out.length; i++)
    for (const e of out[i].edges) {
      const at = e.pointAt(0.5);
      const n = out[i].normalAt(at).normalized();
      const next = others.find((f) => !out.some((g) => g.isSame(f)) && f.edges.some((g) => g.isSame(e)) && f.normalAt(at).normalized().dot(n) > 0.999);
      if (next) out.push(next);
    }
  return out;
}

/** `face`'s surface over the face's parameter box `margin` wider all round (as far as the surface goes; a closed one once round). */
function extended(face: BRepFace, margin: number): BRepFace {
  const oc = getOC();
  const surface = oc.BRep_Tool.Surface(face.wrapped);
  const { uMin, uMax, vMin, vMax } = face.UVBounds;
  const [u, v] = [(uMin + uMax) / 2, (vMin + vMax) / 2];
  const at = (a: number, b: number): V3 => {
    const q = surface.Value(a, b);
    const out: V3 = [q.X(), q.Y(), q.Z()];
    q.delete();
    return out;
  };
  // `margin` in parameters: over how fast the surface runs at the face's middle
  const step = (du: number, dv: number) => margin / Math.max(1e-9, Math.hypot(...sub(at(u + du, v + dv), at(u, v))) / (du + dv));
  const h = 1e-4;
  const { U1, U2, V1, V2 } = surface.Bounds(0, 0, 0, 0);
  const widen = (lo: number, hi: number, d: number, min: number, max: number, period: number | null) =>
    period ? (hi - lo + 2 * d >= period ? [lo, lo + period] : [lo - d, hi + d]) : [Math.max(min, lo - d), Math.min(max, hi + d)];
  const [u0, u1] = widen(uMin, uMax, step(h, 0), U1, U2, surface.IsUPeriodic() ? surface.UPeriod() : null);
  const [v0, v1] = widen(vMin, vMax, step(0, h), V1, V2, surface.IsVPeriodic() ? surface.VPeriod() : null);
  const maker = new oc.BRepBuilderAPI_MakeFace(surface, u0, u1, v0, v1, 1e-6);
  try {
    if (!maker.IsDone()) throw new Error('this face cannot be excluded');
    return owned<BRepFace>(maker.Face());
  } finally {
    maker.delete();
    surface.delete();
  }
}

/** What grows `t` out of `face`, its surface run on `margin` past it (see `extended`): that thickened the way the face looks. */
function grownOver(face: BRepFace, t: number, margin: number): Shape3D {
  const patch = extended(face, margin);
  // the patch may look the other way
  const mid = face.pointOnSurface(0.5, 0.5);
  const out = thick(patch, patch.normalAt(mid).dot(face.normalAt(mid)) > 0 ? t : -t);
  patch.delete();
  return out;
}

/** `face` thickened by `t` along its normal (negative: against it), not inside out. */
function thick(face: BRepFace, t: number): Shape3D {
  const maker = new (getOC().BRepOffsetAPI_MakeThickSolid)();
  try {
    maker.MakeThickSolidBySimple(face.wrapped, t);
    if (!maker.IsDone()) throw new Error('this face cannot be excluded');
    const solid = owned(maker.Shape());
    if (measureVolume(solid) >= 0) return solid;
    // inside out when offset against the face's own way
    const flipped = owned(solid.wrapped.Reversed());
    solid.delete();
    return flipped;
  } finally {
    maker.delete();
  }
}

/**
 * Cosmetic threads drawn as a drawing shows them: at their other Ø (a hole's major, a shaft's minor), a circle at
 * each end and four lines along; segment pairs in body coordinates.
 */
export function cosmeticOf(features: BuildFeature[], steps = 48): Float32Array {
  const out: number[] = [];
  for (const s of features) {
    if (s.type !== 'thread' || s.modeled) continue;
    const r = s.inside ? s.d / 2 : s.d / 2 - 0.625 * 0.8660254 * s.pitch;
    const n = norm(s.dir);
    const x = norm(cross(Math.abs(n[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0], n));
    const y = cross(n, x);
    const at = (a: number, h: number) => add(add(s.at, scale(n, h)), add(scale(x, r * Math.cos(a)), scale(y, r * Math.sin(a))));
    for (const h of [0, s.length]) for (let k = 0; k < steps; k++) out.push(...at((2 * Math.PI * k) / steps, h), ...at((2 * Math.PI * (k + 1)) / steps, h));
    for (let k = 0; k < 4; k++) out.push(...at((k * Math.PI) / 2, 0), ...at((k * Math.PI) / 2, s.length));
  }
  return new Float32Array(out);
}

/**
 * A thread cut into the round surface with the ISO basic profile (ISO 68-1; Unified threads share it): 60° flanks, a
 * groove P/4 wide at the minor diameter (a shaft's root) or P/8 at the major one (a hole's), 5/8 H deep (H = 0.866 P),
 * opening just past the surface. It runs along a helix one pitch past both ends, built from flat faces, `steps` per turn
 * (OpenCascade's booleans with swept helical surfaces fail now and then), along Z, then turned and moved onto the axis.
 */
/** Flat steps per turn for a thread of radius `r` (mm): its facets at most 0.02 mm off round, 12 to 36. */
const threadSteps = (r: number) => Math.min(36, Math.max(12, Math.ceil(Math.PI * Math.sqrt(r / 0.04))));

/** `shape` with thread `s`; a groove that fails is left out (the hole or shaft only fitted), told to `failed`. */
function thread(shape: Shape3D | null, s: Of<'thread'>, failed: (error: string) => void, steps = threadSteps(s.d / 2)): Shape3D {
  if (!shape) throw new Error('nothing to thread yet');
  if (!(s.pitch > 0) || !(s.length > 0) || !(s.d > 0)) throw new Error('diameter, pitch and length must be greater than 0');
  const fit = fitted(shape, s);
  if (!s.modeled) return fit; // drawn only (`cosmeticOf`)
  try {
    return grooved(fit, { ...s, r: boreFor(s.d, s.pitch, s.inside, true) / 2 }, steps); // the groove from the hole or shaft as fitted
  } catch (e) {
    if (e instanceof WebAssembly.RuntimeError || (e as Error).cause instanceof WebAssembly.RuntimeError) throw e; // a crash: the worker goes
    failed(`its groove could not be cut (${e instanceof Error ? e.message : 'OpenCascade failed'}), so only the ${s.inside ? 'hole' : 'shaft'} is fitted: try Pilot, or another length`);
    return fit.clone();
  } finally {
    fit.delete();
  }
}

/** `shape` with the hole or shaft of thread `s` at the Ø the thread takes (`boreFor`), cuts 1 mm out of its open end (see `refit`). */
const fitted = (shape: Shape3D, s: Of<'thread'>) => refit(shape, s, boreFor(s.d, s.pitch, s.inside, s.modeled) / 2, true);

/** `shape` with round face `s` at Ø `s.d` (see `DiameterFeature`; a hole at 0: filled). */
function diameter(shape: Shape3D | null, s: Of<'diameter'>): Shape3D {
  if (!shape) throw new Error('nothing to resize yet');
  if (!(s.inside && s.d === 0)) positive(s.d, 'the diameter'); // a hole at 0: filled
  return refit(shape, s, s.d / 2, false);
}

/**
 * `shape` with round face `s` (a hole's wall or a shaft's side, radius `s.r`, from `at` along `dir`, `length` long) at
 * radius `want`, whatever made it: a hole too wide filled, too narrow drilled; a shaft too thick turned down, too thin
 * built up. Tools reach 0.05 mm into the wall (no faces lying on each other); `open`: cuts also 1 mm out of its start
 * (a thread's open end) and a hole drilled as a rod, else only the ring between its wall and `want` (a blind hole's floor stays).
 */
function refit(shape: Shape3D, s: { at: [number, number, number]; dir: [number, number, number]; r: number; length: number; inside: boolean }, want: number, open: boolean): Shape3D {
  if (Math.abs(want - s.r) < 1e-6) return shape.clone();
  const n = Math.hypot(...s.dir);
  const dir = s.dir.map((v) => v / n) as [number, number, number];
  const from = [s.at[0] - dir[0], s.at[1] - dir[1], s.at[2] - dir[2]] as [number, number, number];
  /** A tube from radius `a` (0: a rod) to `b` along the thread, from its start (`open`: 1 mm before it). */
  const tube = (a: number, b: number, open: boolean) => {
    const [at, length] = open ? [from, s.length + 1] : [s.at, s.length];
    const rod = makeCylinder(b, length, at, dir) as Shape3D;
    if (a <= 0) return rod;
    const hole = makeCylinder(a, length + 2, [at[0] - dir[0], at[1] - dir[1], at[2] - dir[2]], dir) as Shape3D;
    try {
      return rod.cut(hole);
    } finally {
      rod.delete();
      hole.delete();
    }
  };
  const adds = s.inside ? want < s.r : want > s.r;
  const tool = s.inside ? (adds ? tube(want, s.r + 0.05, false) : open ? tube(0, want, true) : tube(s.r - 0.05, want, false)) : adds ? tube(s.r - 0.05, want, false) : tube(want, s.r + 0.05, open);
  return joined(shape, adds ? trimmed(shape, tool, s, dir, want) : tool, adds ? 'add' : 'cut');
}

/**
 * `tool`, what fills round face `s`'s hole (or builds up its shaft) to radius `want`, cut back to the surfaces its rims lie
 * on, each run on past its edges: a hole opening into a slanted or curved face is filled up to that face, not past it.
 * As it is when the face or its neighbours are not found or the split fails. `tool` is used up when it is replaced.
 */
function trimmed(shape: Shape3D, tool: Shape3D, s: { at: V3; r: number; length: number }, dir: V3, want: number): Shape3D {
  const oc = getOC();
  const axis = new Vector(dir);
  const off = (p: Vector) => p.sub(new Vector(s.at)).sub(axis.multiply(p.sub(new Vector(s.at)).dot(axis))); // from the axis to p
  const walls = shape.faces.filter((f) => {
    if (f.geomType !== 'CYLINDRE') return false;
    const surface = new oc.BRepAdaptor_Surface(f.wrapped, false);
    const cyl = surface.Cylinder();
    const ax = cyl.Axis();
    const [o, d] = [ax.Location(), ax.Direction()];
    const same = Math.abs(cyl.Radius() - s.r) < 0.01 && Math.abs(Math.abs(d.X() * dir[0] + d.Y() * dir[1] + d.Z() * dir[2]) - 1) < 1e-5 && off(new Vector([o.X(), o.Y(), o.Z()])).Length < 0.01; // as picked from the mesh
    [o, d, ax, cyl, surface].forEach((x) => x.delete());
    // its middle along this face's length (not another round face on the same axis)
    const t = f.pointOnSurface(0.5, 0.5).sub(new Vector(s.at)).dot(axis);
    return same && t > 0 && t < s.length;
  });
  if (!walls.length) return tool;
  const boxes = walls.map((w) => w.boundingBox.bounds);
  const [lo, hi] = [0, 1].map((k) => [0, 1, 2].map((i) => (k ? Math.max : Math.min)(...boxes.map((b) => b[k][i]))));
  const near = (f: BRepFace) => {
    const [a, b] = f.boundingBox.bounds;
    return a.every((v, i) => v <= hi[i] + 1e-3) && b.every((v, i) => v >= lo[i] - 1e-3);
  };
  const rims = shape.faces.filter((f) => near(f) && !walls.some((w) => w.isSame(f)) && f.edges.some((e) => walls.some((w) => w.edges.some((g) => g.isSame(e)))));
  if (!rims.length) return tool;
  const [args, tools] = [new oc.NCollection_List_TopoDS_Shape(), new oc.NCollection_List_TopoDS_Shape()];
  args.Append(tool.wrapped);
  const blades = rims.map((f) => extended(f, 2 * Math.max(want, s.r) + 1));
  for (const b of blades) tools.Append(b.wrapped);
  const splitter = new oc.BRepAlgoAPI_Splitter();
  splitter.SetArguments(args);
  splitter.SetTools(tools);
  splitter.Build();
  const parts = splitter.HasErrors() ? [] : owned(splitter.Shape()).solids;
  [splitter, args, tools, ...blades].forEach((x) => x.delete());
  // a piece past the nearest rim face's outside would stick out of the body: it goes
  const inside = (part: Shape3D) => {
    const props = measureShapeVolumeProperties(part);
    const c = new Vector(props.centerOfMass);
    props.delete();
    const [, at, face] = rims.map((f) => [...nearest(c, f), f] as const).reduce((x, y) => (y[0] < x[0] ? y : x));
    return c.sub(at).dot(face.normalAt(at)) < 0;
  };
  const keep = parts.filter(inside);
  for (const x of parts) if (!keep.includes(x)) x.delete();
  if (!keep.length || keep.length === parts.length) return keep.forEach((x) => x.delete()), tool;
  tool.delete();
  return keep.length === 1 ? keep[0] : (makeCompound(keep) as unknown as Shape3D);
}

/** `shape` with the thread's groove cut in (ISO basic profile, flat faces, `steps` per turn, one pitch past both ends). */
function grooved(shape: Shape3D, s: Of<'thread'>, steps: number): Shape3D {
  const [P, R] = [s.pitch, s.d / 2];
  const deep = 0.625 * 0.8660254 * P;
  const slope = Math.tan(Math.PI / 6); // half a 60° groove widens this much per mm of depth
  // the groove's closed end (radius, half width) and its open end just past the round surface
  const [closed, closedHalf] = s.inside ? [R, P / 16] : [R - deep, P / 8];
  const open = s.inside ? Math.min(s.r, R - deep) - 0.05 : Math.max(s.r, R) + 0.05;
  const openHalf = Math.min(0.49 * P, closedHalf + slope * Math.abs(closed - open));
  type P3 = [number, number, number];
  // the groove's outline at step i: its open side (two corners), then its closed end, square to the turning
  const at = (i: number): P3[] => {
    const a = (i / steps) * 2 * Math.PI;
    const z = -P + (i / steps) * P;
    const [c, n] = [Math.cos(a), Math.sin(a)];
    return [[open * c, open * n, z - openHalf], [open * c, open * n, z + openHalf], [closed * c, closed * n, z + closedHalf], [closed * c, closed * n, z - closedHalf]];
  };
  const count = Math.ceil(((s.length + 2 * P) / P) * steps);
  const faces = [makePolygon(at(0))];
  for (let i = 0; i < count; i++) {
    const [p, q] = [at(i), at(i + 1)];
    for (let k = 0; k < p.length; k++) {
      const [a, b] = [k, (k + 1) % p.length];
      faces.push(makePolygon([p[a], q[a], q[b]]), makePolygon([p[a], q[b], p[b]]));
    }
  }
  faces.push(makePolygon([...at(count)].reverse()));
  const groove = makeSolid(faces) as Shape3D;
  const axis: P3 = [-s.dir[1], s.dir[0], 0]; // Z × dir
  const angle = (Math.acos(Math.max(-1, Math.min(1, s.dir[2] / Math.hypot(...s.dir)))) * 180) / Math.PI;
  const turned = Math.hypot(...axis) > 1e-9 ? groove.rotate(angle, [0, 0, 0], axis) : s.dir[2] < 0 ? groove.rotate(180, [0, 0, 0], [1, 0, 0]) : groove;
  const tool = turned.translate(...s.at);
  // cut only the piece of the body in a box round the groove, then glue it back in: its thousands of faces meet a few
  // faces, not all the body's (an M3 in an 823-face shell: 20 s, cut whole 30 s)
  const [lo, hi] = tool.boundingBox.bounds;
  const box = makeBox(lo.map((v) => v - 0.5) as V3, hi.map((v) => v + 0.5) as V3) as unknown as Shape3D;
  let near: Shape3D | undefined, far: Shape3D | undefined, cut: Shape3D | undefined;
  try {
    near = shape.clone().intersect(box, { simplify: false });
    far = shape.clone().cut(box, { simplify: false });
    cut = joined(near, tool, 'cut');
    return combined(far, cut, 'union', true);
  } finally {
    for (const x of [box, near, far, cut]) x?.delete();
  }
}

/** A bulge's height (0 to 1) from its rim (`t` 0) to its peak (1) for fullness `k`: 0 soft, 1 straight, 2 a quarter ellipse, more flatter topped. */
/**
 * A bulge's height (0 to 1) from `t` (0 at the rim, 1 at the peak) for fullness `k` (-4 to 4): 0 as it comes (a
 * pillow), above that fuller (1 a dome, 4 flat topped, steeper at the rim), below it pointier (-4: a cone).
 */
export const rise = (t: number, k: number) => 1 - Math.pow(1 - t, k >= 0 ? 1 + k : 1 / (1 - k / 4));

/** A bulge's fullness, kept between -4 and 4. */
const fullness = (k: number) => Math.max(-4, Math.min(4, k));

/**
 * A finger joint: where the body and the other overlap, sliced across the overlap's longest side into fingers (`width`
 * above 0: exactly that long from the low end, or from `from` both ways, the rest at the ends; else `count` equal
 * ones), every other one cut from the body (the first, or the one starting at `from`, kept if `first`), each cut
 * `clearance` / 2 wider on both sides. Two standing square to each other where one only touches (a face or an edge) or
 * partly reaches into the other (boxes, along an axis): the joint fills the whole meeting place, through the thinner one
 * there along each such axis, both grown. Worked out from the body without its finger joints (`bare`), as the other is
 * taken: both get the same place and fingers, whatever joints came first.
 */
function fingers(shape: Shape3D | null, s: Of<'fingers'>, bare: Shape3D): Shape3D {
  if (!shape) throw new Error('nothing to joint yet');
  const other = placeShape(buildBody(s.features), s.place);
  const [[la, ha], [lb, hb]] = [bare.boundingBox.bounds, other.boundingBox.bounds];
  const gaps = [0, 1, 2].map((a) => Math.max(lb[a] - ha[a], la[a] - hb[a]));
  if (gaps.some((g) => g > EPS)) throw new Error('the two bodies do not touch: move one onto or into the other');
  if (gaps.every((g) => g > -EPS)) throw new Error('the two bodies meet only at a corner: put one onto or into the other');
  // per axis: one range holds the other, or they only partly cover each other
  const holds = (a: number) => (la[a] <= lb[a] + EPS && ha[a] >= hb[a] - EPS) || (lb[a] <= la[a] + EPS && hb[a] >= ha[a] - EPS);
  const partly = [0, 1, 2].some((a) => !holds(a));
  let base = shape;
  let overlap: Shape3D;
  if (partly && square(s.place) && boxy(bare) && boxy(other)) {
    // two boxes: the meeting place through the thinner one (as thick: the lower one), both grown to it
    const thin = (a: number) => {
      const [wa, wb] = [ha[a] - la[a], hb[a] - lb[a]];
      return (Math.abs(wa - wb) > EPS ? wa < wb : la[a] < lb[a]) ? [la[a], ha[a]] : [lb[a], hb[a]];
    };
    const range = [0, 1, 2].map((a) => (holds(a) ? [Math.max(la[a], lb[a]), Math.min(ha[a], hb[a])] : thin(a)));
    overlap = makeBox(range.map((r) => r[0]) as V3, range.map((r) => r[1]) as V3) as unknown as Shape3D;
    base = shape.fuse(overlap);
  } else {
    overlap = bare.clone().intersect(other);
    // only touching (walls split apart, say): the face they share, through the thinner one there; both grown to it
    if (measureVolume(overlap) < 1e-3) {
      overlap.delete();
      overlap = contact(bare, other) ?? (other.delete(), throwNoOverlap());
      base = shape.fuse(overlap);
    }
  }
  other.delete();
  try {
    // across the overlap's longest straight edge (a box: its longest side)
    const pts = overlap.edges.flatMap((e) => [e.startPoint, e.endPoint]);
    const along = (d: Vector) => pts.map((p) => p.dot(d));
    const span = (d: Vector) => Math.max(...along(d)) - Math.min(...along(d));
    const dirs = overlap.edges.filter((e) => e.geomType === 'LINE' && e.length > 1e-6).map((e) => {
      const d = e.endPoint.sub(e.startPoint).normalized();
      const k = [d.x, d.y, d.z].reduce((m, v, i, all) => (Math.abs(v) > Math.abs(all[m]) + 1e-9 ? i : m), 0);
      return [d.x, d.y, d.z][k] < 0 ? d.multiply(-1) : d; // its biggest part positive: the low end stays low
    });
    const d = [...dirs, new Vector([1, 0, 0]), new Vector([0, 1, 0]), new Vector([0, 0, 1])].reduce((best, v) => (span(v) > span(best) + 1e-6 ? v : best));
    const [lo, hi] = [Math.min(...along(d)), Math.max(...along(d))];
    const length = hi - lo;
    if (!(length > 1e-6)) throwNoOverlap();
    // the slices along d: [start, end, index]; index 0 is the first finger
    const slices: [number, number, number][] = [];
    if (s.width > 0) {
      const start = s.from ? Math.max(lo, Math.min(hi, new Vector(s.from).dot(d))) : lo;
      for (let j = -Math.ceil((start - lo) / s.width - 1e-9); start + j * s.width < hi - 1e-9; j++) slices.push([Math.max(lo, start + j * s.width), Math.min(hi, start + (j + 1) * s.width), j]);
    } else {
      const n = Math.max(1, Math.round(s.count));
      for (let i = 0; i < n; i++) slices.push([lo + (length * i) / n, lo + (length * (i + 1)) / n, i]);
    }
    // the slices this body gives up (every other one): a slab across the overlap for each
    const c = (s.clearance ?? 0) / 2;
    const middle = new Vector(overlap.boundingBox.center);
    const big = overlap.boundingBox.width + overlap.boundingBox.height + overlap.boundingBox.depth + 10;
    const x = (Math.abs(d.z) < 0.9 ? new Vector([0, 0, 1]) : new Vector([1, 0, 0])).cross(d).normalized().multiply(big);
    const y = d.cross(x);
    let cut: Shape3D | null = null;
    for (const [from, to, i] of slices) {
      if (Math.abs(i % 2) !== (s.first ? 1 : 0)) continue;
      const o = middle.add(d.multiply(from - c - middle.dot(d)));
      const square = makePolygon([o.sub(x).sub(y), o.add(x).sub(y), o.add(x).add(y), o.sub(x).add(y)].map((v) => v.toTuple()));
      cut = joined(cut, basicFaceExtrusion(square, d.multiply(to - from + 2 * c)) as Shape3D, 'add');
    }
    if (!cut) return base.clone();
    const away = overlap.clone().intersect(cut);
    cut.delete();
    return joined(base.clone(), away, 'cut');
  } finally {
    overlap.delete();
    if (base !== shape) base.delete();
  }
}

function throwNoOverlap(): never {
  throw new Error('the two bodies do not overlap: a slanted one must reach into the other, or both stand square to each other');
}

/** Whether `shape` is its own bounding box (a plate or block standing square). */
function boxy(shape: Shape3D) {
  const b = shape.boundingBox;
  const v = b.width * b.height * b.depth;
  return v > 0 && Math.abs(measureVolume(shape) - v) < 1e-6 * v + 1e-6;
}

/**
 * Where `a` and `b` only touch, face to face: each flat face of one lying on a flat face of the other, pushed through
 * the thinner of the two there (how far it reaches behind that face), within it. Null: no such faces.
 */
function contact(a: Shape3D, b: Shape3D): Shape3D | null {
  // how thick `s` is behind its `face` at `at` facing `n`: to the nearest flat face looking the other way behind it, over
  // it (across `n`, by their boxes; an L-shaped body counts as thick as its leg there); none such: its farthest point
  const across = (f: BRepFace, n: Vector) => {
    const u = Math.abs(n.z) < 0.9 ? new Vector([0, 0, 1]).cross(n).normalized() : new Vector([1, 0, 0]).cross(n).normalized();
    const v = n.cross(u);
    const [lo, hi] = f.boundingBox.bounds;
    const corners = [0, 1, 2, 3, 4, 5, 6, 7].map((k) => new Vector([(k & 1 ? hi : lo)[0], (k & 2 ? hi : lo)[1], (k & 4 ? hi : lo)[2]]));
    return [u, v].map((w) => [Math.min(...corners.map((c) => c.dot(w))), Math.max(...corners.map((c) => c.dot(w)))]);
  };
  const depth = (s: Shape3D, face: BRepFace, at: Vector, n: Vector) => {
    const span = across(face, n);
    const behind = s.faces.flatMap((g) => {
      if (g.geomType !== 'PLANE' || g.normalAt().dot(n) > -1 + 1e-6) return [];
      const d = at.sub(g.center).dot(n);
      const over = across(g, n).every(([lo, hi], k) => Math.min(hi, span[k][1]) - Math.max(lo, span[k][0]) > EPS);
      return d > EPS && over ? [d] : [];
    });
    return behind.length ? Math.min(...behind) : Math.max(...s.edges.flatMap((e) => [e.startPoint, e.endPoint]).map((p) => at.sub(p).dot(n)));
  };
  let out: Shape3D | null = null;
  for (const fa of a.faces) {
    if (fa.geomType !== 'PLANE') continue;
    const [ca, na] = [fa.center, fa.normalAt()];
    for (const fb of b.faces) {
      if (fb.geomType !== 'PLANE') continue;
      const [cb, nb] = [fb.center, fb.normalAt()];
      if (na.dot(nb) > -1 + 1e-6 || Math.abs(cb.sub(ca).dot(na)) > EPS) continue;
      // into the thinner one: the other's face pushed through it, what of it lies inside
      const [da, db] = [depth(a, fa, ca, na), depth(b, fb, cb, nb)];
      // as thick: into the one the face's normal points out of along its first axis it has (either way round the same)
      const first = [na.x, na.y, na.z].find((v) => Math.abs(v) > 1e-9) ?? 0;
      const [into, face, n, far] = (Math.abs(da - db) > EPS ? da < db : first > 0) ? [a, fb, na, da] : [b, fa, nb, db];
      const zone = (basicFaceExtrusion(face.clone() as BRepFace, n.multiply(-far)) as Shape3D).intersect(into);
      if (measureVolume(zone) > 1e-3) out = joined(out, zone, 'add');
      else zone.delete();
    }
  }
  return out;
}

/** Whether a placement turns axes onto axes. */
function square(pl: Place) {
  const n = norm(pl.axis);
  const [c, sn] = [Math.cos((pl.angle * Math.PI) / 180), Math.sin((pl.angle * Math.PI) / 180)];
  const turned = (v: V3) => add(add(scale(v, c), scale(cross(n, v), sn)), scale(n, dot(n, v) * (1 - c)));
  return !pl.angle || ([[1, 0, 0], [0, 1, 0], [0, 0, 1]] as V3[]).every((v) => turned(v).every((x) => Math.abs(x) < 1e-6 || Math.abs(Math.abs(x) - 1) < 1e-6));
}

/** `shape` (taken) mirrored or scaled by its step. */
const carried = (shape: Shape3D, s: Of<'mirror'> | Of<'scale'>) => (s.type === 'mirror' ? shape.mirror(s.n, s.o) : shape.scale(s.by, s.at));

/** One of a shape's separate solids (see `PieceFeature`). */
function piece(shape: Shape3D | null, s: Of<'piece'>): Shape3D {
  if (!shape) throw new Error('nothing to keep a piece of yet');
  const at = (x: Shape3D) => x.boundingBox.center.map((v) => Math.round(v * 1e3) / 1e3);
  const solids = shape.solids.map((x) => ({ x, at: at(x) })).sort((a, b) => a.at[0] - b.at[0] || a.at[1] - b.at[1] || a.at[2] - b.at[2]);
  const keep = solids[s.index]?.x;
  for (const { x } of solids) if (x !== keep) x.delete();
  if (!keep) throw new Error('this piece is gone: the body is in fewer pieces now');
  return keep;
}

/** A flat face pushed or pulled: the face extruded along its normal, joined (out, glued along the face) or cut (in). */
function push(shape: Shape3D | null, s: Of<'push'>): Shape3D {
  if (!shape) throw new Error('nothing to push or pull yet');
  if (!s.distance) throw new Error('the distance must not be 0');
  const face = new FaceFinder().near(s.at, ON_FACE).find(shape).find((f) => f.geomType === 'PLANE' && dot(f.normalAt(s.at).toTuple() as V3, s.n) > 0.99);
  if (!face) throw new Error('its face is gone, or no longer flat');
  const tool = basicFaceExtrusion(face.clone() as BRepFace, new Vector(scale(norm(s.n), s.distance))) as Shape3D;
  try {
    return combined(shape, tool, s.distance > 0 ? 'union' : 'subtract');
  } finally {
    tool.delete();
  }
}

/**
 * A flat face drafted (OpenCascade's taper): turned `angle` degrees about its hinge, matter taken away on the side
 * away from the hinge (negative: added).
 */
function draft(shape: Shape3D | null, s: Of<'draft'>): Shape3D {
  if (!shape) throw new Error('nothing to draft yet');
  const oc = getOC();
  const face = new FaceFinder().near(s.at, ON_FACE).find(shape).find((f) => f.geomType === 'PLANE' && dot(f.normalAt(s.at).toTuple() as V3, s.n) > 0.99);
  if (!face) throw new Error('its face is gone, or no longer flat');
  // the pull direction: in the face, square to the hinge, from it towards the face
  let d = norm(cross(norm(s.n), norm(s.axis.dir)));
  if (dot(sub(s.at, s.axis.at), d) < 0) d = scale(d, -1);
  const dir = new oc.gp_Dir(...d);
  const plane = new oc.gp_Pln(new oc.gp_Pnt(...s.axis.at), dir);
  const algo = new oc.BRepOffsetAPI_DraftAngle(shape.wrapped);
  try {
    algo.Add(face.wrapped, dir, (s.angle * Math.PI) / 180, plane, true);
    if (!algo.AddDone()) throw new Error('the draft could not be made there (angle too large?)');
    algo.Build(new oc.Message_ProgressRange());
    if (!algo.IsDone()) throw new Error('the draft could not be made there (angle too large?)');
    return owned(algo.Shape());
  } finally {
    algo.delete();
    plane.delete();
    dir.delete();
  }
}

/**
 * A face bulged out (its peak above it; below: a dent), its rim kept. A flat face is replaced by a smooth surface over
 * its outer edges (see `dome`) and the solid sewn again; a round one is turned again around its axis with a bulging
 * profile; sketch shapes get a solid of their own: their face and a dome over it.
 */
function bulge(shape: Shape3D | null, s: Of<'bulge'>): Shape3D {
  const on = s.on;
  if (on.kind === 'round') return bulgeRound(shape, s, on);
  if (on.kind === 'frame') {
    const f = on.frame;
    const sketched = combine(on.profiles).sketchOnPlane(new Plane(f.o, f.x, f.n)) as unknown as { faces?(): Shape3D; face?(): BRepFace };
    const base = sketched.faces ? sketched.faces().faces : [sketched.face!()];
    // each piece its own dome, its base facing away from it
    const solids = base.map((face) => makeSolid([dome(face.clone() as BRepFace, f.n, s), face]) as unknown as Shape3D); // reading a face's wire frees it
    return solids.reduce((acc: Shape3D | null, solid) => joined(acc, solid, 'add'), shape)!;
  }
  if (!shape) throw new Error('nothing to bulge yet');
  const faces = shape.faces;
  const hit = new FaceFinder().near(on.at, ON_FACE).find(shape).find((f) => f.geomType === 'PLANE');
  const i = hit ? faces.findIndex((f) => f.isSame(hit)) : -1;
  if (i < 0) throw new Error('its face is gone, or no longer flat');
  const face = faces[i];
  const n = face.normalAt(on.at).toTuple();
  const holes = (face.clone() as BRepFace).innerWires();
  if (!holes.length) return makeSolid([...faces.filter((_, j) => j !== i), dome(face, n, s, on.mid)]) as unknown as Shape3D;
  // with holes: a dome over its outline joined (a dent: cut), then the holes drilled through it again
  const lid = makeSolid([dome(face.clone() as BRepFace, n, s, on.mid), makeFace((face.clone() as BRepFace).outerWire())]) as unknown as Shape3D;
  // the lid lies on the face: glued along it (OpenCascade's common-face boolean)
  const height = dot(s.peak, n);
  let out = height > 0 ? shape.fuse(lid, { optimisation: 'commonFace' }) : shape.cut(lid, { optimisation: 'commonFace' });
  lid.delete();
  for (const w of holes) {
    const drill = basicFaceExtrusion(makeFace(w), new Vector(scale(n, Math.abs(height) + 1))) as Shape3D;
    const next = joined(out, drill, 'cut');
    out.delete();
    out = next;
  }
  return out;
}

/**
 * The smooth surface over a flat face's outer edges, rising along `n` (see `bulge`). How high each point rises comes
 * from a pillow (Poisson's equation on a grid over the face, 0 at the rim: one smooth field, rounded towards corners,
 * no creases), leaning so its top lies at the peak, then shaped by the curve. OpenCascade's filling passes through those heights on `dirs` lines from the rim to the peak.
 */
function dome(face: BRepFace, n: V3, s: Of<'bulge'>, mid?: V3, cells = 60, dirs = 48, rings = 6, margin = 0.3, grid = 12): BRepFace {
  const oc = getOC();
  // the peak's height above the face; the face's plane: u, v around its middle (read before its wire: that frees the face)
  const amount = dot(s.peak, n);
  if (Math.abs(amount) < 1e-6) throw new Error('the peak lies on the face: it needs a height');
  const c = mid ?? (face.center.toTuple() as V3);
  const edges = face.outerWire().edges;
  const u = Math.abs(n[2]) < 0.9 ? norm(cross([0, 0, 1], n)) : norm(cross([0, 1, 0], n));
  const v = cross(n, u);
  const uv = (p: V3): [number, number] => [dot(sub(p, c), u), dot(sub(p, c), v)];
  const at = (x: number, y: number, h: number) => add(add(c, add(scale(u, x), scale(v, y))), scale(n, h));
  // the rim as a polygon (plane coordinates): the edges chained end to end (they come in any order and direction)
  const runs = edges.map((e) => {
    const m = Math.max(4, Math.ceil(e.length / 2));
    return Array.from({ length: m + 1 }, (_, k) => uv(e.pointAt(k / m).toTuple() as V3));
  });
  const rim = runs.shift()!;
  while (runs.length) {
    const end = rim.at(-1)!;
    const gap = (p: [number, number]) => Math.hypot(p[0] - end[0], p[1] - end[1]);
    const near = (r: [number, number][]) => Math.min(gap(r[0]), gap(r.at(-1)!));
    const r = runs.splice(runs.reduce((best, r, k) => (near(r) < near(runs[best]) ? k : best), 0), 1)[0];
    rim.push(...(gap(r[0]) < gap(r.at(-1)!) ? r : r.reverse()).slice(1));
  }
  rim.pop(); // back at the start
  const xs = rim.map((p) => p[0]);
  const ys = rim.map((p) => p[1]);
  const [x0, y0] = [Math.min(...xs), Math.min(...ys)];
  const h = Math.max(Math.max(...xs) - x0, Math.max(...ys) - y0) / cells;
  const [nx, ny] = [Math.ceil((Math.max(...xs) - x0) / h) + 3, Math.ceil((Math.max(...ys) - y0) / h) + 3];
  const X = (i: number) => x0 + (i - 1) * h;
  const Y = (j: number) => y0 + (j - 1) * h;
  const inside = new Uint8Array(nx * ny);
  for (let j = 0; j < ny; j++)
    for (let i = 0; i < nx; i++) {
      let odd = false;
      for (let k = 0, m = rim.length - 1; k < rim.length; m = k++) {
        const [a, b] = [rim[k], rim[m]];
        if (a[1] > Y(j) !== b[1] > Y(j) && X(i) < a[0] + ((Y(j) - a[1]) / (b[1] - a[1])) * (b[0] - a[0])) odd = !odd;
      }
      inside[j * nx + i] = +odd;
    }
  // the pillow: Δf = -w inside, 0 outside (over-relaxed Gauss-Seidel), scaled to 1 at its top. w = e^(g·p) leans the
  // top towards the peak: g is nudged until the top lies there. One smooth field, however far off the middle the peak is.
  const size = (cells * h) / 2;
  // the peak in the face's plane, kept `margin` (of the face's half size) from the rim: nearer, the surface turns too steep to fill
  const fromRim = (x: number, y: number) => Math.min(...rim.map(([u, v]) => Math.hypot(x - u, y - v)));
  const f = new Float64Array(nx * ny);
  const w = new Float64Array(nx * ny);
  const solve = (gx: number, gy: number, its: number) => {
    for (let k = 0; k < w.length; k++) w[k] = Math.exp(gx * X(k % nx) + gy * Y(Math.floor(k / nx)));
    for (let it = 0; it < its; it++)
      for (let k = 0; k < f.length; k++)
        if (inside[k]) f[k] += 1.9 * ((f[k - 1] + f[k + 1] + f[k - nx] + f[k + nx] + h * h * w[k]) / 4 - f[k]);
  };
  const topOf = () => f.reduce((best, v, k) => (v > f[best] ? k : best), 0);
  let [gx, gy] = [0, 0];
  solve(gx, gy, 4 * cells);
  // how far a face's box reaches from the face's plane, the way it bulges
  const reach = ({ bounds: [lo, hi] }: { bounds: [V3, V3] }) => Math.max(...[lo, hi].flatMap((a) => [lo, hi].flatMap((b) => [lo, hi].map((d) => dot(sub([a[0], b[1], d[2]], c), n) * Math.sign(amount)))));
  // the peak where asked; if no filling holds there, step by step nearer the middle
  const [wx, wy] = uv(add(c, s.peak));
  for (let pull = 1; pull > 0.1; pull *= 0.8) {
    let [px, py] = [wx * pull, wy * pull];
    for (let k = 0.95; fromRim(px, py) < margin * size && k > 0.05; k -= 0.05) [px, py] = [wx * pull * k, wy * pull * k];
    const face = attempt(px, py);
    if (face) return face;
  }
  throw new Error('the bulge surface could not be made');

  /** The filling for a peak at (px, py), or null if it did not hold. */
  function attempt(px: number, py: number): BRepFace | null {
    let top = topOf();
    for (let n = 0; n < 12 && Math.hypot(px - X(top % nx), py - Y(Math.floor(top / nx))) > h; n++) {
      // about how far the top moves per unit of tilt (an interval's: R² / 3), damped; kept from overflowing
      [gx, gy] = [gx + (1.5 / (size * size)) * (px - X(top % nx)), gy + (1.5 / (size * size)) * (py - Y(Math.floor(top / nx)))];
      const g = Math.hypot(gx, gy) * size;
      if (g > 30) [gx, gy] = [(gx * 30) / g, (gy * 30) / g];
      solve(gx, gy, cells);
      top = topOf();
    }
    const fmax = f[top] || 1;
    const field = (x: number, y: number) => {
      const [fi, fj] = [(x - x0) / h + 1, (y - y0) / h + 1];
      const [i, j] = [Math.floor(fi), Math.floor(fj)];
      if (i < 0 || j < 0 || i + 1 >= nx || j + 1 >= ny) return 0;
      const [a, b] = [fi - i, fj - j];
      const k = j * nx + i;
      return ((1 - a) * (1 - b) * f[k] + a * (1 - b) * f[k + 1] + (1 - a) * b * f[k + nx] + a * b * f[k + nx + 1]) / fmax;
    };
    const height = (x: number, y: number) => amount * rise(Math.max(0, Math.min(1, field(x, y))), fullness(s.fullness));
    const peak: [number, number] = [X(top % nx), Y(Math.floor(top / nx))];
    // the filling's points, and the top: first on an even grid over the face (`grid` across, kept off the rim), else on
    // `dirs` lines from the rim to the top, `rings` along each. OpenCascade's filling now and then ignores them (a flat
    // face back): tried again with other settings until its top is near the height
    // per try: lines (0: the grid), iterations, highest degree, most segments
    const tries = [
      [0, 3, 8, 12],
      [dirs, 3, 10, 30],
      [32, 2, 8, 9],
      [24, 2, 8, 20],
    ];
    const step = Math.max(1, Math.round(cells / grid));
    for (const [count, iterations, degree, segments] of tries) {
      const fill = new oc.BRepOffsetAPI_MakeFilling(3, 15, iterations, false, 1e-5, 1e-4, 0.01, 0.1, degree, segments);
      for (const e of edges) fill.Add(e.wrapped, oc.GeomAbs_Shape.GeomAbs_C0, true);
      if (!count)
        for (let j = 0; j < ny; j += step)
          for (let i = 0; i < nx; i += step)
            if (inside[j * nx + i] && fromRim(X(i), Y(j)) > step * h && Math.hypot(X(i) - peak[0], Y(j) - peak[1]) > step * h) fill.Add(new oc.gp_Pnt(...at(X(i), Y(j), height(X(i), Y(j)))));
      for (let k = 0; k < count; k++) {
        const r = rim[Math.floor((k * rim.length) / count)];
        for (let q = 1; q < rings; q++) {
          const [x, y] = [r[0] + (peak[0] - r[0]) * (q / rings), r[1] + (peak[1] - r[1]) * (q / rings)];
          fill.Add(new oc.gp_Pnt(...at(x, y, height(x, y))));
        }
      }
      fill.Add(new oc.gp_Pnt(...at(...peak, amount)));
      fill.Build(new oc.Message_ProgressRange());
      if (!fill.IsDone()) continue;
      const out = owned<BRepFace>(fill.Shape());
      if (Math.abs(reach(out.boundingBox as { bounds: [V3, V3] }) - Math.abs(amount)) < 0.2 * Math.abs(amount)) return out;
      out.delete();
    }
    return null;
  }
}

/**
 * A round face bulged, turned again around its axis: the peak's part along the axis (from the face's middle) is where
 * it bulges most, its distance from the axis less the radius how far (out: the radius grows, a hole widens).
 */
function bulgeRound(shape: Shape3D | null, s: Of<'bulge'>, on: Extract<Of<'bulge'>['on'], { kind: 'round' }>, steps = 40): Shape3D {
  if (!shape) throw new Error('nothing to bulge yet');
  const dir = norm(on.dir);
  const along = dot(s.peak, dir);
  const amount = Math.hypot(...sub(s.peak, scale(dir, along))) - on.r;
  if (Math.abs(amount) < 1e-6) throw new Error('the peak lies on the face: it needs a height');
  const mid = Math.max(0.01 * on.length, Math.min(0.99 * on.length, on.length / 2 + along));
  // the radius along the axis (z from `at`)
  const radius = (z: number) => on.r + amount * rise(z < mid ? z / mid : (on.length - z) / (on.length - mid), fullness(s.fullness));
  const pts = Array.from({ length: steps + 1 }, (_, i) => (i / steps) * on.length).map((z): V3 => [radius(z), 0, z]);
  if (pts.some(([r]) => r <= 0)) throw new Error('the radius would reach 0');
  // the half outline in the XZ plane, its bulging side one smooth curve through the points (one face when turned)
  const side = makeBSplineApproximation(pts, { tolerance: 1e-3, degMax: 3 });
  const [top, bottom] = [pts[steps], pts[0]];
  const outline = assembleWire([side, makeLine(top, [0, 0, on.length]), makeLine([0, 0, on.length], [0, 0, 0]), makeLine([0, 0, 0], bottom)]);
  const vase = revolution(makeFace(outline), [0, 0, 0], [0, 0, 1]);
  const core = makeCylinder(on.r, on.length) as Shape3D;
  // into place: Z along the axis from `at`
  const place = (solid: Shape3D) => {
    const axis: V3 = [-dir[1], dir[0], 0]; // Z × dir
    const angle = (Math.acos(Math.max(-1, Math.min(1, dir[2]))) * 180) / Math.PI;
    const turned = Math.hypot(...axis) > 1e-9 ? solid.rotate(angle, [0, 0, 0], axis) : dir[2] < 0 ? solid.rotate(180, [0, 0, 0], [1, 0, 0]) : solid;
    return turned.translate(...on.at);
  };
  // a shaft: its round part becomes the vase; a hole: filled, then the vase cut out
  const between = joined(shape, place(core), on.shaft ? 'cut' : 'add');
  try {
    return joined(between, place(vase), on.shaft ? 'add' : 'cut');
  } finally {
    between.delete();
  }
}

/** `tool` joined to or cut from `shape` (none yet: `tool` itself); `tool` is used up. */
function joined(shape: Shape3D | null, tool: Shape3D, mode: 'add' | 'cut'): Shape3D {
  if (!shape) return tool;
  try {
    return combined(shape, tool, mode === 'add' ? 'union' : 'subtract');
  } finally {
    tool.delete();
  }
}

/**
 * `shape` joined with, cut by or intersected with `tool`, its faces merged afterwards where they lie in one surface,
 * also when float noise left them a hair apart (`MERGE`), so no stray edge stays. Merging can fail where the operation
 * itself worked (a modelled thread's many faces beside a ball's cut), or drop a face and break the solid: then unmerged.
 * `glue`: a union of two that only touch along faces (much faster then).
 */
function combined(shape: Shape3D, tool: Shape3D, op: 'union' | 'subtract' | 'intersect', glue = false): Shape3D {
  const raw = checked(shape, tool, op, glue);
  const merge = new (getOC().ShapeUpgrade_UnifySameDomain)(raw.wrapped, true, true, false);
  try {
    merge.SetLinearTolerance(MERGE.mm);
    merge.SetAngularTolerance(MERGE.rad);
    merge.Build();
    const out = owned(merge.Shape());
    if (!valid(out) && valid(raw)) return out.delete(), raw;
    raw.delete();
    return out;
  } catch {
    return raw;
  } finally {
    merge.delete();
  }
}

/**
 * `fuzzy`, its result checked: OpenCascade can hand back a near empty solid, or an inside-out one beside the body,
 * without an error (hasi's shell less a slab of itself, and less a pin through a damaged spot of it, 2026-11-18).
 * Solids without volume (slivers) are left out. A wrong cut is made again as the body less what it shares with the
 * tool (exact), taken if sound and cutting something; else an error, so no wrong solid goes on.
 */
function checked(shape: Shape3D, tool: Shape3D, op: 'union' | 'subtract' | 'intersect', glue: boolean): Shape3D {
  const [a, b] = [measureVolume(shape), measureVolume(tool)];
  const near = 1e-4 * Math.max(Math.abs(a), Math.abs(b)) + 1e-3;
  // a cut takes at most the tool's volume, a join at least the larger one's, an intersection at most the smaller one's
  const fits = (v: number) => (op === 'subtract' ? v <= a + near && v >= a - b - near : op === 'union' ? v >= Math.max(a, b) - near && v <= a + b + near : v >= -near && v <= Math.min(a, b) + near);
  /** `out` without its slivers; null: wrong (an inside-out solid, or a volume it cannot have), or `again` and not sound or cutting nothing. */
  const kept = (out: Shape3D, again = false): Shape3D | null => {
    const solids = solidsOf(out);
    const vs = solids.map(measureVolume);
    const real = solids.filter((s, i) => Math.abs(vs[i]) > 1e-3 || (s.delete(), false));
    const v = vs.reduce((sum, x) => sum + x, 0);
    if (vs.some((x) => x < -1e-3) || !fits(v) || (again && (a - v < near || !valid(out)))) return real.forEach((s) => s.delete()), out.delete(), null;
    if (real.length === solids.length) return real.forEach((s) => s.delete()), out;
    out.delete();
    return real.length === 1 ? real[0] : (makeCompound(real) as unknown as Shape3D);
  };
  const first = kept(fuzzy(shape, tool, op, glue));
  if (first) return first;
  const again =
    op === 'subtract' &&
    attempt(() => {
      const shared = fuzzy(shape, tool, 'intersect', false, 0);
      try {
        return kept(fuzzy(shape, shared, 'subtract', false, 0), true);
      } finally {
        shared.delete();
      }
    });
  if (again) return again;
  throw new Error(`the ${op === 'subtract' ? 'cut' : op === 'union' ? 'join' : 'intersection'} came out wrong (OpenCascade; the body may be damaged there)`);
}

/**
 * OpenCascade's boolean of `shape` and `tool` with a fuzzy value of 0.01 µm: faces lying on each other a hair apart count
 * as one. Without it a cut can hand back the body unchanged, with no error (a coated part in the cavity it was cut by,
 * hasi's powerbank); 0.1 µm on every boolean broke the montage block's coat (2026-11-14). `glue`: they only touch along faces.
 */
function fuzzy(shape: Shape3D, tool: Shape3D, op: 'union' | 'subtract' | 'intersect', glue: boolean, fuzz = 1e-5): Shape3D {
  const oc = getOC();
  const algo = op === 'union' ? new oc.BRepAlgoAPI_Fuse() : op === 'subtract' ? new oc.BRepAlgoAPI_Cut() : new oc.BRepAlgoAPI_Common();
  const [args, tools] = [new oc.NCollection_List_TopoDS_Shape(), new oc.NCollection_List_TopoDS_Shape()];
  args.Append(shape.wrapped);
  tools.Append(tool.wrapped);
  const progress = new oc.Message_ProgressRange();
  try {
    algo.SetArguments(args);
    algo.SetTools(tools);
    if (fuzz) algo.SetFuzzyValue(fuzz);
    if (glue) algo.SetGlue(oc.BOPAlgo_GlueEnum.BOPAlgo_GlueShift);
    algo.Build(progress);
    if (algo.HasErrors()) throw new Error(`the ${op === 'subtract' ? 'cut' : op === 'union' ? 'join' : 'intersection'} failed`);
    return owned(algo.Shape());
  } finally {
    [algo, args, tools, progress].forEach((x) => x.delete());
  }
}

/** How far apart (mm, radians) two faces may lie and still merge into one: well below anything drawn or printed. */
const MERGE = { mm: 1e-5, rad: 1e-8 };

/** Keeps one side of the cutter (see `SplitFeature`): the body against a solid that fills that side far beyond it. */
function split(shape: Shape3D | null, s: Of<'split'>): Shape3D {
  if (!shape) throw new Error('nothing to cut yet');
  const b = shape.boundingBox;
  const far = 2 * (Math.hypot(b.width, b.height, b.depth) + Math.hypot(...b.center)) + 10;
  const kept = cutterSide(s.cutter, far);
  try {
    const out = s.side === 1 ? shape.intersect(kept) : shape.cut(kept);
    if (!out.faces.length) throw new Error('the cut keeps nothing of the body on this side');
    return out;
  } finally {
    kept.delete();
  }
}

/** The solid on the cutter's kept side (+1), `far` mm beyond everything: past a plane, left of a line, inside a shape, ball or cylinder. */
function cutterSide(c: Of<'split'>['cutter'], far: number): Shape3D {
  if (c.kind === 'shape') throw new Error('its cutting shape is not found');
  if (c.kind === 'sphere' || c.kind === 'cylinder') {
    const r = c.d / 2 + c.offset;
    if (r <= 0) throw new Error(`the ${c.kind === 'sphere' ? 'ball' : 'cylinder'} has no size`);
    return c.kind === 'sphere' ? makeSphere(r).translate(...c.c) : makeCylinder(r, c.h, c.c, c.dir);
  }
  if (c.kind === 'plane') {
    const f = cutPlane(c);
    return drawRectangle(2 * far, 2 * far).sketchOnPlane(new Plane(f.o, f.x, f.n)).extrude(far) as Shape3D;
  }
  const { frame: f, profile: p } = c;
  if (lifted(p)) throw new Error('a 3D line cannot cut: only one in its plane');
  const line = p.kind === 'line' ? movedLine(p, c.offset) : null;
  return (line ? leftOf(line, far) : drawing(p)).sketchOnPlane(new Plane(add(f.o, scale(f.n, -far)), f.x, f.n)).extrude(2 * far) as Shape3D;
}

/** The region left of an open line (plane coordinates), its ends drawn on `far` mm and closed far to the left. */
function leftOf(line: { pts: [number, number][]; curves?: (Curve | null)[] }, far: number): Drawing {
  const unit = ([x, y]: [number, number]): [number, number] => [x / (Math.hypot(x, y) || 1), y / (Math.hypot(x, y) || 1)];
  const { pts, curves } = line;
  const n = pts.length - 1;
  const d0 = unit(sideDirs(pts[0], curves?.[0], pts[1])[0]);
  const d1 = unit(sideDirs(pts[n - 1], curves?.[n - 1], pts[n])[1]);
  const start: [number, number] = [pts[0][0] - d0[0] * far, pts[0][1] - d0[1] * far];
  const end: [number, number] = [pts[n][0] + d1[0] * far, pts[n][1] + d1[1] * far];
  return sidesDrawn(draw(start).lineTo(pts[0]), line).lineTo(end).lineTo([end[0] - d1[1] * far, end[1] + d1[0] * far]).lineTo([start[0] - d0[1] * far, start[1] + d0[0] * far]).close();
}

/**
 * What picked edges are now, as polylines. One stays where it was while an edge lies on it between a face it knew;
 * else it takes the edge that looks like it (straight along the same way between faces facing the same ways, or curved
 * beside a face facing the same way), if that one is clearly the nearest in place and length. `lost`: how many are neither. Left out ones (`skip`) are dropped.
 */
function pickedNow(shape: Shape3D, rule: Exclude<EdgeRule, string>, skip: V3[], tol = 0.05) {
  const edges = shape.edges;
  const faces = new Map<number, Shape3D['faces']>();
  // the faces meeting at each edge: known only once an edge has to be told apart
  const facesOf = (e: Edge) => {
    if (!faces.size) for (const f of shape.faces) for (const g of f.edges) faces.set(g.hashCode, [...(faces.get(g.hashCode) ?? []), f]);
    return faces.get(e.hashCode) ?? [];
  };
  const point = (e: Edge, t: number) => e.pointAt(t).toTuple() as V3;
  const normalsOf = (e: Edge) => facesOf(e).map((f) => f.normalAt(e.pointAt(0.5)).toTuple() as V3);
  const straight = (pts: V3[]) => pts.every((p) => Math.hypot(...cross(sub(p, pts[0]), norm(sub(pts.at(-1)!, pts[0])))) < tol);
  const facing = (a: V3, b: V3) => dot(norm(a), norm(b)) > 0.995;
  const lengthOf = (pts: V3[]) => pts.slice(1).reduce((sum, p, k) => sum + Math.hypot(...sub(p, pts[k])), 0);
  const lines: V3[][] = [];
  let lost = 0;
  rule.pts.forEach((pts, k) => {
    const line = pts.flat();
    if (skip.some((p) => toLine(p, line, false) < tol)) return;
    const on = edges.filter((e) => [0, 0.5, 1].every((t) => toLine(point(e, t), line, false) < tol));
    const want = rule.normals?.[k] ?? [];
    if (!want.length || on.some((e) => normalsOf(e).some((n) => want.some((w) => facing(n, w))))) return on.length ? void lines.push(pts) : void lost++;
    const [mid, along, curved, long] = [pts[pts.length >> 1], norm(sub(pts.at(-1)!, pts[0])), !straight(pts), lengthOf(pts)];
    const like = edges.flatMap((e) => {
      const sampled = Array.from({ length: 9 }, (_, i) => point(e, i / 8));
      if (!straight(sampled) !== curved || (!curved && Math.abs(dot(along, norm(sub(sampled[8], sampled[0])))) < 0.995)) return [];
      const normals = normalsOf(e);
      // a round face's normal turns along the edge: one face facing the same way is enough there
      if (!(curved ? want.some : want.every).call(want, (w) => normals.some((n) => facing(n, w)))) return [];
      return [{ sampled, far: Math.hypot(...sub(sampled[4], mid)) + Math.abs(lengthOf(sampled) - long) }];
    }).sort((a, b) => a.far - b.far);
    if (like.length && (like.length < 2 || like[1].far > like[0].far * 1.5 + 0.01)) lines.push(like[0].sampled);
    else if (on.length) lines.push(pts);
    else lost++;
  });
  return { lines, lost };
}

function finish(shape: Shape3D | null, s: Of<'finish'>, circles: Circle[], finishing?: Finishing, lostIn = finishing): Shape3D {
  if (!shape) throw new Error('nothing to finish yet');
  positive(s.size, s.mode === 'fillet' ? 'radius' : 'distance');
  // its tight box, once and only when asked for (seconds on a large spline face, e.g. a bulge's)
  let box: [V3, V3] | undefined;
  const bounds = () => (box ??= shape.boundingBox.bounds as [V3, V3]);
  const now = typeof s.edges === 'object' ? pickedNow(shape, s.edges, s.skip) : null;
  if (now?.lost && lostIn) lostIn.lost = { ...lostIn.lost, [s.id]: now.lost };
  const rule = edgeRule(now ? { pts: now.lines } : s.edges, () => [bounds()[0][2], bounds()[1][2]], circles);
  const at = (e: Edge, t: number): V3 => e.pointAt(t).toTuple() as V3;
  const pick = (e: Edge) => rule(e) && !s.skip.some((p) => Math.hypot(...at(e, 0.5).map((v, k) => v - p[k])) < 0.01);
  const picked = shape.edges.filter(pick);
  const count = picked.length;
  if (!count) throw new Error(now ? 'the picked edges are gone' : `no edges match "${s.edges}"`);
  const line = (e: Edge) => Array.from({ length: 9 }, (_, i) => at(e, i / 8));
  const finished = (sizes: number[]) => {
    for (const [k, e] of picked.entries()) finishing?.edges.push({ feature: s.id, size: sizes[k], mid: at(e, 0.5), pts: line(e), base: finishing.bases.length - 1 });
  };
  // `size` of each edge it is given (null: not finished)
  const each = (size: (e: Edge) => number | null) => (s.mode === 'fillet' ? shape.fillet(size) : shape.chamfer(size));
  const sized = (v: number) => each((e) => (pick(e) ? v : null));
  /** The largest size up to `top` that works: the gap halved 10 times (0: none). */
  const largest = (works: (v: number) => boolean, top: number) => {
    if (works(top)) return top;
    let [lo, hi] = [0, top];
    for (let k = 0; k < 10; k++) {
      const mid = (lo + hi) / 2;
      if (works(mid)) lo = mid;
      else hi = mid;
    }
    return lo;
  };
  // OpenCascade can hand back a broken solid instead of failing: sound only if valid and within the body's box (a
  // fillet or chamfer only takes from corners or fills them, never reaches beyond). Face by face, as the whole tight box
  // would tell: faces left as they were pass, others by their quick box, the tight one only where that reaches out (a
  // spline face's quick box can reach far out, its tight one takes long)
  let before: Map<number, BRepFace[]> | undefined;
  const kept = (f: BRepFace) => (before ??= shape.faces.reduce((m, g) => m.set(g.hashCode, [...(m.get(g.hashCode) ?? []), g]), new Map<number, BRepFace[]>())).get(f.hashCode)?.some((g) => g.isSame(f));
  const inside = (f: BRepFace, tight: boolean) => {
    const [lo, hi] = bounds();
    const [a, b] = tight ? f.boundingBox.bounds : quickBox(f);
    return [0, 1, 2].every((k) => a[k] > lo[k] - 1e-3 && b[k] < hi[k] + 1e-3);
  };
  const sound = (out: Shape3D) => valid(out) && out.faces.every((f) => kept(f) || inside(f, false) || inside(f, true));
  const tried = (make: () => Shape3D) => {
    try {
      const out = make();
      const ok = sound(out);
      out.delete();
      return ok;
    } catch {
      return false;
    }
  };
  try {
    // broken from a sound solid: as if it failed (a broken one to start with stays as it was)
    const out = sized(s.size);
    if (!valid(out) && valid(shape)) {
      out.delete();
      throw new Error('broken');
    }
    finished(picked.map(() => s.size));
    return out;
  } catch {
    // too big for some edges: each as big as it takes on its own (as a sketch's corners), the others as asked
    const mids = picked.map((e) => at(e, 0.5));
    const own = (k: number) => (e: Edge) => Math.hypot(...at(e, 0.5).map((v, i) => v - mids[k][i])) < 1e-6;
    const sizing = (size: (k: number) => number) => (e: Edge) => {
      const k = picked.findIndex((_, i) => own(i)(e));
      return k < 0 ? null : size(k);
    };
    const works = (size: (i: number) => number) => tried(() => each(sizing(size)));
    // sizes that work, kept (and the capped edges told), else null
    const memo = `${s.id} ${s.mode} ${s.size} ${shape.faces.length} ${[...quickBox(shape).flat(), ...mids.flat()].map((v) => v.toFixed(4))}`;
    const done = (sizes: number[]) => {
      const out = each(sizing((k) => sizes[k]));
      if (!sound(out)) return out.delete(), null;
      finished(sizes);
      const capped = picked.flatMap((e, k) => (sizes[k] < s.size - 1e-9 ? [{ pts: line(e), normals: normalsAt(shape, e), max: sizes[k] }] : []));
      if (capped.length && lostIn) lostIn.capped = { ...lostIn.capped, [s.id]: capped };
      if (sizesFound.size >= 300) sizesFound.delete(sizesFound.keys().next().value!);
      sizesFound.set(memo, sizes);
      return out;
    };
    // the sizes found for these edges on this body before (each try seconds on a big body)
    const known = sizesFound.get(memo);
    const again = known && done(known);
    if (again) return again;
    // the largest size all take together (the old clamp): nothing ends up smaller than that
    const common = largest((v) => works(() => v), s.size);
    if (count <= CAPPED_MOST && common > 0) {
      const sizes = picked.map(() => common);
      if (count > 1) {
        // each alone (one that takes nothing alone, as a seam, only works with its neighbours: the common size)
        const alone = picked.map((_, k) => largest((v) => tried(() => each((e) => (own(k)(e) ? v : null))), s.size) || common);
        // all grow together from the common size (as water rises): each round the highest level the growing ones reach
        // together; one at its own largest, or that cannot grow a step beside the others, stays (a 1 % step)
        const top = alone.map((v) => Math.min(v, s.size));
        let growing = [...picked.keys()].filter((i) => top[i] > common + 1e-9);
        for (let round = 0; growing.length && round < 12; round++) {
          const raised = (t: number) => (i: number) => (growing.includes(i) ? Math.min(top[i], Math.max(sizes[i], t)) : sizes[i]);
          const from = Math.min(...growing.map((i) => sizes[i]));
          const to = Math.max(...growing.map((i) => top[i]));
          let level = to;
          if (!works(raised(to))) {
            let [lo, hi] = [from, to];
            for (let n = 0; n < 8; n++) {
              const mid = (lo + hi) / 2;
              if (works(raised(mid))) lo = mid;
              else hi = mid;
            }
            level = lo;
          }
          const now = picked.map((_, i) => raised(level)(i));
          now.forEach((v, i) => (sizes[i] = v));
          const step = s.size / 100;
          const before = growing.length;
          growing = growing.filter((i) => sizes[i] < top[i] - 1e-9 && works((j) => (j === i ? Math.min(top[i], sizes[i] + step) : sizes[j])));
          if (level <= from + 1e-9 && growing.length === before) break; // no way up together: as they are
        }
      }
      const out = done(sizes);
      if (out) return out;
    }
    finished(picked.map(() => s.size));
    throw new FeatureError(s.id, `${s.mode} on ${count} edges failed (size too large?${s.baked || typeof s.edges === 'object' ? '' : ' Bake it to leave edges of later cuts sharp'})`, common || undefined);
  }
}

/** A shape's quick box: from its curves' and surfaces' control points, never smaller than its tight one. */
function quickBox(shape: { wrapped: TopoDS_Shape }): [V3, V3] {
  const oc = getOC();
  const box = new oc.Bnd_Box();
  oc.BRepBndLib.Add(shape.wrapped, box, false);
  const [lo, hi] = [box.CornerMin(), box.CornerMax()];
  const out: [V3, V3] = [[lo.X(), lo.Y(), lo.Z()], [hi.X(), hi.Y(), hi.Z()]];
  lo.delete();
  hi.delete();
  box.delete();
  return out;
}

/** How many edges a finish too big for some is still sized edge by edge (each one tried alone first). */
const CAPPED_MOST = 64;

/** Sizes a finish too big for some edges ended up with, by finish, its edges and the body's quick box (see `finish`): in this worker, the newest 300. */
const sizesFound = new Map<string, number[]>();

/** The normals of the faces meeting at edge `e` of `shape`, at its middle. */
function normalsAt(shape: Shape3D, e: Edge): V3[] {
  return shape.faces.filter((f) => f.edges.some((g) => g.isSame(e))).map((f) => f.normalAt(e.pointAt(0.5)).toTuple() as V3);
}

function edgeRule(rule: EdgeRule, heights: () => [bottom: number, top: number], circles: Circle[], tol = 0.05): (e: Edge) => boolean {
  if (typeof rule === 'object') {
    // picked edges: its ends and middle lie on one of their polylines
    const lines = rule.pts.map((pts) => pts.flat());
    return (e) => lines.some((line) => [0, 0.5, 1].every((t) => toLine(e.pointAt(t).toTuple() as V3, line, false) < tol));
  }
  return (e) => {
    const [[x0, y0, z0], [x1, y1, z1]] = e.boundingBox.bounds;
    const vertical = x1 - x0 < EPS && y1 - y0 < EPS;
    if (vertical && circles.some(([cx, cy, r]) => Math.abs(Math.hypot(x0 - cx, y0 - cy) - r) < EPS)) return false;
    const at = (z: number) => Math.abs(z0 - z) < EPS && Math.abs(z1 - z) < EPS;
    switch (rule) {
      case 'all':
        return true;
      case 'vertical':
        return vertical;
      case 'top':
        return at(heights()[1]);
      case 'bottom':
        return at(heights()[0]);
    }
  };
}
