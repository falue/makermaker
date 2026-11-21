import type { Resolved } from '../doc/resolve';
import type { Profile } from '../doc/types';
import type { AreaMesh, BuildFeature } from './build';
import type { ClashAsk, ClashResult } from './clash';
import type { Exact, ExactEdge } from './exact';
import type { MeasureAnswer, MeasureAsk } from './measure';
import type { Anchor } from './legend';
import type { DrawCut, ViewDrawing } from './drawing';
import type { Cut } from '../io/cutfile';
import type { Side } from './unwrap';
import type { BodyResult, ExportBody, ExportFile, ExportFormat, Piece, PrintCheck, Request, Response, Unwrapped } from './worker';
import { sharedSteps, stepsKey } from './key';
import { cacheKey, type Cached } from './meshCache';
import { ClashPool } from './clashPool';

type V3 = [number, number, number];
type BuildPart = Extract<Request, { kind: 'build' }>['bodies'][number];
/** A geometry worker, the bodies it builds now, and its results so far (a linked copy takes its source's); `slow`: the shell or coat it works on, since when. */
type Shard = { worker: Worker; building: Set<string>; built: Map<string, BodyResult>; slow?: { body: string; feature: string; since: number } };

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
  /** How long (ms) a worker may work on one shell or coat before it is stopped: OpenCascade can run for minutes on one. */
  private readonly stuckAfter = 30_000;
  /** What was last sent to build, by body: to build again elsewhere when its worker is stopped. */
  private parts = new Map<string, BuildPart>();
  private shards: Shard[] = [];
  private owner = new Map<string, Shard>();
  private sent = new Map<string, string>();
  private waiting = new Map<string, BuildPart>();
  /** Answers awaited from the workers, by request id. */
  private asked = new Map<number, { done: (answer: Response) => void; shard: Shard }>();
  private nextAsk = 0;
  private tolerance = 0.05;
  private idlers: (() => void)[] = [];
  /** Who waits for certain bodies only to be built (see `built`). */
  private awaited: { ids: string[]; done: () => void }[] = [];
  /** What each body's solid is, for the checking workers: new with every build sent. */
  private solidKey = new Map<string, string>();
  private nextSolid = 0;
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
    setInterval(() => {
      for (const s of this.shards) if (s.slow && performance.now() - s.slow.since > this.stuckAfter) this.stop(s);
    }, 1000);
  }

  /**
   * Ends worker `shard` stuck in a shell or coat and starts another: that body gets an error, the others it held are
   * built again (their solids were in it).
   */
  private stop(shard: Shard) {
    const { body, feature } = shard.slow!;
    // the body and its linked copies (the same steps) fail
    const key = this.sent.get(body);
    const error = `stopped after ${this.stuckAfter / 1000} s: OpenCascade found no way through; try another thickness, Round or Sharp`;
    this.replace(shard, [...this.owner].flatMap(([id, owner]) => (owner === shard && this.sent.get(id) === key ? [{ id, error, featureId: feature }] : [])));
  }

  /** Bodies that crashed OpenCascade, built again once in a fresh worker. */
  private crashed = new Set<string>();

  /** Ends worker `shard` and starts another: bodies `failed` get their error, the others it held are built again (their solids were in it). */
  private replace(shard: Shard, failed: BodyResult[]) {
    shard.worker.terminate();
    this.shards.splice(this.shards.indexOf(shard), 1);
    // what was asked of it gets no answer of its kind: the askers fall back to nothing
    for (const [id, ask] of this.asked) if (ask.shard === shard) ask.done({ kind: 'build', results: [], done: false }), this.asked.delete(id);
    this.spawn();
    const ids = new Set(failed.map((f) => f.id));
    for (const [id, owner] of this.owner) {
      if (owner !== shard) continue;
      this.owner.delete(id);
      this.keySent.delete(id);
      const part = this.parts.get(id);
      if (!ids.has(id) && part) this.waiting.set(id, part);
    }
    this.pump();
    const done = !this.busy();
    this.onResults(failed, done);
    if (done) this.idlers.splice(0).forEach((go) => go());
    this.handedOut();
  }

  private spawn() {
    const shard: Shard = { worker: new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }), building: new Set(), built: new Map() };
    shard.worker.onmessage = ({ data }: MessageEvent<Response>) => {
      if (data.kind === 'exact') return this.onExact(data.results);
      if (data.kind === 'slow') return void (shard.slow = data.feature ? { body: data.body, feature: data.feature, since: performance.now() } : undefined);
      if (data.kind !== 'build') {
        this.asked.get(data.id)?.done(data);
        return this.asked.delete(data.id);
      }
      // OpenCascade crashed: the worker's memory may be broken (every build there would fail), so it goes and its
      // bodies are built again; one that crashed a fresh worker too keeps its error
      const crashes = data.results.filter((r): r is Extract<BodyResult, { error: string }> => 'crashed' in r);
      if (crashes.length) {
        const failed = crashes.filter((r) => this.crashed.has(r.id));
        for (const r of crashes) this.crashed.add(r.id);
        for (const r of failed) this.crashed.delete(r.id);
        return this.replace(shard, failed);
      }
      // a linked copy's result is its source's, the same mesh (the view shares it)
      const results = data.results.map((r) => {
        const full = 'twin' in r ? { ...shard.built.get(r.twin)!, id: r.id } : r;
        shard.built.set(r.id, full);
        if ('mesh' in full) this.crashed.delete(r.id);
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
      this.handedOut();
    };
    this.shards.push(shard);
  }

  private busy() {
    return this.waiting.size > 0 || this.ready.length > 0 || this.shards.some((s) => s.building.size);
  }

  /** The bodies a worker is building now. */
  get inProgress(): string[] {
    return this.shards.flatMap((s) => [...s.building].filter((id) => !s.built.has(id)));
  }

  /** Something sent is still being worked on: a build, or a question (an export, a measure …). */
  get working() {
    return this.busy() || this.asked.size > 0;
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

  /** When bodies `ids` are built (sent or waiting to be: their results handed out); others may still be building. */
  built(ids: string[]) {
    return new Promise<void>((done) => (this.awaited.push({ ids, done }), this.handedOut()));
  }

  /** Waiters of `built` whose bodies are all out now go on. */
  private handedOut() {
    const open = (id: string) => this.waiting.has(id) || this.ready.some((r) => r.id === id) || this.shards.some((s) => s.building.has(id) && !s.built.has(id));
    this.awaited = this.awaited.filter((w) => w.ids.some(open) || (w.done(), false));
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

  /** The edges of a body's face at `at` facing `n` (body-local), loop by loop, its outline first; none: no face there. */
  async faceEdges(body: string, features: BuildFeature[], at: V3, n: V3): Promise<ExactEdge[][]> {
    const answer = await this.ask(this.home([body]), { kind: 'faceEdges', id: this.nextAsk++, features, at, n });
    return answer.kind === 'faceEdges' ? answer.loops : [];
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
   * checks build anew, in the worker that built most of the bodies (`ids`, see `home`).
   */
  async export(format: ExportFormat, bodies: ExportBody[], apart = false, ids: string[] = [], base?: string): Promise<{ files: ExportFile[]; failed: string[] }> {
    const answer = await this.ask(this.home(ids), { kind: 'export', format, id: this.nextAsk++, bodies, apart, base });
    return answer.kind === 'export' ? answer : { files: [], failed: [] };
  }

  /** The laser pieces of `bodies`, as an export would cut them (see the worker's `laserPieces`): for a preview. */
  async laser(bodies: ExportBody[], ids: string[] = []): Promise<{ pieces: Piece[]; failed: string[] }> {
    const answer = await this.ask(this.home(ids), { kind: 'laser', id: this.nextAsk++, bodies });
    return answer.kind === 'laser' ? answer : { pieces: [], failed: [] };
  }

  /** A key drawing of `bodies` with numbers pointing to `anchors` (in their body's coordinates) as a sheet piece; null: none. */
  async legend(bodies: Pick<ExportBody, 'features' | 'place'>[], anchors: (Anchor & { body: number })[], ids: string[] = []): Promise<Piece | null> {
    const answer = await this.ask(this.home(ids), { kind: 'legend', id: this.nextAsk++, bodies, anchors });
    return answer.kind === 'legend' ? answer.piece : null;
  }

  /** A drawing view of `bodies` (placed) seen from `eye`, `right` its x (see `project`), hidden edges too when `hidden`, cut by `cut`; `quick`: see `projectSeeing`. */
  async project(bodies: (Pick<ExportBody, 'features' | 'place'> & { opacity?: number })[], eye: V3, right: V3, hidden: boolean, cut: DrawCut | null, perspective: boolean, ids: string[] = [], shadows = false, quick = false): Promise<ViewDrawing> {
    const answer = await this.ask(this.home(ids), { kind: 'project', id: this.nextAsk++, bodies, eye, right, hidden, cut, perspective, shadows, quick });
    return answer.kind === 'project' ? answer.drawing : { lines: [], hatch: [], holes: [], corners: [] };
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

  /** Interference checks, in workers of their own. */
  private checks = new ClashPool();

  /** Overlaps and clearances of the bodies (see `ClashAsk`): their solids copied to the checking workers once each. */
  clash(ask: ClashAsk): Promise<ClashResult> {
    const keys = new Map(ask.bodies.flatMap((b) => (this.owner.has(b.id) ? [[b.id, this.solidKey.get(b.id)!] as const] : [])));
    return this.checks.check(ask, keys, async (ids) => {
      const by = new Map<Shard, string[]>();
      for (const id of ids) {
        const s = this.owner.get(id);
        if (s) by.set(s, [...(by.get(s) ?? []), id]);
      }
      const copies = await Promise.all([...by].map(([s, bodies]) => this.ask(s, { kind: 'share', id: this.nextAsk++, bodies })));
      return copies.flatMap((c) => (c.kind === 'share' ? c.solids : []));
    });
  }

  /** Ends a check under way (see `ClashPool.stop`). */
  stopClash(ms = 1000) {
    this.checks.stop(ms);
  }

  /** Ends the checking workers and what they keep (the panel closed: frees their memory). */
  endClash() {
    this.checks.end();
  }

  private ask(shard: Shard, request: Extract<Request, { id: number }>): Promise<Response> {
    shard.worker.postMessage(request);
    return new Promise((done) => this.asked.set(request.id, { done, shard }));
  }

  build(bodies: { id: string; features: BuildFeature[] }[]) {
    const ids = new Set(bodies.map((p) => p.id));
    const gone = new Map<Shard, string[]>();
    for (const id of this.sent.keys()) {
      if (ids.has(id)) continue;
      for (const m of [this.sent, this.keySent, this.keyBuilt, this.fromCache, this.solidKey, this.parts]) m.delete(id);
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
      this.parts.set(p.id, p);
      this.solidKey.set(p.id, String(this.nextSolid++));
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
    this.handedOut();
  }

  /**
   * Hands waiting bodies to free workers, never one still being built: a worker takes what it keeps (it read their
   * STEP files already), then new bodies, the biggest first, in lots of about a quarter of each one's share. Bodies
   * with the same steps (linked copies) go together: the worker builds them once (one kept elsewhere moves along). A new
   * body sharing first steps with bodies a worker keeps (a piece, a copy) waits for that worker: it has their states.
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
    // the worker keeping the body that shares the most first steps with this one
    const home = (u: (typeof queue)[number]) => {
      let [best, most] = [undefined as Shard | undefined, 0];
      for (const [id, s] of this.owner) {
        const p = this.parts.get(id);
        const n = p && !u.parts.includes(p) ? sharedSteps(u.parts[0].features, p.features) : 0;
        if (n > most) [best, most] = [s, n];
      }
      return best;
    };
    for (const shard of this.shards.filter((s) => !s.building.size)) {
      const kept = (u: (typeof queue)[number]) => u.parts.some((p) => this.owner.get(p.id) === shard);
      const take = [...queue.filter(kept), ...queue.filter((u) => u.parts.every((p) => !this.owner.has(p.id)) && (home(u) ?? shard) === shard)];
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
