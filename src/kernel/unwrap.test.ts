import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import init from 'replicad-opencascadejs';
import { makeBox, makeCylinder, makeSphere, setOC, type Shape3D } from 'replicad';
import { beforeAll, describe, expect, it } from 'vitest';
import { buildBody, type BuildFeature } from './build';
import { loopArea, type P2 } from './flatten';
import { unwrap } from './unwrap';

const wasm = readFileSync(createRequire(import.meta.url).resolve('replicad-opencascadejs/wasm'));
beforeAll(async () => setOC(await init({ wasmBinary: wasm })), 60_000);

/** Everything a body unwraps into: how many nets, their area (outlines less holes), folds, and its worst stretch. */
function unwrapped(shape: Shape3D) {
  const { pieces, stretch } = unwrap(shape);
  shape.delete();
  const cuts = pieces.flatMap((p) => p.cuts);
  const area = cuts.filter((c) => !c.mark && !c.open).reduce((n, c) => n + (c.hole ? -1 : 1) * Math.abs(loopArea(c.pts)), 0);
  return { nets: pieces.length, area, folds: cuts.filter((c) => c.mark).length, open: cuts.filter((c) => c.open && !c.mark).length, stretch };
}

describe('unwrap', () => {
  it('unwraps a box into one net of its six faces, five folds, its true area', () => {
    const u = unwrapped(makeBox([0, 0, 0], [40, 30, 20]));
    expect(u).toMatchObject({ nets: 1, folds: 5, open: 0, stretch: 0 });
    expect(u.area).toBeCloseTo(2 * (40 * 30 + 40 * 20 + 30 * 20), 3);
  });
  it('rolls a cylinder out: its side and both ends at their true area, no stretch', () => {
    // its ends cannot hinge on its side (round there, straight here): three pieces
    const u = unwrapped(makeCylinder(10, 30));
    expect(u).toMatchObject({ nets: 3, folds: 0, open: 0, stretch: 0 });
    // meshed to 0.05 mm: the chords lose a little of the round
    expect(u.area).toBeCloseTo(2 * Math.PI * 10 * 30 + 2 * Math.PI * 100, -1);
  });
  it('rolls a cone (a revolved slant) out round its apex at its true area', () => {
    const profile = { id: 'q', kind: 'polygon', pts: [[0, 0], [15, 0], [5, 20], [0, 20]], r: 0, rot: 0 };
    const cone = buildBody([{ id: 'r', type: 'revolve', plane: { kind: 'base', axis: 'xy', offset: 0 }, profiles: [profile], axis: { at: [0, 0], dir: [0, 1] }, angle: 360, mode: 'add' } as unknown as BuildFeature]);
    const u = unwrapped(cone);
    expect(u).toMatchObject({ nets: 3, open: 0, stretch: 0 });
    const slant = Math.hypot(10, 20);
    expect(u.area).toBeCloseTo(Math.PI * (15 + 5) * slant + Math.PI * (225 + 25), -1);
  });
  it('cuts a sphere into gores, each under 5 % stretch, at its true area', () => {
    const u = unwrapped(makeSphere(15));
    expect(u.nets).toBeGreaterThan(1);
    expect(u.open).toBe(0);
    expect(u.stretch).toBeLessThanOrEqual(0.05);
    // the mesh's flat triangles lose a little of the round
    expect(Math.abs(u.area / (4 * Math.PI * 225) - 1)).toBeLessThan(0.01);
  });
  it('unwraps a hollow box (a closed cavity) inside first, its outside or both when asked', () => {
    const hollow = () => {
      const [outer, inner] = [makeBox([0, 0, 0], [40, 30, 20]), makeBox([2, 2, 2], [38, 28, 18])];
      const out = outer.cut(inner);
      [outer, inner].forEach((s) => s.delete());
      return out;
    };
    const area = (pieces: ReturnType<typeof unwrap>['pieces']) => pieces.flatMap((p) => p.cuts).filter((c) => !c.mark && !c.open).reduce((n, c) => n + Math.abs(loopArea(c.pts)), 0);
    const sides = (['inside', 'outside', 'both'] as const).map((side) => {
      const shape = hollow();
      const u = unwrap(shape, side);
      shape.delete();
      return u;
    });
    const plain = hollow();
    const first = unwrap(plain);
    plain.delete();
    expect(first.hollow).toBe(true);
    expect(first.side).toBe('inside');
    expect(area(first.pieces)).toBeCloseTo(2 * (36 * 26 + 36 * 16 + 26 * 16), 6);
    expect(area(sides[0].pieces)).toBeCloseTo(area(first.pieces), 6);
    expect(area(sides[1].pieces)).toBeCloseTo(2 * (40 * 30 + 40 * 20 + 30 * 20), 6);
    expect(sides[2].pieces).toHaveLength(2);
    // a solid box is not hollow: all its faces
    const box = makeBox([0, 0, 0], [10, 10, 10]);
    const solid = unwrap(box);
    box.delete();
    expect([solid.hollow, solid.side, area(solid.pieces)]).toEqual([false, 'outside', 600]);
  });
  it("lays a cut block's net square to X and Y (its straight edges, not its smallest box)", () => {
    const [box, ball, pipe] = [makeBox([0, 0, 0], [50, 40, 25]), makeSphere(12).translate([50, 40, 25]), makeCylinder(5, 60, [-5, 20, 12], [1, 0, 0])];
    const cut = box.cut(ball).cut(pipe);
    [box, ball, pipe].forEach((s) => s.delete());
    const { pieces } = unwrap(cut);
    cut.delete();
    const big = pieces.reduce((a, b) => (b.faces.length > a.faces.length ? b : a));
    const edges = big.cuts.filter((c) => !c.mark).flatMap((c) => c.pts.slice(1).map((q, i) => [c.pts[i], q]));
    const straight = edges.filter(([p, q]) => Math.hypot(q[0] - p[0], q[1] - p[1]) > 5);
    expect(straight.length).toBeGreaterThan(4);
    for (const [p, q] of straight) expect(Math.min(Math.abs(q[0] - p[0]), Math.abs(q[1] - p[1]))).toBeLessThan(1e-6);
  });
  it("joins a plate's faces round holes and pockets into nets whose faces never overlap", () => {
    let plate: Shape3D = makeBox([0, 0, 0], [58, 58, 20]);
    for (let i = 0; i < 4; i++)
      for (let j = 0; j < 4; j++) {
        const tool = (i + j) % 2 ? makeBox([8 + 12 * i, 8 + 12 * j, 12], [14 + 12 * i, 14 + 12 * j, 30]) : makeCylinder(3, 40, [11 + 12 * i, 11 + 12 * j, -5]);
        const next = plate.cut(tool);
        [plate, tool].forEach((s) => s.delete());
        plate = next;
      }
    const { pieces } = unwrap(plate);
    plate.delete();
    // the pockets' walls (deeper than wide) would overlap folded into their openings
    const side = (a: P2, b: P2, c: P2) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    const crosses = ([p, q]: P2[], [r, s]: P2[]) => side(r, s, p) * side(r, s, q) < -1e-6 && side(p, q, r) * side(p, q, s) < -1e-6;
    for (const { faces } of pieces) {
      const segs = faces.map((f) => f.loops.flatMap((l) => l.map((p, k) => [p, l[(k + 1) % l.length]])));
      segs.forEach((own, i) => segs.slice(i + 1).forEach((other) => expect(own.some((s) => other.some((t) => crosses(s, t)))).toBe(false)));
    }
  });
});

