import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import init from 'replicad-opencascadejs';
import { makeBox, makeCylinder, setOC } from 'replicad';
import { beforeAll, describe, expect, it } from 'vitest';
import { pictureAxes, project } from './drawing';

const wasm = readFileSync(createRequire(import.meta.url).resolve('replicad-opencascadejs/wasm'));
beforeAll(async () => setOC(await init({ wasmBinary: wasm })), 60_000);

describe('drawing views', () => {
  it('takes world z up, and world x right seen from above or below', () => {
    const axes = (eye: [number, number, number]) => Object.values(pictureAxes(eye)).slice(1).map((v) => v.map((n) => n + 0));
    expect(axes([0, -1, 0])).toEqual([[1, 0, 0], [0, 0, 1]]);
    expect(axes([0, 0, 1])).toEqual([[1, 0, 0], [0, 1, 0]]);
    expect(axes([0, 0, -1])).toEqual([[1, 0, 0], [0, -1, 0]]);
  });
  it('a box from the front: its outline in world x and z; the edges behind only when hidden lines are asked for', () => {
    // a box with a hole through it from the top: the hole shows only as hidden lines from the front
    const box = makeBox([10, 0, 0], [50, 30, 20]).cut(makeCylinder(5, 20, [30, 15, 0]));
    const seen = project(box, [0, -1, 0]);
    const all = project(box, [0, -1, 0], true);
    box.delete();
    const xs = seen.flatMap((l) => l.pts.map((p) => p[0]));
    const ys = seen.flatMap((l) => l.pts.map((p) => p[1]));
    expect([Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)].map((v) => +v.toFixed(6))).toEqual([10, 50, 0, 20]);
    expect(seen.some((l) => l.hidden)).toBe(false);
    const hidden = all.filter((l) => l.hidden);
    // the hole's two sides, upright at x 25 and 35 (and the back's sides, behind the front's)
    expect(hidden.map((l) => l.pts.map((p) => +p[0].toFixed(6))).filter(([a, b]) => a === b).map(([a]) => a).sort((a, b) => a - b)).toEqual([10, 25, 35, 50]);
  });
  it('keeps circles and arcs exact', () => {
    const can = makeCylinder(10, 30, [5, 5, 0]);
    const top = project(can, [0, 0, 1]);
    can.delete();
    const circles = top.filter((l) => l.circle);
    expect(circles).toHaveLength(1);
    expect(circles[0].circle!.r).toBeCloseTo(10, 9);
    expect(circles[0].circle!.c[0]).toBeCloseTo(5, 9);
    expect(circles[0].circle!.c[1]).toBeCloseTo(5, 9);
  });
});
