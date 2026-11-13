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

const ARRAYS = { Float32Array, Float64Array, Uint32Array, Int32Array, Uint8Array };
type ArrayName = keyof typeof ARRAYS;

/** As bytes: the length of a JSON head, the head (key, plain fields, arrays' types and lengths), then the arrays, each at a multiple of 8. */
export function encodeCached({ key, mesh }: Cached): Uint8Array {
  const { later: _, ...rest } = mesh;
  const plain: Record<string, unknown> = {};
  const arrays: { name: string; type: ArrayName; data: ArrayBufferView }[] = [];
  for (const [name, v] of Object.entries(rest)) {
    if (ArrayBuffer.isView(v)) arrays.push({ name, type: v.constructor.name as ArrayName, data: v });
    else plain[name] = v;
  }
  const head = strToU8(JSON.stringify({ key, plain, arrays: arrays.map((a) => [a.name, a.type, (a.data as Uint8Array).length]) }));
  const at = (n: number) => Math.ceil(n / 8) * 8;
  let size = 4 + head.length;
  const offsets = arrays.map((a) => {
    const offset = at(size);
    size = offset + a.data.byteLength;
    return offset;
  });
  const out = new Uint8Array(size);
  new DataView(out.buffer).setUint32(0, head.length, true);
  out.set(head, 4);
  arrays.forEach((a, i) => out.set(new Uint8Array(a.data.buffer, a.data.byteOffset, a.data.byteLength), offsets[i]));
  return out;
}

export function decodeCached(bytes: Uint8Array): Cached {
  const own = bytes.byteOffset % 8 ? bytes.slice() : bytes; // typed arrays need aligned starts
  const length = new DataView(own.buffer, own.byteOffset).getUint32(0, true);
  const { key, plain, arrays } = JSON.parse(strFromU8(own.subarray(4, 4 + length))) as { key: string; plain: object; arrays: [string, ArrayName, number][] };
  const at = (n: number) => Math.ceil(n / 8) * 8;
  let offset = 4 + length;
  const mesh: Record<string, unknown> = { ...plain };
  for (const [name, type, n] of arrays) {
    const Type = ARRAYS[type];
    offset = at(offset);
    mesh[name] = new Type(own.buffer as ArrayBuffer, own.byteOffset + offset, n);
    offset += n * Type.BYTES_PER_ELEMENT;
  }
  return { key, mesh: mesh as unknown as BodyMesh };
}
