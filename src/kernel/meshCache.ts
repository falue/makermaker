import { strFromU8, strToU8 } from 'fflate';
import type { BodyMesh, BuildFeature } from './build';

/** A body's mesh with its exact numbers (`exact` set), kept by the key of what made it (see `cacheKey`). */
export type Cached = { key: string; mesh: BodyMesh };

/** A 53-bit hash of a text (cyrb53), as hex. */
export function hash(text: string): string {
  let [h1, h2] = [0xdeadbeef, 0x41c6ce57];
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 2654435761);
    h2 = Math.imul(h2 ^ c, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16);
}

type Step = Extract<BuildFeature, { type: 'step' }>;
const stepsIn = (features: BuildFeature[]): Step[] => features.flatMap((f) => (f.type === 'step' ? [f] : 'features' in f ? stepsIn(f.features) : []));

/** STEP files' hashes by feature id, with the text hashed. */
const hashed = new Map<string, { data: string; hash: string }>();
const dataHash = (s: Step) => {
  let known = hashed.get(s.id);
  if (known?.data !== s.data) hashed.set(s.id, (known = { data: s.data, hash: hash(s.data) }));
  return known.hash;
};

/** What a body with STEP files is cached by: its steps (`steps`, see `stepsKey`), its STEP files' texts and the mesh tolerance; null: no STEP file in it. */
export function cacheKey(features: BuildFeature[], steps: string, tolerance: number): string | null {
  const files = stepsIn(features);
  return files.length ? [tolerance, hash(steps), ...files.map(dataHash)].join(' ') : null;
}

const TYPES = { Float32Array, Float64Array, Uint32Array, Int32Array, Uint16Array, Int16Array, Uint8Array };
type TypeName = keyof typeof TYPES;
type Typed = InstanceType<(typeof TYPES)[TypeName]>;
/** The stored layout's number: entries of another one are not read. */
const FORMAT = 2;

/** `a`'s bytes regrouped: every value's first byte, then every second byte, ... (deflates better). */
function shuffle(a: Typed): Uint8Array {
  const [w, n] = [a.BYTES_PER_ELEMENT, a.length];
  const from = new Uint8Array(a.buffer, a.byteOffset, a.byteLength);
  const out = new Uint8Array(from.length);
  for (let j = 0; j < w; j++) for (let i = 0; i < n; i++) out[j * n + i] = from[i * w + j];
  return out;
}

function unshuffle(bytes: Uint8Array, type: TypeName, n: number): Typed {
  const a = new TYPES[type](n);
  const w = a.BYTES_PER_ELEMENT;
  const to = new Uint8Array(a.buffer);
  for (let j = 0; j < w; j++) for (let i = 0; i < n; i++) to[i * w + j] = bytes[j * n + i];
  return a;
}

/** A direction folded onto the octahedron, ±32767 per coordinate. */
function octOf(x: number, y: number, z: number): [number, number] {
  const l = Math.abs(x) + Math.abs(y) + Math.abs(z) || 1;
  [x, y] = [x / l, y / l];
  if (z < 0) [x, y] = [(1 - Math.abs(y)) * (x < 0 ? -1 : 1), (1 - Math.abs(x)) * (y < 0 ? -1 : 1)];
  return [Math.round(x * 32767), Math.round(y * 32767)];
}

function fromOct(u: number, v: number, out: Float32Array, at: number) {
  let [x, y] = [u / 32767, v / 32767];
  const z = 1 - Math.abs(x) - Math.abs(y);
  if (z < 0) [x, y] = [(1 - Math.abs(y)) * (x < 0 ? -1 : 1), (1 - Math.abs(x)) * (y < 0 ? -1 : 1)];
  const l = Math.hypot(x, y, z) || 1;
  [out[at], out[at + 1], out[at + 2]] = [x / l, y / l, z / l];
}

type Head = { format: number; key: string; plain: object; lo: number[]; hi: number[]; skeleton?: string; streams: [string, TypeName, number][] };

/**
 * As bytes: the length of a JSON head, the head (key, plain fields, the points' box, the exact numbers' JSON without
 * them, the streams' names, types and lengths), then the streams, each shuffled. Compact: the mesh's points each once
 * (`grid`: 16 bits per coordinate over their box, each axis as steps), triangle corners and edge points as indices into
 * them, normals octahedral (16 bits), the exact numbers as they are, each distinct one once.
 */
export function encodeCached({ key, mesh }: Cached): Uint8Array {
  const { later: _, vertices, normals, indices, edges, exact, ...rest } = mesh;
  const plain: Record<string, unknown> = {};
  const streams: [string, Typed][] = [];
  for (const [name, v] of Object.entries(rest)) {
    if (ArrayBuffer.isView(v)) streams.push([name, v as Typed]);
    else plain[name] = v;
  }
  const [lo, hi] = [[Infinity, Infinity, Infinity], [-Infinity, -Infinity, -Infinity]];
  for (const a of [vertices, edges]) for (let i = 0; i < a.length; i++) [lo[i % 3], hi[i % 3]] = [Math.min(lo[i % 3], a[i]), Math.max(hi[i % 3], a[i])];
  if (!(lo[0] <= hi[0])) [lo, hi].forEach((b) => b.fill(0)); // no points
  const scale = lo.map((l, k) => 65535 / (hi[k] - l || 1));
  const grid: number[] = [];
  const known = new Map<number, number>();
  const pointOf = (a: Float32Array, i: number) => {
    const [x, y, z] = [0, 1, 2].map((k) => Math.round((a[i * 3 + k] - lo[k]) * scale[k]));
    const id = x + 65536 * (y + 65536 * z);
    let at = known.get(id);
    if (at === undefined) known.set(id, (at = grid.length / 3)), grid.push(x, y, z);
    return at;
  };
  // a vertex: 0 if its point is new, else how many points back it is
  const vertexPoints = new Int32Array(vertices.length / 3);
  for (let i = 0; i < vertexPoints.length; i++) {
    const seen = grid.length / 3;
    vertexPoints[i] = seen - pointOf(vertices, i);
  }
  // an edge point: its index less the one before's
  const edgePoints = new Int32Array(edges.length / 3);
  for (let i = 0, last = 0; i < edgePoints.length; i++) {
    const at = pointOf(edges, i);
    [edgePoints[i], last] = [at - last, at];
  }
  const n = grid.length / 3;
  const steps = new Uint16Array(grid.length);
  for (let k = 0; k < 3; k++) for (let i = 0; i < n; i++) steps[k * n + i] = grid[i * 3 + k] - (i ? grid[i * 3 - 3 + k] : 0);
  // all u's, then all v's, each less the one before
  const m = normals.length / 3;
  const octs = new Int16Array(m * 2);
  for (let i = 0, u = 0, v = 0; i < m; i++) {
    const [a, b] = octOf(normals[i * 3], normals[i * 3 + 1], normals[i * 3 + 2]);
    [octs[i], octs[m + i], u, v] = [a - u, b - v, a, b];
  }
  // a triangle corner: how far below the highest one so far, plus 1
  const triangles = new Int32Array(indices.length);
  for (let i = 0, top = 0; i < indices.length; i++) {
    triangles[i] = top - indices[i];
    top = Math.max(top, indices[i] + 1);
  }
  streams.push(['grid', steps], ['vertexPoints', vertexPoints], ['edgePoints', edgePoints], ['octs', octs], ['triangles', triangles]);
  // per number: 0, the next distinct one, else how many distinct ones back
  let skeleton: string | undefined;
  if (exact !== undefined) {
    const values: number[] = [];
    const refs: number[] = [];
    const seen = new Map<number, number>();
    skeleton = JSON.stringify(exact, (_, v) => {
      if (typeof v !== 'number') return v;
      const at = seen.get(v);
      refs.push(at === undefined ? 0 : values.length - at);
      if (at === undefined) seen.set(v, values.length), values.push(v);
      return 0;
    });
    streams.push(['values', new Float64Array(values)], ['refs', new Int32Array(refs)]);
  }
  const head = strToU8(JSON.stringify({ format: FORMAT, key, plain, lo, hi, skeleton, streams: streams.map(([name, a]) => [name, a.constructor.name as TypeName, a.length]) } satisfies Head));
  const bytes = streams.map(([, a]) => shuffle(a));
  const out = new Uint8Array(bytes.reduce((s, b) => s + b.length, 4 + head.length));
  new DataView(out.buffer).setUint32(0, head.length, true);
  out.set(head, 4);
  bytes.reduce((at, b) => (out.set(b, at), at + b.length), 4 + head.length);
  return out;
}

/** The entry back (see `encodeCached`); null: another layout. */
export function decodeCached(bytes: Uint8Array): Cached | null {
  const length = new DataView(bytes.buffer, bytes.byteOffset).getUint32(0, true);
  const { format, key, plain, lo, hi, skeleton, streams } = JSON.parse(strFromU8(bytes.subarray(4, 4 + length))) as Head;
  if (format !== FORMAT) return null;
  const mesh: Record<string, unknown> = { ...plain };
  const s: Record<string, Typed> = {};
  let at = 4 + length;
  for (const [name, type, n] of streams) {
    const size = n * TYPES[type].BYTES_PER_ELEMENT;
    s[name] = unshuffle(bytes.subarray(at, (at += size)), type, n);
  }
  const { grid: steps, vertexPoints, edgePoints, octs, triangles, values, refs, ...own } = s;
  Object.assign(mesh, own);
  const n = steps.length / 3;
  const points = new Float32Array(steps.length);
  for (let k = 0; k < 3; k++)
    for (let i = 0, q = 0; i < n; i++) {
      q = (q + steps[k * n + i]) & 0xffff;
      points[i * 3 + k] = lo[k] + q / (65535 / (hi[k] - lo[k] || 1));
    }
  const put = (to: Float32Array, i: number, p: number) => ([to[i * 3], to[i * 3 + 1], to[i * 3 + 2]] = [points[p * 3], points[p * 3 + 1], points[p * 3 + 2]]);
  const vertices = new Float32Array(vertexPoints.length * 3);
  for (let i = 0, seen = 0; i < vertexPoints.length; i++) put(vertices, i, vertexPoints[i] ? seen - vertexPoints[i] : seen++);
  const edges = new Float32Array(edgePoints.length * 3);
  for (let i = 0, p = 0; i < edgePoints.length; i++) put(edges, i, (p += edgePoints[i]));
  // the differences were stored modulo 2^16
  const m = octs.length / 2;
  const normals = new Float32Array(m * 3);
  for (let i = 0, u = 0, v = 0; i < m; i++) fromOct((u = ((u + octs[i]) << 16) >> 16), (v = ((v + octs[m + i]) << 16) >> 16), normals, i * 3);
  const indices = new Uint32Array(triangles.length);
  for (let i = 0, top = 0; i < triangles.length; i++) {
    indices[i] = top - triangles[i];
    top = Math.max(top, indices[i] + 1);
  }
  Object.assign(mesh, { vertices, normals, indices, edges });
  if (skeleton !== undefined) {
    // JSON.parse meets the numbers in the order JSON.stringify did
    let [i, next] = [0, 0];
    mesh.exact = JSON.parse(skeleton, (_, v) => {
      if (typeof v !== 'number') return v;
      const back = refs[i++];
      return back ? values[next - back] : values[next++];
    });
  }
  return { key, mesh: mesh as unknown as BodyMesh };
}
