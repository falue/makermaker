import { expect, it } from 'vitest';
import { linePoints, pictureSnap, pictureSnaps } from './sketch';

it("a picture's corners, centre, edges and edge middles, named", () => {
  // 40 × 20 mm, standing in the XZ plane, its middle at (10, 5, 3)
  const { points, lines } = pictureSnaps([{ frame: { o: [10, 5, 3], x: [1, 0, 0], y: [0, 0, 1], n: [0, -1, 0] }, w: 40, h: 20 }]);
  const at = (p: { at: { toArray(): number[] } }) => p.at.toArray().map((v) => +v.toFixed(6));
  expect(points.map((p) => [p.what, at(p)])).toEqual([
    ['picture corner', [-10, 5, -7]],
    ['picture corner', [30, 5, -7]],
    ['picture corner', [30, 5, 13]],
    ['picture corner', [-10, 5, 13]],
    ['picture centre', [10, 5, 3]],
  ]);
  expect(lines.map((l) => l.what)).toEqual(Array(4).fill('on picture edge'));
  const mids = linePoints(lines);
  expect(mids.map((p) => [p.what, at(p)])).toEqual([
    ['picture edge middle', [10, 5, -7]],
    ['picture edge middle', [30, 5, 3]],
    ['picture edge middle', [10, 5, 13]],
    ['picture edge middle', [-10, 5, 3]],
  ]);
});

it('tells picture snaps from a point inside a picture and other snaps', () => {
  expect(['picture corner', 'picture edge middle', 'picture centre', 'on picture edge'].every(pictureSnap)).toBe(true);
  expect(['on picture', 'corner', 'on face', null, undefined].some(pictureSnap)).toBe(false);
});
