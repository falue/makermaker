import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ClashAnswer, ClashRequest } from './clashWorker';

/** A stand-in checking worker: takes solids, then `onTask` decides what a task does. */
let onTask: (w: FakeWorker) => void = () => {};
const made: FakeWorker[] = [];
class FakeWorker {
  constructor() {
    made.push(this);
  }
  onmessage: ((e: { data: ClashAnswer }) => void) | null = null;
  onerror: ((e: { preventDefault(): void }) => void) | null = null;
  onmessageerror: unknown = null;
  terminated = false;
  postMessage(data: ClashRequest) {
    if (data.kind === 'take') queueMicrotask(() => this.onmessage?.({ data: { kind: 'took', id: data.id, have: data.keep } }));
    if (data.kind === 'mesh') queueMicrotask(() => this.onmessage?.({ data: { kind: 'meshed', id: data.id, meshes: [] } }));
    if (data.kind === 'task') queueMicrotask(() => onTask(this));
  }
  terminate() {
    this.terminated = true;
  }
}
vi.stubGlobal('Worker', FakeWorker);
const { ClashPool } = await import('./clashPool');

const ask = { bodies: ['a', 'b'].map((id) => ({ id, place: { axis: [0, 0, 1] as [number, number, number], angle: 0, offset: [0, 0, 0] as [number, number, number] } })), of: ['a', 'b'], clearance: 0, motions: [], ignore: [] };
const keys = new Map([['a', '1'], ['b', '2']]);
const share = async (ids: string[]) => ids.map((id) => ({ ids: [id], brep: '' }));

describe('ClashPool', () => {
  afterEach(() => vi.useRealTimers());
  it('a worker that fails ends the check with a note, not "Checking" forever', async () => {
    onTask = (w) => w.onerror?.({ preventDefault() {} });
    const r = await new ClashPool().check(ask, keys, share);
    expect(r.error).toBe('a checking worker failed');
    expect(r.hits).toEqual([]);
  });
  it('a worker that does not answer a stop is ended: the check ends, stopped', async () => {
    vi.useFakeTimers();
    onTask = () => {}; // one long boolean: no answer
    const pool = new ClashPool();
    const check = pool.check(ask, keys, share);
    await vi.advanceTimersByTimeAsync(0);
    pool.stop(1000);
    await vi.advanceTimersByTimeAsync(1000);
    expect((await check).stopped).toBe(true);
  });
  it('end (the panel closed): the check under way ends, stopped, and every worker is ended', async () => {
    onTask = () => {};
    made.length = 0;
    const pool = new ClashPool();
    const check = pool.check(ask, keys, share);
    await new Promise((r) => setTimeout(r, 0));
    pool.end();
    expect((await check).stopped).toBe(true);
    expect(made.length).toBeGreaterThan(0);
    expect(made.every((w) => w.terminated)).toBe(true);
  });
});
