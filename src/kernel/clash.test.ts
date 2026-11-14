import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import init from 'replicad-opencascadejs';
import { makeBox, makeCompound, makeCylinder, setOC, type Shape3D } from 'replicad';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { stepsOn } from '../doc/frames';
import { clashes, pairKey, shared } from './clash';
import { Solid } from './measure';

const wasm = readFileSync(createRequire(import.meta.url).resolve('replicad-opencascadejs/wasm'));
beforeAll(async () => setOC(await init({ wasmBinary: wasm })), 60_000);

const box = (w = 10) => new Solid(makeBox([-w / 2, -w / 2, 0], [w / 2, w / 2, w]) as Shape3D);
const place = (x = 0, y = 0, angle = 0) => ({ axis: [0, 0, 1] as [number, number, number], angle, offset: [x, y, 0] as [number, number, number] });
const noJoints = { motions: [], ignore: [] };
const along = (amount: number) => ({ kind: 'slider' as const, at: [0, 0, 0] as [number, number, number], dir: [1, 0, 0] as [number, number, number], amount });
const world = () => new Map([['a', box()], ['b', box()]]);

describe('clashes', () => {
  it('overlap: the shared part, whatever is asked about', async () => {
    const r = await clashes(world(), { bodies: [{ id: 'a', place: place() }, { id: 'b', place: place(5) }], of: ['a'], clearance: 0, ...noJoints });
    expect(r.hits).toHaveLength(1);
    expect(r.hits[0].volume).toBeCloseTo(500, 3);
    expect(r.hits[0].vertices.length).toBeGreaterThan(0);
    expect(r.zones).toHaveLength(0);
  });
  it('touching is not an overlap', async () => {
    expect((await clashes(world(), { bodies: [{ id: 'a', place: place() }, { id: 'b', place: place(10) }], of: ['a', 'b'], clearance: 0, ...noJoints })).hits).toHaveLength(0);
  });
  it('a body wholly inside another counts, also when both are several solids; a gap does not', async () => {
    const two = (lo: number, hi: number) => new Solid(makeCompound([makeBox([lo, lo, lo], [hi, hi, hi]), makeBox([200 + lo, 0, 0], [200 + hi, 10, 10])]) as unknown as Shape3D);
    const bodies = [{ id: 'a', place: place() }, { id: 'b', place: place() }];
    const inside = await clashes(new Map([['a', two(0, 100)], ['b', two(40, 50)]]), { bodies, of: ['a'], clearance: 0, ...noJoints });
    expect(inside.hits).toHaveLength(1);
    expect(inside.hits[0].volume).toBeCloseTo(2000, 3); // each small box inside its big one
    const apart = new Map([['a', two(0, 10)], ['b', new Solid(makeBox([20, 0, 0], [30, 10, 10]) as Shape3D)]]);
    expect((await clashes(apart, { bodies, of: ['a'], clearance: 0, ...noJoints })).hits).toHaveLength(0);
    const hollow = new Solid(makeBox([0, 0, 0], [100, 100, 100]).cut(makeBox([10, 10, 10], [90, 90, 90])) as Shape3D);
    const inCavity = await clashes(new Map([['a', hollow], ['b', two(40, 50)]]), { bodies, of: ['a'], clearance: 1, ...noJoints });
    expect(inCavity.hits).toHaveLength(0); // in its cavity, far from its walls
    const near = await clashes(new Map([['a', hollow], ['b', new Solid(makeBox([40, 40, 40], [89.5, 50, 50]) as Shape3D)]]), { bodies, of: ['a'], clearance: 1, ...noJoints });
    expect(near.hits[0].closest).toBeCloseTo(0.5, 6);
  });
  it('clearance: a gap smaller than it counts, with the real distance; a bigger one does not', async () => {
    const near = await clashes(world(), { bodies: [{ id: 'a', place: place() }, { id: 'b', place: place(10.05) }], of: ['a'], clearance: 0.1, ...noJoints });
    expect(near.hits).toHaveLength(1);
    expect(near.hits[0].closest).toBeCloseTo(0.05, 6);
    expect(near.zones.map((z) => z.id)).toEqual(['a']);
    expect((await clashes(world(), { bodies: [{ id: 'a', place: place() }, { id: 'b', place: place(10.2) }], of: ['a'], clearance: 0.1, ...noJoints })).hits).toHaveLength(0);
  });
  it('a pair ignored stays out; only what is asked about counts', async () => {
    const bodies = [{ id: 'a', place: place() }, { id: 'b', place: place(5) }];
    expect((await clashes(world(), { bodies, of: ['a'], clearance: 0, motions: [], ignore: [pairKey('a', 'b')] })).hits).toHaveLength(0);
    const three = new Map([['a', box()], ['b', box()], ['c', box()]]);
    const r = await clashes(three, { bodies: [...bodies, { id: 'c', place: place(5, 5) }], of: ['c'], clearance: 0, motions: [], ignore: [] });
    expect(r.hits.map((h) => pairKey(h.a, h.b)).sort()).toEqual([pairKey('a', 'c'), pairKey('b', 'c')].sort());
  });
  it('a joint moving: found where it starts hitting, between steps, what moves together not against itself', async () => {
    const steps = [0, 10, 20, 30].map((value) => ({ value, places: { a: place(value) } }));
    const r = await clashes(world(), { bodies: [{ id: 'a', place: place() }, { id: 'b', place: place(25) }], of: ['a'], clearance: 0, motions: [{ joint: 'j', sweep: along(30), steps }], ignore: [] });
    expect(r.hits).toHaveLength(1);
    expect(r.hits[0].joint).toBe('j');
    expect(Math.abs(r.hits[0].value! - 15)).toBeLessThan(0.1);
    expect(r.hits[0].indices.length).toBeGreaterThan(0);
    expect(r.sweeps.map((z) => z.id)).toEqual(['a']);
  });
  it('a clearance also applies through the motion', async () => {
    const steps = [0, 14.95].map((value) => ({ value, places: { a: place(value) } }));
    const r = await clashes(world(), { bodies: [{ id: 'a', place: place() }, { id: 'b', place: place(25) }], of: ['a'], clearance: 0.1, motions: [{ joint: 'j', sweep: along(14.95), steps }], ignore: [] });
    expect(r.hits[0]).toMatchObject({ joint: 'j', value: 14.95 });
    expect(r.hits[0].closest).toBeCloseTo(0.05, 6);
  });
  it('stopped at a pause: what it found so far', async () => {
    let now = 0;
    const clock = vi.spyOn(performance, 'now').mockImplementation(() => (now += 100));
    const many = new Map(['a', 'b', 'c'].map((id) => [id, box()]));
    const bodies = ['a', 'b', 'c'].map((id, k) => ({ id, place: place(k) }));
    const ask = { bodies, of: ['a', 'b', 'c'], clearance: 0, motions: [], ignore: [] };
    const cut = await clashes(many, ask, () => true);
    clock.mockRestore();
    expect(cut.stopped).toBe(true);
    expect(cut.hits).toHaveLength(0);
    const whole = await clashes(many, ask);
    expect(whole.stopped).toBeUndefined();
    expect(whole.hits).toHaveLength(3);
  });
  it('a thin part between two steps is still found: the whole way counts', async () => {
    const thin = new Map([['a', box()], ['t', new Solid(makeBox([-0.1, -5, 0], [0.1, 5, 10]) as Shape3D)]]);
    const steps = [0, 30].map((value) => ({ value, places: { a: place(value) } }));
    const r = await clashes(thin, { bodies: [{ id: 'a', place: place() }, { id: 't', place: place(15) }], of: ['a'], clearance: 0, motions: [{ joint: 'j', sweep: along(30), steps }], ignore: [] });
    expect(r.hits).toHaveLength(1);
    expect(r.hits[0].joint).toBe('j');
    expect(r.hits[0].indices.length).toBeGreaterThan(0);
  });
  it('a round part sliding: found on its whole way, not only where it starts', async () => {
    const pin = new Solid(makeCylinder(5, 10, [0, 0, 0], [0, 0, 1]) as Shape3D);
    const wall = new Solid(makeBox([-0.1, -5, 0], [0.1, 5, 10]) as Shape3D);
    const steps = [0, 30].map((value) => ({ value, places: { a: place(value) } }));
    const r = await clashes(new Map([['a', pin], ['t', wall]]), { bodies: [{ id: 'a', place: place() }, { id: 't', place: place(15) }], of: ['a'], clearance: 0, motions: [{ joint: 'j', sweep: along(30), steps }], ignore: [] });
    expect(r.hits).toHaveLength(1);
    expect(r.sweeps.map((z) => z.id)).toEqual(['a']);
  });
  it('a hinge: what the arm passes on its way, in place', async () => {
    const arm = new Solid(makeBox([20, -3, 0], [60, 3, 6]) as Shape3D);
    const post = new Solid(makeBox([-3, -3, 0], [3, 3, 30]) as Shape3D);
    const steps = [0, 45, 90].map((value) => ({ value, places: { a: place(0, 0, value) } }));
    const sweep = { kind: 'hinge' as const, at: [0, 0, 0] as [number, number, number], dir: [0, 0, 1] as [number, number, number], amount: 90 };
    const r = await clashes(new Map([['a', arm], ['p', post]]), { bodies: [{ id: 'a', place: place() }, { id: 'p', place: place(40 * Math.cos(0.7), 40 * Math.sin(0.7)) }], of: ['a'], clearance: 0, motions: [{ joint: 'j', sweep, steps }], ignore: [] });
    expect(r.hits).toHaveLength(1);
    const zs = r.hits[0].vertices.filter((_, k) => k % 3 === 2);
    expect(Math.max(...zs)).toBeCloseTo(6, 3); // as high as the arm, up the post
  });
  it('a hinge: the first touch found between two steps, within 0.1°', async () => {
    const arm = new Solid(makeBox([20, -3, 0], [60, 3, 6]) as Shape3D);
    const post = new Solid(makeBox([25, 10, 0], [35, 20, 30]) as Shape3D);
    // the post's corner (35, 10) meets the arm's leading side (y = 3 turned): 10 cos θ - 35 sin θ = 3
    const touch = (Math.acos(3 / Math.hypot(10, 35)) - Math.atan2(35, 10)) * (180 / Math.PI);
    const steps = Array.from({ length: stepsOn(true, 90) + 1 }, (_, k) => k * 3).map((value) => ({ value, places: { a: place(0, 0, value) } }));
    const sweep = { kind: 'hinge' as const, at: [0, 0, 0] as [number, number, number], dir: [0, 0, 1] as [number, number, number], amount: 90 };
    const r = await clashes(new Map([['a', arm], ['p', post]]), { bodies: [{ id: 'a', place: place() }, { id: 'p', place: place() }], of: ['a'], clearance: 0, motions: [{ joint: 'j', sweep, steps }], ignore: [] });
    expect(r.hits).toHaveLength(1);
    expect(Math.abs(r.hits[0].value! - touch)).toBeLessThan(0.1);
  });
  it('a long slider keeps 1 mm steps: a thin wall far along is found where it starts', async () => {
    const pin = new Solid(makeCylinder(1, 10, [0, 0, 0], [0, 0, 1]) as Shape3D);
    const wall = new Solid(makeBox([148.2, -5, 0], [148.7, 5, 10]) as Shape3D); // between two of 60 steps (3.67 mm)
    const n = stepsOn(false, 220);
    const steps = Array.from({ length: n + 1 }, (_, k) => (220 * k) / n).map((value) => ({ value, places: { a: place(value) } }));
    const r = await clashes(new Map([['a', pin], ['w', wall]]), { bodies: [{ id: 'a', place: place() }, { id: 'w', place: place() }], of: ['a'], clearance: 0, motions: [{ joint: 'j', sweep: along(220), steps }], ignore: [] });
    expect(r.hits).toHaveLength(1);
    expect(Math.abs(r.hits[0].value! - 147.2)).toBeLessThan(0.1);
  });
  it('a boolean that fails: the pair counts as not checked, the others still are', async () => {
    const three = new Map([['a', box()], ['b', box()], ['c', box()]]);
    const bodies = [{ id: 'a', place: place() }, { id: 'b', place: place(5) }, { id: 'c', place: place(5, 5) }];
    let calls = 0;
    const failsFirst = (u: Shape3D, v: Shape3D) => {
      if (calls++ === 0) throw new Error('OpenCascade failed'); // a-b, the first pair
      return shared(u, v);
    };
    const r = await clashes(three, { bodies, of: ['a', 'b', 'c'], clearance: 0, motions: [], ignore: [] }, undefined, failsFirst);
    expect(r.unchecked).toBe(1);
    expect(r.hits.map((h) => pairKey(h.a, h.b))).toEqual([pairKey('a', 'c'), pairKey('b', 'c')]);
  });
  it('anything else failing ends the check with what it found and what failed', async () => {
    let now = 0;
    const clock = vi.spyOn(performance, 'now').mockImplementation(() => (now += 100));
    const many = new Map(['a', 'b', 'c'].map((id) => [id, box()]));
    const bodies = ['a', 'b', 'c'].map((id, k) => ({ id, place: place(k) }));
    let pauses = 0;
    const breaks = () => {
      if (++pauses === 3) throw new Error('broken'); // in the scan, before the last pair
      return false;
    };
    const r = await clashes(many, { bodies, of: ['a', 'b', 'c'], clearance: 0, motions: [], ignore: [] }, breaks);
    clock.mockRestore();
    expect(r.error).toBe('broken');
    expect(r.hits.length).toBeGreaterThan(0);
    expect(r.stopped).toBeUndefined();
  });
});
