import { assemble, type ClashAsk, type ClashPart, type ClashResult, type Outcome } from './clash';
import type { ClashAnswer, ClashRequest, ClashTask, KeptSolid } from './clashWorker';

/** A checking worker: the keys of the solids it has, and the answers it owes by request id. */
type Peer = { worker: Worker; have: Set<string>; owed: Map<number, (answer: ClashAnswer | Lost) => void> };
/** What a worker that ended (failed, or was stopped) answers for what it owed. */
type Lost = { kind: 'lost'; part: Partial<ClashPart> };
/** A solid as text, for the bodies `ids` (linked copies share one). */
export type SharedSolid = { ids: string[]; brep: string };

const nothing = (): ClashPart => ({ hits: [], sweeps: [], failed: [], unchecked: [], pairs: [], zones: [], candidates: [] });

/**
 * Interference checks in a few workers of their own, so building goes on meanwhile: each keeps the bodies' solids (and
 * what checks work out about them) by key between checks, and takes the check's tasks as it gets free: the joints,
 * pairs in rows (boxes and meshes: no boolean yet), then each pair that needs a boolean, the zones. What pairs and zones
 * came to is kept by key here too: a check again works out only what changed.
 */
export class ClashPool {
  /** Workers: at most one fewer than the cores, at most 6 (more hardly helps: one long boolean is the floor). */
  private readonly size = Math.min(Math.max((navigator.hardwareConcurrency || 2) - 1, 1), 6);
  private peers: Peer[] = [];
  private kept = new Map<string, Outcome>();
  private nextId = 0;
  /** Checks asked for, and the last one stopped. */
  private run = 0;
  private stopped = 0;
  /** Wakes the workers' loops waiting for tasks. */
  private wake: (() => void)[] = [];

  private spawn() {
    const peer: Peer = { worker: new Worker(new URL('./clashWorker.ts', import.meta.url), { type: 'module' }), have: new Set(), owed: new Map() };
    peer.worker.onmessage = ({ data }: MessageEvent<ClashAnswer>) => {
      peer.owed.get(data.id)?.(data);
      peer.owed.delete(data.id);
    };
    const failed = (e: Event) => {
      e.preventDefault();
      this.lose(peer, { error: 'a checking worker failed' });
    };
    peer.worker.onerror = peer.worker.onmessageerror = failed;
    this.peers.push(peer);
  }

  /** Ends `peer`: what it owed comes back as `part`. */
  private lose(peer: Peer, part: Partial<ClashPart>) {
    peer.worker.terminate();
    this.peers = this.peers.filter((p) => p !== peer);
    for (const done of peer.owed.values()) done({ kind: 'lost', part });
    peer.owed.clear();
  }

  private ask(peer: Peer, request: Extract<ClashRequest, { id: number }>): Promise<ClashAnswer | Lost> {
    return new Promise((done) => {
      peer.owed.set(request.id, done);
      peer.worker.postMessage(request);
    });
  }

  /**
   * Overlaps and clearances (see `ClashAsk`); `keys`: what each body's solid is now (bodies without one are left out);
   * `share`: solids the workers lack, as text. A check under way is stopped first.
   */
  async check(ask: ClashAsk, keys: Map<string, string>, share: (ids: string[]) => Promise<SharedSolid[]>): Promise<ClashResult> {
    if (this.peers.some((p) => p.owed.size)) this.stop();
    const run = ++this.run;
    const over = () => run !== this.run || this.stopped >= run;
    const ended: ClashResult = { hits: [], zones: [], sweeps: [], failed: [], stopped: true };
    while (this.peers.length < this.size) this.spawn();
    const bodies = ask.bodies.filter((b) => keys.has(b.id));
    const keyOf = (id: string) => keys.get(id)!;
    const lacking = bodies.filter((b) => this.peers.some((p) => !p.have.has(keyOf(b.id))));
    const copies = lacking.length ? await share(lacking.map((b) => b.id)) : [];
    if (over()) return ended;
    const keep = bodies.map((b) => keyOf(b.id));
    const peers = [...this.peers];
    await Promise.all(
      peers.map(async (p) => {
        const solids: KeptSolid[] = copies.filter((c) => c.ids.some((id) => !p.have.has(keyOf(id)))).map((c) => ({ keys: c.ids.map(keyOf), brep: c.brep }));
        const answer = await this.ask(p, { kind: 'take', id: this.nextId++, solids, keep });
        if (answer.kind === 'took') p.have = new Set(answer.have);
      }),
    );
    const live = peers.filter((p) => this.peers.includes(p));
    if (over()) return ended;
    if (!live.length) return { hits: [], zones: [], sweeps: [], failed: [], error: 'the checking workers failed' };
    // the bodies every worker has: the same pairs by the same numbers everywhere
    const known = bodies.filter((b) => live.every((p) => p.have.has(keyOf(b.id))));
    const cached = [...this.kept.keys()];
    for (const p of live) p.worker.postMessage({ kind: 'begin', ask: { ...ask, bodies: known }, keys: known.map((b) => [b.id, keyOf(b.id)]), cached } satisfies ClashRequest);

    const n = known.length;
    const queue: ClashTask[] = ask.motions.length ? [{ kind: 'motions' }] : [];
    const pairs = (n * (n - 1)) / 2;
    const rows = Math.max(1, Math.ceil(pairs / (live.length * 8)));
    for (let from = 0; from < pairs; from += rows) queue.push({ kind: 'scan', from, to: Math.min(pairs, from + rows) });
    if (ask.clearance > 0) for (let from = 0; from < n; from += 8) queue.push({ kind: 'zones', from, to: Math.min(n, from + 8) });
    /** Pairs that need a boolean: one at a time, before the rest (one long boolean holds up only its worker). */
    const tests: ClashTask[] = [];
    let scanning = 0;
    const parts: ClashPart[] = [];
    const work = async (p: Peer) => {
      while (!over()) {
        const t = queue[0]?.kind === 'motions' ? queue.shift() : (tests.shift() ?? queue.shift());
        if (!t) {
          if (!scanning) return;
          await new Promise<void>((go) => this.wake.push(go));
          continue;
        }
        if (t.kind === 'scan') scanning++;
        const answer = await this.ask(p, { kind: 'task', id: this.nextId++, task: t });
        if (t.kind === 'scan') scanning--;
        const part: ClashPart = answer.kind === 'part' ? answer.part : { ...nothing(), ...(answer.kind === 'lost' ? answer.part : {}) };
        parts.push(part);
        tests.push(...part.candidates.map((c) => ({ kind: 'test' as const, list: [c] })));
        this.wake.splice(0).forEach((go) => go());
        if (answer.kind === 'lost') return;
      }
    };
    await Promise.all(live.map(work));
    if (run !== this.run) return ended;
    const result = assemble(parts, known.map((b) => b.id), (key) => this.kept.get(key));
    if (over() && !result.stopped) result.stopped = true;
    // what this check came to is kept; a check that did not end keeps the rest too
    const now = new Map(result.stopped || result.error ? this.kept : []);
    for (const o of parts.flatMap((part) => [...part.pairs, ...part.zones])) if (!o.cached) now.set(o.key, o);
    for (const o of parts.flatMap((part) => [...part.pairs, ...part.zones])) if (o.cached && this.kept.has(o.key)) now.set(o.key, this.kept.get(o.key)!);
    this.kept = now;
    return result;
  }

  /**
   * Ends the check under way: it answers with what it found so far; a worker that does not within `ms` (one long test)
   * is ended at once, made anew for the next check.
   */
  stop(ms = 1000) {
    this.stopped = this.run;
    this.wake.splice(0).forEach((go) => go());
    const owing = this.peers.filter((p) => p.owed.size).map((p) => [p, [...p.owed.keys()]] as const);
    for (const [p] of owing) p.worker.postMessage({ kind: 'stop' } satisfies ClashRequest);
    setTimeout(() => {
      for (const [p, ids] of owing) if (ids.some((id) => p.owed.has(id))) this.lose(p, { stopped: true });
    }, ms);
  }
}
