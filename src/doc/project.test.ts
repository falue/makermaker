import { describe, expect, it } from 'vitest';
import { Matrix4 } from 'three';
import type { ExactEdge } from '../kernel/exact';
import type { Frame, V3 } from './frames';
import { edgeInWorld, projectedEdge, projectedLoops } from './project';

const ground: Frame = { o: [0, 0, 5], x: [1, 0, 0], y: [0, 1, 0], n: [0, 0, 1] };
const line = (a: V3, b: V3): ExactEdge => ({ kind: 'line', a, b, length: Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) });
const circle = (c: V3, n: V3, r: number, a: V3, b: V3, mid: V3): ExactEdge => ({ kind: 'circle', c, n, r, a, b, mid, length: 0 });

/** A cubic side's point at `t`. */
const bezier = (p: number[], c1: number[], c2: number[], q: number[], t: number) => [0, 1].map((k) => (1 - t) ** 3 * p[k] + 3 * (1 - t) ** 2 * t * c1[k] + 3 * (1 - t) * t ** 2 * c2[k] + t ** 3 * q[k]);

describe('project', () => {
  it('a line as it lies in the plane; one standing square to it: nothing', () => {
    expect(projectedEdge(line([1, 2, 30], [4, 6, -2]), ground)).toEqual({ kind: 'line', pts: [[1, 2], [4, 6]], curves: [null] });
    expect(projectedEdge(line([1, 2, 0], [1, 2, 9]), ground)).toBeNull();
  });

  it('a circle facing the plane stays one, an arc of it a round arc', () => {
    expect(projectedEdge(circle([3, 4, 9], [0, 0, -1], 2, [5, 4, 9], [5, 4, 9], [1, 4, 9]), ground)).toEqual({ kind: 'circle', c: [3, 4], r: 2 });
    expect(projectedEdge(circle([0, 0, 0], [0, 0, 1], 2, [2, 0, 0], [0, 2, 0], [Math.SQRT2, Math.SQRT2, 0]), ground)).toMatchObject({ kind: 'line', pts: [[2, 0], [0, 2]], curves: [{ mid: [Math.SQRT2, Math.SQRT2] }] });
  });

  /** Each cubic side of `p` at a few points: how far off the ellipse x²/rx² + y²/ry² = 1 (mm, roughly). */
  const offEllipse = (p: ReturnType<typeof projectedEdge>, rx: number, ry: number) => {
    if (p?.kind !== 'polygon' && p?.kind !== 'line') throw new Error('no outline');
    return Math.max(...p.curves.flatMap((c, i) => {
      if (!c || !('c1' in c)) throw new Error('not a cubic');
      return [0.25, 0.5, 0.75].map((t) => {
        const [x, y] = bezier(p.pts[i], c.c1, c.c2, p.pts[(i + 1) % p.pts.length], t);
        return Math.abs(Math.hypot(x / rx, y / ry) - 1) * Math.max(rx, ry);
      });
    }));
  };

  it('a tilted circle: an ellipse in a few cubics, closed, within 1 µm', () => {
    const s = Math.SQRT1_2;
    // radius 10 around the x axis tilted 45°: seen from above 10 wide along x, 10·cos 45° along y
    const p = projectedEdge(circle([0, 0, 0], [0, -s, s], 10, [10, 0, 0], [10, 0, 0], [-10, 0, 0]), ground);
    expect(p?.kind).toBe('polygon');
    if (p?.kind === 'polygon') expect(p.pts.length).toBeLessThanOrEqual(6);
    expect(offEllipse(p, 10, 10 * s)).toBeLessThan(1e-3);
  });

  it('a circle seen edge on: one straight line across it; an arc of it: straight, there and back where it turns', () => {
    // radius 5 standing upright in the XZ plane, seen from above
    const p = projectedEdge(circle([0, 0, 0], [0, 1, 0], 5, [5, 0, 0], [5, 0, 0], [-5, 0, 0]), ground);
    expect(p?.kind).toBe('line');
    if (p?.kind === 'line') expect(p.pts.map(([x, y]) => [+x.toFixed(9) + 0, +y.toFixed(9) + 0]).sort((a, b) => a[0] - b[0])).toEqual([[-5, 0], [5, 0]]);
    // from (5, 0, 0) over the top to (-3, 0, -4): out to x = -5, back to -3
    const arc = projectedEdge(circle([0, 0, 0], [0, -1, 0], 5, [5, 0, 0], [-3, 0, -4], [-5, 0, 0]), ground);
    if (arc?.kind !== 'line') throw new Error('not a line');
    expect(arc.curves.every((c) => c === null)).toBe(true);
    expect(arc.pts.map(([x]) => +x.toFixed(9))).toEqual([5, -5, -3]);
  });

  it('an ellipse edge (a slanted cut through a cylinder) as a few cubics, not its path of points', () => {
    const path = { pts: Array.from({ length: 181 }, (_, k): V3 => [30 * Math.cos((k * Math.PI) / 90), 20 * Math.sin((k * Math.PI) / 90), 0]), dirs: [] as V3[] };
    const e: ExactEdge = { kind: 'ellipse', c: [0, 0, 0], n: [0, 0, 1], x: [1, 0, 0], major: 30, minor: 20, path, a: [30, 0, 0], b: [30, 0, 0], length: 0 };
    const p = projectedEdge(e, ground);
    expect(p?.kind).toBe('polygon');
    if (p?.kind === 'polygon') expect(p.pts.length).toBeLessThanOrEqual(8);
    expect(offEllipse(p, 30, 20)).toBeLessThan(1e-3);
    // half of it, the other way round: an open line from a to b
    const half: ExactEdge = { ...e, path: { pts: [[30, 0, 0], [0, -20, 0], [-30, 0, 0]], dirs: [] }, b: [-30, 0, 0] };
    const h = projectedEdge(half, ground);
    if (h?.kind !== 'line') throw new Error('not a line');
    expect(h.pts.every(([, y]) => y <= 1e-9)).toBe(true);
    expect(offEllipse(h, 30, 20)).toBeLessThan(1e-3);
  });

  it('a free curve: its many path pieces merged into as few cubics as stay within 1 µm', () => {
    // a quarter circle of radius 50 as a fine path
    const ts = Array.from({ length: 129 }, (_, k) => (k * Math.PI) / 256);
    const path = { pts: ts.map((t): V3 => [50 * Math.cos(t), 50 * Math.sin(t), 0]), dirs: ts.map((t): V3 => [-Math.sin(t), Math.cos(t), 0]) };
    const p = projectedEdge({ kind: 'curve', path, a: path.pts[0], b: path.pts.at(-1)!, length: 0 }, ground);
    if (p?.kind !== 'line') throw new Error('not a line');
    expect(p.pts.length).toBeLessThanOrEqual(5);
    expect(p.pts[0]).toEqual([50, 0]);
    expect(offEllipse(p, 50, 50)).toBeLessThan(1e-3);
  });

  it("a face's loop of edges, in any order and either way round: one closed outline", () => {
    const loop = [line([0, 0, 0], [10, 0, 0]), line([10, 10, 0], [10, 0, 0]), line([0, 10, 0], [0, 0, 0]), line([10, 10, 0], [0, 10, 0])];
    const [p] = projectedLoops([loop], ground);
    expect(p).toMatchObject({ kind: 'polygon', pts: [[0, 0], [10, 0], [10, 10], [0, 10]] });
    // a side face seen from above: its standing edges fall away, the rest is one line
    const side = [line([0, 0, 0], [10, 0, 0]), line([10, 0, 0], [10, 0, 5]), line([10, 0, 5], [0, 0, 5]), line([0, 0, 5], [0, 0, 0])];
    expect(projectedLoops([side], ground)).toEqual([{ kind: 'line', pts: [[0, 0], [10, 0]], curves: [null] }]);
  });

  it('an open chain, its edges in any order and way round: one line from one free end to the other', () => {
    const chain = [line([10, 0, 0], [10, 10, 0]), line([0, 0, 0], [10, 0, 0]), line([20, 10, 0], [10, 10, 0])];
    expect(projectedLoops([chain], ground)).toEqual([{ kind: 'line', pts: [[0, 0], [10, 0], [10, 10], [20, 10]], curves: [null, null, null] }]);
  });

  it('places an exact edge into the world', () => {
    const m = new Matrix4().makeRotationZ(Math.PI / 2).setPosition(1, 2, 3);
    const e = edgeInWorld(circle([1, 0, 0], [1, 0, 0], 1, [1, 1, 0], [1, 1, 0], [1, -1, 0]), m.elements);
    if (e.kind !== 'circle') throw new Error('kind');
    expect(e.c.map((v) => +v.toFixed(9) + 0)).toEqual([1, 3, 3]);
    expect(e.n.map((v) => +v.toFixed(9) + 0)).toEqual([0, 1, 0]);
  });
});
