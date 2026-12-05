import { describe, expect, it } from 'vitest';
import { outlineOf } from './extrude';

describe('outlineOf', () => {
  it('leaves out the border where two picked areas meet, though their meshes do not share corners', () => {
    // a 10 × 10 square in two halves, the right one split at a point the left one does not have
    const left = new Float32Array([0, 0, 5, 0, 5, 10, 0, 0, 5, 10, 0, 10]);
    const right = new Float32Array([5, 0, 10, 0, 5, 4, 5, 4, 10, 0, 10, 10, 5, 4, 10, 10, 5, 10]);
    const edges = outlineOf([left, right]);
    expect(edges.some(([x0, , x1]) => x0 === 5 && x1 === 5)).toBe(false);
    const length = edges.reduce((sum, [x0, y0, x1, y1]) => sum + Math.hypot(x1 - x0, y1 - y0), 0);
    expect(length).toBeCloseTo(40);
  });
});
