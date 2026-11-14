import init from 'replicad-opencascadejs';
import wasmUrl from 'replicad-opencascadejs/wasm?url';
import { deserializeShape, setOC, type Shape3D } from 'replicad';
import { checker, ClashMemo, outlineMesh, type ClashAsk, type ClashPart, type OutlineMesh } from './clash';
import { Solid } from './measure';

/** A solid as text, for the bodies whose solids are `keys` (linked copies share one). */
export type KeptSolid = { keys: string[]; brep: string };
/** One task of a check (see `checker`). */
export type ClashTask = { kind: 'motions' } | { kind: 'scan'; from: number; to: number } | { kind: 'test'; list: { at: number; key: string }[] } | { kind: 'zones'; from: number; to: number };
/**
 * take: the solids it lacks; all but those in `keep` (by key) are freed. mesh: the meshes of solids `keys` (see
 * `outlineMesh`); meshes: those made elsewhere. begin: a check (`keys`: each body's solid); outcomes with a key in
 * `cached` are not worked out again. task: one of its tasks. stop: the task under way ends.
 */
export type ClashRequest =
  | { kind: 'take'; id: number; solids: KeptSolid[]; keep: string[] }
  | { kind: 'mesh'; id: number; keys: string[] }
  | { kind: 'meshes'; meshes: [string, OutlineMesh][] }
  | { kind: 'begin'; ask: ClashAsk; keys: [string, string][]; cached: string[] }
  | { kind: 'task'; id: number; task: ClashTask }
  | { kind: 'stop' };
/** took: the keys of the solids it has. */
export type ClashAnswer = { kind: 'took'; id: number; have: string[] } | { kind: 'meshed'; id: number; meshes: [string, OutlineMesh][] } | { kind: 'part'; id: number; part: ClashPart };

const ready = init({ locateFile: () => wasmUrl }).then(setOC);
/** Solids by key, kept between checks, and what checks worked out about them. */
const kept = new Map<string, Solid>();
const memo = new ClashMemo();
let check: { run: ReturnType<typeof checker>; cached: Set<string> } | null = null;
let stop = false;

function handle(data: Exclude<ClashRequest, { kind: 'stop' }>) {
  if (data.kind === 'take') {
    const keep = new Set(data.keep);
    for (const [key, solid] of kept) {
      if (keep.has(key)) continue;
      kept.delete(key);
      if (![...kept.values()].includes(solid)) memo.forget(solid), solid.delete();
    }
    for (const { keys, brep } of data.solids) {
      try {
        const solid = new Solid(deserializeShape(brep) as Shape3D);
        for (const key of keys) kept.set(key, solid);
      } catch {
        // not had: the check leaves its bodies out
      }
    }
    return postMessage({ kind: 'took', id: data.id, have: [...kept.keys()] } satisfies ClashAnswer);
  }
  if (data.kind === 'mesh') {
    const meshes = data.keys.flatMap((key): [string, OutlineMesh][] => {
      const solid = kept.get(key);
      if (!solid) return [];
      try {
        return [[key, (memo.of(solid).mesh ??= outlineMesh(solid.shape))]];
      } catch {
        return []; // meshed again where needed
      }
    });
    return postMessage({ kind: 'meshed', id: data.id, meshes } satisfies ClashAnswer);
  }
  if (data.kind === 'meshes') {
    for (const [key, mesh] of data.meshes) {
      const solid = kept.get(key);
      if (solid) memo.of(solid).mesh ??= mesh;
    }
    return;
  }
  if (data.kind === 'begin') {
    stop = false;
    const solids = new Map(data.keys.flatMap(([id, key]) => (kept.has(key) ? [[id, kept.get(key)!] as const] : [])));
    check = { run: checker(solids, data.ask, memo, () => stop, new Map(data.keys)), cached: new Set(data.cached) };
    return;
  }
  return task(data.id, data.task);
}

async function task(id: number, t: ClashTask) {
  let part: ClashPart;
  try {
    const { run, cached } = check!;
    part = await (t.kind === 'motions' ? run.motions() : t.kind === 'scan' ? run.scan(t.from, t.to, cached) : t.kind === 'test' ? run.test(t.list) : run.zones(t.from, t.to, cached));
  } catch (err) {
    part = { hits: [], sweeps: [], failed: [], unchecked: [], pairs: [], zones: [], candidates: [], error: err instanceof Error ? err.message : String(err) };
  }
  const meshes = [...part.hits, ...part.sweeps, ...[...part.pairs, ...part.zones].flatMap((o) => [o.hit, o.zone].filter((m) => m !== undefined))];
  postMessage({ kind: 'part', id, part } satisfies ClashAnswer, { transfer: meshes.flatMap((m) => [m.vertices.buffer as ArrayBuffer, m.indices.buffer as ArrayBuffer]) });
}

// one message at a time (a new check's solids wait for the task under way); only a stop gets in meanwhile
let line: Promise<unknown> = ready;
self.onmessage = ({ data }: MessageEvent<ClashRequest>) => {
  if (data.kind === 'stop') stop = true;
  else
    line = line
      .then(() => handle(data))
      // a request is always answered
      .catch(() => {
        if (data.kind === 'take') postMessage({ kind: 'took', id: data.id, have: [...kept.keys()] } satisfies ClashAnswer);
        if (data.kind === 'mesh') postMessage({ kind: 'meshed', id: data.id, meshes: [] } satisfies ClashAnswer);
      });
};
