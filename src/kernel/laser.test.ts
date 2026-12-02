import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import init from 'replicad-opencascadejs';
import { setOC } from 'replicad';
import { beforeAll, describe, expect, it } from 'vitest';
import type { BuildFeature } from './build';
import { area, bounds } from '../doc/profiles';
import { dxfOf as dxfFile } from '../io/cutfile';

/** A DXF as written (R12: CR LF, group codes right-aligned in 3), one item a line, for matching. */
const dxfOf = (...a: Parameters<typeof dxfFile>) => dxfFile(...a).replace(/\r\n/g, '\n').replace(/^ +/gm, '');
import { laserCuts, laserSvg, withKerf } from './laser';

beforeAll(async () => setOC(await init({ wasmBinary: readFileSync(createRequire(import.meta.url).resolve('replicad-opencascadejs/wasm')) })), 60_000);

const ground = { kind: 'base', axis: 'xy', offset: 0 } as const;
type V3 = [number, number, number];

describe('laserSvg', () => {
  it('draws the biggest flat face with its holes at 1:1, without finishes', () => {
    const plate: BuildFeature[] = [
      { id: 'p', type: 'extrude', plane: ground, profiles: [{ id: 'r', kind: 'rect', x: 0, y: 0, w: 100, h: 60, r: 0, rot: 0 }, { id: 'c', kind: 'circle', x: 20, y: 10, d: 10 }], depth: 4, mode: 'add', through: false },
      { id: 'f', type: 'finish', mode: 'chamfer', size: 1, edges: 'top', enabled: true, baked: false, skip: [] },
    ];
    const svg = laserSvg(plate);
    expect(svg).toContain('width="104mm" height="64mm"'); // 2 mm margin around 100 x 60
    expect(svg.match(/M/g)?.length).toBe(1); // the outline, one closed path
    expect(svg).toMatch(/<circle cx="[-\d.]+" cy="[-\d.]+" r="5"\/>/); // the hole kept a circle
  });

  it('a plate with a part bent up at 45°: the whole of it as seen from its face, the bend as a mark', () => {
    // side view (x, y; extruded 50 along z): a plate 100 long, 8 thick, its end turned up 45° for 40, a slot in that part
    const [c, s] = [Math.SQRT1_2, Math.SQRT1_2];
    const tip: [number, number] = [100 + 40 * c, 40 * s];
    const inner: [number, number] = [tip[0] - 8 * s, tip[1] + 8 * c];
    const crease = inner[0] - (inner[1] - 8) / s * c; // where the turned-up part's top meets the plate's top (y 8)
    const bent: BuildFeature[] = [
      { id: 'p', type: 'extrude', plane: ground, profiles: [{ id: 'q', kind: 'polygon', pts: [[0, 0], [100, 0], tip, inner, [crease, 8], [0, 8]], r: 0, rot: 0 }], depth: 50, mode: 'add', through: false },
    ];
    const cuts = laserCuts(bent, { at: [50, 8, 25], n: [0, 1, 0] });
    const outline = cuts.filter((k) => !k.mark && !k.hole);
    expect(outline).toHaveLength(1);
    const [x0, y0, x1, y1] = bounds({ kind: 'polygon', pts: outline[0].pts, curves: outline[0].curves, r: 0, rot: 0 });
    expect(x1 - x0).toBeCloseTo(tip[0], 3); // 0 to the turned-up part's far end
    expect(y1 - y0).toBeCloseTo(50, 3);
    const marks = cuts.filter((k) => k.mark);
    // the bend, and where the turned-up part's end (seen from above too) meets its top: across, 50 long, at their x (the face seen from outside: x runs back)
    expect(marks).toHaveLength(2);
    for (const m of marks) expect(Math.hypot(m.pts[1][0] - m.pts[0][0], m.pts[1][1] - m.pts[0][1])).toBeCloseTo(50, 3);
    expect(marks.map((m) => Math.abs(m.pts[0][0] - x0)).sort((a, b) => a - b).map((d) => +d.toFixed(3))).toEqual([+(tip[0] - inner[0]).toFixed(3), +(tip[0] - crease).toFixed(3)]);
    expect(withKerf(cuts, 1).find((k) => k.mark)).toBe(marks[0]); // a mark is drawn, not cut: no kerf
    expect(dxfOf(cuts)).toMatch(/\nPOLYLINE\n8\nMARK\n62\n3\n/);
    // filleted all round: rounded corners, the same two lines (as modelled); the far end's square corner, standing at 45°,
    // rounded by 1: the round's centre √2 back from it along x, its arc 1 out from there, so √2 - 1 shorter (that round
    // turns away from the view half way: only its half that looks this way counts)
    const round = laserCuts([...bent, { id: 'f', type: 'finish', mode: 'fillet', size: 1, edges: 'all', enabled: true, baked: false, skip: [] } as BuildFeature], { at: [50, 8, 25], n: [0, 1, 0] });
    const o = round.filter((k) => !k.mark && !k.hole);
    expect(o).toHaveLength(1);
    const [r0, , r1] = bounds({ kind: 'polygon', pts: o[0].pts, curves: o[0].curves, r: 0, rot: 0 });
    expect(r1 - r0).toBeCloseTo(tip[0] - (Math.SQRT2 - 1), 3);
    expect(o[0].curves.some(Boolean)).toBe(true);
    expect(round.filter((k) => k.mark)).toHaveLength(2);
    // a flat plate chamfered on top: its outline, no lines
    const plate = { id: 'p', type: 'extrude', plane: ground, profiles: [{ id: 'r', kind: 'rect', x: 0, y: 0, w: 100, h: 60, r: 0, rot: 0 }], depth: 4, mode: 'add', through: false } as BuildFeature;
    expect(laserCuts([plate, { id: 'f', type: 'finish', mode: 'chamfer', size: 1, edges: 'all', enabled: true, baked: false, skip: [] } as BuildFeature]).filter((k) => k.mark)).toHaveLength(0);
  });

  it('takes a picked face, allows for the kerf and writes DXF', () => {
    const block: BuildFeature[] = [{ id: 'p', type: 'extrude', plane: ground, profiles: [{ id: 'r', kind: 'rect', x: 0, y: 0, w: 100, h: 60, r: 0, rot: 0 }, { id: 'c', kind: 'circle', x: 20, y: 10, d: 10 }], depth: 30, mode: 'add', through: false }];
    // its x 50 side: 60 × 30, no hole
    const side = laserCuts(block, { at: [50, 0, 15], n: [1, 0, 0] });
    expect(side.length).toBe(1);
    const xs = side[0].pts.map((p) => p[0]);
    expect(Math.max(...xs) - Math.min(...xs)).toBeCloseTo(60, 3);
    // kerf 0.2: the outline 0.1 out each side, the hole 0.1 smaller in radius
    const cut = withKerf(laserCuts(block), 0.2);
    const ox = cut[0].pts.map((p) => p[0]);
    expect(Math.max(...ox) - Math.min(...ox)).toBeCloseTo(100.2, 3);
    expect(cut[1].circle!.r).toBeCloseTo(4.9, 3);
    const dxf = dxfOf(cut);
    expect(dxf).toContain('CIRCLE');
    expect(dxf.match(/VERTEX/g)?.length).toBe(4);
    expect(dxf.trim().endsWith('EOF')).toBe(true);
  });
});

describe("the ZOO's laser boards (src/doc/sample.ts), each cut as modelled", () => {
  // as `laserTests` there: rects centred on the body's origin, the other board's place relative to this one
  const board = (w: number, h: number, depth: number): BuildFeature => ({ id: 'p', type: 'extrude', plane: ground, profiles: [{ id: 'r', kind: 'rect', x: 0, y: 0, w, h, r: 0, rot: 0 }], depth, mode: 'add', through: false });
  const draft = (at: V3, n: V3, axis: V3, dir: V3, angle: number) => ({ id: 'd', type: 'draft', at, n, axis: { at: axis, dir }, angle }) as BuildFeature;
  const outlines = (features: BuildFeature[]) => {
    const cuts = laserCuts(features);
    const outline = cuts.filter((c) => !c.mark && !c.hole);
    expect(outline).toHaveLength(1);
    const p = { kind: 'polygon', pts: outline[0].pts, curves: outline[0].curves, r: 0, rot: 0 } as const;
    const [x0, y0, x1, y1] = bounds(p);
    // each mark: its length, and how far in from the nearer end
    const marks = cuts.filter((c) => c.mark).map((m) => ({ long: Math.hypot(m.pts[1][0] - m.pts[0][0], m.pts[1][1] - m.pts[0][1]), in: Math.min(m.pts[0][0] - x0, x1 - m.pts[0][0]) }));
    return { w: x1 - x0, h: y1 - y0, area: area(p), marks };
  };
  const across = (from: number) => [{ long: expect.closeTo(40, 3), in: expect.closeTo(from, 3) }];

  it("knows each board's sheet thickness (its cuts' colour): to its back face, a miter's too; marks have none", () => {
    for (const features of [[board(60, 3, 40)], [board(60, 6, 40), draft([30, 0, 20], [1, 0, 0], [30, -3, 0], [0, 0, 1], 45)]]) {
      const cuts = laserCuts(features);
      const thick = features.length === 1 ? 3 : 6;
      for (const c of cuts) expect(c.thick).toEqual(c.mark ? undefined : expect.closeTo(thick, 6));
    }
  });

  it('miter boards keep their full 45° ends: their outer faces, nothing cut back, a mark where the miter meets the back', () => {
    // Miter board A (60 × 6, 40 high) and B (6 × 60), each end drafted 45° about the frame's outer corner, lying on the other
    const a = outlines([board(60, 6, 40), draft([30, 0, 20], [1, 0, 0], [30, -3, 0], [0, 0, 1], 45)]);
    const b = outlines([board(6, 60, 40), draft([0, -30, 20], [0, -1, 0], [3, -30, 0], [0, 0, 1], 45)]);
    for (const o of [a, b]) expect(o).toEqual({ w: expect.closeTo(60, 3), h: expect.closeTo(40, 3), area: expect.closeTo(2400, 3), marks: across(6) });
  });

  it('finger jointed boards lose only each other\'s fingers; the bevelled sheet keeps its bevel', () => {
    // Jointed board A (60 × 4) and B (4 × 40, 28 right and 18 up of A), 40 high, 5 fingers along their 4 × 4 × 40 overlap
    const fingers = (other: BuildFeature, offset: V3, first: boolean) => ({ id: 'f', type: 'fingers', features: [other], place: { offset, axis: [0, 0, 1], angle: 0 }, count: 5, width: 0, first }) as BuildFeature;
    const [ba, bb] = [board(60, 4, 40), board(4, 40, 40)];
    const a = outlines([ba, fingers(bb, [28, 18, 0], true)]);
    const b = outlines([bb, fingers(ba, [-28, -18, 0], false)]);
    // between them the five 4 × 8 fingers go, each from one board, no more
    expect(2400 - a.area + (1600 - b.area)).toBeCloseTo(5 * 4 * 8, 3);
    expect([a.w, a.h, b.w, b.h].map((v) => +v.toFixed(3))).toEqual([60, 40, 40, 40]);
    // Bevelled sheet: 60 × 40, 6 thick, one end drafted 30° in from the top: its bottom face, whole, the bevel's top edge marked
    expect(outlines([board(60, 40, 6), draft([30, 0, 3], [1, 0, 0], [30, -20, 0], [0, 1, 0], 30)])).toEqual({ w: expect.closeTo(60, 3), h: expect.closeTo(40, 3), area: expect.closeTo(2400, 3), marks: across(6 * Math.tan(Math.PI / 6)) });
  });
});

describe('curved outlines', () => {
  const plate: BuildFeature[] = [{ id: 'p', type: 'extrude', plane: ground, profiles: [{ id: 'q', kind: 'polygon', pts: [[-20, 0], [20, 0]], curves: [null, { mid: [0, 20] }], r: 0, rot: 0 }], depth: 3, mode: 'add', through: false }];

  it('an arc stays an arc: in SVG an A, in DXF a bulge', () => {
    const [cut] = laserCuts(plate);
    expect(cut.pts).toHaveLength(2);
    expect(area({ kind: 'polygon', pts: cut.pts, curves: cut.curves, r: 0, rot: 0 })).toBeCloseTo(200 * Math.PI, 6);
    expect(laserSvg(plate)).toMatch(/A20 20 0 0 [01] /);
    expect(dxfOf([cut])).toMatch(/\n42\n-?1\n/); // a half circle: bulge ±1
    // the kerf on the true arc: 0.1 out, still a half disc
    const [k] = withKerf([cut], 0.2);
    expect(bounds({ kind: 'polygon', pts: k.pts, curves: k.curves, r: 0, rot: 0 })[2]).toBeCloseTo(20.1, 6);
  });

  it('rounded corners of a finished plate show; its chamfered top edges do not shrink it', () => {
    const rounded: BuildFeature[] = [
      { id: 'p', type: 'extrude', plane: ground, profiles: [{ id: 'r', kind: 'rect', x: 0, y: 0, w: 100, h: 60, r: 0, rot: 0 }], depth: 4, mode: 'add', through: false },
      { id: 'f', type: 'finish', mode: 'fillet', size: 5, edges: 'vertical', enabled: true, baked: false, skip: [] },
      { id: 'g', type: 'finish', mode: 'chamfer', size: 1, edges: 'top', enabled: true, baked: false, skip: [] },
    ];
    const [cut] = laserCuts(rounded);
    expect(area({ kind: 'polygon', pts: cut.pts, curves: cut.curves, r: 0, rot: 0 })).toBeCloseTo(6000 - (4 - Math.PI) * 25, 3);
  });

  it('upright edges filleted on the model cut round, as modelled; rim fillets change nothing in the cut', () => {
    const plate: BuildFeature = { id: 'p', type: 'extrude', plane: ground, profiles: [{ id: 'r', kind: 'rect', x: 0, y: 0, w: 100, h: 60, r: 0, rot: 0 }], depth: 4, mode: 'add', through: false };
    const fillet = (id: string, size: number, edges: string) => ({ id, type: 'finish', mode: 'fillet', size, edges, enabled: true, baked: false, skip: [] }) as BuildFeature;
    const outline = (features: BuildFeature[]) => {
      const cuts = laserCuts(features).filter((k) => !k.mark);
      expect(cuts).toHaveLength(1);
      return { cut: cuts[0], area: area({ kind: 'polygon', pts: cuts[0].pts, curves: cuts[0].curves, r: 0, rot: 0 }) };
    };
    const r = 8;
    const corners = outline([plate, fillet('f', r, 'vertical')]);
    expect(corners.area).toBeCloseTo(6000 - 4 * (r * r - (Math.PI * r * r) / 4), 3);
    expect(corners.cut.curves.filter(Boolean)).toHaveLength(4); // four true arcs
    expect(outline([plate, fillet('f', 1.5, 'top'), fillet('g', 1.5, 'bottom')]).area).toBeCloseTo(6000, 3);
    expect(outline([plate, fillet('f', r, 'vertical'), fillet('g', 1.5, 'top')]).area).toBeCloseTo(corners.area, 3);
  });

  it('torus sides: whole where all of them looks that way, else their seen part by the mesh silhouette', () => {
    const areas = (features: BuildFeature[], face?: { at: V3; n: V3 }) => laserCuts(features, face).filter((k) => !k.mark).map((k) => ({ hole: k.hole, area: area({ kind: 'polygon', pts: k.pts, curves: k.curves, r: 0, rot: 0 }) }));
    // a 100 × 60 block 10 high, its upright corners round (r 10), its top rim filleted 3: tori at the corners, all of
    // each looking at its front side; their outlines round the top corners by 3, exact
    const block: BuildFeature[] = [
      { id: 'p', type: 'extrude', plane: ground, profiles: [{ id: 'r', kind: 'rect', x: 0, y: 0, w: 100, h: 60, r: 10, rot: 0 }], depth: 10, mode: 'add', through: false },
      { id: 'f', type: 'finish', mode: 'fillet', size: 3, edges: 'top', enabled: true, baked: false, skip: [] },
    ];
    expect(areas(block, { at: [0, -30, 3], n: [0, -1, 0] })).toEqual([{ hole: false, area: expect.closeTo(1000 - 2 * (9 - (9 * Math.PI) / 4), 3) }]);
    // a ring: a circle r 5, 20 out, cut flat 3 above its middle, turned around the y axis; seen from the flat top its
    // torus turns away at its widest: a ring r 15 to 25 (mesh 0.01 mm, grown 0.015: within 0.3 %)
    const ring: BuildFeature[] = [{ id: 'r', type: 'revolve', plane: ground, profiles: [{ id: 'q', kind: 'polygon', pts: [[16, 3], [24, 3]], curves: [null, { mid: [20, -5] }], r: 0, rot: 0 }], axis: { at: [0, 0], dir: [0, 1] }, angle: 360, mode: 'add' }];
    const [outline, hole] = areas(ring);
    expect(outline.hole || !hole.hole).toBe(false);
    expect(Math.abs(outline.area / (625 * Math.PI) - 1)).toBeLessThan(3e-3);
    expect(Math.abs(hole.area / (225 * Math.PI) - 1)).toBeLessThan(3e-3);
  });
});

describe('loops', () => {
  it('chains edges OpenCascade lists out of order: an upright board with a slot and a hole', () => {
    const ext = (id: string, x: number, w: number, h: number, depth: number, z: number) => ({ id, type: 'extrude', plane: { ...ground, offset: z }, profiles: [{ id: `${id}p`, kind: 'rect', x, y: 0, w, h, r: 0, rot: 0 }], depth, mode: 'add', through: false }) as BuildFeature;
    const cut = (id: string, z: number, depth: number) => ({ id, type: 'boolean', op: 'subtract', features: [ext(`${id}b`, -10, 4, 10, depth, z)], place: { offset: [0, 0, 0], axis: [0, 0, 1], angle: 0 } }) as unknown as BuildFeature;
    // 60 × 40 standing, a slot 4 × 19 up from the bottom, a hole 4 × 10 above it
    const [outline, hole] = laserCuts([ext('a', 0, 60, 4, 40, 0), cut('s', -1, 20), cut('h', 26, 10)]);
    const area = (pts: [number, number][]) => Math.abs(pts.reduce((t, [x, y], i) => t + x * pts[(i + 1) % pts.length][1] - pts[(i + 1) % pts.length][0] * y, 0)) / 2;
    expect(area(outline.pts)).toBeCloseTo(60 * 40 - 4 * 19, 3);
    expect(area(hole.pts)).toBeCloseTo(4 * 10, 3);
  });
});

describe('free-form edges as arcs', () => {
  it('a bezier side cut as arcs within 1 µm: the area right, the DXF all bulges', () => {
    const plate: BuildFeature[] = [{ id: 'p', type: 'extrude', plane: ground, profiles: [{ id: 'q', kind: 'polygon', pts: [[0, 0], [40, 0]], curves: [null, { c1: [40, 30], c2: [0, 10] }], r: 0, rot: 0 }], depth: 3, mode: 'add', through: false }];
    const [cut] = laserCuts(plate);
    expect(cut.curves.filter(Boolean).length).toBeGreaterThan(2);
    const exact = area({ kind: 'polygon', pts: [[0, 0], [40, 0]], curves: [null, { c1: [40, 30], c2: [0, 10] }], r: 0, rot: 0 });
    expect(area({ kind: 'polygon', pts: cut.pts, curves: cut.curves, r: 0, rot: 0 })).toBeCloseTo(exact, 2);
    const dxf = dxfOf([cut]);
    expect(dxf.match(/VERTEX/g)!.length).toBe(cut.pts.length);
    // a bezier written straight into the DXF also turns into arcs
    const written = dxfOf([{ hole: false, pts: [[0, 0], [40, 0]], curves: [null, { c1: [40, -30], c2: [0, -10] }] }]);
    expect(written.match(/\n42\n/g)!.length).toBeGreaterThan(2);
  });
});

