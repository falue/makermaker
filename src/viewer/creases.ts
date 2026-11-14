import * as THREE from 'three';
import { MeshBVH } from 'three-mesh-bvh';
import type { LineMaterial } from 'three/addons/lines/LineMaterial.js';
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js';

const np = new THREE.Vector3();
const nq = new THREE.Vector3();
const dir = new THREE.Vector3();
const e1 = new THREE.Vector3();
const e2 = new THREE.Vector3();
const dp = [0, 0, 0];
const dq = [0, 0, 0];
const ps = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
const qs = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];

/** The unit normal of triangle `t` into `n`; false when it has no area. */
function normal(t: THREE.Vector3[], n: THREE.Vector3) {
  n.crossVectors(e1.subVectors(t[1], t[0]), e2.subVectors(t[2], t[0]));
  const l = n.length();
  return l > 1e-12 && !!n.divideScalar(l);
}

/**
 * Where triangle `t` (distances `d` to the other's plane, snapped to 0 within `eps`) meets that plane, into `out`
 * (2 points), or false: it must cross the plane, or lie on it by one side with the rest behind (inside the other
 * body). Touching from outside (flush faces side by side, a round resting on a plate) gives none.
 */
function meets(t: THREE.Vector3[], d: number[], out: THREE.Vector3[]) {
  const front = d.some((v) => v > 0);
  const back = d.some((v) => v < 0);
  const on = d.filter((v) => v === 0).length;
  if (!back || (!front && on !== 2)) return false;
  let k = 0;
  for (let i = 0; i < 3; i++) {
    const j = (i + 1) % 3;
    if (d[i] === 0) out[k++].copy(t[i]);
    else if (d[i] * d[j] < 0) out[k++].lerpVectors(t[i], t[j], d[i] / (d[i] - d[j]));
  }
  return k === 2;
}

const segP = [new THREE.Vector3(), new THREE.Vector3()];
const segQ = [new THREE.Vector3(), new THREE.Vector3()];

/**
 * The piece where triangles `p` and `q` (outward by their winding) cross, pushed to `out` as two points' xyz; none for
 * triangles in one plane (within `eps`) or only touching (see `meets`).
 */
export function crossTriangles(p: THREE.Vector3[], q: THREE.Vector3[], out: number[], eps = 1e-3) {
  if (!normal(q, nq)) return;
  for (let i = 0; i < 3; i++) dp[i] = Math.abs((dp[i] = nq.dot(e1.subVectors(p[i], q[0])))) < eps ? 0 : dp[i];
  if ((dp[0] > 0 && dp[1] > 0 && dp[2] > 0) || (dp[0] < 0 && dp[1] < 0 && dp[2] < 0) || (!dp[0] && !dp[1] && !dp[2])) return;
  if (!normal(p, np)) return;
  for (let i = 0; i < 3; i++) dq[i] = Math.abs((dq[i] = np.dot(e1.subVectors(q[i], p[0])))) < eps ? 0 : dq[i];
  if (dir.crossVectors(np, nq).lengthSq() < 1e-12 || !meets(p, dp, segP) || !meets(q, dq, segQ)) return;
  // both pieces lie on the planes' common line: their overlap along it
  const [a0, a1] = dir.dot(segP[0]) < dir.dot(segP[1]) ? [segP[0], segP[1]] : [segP[1], segP[0]];
  const [b0, b1] = dir.dot(segQ[0]) < dir.dot(segQ[1]) ? [segQ[0], segQ[1]] : [segQ[1], segQ[0]];
  const lo = dir.dot(a0) > dir.dot(b0) ? a0 : b0;
  const hi = dir.dot(a1) < dir.dot(b1) ? a1 : b1;
  if (dir.dot(hi) - dir.dot(lo) > eps * dir.length()) out.push(lo.x, lo.y, lo.z, hi.x, hi.y, hi.z);
}

/** A mesh's search tree, shared with picking (indirect, as `fastRaycast` builds it). */
const treeOf = (g: THREE.BufferGeometry) => (g.boundsTree ??= new MeshBVH(g, { indirect: true })) as MeshBVH;

/** Where the surfaces of meshes `a` and `b` (placed by `ma`, `mb`) cross: segments as xyz pairs, world. */
export function crossings(a: THREE.BufferGeometry, ma: THREE.Matrix4, b: THREE.BufferGeometry, mb: THREE.Matrix4, eps = 1e-3) {
  const out: number[] = [];
  const toA = ma.clone().invert().multiply(mb);
  treeOf(a).bvhcast(treeOf(b), toA, {
    intersectsTriangles(t1, t2) {
      ps[0].copy(t1.a), ps[1].copy(t1.b), ps[2].copy(t1.c);
      qs[0].copy(t2.a), qs[1].copy(t2.b), qs[2].copy(t2.c);
      crossTriangles(ps, qs, out, eps);
      return false;
    },
  });
  const v = new THREE.Vector3();
  for (let i = 0; i < out.length; i += 3) v.fromArray(out, i).applyMatrix4(ma).toArray(out, i);
  return new Float32Array(out);
}

type Crease = { a: string; b: string; ga: THREE.BufferGeometry; gb: THREE.BufferGeometry; ma: THREE.Matrix4; mb: THREE.Matrix4; line: LineSegments2 | null };

/**
 * The lines where bodies overlapping each other cross (`crossings`), per pair whose boxes overlap; worked out in the
 * background, a slice at a time, when a body changed or moved, and kept for that pair's shapes and places.
 */
export class Creases {
  /** The lines (world), shown by `show`. */
  readonly group = new THREE.Group();
  private placed = new Map<string, { geo: THREE.BufferGeometry; at: THREE.Matrix4 }>();
  private pairs = new Map<string, Crease>();
  private job = 0;

  /**
   * `done`: some lines are new (also when the work is not through yet). `wait`: ms without changes before the work
   * starts (not while dragging). `slice`: ms of work before others get a turn.
   */
  constructor(private done: () => void, private wait = 150, private slice = 8) {}

  /** The bodies' solids as placed now: anything changed starts the work anew. */
  track(solids: [string, THREE.Mesh][]) {
    const same = solids.length === this.placed.size && solids.every(([id, m]) => {
      const p = this.placed.get(id);
      return p && p.geo === m.geometry && p.at.equals(m.matrixWorld);
    });
    if (same) return;
    this.placed = new Map(solids.map(([id, m]) => [id, { geo: m.geometry, at: m.matrixWorld.clone() }]));
    void this.run(++this.job);
  }

  private async run(job: number) {
    await new Promise((go) => setTimeout(go, this.wait));
    if (job !== this.job) return;
    // pairs whose boxes overlap: sorted along x, each against those starting before it ends
    const boxes = [...this.placed].map(([id, p]) => {
      if (!p.geo.boundingBox) p.geo.computeBoundingBox();
      return { id, p, box: p.geo.boundingBox!.clone().applyMatrix4(p.at) };
    });
    boxes.sort((s, t) => s.box.min.x - t.box.min.x);
    const want = new Map<string, [(typeof boxes)[number], (typeof boxes)[number]]>();
    for (let i = 0; i < boxes.length; i++)
      for (let j = i + 1; j < boxes.length && boxes[j].box.min.x <= boxes[i].box.max.x; j++)
        if (boxes[i].box.intersectsBox(boxes[j].box)) {
          const [s, t] = boxes[i].id < boxes[j].id ? [boxes[i], boxes[j]] : [boxes[j], boxes[i]];
          want.set(`${s.id}\n${t.id}`, [s, t]);
        }
    for (const [key, c] of this.pairs) if (!want.has(key)) this.drop(key, c);
    let start = performance.now();
    for (const [key, [s, t]] of want) {
      const c = this.pairs.get(key);
      if (c && c.ga === s.p.geo && c.gb === t.p.geo && c.ma.equals(s.p.at) && c.mb.equals(t.p.at)) continue;
      if (performance.now() - start > this.slice) {
        this.done();
        await new Promise((go) => setTimeout(go));
        if (job !== this.job) return;
        start = performance.now();
      }
      if (c) this.drop(key, c);
      const segs = crossings(s.p.geo, s.p.at, t.p.geo, t.p.at);
      const line = segs.length ? Object.assign(new LineSegments2(new LineSegmentsGeometry().setPositions(segs)), { raycast: () => {}, renderOrder: 1, visible: false }) : null;
      if (line) this.group.add(line);
      this.pairs.set(key, { a: s.id, b: t.id, ga: s.p.geo, gb: t.p.geo, ma: s.p.at, mb: t.p.at, line });
    }
    this.done();
  }

  private drop(key: string, c: Crease) {
    c.line?.removeFromParent();
    c.line?.geometry.dispose();
    this.pairs.delete(key);
  }

  /**
   * Shows the lines in `material` (null: none) between bodies `drawn` gives a solid for, where both lie as worked out
   * (not exploded apart, say); returns those shown with their two solids.
   */
  show(material: LineMaterial | null, drawn: (id: string) => THREE.Mesh | undefined) {
    const shown: [THREE.Mesh, THREE.Mesh, LineSegments2][] = [];
    for (const c of this.pairs.values()) {
      if (!c.line) continue;
      const [a, b] = material ? [drawn(c.a), drawn(c.b)] : [];
      c.line.visible = !!a && !!b && a.geometry === c.ga && b.geometry === c.gb && a.matrixWorld.equals(c.ma) && b.matrixWorld.equals(c.mb);
      if (c.line.visible) (c.line.material = material!), shown.push([a!, b!, c.line]);
    }
    return shown;
  }
}
