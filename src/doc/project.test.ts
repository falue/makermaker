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

  it('a tilted circle: an ellipse in cubic quarters, closed, on the ellipse', () => {
    const s = Math.SQRT1_2;
    // radius 10 around the x axis tilted 45°: seen from above 10 wide along x, 10·cos 45° along y
    const p = projectedEdge(circle([0, 0, 0], [0, -s, s], 10, [10, 0, 0], [10, 0, 0], [-10, 0, 0]), ground);
    if (p?.kind !== 'polygon') throw new Error('not closed');
    expect(p.pts).toHaveLength(4);
    for (const [i, c] of p.curves.entries()) {
      if (!c || !('c1' in c)) throw new Error('not a cubic');
      const [x, y] = bezier(p.pts[i], c.c1, c.c2, p.pts[(i + 1) % 4], 0.5);
      expect((x / 10) ** 2 + (y / (10 * s)) ** 2).toBeCloseTo(1, 5);
    }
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
