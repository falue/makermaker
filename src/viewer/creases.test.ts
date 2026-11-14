import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { crossings } from './creases';

const at = (x: number, y: number, z: number) => new THREE.Matrix4().makeTranslation(x, y, z);
const length = (segs: Float32Array) => {
  let sum = 0;
  for (let i = 0; i < segs.length; i += 6) sum += Math.hypot(segs[i + 3] - segs[i], segs[i + 4] - segs[i + 1], segs[i + 5] - segs[i + 2]);
  return sum;
};
const box = () => new THREE.BoxGeometry(10, 10, 10);

describe('crossings', () => {
  it('two cubes pushed into each other cross along six edges of their common cube', () => {
    expect(length(crossings(box(), at(0, 0, 0), box(), at(5, 5, 5)))).toBeCloseTo(30, 5);
  });

  it('a cylinder pushed into a box crosses it in a circle (its polygon)', () => {
    const segs = crossings(box(), at(0, 0, 0), new THREE.CylinderGeometry(2, 2, 10, 32), at(0, 7, 0));
    expect(length(segs)).toBeCloseTo(32 * 2 * 2 * Math.sin(Math.PI / 32), 4);
    for (let i = 1; i < segs.length; i += 3) expect(segs[i]).toBeCloseTo(5, 5); // on the box's top
  });

  it('flush faces give no lines: side by side, a smaller one, one standing on the other', () => {
    expect(crossings(box(), at(0, 0, 0), box(), at(10, 0, 0)).length).toBe(0);
    expect(crossings(box(), at(0, 0, 0), new THREE.BoxGeometry(10, 4, 4), at(10, 0, 0)).length).toBe(0);
    expect(crossings(box(), at(0, 0, 0), new THREE.BoxGeometry(4, 4, 4), at(0, 7, 0)).length).toBe(0);
  });

  it('apart: none', () => {
    expect(crossings(box(), at(0, 0, 0), box(), at(20, 0, 0)).length).toBe(0);
  });
});
