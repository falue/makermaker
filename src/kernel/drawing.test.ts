import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import init from 'replicad-opencascadejs';
import { makeBox, makeCompound, makeCylinder, setOC, type Shape3D } from 'replicad';
import { beforeAll, describe, expect, it } from 'vitest';
import { cornersOf, drawingShape, pictureAxes, project, projectSeeing, withoutDoubled, type DrawLine } from './drawing';

const wasm = readFileSync(createRequire(import.meta.url).resolve('replicad-opencascadejs/wasm'));
beforeAll(async () => setOC(await init({ wasmBinary: wasm })), 60_000);

describe('drawing views', () => {
  it('draws hidden lines lying on each other once', () => {
    const line = (a: [number, number], b: [number, number]): DrawLine => ({ hole: false, pts: [a, b], curves: [null], open: true, hidden: true });
    const out = withoutDoubled([line([0, 0], [10, 0]), line([0, 0], [10, 0]), line([5, 0], [15, 0])]);
    // the first whole, the second gone, the third only past it
    expect(out.map((l) => l.pts.map((p) => p[0]))).toEqual([[0, 10], [10, 15]]);
  });
  it('shades the faces it sees, each in its grey, farthest first (shadows)', () => {
    const box = makeBox([0, 0, 0], [40, 30, 20]);
    const d = project(box, [1, -1, 1], false, null, undefined, false, true);
    box.delete();
    expect(d.shading?.length).toBe(3); // three faces seen from the corner
    expect(new Set(d.shading!.map((g) => g.tone)).size).toBe(3);
    expect(d.shading!.every((g) => g.tone >= 0.725 && g.tone <= 1 && g.tris.length % 6 === 0)).toBe(true);
    expect(project(makeBox([0, 0, 0], [1, 1, 1]), [1, -1, 1]).shading).toBeUndefined(); // off: none
  });
  it('draws the edges within a face thin, the contour as it is (a chamfered box)', () => {
    // a 40 × 30 × 20 box, all edges chamfered 2, from the front: its outline at x 0 / 40, z 0 / 20; the chamfers' lines 2 inside
    const box = makeBox([0, 0, 0], [40, 30, 20]).chamfer(2);
    const lines = project(box, [0, -1, 0]).lines;
    box.delete();
    const on = (l: DrawLine, k: 0 | 1, v: number) => l.pts.length === 2 && l.pts.every((p) => Math.abs(p[k] - v) < 1e-6);
    const contour = lines.filter((l) => on(l, 0, 0) || on(l, 0, 40) || on(l, 1, 0) || on(l, 1, 20));
    const inside = lines.filter((l) => on(l, 0, 2) || on(l, 0, 38) || on(l, 1, 2) || on(l, 1, 18));
    expect(contour.length).toBeGreaterThanOrEqual(4);
    expect(contour.some((l) => l.inner)).toBe(false);
    expect(inside.length).toBeGreaterThanOrEqual(4);
    expect(inside.every((l) => l.inner)).toBe(true);
  });
  it("leaves out a round face's seam (a plain cylinder shows no line along its side)", () => {
    // a cylinder lying along X, seen from the front a little turned: its seam faces the eye
    const cyl = makeCylinder(35, 108, [0, 0, 0], [1, 0, 0]);
    const long = project(cyl, [0.3, -1, 0.2]).lines.filter((l) => !l.circle && l.pts.length === 2 && Math.hypot(l.pts[1][0] - l.pts[0][0], l.pts[1][1] - l.pts[0][1]) > 50);
    cyl.delete();
    expect(long).toHaveLength(2); // its two outlines only
  });
  it('shows what lies behind a see-through body, the darker the clearer it is', () => {
    // a small box behind a big plate, seen from the front: the plate hides it unless it is see-through
    const box = () => makeBox([10, 10, 10], [20, 20, 20]);
    const plate = () => makeBox([0, 0, 0], [40, 5, 40]);
    const boxLines = (d: { lines: DrawLine[] }) => d.lines.filter((l) => l.pts.length && l.pts.every((p) => p[0] >= 10 - 1e-6 && p[0] <= 20 + 1e-6 && p[1] >= 10 - 1e-6 && p[1] <= 20 + 1e-6));
    expect(boxLines(projectSeeing([plate(), box()], [1, 1], [0, -1, 0], false, null))).toHaveLength(0);
    const clear = boxLines(projectSeeing([plate(), box()], [0, 1], [0, -1, 0], false, null));
    expect(clear.length).toBeGreaterThanOrEqual(4);
    expect(clear.every((l) => l.shade === 1)).toBe(true);
    expect(boxLines(projectSeeing([plate(), box()], [0.5, 1], [0, -1, 0], false, null)).every((l) => l.shade === 0.5)).toBe(true);
    // shadows: only the opaque box is shaded, the clear plate in front of it not (its grey would cover the box)
    const shaded = projectSeeing([plate(), box()], [0, 1], [0, -1, 0], false, null, undefined, false, true).shading!;
    expect(shaded.flatMap((g) => g.tris.filter((_, i) => i % 2 === 0)).every((x) => x >= 10 - 1e-6 && x <= 20 + 1e-6)).toBe(true);
  });
  it('takes world z up, and world x right seen from above or below', () => {
    const axes = (eye: [number, number, number]) => Object.values(pictureAxes(eye)).slice(1).map((v) => v.map((n) => n + 0));
    expect(axes([0, -1, 0])).toEqual([[1, 0, 0], [0, 0, 1]]);
    expect(axes([0, 0, 1])).toEqual([[1, 0, 0], [0, 1, 0]]);
    expect(axes([0, 0, -1])).toEqual([[1, 0, 0], [0, -1, 0]]);
  });
  it('a box from the front: its outline in world x and z; the edges behind only when hidden lines are asked for', () => {
    // a box with a hole through it from the top: the hole shows only as hidden lines from the front
    const box = makeBox([10, 0, 0], [50, 30, 20]).cut(makeCylinder(5, 20, [30, 15, 0]));
    const seen = project(box, [0, -1, 0]).lines;
    const all = project(box, [0, -1, 0], true).lines;
    box.delete();
    const xs = seen.flatMap((l) => l.pts.map((p) => p[0]));
    const ys = seen.flatMap((l) => l.pts.map((p) => p[1]));
    expect([Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)].map((v) => +v.toFixed(6))).toEqual([10, 50, 0, 20]);
    expect(seen.some((l) => l.hidden)).toBe(false);
    const hidden = all.filter((l) => l.hidden);
    // the hole's two sides, upright at x 25 and 35 (the back's sides lie behind the front's: left out)
    expect(hidden.map((l) => l.pts.map((p) => +p[0].toFixed(6))).filter(([a, b]) => a === b).map(([a]) => a).sort((a, b) => a - b)).toEqual([25, 35]);
  });
  it('in perspective far from the origin: the same picture as near it, both outlines of a cylinder seen (bug report 2026-11-15)', () => {
    const parts = (at: [number, number, number]) => makeCompound([makeBox([-20, -15, 0], [20, 15, 20]).translate(at), makeCylinder(5, 25, [12, 0, 20]).translate(at)]) as Shape3D;
    const eye: [number, number, number] = [-0.74, 0.62, 0.26];
    const lines = (at: [number, number, number]) => {
      const s = parts(at);
      const got = project(s, eye, true, null, undefined, true).lines.filter((l) => l.pts.length === 2 && !l.circle);
      s.delete();
      return got.map((l) => [l.hidden ?? false, ...l.pts.flat().map((v) => +v.toFixed(3))]).sort((a, b) => String(a).localeCompare(String(b)));
    };
    const near = lines([0, 0, 0]);
    expect(lines([0, -210, 40])).toEqual(near);
    // the pin's outlines: upright, above the box (picture y past its top), both seen
    const outlines = near.filter(([, , y0, , y1]) => Math.abs((y1 as number) - (y0 as number)) > 15 && Math.max(y0 as number, y1 as number) > 20);
    expect(outlines.map(([hidden]) => hidden)).toEqual([false, false]);
  });
  it('leaves out of hidden lines what seen lines lie on', () => {
    const line = (a: [number, number], b: [number, number], hidden = false): DrawLine => ({ hole: false, pts: [a, b], curves: [null], open: true, ...(hidden ? { hidden } : {}) });
    const arc = (a: [number, number], mid: [number, number], b: [number, number], hidden = false): DrawLine => ({ hole: false, pts: [a, b], curves: [{ mid }], open: true, ...(hidden ? { hidden } : {}) });
    const r2 = (l: DrawLine) => l.pts.map((p) => p.map((v) => +v.toFixed(6) + 0));
    // a hidden line half under a seen one: its other half stays; one wholly under: gone; one beside: kept
    const out = withoutDoubled([line([0, 0], [10, 0]), line([-5, 0], [5, 0], true), line([2, 0], [8, 0], true), line([0, 1], [10, 1], true)]);
    expect(out.filter((l) => l.hidden).map(r2)).toEqual([[[-5, 0], [0, 0]], [[0, 1], [10, 1]]]);
    // a hidden half circle under a seen circle: gone; a hidden circle with a seen quarter on it: three quarters left
    const circle = (hidden = false): DrawLine => ({ hole: false, pts: [], curves: [], circle: { c: [0, 0], r: 5 }, ...(hidden ? { hidden } : {}) });
    expect(withoutDoubled([circle(), arc([5, 0], [0, 5], [-5, 0], true)]).filter((l) => l.hidden)).toEqual([]);
    const left = withoutDoubled([arc([5, 0], [5 * Math.SQRT1_2, 5 * Math.SQRT1_2], [0, 5]), circle(true)]).filter((l) => l.hidden);
    expect(left.map(r2)).toEqual([[[0, 5], [5, 0]]]);
    expect(left[0].curves[0] && 'mid' in left[0].curves[0] && left[0].curves[0].mid.map((v) => +v.toFixed(6) + 0)).toEqual([-3.535534, -3.535534]);
  });
  it('draws where one body runs into another: the line round it on the face it goes through (bug report 2026-11-15)', () => {
    // a bar through a block's side: seen from the corner, the square where it comes out of the block's face
    const two = () => [makeBox([0, 0, 0], [20, 20, 20]), makeBox([10, 5, 5], [30, 15, 15])];
    const eye: [number, number, number] = [1, -0.6, 0.8];
    const seen = (s: Shape3D) => {
      const n = project(s, eye).lines.filter((l) => !l.hidden).length;
      s.delete();
      return n;
    };
    // the square's two sides the bar does not hide: two lines more
    expect(seen(drawingShape(two())) - seen(makeCompound(two()) as Shape3D)).toBe(2);
    // apart: left as they are
    const apart = () => [makeBox([0, 0, 0], [5, 5, 5]), makeBox([10, 0, 0], [15, 5, 5])];
    expect(seen(drawingShape(apart()))).toBe(seen(makeCompound(apart()) as Shape3D));
  });
  it('gives the corners and edge middles, each once, its picture point as the lines have it; and the circles', () => {
    const box = makeBox([0, 0, 0], [10, 20, 30]);
    const eye: [number, number, number] = [1, -1, 1];
    const { corners } = cornersOf(box, eye);
    expect(corners).toHaveLength(8 + 12);
    const can = makeCylinder(5, 10, [1, 2, 3]);
    expect(cornersOf(can, eye).circles.map((c) => [...c.c, c.r].map((v) => +v.toFixed(6) + 0)).sort()).toEqual([[1, 2, 13, 5], [1, 2, 3, 5]]);
    can.delete();
    const ends = project(box, eye).lines.flatMap((l) => l.pts.map((p) => p.map((v) => +v.toFixed(6) + 0).join()));
    const top = corners.find((c) => c.at.join() === '10,0,30')!;
    expect(ends).toContain(top.p.map((v) => +v.toFixed(6) + 0).join());
    box.delete();
  });
  it('gives a rounded edge as an arc (its points along it), a whole circle without', () => {
    const block = makeBox([0, 0, 0], [20, 20, 10]).fillet(4, (e) => e.inDirection('Z')).cut(makeCylinder(3, 10, [10, 10, 0]));
    const { circles } = cornersOf(block, [1, -1, 1]);
    const arcs = circles.filter((c) => c.pts);
    expect(arcs.length).toBe(8); // four corners, top and bottom
    expect(arcs.every((a) => Math.abs(a.r - 4) < 1e-6 && a.pts!.every((p) => Math.abs(Math.hypot(p[0] - a.c[0], p[1] - a.c[1]) - 4) < 1e-6))).toBe(true);
    expect(circles.filter((c) => !c.pts).map((c) => +c.r.toFixed(6))).toEqual([3, 3]);
    block.delete();
  });
  it('finds holes seen end on, not bosses or holes seen from the side', () => {
    // a plate with a Ø10 hole and a Ø20 boss on it with a Ø8 bore
    const part = makeBox([0, 0, 0], [60, 40, 10]).cut(makeCylinder(5, 10, [15, 20, 0])).fuse(makeCylinder(10, 15, [40, 20, 10])).cut(makeCylinder(4, 25, [40, 20, 0]));
    const top = project(part, [0, 0, 1]).holes.map((h) => [...h.c, h.r].map((v) => +v.toFixed(6) + 0)).sort((a, b) => a[0] - b[0]);
    // seen from the top: x right, y the world's y; the bore's two faces (in the plate and the boss) both found
    expect(top.filter((h, k) => !k || String(h) !== String(top[k - 1]))).toEqual([[15, 20, 5], [40, 20, 4]]);
    expect(project(part, [0, -1, 0]).holes).toEqual([]);
    part.delete();
  });
  it('keeps circles and arcs exact', () => {
    const can = makeCylinder(10, 30, [5, 5, 0]);
    const top = project(can, [0, 0, 1]).lines;
    can.delete();
    const circles = top.filter((l) => l.circle);
    expect(circles).toHaveLength(1);
    expect(circles[0].circle!.r).toBeCloseTo(10, 9);
    expect(circles[0].circle!.c[0]).toBeCloseTo(5, 9);
    expect(circles[0].circle!.c[1]).toBeCloseTo(5, 9);
  });
  it('cuts by a section: what is kept, its cut face to hatch, none where nothing is cut', () => {
    // a 40 × 30 × 20 box with a Ø10 hole from the top, cut at y 15 (the front half gone): the cut face is the box's
    // middle less the hole, 40 × 20 less 10 × 20
    const box = makeBox([10, 0, 0], [50, 30, 20]).cut(makeCylinder(5, 20, [30, 15, 0]));
    const front = project(box, [0, -1, 0], false, { boxes: [[[null, null], [15, null], [null, null]]], planes: [] });
    const area = (t: number[]) => Array.from({ length: t.length / 6 }, (_, k) => Math.abs((t[6 * k + 2] - t[6 * k]) * (t[6 * k + 5] - t[6 * k + 1]) - (t[6 * k + 4] - t[6 * k]) * (t[6 * k + 3] - t[6 * k + 1])) / 2).reduce((a, b) => a + b, 0);
    expect(area(front.hatch.flat())).toBeCloseTo(40 * 20 - 10 * 20, 3);
    // its outline drawn thick: the cut face's two halves, each 15 wide and 20 high (8 straight lines)
    const outline = front.lines.filter((l) => l.section);
    expect(outline.length).toBe(8);
    expect(outline.reduce((n, l) => n + Math.hypot(l.pts[1][0] - l.pts[0][0], l.pts[1][1] - l.pts[0][1]), 0)).toBeCloseTo(2 * 2 * (15 + 20), 6);
    // the hole's sides now show, seen through the cut
    expect(front.lines.some((l) => l.pts.length && Math.abs(l.pts[0][0] - 25) < 1e-6)).toBe(true);
    // the same by a plane keeping what lies behind y 15 (its normal along +y)
    const plane = project(box, [0, -1, 0], false, { boxes: [[[null, null], [null, null], [null, null]]], planes: [{ point: [0, 15, 0], normal: [0, 1, 0] }] });
    expect(area(plane.hatch.flat())).toBeCloseTo(area(front.hatch.flat()), 6);
    // seen from above, the cut face is edge-on: nothing hatched
    expect(project(box, [0, 0, 1], false, { boxes: [[[null, null], [15, null], [null, null]]], planes: [] }).hatch).toEqual([]);
    // two parts side by side, cut: each its own cut face
    const two = makeCompound([makeBox([0, 0, 0], [10, 10, 10]), makeBox([10, 0, 0], [20, 10, 10])]) as Shape3D;
    expect(project(two, [0, -1, 0], false, { boxes: [[[null, null], [5, null], [null, null]]], planes: [] }).hatch.map(area).map((a) => +a.toFixed(6))).toEqual([100, 100]);
    two.delete();
    box.delete();
  });
  it('cuts along a turned frame: its boxes in those axes', () => {
    // turned a quarter round z: the frame's y runs along the world's −x; keeping its y ≥ −30 keeps the world's x ≤ 30
    const box = makeBox([10, 0, 0], [50, 30, 20]).cut(makeCylinder(5, 20, [30, 15, 0]));
    const area = (t: number[]) => Array.from({ length: t.length / 6 }, (_, k) => Math.abs((t[6 * k + 2] - t[6 * k]) * (t[6 * k + 5] - t[6 * k + 1]) - (t[6 * k + 4] - t[6 * k]) * (t[6 * k + 3] - t[6 * k + 1])) / 2).reduce((a, b) => a + b, 0);
    const turned = project(box, [1, 0, 0], false, { boxes: [[[null, null], [-30, null], [null, null]]], planes: [], place: { axis: [0, 0, 1], angle: 90, offset: [0, 0, 0] } });
    const world = project(box, [1, 0, 0], false, { boxes: [[[null, 30], [null, null], [null, null]]], planes: [] });
    expect(area(turned.hatch.flat())).toBeCloseTo(30 * 20 - 10 * 20, 3);
    expect(area(turned.hatch.flat())).toBeCloseTo(area(world.hatch.flat()), 6);
    box.delete();
  });
});
