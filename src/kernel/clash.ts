import { getOC, makeVertex, measureDistanceBetween, measureVolume, type Face, type Shape3D } from 'replicad';
import { turned, type Place, type V3 } from '../doc/frames';
import { grownShape, moveBy, placeShape, swept, type Sweep } from './build';
import type { Solid } from './measure';

/**
 * What to check: `of` against all `bodies` as they are placed, each of `of` grown by `clearance` (0: only real overlaps);
 * then each joint in `motions` through its positions, one at a time: the bodies it moves against those it does not.
 */
export type ClashAsk = {
  bodies: { id: string; place: Place }[];
  of: string[];
  clearance: number;
  /** What moves is what `places` names, the same in every step; `sweep`: its way from the first step to the last, in the world. */
  motions: { joint: string; sweep: Sweep; steps: { value: number; places: Record<string, Place> }[] }[];
  ignore: string[];
};
/** Two bodies overlapping, within the clearance: the shared part in the world (a joint's: all it ever shares on the way); `joint` and `value`: where it starts; `closest`: their real distance there. */
export type ClashHit = { a: string; b: string; volume: number; joint?: string; value?: number; closest?: number; vertices: Float32Array; indices: Uint32Array };
/** The clearance zone around a body, in the world. */
export type ClashZone = { id: string; vertices: Float32Array; indices: Uint32Array };
/**
 * `sweeps`: the space what a joint moves goes through; `failed`: bodies that could not grow (no zone; their distances
 * measured instead, on a joint's way only overlaps); `unchecked`: pairs OpenCascade's boolean failed at (nothing found).
 */
export type ClashResult = { hits: ClashHit[]; zones: ClashZone[]; sweeps: ClashZone[]; failed: string[]; unchecked?: number; stopped?: boolean };

export const pairKey = (a: string, b: string) => [a, b].sort().join(' ');

function merged(parts: { vertices: Float32Array; indices: Uint32Array }[]) {
  const [nv, ni] = [parts.reduce((n, p) => n + p.vertices.length, 0), parts.reduce((n, p) => n + p.indices.length, 0)];
  const [vertices, indices] = [new Float32Array(nv), new Uint32Array(ni)];
  let [v, i] = [0, 0];
  for (const p of parts) {
    vertices.set(p.vertices, v);
    for (let k = 0; k < p.indices.length; k++) indices[i + k] = p.indices[k] + v / 3;
    v += p.vertices.length;
    i += p.indices.length;
  }
  return { vertices, indices };
}

/** Touching does not count (mm³). */
const NOTHING = 1e-3;

function meshed(shape: Shape3D) {
  const m = shape.mesh({ tolerance: 0.05, angularTolerance: 0.2 });
  return { vertices: new Float32Array(m.vertices), indices: new Uint32Array(m.triangles) };
}

/** A box around `shape`, quick: from its surfaces' control points, never smaller than it. An exact box (`boundingBox`) took up to 1 s on LIO bodies. */
function roughBox(shape: Shape3D) {
  const oc = getOC();
  const box = new oc.Bnd_Box();
  oc.BRepBndLib.Add(shape.wrapped, box, false);
  const [lo, hi] = [box.CornerMin(), box.CornerMax()];
  const out = [[lo.X(), lo.Y(), lo.Z()], [hi.X(), hi.Y(), hi.Z()]];
  [box, lo, hi].forEach((x) => x.delete());
  return out;
}

const apart = (u: Shape3D, v: Shape3D) => !overlap(roughBox(u), roughBox(v), 0);

/** The box around `lo`..`hi` turned and moved by `place`, from its corners (a bit bigger when turned). */
function boxAt([lo, hi]: number[][], { axis, angle, offset }: Place) {
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (const x of [lo[0], hi[0]])
    for (const y of [lo[1], hi[1]])
      for (const z of [lo[2], hi[2]]) turned([x, y, z], unit(axis), angle).forEach((v, k) => ((min[k] = Math.min(min[k], v + offset[k])), (max[k] = Math.max(max[k], v + offset[k]))));
  return [min, max];
}
const unit = (v: V3): V3 => {
  const l = Math.hypot(...v) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};
const overlap = ([a0, a1]: number[][], [b0, b1]: number[][], reach: number) => [0, 1, 2].every((k) => a1[k] + reach >= b0[k] && b1[k] + reach >= a0[k]);

/** How closely `mayMeet` meshes bodies (mm; the mesh strays at most about this far from the faces). */
const MESH = 0.05;
/** Rounding of corners told apart as the same (mm). */
const MARGIN = 1e-3;
/** How near two meshes may come with their faces still apart: both meshes' stray, doubled for safety, and the rounding. */
const SLACK = 4 * MESH + MARGIN;

/** Where `place` takes a body's own coordinates: `p` → `turn` · `p` + `offset` (`turn` row by row). */
function frameOf({ axis, angle, offset }: Place) {
  const turn = ([[1, 0, 0], [0, 1, 0], [0, 0, 1]] as V3[]).map((e) => turned(e, unit(axis), angle));
  return { turn: [0, 1, 2].map((r) => turn.map((c) => c[r])), offset };
}

/**
 * A body for `mayMeet`, in its own coordinates: its mesh's triangles (corners, boxes) sorted into a grid; one corner of
 * each part its faces make (faces sharing a corner: one part); its solids. Null: a face without corners.
 */
function outlineOf(shape: Shape3D, faces: Face[]) {
  const oc = getOC();
  const parent = faces.map((_, i) => i);
  const root = (i: number): number => (parent[i] === i ? i : (parent[i] = root(parent[i])));
  const corner = new Map<string, number>();
  const first: V3[] = [];
  for (const [i, face] of faces.entries()) {
    const corners = new oc.TopExp_Explorer(face.wrapped, oc.TopAbs_ShapeEnum.TopAbs_VERTEX, oc.TopAbs_ShapeEnum.TopAbs_SHAPE);
    for (; corners.More(); corners.Next()) {
      const at = oc.BRep_Tool.Pnt(oc.TopoDS.Vertex(corners.Current()));
      const p: V3 = [at.X(), at.Y(), at.Z()];
      at.delete();
      first[i] ??= p;
      const key = p.map((v) => Math.round(v / MARGIN)).join(' ');
      const k = corner.get(key);
      if (k === undefined) corner.set(key, i);
      else parent[root(k)] = root(i);
    }
    corners.delete();
    if (!first[i]) return null;
  }
  const points = faces.flatMap((_, i) => (root(i) === i ? [first[i]] : []));
  const solids = shape.solids.map((s) => ({ solid: s, box: roughBox(s) }));
  const { vertices, triangles } = shape.mesh({ tolerance: MESH, angularTolerance: 0.2 });
  const n = triangles.length / 3;
  const boxes = new Float64Array(n * 6);
  const box = [[Infinity, Infinity, Infinity], [-Infinity, -Infinity, -Infinity]];
  for (let t = 0; t < n; t++)
    for (let k = 0; k < 3; k++) {
      const vs = [0, 1, 2].map((c) => vertices[triangles[t * 3 + c] * 3 + k]);
      [boxes[t * 6 + k], boxes[t * 6 + 3 + k]] = [Math.min(...vs), Math.max(...vs)];
      [box[0][k], box[1][k]] = [Math.min(box[0][k], boxes[t * 6 + k]), Math.max(box[1][k], boxes[t * 6 + 3 + k])];
    }
  // about a few triangles a cell
  const cell = Math.max(...[0, 1, 2].map((k) => box[1][k] - box[0][k]), 1e-3) / Math.max(1, Math.cbrt(n));
  const grid = new Map<string, number[]>();
  const cellOf = (v: number, k: number) => Math.floor((v - box[0][k]) / cell);
  for (let t = 0; t < n; t++)
    for (let x = cellOf(boxes[t * 6], 0); x <= cellOf(boxes[t * 6 + 3], 0); x++)
      for (let y = cellOf(boxes[t * 6 + 1], 1); y <= cellOf(boxes[t * 6 + 4], 1); y++)
        for (let z = cellOf(boxes[t * 6 + 2], 2); z <= cellOf(boxes[t * 6 + 5], 2); z++) {
          const key = `${x} ${y} ${z}`;
          const list = grid.get(key);
          if (list) list.push(t);
          else grid.set(key, [t]);
        }
  return { vertices, triangles, boxes, box, cellOf, grid, points, solids };
}
type Outline = NonNullable<ReturnType<typeof outlineOf>>;

/**
 * Whether bodies `a` and `b` (outlines, where they are) can share any volume or come within `reach`, without a boolean:
 * only if their meshes come within `SLACK` + `reach`, or a part of one lies inside a solid of the other (with faces
 * that far apart, each part lies wholly inside or outside it).
 */
function mayMeet(a: Outline, b: Outline, pa: Place, pb: Place, reach: number) {
  // the one with fewer triangles goes into the other's coordinates
  if (b.boxes.length > a.boxes.length) [a, b, pa, pb] = [b, a, pb, pa];
  const [fa, fb] = [frameOf(pa), frameOf(pb)];
  /** `p` of `from` in the coordinates of `to`. */
  const into = (p: number[], from: typeof fa, to: typeof fa) => {
    const w = from.turn.map((r, k) => r[0] * p[0] + r[1] * p[1] + r[2] * p[2] + from.offset[k]);
    const d = [0, 1, 2].map((k) => w[k] - to.offset[k]);
    return [0, 1, 2].map((k) => to.turn[0][k] * d[0] + to.turn[1][k] * d[1] + to.turn[2][k] * d[2]) as V3;
  };
  const near = reach + SLACK;
  const moved = Array.from({ length: b.vertices.length / 3 }, (_, i) => into([b.vertices[i * 3], b.vertices[i * 3 + 1], b.vertices[i * 3 + 2]], fb, fa));
  for (let t = 0; t < b.triangles.length / 3; t++) {
    const corners = [0, 1, 2].map((c) => moved[b.triangles[t * 3 + c]]);
    const lo = [0, 1, 2].map((k) => Math.min(...corners.map((c) => c[k])) - near);
    const hi = [0, 1, 2].map((k) => Math.max(...corners.map((c) => c[k])) + near);
    if (!overlap([lo, hi], a.box, 0)) continue;
    const from = lo.map((v, k) => Math.max(a.cellOf(v, k), 0));
    const to = hi.map((v, k) => Math.min(a.cellOf(v, k), a.cellOf(a.box[1][k], k)));
    for (let x = from[0]; x <= to[0]; x++)
      for (let y = from[1]; y <= to[1]; y++)
        for (let z = from[2]; z <= to[2]; z++)
          for (const u of a.grid.get(`${x} ${y} ${z}`) ?? []) if ([0, 1, 2].every((k) => a.boxes[u * 6 + 3 + k] >= lo[k] && a.boxes[u * 6 + k] <= hi[k])) return true;
  }
  const inside = (o: Outline, fo: typeof fa, p: V3, fp: typeof fa) => {
    const own = into(p, fp, fo);
    return o.solids.some(({ solid, box }) => {
      if (!overlap(box, [own, own], near)) return false;
      const dot = makeVertex(own);
      try {
        return measureDistanceBetween(solid, dot) <= near;
      } catch {
        return true; // it cannot tell: the boolean will
      } finally {
        dot.delete();
      }
    });
  };
  return b.points.some((p) => inside(a, fa, p, fb)) || a.points.some((p) => inside(b, fb, p, fa));
}

/** The part `u` and `v` share, if it has any volume. */
function shared(u: Shape3D, v: Shape3D) {
  if (apart(u, v)) return null;
  const common = u.intersect(v) as Shape3D;
  const volume = measureVolume(common);
  if (volume > NOTHING) return { common, volume };
  common.delete();
  return null;
}

/** Thrown at a pause when the check was stopped. */
const STOP = Symbol('stop');

/** `stopped` is asked at pauses, when other messages get their turn: what was found so far comes back. */
export async function clashes(solids: Map<string, Solid>, ask: ClashAsk, stopped: () => boolean = () => false): Promise<ClashResult> {
  const out: ClashResult = { hits: [], zones: [], sweeps: [], failed: [] };
  const unchecked = new Set<string>();
  /** `shared`, for bodies `a` and `b`: a boolean that fails finds nothing, the pair noted. */
  const common = (u: Shape3D, v: Shape3D, a: string, b: string) => {
    try {
      return shared(u, v);
    } catch {
      unchecked.add(pairKey(a, b));
      return null;
    }
  };
  const of = new Set(ask.of);
  const known = ask.bodies.filter((b) => solids.has(b.id));
  const seen = new Set(ask.ignore);
  const held = new Set<Shape3D>();
  const hold = (s: Shape3D) => (held.add(s), s);
  const drop = (s: Shape3D) => (held.delete(s), s.delete());
  let breathed = performance.now();
  const pause = async () => {
    if (performance.now() - breathed < 40) return;
    await new Promise((go) => setTimeout(go));
    breathed = performance.now();
    if (stopped()) throw STOP;
  };
  const at = (shape: Shape3D, place: Place) => placeShape(shape.clone(), place);
  // grown once, in the body's own coordinates
  const grownLocal = new Map<string, Shape3D | null>();
  const grown = (id: string) => {
    if (!grownLocal.has(id)) {
      try {
        grownLocal.set(id, hold(grownShape(solids.get(id)!.shape, ask.clearance, true)));
      } catch {
        grownLocal.set(id, null);
        out.failed.push(id);
      }
    }
    return grownLocal.get(id)!;
  };
  /** Which of a pair gets grown: one being checked. */
  const lead = (a: string, b: string) => (of.has(a) ? [a, b] : [b, a]);
  /** The box around a body where it is, from its own box's corners (a bit bigger when turned): no copying, so most pairs are out at once. */
  const boundsOf = new Map<string, number[][]>();
  const worldBox = (id: string, place: Place) => {
    if (!boundsOf.has(id)) boundsOf.set(id, roughBox(solids.get(id)!.shape));
    return boxAt(boundsOf.get(id)!, place);
  };
  /** Each body's outline (`mayMeet`), made once. */
  const outlines = new Map<string, Outline | null>();
  const outline = (id: string) => {
    if (!outlines.has(id)) {
      const o = outlineOf(solids.get(id)!.shape, solids.get(id)!.faces);
      o?.solids.forEach((s) => hold(s.solid));
      outlines.set(id, o);
    }
    return outlines.get(id)!;
  };
  /** The pair where they are; a hit is noted and the pair is done. */
  const test = async (a: string, b: string, pa: Place, pb: Place) => {
    const reach = ask.clearance + 1e-6;
    if (!overlap(worldBox(a, pa), worldBox(b, pb), reach)) return;
    await pause();
    const [oa, ob] = [outline(a), outline(b)];
    if (oa && ob && !mayMeet(oa, ob, pa, pb, reach)) return;
    const [g, o] = lead(a, b);
    const [pg, po] = g === a ? [pa, pb] : [pb, pa];
    const local = ask.clearance > 0 ? grown(g) : null;
    const [real, other] = [at(solids.get(g)!.shape, pg), at(solids.get(o)!.shape, po)];
    const wide = local ? at(local, pg) : real;
    try {
      const hit = common(wide, other, a, b);
      // not grown (it could not be): the real distance tells, with only an overlap to show
      const closest = !(ask.clearance > 0) ? undefined : hit ? (local ? measureDistanceBetween(real, other) : 0) : local ? Infinity : measureDistanceBetween(real, other);
      if (!hit && !(closest! < ask.clearance)) return;
      seen.add(pairKey(a, b));
      out.hits.push({ a: g, b: o, volume: hit?.volume ?? 0, ...(closest === undefined ? {} : { closest }), ...(hit ? meshed(hit.common) : { vertices: new Float32Array(), indices: new Uint32Array() }) });
      hit?.common.delete();
    } finally {
      real.delete();
      other.delete();
      if (wide !== real) wide.delete();
    }
  };
  try {
    // each joint on its whole way: what it moves, swept, against what it does not, wherever it is now. A clearance grows
    // the still one: the same answer as the moving one grown, and the sweep stays its few plain faces
    for (const { joint, sweep, steps } of ask.motions) {
      const first = steps[0];
      for (const m of known.filter((x) => first?.places[x.id])) {
        const others = known.filter((b) => !first.places[b.id] && !seen.has(pairKey(m.id, b.id)) && (of.has(m.id) || of.has(b.id)));
        // the box of its way, a bit bigger as steps cut the corners of an arc
        const boxes = steps.map((step) => worldBox(m.id, step.places[m.id]));
        const way = [0, 1].map((e) => [0, 1, 2].map((k) => (e ? Math.max : Math.min)(...boxes.map((x) => x[e][k]))));
        const slack = Math.hypot(...[0, 1, 2].map((k) => way[1][k] - way[0][k])) * 0.01;
        const inReach = others.filter((b) => overlap(way, worldBox(b.id, b.place), ask.clearance + slack));
        if (!inReach.length && !of.has(m.id)) continue;
        const placed = at(solids.get(m.id)!.shape, first.places[m.id]);
        const pieces = swept(placed, sweep).map(hold);
        placed.delete();
        if (of.has(m.id) && pieces.length) out.sweeps.push({ id: m.id, ...merged(pieces.map(meshed)) });
        for (const b of inReach) {
          // not grown (it could not be): at least what it overlaps on the way
          const local = (ask.clearance > 0 && grown(b.id)) || solids.get(b.id)!.shape;
          const other = hold(at(local, b.place));
          const parts: ReturnType<typeof meshed>[] = [];
          let volume = 0;
          for (const piece of pieces) {
            await pause();
            const hit = common(piece, other, m.id, b.id);
            if (!hit) continue;
            parts.push(meshed(hit.common));
            volume = Math.max(volume, hit.volume);
            hit.common.delete();
          }
          // where it starts on the way: the first step that hits, then between it and the step before down to 0.1° / 0.1 mm
          let start: { value: number; closest?: number } | null = null;
          const box = worldBox(b.id, b.place);
          for (const [k, step] of steps.entries()) {
            if (!overlap(worldBox(m.id, step.places[m.id]), box, ask.clearance + 1e-6)) continue;
            const moved = hold(at(solids.get(m.id)!.shape, step.places[m.id]));
            const hit = common(moved, other, m.id, b.id);
            if (!hit) {
              drop(moved);
              continue;
            }
            if (!parts.length) parts.push(meshed(hit.common)); // what stays inside it all along: nothing sweeps past it
            volume = Math.max(volume, hit.volume);
            hit.common.delete();
            let [lo, hi] = [steps[k - 1]?.value ?? step.value, step.value];
            let earliest = moved;
            while (hi - lo > 0.1) {
              await pause();
              const mid = (lo + hi) / 2;
              const there = hold(moveBy(moved.clone(), sweep, mid - step.value));
              const touch = common(there, other, m.id, b.id);
              touch?.common.delete();
              if (!touch) {
                drop(there);
                lo = mid;
                continue;
              }
              if (earliest !== moved) drop(earliest);
              [earliest, hi] = [there, mid];
            }
            let closest: number | undefined;
            if (ask.clearance > 0) {
              const real = at(solids.get(b.id)!.shape, b.place);
              closest = measureDistanceBetween(earliest, real);
              real.delete();
            }
            if (earliest !== moved) drop(earliest);
            drop(moved);
            start = { value: hi, closest };
            break;
          }
          drop(other);
          if (!parts.length) continue;
          seen.add(pairKey(m.id, b.id));
          out.hits.push({ a: m.id, b: b.id, volume, joint, ...(start ? { value: start.value, ...(start.closest === undefined ? {} : { closest: start.closest }) } : {}), ...merged(parts) });
        }
        pieces.forEach(drop);
      }
    }
    // as they are now
    for (const [i, a] of known.entries())
      for (const b of known.slice(i + 1)) if (!seen.has(pairKey(a.id, b.id)) && (of.has(a.id) || of.has(b.id))) await test(a.id, b.id, a.place, b.place);
    if (ask.clearance > 0)
      for (const b of known)
        if (of.has(b.id) && grown(b.id)) {
          const zone = at(grown(b.id)!, b.place);
          out.zones.push({ id: b.id, ...meshed(zone) });
          zone.delete();
        }
  } catch (err) {
    if (err !== STOP) throw err;
    out.stopped = true;
  } finally {
    held.forEach((s) => s.delete());
  }
  if (unchecked.size) out.unchecked = unchecked.size;
  return out;
}
