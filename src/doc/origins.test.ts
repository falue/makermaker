import { Matrix4, Vector3 } from 'three';
import { expect, it } from 'vitest';
import { placementOver, turnOf, type Placement } from './origins';
import { paramLookup, resolve } from './resolve';
import { ex } from './sample';

const lookup = paramLookup({ $a: ex('30'), $b: ex('15'), $x: ex('10') });
const matrix = (p: Placement) => {
  const r = resolve(p, lookup, '', new Map());
  return new Matrix4().compose(new Vector3(...r.position), turnOf(r.rotation), new Vector3(1, 1, 1));
};
/** `p` turned `deg` around world axis `dir` through `at`. */
const turned = (p: Placement, dir: Vector3, deg: number, at = new Vector3()) =>
  new Matrix4().makeTranslation(at).multiply(new Matrix4().makeRotationAxis(dir, (deg * Math.PI) / 180)).multiply(new Matrix4().makeTranslation(at.clone().negate())).multiply(matrix(p));

it('a turn typed as an expression goes into the one angle it changes; the rest stays as it was', () => {
  const p: Placement = { position: [ex('$x'), ex(0), ex(0)], rotation: { rx: ex(0), ry: ex(0), rz: ex('$a') } };
  const z = new Vector3(0, 0, 1);
  const at = new Vector3(10, 0, 0); // turned around its own place
  const next = placementOver(p, new Matrix4(), turned(p, z, 15, at), lookup, 'mm', { text: '$b', deg: 15 })!;
  expect(next.rotation.rz).toEqual(ex('$a + $b'));
  expect(next.position).toEqual(p.position);
  expect(next.rotation.rx).toBe(p.rotation.rx);
  // a plain 0 becomes the parameter alone; the other way round: minus it
  const flat: Placement = { ...p, rotation: { ...p.rotation, rz: ex(0) } };
  expect(placementOver(flat, new Matrix4(), turned(flat, z, -15, at), lookup, 'mm', { text: '$b', deg: 15 })!.rotation.rz).toEqual(ex('-$b'));
});

it('a turn that changes several values: each gets the change added, exactly where it was', () => {
  const p: Placement = { position: [ex('$x'), ex(5), ex(0)], rotation: { rx: ex(10), ry: ex('$a'), rz: ex(20) } };
  const world = turned(p, new Vector3(1, 0, 0), 40, new Vector3(0, -20, 0));
  const next = placementOver(p, new Matrix4(), world, lookup, 'mm', { text: '$b', deg: 40 })!;
  expect(next.position[0]).toBe(p.position[0]);
  expect(next.position[1].e).not.toBe('5');
  expect(next.rotation.ry.e).toMatch(/^\$a [+-] [\d.]+$/);
  expect(matrix(next).elements.map((v) => +v.toFixed(3))).toEqual(world.elements.map((v) => +v.toFixed(3)));
});
