import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import init from 'replicad-opencascadejs';
import { getOC, measureVolume, setOC, type Shape3D } from 'replicad';
import { beforeAll, describe, expect, it } from 'vitest';
import { buildBody, type BuildFeature } from './build';

const wasm = readFileSync(createRequire(import.meta.url).resolve('replicad-opencascadejs/wasm'));
beforeAll(async () => setOC(await init({ wasmBinary: wasm })), 60_000);

// Stress forms that broke Shell or Coat before (2026-11-14): fillets meeting at corners, a fillet as wide as the wall,
// thin walls, hollow bodies, no flat face.
const f = (o: object) => o as unknown as BuildFeature;
const ground = { kind: 'base', axis: 'xy', offset: 0 } as const;
const rect = (w: number, h: number, r = 0) => ({ id: `r${w}${h}${r}`, kind: 'rect', x: 0, y: 0, w, h, r, rot: 0 });
const ext = (profiles: object[], depth: number, mode = 'add', offset = 0) => f({ id: `e${depth}${mode}`, type: 'extrude', plane: { ...ground, offset }, profiles, depth, mode, through: false });
const fin = (mode: string, size: number, edges: string) => f({ id: `f${mode}${size}${edges}`, type: 'finish', mode, size, edges, enabled: true, baked: false, skip: [] });
const shell = (thickness: number, open: number[][] = []) => f({ id: `h${thickness}`, type: 'shell', thickness, open });
const coat = (thickness: number, corners: string, skin = false) => f({ id: `k${thickness}${corners}`, type: 'coat', thickness, corners, exclude: [], skin });

const roundBox = [ext([rect(40, 30)], 20), fin('fillet', 3, 'all')]; // three fillets at each corner
const tray = [ext([rect(50, 40)], 15), ext([rect(48, 38, 3)], -13, 'cut', 15)]; // 1 mm walls, round inside corners
const torus = [f({ id: 'r', type: 'revolve', plane: ground, profiles: [{ id: 'c', kind: 'circle', x: 20, y: 0, d: 10 }], axis: { at: [0, 0], dir: [0, 1] }, angle: 360, mode: 'add' })];

function sound(s: Shape3D) {
  const check = new (getOC().BRepCheck_Analyzer)(s.wrapped, true, false, false);
  try {
    return check.IsValid();
  } finally {
    check.delete();
  }
}

/** The body's volume and the step's, which must be a sound solid. */
function volumes(body: BuildFeature[], step: BuildFeature[]) {
  const [before, after] = [buildBody(body), buildBody([...body, ...step])];
  try {
    expect(sound(after)).toBe(true);
    return [measureVolume(before), measureVolume(after)];
  } finally {
    before.delete();
    after.delete();
  }
}

describe('shell and coat on hard forms', { timeout: 60_000 }, () => {
  it('shells a box rounded all over, open and closed', () => {
    const [v0, open] = volumes(roundBox, [shell(2, [[0, 0, 20]])]);
    const [, closed] = volumes(roundBox, [shell(2)]);
    expect(open).toBeLessThan(closed);
    expect(closed).toBeLessThan(v0 / 2); // walls only
  });

  it('shells with walls as thick as the fillets', () => {
    const body = [ext([rect(40, 30)], 20), fin('fillet', 5, 'vertical'), fin('chamfer', 2, 'top')];
    const [v0, v] = volumes(body, [shell(5, [[0, 0, 0]])]);
    expect(v).toBeLessThan(v0);
  });

  it('coats a box rounded all over by more than its fillets, sharp the same as round', () => {
    const [v0, round] = volumes(roundBox, [coat(5, 'round')]);
    const [, sharp] = volumes(roundBox, [coat(5, 'sharp')]);
    expect(round).toBeGreaterThan(v0);
    expect(sharp).toBeCloseTo(round, 3);
  });

  it('coats a thin-walled tray past its round inside corners', () => {
    const [, v] = volumes(tray, [coat(5, 'sharp')]);
    expect(v).toBeCloseTo(60 * 50 * 25 - 38 * 28 * 13, 1); // the cavity 5 smaller each way, its corners sharp
  });

  it('coats a hollow body: its cavity shrinks', () => {
    const [hollow, v] = volumes([...roundBox, shell(1)], [coat(1, 'round')]);
    const [, solid] = volumes(roundBox, [coat(1, 'round')]);
    expect(v).toBeGreaterThan(hollow);
    expect(v).toBeLessThan(solid / 2); // still hollow
  });

  it('shells a rounded hex prism with walls nearly half its height: walls, not a sliver', () => {
    const hex = [ext([{ id: 'n', kind: 'ngon', x: 0, y: 0, d: 30, sides: 6, rot: 0 }], 12), fin('fillet', 2, 'all')];
    const [v0, v] = volumes(hex, [shell(5)]);
    expect(v).toBeGreaterThan(v0 * 0.8); // a cavity 2 mm high inside
    expect(v).toBeLessThan(v0);
  });

  it('shells a hollow body: its walls hollow too', () => {
    const hollow = [ext([rect(40, 30)], 20), f({ ...shell(4), id: 'h0' })];
    const [v0, v] = volumes(hollow, [shell(1)]);
    expect(v).toBeLessThan(v0 * 0.8);
  });

  it('shells a body without a flat face, closed', () => {
    const [v0, v] = volumes(torus, [shell(1)]);
    expect(v).toBeLessThan(v0 / 2);
  });

  it('refuses walls that would fill the whole body at once', () => {
    expect(() => buildBody([...tray, shell(8)])).toThrow(/fill the whole body/);
  });
});
