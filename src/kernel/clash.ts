import { getOC, makeVertex, measureDistanceBetween, measureVolume, type Face, type Shape3D } from 'replicad';
import { turned, type Place, type V3 } from '../doc/frames';
import { offsetShape, moveBy, placeShape, swept, type Sweep } from './build';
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
 * measured instead, on a joint's way only overlaps); `unchecked`: pairs OpenCascade failed at (nothing found);
 * `error`: what else failed (what was found still comes back).
 */
export type ClashResult = { hits: ClashHit[]; zones: ClashZone[]; sweeps: ClashZone[]; failed: string[]; unchecked?: number; stopped?: boolean; error?: string };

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

/** A body's mesh for `mayMeet` (made in one worker, it serves them all). */
export type OutlineMesh = { vertices: Float64Array; triangles: Uint32Array };
export function outlineMesh(shape: Shape3D): OutlineMesh {
  const m = shape.mesh({ tolerance: MESH, angularTolerance: 0.2 });
  return { vertices: new Float64Array(m.vertices), triangles: new Uint32Array(m.triangles) };
}

/**
 * A body for `mayMeet`, in its own coordinates: its mesh's triangles (corners, boxes) sorted into a grid; one corner of
 * each part its faces make (faces sharing a corner: one part); its solids. Null: a face without corners.
 */
function outlineOf(shape: Shape3D, faces: Face[], { vertices, triangles }: OutlineMesh) {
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
  const cellOf = (v: number, k: number) => Math.floor((v - box[0][k]) / cell);
  // cells by number: x + `wide` · (y + `deep` · z)
  const [wide, deep] = [cellOf(box[1][0], 0) + 1, cellOf(box[1][1], 1) + 1];
  const grid = new Map<number, number[]>();
  for (let t = 0; t < n; t++)
    for (let x = cellOf(boxes[t * 6], 0); x <= cellOf(boxes[t * 6 + 3], 0); x++)
      for (let y = cellOf(boxes[t * 6 + 1], 1); y <= cellOf(boxes[t * 6 + 4], 1); y++)
        for (let z = cellOf(boxes[t * 6 + 2], 2); z <= cellOf(boxes[t * 6 + 5], 2); z++) {
          const key = x + wide * (y + deep * z);
          const list = grid.get(key);
          if (list) list.push(t);
          else grid.set(key, [t]);
        }
  return { vertices, triangles, boxes, box, cellOf, wide, deep, grid, points, solids };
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
  // plain loops: this runs for every pair whose boxes meet
  const [bt, bo, at, ao] = [fb.turn, fb.offset, fa.turn, fa.offset];
  const moved = new Float64Array(b.vertices.length);
  for (let i = 0; i < moved.length; i += 3) {
    const [x, y, z] = [b.vertices[i], b.vertices[i + 1], b.vertices[i + 2]];
    const d0 = bt[0][0] * x + bt[0][1] * y + bt[0][2] * z + bo[0] - ao[0];
    const d1 = bt[1][0] * x + bt[1][1] * y + bt[1][2] * z + bo[1] - ao[1];
    const d2 = bt[2][0] * x + bt[2][1] * y + bt[2][2] * z + bo[2] - ao[2];
    for (let k = 0; k < 3; k++) moved[i + k] = at[0][k] * d0 + at[1][k] * d1 + at[2][k] * d2;
  }
  const [lo, hi, from, to] = [[0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0]];
  const { box, boxes, grid, wide, deep } = a;
  for (let t = 0; t < b.triangles.length; t += 3) {
    const [p, q, r] = [b.triangles[t] * 3, b.triangles[t + 1] * 3, b.triangles[t + 2] * 3];
    let out = false;
    for (let k = 0; k < 3; k++) {
      lo[k] = Math.min(moved[p + k], moved[q + k], moved[r + k]) - near;
      hi[k] = Math.max(moved[p + k], moved[q + k], moved[r + k]) + near;
      out ||= hi[k] < box[0][k] || box[1][k] < lo[k];
    }
    if (out) continue;
    for (let k = 0; k < 3; k++) [from[k], to[k]] = [Math.max(a.cellOf(lo[k], k), 0), Math.min(a.cellOf(hi[k], k), a.cellOf(box[1][k], k))];
    for (let x = from[0]; x <= to[0]; x++)
      for (let y = from[1]; y <= to[1]; y++)
        for (let z = from[2]; z <= to[2]; z++)
          for (const u of grid.get(x + wide * (y + deep * z)) ?? [])
            if (boxes[u * 6 + 3] >= lo[0] && boxes[u * 6] <= hi[0] && boxes[u * 6 + 4] >= lo[1] && boxes[u * 6 + 1] <= hi[1] && boxes[u * 6 + 5] >= lo[2] && boxes[u * 6 + 2] <= hi[2]) return true;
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
export function shared(u: Shape3D, v: Shape3D) {
  if (apart(u, v)) return null;
  const common = u.intersect(v) as Shape3D;
  const volume = measureVolume(common);
  if (volume > NOTHING) return { common, volume };
  common.delete();
  return null;
}

/** Thrown at a pause when the check was stopped. */
const STOP = Symbol('stop');

const failure = (err: unknown) => (err instanceof Error ? err.message : `OpenCascade error ${err}`);

/** What checks work out per solid (box, mesh, outline, grown shape: for one clearance), kept between checks until `forget`. */
export class ClashMemo {
  private by = new Map<Solid, { box?: number[][]; mesh?: OutlineMesh; outline?: Outline | null; grown?: { by: number; shape: Shape3D | null } }>();
  of(solid: Solid) {
    let m = this.by.get(solid);
    if (!m) this.by.set(solid, (m = {}));
    return m;
  }
  forget(solid: Solid) {
    const m = this.by.get(solid);
    m?.outline?.solids.forEach((s) => s.solid.delete());
    m?.grown?.shape?.delete();
    this.by.delete(solid);
  }
  clear() {
    [...this.by.keys()].forEach((s) => this.forget(s));
  }
}

/**
 * What one pair (`at`: its number, see `checker`) or body (`at`: its index) came to, kept between checks by `key`
 * (what it depends on): `pair`: the pair; `failed`: the body that could not grow; `cached`: only its key, the outcome kept.
 */
export type Outcome = { at: number; key: string; pair?: string; hit?: ClashHit; zone?: ClashZone; failed?: string; unchecked?: true; cached?: true };
/** What one task of a check found (see `checker`); `candidates`: pairs that need a boolean (`lead`: the one grown; `cost`: about how long it takes). */
export type ClashPart = {
  hits: ClashHit[];
  sweeps: ClashZone[];
  failed: string[];
  unchecked: string[];
  pairs: Outcome[];
  zones: Outcome[];
  candidates: { at: number; key: string; lead: string; cost: number }[];
  stopped?: true;
  error?: string;
};

/**
 * A check in tasks, each on its own (several workers can share them): `motions`, the joints; `scan`, pairs `from`..`to`
 * (numbered row by row, a < b, of the bodies there are solids for) to those that need a boolean (`candidates`); `test`
 * those; `zones` of bodies `from`..`to`. Outcomes whose key is in `cached` are not worked out again. `keys`: what each
 * body's solid is (outcomes are kept by it). `boolean`: the shared part of two shapes (a seam for tests).
 * `stopped` is asked at pauses, when other messages get their turn: the task ends with what it found so far.
 */
export function checker(solids: Map<string, Solid>, ask: ClashAsk, memo: ClashMemo, stopped: () => boolean = () => false, keys = new Map<string, string>(), boolean = shared) {
  const of = new Set(ask.of);
  const known = ask.bodies.filter((b) => solids.has(b.id));
  const n = known.length;
  const seen = new Set(ask.ignore);
  /** Where a body is, as text: what its solid is, and its place. */
  const where = new Map(known.map((b) => [b.id, `${keys.get(b.id) ?? b.id} ${JSON.stringify(b.place)}`]));
  let breathed = performance.now();
  const pause = async () => {
    if (performance.now() - breathed < 40) return;
    await new Promise((go) => setTimeout(go));
    breathed = performance.now();
    if (stopped()) throw STOP;
  };
  const at = (shape: Shape3D, place: Place) => placeShape(shape.clone(), place);
  /** Grown once, in the body's own coordinates; null: it cannot grow by the clearance. */
  const grown = (id: string) => {
    const m = memo.of(solids.get(id)!);
    if (m.grown?.by !== ask.clearance) {
      m.grown?.shape?.delete();
      let shape: Shape3D | null = null;
      try {
        // no solid in it (faces only): it cannot grow, and trying took minutes on some STEP files
        if (solids.get(id)!.shape.solids.length) shape = offsetShape(solids.get(id)!.shape, ask.clearance, true);
      } catch {
        // it cannot grow by it
      }
      m.grown = { by: ask.clearance, shape };
    }
    return m.grown.shape;
  };
  /** Which of a pair gets grown: one being checked. */
  const lead = (a: string, b: string) => (of.has(a) ? [a, b] : [b, a]);
  /** The box around a body where it is, from its own box's corners (a bit bigger when turned): no copying, so most pairs are out at once. */
  const worldBox = (id: string, place: Place) => {
    const m = memo.of(solids.get(id)!);
    return boxAt((m.box ??= roughBox(solids.get(id)!.shape)), place);
  };
  /** A body's outline (`mayMeet`), made once. */
  const outline = (id: string) => {
    const s = solids.get(id)!;
    const m = memo.of(s);
    if (m.outline === undefined) m.outline = outlineOf(s.shape, s.faces, (m.mesh ??= outlineMesh(s.shape)));
    return m.outline;
  };
  /** Pairs before row `i`. */
  const rowStart = (i: number) => i * n - (i * (i + 1)) / 2;
  const pairAt = (p: number) => {
    let i = 0;
    while (rowStart(i + 1) <= p) i++;
    return [i, i + 1 + p - rowStart(i)];
  };
  /** Runs a task: what it holds is freed at the end; a stop or an error ends it with what it found. */
  const task = async (work: (part: ClashPart, hold: (s: Shape3D) => Shape3D, drop: (s: Shape3D) => void) => Promise<void>) => {
    const part: ClashPart = { hits: [], sweeps: [], failed: [], unchecked: [], pairs: [], zones: [], candidates: [] };
    const held = new Set<Shape3D>();
    try {
      await work(
        part,
        (s) => (held.add(s), s),
        (s) => (held.delete(s), s.delete()),
      );
    } catch (err) {
      if (err === STOP) part.stopped = true;
      else part.error = failure(err);
    } finally {
      held.forEach((s) => s.delete());
    }
    return part;
  };

  // each joint on its whole way: what it moves, swept, against what it does not, wherever it is now. A clearance grows
  // the still one: the same answer as the moving one grown, and the sweep stays its few plain faces
  const motions = () =>
    task(async (part, hold, drop) => {
      /** `boolean`, for bodies `a` and `b`: one that fails finds nothing, the pair noted. */
      const common = (u: Shape3D, v: Shape3D, a: string, b: string) => {
        try {
          return boolean(u, v);
        } catch {
          part.unchecked.push(pairKey(a, b));
          return null;
        }
      };
      const grownOrNot = (id: string) => {
        const g = grown(id);
        if (!g && !part.failed.includes(id)) part.failed.push(id);
        return g;
      };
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
          if (of.has(m.id) && pieces.length) part.sweeps.push({ id: m.id, ...merged(pieces.map(meshed)) });
          for (const b of inReach) {
            // not grown (it could not be): at least what it overlaps on the way
            const local = (ask.clearance > 0 && grownOrNot(b.id)) || solids.get(b.id)!.shape;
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
            part.hits.push({ a: m.id, b: b.id, volume, joint, ...(start ? { value: start.value, ...(start.closest === undefined ? {} : { closest: start.closest }) } : {}), ...merged(parts) });
          }
          pieces.forEach(drop);
        }
      }
    });

  // as they are now: first without a boolean (boxes, then meshes), then a boolean each
  const scan = (from: number, to: number, cached = new Set<string>()) =>
    task(async (part) => {
      if (from >= to) return;
      const reach = ask.clearance + 1e-6;
      let [i, j] = pairAt(from);
      for (let p = from; p < to; p++, j++) {
        if (j === n) [i, j] = [i + 1, i + 2];
        const [a, b] = [known[i], known[j]];
        const pair = pairKey(a.id, b.id);
        if (seen.has(pair) || !(of.has(a.id) || of.has(b.id)) || !overlap(worldBox(a.id, a.place), worldBox(b.id, b.place), reach)) continue;
        await pause();
        const [g, o] = lead(a.id, b.id);
        const key = `${where.get(g)} ${where.get(o)} ${ask.clearance}`;
        if (cached.has(key)) {
          part.pairs.push({ at: p, key, pair, cached: true });
          continue;
        }
        const [oa, ob] = [outline(a.id), outline(b.id)];
        if (oa && ob && !mayMeet(oa, ob, a.place, b.place, reach)) part.pairs.push({ at: p, key, pair });
        else part.candidates.push({ at: p, key, lead: g, cost: solids.get(a.id)!.faces.length * solids.get(b.id)!.faces.length });
      }
    });
  const test = (list: { at: number; key: string }[]) =>
    task(async (part) => {
      for (const { at: p, key } of list) {
        await pause();
        const [a, b] = pairAt(p).map((k) => known[k]);
        const [g, o] = lead(a.id, b.id);
        const [pg, po] = g === a.id ? [a.place, b.place] : [b.place, a.place];
        const out: Outcome = { at: p, key, pair: pairKey(a.id, b.id) };
        part.pairs.push(out);
        const local = ask.clearance > 0 ? grown(g) : null;
        if (ask.clearance > 0 && !local) out.failed = g;
        const [real, other] = [at(solids.get(g)!.shape, pg), at(solids.get(o)!.shape, po)];
        const wide = local ? at(local, pg) : real;
        try {
          let hit: ReturnType<typeof shared> = null;
          try {
            hit = boolean(wide, other);
          } catch {
            out.unchecked = true;
          }
          // not grown (it could not be): the real distance tells, with only an overlap to show
          const closest = !(ask.clearance > 0) ? undefined : hit ? (local ? measureDistanceBetween(real, other) : 0) : local ? Infinity : measureDistanceBetween(real, other);
          if (hit || closest! < ask.clearance)
            out.hit = { a: g, b: o, volume: hit?.volume ?? 0, ...(closest === undefined ? {} : { closest }), ...(hit ? meshed(hit.common) : { vertices: new Float32Array(), indices: new Uint32Array() }) };
          hit?.common.delete();
        } catch {
          // a distance or mesh that fails: the pair is not checked
          [out.unchecked, out.hit] = [true, undefined];
        } finally {
          real.delete();
          other.delete();
          if (wide !== real) wide.delete();
        }
      }
    });
  const zones = (from: number, to: number, cached = new Set<string>()) =>
    task(async (part) => {
      for (const b of known.slice(from, to)) {
        if (!of.has(b.id)) continue;
        await pause();
        const out: Outcome = { at: known.indexOf(b), key: `${where.get(b.id)} ${ask.clearance}` };
        if (cached.has(out.key)) {
          part.zones.push({ ...out, cached: true });
          continue;
        }
        const g = grown(b.id);
        if (!g) out.failed = b.id;
        else {
          const zone = at(g, b.place);
          try {
            out.zone = { id: b.id, ...meshed(zone) };
          } catch (err) {
            part.error = failure(err);
          } finally {
            zone.delete();
          }
        }
        part.zones.push(out);
      }
    });
  return { motions, scan, test, zones, pairs: rowStart(n - 1), bodies: n, order: known.map((b) => b.id) };
}

/**
 * The result of a check from its tasks' parts (in any order): the joints' hits first, then the pairs' in order (those
 * a joint hits are its), then the zones. `kept`: an outcome by its key (for those `cached`).
 */
export function assemble(parts: ClashPart[], order: string[], kept: (key: string) => Outcome | undefined = () => undefined): ClashResult {
  const own = (o: Outcome) => (o.cached ? { ...kept(o.key)!, at: o.at } : o);
  const byJoint = parts.flatMap((p) => p.hits);
  const jointPairs = new Set(byJoint.map((h) => pairKey(h.a, h.b)));
  const pairs = parts.flatMap((p) => p.pairs.map(own)).filter((o) => !jointPairs.has(o.pair!)).sort((x, y) => x.at - y.at);
  const zones = parts.flatMap((p) => p.zones.map(own)).sort((x, y) => x.at - y.at);
  const failed = new Set([...parts.flatMap((p) => p.failed), ...[...pairs, ...zones].flatMap((o) => (o.failed ? [o.failed] : []))]);
  const unchecked = new Set([...parts.flatMap((p) => p.unchecked), ...pairs.flatMap((o) => (o.unchecked ? [o.pair!] : []))]);
  const errors = [...new Set(parts.flatMap((p) => (p.error ? [p.error] : [])))];
  return {
    hits: [...byJoint, ...pairs.flatMap((o) => (o.hit ? [o.hit] : []))],
    zones: zones.flatMap((o) => (o.zone ? [o.zone] : [])),
    sweeps: parts.flatMap((p) => p.sweeps),
    failed: order.filter((id) => failed.has(id)),
    ...(unchecked.size ? { unchecked: unchecked.size } : {}),
    ...(parts.some((p) => p.stopped) ? { stopped: true } : {}),
    ...(errors.length ? { error: errors.join('; ') } : {}),
  };
}

/** A whole check in one go (see `checker`). */
export async function clashes(solids: Map<string, Solid>, ask: ClashAsk, stopped: () => boolean = () => false, boolean = shared): Promise<ClashResult> {
  const memo = new ClashMemo();
  const c = checker(solids, ask, memo, stopped, undefined, boolean);
  try {
    const parts: ClashPart[] = [];
    const steps = [() => c.motions(), () => c.scan(0, c.pairs), () => c.test(parts[1].candidates), () => (ask.clearance > 0 ? c.zones(0, c.bodies) : null)];
    for (const step of steps) {
      if (parts.some((p) => p.stopped)) break;
      const part = await step();
      if (part) parts.push(part);
    }
    return assemble(parts, c.order);
  } finally {
    memo.clear();
  }
}
