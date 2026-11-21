import { deflate, deflateSync, strFromU8, strToU8, unzipSync, Zip, type ZipInputFile } from 'fflate';
import type { Doc } from '../doc/types';
import { usedSurfaces } from '../doc/materials';
import { decodeCached, encodeCached, hash, type Cached } from '../kernel/meshCache';
import type { ViewDrawing } from '../kernel/drawing';

/** A page's drawing as worked out, saved with the file (drawings.json): `key`, the hash of what it is drawn from (see the drawings' cache). */
export type SavedDrawing = { key: string; drawing: ViewDrawing };

export const EXTENSION = '.mmk';

export interface Version {
  savedAt: string;
  doc: Doc;
  /** Given by the user in the Versions panel. */
  name?: string;
}

/** Only the current schema opens: the app is not released yet, so old files are not converted. */
export function migrate(raw: unknown): Doc {
  const schema = (raw as { schema?: number })?.schema;
  if (schema !== 39) throw new Error(`This file uses document schema ${schema}; this version only opens schema 39`);
  return raw as Doc;
}

/** A file's bytes deflated, with the CRC and size of what they hold. */
type Packed = { data: Uint8Array; crc: number; size: number };

const CRC = Int32Array.from({ length: 256 }, (_, n) => {
  for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
  return n;
});
/** ZIP's CRC-32 of `data`. */
function crc32(data: Uint8Array) {
  let c = -1;
  for (let i = 0; i < data.length; i++) c = CRC[(c ^ data[i]) & 255] ^ (c >>> 8);
  return ~c >>> 0;
}

/** `bytes` deflated: small ones at once, big ones in a worker (as fflate's own async zip does). */
function deflated(bytes: Uint8Array, big = 160_000): Promise<Packed> {
  const [crc, size] = [crc32(bytes), bytes.length];
  if (size < big) return Promise.resolve({ data: deflateSync(bytes), crc, size });
  return new Promise((done, fail) => deflate(bytes, (err, data) => (err ? fail(err) : done({ data, crc, size }))));
}

/**
 * What saves deflate once and take again while it stays in the file: long texts (named by their content, so a kept
 * version still finds them), meshes, versions with the long texts they use.
 */
type Blob = { name: string; packed: Promise<Packed> };
const kept = {
  blobs: new Map<string, Blob>(),
  meshes: new WeakMap<Cached, Promise<Packed>>(),
  versions: new WeakMap<Doc, { packed: Promise<Packed>; blobs: [string, Blob][] }>(),
};

/**
 * ZIP with document.json, one history snapshot per save (their names in versions.json), blobs/: long texts (imported files, pictures), each stored
 * once however many versions hold it; `{ $blob: name }` stands in for them; meshes/: STEP bodies' meshes (see `Cached`), so opening need not read
 * their files again; drawings.json: the pages' drawings as worked out (`SavedDrawing`, numbers to a thousandth), so opening need not
 * work them out again. `longFrom`: how long is long, in characters. Only document.json is deflated anew each time (see `kept`), big files in workers.
 */
export async function pack(doc: Doc, versions: Version[], meshes: Cached[] = [], drawings: SavedDrawing[] = [], longFrom = 1024): Promise<Uint8Array> {
  const used = new Map<string, Blob>();
  // `d` as JSON, its long texts as blobs (noted in `into`)
  const json = (d: Doc, into: Map<string, Blob>, indent?: number) =>
    JSON.stringify(
      d,
      (_, v) => {
        if (typeof v !== 'string' || v.length < longFrom) return v;
        let b = kept.blobs.get(v);
        if (!b) kept.blobs.set(v, (b = { name: hash(v), packed: deflated(strToU8(v)) }));
        into.set(v, b);
        return { $blob: b.name };
      },
      indent,
    );
  const files: [string, Promise<Packed>][] = [['document.json', deflated(strToU8(json(usedSurfaces(doc), used, 2)))]];
  for (const v of versions) {
    let k = kept.versions.get(v.doc);
    if (!k) {
      const blobs = new Map<string, Blob>();
      k = { packed: deflated(strToU8(json(v.doc, blobs))), blobs: [...blobs] };
      kept.versions.set(v.doc, k);
    }
    for (const [text, b] of k.blobs) used.set(text, b);
    files.push([`history/${v.savedAt}.json`, k.packed]);
  }
  const names = Object.fromEntries(versions.flatMap((v) => (v.name ? [[v.savedAt, v.name]] : [])));
  if (Object.keys(names).length) files.push(['versions.json', deflated(strToU8(JSON.stringify(names)))]);
  for (const b of used.values()) files.push([`blobs/${b.name}`, b.packed]);
  meshes.forEach((m, i) => {
    if (!kept.meshes.has(m)) kept.meshes.set(m, deflated(encodeCached(m)));
    files.push([`meshes/${i}`, kept.meshes.get(m)!]);
  });
  if (drawings.length) files.push(['drawings.json', deflated(strToU8(JSON.stringify(drawings, (_, v) => (typeof v === 'number' && !Number.isInteger(v) ? Math.round(v * 1000) / 1000 : v))))]);
  // texts that left the file are not kept; a kept version's are kept again
  kept.blobs = used;
  // zipped in order as each is ready
  const parts: Uint8Array[] = [];
  await new Promise<void>((done, fail) => {
    const zip = new Zip((err, data, final) => (err ? fail(err) : (parts.push(data), final && done())));
    void (async () => {
      for (const [filename, packed] of files) {
        const { data, crc, size } = await packed;
        const file: ZipInputFile = { filename, size, crc, compression: 8 };
        zip.add(file);
        file.ondata!(null, data as Uint8Array<ArrayBuffer>, true);
      }
      zip.end();
    })().catch(fail);
  });
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  parts.reduce((at, p) => (out.set(p, at), at + p.length), 0);
  return out;
}

export function unpack(bytes: Uint8Array): { doc: Doc; versions: Version[]; meshes: Cached[]; drawings: SavedDrawing[] } {
  let files: ReturnType<typeof unzipSync>;
  try {
    files = unzipSync(bytes);
  } catch {
    throw new Error('this is not a MAKERMAKER design, or it is damaged');
  }
  // one string per blob: versions in memory share them too
  const blobs = new Map<string, string>();
  const blob = (name: string) => {
    if (!blobs.has(name)) {
      const file = files[`blobs/${name}`];
      if (!file) throw new Error(`damaged design file: blobs/${name} missing`);
      blobs.set(name, strFromU8(file));
    }
    return blobs.get(name)!;
  };
  const read = (name: string) => migrate(JSON.parse(strFromU8(files[name]), (_, v) => (typeof v?.$blob === 'string' ? blob(v.$blob) : v)));
  if (!files['document.json']) throw new Error('not a design file: document.json missing');
  const names: Record<string, string> = files['versions.json'] ? JSON.parse(strFromU8(files['versions.json'])) : {};
  const versions = Object.keys(files)
    .filter((k) => k.startsWith('history/'))
    .sort()
    .map((k): Version => {
      const savedAt = k.slice('history/'.length, -'.json'.length);
      return { savedAt, doc: read(k), ...(names[savedAt] ? { name: names[savedAt] } : {}) };
    });
  const meshes = Object.keys(files)
    .filter((k) => k.startsWith('meshes/'))
    .flatMap((k) => decodeCached(files[k]) ?? []);
  const drawings: SavedDrawing[] = files['drawings.json'] ? JSON.parse(strFromU8(files['drawings.json'])) : [];
  return { doc: read('document.json'), versions, meshes, drawings };
}

/** When a version was saved. */
export const versionDate = (v: Version) => new Date(v.savedAt.replace(/T(\d+)-(\d+)-(\d+)-(\d+)Z/, 'T$1:$2:$3.$4Z'));

/** Appends `doc` as a new version unless it equals the latest one; keeps the newest `limit`. */
export function addVersion(versions: Version[], doc: Doc, limit = 50): Version[] {
  const last = versions.at(-1);
  if (last && JSON.stringify(last.doc) === JSON.stringify(doc)) return versions;
  const savedAt = new Date().toISOString().replace(/[:.]/g, '-');
  return [...versions, { savedAt, doc }].slice(-limit);
}
