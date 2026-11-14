/** Faces flattened and laid out into nets (plain numbers, no OpenCascade): the maths of the unwrap export. */

export type P2 = [number, number];

/** A face meshed and flattened. */
export interface FlatFace {
  /** Its points: x, y, z per node (mm). */
  pts: Float64Array;
  /** Its triangles: 3 nodes each, counter-clockwise seen from outside. */
  tris: Uint32Array;
  /** Its points flat: x, y per node, seen from outside (its triangles counter-clockwise there too). */
  flat: Float64Array;
  /** Its edges shared with other faces: the edge's key, its nodes in order along it. */
  edges: { key: number; nodes: number[] }[];
}

/** A net: faces turned and moved into one flat piece (`m`: cos, sin, dx, dy), and the edges they hang on. */
export interface Island {
  faces: { face: number; m: number[] }[];
  folds: { a: { face: number; nodes: number[] }; b: { face: number; nodes: number[] } }[];
}

const at = (pts: Float64Array, i: number) => [pts[i * 3], pts[i * 3 + 1], pts[i * 3 + 2]];
const sub = (a: number[], b: number[]) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: number[], b: number[]) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a: number[], b: number[]) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const len = (a: number[]) => Math.sqrt(dot(a, a));

/** A triangle in its own plane: its corners' x, y (the first at 0, 0, the second on x) and its area; null: no area. */
function local(pts: Float64Array, a: number, b: number, c: number) {
  const [p, q, r] = [at(pts, a), at(pts, b), at(pts, c)];
  const [u, v] = [sub(q, p), sub(r, p)];
  const n = cross(u, v);
  const area = len(n) / 2;
  if (area < 1e-12) return null;
  const e1 = u.map((x) => x / len(u));
  const e2 = cross(n, e1).map((x) => x / (2 * area));
  return { z: [0, 0, len(u), 0, dot(v, e1), dot(v, e2)], area };
}

/**
 * Least squares conformal map (Lévy et al. 2002): the flat points whose triangles keep their angles as well as can be,
 * two points far apart pinned at their true distance, then scaled to the face's true area. Per triangle with corners
 * z (complex, in its own plane) and flat points U, a conformal map makes Σ (z[j+2] − z[j+1]) · U[j] zero; the sum of
 * their squares over area is least. Solved by conjugate gradients on the normal equations, from the face projected.
 */
export function lscm(pts: Float64Array, tris: Uint32Array): Float64Array {
  const n = pts.length / 3;
  // pins: the point farthest from the first, and the one farthest from that
  const far = (from: number) => {
    let best = from;
    for (let i = 0, d = -1; i < n; i++) {
      const e = len(sub(at(pts, i), at(pts, from)));
      if (e > d) [d, best] = [e, i];
    }
    return best;
  };
  const pa = far(0);
  const pb = far(pa);
  const d = len(sub(at(pts, pb), at(pts, pa)));
  // a start: the points on a plane through both pins, square to the face's mean normal
  const normal = [0, 0, 0];
  for (let t = 0; t < tris.length; t += 3) {
    const [p, q, r] = [at(pts, tris[t]), at(pts, tris[t + 1]), at(pts, tris[t + 2])];
    cross(sub(q, p), sub(r, p)).forEach((x, k) => (normal[k] += x));
  }
  const e1 = sub(at(pts, pb), at(pts, pa)).map((x) => x / (d || 1));
  let e2 = cross(normal, e1);
  e2 = len(e2) > 1e-12 ? e2.map((x) => x / len(e2)) : [e1[1], -e1[0], 0];
  const x = new Float64Array(2 * n);
  for (let i = 0; i < n; i++) {
    const v = sub(at(pts, i), at(pts, pa));
    [x[2 * i], x[2 * i + 1]] = [dot(v, e1), dot(v, e2)];
  }
  [x[2 * pa], x[2 * pa + 1], x[2 * pb], x[2 * pb + 1]] = [0, 0, d, 0];
  const pinned = (k: number) => k >> 1 === pa || k >> 1 === pb;
  // two rows per triangle (the sum's real and imaginary parts), six unknowns each: u, v of its corners
  const cols: number[] = [];
  const vals: number[] = [];
  for (let t = 0; t < tris.length; t += 3) {
    const tri = local(pts, tris[t], tris[t + 1], tris[t + 2]);
    if (!tri) continue;
    const w = 1 / Math.sqrt(tri.area);
    const row = (imag: boolean) => {
      for (let j = 0; j < 3; j++) {
        const [a, b] = [(tri.z[((j + 2) % 3) * 2] - tri.z[((j + 1) % 3) * 2]) * w, (tri.z[((j + 2) % 3) * 2 + 1] - tri.z[((j + 1) % 3) * 2 + 1]) * w];
        const node = tris[t + j];
        // real: a·u − b·v; imaginary: b·u + a·v
        cols.push(2 * node, 2 * node + 1);
        vals.push(imag ? b : a, imag ? a : -b);
      }
    };
    row(false);
    row(true);
  }
  const rows = cols.length / 6;
  const times = (p: Float64Array, out: Float64Array) => {
    for (let r = 0; r < rows; r++) {
      let s = 0;
      for (let k = r * 6; k < r * 6 + 6; k++) if (!pinned(cols[k])) s += vals[k] * p[cols[k]];
      out[r] = s;
    }
  };
  const timesT = (r: Float64Array, out: Float64Array) => {
    out.fill(0);
    for (let i = 0; i < rows; i++) for (let k = i * 6; k < i * 6 + 6; k++) if (!pinned(cols[k])) out[cols[k]] += vals[k] * r[i];
  };
  // the residual of the start (pins included), then CGLS on the free unknowns
  const res = new Float64Array(rows);
  for (let r = 0; r < rows; r++) {
    let s = 0;
    for (let k = r * 6; k < r * 6 + 6; k++) s += vals[k] * x[cols[k]];
    res[r] = -s;
  }
  const s = new Float64Array(2 * n);
  timesT(res, s);
  const p = Float64Array.from(s);
  const q = new Float64Array(rows);
  let gamma = dot2(s, s);
  const first = gamma;
  for (let it = 0; it < 4 * n + 100 && gamma > first * 1e-20 && gamma > 1e-30; it++) {
    times(p, q);
    const alpha = gamma / (dot2(q, q) || 1);
    for (let k = 0; k < 2 * n; k++) if (!pinned(k)) x[k] += alpha * p[k];
    for (let r = 0; r < rows; r++) res[r] -= alpha * q[r];
    timesT(res, s);
    const next = dot2(s, s);
    for (let k = 0; k < 2 * n; k++) p[k] = s[k] + (next / gamma) * p[k];
    gamma = next;
  }
  // its true size: the flat area made the face's
  let [area3, area2] = [0, 0];
  for (let t = 0; t < tris.length; t += 3) {
    area3 += local(pts, tris[t], tris[t + 1], tris[t + 2])?.area ?? 0;
    area2 += signedArea(x, tris[t], tris[t + 1], tris[t + 2]);
  }
  const k = Math.sqrt(area3 / (Math.abs(area2) || 1));
  return x.map((v) => v * k);
}

/**
 * `flat` (from `lscm`) relaxed toward true lengths, as rigid as possible (Liu et al. 2008): per triangle the turn that
 * fits its flat shape best, then the points that fit those turned triangles best (K·x = b: conjugate gradients from
 * where they are, point 0 held), for at most `rounds` rounds while each lowers the misfit by over 3 %. Its size is
 * the one true lengths give (its area within a fraction of a percent of the face's), not scaled. A round that flips a
 * triangle is dropped; the result is kept only where it stretches less than `flat` (`stretchOf`). `flat` is mirrored
 * in place to counter-clockwise first, as `facingOut` does.
 */
export function relax(pts: Float64Array, tris: Uint32Array, flat: Float64Array, rounds = 8): Float64Array {
  facingOut(flat, tris);
  const n = flat.length / 2;
  const m = tris.length / 3;
  // per triangle its area and its corners' gradients in its own plane (corners 0, 0 / x1, 0 / x2, y2; no area: 0)
  const area = new Float64Array(m);
  const grad = new Float64Array(6 * m);
  const diag = new Float64Array(n);
  for (let t = 0; t < m; t++) {
    const tri = local(pts, tris[3 * t], tris[3 * t + 1], tris[3 * t + 2]);
    if (!tri) continue;
    const [x1, x2, y2] = [tri.z[2], tri.z[4], tri.z[5]];
    area[t] = tri.area;
    grad.set([-1 / x1, (x2 - x1) / (x1 * y2), 1 / x1, -x2 / (x1 * y2), 0, 1 / y2], 6 * t);
    for (let j = 0; j < 3; j++) diag[tris[3 * t + j]] += tri.area * (grad[6 * t + 2 * j] ** 2 + grad[6 * t + 2 * j + 1] ** 2);
  }
  // K's diagonal inverted, the conjugate gradients' preconditioner (0: a point held or on no triangle)
  const inv = diag.map((d, i) => (d && i ? 1 / d : 0));
  // a triangle's flat map from its own plane into J: Σ f_j ⊗ g_j (row-major)
  const J = new Float64Array(4);
  const jacobian = (f: Float64Array, t: number) => {
    J.fill(0);
    for (let j = 0; j < 3; j++) {
      const v = 2 * tris[3 * t + j];
      const gx = grad[6 * t + 2 * j];
      const gy = grad[6 * t + 2 * j + 1];
      J[0] += f[v] * gx;
      J[1] += f[v] * gy;
      J[2] += f[v + 1] * gx;
      J[3] += f[v + 1] * gy;
    }
  };
  // per point Σ area · (turn − J(f)) · g_i: b − K·f (rot false: Σ area · J(f) · g_i, K·f); 0 at the held point 0
  const turns = new Float64Array(4 * m);
  const apply = (f: Float64Array, out: Float64Array, rot: boolean) => {
    out.fill(0);
    for (let t = 0; t < m; t++) {
      if (!area[t]) continue;
      jacobian(f, t);
      if (rot) for (let k = 0; k < 4; k++) J[k] = turns[4 * t + k] - J[k];
      for (let j = 0; j < 3; j++) {
        const v = 2 * tris[3 * t + j];
        const gx = area[t] * grad[6 * t + 2 * j];
        const gy = area[t] * grad[6 * t + 2 * j + 1];
        out[v] += J[0] * gx + J[1] * gy;
        out[v + 1] += J[2] * gx + J[3] * gy;
      }
    }
    out[0] = out[1] = 0;
  };
  const flipped = (f: Float64Array) => {
    for (let t = 0; t < m; t++) if (area[t] && signedArea(f, tris[3 * t], tris[3 * t + 1], tris[3 * t + 2]) <= 0 && signedArea(flat, tris[3 * t], tris[3 * t + 1], tris[3 * t + 2]) > 0) return true;
    return false;
  };
  let x = Float64Array.from(flat);
  const [r, p, q] = [new Float64Array(2 * n), new Float64Array(2 * n), new Float64Array(2 * n)];
  let before = Infinity;
  for (let round = 0; round < rounds; round++) {
    // local: each triangle's nearest turn (of a 2 × 2 map: the angle of (a + d, c − b)), and the misfit left
    let misfit = 0;
    for (let t = 0; t < m; t++) {
      if (!area[t]) continue;
      jacobian(x, t);
      const angle = Math.atan2(J[2] - J[1], J[0] + J[3]);
      const [c, s] = [Math.cos(angle), Math.sin(angle)];
      turns.set([c, -s, s, c], 4 * t);
      misfit += area[t] * ((J[0] - c) ** 2 + (J[1] + s) ** 2 + (J[2] - s) ** 2 + (J[3] - c) ** 2);
    }
    if (misfit > before * 0.97) break;
    before = misfit;
    // global: K·x = b by preconditioned conjugate gradients from x
    const next = Float64Array.from(x);
    apply(next, r, true);
    for (let k = 0; k < 2 * n; k++) p[k] = r[k] * inv[k >> 1];
    let gamma = dot2(r, p);
    const first = gamma;
    for (let it = 0; it < 500 && gamma > first * 1e-8 && gamma > 1e-30; it++) {
      apply(p, q, false);
      const alpha = gamma / (dot2(p, q) || 1);
      for (let k = 0; k < 2 * n; k++) {
        next[k] += alpha * p[k];
        r[k] -= alpha * q[k];
      }
      let g = 0;
      for (let k = 0; k < 2 * n; k++) g += r[k] * r[k] * inv[k >> 1];
      for (let k = 0; k < 2 * n; k++) p[k] = r[k] * inv[k >> 1] + (g / gamma) * p[k];
      gamma = g;
    }
    if (flipped(next)) break;
    x = next;
  }
  return stretchOf({ pts, tris, flat: x }) < stretchOf({ pts, tris, flat }) ? x : flat;
}

const dot2 = (a: Float64Array, b: Float64Array) => {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += a[i] * b[i];
  return s;
};

/** A flat triangle's area, positive counter-clockwise. */
const signedArea = (f: Float64Array, a: number, b: number, c: number) => ((f[2 * b] - f[2 * a]) * (f[2 * c + 1] - f[2 * a + 1]) - (f[2 * c] - f[2 * a]) * (f[2 * b + 1] - f[2 * a + 1])) / 2;

/** `flat` mirrored if its triangles run clockwise (most of their area): then seen from outside, as the face is. */
export function facingOut(flat: Float64Array, tris: Uint32Array) {
  let area = 0;
  for (let t = 0; t < tris.length; t += 3) area += signedArea(flat, tris[t], tris[t + 1], tris[t + 2]);
  if (area < 0) for (let i = 0; i < flat.length; i += 2) flat[i] = -flat[i];
  return flat;
}

/**
 * How much a face stretches flat: its worst triangle's length change (0.05: 5 %, either way), triangles of under a
 * tenth of the mean area left out (a sphere's poles are slivers).
 */
export function stretchOf(face: Pick<FlatFace, 'pts' | 'tris' | 'flat'>) {
  const { pts, tris, flat } = face;
  const tri = Array.from({ length: tris.length / 3 }, (_, t) => local(pts, tris[3 * t], tris[3 * t + 1], tris[3 * t + 2]));
  const mean = tri.reduce((s, x) => s + (x?.area ?? 0), 0) / (tri.length || 1);
  let worst = 0;
  tri.forEach((x, t) => {
    if (!x || x.area < mean / 10) return;
    const [a, b, c] = [tris[3 * t], tris[3 * t + 1], tris[3 * t + 2]];
    // the map from the triangle's own plane to flat: J = [f1 − f0, f2 − f0] · [z1 − z0, z2 − z0]⁻¹ (z0 = 0, z1 on x)
    const [f1x, f1y, f2x, f2y] = [flat[2 * b] - flat[2 * a], flat[2 * b + 1] - flat[2 * a + 1], flat[2 * c] - flat[2 * a], flat[2 * c + 1] - flat[2 * a + 1]];
    const [z1, z2x, z2y] = [x.z[2], x.z[4], x.z[5]];
    const [j00, j10] = [f1x / z1, f1y / z1];
    const [j01, j11] = [(f2x - j00 * z2x) / z2y, (f2y - j10 * z2x) / z2y];
    // its singular values: how much it lengthens most and least
    const s = j00 * j00 + j01 * j01 + j10 * j10 + j11 * j11;
    const det = j00 * j11 - j01 * j10;
    const root = Math.sqrt(Math.max(0, s * s - 4 * det * det));
    const [big, small] = [Math.sqrt((s + root) / 2), Math.sqrt(Math.max(0, (s - root) / 2))];
    worst = Math.max(worst, big - 1, 1 - small);
  });
  return worst;
}

/** A triangle side's key, the same either way round (nodes under 2²⁶). */
const sideKey = (a: number, b: number) => Math.min(a, b) * 2 ** 26 + Math.max(a, b);

/** The triangles `keep` of a mesh in connected parts (triangles sharing a side), each with its own points. */
function connected(pts: Float64Array, tris: Uint32Array, keep: number[]): Pick<FlatFace, 'pts' | 'tris'>[] {
  // joined by the sides they share (union–find over the kept triangles)
  const up = keep.map((_, i) => i);
  const root = (i: number): number => (up[i] === i ? i : (up[i] = root(up[i])));
  const by = new Map<number, number>();
  keep.forEach((t, i) => {
    for (let j = 0; j < 3; j++) {
      const [a, b] = [tris[3 * t + j], tris[3 * t + ((j + 1) % 3)]];
      const other = by.get(sideKey(a, b));
      if (other === undefined) by.set(sideKey(a, b), i);
      else up[root(other)] = root(i);
    }
  });
  const groups = new Map<number, number[]>();
  keep.forEach((t, i) => groups.set(root(i), [...(groups.get(root(i)) ?? []), t]));
  return [...groups.values()].map((ts) => {
    const index = new Map<number, number>();
    const out: number[] = [];
    const sub = Uint32Array.from(ts.flatMap((t) => [0, 1, 2].map((j) => {
      const v = tris[3 * t + j];
      if (!index.has(v)) index.set(v, out.push(pts[3 * v], pts[3 * v + 1], pts[3 * v + 2]) / 3 - 1);
      return index.get(v)!;
    })));
    return { pts: Float64Array.from(out), tris: sub };
  });
}

/**
 * The band of a mesh where parameter `k` of `uv` (per point) lies between `lo` and `hi`: its triangles cut along those
 * lines (new points where a side crosses one, shared by the triangles on either side), as a mesh of its own. A corner
 * where `free` says parameter k means nothing (a pole) spans it from one neighbouring corner's value to the other's,
 * one point in space.
 */
function band(pts: Float64Array, uv: Float64Array, tris: Uint32Array, free: Map<number, number>, k: number, lo: number, hi: number): Pick<FlatFace, 'pts' | 'tris'> {
  type Point = { key: string; p: number[]; m: number };
  const out: number[] = [];
  const index = new Map<string, number>();
  const id = (q: Point) => index.get(q.key) ?? (index.set(q.key, out.push(...q.p) / 3 - 1), index.get(q.key)!);
  // a convex polygon's part where `keep` holds, the line at `at` crossed where a side leaves or enters it
  const clip = (poly: Point[], keep: (m: number) => boolean, at: number) =>
    poly.flatMap((a, i) => {
      const b = poly[(i + 1) % poly.length];
      if (keep(a.m) === keep(b.m)) return keep(a.m) ? [a] : [];
      const t = (at - a.m) / (b.m - a.m);
      // at a corner (the line through it, or one point at a pole): that corner, not a second point on it
      const x = a.key === b.key ? { ...a, m: at } : t < 1e-9 ? a : t > 1 - 1e-9 ? b : { key: `${[a.key, b.key].sort().join('|')}@${at}`, p: a.p.map((v, j) => v + (b.p[j] - v) * t), m: at };
      return keep(a.m) ? [a, x] : [x];
    });
  const sub: number[] = [];
  for (let t = 0; t < tris.length; t += 3) {
    const corners = [tris[t], tris[t + 1], tris[t + 2]];
    if (!local(pts, corners[0], corners[1], corners[2])) continue; // no area (two corners at a pole)
    const value = (v: number) => uv[2 * v + k];
    const p = (v: number) => [pts[3 * v], pts[3 * v + 1], pts[3 * v + 2]];
    let poly: Point[] = corners.flatMap((v, j) => {
      if (free.get(v) !== k) return [{ key: String(v), p: p(v), m: value(v) }];
      const key = `pole ${p(v).map((x) => x.toFixed(6))}`;
      return [corners[(j + 2) % 3], corners[(j + 1) % 3]].map((w) => ({ key, p: p(v), m: value(w) }));
    });
    poly = clip(clip(poly, (m) => m >= lo, lo), (m) => m <= hi, hi);
    // a fan from its first corner (none where two corners are one point)
    for (let j = 1; j + 1 < poly.length; j++) {
      const tri = [id(poly[0]), id(poly[j]), id(poly[j + 1])];
      if (new Set(tri).size === 3) sub.push(...tri);
    }
  }
  return { pts: Float64Array.from(out), tris: Uint32Array.from(sub) };
}

/**
 * A face curved both ways cut into gores: bands along one of its surface parameters (`uv`, per point), each flattened
 * (`lscm`, `relax`); 2, 4, 8 … up to `most` of them, until each is under `limit` stretch or doubling hardly helps. Of all tried,
 * the one with the fewest pieces under `limit`, or within a quarter of the least stretch reached. `free`: points where
 * a parameter (0: u, 1: v) means nothing, by point.
 */
export function gores(pts: Float64Array, uv: Float64Array, tris: Uint32Array, free = new Map<number, number>(), limit = 0.05, most = 32) {
  const tries: { parts: Pick<FlatFace, 'pts' | 'tris' | 'flat'>[]; worst: number }[] = [];
  for (const k of [0, 1]) {
    let [lo, hi] = [Infinity, -Infinity];
    for (let i = k; i < uv.length; i += 2) [lo, hi] = [Math.min(lo, uv[i]), Math.max(hi, uv[i])];
    if (hi - lo < 1e-12) continue;
    for (let count = 2; count <= most; count *= 2) {
      const parts = Array.from({ length: count }, (_, i) => band(pts, uv, tris, free, k, lo + ((hi - lo) * i) / count, lo + ((hi - lo) * (i + 1)) / count))
        .flatMap((q) => connected(q.pts, q.tris, Array.from({ length: q.tris.length / 3 }, (_, t) => t)))
        .map((q) => ({ ...q, flat: relax(q.pts, q.tris, lscm(q.pts, q.tris)) }));
      const worst = Math.max(...parts.map(stretchOf));
      const before = tries.at(-1);
      tries.push({ parts, worst });
      // there, or more bands hardly help (the mesh's own error left)
      if (worst <= limit || (before && count > 2 && worst > before.worst * 0.8)) break;
    }
  }
  // the fewest pieces within the limit, or near the least stretch reached
  const least = Math.min(...tries.map((t) => t.worst));
  const fine = tries.filter((t) => t.worst <= Math.max(limit, least * 1.25));
  return fine.length ? fine.reduce((a, b) => (b.parts.length < a.parts.length ? b : a)).parts : null;
}

/** A face's outline: its triangles' sides used once, as directed pairs of nodes (counter-clockwise around it, holes clockwise). */
function rim(tris: Uint32Array): [number, number][] {
  const used = new Map<number, number>();
  for (let t = 0; t < tris.length; t += 3)
    for (let j = 0; j < 3; j++) {
      const [a, b] = [tris[t + j], tris[t + ((j + 1) % 3)]];
      used.set(sideKey(a, b), (used.get(sideKey(a, b)) ?? 0) + 1);
    }
  const out: [number, number][] = [];
  for (let t = 0; t < tris.length; t += 3)
    for (let j = 0; j < 3; j++) {
      const [a, b] = [tris[t + j], tris[t + ((j + 1) % 3)]];
      if (used.get(sideKey(a, b)) === 1) out.push([a, b]);
    }
  return out;
}

const place = (m: number[], x: number, y: number): P2 => [m[0] * x - m[1] * y + m[2], m[1] * x + m[0] * y + m[3]];
/** `m` after `n` (n first). */
const then = (m: number[], n: number[]) => [m[0] * n[0] - m[1] * n[1], m[1] * n[0] + m[0] * n[1], ...place(m, n[2], n[3])];

/** The turn and move that lays points `from` best onto points `to` (least squares, no mirror, no scale). */
function fit(from: P2[], to: P2[]): number[] {
  const mean = (ps: P2[]) => ps.reduce((s, p) => [s[0] + p[0] / ps.length, s[1] + p[1] / ps.length], [0, 0]);
  const [cf, ct] = [mean(from), mean(to)];
  let [c, s] = [0, 0];
  from.forEach((p, i) => {
    const [ax, ay, bx, by] = [p[0] - cf[0], p[1] - cf[1], to[i][0] - ct[0], to[i][1] - ct[1]];
    [c, s] = [c + ax * bx + ay * by, s + ax * by - ay * bx];
  });
  // no spread at all (one point): only a move
  const r = Math.hypot(c, s);
  const [cos, sin] = r > 1e-12 ? [c / r, s / r] : [1, 0];
  return [cos, sin, ct[0] - (cos * cf[0] - sin * cf[1]), ct[1] - (sin * cf[0] + cos * cf[1])];
}

/** Whether segments p1–p2 and q1–q2 cross inside both (touching at an end does not count). */
function crossing(p1: P2, p2: P2, q1: P2, q2: P2) {
  const side = (a: P2, b: P2, c: P2) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  const [d1, d2, d3, d4] = [side(q1, q2, p1), side(q1, q2, p2), side(p1, p2, q1), side(p1, p2, q2)];
  const scale = Math.max(Math.abs(p2[0] - p1[0]) + Math.abs(p2[1] - p1[1]), Math.abs(q2[0] - q1[0]) + Math.abs(q2[1] - q1[1])) ** 2 * 1e-9;
  return ((d1 > scale && d2 < -scale) || (d1 < -scale && d2 > scale)) && ((d3 > scale && d4 < -scale) || (d3 < -scale && d4 > scale));
}

/** Whether `p` lies inside the loops (an odd number of them around it). */
function inside(p: P2, loops: P2[][]) {
  let odd = false;
  for (const loop of loops)
    for (let i = 0, j = loop.length - 1; i < loop.length; j = i++) {
      const [a, b] = [loop[i], loop[j]];
      if (a[1] > p[1] !== b[1] > p[1] && p[0] < ((b[0] - a[0]) * (p[1] - a[1])) / (b[1] - a[1]) + a[0]) odd = !odd;
    }
  return odd;
}

type Seg = { face: number; a: number; b: number; p: P2; q: P2; box: Box };
type Box = [number, number, number, number];
const boxOf = (ps: P2[]): Box => ps.reduce<Box>((o, p) => [Math.min(o[0], p[0]), Math.min(o[1], p[1]), Math.max(o[2], p[0]), Math.max(o[3], p[1])], [Infinity, Infinity, -Infinity, -Infinity]);
const corners = (bs: Box[]) => bs.flatMap((b): P2[] => [[b[0], b[1]], [b[2], b[3]]]);
const meet = (a: Box, b: Box) => a[2] >= b[0] && a[0] <= b[2] && a[3] >= b[1] && a[1] <= b[3];

/** Whether a segment of `h` crosses one of `c`: only pairs sharing a cell of a grid over both are tried. */
function anyCrossing(h: Seg[], c: Seg[]) {
  if (!h.length || !c.length) return false;
  const [hb, cb] = [h.map((s) => s.box), c.map((s) => s.box)];
  const all = boxOf(corners([...hb, ...cb]));
  const [w, ht, n] = [all[2] - all[0], all[3] - all[1], h.length + c.length];
  // about one cell per segment
  const size = Math.max(Math.sqrt((w * ht) / n), w / n, ht / n, 1e-9);
  const [nx, ny] = [Math.min(1024, Math.floor(w / size) + 1), Math.min(1024, Math.floor(ht / size) + 1)];
  const cell = (v: number, lo: number, count: number) => Math.min(count - 1, Math.max(0, Math.floor((v - lo) / size)));
  const span = (b: Box) => [cell(b[0], all[0], nx), cell(b[1], all[1], ny), cell(b[2], all[0], nx), cell(b[3], all[1], ny)];
  const grid: number[][] = [];
  cb.forEach((b, k) => {
    const [x0, y0, x1, y1] = span(b);
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) (grid[x * ny + y] ??= []).push(k);
  });
  const seen = new Int32Array(c.length).fill(-1);
  return h.some((s, i) => {
    const [x0, y0, x1, y1] = span(hb[i]);
    for (let x = x0; x <= x1; x++)
      for (let y = y0; y <= y1; y++)
        for (const k of grid[x * ny + y] ?? []) {
          if (seen[k] === i) continue;
          seen[k] = i;
          if (crossing(s.p, s.q, c[k].p, c[k].q)) return true;
        }
    return false;
  });
}

/** Directed pairs of nodes chained into loops (pairs that do not close stay open, as they are). */
function chain(pairs: [number, number][]): number[][] {
  const next = new Map<number, number[]>();
  for (const [a, b] of pairs) next.set(a, [...(next.get(a) ?? []), b]);
  const loops: number[][] = [];
  for (const [a] of pairs) {
    if (!next.get(a)?.length) continue;
    const loop = [a];
    for (let n = next.get(a)!.shift()!; n !== a && next.get(n)?.length; n = next.get(n)!.shift()!) loop.push(n);
    loops.push(loop);
  }
  return loops;
}

/**
 * Faces joined into nets along their shared edges, longest edges first, wherever the face that comes along overlaps
 * nothing already in that net; the faces left over make nets of their own.
 */
export function nets(faces: FlatFace[]): Island[] {
  const outlines = faces.map((f) => chain(rim(f.tris)));
  const islands: Island[] = faces.map((_, i) => ({ faces: [{ face: i, m: [1, 0, 0, 0] }], folds: [] }));
  const islandOf = faces.map((_, i) => i);
  const transform = faces.map(() => [1, 0, 0, 0]);
  const flatAt = (f: number, node: number, m = transform[f]) => place(m, faces[f].flat[2 * node], faces[f].flat[2 * node + 1]);
  // each shared edge once: its two sides, longest first
  const sides = new Map<number, { face: number; nodes: number[] }[]>();
  faces.forEach((f, i) => f.edges.forEach((e) => sides.set(e.key, [...(sides.get(e.key) ?? []), { face: i, nodes: e.nodes }])));
  const pairs = [...sides.values()]
    .filter((s) => s.length === 2 && s[0].face !== s[1].face && s[0].nodes.length === s[1].nodes.length && s[0].nodes.length > 1)
    .map(([a, b]) => {
      // the same direction along the edge in both
      const first = (s: { face: number; nodes: number[] }, k: number) => at(faces[s.face].pts, s.nodes[k]);
      if (len(sub(first(a, 0), first(b, 0))) > len(sub(first(a, 0), first(b, b.nodes.length - 1)))) b = { ...b, nodes: [...b.nodes].reverse() };
      const length = a.nodes.slice(1).reduce((n, node, k) => n + len(sub(at(faces[a.face].pts, node), at(faces[a.face].pts, a.nodes[k]))), 0);
      return { a, b, length };
    })
    .sort((x, y) => y.length - x.length);
  // a point well inside each face: its biggest triangle's middle
  const biggest = faces.map(({ pts, tris }) => {
    let [best, most] = [0, local(pts, tris[0], tris[1], tris[2])?.area ?? 0];
    for (let t = 3; t < tris.length; t += 3) {
      const area = local(pts, tris[t], tris[t + 1], tris[t + 2])?.area ?? 0;
      if (area > most) [best, most] = [t, area];
    }
    return best;
  });
  /** A face's outline placed by `mm`: its loops, their segments (with face and nodes) and box, and its point well inside. */
  const placeFace = (face: number, mm: number[]) => {
    const loops = outlines[face].map((loop) => loop.map((n) => flatAt(face, n, mm)));
    const segs = outlines[face].flatMap((loop, l) =>
      loop.map((a, k): Seg => {
        const [p, q] = [loops[l][k], loops[l][(k + 1) % loop.length]];
        return { face, a, b: loop[(k + 1) % loop.length], p, q, box: [Math.min(p[0], q[0]), Math.min(p[1], q[1]), Math.max(p[0], q[0]), Math.max(p[1], q[1])] };
      }),
    );
    const ps = [0, 1, 2].map((j) => flatAt(face, faces[face].tris[biggest[face] + j], mm));
    return { loops, segs, box: boxOf(loops.flat()), mid: [(ps[0][0] + ps[1][0] + ps[2][0]) / 3, (ps[0][1] + ps[1][1] + ps[2][1]) / 3] as P2 };
  };
  // each face as placed now, kept up to date as islands join
  const placed = faces.map((_, f) => placeFace(f, transform[f]));
  for (const { a, b, length } of pairs) {
    const [ia, ib] = [islandOf[a.face], islandOf[b.face]];
    if (ia === ib) continue;
    const [from, to] = [b.nodes.map((n) => flatAt(b.face, n)), a.nodes.map((n) => flatAt(a.face, n))];
    const m = fit(from, to);
    // only where the edge lies the same flat on both sides (a cylinder's rim is straight, its end's round: no hinge)
    if (from.some((p, k) => Math.hypot(...place(m, p[0], p[1]).map((v, j) => v - to[k][j])) > 0.05 + 0.005 * length)) continue;
    // the hinge's own segments do not count, on either side
    const hinge = new Set([...a.nodes.slice(1).map((n, k) => `${a.face}:${a.nodes[k]}:${n}`), ...b.nodes.slice(1).map((n, k) => `${b.face}:${b.nodes[k]}:${n}`)]);
    const free = (s: Seg) => (s.face !== a.face && s.face !== b.face) || (!hinge.has(`${s.face}:${s.a}:${s.b}`) && !hinge.has(`${s.face}:${s.b}:${s.a}`));
    const here = islands[ia].faces.map(({ face }) => placed[face]);
    const coming = islands[ib].faces.map(({ face }) => placeFace(face, then(m, transform[face])));
    const [bh, bc] = [here, coming].map((fs) => boxOf(corners(fs.map((f) => f.box))));
    // of each, the segments near the other's box
    const near = (fs: typeof here, o: Box) => fs.filter((f) => meet(f.box, o)).flatMap((f) => f.segs.filter((s) => meet(s.box, o) && free(s)));
    // one wholly inside the other: a point well inside each face of one, in a face of the other (not right of its box)
    const within = (p: P2, fs: typeof here) => fs.some((f) => p[1] >= f.box[1] && p[1] <= f.box[3] && p[0] <= f.box[2] + 1e-6 && inside(p, f.loops));
    if (anyCrossing(near(here, bc), near(coming, bh)) || coming.some((f) => within(f.mid, here)) || here.some((f) => within(f.mid, coming))) continue;
    islands[ib].faces.forEach(({ face }, k) => ((transform[face] = then(m, transform[face])), (islandOf[face] = ia), (placed[face] = coming[k])));
    islands[ia].faces.push(...islands[ib].faces);
    islands[ia].folds.push(...islands[ib].folds, { a, b });
    islands[ib] = { faces: [], folds: [] };
  }
  // each net turned square to its straight edges, else into its smallest box, the long way across (a flat face's own axes point any way)
  return islands
    .filter((i) => i.faces.length)
    .map((i) => {
      const turn = upright(i.faces.flatMap(({ face }) => outlines[face].map((loop) => loop.map((n) => flatAt(face, n)))));
      return { faces: i.faces.map(({ face }) => ({ face, m: then(turn, transform[face]) })), folds: i.folds };
    });
}

/**
 * The turn (cos, sin, 0, 0) that sets the outline `loops` square to X and Y where a quarter or more of their length runs
 * along one direction (or square to it), else in their smallest box (one side along a side of their hull); wider than high.
 */
function upright(loops: P2[][]): number[] {
  const QUARTER = Math.PI / 2;
  const BINS = 450; // 0.2° each, directions taken modulo a quarter turn
  const share = new Float64Array(BINS);
  const segs: [number, number][] = [];
  let total = 0;
  for (const loop of loops)
    loop.forEach((p, k) => {
      const q = loop[(k + 1) % loop.length];
      const l = Math.hypot(q[0] - p[0], q[1] - p[1]);
      if (l < 1e-9) return;
      const a = ((Math.atan2(q[1] - p[1], q[0] - p[0]) % QUARTER) + QUARTER) % QUARTER;
      share[Math.floor((a / QUARTER) * BINS) % BINS] += l;
      segs.push([a, l]);
      total += l;
    });
  const near = (b: number) => share[(b + BINS - 1) % BINS] + share[b] + share[(b + 1) % BINS];
  const top = share.reduce((best, _, b) => (near(b) > near(best) ? b : best), 0);
  // the convex hull, counter-clockwise (Andrew's monotone chain)
  const sorted = loops.flat().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const turn = (o: P2, a: P2, b: P2) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const half = (ps: P2[]) => ps.reduce<P2[]>((h, p) => {
    while (h.length > 1 && turn(h[h.length - 2], h[h.length - 1], p) <= 0) h.pop();
    return [...h, p];
  }, []);
  const hull = [...half(sorted).slice(0, -1), ...half([...sorted].reverse()).slice(0, -1)];
  let angles: number[];
  if (near(top) >= total / 4) {
    // the length-weighted mean direction of the segments in those bins
    const mid = ((top + 0.5) / BINS) * QUARTER;
    const [sum, weight] = segs.reduce(([s, w], [a, l]) => {
      const d = ((a - mid + 1.5 * QUARTER) % QUARTER) - QUARTER / 2;
      return Math.abs(d) <= (1.5 * QUARTER) / BINS ? [s + d * l, w + l] : [s, w];
    }, [0, 0]);
    angles = [mid + sum / weight];
  } else angles = hull.map((p, i) => Math.atan2(hull[(i + 1) % hull.length][1] - p[1], hull[(i + 1) % hull.length][0] - p[0]));
  let best = { area: Infinity, c: 1, s: 0, wide: true };
  for (const a of angles) {
    // turned by minus this angle: that direction lies along x
    const [c, s] = [Math.cos(a), -Math.sin(a)];
    const xs = hull.map(([x, y]) => c * x - s * y);
    const ys = hull.map(([x, y]) => s * x + c * y);
    const [w, h] = [Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)];
    if (w * h < best.area - 1e-9) best = { area: w * h, c, s, wide: w >= h };
  }
  // a quarter turn more when it stands upright
  return best.wide ? [best.c, best.s, 0, 0] : [-best.s, best.c, 0, 0];
}

/**
 * A net's outline loops (its faces' outlines less the edges they hang on, joined end to end; holes clockwise), its
 * fold lines (open), and each face's own loops; all y down, as the cut writers take them.
 */
export function netLines(island: Island, faces: FlatFace[]) {
  const m = new Map(island.faces.map((f) => [f.face, f.m]));
  const pt = (face: number, node: number): P2 => place(m.get(face)!, faces[face].flat[2 * node], faces[face].flat[2 * node + 1]);
  const hinge = new Set(island.folds.flatMap(({ a, b }) => [a, b].flatMap((s) => s.nodes.slice(1).flatMap((n, k) => [`${s.face}:${s.nodes[k]}:${n}`, `${s.face}:${n}:${s.nodes[k]}`]))));
  // every face's outline segments not on a fold, chained: within a face by node, across a fold's end to the nearest start
  const segs = island.faces.flatMap(({ face }) => rim(faces[face].tris).filter(([a, b]) => !hinge.has(`${face}:${a}:${b}`)).map(([a, b]) => ({ face, a, b, p: pt(face, a), q: pt(face, b) })));
  const byStart = new Map(segs.map((s, i) => [`${s.face}:${s.a}`, i]));
  const used = new Uint8Array(segs.length);
  const loops: { pts: P2[]; closed: boolean }[] = [];
  for (let i = 0; i < segs.length; i++) {
    if (used[i]) continue;
    const pts: P2[] = [];
    let closed = false;
    for (let k = i; ; ) {
      used[k] = 1;
      pts.push(segs[k].p);
      const own = byStart.get(`${segs[k].face}:${segs[k].b}`);
      if (own === i) {
        closed = true;
        break;
      }
      if (own !== undefined && !used[own]) {
        k = own;
        continue;
      }
      // the face ends at a fold: of the starts there (a hair apart: the faces were fitted on), the one turning most
      // clockwise from the way back keeps the piece on the left
      const [end, from] = [segs[k].q, segs[k].p];
      const back = Math.atan2(from[1] - end[1], from[0] - end[0]);
      let [next, turn] = [-1, Infinity];
      for (let j = 0; j < segs.length; j++) {
        if ((used[j] && j !== i) || Math.hypot(segs[j].p[0] - end[0], segs[j].p[1] - end[1]) > 0.5) continue;
        const cw = (back - Math.atan2(segs[j].q[1] - segs[j].p[1], segs[j].q[0] - segs[j].p[0]) + 4 * Math.PI) % (2 * Math.PI) || 2 * Math.PI;
        if (cw < turn) [next, turn] = [j, cw];
      }
      if (next === i) closed = true;
      if (next < 0 || next === i) break;
      k = next;
    }
    if (pts.length > 1) loops.push({ pts, closed });
  }
  // traced y up (counter-clockwise around the piece), given y down
  const down = (ps: P2[]) => ps.map(([x, y]): P2 => [x, -y]);
  return {
    loops: loops.map((l) => ({ ...l, hole: l.closed && loopArea(l.pts) < 0, pts: down(l.pts) })),
    folds: island.folds.map(({ a }) => down(a.nodes.map((n) => pt(a.face, n)))),
    regions: island.faces.map(({ face }) => ({ face, loops: chain(rim(faces[face].tris)).map((l) => down(l.map((n) => pt(face, n)))) })),
  };
}

/** A loop's area, positive counter-clockwise (y up). */
export const loopArea = (loop: P2[]) => loop.reduce((s, p, i) => s + (p[0] * loop[(i + 1) % loop.length][1] - loop[(i + 1) % loop.length][0] * p[1]), 0) / 2;
