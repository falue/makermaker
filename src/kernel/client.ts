import type { Resolved } from '../doc/resolve';
import type { Profile } from '../doc/types';
import type { AreaMesh, BuildFeature } from './build';
import type { ClashAsk, ClashResult } from './clash';
import type { Exact } from './exact';
import type { MeasureAnswer, MeasureAsk } from './measure';
import type { Anchor } from './legend';
import type { Cut } from '../io/cutfile';
import type { Side } from './unwrap';
import type { BodyResult, ExportBody, ExportFile, ExportFormat, Piece, PrintCheck, Request, Response, Unwrapped } from './worker';
import { stepsKey } from './key';
import { cacheKey, type Cached } from './meshCache';

type V3 = [number, number, number];
type BuildPart = Extract<Request, { kind: 'build' }>['bodies'][number];
/** A geometry worker, the bodies it builds now, and its results so far (a linked copy takes its source's). */
type Shard = { worker: Worker; building: Set<string>; built: Map<string, BodyResult> };

/** The size of the STEP files in a body's steps (reading them takes most of a STEP body's build). */
const stepSize = (features: BuildFeature[]): number =>
  features.reduce((n, f) => n + (f.type === 'step' ? f.data.length : f.type === 'boolean' || f.type === 'fingers' ? stepSize(f.features) : 0), 0);

/**
 * Builds bodies in several geometry workers, skipping bodies whose features did not change since the last send. Each
 * body is kept by the worker that built it (its solid, for measuring; its earlier steps, for a quick rebuild) and goes
 * back there; new ones go to any free worker, the biggest first. While a body is built, only its newest features wait,
 * so fast edits (scrubbing) do not pile up.
 */
export class Kernel {
  /** `?workers=N`: exactly N workers (to compare, see scripts/bench-open.mjs). */
  private readonly fixed = Number(new URLSearchParams(location.search).get('workers')) || 0;
  /** Workers from the start; at most (one core left for the page), started once this many bodies wait. */
  private readonly least = this.fixed || 2;
  private readonly most = this.fixed || Math.min(Math.max((navigator.hardwareConcurrency || 2) - 1, 2), 4);
  private readonly growAt = 8;
  private shards: Shard[] = [];
  private owner = new Map<string, Shard>();
  private sent = new Map<string, string>();
  private waiting = new Map<string, BuildPart>();
  /** Answers awaited from the workers, by request id. */
  private asked = new Map<number, (answer: Response) => void>();
  private nextAsk = 0;
  private tolerance = 0.05;
  private idlers: (() => void)[] = [];
  /** Clash checks asked for, and the last one stopped. */
  private clashRun = 0;
  private clashStop = 0;
  /** Meshes of bodies with STEP files by `cacheKey` (opened with the file or built), only those of bodies there now; `exact` set once it came. */
  private cache = new Map<string, Cached>();
  /** By body with STEP files: its key now, the key of the build under way, and of its last mesh (its exact numbers' to come). */
  private keyNow = new Map<string, string>();
  private keySent = new Map<string, string>();
  private keyBuilt = new Map<string, string>();
  /** Cached meshes not handed out yet, and bodies shown from the cache since their last build (exact numbers of an older build of theirs are stale). */
  private ready: BodyResult[] = [];
  private fromCache = new Set<string>();
  private nextShard = 0;
  private onResults: (results: BodyResult[], done: boolean) => void;
  private onExact: (results: { id: string; exact: Exact | null }[]) => void;

  /**
   * `onResults`: bodies as they get built, in several lots for a long build; `done`: the last lot, with nothing waiting
   * to be sent after it. `onExact`: their exact numbers, shortly after (none for a body built again meanwhile).
   */
  constructor(onResults: (results: BodyResult[], done: boolean) => void, onExact: (results: { id: string; exact: Exact | null }[]) => void) {
    this.onResults = onResults;
    this.onExact = (all) => {
      const results = all.filter((r) => !this.fromCache.has(r.id));
      for (const { id, exact } of results) {
        const kept = this.cache.get(this.keyBuilt.get(id) ?? '');
        if (kept && kept.mesh.exact === undefined) kept.mesh = { ...kept.mesh, exact, later: undefined };
      }
      onExact(results);
    };
    while (this.shards.length < this.least) this.spawn();
  }

  private spawn() {
    const shard: Shard = { worker: new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }), building: new Set(), built: new Map() };
    shard.worker.onmessage = ({ data }: MessageEvent<Response>) => {
      if (data.kind === 'exact') return this.onExact(data.results);
      if (data.kind !== 'build') {
        this.asked.get(data.id)?.(data);
        return this.asked.delete(data.id);
      }
      // a linked copy's result is its source's, the same mesh (the view shares it)
      const results = data.results.map((r) => {
        const full = 'twin' in r ? { ...shard.built.get(r.twin)!, id: r.id } : r;
        shard.built.set(r.id, full);
        const key = this.keySent.get(r.id);
        this.keySent.delete(r.id);
        if (key && 'mesh' in full && this.keyNow.get(r.id) === key) {
          this.keyBuilt.set(r.id, key);
          if (!this.cache.has(key)) this.cache.set(key, { key, mesh: full.mesh });
        }
        return full;
      });
      if (data.done) {
        shard.building.clear();
        shard.built.clear();
        this.pump();
      }
      const done = data.done && !this.busy();
      this.onResults(results, done);
      if (done) this.idlers.splice(0).forEach((go) => go());
    };
    this.shards.push(shard);
  }

  private busy() {
    return this.waiting.size > 0 || this.ready.length > 0 || this.shards.some((s) => s.building.size);
  }

  /** Meshes from a design file, used while their key matches (see `cacheKey`). */
  useCache(meshes: Cached[]) {
    for (const m of meshes) this.cache.set(m.key, m);
  }

  /** The meshes of bodies with STEP files there now, with their exact numbers: for the design file. */
  cached(): Cached[] {
    return [...new Set(this.keyNow.values())].flatMap((k) => {
      const kept = this.cache.get(k);
      return kept && kept.mesh.exact !== undefined ? [kept] : [];
    });
  }

  /** When all that was sent is built. */
  idle() {
    return new Promise<void>((done) => (this.busy() ? this.idlers.push(done) : done()));
  }

  /** How closely bodies are meshed for the view (mm); all build anew at the next `build`. */
  setTolerance(mm: number) {
    this.tolerance = mm;
    this.sent.clear();
  }

  /** The areas of overlapping shapes (see `areasOf`). */
  async areas(shapes: Resolved<Profile>[]): Promise<AreaMesh[]> {
    const answer = await this.ask(this.shards[0], { kind: 'areas', id: this.nextAsk++, shapes });
    return answer.kind === 'areas' ? answer.areas : [];
  }

  /** The outline and holes of a body's flat face (see `faceOutline`; body-local); none: no flat face there. */
  async outline(body: string, features: BuildFeature[], at: V3, n: V3, frame: { o: V3; x: V3; y: V3 }): Promise<Cut[]> {
    const answer = await this.ask(this.home([body]), { kind: 'outline', id: this.nextAsk++, features, at, n, frame });
    return answer.kind === 'outline' ? answer.loops : [];
  }

  /** The worker that built most of the bodies `ids` (the first: none of them): STEP files it read, it need not read again. */
  private home(ids: string[]) {
    const count = new Map<Shard, number>();
    for (const id of ids) {
      const s = this.owner.get(id);
      if (s) count.set(s, (count.get(s) ?? 0) + 1);
    }
    return [...count].sort((a, b) => b[1] - a[1])[0]?.[0] ?? this.shards[0];
  }

  /**
   * The files of an export (see the worker's export), and the names of the bodies that could not be made. Exports and
   * checks build anew, in the worker that built most of the bodies (`ids`, see `home`). `around`: bodies a laser cut
   * must stay out of besides `bodies`.
   */
  async export(format: ExportFormat, bodies: ExportBody[], around: Pick<ExportBody, 'features' | 'place'>[] = [], apart = false, ids: string[] = []): Promise<{ files: ExportFile[]; failed: string[] }> {
    const answer = await this.ask(this.home(ids), { kind: 'export', format, id: this.nextAsk++, bodies, around, apart });
    return answer.kind === 'export' ? answer : { files: [], failed: [] };
  }

  /** The laser pieces of `bodies`, as an export would cut them (see the worker's `laserPieces`): for a preview. */
  async laser(bodies: ExportBody[], around: Pick<ExportBody, 'features' | 'place'>[] = [], ids: string[] = []): Promise<{ pieces: Piece[]; failed: string[] }> {
    const answer = await this.ask(this.home(ids), { kind: 'laser', id: this.nextAsk++, bodies, around });
    return answer.kind === 'laser' ? answer : { pieces: [], failed: [] };
  }

  /** A key drawing of `bodies` with numbers pointing to `anchors` (in their body's coordinates) as a sheet piece; null: none. */
  async legend(bodies: Pick<ExportBody, 'features' | 'place'>[], anchors: (Anchor & { body: number })[], ids: string[] = []): Promise<Piece | null> {
    const answer = await this.ask(this.home(ids), { kind: 'legend', id: this.nextAsk++, bodies, anchors });
    return answer.kind === 'legend' ? answer.piece : null;
  }

  /** Each body unwrapped into flat nets (see the worker's `unwrap`). */
  async unwrap(bodies: (Pick<ExportBody, 'name' | 'features'> & { side?: Side; limit?: number | null })[], ids: string[] = []): Promise<Unwrapped[]> {
    const answer = await this.ask(this.home(ids), { kind: 'unwrap', id: this.nextAsk++, bodies });
    return answer.kind === 'unwrap' ? answer.results : [];
  }

  /** For 3D printing: whether each body is closed, manifold and sound, and its size. */
  async check(bodies: ExportBody[], ids: string[] = []): Promise<PrintCheck[]> {
    const answer = await this.ask(this.home(ids), { kind: 'check', id: this.nextAsk++, bodies });
    return answer.kind === 'check' ? answer.results : [];
  }

  /** What the real solids say (see `MeasureAsk`); null where a body has none, or no such part. Each worker answers for its own. */
  async measure(asks: MeasureAsk[]): Promise<MeasureAnswer[]> {
    const out: MeasureAnswer[] = asks.map(() => null);
    const by = new Map<Shard, number[]>();
    asks.forEach((a, i) => {
      const s = this.owner.get(a.body);
      if (s) by.set(s, [...(by.get(s) ?? []), i]);
    });
    await Promise.all(
      [...by].map(async ([s, at]) => {
        const answer = await this.ask(s, { kind: 'measure', id: this.nextAsk++, asks: at.map((i) => asks[i]) });
        if (answer.kind === 'measure') at.forEach((i, k) => (out[i] = answer.answers[k]));
      }),
    );
    return out;
  }

  /** The worker interference checks run in (made when first needed), so building goes on meanwhile; the checks it owes, by id. */
  private checker: Worker | null = null;
  private checking = new Map<number, (result: ClashResult) => void>();

  /** Overlaps and clearances of the bodies (see `ClashAsk`): in a worker of its own, the bodies' solids copied there. */
  async clash(ask: ClashAsk): Promise<ClashResult> {
    const run = ++this.clashRun;
    const stopped: ClashResult = { hits: [], zones: [], sweeps: [], failed: [], stopped: true };
    const by = new Map<Shard, string[]>();
    for (const { id } of ask.bodies) {
      const s = this.owner.get(id);
      if (s) by.set(s, [...(by.get(s) ?? []), id]);
    }
    const copies = await Promise.all([...by].map(([s, bodies]) => this.ask(s, { kind: 'share', id: this.nextAsk++, bodies })));
    if (this.clashStop >= run) return stopped; // stopped while copying
    const extra = copies.flatMap((c) => (c.kind === 'share' ? c.solids : []));
    if (!this.checker) {
      this.checker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
      this.checker.onmessage = ({ data }: MessageEvent<Response>) => {
        if (data.kind !== 'clash') return;
        this.checking.get(data.id)?.(data.result);
        this.checking.delete(data.id);
      };
    }
    const id = this.nextAsk++;
    return new Promise((done) => {
      this.checking.set(id, done);
      this.checker!.postMessage({ kind: 'clash', id, ask, extra } satisfies Request);
    });
  }

  /**
   * Ends a check under way: it answers with what it found so far; a check that does not within `ms` (one long test)
   * is ended at once, its worker made anew for the next.
   */
  stopClash(ms = 1000) {
    this.clashStop = this.clashRun;
    const [checker, owed] = [this.checker, [...this.checking.keys()]];
    if (!checker || !owed.length) return;
    checker.postMessage({ kind: 'stopClash' } satisfies Request);
    setTimeout(() => {
      if (this.checker !== checker || !owed.some((id) => this.checking.has(id))) return;
      checker.terminate();
      this.checker = null;
      for (const done of this.checking.values()) done({ hits: [], zones: [], sweeps: [], failed: [], stopped: true });
      this.checking.clear();
    }, ms);
  }

  private ask(shard: Shard, request: Extract<Request, { id: number }>): Promise<Response> {
    shard.worker.postMessage(request);
    return new Promise((done) => this.asked.set(request.id, done));
  }

  build(bodies: { id: string; features: BuildFeature[] }[]) {
    const ids = new Set(bodies.map((p) => p.id));
    const gone = new Map<Shard, string[]>();
    for (const id of this.sent.keys()) {
      if (ids.has(id)) continue;
      for (const m of [this.sent, this.keySent, this.keyBuilt, this.fromCache]) m.delete(id);
      const s = this.owner.get(id);
      if (s) gone.set(s, [...(gone.get(s) ?? []), id]);
      this.owner.delete(id);
    }
    for (const [s, list] of gone) s.worker.postMessage({ kind: 'forget', bodies: list } satisfies Request);
    for (const id of this.waiting.keys()) if (!ids.has(id)) this.waiting.delete(id);
    this.keyNow.clear();
    const hits: BuildPart[] = [];
    for (const p of bodies) {
      const key = stepsKey(p.features);
      // with STEP files: its mesh may be cached
      const cached = cacheKey(p.features, key, this.tolerance);
      if (cached) this.keyNow.set(p.id, cached);
      if (this.sent.get(p.id) === key) continue;
      this.sent.set(p.id, key);
      // a cached mesh (not while an older build of it is under way: it would come after); its solid is built when asked for
      const mesh = cached ? this.cache.get(cached)?.mesh : undefined;
      if (mesh?.exact !== undefined && !this.shards.some((s) => s.building.has(p.id))) {
        this.waiting.delete(p.id);
        hits.push(p);
        if (!this.ready.length) queueMicrotask(() => this.handOut());
        this.ready.push({ id: p.id, mesh });
        this.fromCache.add(p.id);
      } else this.waiting.set(p.id, p);
    }
    const now = new Set(this.keyNow.values());
    for (const k of this.cache.keys()) if (!now.has(k)) this.cache.delete(k);
    // each to a worker, in turn (one that kept it: there)
    const later = new Map<Shard, BuildPart[]>();
    for (const p of hits) {
      const s = this.owner.get(p.id) ?? this.shards[this.nextShard++ % this.shards.length];
      this.owner.set(p.id, s);
      later.set(s, [...(later.get(s) ?? []), p]);
    }
    for (const [s, parts] of later) s.worker.postMessage({ kind: 'later', bodies: parts } satisfies Request);
    this.pump();
  }

  private handOut() {
    const results = this.ready.splice(0);
    const done = !this.busy();
    this.onResults(results, done);
    if (done) this.idlers.splice(0).forEach((go) => go());
  }

  /**
   * Hands waiting bodies to free workers, never one still being built: a worker takes what it keeps (it read their
   * STEP files already), then new bodies, the biggest first, in lots of about a quarter of each one's share. Bodies
   * with the same steps (linked copies) go together: the worker builds them once (one kept elsewhere moves along).
   */
  private pump() {
    const units = new Map<string, BuildPart[]>();
    for (const p of this.waiting.values()) {
      if (this.shards.some((s) => s.building.has(p.id))) continue;
      const key = this.sent.get(p.id) ?? '';
      units.set(key, [...(units.get(key) ?? []), p]);
    }
    if (!units.size) return;
    if (this.waiting.size >= this.growAt) while (this.shards.length < this.most) this.spawn();
    // the size of its steps (without STEP text) and of its STEP files: roughly what it takes to build
    const queue = [...units].map(([key, parts]) => ({ parts, cost: key.length + stepSize(parts[0].features) })).sort((a, b) => b.cost - a.cost);
    const lot = queue.reduce((n, u) => n + u.cost, 0) / (this.shards.length * 4);
    for (const shard of this.shards.filter((s) => !s.building.size)) {
      const kept = (u: (typeof queue)[number]) => u.parts.some((p) => this.owner.get(p.id) === shard);
      const take = [...queue.filter(kept), ...queue.filter((u) => u.parts.every((p) => !this.owner.has(p.id)))];
      const parts: BuildPart[] = [];
      let cost = 0;
      for (const u of take) {
        if (parts.length && cost + u.cost > lot) break;
        parts.push(...u.parts);
        cost += u.cost;
        queue.splice(queue.indexOf(u), 1);
      }
      if (!parts.length) continue;
      const moved = new Map<Shard, string[]>();
      for (const { id } of parts) {
        const key = this.keyNow.get(id);
        if (key) this.keySent.set(id, key);
        this.fromCache.delete(id);
        const old = this.owner.get(id);
        if (old && old !== shard) moved.set(old, [...(moved.get(old) ?? []), id]);
        this.owner.set(id, shard);
        shard.building.add(id);
        this.waiting.delete(id);
      }
      for (const [s, ids] of moved) s.worker.postMessage({ kind: 'forget', bodies: ids } satisfies Request);
      shard.worker.postMessage({ kind: 'build', bodies: parts, tolerance: this.tolerance } satisfies Request);
    }
  }
}
