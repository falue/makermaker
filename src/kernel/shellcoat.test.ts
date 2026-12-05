import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import init from 'replicad-opencascadejs';
import { getOC, measureVolume, setOC, type Shape3D } from 'replicad';
import { beforeAll, describe, expect, it } from 'vitest';
import { buildBody, offsetShape, type BuildFeature } from './build';
import { STILL } from '../doc/frames';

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

  it('coats a shelled cup round: its cavity, smooth, shrinks sharp as round (its seams no ridges), kept right way out', () => {
    const cup = [f({ id: 'r', type: 'revolve', plane: ground, profiles: [{ id: 'q', kind: 'polygon', pts: [[0, 0], [20, 0], [25, 30], [0, 30]], r: 0, rot: 0 }], axis: { at: [0, 0], dir: [0, 1] }, angle: 360, mode: 'add' }), fin('fillet', 2, 'all')];
    const [, shelled] = volumes(cup, [shell(1)]);
    const [, solid] = volumes(cup, [coat(1, 'round')]);
    const [, both] = volumes(cup, [shell(1), coat(1, 'round')]);
    expect(both).toBeGreaterThan(shelled);
    expect(both).toBeLessThan(solid - 1000); // the cavity stays
  });

  it('shells a loft from a rounded rectangle to a circle, closed and both ends open (OpenCascade fails on its side faces)', () => {
    const frame = (z: number) => ({ o: [0, 0, z], x: [1, 0, 0], y: [0, 1, 0], n: [0, 0, 1] });
    const loft = [f({ id: 'l', type: 'loft', ruled: false, sections: [{ frame: frame(0), profile: rect(60, 40, 8) }, { frame: frame(30), profile: { id: 'c', kind: 'circle', x: 0, y: 0, d: 50 } }] })];
    const [v0, closed] = volumes(loft, [shell(2)]);
    const [, open] = volumes(loft, [shell(2, [[0, 0, 0], [0, 0, 30]])]);
    expect(closed).toBeLessThan(v0 / 2);
    expect(open).toBeLessThan(closed);
  });

  it('refuses walls that would fill the whole body at once', () => {
    expect(() => buildBody([...tray, shell(8)])).toThrow(/fill the whole body/);
  });
});

describe('round coat of a joined body, part by part', { timeout: 60_000 }, () => {
  // two blocks with a 6 mm hole, the second 0.25 mm along: the holes make one lens of two cylinders that OpenCascade
  // cannot grow by 4 mm; each block alone it can
  const block = (id: string) => ext([rect(40, 30), { id: `c${id}`, kind: 'circle', x: 0, y: 0, d: 6 }], 10);
  const lens = [block('a'), f({ id: 'j', type: 'boolean', op: 'union', features: [block('b')], place: { ...STILL, offset: [0.25, 0, 0] } })];
  // a convex body of square edges `edges` long in all grown round by 4 (Steiner): the 40.25 x 30 x 10 box, as holes up
  // to the thickness fill
  const grown = (v: number, area: number, edges: number) => v + 4 * area + 16 * (Math.PI / 4) * edges + (4 / 3) * Math.PI * 64;
  const [v, area, edges] = [40.25 * 30 * 10, 2 * (40.25 * 30 + 40.25 * 10 + 30 * 10), 4 * (40.25 + 30 + 10)];

  it('grows each block alone and joins the coats', () => {
    const body = buildBody(lens);
    expect(() => offsetShape(body, 4, true)).toThrow(); // the whole body fails
    body.delete();
    expect(volumes(lens, [coat(4, 'round')])[1]).toBeCloseTo(grown(v, area, edges), 0);
  });

  it('takes an unbaked chamfer after the join off the parts it touches', () => {
    // a 3 mm chamfer on the second block's corner: what it takes reaches 2.75 mm into the first block
    const chamfer = f({ id: 'ch', type: 'finish', mode: 'chamfer', size: 3, edges: { pts: [[[20.25, 15, 0], [20.25, 15, 10]]], normals: [[[1, 0, 0], [0, 1, 0]]] }, enabled: true, baked: false, skip: [] });
    // 45 mm³ gone; 60 + 9 of the faces, 30√2 of chamfer; its two 45° edges count as one square edge, four square edges 3
    // shorter, two 3√2 long
    expect(volumes([...lens, chamfer], [coat(4, 'round')])[1]).toBeCloseTo(grown(v - 45, area - 69 + 30 * Math.SQRT2, edges - 12 + 6 * Math.SQRT2), 0);
  });
});
