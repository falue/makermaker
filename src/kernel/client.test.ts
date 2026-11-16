import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { BodyResult } from './worker';

/** A stand-in geometry worker: keeps what it is sent, answers only when told. */
class FakeWorker {
  static all: FakeWorker[] = [];
  onmessage: ((e: { data: unknown }) => void) | null = null;
  sent: { kind: string; bodies?: { id: string }[] }[] = [];
  terminated = false;
  constructor() {
    FakeWorker.all.push(this);
  }
  postMessage(m: { kind: string }) {
    this.sent.push(m);
  }
  terminate() {
    this.terminated = true;
  }
  say(data: unknown) {
    this.onmessage?.({ data });
  }
}

describe('Kernel', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    FakeWorker.all = [];
    vi.stubGlobal('Worker', FakeWorker);
    vi.stubGlobal('location', { search: '' });
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('stops a worker stuck in a coat: that body fails, the others build again elsewhere', async () => {
    const { Kernel } = await import('./client');
    const results: BodyResult[] = [];
    const kernel = new Kernel((r) => results.push(...r), () => {});
    const box = { kind: 'base', axis: 'xy', offset: 0 };
    const body = (id: string, depth: number) => ({ id, features: [{ id: `e${id}`, type: 'extrude', plane: box, profiles: [], depth, mode: 'add', through: false }] as never });
    kernel.build([body('a', 1), body('b', 2)]);
    const busy = FakeWorker.all.find((w) => w.sent.some((m) => m.kind === 'build' && m.bodies!.some((b) => b.id === 'a')))!;
    const lot = busy.sent.find((m) => m.kind === 'build')!.bodies!.map((b) => b.id);
    busy.say({ kind: 'slow', body: 'a', feature: 'k' });
    vi.advanceTimersByTime(29_000);
    expect(busy.terminated).toBe(false);
    vi.advanceTimersByTime(2_000);
    expect(busy.terminated).toBe(true);
    expect(results).toEqual([expect.objectContaining({ id: 'a', featureId: 'k', error: expect.stringMatching(/stopped after 30 s/) })]);
    // what else that worker had goes to a live one
    for (const id of lot.filter((id) => id !== 'a')) expect(FakeWorker.all.some((w) => !w.terminated && w.sent.some((m) => m.kind === 'build' && m.bodies!.some((b) => b.id === id)))).toBe(true);
  });

  it('sends a new body sharing first steps with one a worker keeps (a piece) to that worker, waiting while it is busy', async () => {
    const { Kernel } = await import('./client');
    const kernel = new Kernel(() => {}, () => {});
    const box = { kind: 'base', axis: 'xy', offset: 0 };
    const step = (id: string, depth: number) => ({ id, type: 'extrude', plane: box, profiles: [], depth, mode: 'add', through: false });
    const piece = (id: string, index: number) => ({ id, features: [step(`e${id}`, 5), { id: `p${id}`, type: 'piece', index }] as never });
    kernel.build([piece('a', 0)]);
    const holder = FakeWorker.all.find((w) => w.sent.some((m) => m.kind === 'build'))!;
    holder.say({ kind: 'build', results: [{ id: 'a', error: 'x', featureId: '' }], done: true });
    // its worker busy again with a change to it, the piece waits for it though the others are free
    kernel.build([{ id: 'a', features: [step('ea', 5), step('ea2', 1)] as never }, piece('b', 1)]);
    const lots = () => FakeWorker.all.flatMap((w) => w.sent.filter((m) => m.kind === 'build').map((m) => [w, m.bodies!.map((b) => b.id)] as const));
    expect(lots().filter(([, ids]) => ids.includes('b'))).toEqual([]);
    holder.say({ kind: 'build', results: [{ id: 'a', error: 'x', featureId: '' }], done: true });
    expect(lots().filter(([, ids]) => ids.includes('b')).map(([w]) => w)).toEqual([holder]);
  });

  it('replaces a worker OpenCascade crashed in: the body builds again in a fresh one, crashing there too it fails', async () => {
    const { Kernel } = await import('./client');
    const results: BodyResult[] = [];
    const kernel = new Kernel((r) => results.push(...r), () => {});
    kernel.build([{ id: 'a', features: [] }]);
    const holder = () => FakeWorker.all.find((w) => !w.terminated && w.sent.some((m) => m.kind === 'build' && m.bodies!.some((b) => b.id === 'a')))!;
    const crash = { kind: 'build', results: [{ id: 'a', error: 'null function', featureId: 'e', crashed: true }], done: true };
    const first = holder();
    first.say(crash);
    expect(first.terminated).toBe(true);
    expect(results).toEqual([]);
    const second = holder();
    expect(second).not.toBe(first);
    second.say(crash);
    expect(second.terminated).toBe(true);
    expect(results).toEqual([expect.objectContaining({ id: 'a', error: 'null function', featureId: 'e' })]);
  });

  it('leaves a worker alone once its coat is done', async () => {
    const { Kernel } = await import('./client');
    const kernel = new Kernel(() => {}, () => {});
    kernel.build([{ id: 'a', features: [] }]);
    const w = FakeWorker.all.find((x) => x.sent.length)!;
    w.say({ kind: 'slow', body: 'a', feature: 'k' });
    w.say({ kind: 'slow', body: 'a', feature: null });
    vi.advanceTimersByTime(60_000);
    expect(w.terminated).toBe(false);
  });
});
