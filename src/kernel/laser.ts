import { assembleWire, basicFaceExtrusion, drawRectangle, FaceFinder, getOC, makeFace, makeLine, measureArea, measureVolume, Plane, Vector, type Edge, type Face, type Shape3D, type Sketch, type Wire } from 'replicad';
import { arcOf, biarcs, grown, offsetPath } from '../doc/profiles';
import { svgOf, type Cut } from '../io/cutfile';
import { buildBody, owned, type BuildFeature } from './build';

type V3 = [number, number, number];
type P2 = [number, number];
const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a: V3): V3 => {
  const l = Math.hypot(...a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};


/**
 * An edge flat (`flat`: onto the cut's plane) as points and its sides' arcs: straight by its ends, an arc by its ends
 * and middle (a full circle in halves), anything else as arcs within `tol` mm (`biarcs`).
 */
function sidesOf(e: Edge, flat: (p: V3) => P2, tol = 1e-3): { pts: P2[]; curves: ({ mid: P2 } | null)[] } {
  const at = (t: number) => flat(e.pointAt(t).toTuple() as V3);
  if (e.geomType === 'LINE') return { pts: [at(0), at(1)], curves: [null] };
  if (e.geomType === 'CIRCLE') return Math.hypot(at(0)[0] - at(1)[0], at(0)[1] - at(1)[1]) < 1e-9 ? { pts: [at(0), at(0.5), at(1)], curves: [{ mid: at(0.25) }, { mid: at(0.75) }] } : { pts: [at(0), at(1)], curves: [{ mid: at(0.5) }] };
  const dir = (t: number): P2 => {
    const [p, d] = [e.pointAt(t).toTuple() as V3, e.tangentAt(t).toTuple() as V3];
    const [a, b] = [flat(p), flat([p[0] + d[0], p[1] + d[1], p[2] + d[2]])];
    return [b[0] - a[0], b[1] - a[1]];
  };
  return biarcs(at, dir, tol);
}

/**
 * A wire's edges chained into one closed loop (the start not repeated), flat (see `sidesOf`). OpenCascade lists them
 * in no set order or direction: each next one is the edge with an end nearest the loop's end, turned to follow it.
 */
function loopOf(w: Wire, flat: (p: V3) => P2): { pts: P2[]; curves: ({ mid: P2 } | null)[] } {
  const left = w.edges.map((e) => sidesOf(e, flat));
  const out = left.shift()!;
  while (left.length) {
    const end = out.pts.at(-1)!;
    const gap = (p: P2) => Math.hypot(p[0] - end[0], p[1] - end[1]);
    let [best, flip, d] = [0, false, Infinity];
    left.forEach(({ pts }, i) => {
      for (const [p, f] of [[pts[0], false], [pts.at(-1)!, true]] as const) if (gap(p) < d) [best, flip, d] = [i, f, gap(p)];
    });
    const next = left.splice(best, 1)[0];
    out.pts.push(...(flip ? [...next.pts].reverse() : next.pts).slice(1));
    out.curves.push(...(flip ? [...next.curves].reverse() : next.curves));
  }
  return { pts: out.pts.slice(0, -1), curves: out.curves };
}

/**
 * The outline of a body's flat face (through body point `at` facing `n`) and its holes, the outline first, each a loop of
 * points and its sides' arcs (a whole circle as one), in plane coordinates of `frame` (body-local, `x` and `y` along it).
 */
export function faceOutline(features: BuildFeature[], at: V3, n: V3, frame: { o: V3; x: V3; y: V3 }): Cut[] {
  const shape = buildBody(features);
  try {
    const face = new FaceFinder().near(at, 1e-3).find(shape).find((f) => f.geomType === 'PLANE' && dot(unit(f.normalAt(at).toTuple() as V3), unit(n)) > 0.99);
    if (!face) throw new Error('the face is not flat');
    return loopsOf(face, (p) => [dot(sub(p, frame.o), frame.x), dot(sub(p, frame.o), frame.y)]);
  } finally {
    shape.delete();
  }
}

/** A face's outline and holes as cuts (flat: see `sidesOf`), the outline first; a loop of arcs of one circle as that circle. Uses up `f`. */
function loopsOf(f: Face, flatten: (p: V3) => P2): Cut[] {
  return [f.clone().outerWire(), ...f.innerWires()].map((w, k): Cut => {
    const edges = w.edges;
    const { pts, curves } = loopOf(w, flatten);
    // all its edges arcs of one circle: one circle (OpenCascade may split it in two)
    const arc = edges.every((e) => e.geomType === 'CIRCLE') && curves[0] ? arcOf(pts[0], curves[0].mid, pts[1 % pts.length]) : null;
    const round = arc && pts.every((p, i) => Math.abs(Math.hypot(p[0] - arc.c[0], p[1] - arc.c[1]) - arc.r) < 1e-6 && curves[i] && Math.abs(Math.hypot(curves[i]!.mid[0] - arc.c[0], curves[i]!.mid[1] - arc.c[1]) - arc.r) < 1e-6);
    return { hole: k > 0, pts, curves, ...(round ? { circle: { c: arc.c, r: arc.r } } : {}) };
  });
}

/** A point well inside a face (its middle may lie in a hole): the middle of its mesh's biggest triangle. */
function insidePoint(face: Face): V3 {
  new (getOC().BRepMesh_IncrementalMesh)(face.wrapped, 0.5, false, 0.5, false).delete();
  const t = face.triangulation();
  if (!t) return face.center.toTuple() as V3;
  const p = (i: number): V3 => [t.vertices[3 * i], t.vertices[3 * i + 1], t.vertices[3 * i + 2]];
  let best: [V3, number] = [face.center.toTuple() as V3, -1];
  for (let k = 0; k < t.trianglesIndexes.length; k += 3) {
    const [a, b, c] = [p(t.trianglesIndexes[k]), p(t.trianglesIndexes[k + 1]), p(t.trianglesIndexes[k + 2])];
    const area = Math.hypot(...cross(sub(b, a), sub(c, a)));
    if (area > best[1]) best = [[0, 1, 2].map((j) => (a[j] + b[j] + c[j]) / 3) as V3, area];
  }
  return best[0];
}

function facesOf(shape: Shape3D): Face[] {
  return new FaceFinder().find(shape);
}

/**
 * A body's cuts for the laser: a flat face (the one through body point `at` facing `n`; else its biggest) with its
 * holes, at 1:1 in mm; with fillets, chamfers or flat faces at an angle to it (a slanted part), the whole finished body
 * as seen from the face (rounded corners show, rounded or chamfered edges do not shrink it), where its flat faces meet
 * at an angle (as modelled, before fillets and chamfers) as marks; a slanted cut through it from that face (a miter, a
 * bevel) marked where it meets the back. Looking at the face from outside; x as level as possible.
 */
export function laserCuts(features: BuildFeature[], face?: { at: V3; n: V3 }): Cut[] {
  return laserPart(features, face).cuts;
}

/** A body's laser cuts (see `laserCuts`) and its key number's anchor: a point well inside the face, and the way it faces. */
export function laserPart(features: BuildFeature[], face?: { at: V3; n: V3 }): { cuts: Cut[]; anchor: { at: V3; dir: V3 } } {
  const shape = buildBody(features.filter((f) => f.type !== 'finish'));
  const finished = features.some((f) => f.type === 'finish') ? buildBody(features) : null;
  const slices: Shape3D[] = [];
  try {
    const flat = facesOf(shape).filter((f) => f.geomType === 'PLANE');
    if (!flat.length) throw new Error('it has no flat face');
    // the view's point lies about 1e-3 mm near its face (replicad's own 1e-6 misses it far from the origin)
    const picked = face && new FaceFinder().near(face.at, 1e-3).find(shape).find((f) => f.geomType === 'PLANE' && dot(unit(f.normalAt(face.at).toTuple() as V3), unit(face.n)) > 0.99);
    const chosen: Face = picked ?? flat.reduce((a, b) => (measureArea(b) > measureArea(a) ? b : a));
    const o = chosen.center.toTuple() as V3;
    const n = unit(chosen.normalAt(o).toTuple() as V3);
    const u = Math.abs(n[2]) > 0.999 ? ([1, 0, 0] as V3) : unit(cross([0, 0, 1], n));
    const v = cross(n, u);
    // svg y points down
    const flatten = (p: V3): P2 => [dot(sub(p, o), u), -dot(sub(p, o), v)];
    let cut: Face[] = [chosen];
    let marks: Cut[] = [];
    // a body with fillets, chamfers or faces at an angle to it (a slanted part, a round one): the whole of it as seen from the face
    const square = (f: Face) => f.geomType === 'PLANE' && dot(unit(f.normalAt(f.center).toTuple() as V3), n) > 1 - 1e-6;
    if (finished || facesOf(shape).some((f) => sees(f, n) && !square(f))) {
      const whole = finished ?? shape;
      const exact = (f: Face) => ['PLANE', 'CYLINDRE', 'SPHERE'].includes(f.geomType);
      const faces = facesOf(whole);
      cut = projected(whole, faces.filter(exact).flatMap((f) => seen(f, n)), faces.filter((f) => !exact(f)).flatMap((f) => meshSeen(f, n)), n, slices);
      // the angles as modelled: not where fillets and chamfers meet
      marks = creases(flat.filter((f) => sees(f, n)), flatten);
    }
    // a slanted face behind, from the face's edge through to the back (a miter): where it meets the back, seen through
    const facing = (f: Face) => dot(unit(f.normalAt(f.center).toTuple() as V3), n);
    const rim = new Set(chosen.edges.map(edgeKey));
    const backs = flat.filter((f) => facing(f) < -1 + 1e-6);
    const back = new Set(backs.flatMap((f) => f.edges.map(edgeKey)));
    // the sheet's thickness: to its farthest back face
    const thick = backs.length ? Math.max(...backs.map((f) => dot(sub(o, f.center.toTuple() as V3), n))) : undefined;
    for (const f of flat) {
      if (facing(f) >= -1e-6 || facing(f) < -1 + 1e-6 || !f.edges.some((e) => rim.has(edgeKey(e)))) continue;
      for (const e of f.edges) if (back.has(edgeKey(e))) marks.push({ hole: false, ...sidesOf(e, flatten), open: true, mark: true });
    }
    // the outlines and each one's holes
    const cuts = [...marks, ...cut.flatMap((f) => loopsOf(f.clone(), flatten).map((c) => (thick ? { ...c, thick } : c)))];
    return { cuts, anchor: { at: insidePoint(chosen), dir: n } };
  } finally {
    shape.delete();
    finished?.delete();
    for (const s of slices) s.delete();
  }
}

/**
 * What of a flat face, cylinder or sphere `f` looks along `n`: a flat face whole or not at all; a cylinder or sphere cut
 * where it turns away (the plane through its axis or centre, square to `n`), the parts that look that way.
 */
function seen(f: Face, n: V3): Face[] {
  if (f.geomType === 'PLANE') return sees(f, n) ? [f] : [];
  const oc = getOC();
  const surface = new oc.BRepAdaptor_Surface(f.wrapped, false);
  const xyz = (p: { X(): number; Y(): number; Z(): number }): V3 => [p.X(), p.Y(), p.Z()];
  let at: V3;
  let m: V3 = n;
  if (f.geomType === 'SPHERE') at = xyz(surface.Sphere().Location());
  else {
    const ax = surface.Cylinder().Axis();
    const a = unit(xyz(ax.Direction()));
    at = xyz(ax.Location());
    m = sub(n, a.map((v) => v * dot(n, a)) as V3); // square to the axis
  }
  surface.delete();
  if (Math.hypot(...m) < 1e-6) return []; // a cylinder along n: seen edge-on
  m = unit(m);
  const size = 4 * Math.hypot(f.boundingBox.width, f.boundingBox.height, f.boundingBox.depth) + 10;
  const x = Math.abs(m[2]) > 0.999 ? ([1, 0, 0] as V3) : unit(cross([0, 0, 1], m));
  const blade = (drawRectangle(size, size).sketchOnPlane(new Plane(at, x, m)) as Sketch).face();
  const [args, tools] = [new oc.NCollection_List_TopoDS_Shape(), new oc.NCollection_List_TopoDS_Shape()];
  args.Append(f.wrapped);
  tools.Append(blade.wrapped);
  const splitter = new oc.BRepAlgoAPI_Splitter();
  splitter.SetArguments(args);
  splitter.SetTools(tools);
  splitter.Build();
  const parts = splitter.HasErrors() ? [f] : facesOf(owned(splitter.Shape()));
  [splitter, args, tools, blade].forEach((o) => o.delete());
  return parts.filter((p) => dot(unit(p.normalAt(p.pointOnSurface(0.5, 0.5)).toTuple() as V3), n) > 1e-6);
}

/**
 * What of a round face (a torus, spline …) looks along `n`, by its mesh (0.01 mm): the whole face where none of its
 * triangles looks away, else the outline of those that look along n (holes kept), flat on a plane square to n through
 * the face's middle, grown by 0.015 mm (a little more than the mesh's sag) so it overlaps the exact faces beside it (no
 * gap along a curved edge); pieces under 0.1 mm wide (stray triangles) left out.
 */
function meshSeen(f: Face, n: V3): Face[] {
  const grow = 0.015;
  new (getOC().BRepMesh_IncrementalMesh)(f.wrapped, 0.01, false, 0.1, false).delete();
  const t = f.triangulation();
  if (!t) return sees(f, n) ? [f] : [];
  // points merged where they meet (a seam)
  const ids = new Map<string, number>();
  const pts: V3[] = [];
  const id = Array.from({ length: t.vertices.length / 3 }, (_, i) => {
    const p: V3 = [t.vertices[3 * i], t.vertices[3 * i + 1], t.vertices[3 * i + 2]];
    const key = p.map((v) => Math.round(v * 1e6)).join();
    if (!ids.has(key)) ids.set(key, pts.push(p) - 1);
    return ids.get(key)!;
  });
  // the sides of the triangles looking along n used once, each from the triangle's turn (counter-clockwise seen from n)
  const sides = new Map<string, [number, number]>();
  let all = true;
  for (let k = 0; k < t.trianglesIndexes.length; k += 3) {
    const [a, b, c] = [id[t.trianglesIndexes[k]], id[t.trianglesIndexes[k + 1]], id[t.trianglesIndexes[k + 2]]];
    const m = cross(sub(pts[b], pts[a]), sub(pts[c], pts[a]));
    const [along, size] = [dot(m, n), Math.hypot(...m)];
    if (a === b || b === c || c === a || !size) continue;
    // seen edge-on: neither
    if (along <= 1e-3 * size) {
      if (along < -1e-3 * size) all = false;
      continue;
    }
    for (const [p, q] of [[a, b], [b, c], [c, a]]) {
      const key = p < q ? `${p} ${q}` : `${q} ${p}`;
      if (sides.has(key)) sides.delete(key);
      else sides.set(key, [p, q]);
    }
  }
  if (!sides.size) return [];
  if (all) return [f];
  // chained into loops, flat in plane coordinates (e1, e2: e1 × e2 = n)
  const next = new Map<number, number[]>();
  for (const [p, q] of sides.values()) next.set(p, [...(next.get(p) ?? []), q]);
  const e1 = Math.abs(n[2]) > 0.999 ? ([1, 0, 0] as V3) : unit(cross([0, 0, 1], n));
  const e2 = cross(n, e1);
  const loops: { uv: P2[]; area: number }[] = [];
  for (const [start, out] of next)
    while (out.length) {
      const loop = [start];
      for (let at = out.pop()!; at !== start; ) {
        loop.push(at);
        const more = next.get(at);
        if (!more?.length) break;
        at = more.pop()!;
      }
      const uv = loop.map((i): P2 => [dot(pts[i], e1), dot(pts[i], e2)]);
      const area = uv.reduce((s, [x, y], i) => s + x * uv[(i + 1) % uv.length][1] - uv[(i + 1) % uv.length][0] * y, 0) / 2;
      const length = uv.reduce((s, [x, y], i) => s + Math.hypot(uv[(i + 1) % uv.length][0] - x, uv[(i + 1) % uv.length][1] - y), 0);
      if (loop.length > 2 && (2 * Math.abs(area)) / length > 0.1) loops.push({ uv, area });
    }
  const level = n.map((v) => v * dot(f.center.toTuple() as V3, n));
  const wire = (uv: P2[], hole: boolean) => {
    const at = grown(uv, hole ? -grow : grow).map(([x, y]) => [0, 1, 2].map((k) => e1[k] * x + e2[k] * y + level[k]) as V3);
    return assembleWire(at.map((p, i) => makeLine(p, at[(i + 1) % at.length])));
  };
  const inside = ([x, y]: P2, uv: P2[]) => uv.reduce((odd, a, i) => {
    const b = uv[(i + 1) % uv.length];
    return (a[1] > y) !== (b[1] > y) && x < a[0] + ((y - a[1]) * (b[0] - a[0])) / (b[1] - a[1]) ? !odd : odd;
  }, false);
  // outlines counter-clockwise, holes clockwise: each hole in the smallest outline around it
  const outer = loops.filter((l) => l.area > 0).sort((a, b) => a.area - b.area);
  const holes = new Map(outer.map((l) => [l, [] as P2[][]]));
  for (const h of loops.filter((l) => l.area < 0)) {
    const o = outer.find((l) => inside(h.uv[0], l.uv));
    if (o) holes.get(o)!.push(h.uv);
  }
  return outer.map((l) => makeFace(wire(l.uv, false), holes.get(l)!.map((h) => wire(h, true))));
}

/** Whether some of `f` looks along `n` (a flat face all of it; a round one at any of 25 points over it). */
function sees(f: Face, n: V3) {
  if (f.geomType === 'PLANE') return dot(unit(f.normalAt(f.center).toTuple() as V3), n) > 1e-6;
  const at = [0.02, 0.25, 0.5, 0.75, 0.98];
  return at.some((a) => at.some((b) => dot(unit(f.normalAt(f.pointOnSurface(a, b)).toTuple() as V3), n) > 1e-3));
}

/**
 * The faces each pushed along `down` into a prism, fused to `all`; null: none gives a volume. `careful`: one whose fuse
 * loses volume (OpenCascade broke on it) is left out.
 */
function prisms(faces: Face[], down: Vector, all: Shape3D | null = null, careful = false): Shape3D | null {
  for (const f of faces) {
    // a round face seen edge-on in places (a hole's wall) gives no volume, or a broken one: it adds nothing seen
    let prism: Shape3D | null = null;
    try {
      prism = basicFaceExtrusion(f.clone() as Face, down) as Shape3D;
      if (!(Math.abs(measureVolume(prism)) > 1e-6)) throw new Error('flat');
      const next: Shape3D = all ? all.fuse(prism) : prism;
      if (all && careful && measureVolume(next) < measureVolume(all) - 1e-6) throw (next.delete(), new Error('broken'));
      if (all) (all.delete(), prism.delete());
      all = next;
    } catch {
      if (prism !== all) prism?.delete();
    }
  }
  return all;
}

/**
 * `shape` as seen along `n`, flat: each of its faces looking that way (`front`, then those found by mesh, `meshed`;
 * together they cover what is seen) pushed along -n past its lowest point, the faces where they all cross a plane there;
 * where OpenCascade breaks on the meshed ones (less area than without them), without them. Kept in `keep` for deleting.
 */
function projected(shape: Shape3D, front: Face[], meshed: Face[], n: V3, keep: Shape3D[]): Face[] {
  const [lo, hi] = shape.boundingBox.bounds as [V3, V3];
  const along = [0, 1, 2, 3, 4, 5, 6, 7].map((k) => dot([k & 1 ? hi[0] : lo[0], k & 2 ? hi[1] : lo[1], k & 4 ? hi[2] : lo[2]], n));
  const [low, high] = [Math.min(...along), Math.max(...along)];
  const down = new Vector(n.map((x) => -x * (high - low + 2)) as V3);
  // a sheet square to n, 1 mm below the lowest point
  const size = 4 * Math.hypot(...sub(hi, lo)) + 10;
  const x = Math.abs(n[2]) > 0.999 ? ([1, 0, 0] as V3) : unit(cross([0, 0, 1], n));
  const sheet = (drawRectangle(size, size).sketchOnPlane(new Plane(n.map((v) => v * (low - 1)) as V3, x, n)) as Sketch).face();
  const cut = (all: Shape3D) => {
    const flat = all.intersect(sheet);
    keep.push(flat);
    return { faces: facesOf(flat), area: measureArea(flat) };
  };
  const base = prisms(front, down);
  const all = meshed.length ? prisms(meshed, down, base?.clone() ?? null, true) : null;
  try {
    const plain = base && cut(base);
    const more = all && cut(all);
    const best = more && (!plain || more.area > plain.area - 1e-6) ? more : plain;
    if (!best?.faces.length) throw new Error('nothing of it faces that way');
    return best.faces;
  } finally {
    [base, all, sheet].forEach((s) => s?.delete());
  }
}

/** An edge by its ends and middle (4 decimals), the same from both faces it bounds. */
const edgeKey = (e: Edge) => [e.startPoint, e.endPoint, e.pointAt(0.5)].map((p) => p.toTuple().map((v) => v.toFixed(4)).join(' ')).sort().join('|');

/** Where two faces of `front` meet at an angle: open lines, flat (`flatten`), drawn as marks (see `Cut`). */
function creases(front: Face[], flatten: (p: V3) => P2): Cut[] {
  const out: Cut[] = [];
  front.forEach((a, i) => {
    const na = unit(a.normalAt(a.center).toTuple() as V3);
    const mine = new Set(a.edges.map(edgeKey));
    for (const b of front.slice(i + 1)) {
      if (dot(na, unit(b.normalAt(b.center).toTuple() as V3)) > 1 - 1e-6) continue;
      for (const e of b.edges) {
        const k = edgeKey(e);
        if (!mine.has(k)) continue;
        const { pts, curves } = sidesOf(e, flatten);
        out.push({ hole: false, pts, curves, open: true, mark: true });
      }
    }
  });
  return out;
}

/** Cuts moved for the beam's `kerf` (mm wide): the outline out by half of it, holes in, so the part comes out true; arcs stay arcs. */
export function withKerf(cuts: Cut[], kerf: number): Cut[] {
  if (!kerf) return cuts;
  const d = (c: Cut) => (c.hole ? -kerf / 2 : kerf / 2);
  return cuts.map((c) => c.mark ? c : ({ ...c, ...offsetPath({ kind: 'polygon', pts: c.pts, curves: c.curves, r: 0, rot: 0 }, d(c)), ...(c.circle ? { circle: { c: c.circle.c, r: Math.max(0.001, c.circle.r + d(c)) } } : {}) }));
}

/** A laser SVG of a body (see `laserCuts`). */
export const laserSvg = (features: BuildFeature[], margin = 2) => svgOf(laserCuts(features), margin);
