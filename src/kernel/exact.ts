import { EXACT_BOXED, EXACT_MOST } from './limits';
import { nearestOnPath, type EdgePath } from './paths';
import { cast, FaceFinder, getOC, measureArea, measureLength, measureVolume, type Edge, type Face, type Shape3D, type Vector } from 'replicad';

type V3 = [number, number, number];

/**
 * A face's surface, exact (body coordinates): a plane (a point on it, its outward normal), a cylinder (a point on its
 * axis, the axis, radius; `shaft`: material inside), a sphere, else free; on a body of not too many faces also its
 * area and centre of mass (`mid`).
 */
export type ExactFace = ({ kind: 'plane'; at: V3; n: V3 } | { kind: 'cylinder'; at: V3; dir: V3; r: number; shaft: boolean } | { kind: 'sphere'; c: V3; r: number } | { kind: 'free' }) & { area?: number; mid?: V3 };

/**
 * An edge's curve, exact (body coordinates), from end `a` to end `b`: a line, a circle or arc (centre, axis, radius,
 * the point half way along it), an ellipse, else a curve; and its length. An ellipse or curve also as `path`: points on
 * it with its directions there (unit), close enough that the cubic between two (Hermite) stays on it within 1e-6 mm.
 */
export type ExactEdge = ({ kind: 'line' } | { kind: 'circle'; c: V3; n: V3; r: number; mid: V3 } | { kind: 'ellipse'; c: V3; n: V3; x: V3; major: number; minor: number; path: EdgePath } | { kind: 'curve'; path: EdgePath }) & { a: V3; b: V3; length: number };



/** A body's exact data with its mesh: per mesh face group and edge group (in their order), its volume and area, and its tight box (null: too many faces to find it fast; the mesh's stands in). */
export interface Exact {
  faces: ExactFace[];
  edges: ExactEdge[];
  volume: number;
  area: number;
  box: [V3, V3] | null;
}

type Gp = { X(): number; Y(): number; Z(): number; delete(): void };
const v3 = (p: Vector): V3 => [p.x, p.y, p.z];
/** An OpenCascade point or direction read and freed. */
const read = (p: Gp): V3 => {
  const out: V3 = [p.X(), p.Y(), p.Z()];
  p.delete();
  return out;
};

/**
 * The faces or edges of `shape` by hash code (what the mesh groups carry as their ids), in one pass: replicad's
 * `faces` / `edges` compare each one with all before it, which a big import takes minutes for. The caller deletes them.
 */
export function byHash<T extends Face | Edge>(shape: Shape3D, kind: 'face' | 'edge'): Map<number, T> {
  const oc = getOC();
  const explorer = new oc.TopExp_Explorer(shape.wrapped, kind === 'face' ? oc.TopAbs_ShapeEnum.TopAbs_FACE : oc.TopAbs_ShapeEnum.TopAbs_EDGE, oc.TopAbs_ShapeEnum.TopAbs_SHAPE);
  const out = new Map<number, T>();
  try {
    for (; explorer.More(); explorer.Next()) {
      const at = explorer.Current();
      const id = oc.ReplicadShapeHasher.HashCode(at, 2147483647); // as replicad's `hashCode`
      if (!out.has(id)) out.set(id, cast(at) as T);
      at.delete();
    }
  } finally {
    explorer.delete();
  }
  return out;
}

/**
 * The exact data of `shape` for the mesh groups it was meshed into (`faceIds`, `edgeIds`: their ids, the faces' and
 * edges' hash codes); null for a body of more than `most` faces (the mesh stands in, as for an imported mesh).
 */
export function exactOf(...args: Parameters<typeof exactSteps>): Exact | null {
  const steps = exactSteps(...args);
  for (let step = steps.next(); ; step = steps.next()) if (step.done) return step.value;
}

/**
 * `exactOf` in steps: it pauses after each face and edge (a big body takes seconds), for other work to get in. One
 * left midway is ended by `return()` (it frees what it holds).
 */
export function* exactSteps(shape: Shape3D, faceIds: number[], edgeIds: number[], most = EXACT_MOST, boxed = EXACT_BOXED): Generator<void, Exact | null> {
  if (faceIds.length > most) return null;
  const oc = getOC();
  const faces = byHash<Face>(shape, 'face');
  const edges = byHash<Edge>(shape, 'edge');
  try {
    yield;
    // the tight box takes seconds on thousands of faces (6 s on 8000): only below `boxed`
    let corners: [V3, V3] | null = null;
    const measured = faceIds.length <= boxed;
    if (measured) {
      const box = new oc.Bnd_Box();
      oc.BRepBndLib.AddOptimal(shape.wrapped, box, false, false);
      corners = [read(box.CornerMin()), read(box.CornerMax())];
      box.delete();
      yield;
    }
    const volume = measureVolume(shape);
    yield;
    const exact: Exact = { faces: [], edges: [], volume, area: measureArea(shape), box: corners };
    for (const id of faceIds) {
      yield;
      exact.faces.push({ ...faceOf(faces.get(id)), ...(measured ? measuredFace(faces.get(id)) : {}) });
    }
    for (const id of edgeIds) {
      yield;
      exact.edges.push(edgeOf(edges.get(id)));
    }
    return exact;
  } finally {
    for (const s of [...faces.values(), ...edges.values()]) s.delete();
  }
}

/**
 * What surface a face lies on, as a text to compare (to 1 µm; a plane and a round face also which way they face): two
 * faces on one surface have the same. Other surfaces than planes, cylinders and spheres (cones and tori are not bound): their box.
 */
export function surfaceKey(f: Face): string {
  const oc = getOC();
  const s = new oc.BRepAdaptor_Surface(f.wrapped, false);
  const r = (x: number) => Math.round(x * 1000);
  const t = oc.GeomAbs_SurfaceType;
  const k = f.wrapped.Orientation() === oc.TopAbs_Orientation.TopAbs_REVERSED ? -1 : 1;
  // an axis as a direction its first part positive and the point of it nearest the origin
  type Ax = { Location(): Gp; Direction(): Gp; delete(): void };
  const axis = (ax: Ax) => {
    const [p, d] = [read(ax.Location()), read(ax.Direction())];
    ax.delete();
    const way = (d[0] || d[1] || d[2]) < 0 ? -1 : 1;
    const along = p[0] * d[0] + p[1] * d[1] + p[2] * d[2];
    return [...d.map((x) => r(way * x)), ...p.map((x, j) => r(x - along * d[j]))].join();
  };
  try {
    const type = s.GetType();
    if (type === t.GeomAbs_Plane) {
      const pl = s.Plane();
      const ax = pl.Axis();
      pl.delete();
      const [p, d] = [read(ax.Location()), read(ax.Direction())];
      ax.delete();
      return `p${d.map((x) => r(k * x)).join()},${r(p[0] * d[0] + p[1] * d[1] + p[2] * d[2]) * k}`;
    }
    if (type === t.GeomAbs_Cylinder) {
      const c = s.Cylinder();
      const out = `c${axis(c.Axis())},${r(c.Radius())},${k}`;
      c.delete();
      return out;
    }
    if (type === t.GeomAbs_Sphere) {
      const c = s.Sphere();
      const out = `s${read(c.Location()).map(r).join()},${r(c.Radius())},${k}`;
      c.delete();
      return out;
    }
    const box = new oc.Bnd_Box();
    oc.BRepBndLib.Add(f.wrapped, box, false);
    const out = `f${[...read(box.CornerMin()), ...read(box.CornerMax())].map(r).join()}`;
    box.delete();
    return out;
  } finally {
    s.delete();
  }
}

/** A face's area and centre of mass, in one go (empty for none). */
function measuredFace(f: Face | undefined): { area?: number; mid?: V3 } {
  if (!f) return {};
  const oc = getOC();
  const props = new oc.GProp_GProps();
  oc.BRepGProp.SurfaceProperties(f.wrapped, props, 1e-7, true);
  const out = { area: props.Mass(), mid: read(props.CentreOfMass()) };
  props.delete();
  return out;
}

function faceOf(f: Face | undefined): ExactFace {
  if (!f) return { kind: 'free' };
  const type = f.geomType;
  if (type === 'PLANE') {
    const at = f.pointOnSurface(0.5, 0.5);
    return { kind: 'plane', at: v3(at), n: v3(f.normalAt(at)) };
  }
  if (type !== 'CYLINDRE' && type !== 'SPHERE') return { kind: 'free' };
  const surface = new (getOC().BRepAdaptor_Surface)(f.wrapped, false);
  try {
    if (type === 'SPHERE') {
      const s = surface.Sphere();
      const out: ExactFace = { kind: 'sphere', c: read(s.Location()), r: s.Radius() };
      s.delete();
      return out;
    }
    const c = surface.Cylinder();
    const ax = c.Axis();
    const [at, dir, r] = [read(ax.Location()), read(ax.Direction()), c.Radius()];
    ax.delete();
    c.delete();
    // a shaft when its outward normal points away from the axis
    const p = f.pointOnSurface(0.5, 0.5);
    const n = f.normalAt(p);
    const t = (p.x - at[0]) * dir[0] + (p.y - at[1]) * dir[1] + (p.z - at[2]) * dir[2];
    const out = [p.x - at[0] - t * dir[0], p.y - at[1] - t * dir[1], p.z - at[2] - t * dir[2]];
    return { kind: 'cylinder', at, dir, r, shaft: out[0] * n.x + out[1] * n.y + out[2] * n.z > 0 };
  } finally {
    surface.delete();
  }
}

/**
 * A free edge's `EdgePath`: halved until the edge's points a quarter, half and three quarters between two neighbours
 * lie on the cubic through them along their directions (Hermite) within `tol` mm (at most `most` points).
 */
function pathOf(e: Edge, tol = 1e-6, most = 1024): EdgePath {
  const known = new Map<number, [V3, V3]>();
  const read = (t: number) => {
    if (!known.has(t)) {
      const d = v3(e.tangentAt(t));
      const l = Math.hypot(...d) || 1;
      known.set(t, [v3(e.pointAt(t)), [d[0] / l, d[1] / l, d[2] / l]]);
    }
    return known.get(t)!;
  };
  const [at, dir] = [(t: number) => read(t)[0], (t: number) => read(t)[1]];
  const ts = [0, 1];
  for (let k = 0; k + 1 < ts.length && ts.length < most; ) {
    const [u, w] = [ts[k], ts[k + 1]];
    // the edge's points a quarter, half and three quarters along: on the cubic within `tol`
    const piece = { pts: [at(u), at(w)], dirs: [dir(u), dir(w)] };
    const off = [0.25, 0.5, 0.75].some((f) => {
      const q = at(u + (w - u) * f);
      const p = nearestOnPath(piece, q);
      return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) > tol;
    });
    if (off && w - u > 1e-9) ts.splice(k + 1, 0, (u + w) / 2);
    else k++;
  }
  return { pts: ts.map(at), dirs: ts.map(dir) };
}

function edgeOf(e: Edge | undefined): ExactEdge {
  if (!e) return { kind: 'curve', path: { pts: [], dirs: [] }, a: [0, 0, 0], b: [0, 0, 0], length: 0 };
  const ends = { a: v3(e.startPoint), b: v3(e.endPoint), length: measureLength(e) };
  const type = e.geomType;
  if (type === 'LINE') return { kind: 'line', ...ends };
  if (type !== 'CIRCLE' && type !== 'ELLIPSE') return { kind: 'curve', path: pathOf(e), ...ends };
  const curve = new (getOC().BRepAdaptor_Curve)(e.wrapped);
  try {
    if (type === 'CIRCLE') {
      const c = curve.Circle();
      const ax = c.Axis();
      const out: ExactEdge = { kind: 'circle', c: read(c.Location()), n: read(ax.Direction()), r: c.Radius(), mid: v3(e.pointAt(0.5)), ...ends };
      ax.delete();
      c.delete();
      return out;
    }
    const el = curve.Ellipse();
    const [ax, xa] = [el.Axis(), el.XAxis()];
    const out: ExactEdge = { kind: 'ellipse', c: read(el.Location()), n: read(ax.Direction()), x: read(xa.Direction()), major: el.MajorRadius(), minor: el.MinorRadius(), path: pathOf(e), ...ends };
    ax.delete();
    xa.delete();
    el.delete();
    return out;
  } finally {
    curve.delete();
  }
}

/**
 * The edges of `shape`'s face at `at` facing `n` (body coordinates; a point off a round face by its mesh still finds it),
 * loop by loop, its outline first; none: no face there.
 */
export function faceLoops(shape: Shape3D, at: V3, n: V3): ExactEdge[][] {
  for (const tol of [1e-3, 0.1, 0.5]) {
    const near = new FaceFinder().near(at, tol).find(shape);
    const face = near.find((f) => {
      const m = v3(f.normalAt(at));
      return m[0] * n[0] + m[1] * n[1] + m[2] * n[2] > 0.5 * Math.hypot(...m) * Math.hypot(...n);
    }) ?? near[0];
    if (face) return [face.clone().outerWire(), ...face.innerWires()].map((w) => w.edges.map(edgeOf));
  }
  return [];
}

/**
 * Whether a solid is closed (every edge on two faces; a seam twice on its one) and manifold (no edge on more than two),
 * from its own faces and edges, not a mesh of it.
 */
export function solidChecks(shape: Shape3D) {
  const oc = getOC();
  const uses = new Map<number, number>();
  const faces = new oc.TopExp_Explorer(shape.wrapped, oc.TopAbs_ShapeEnum.TopAbs_FACE, oc.TopAbs_ShapeEnum.TopAbs_SHAPE);
  for (; faces.More(); faces.Next()) {
    const face = faces.Current();
    const edges = new oc.TopExp_Explorer(face, oc.TopAbs_ShapeEnum.TopAbs_EDGE, oc.TopAbs_ShapeEnum.TopAbs_SHAPE);
    for (; edges.More(); edges.Next()) {
      const [at, edge] = [edges.Current(), oc.TopoDS.Edge(edges.Current())];
      if (!oc.BRep_Tool.Degenerated(edge)) {
        // a sphere's pole is degenerated
        const id = oc.ReplicadShapeHasher.HashCode(at, 2147483647);
        uses.set(id, (uses.get(id) ?? 0) + 1);
      }
      [at, edge].forEach((s) => s.delete());
    }
    [edges, face].forEach((s) => s.delete());
  }
  faces.delete();
  const counts = [...uses.values()];
  return { closed: counts.length > 0 && counts.every((n) => n >= 2), manifold: counts.every((n) => n <= 2) };
}
