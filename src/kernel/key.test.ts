import { describe, expect, it } from 'vitest';
import type { BuildFeature } from './build';
import { sharedSteps, stepTexts } from './key';

const f = (o: object) => o as unknown as BuildFeature;
const plate = (k: string) => [f({ id: `e${k}`, type: 'extrude', plane: { kind: 'base', axis: 'xy', offset: 0 }, profiles: [], depth: 5, mode: 'add', through: false }), f({ id: `p${k}`, type: 'push', plane: { kind: 'cap', feature: `e${k}` }, distance: 1 })];

describe('stepTexts', () => {
  it('reads steps alike but for their ids alike, a STEP file by its id (its text is left out)', () => {
    expect(stepTexts(plate('1'))).toEqual(stepTexts(plate('2')));
    expect(sharedSteps(plate('1'), [plate('2')[0]])).toBe(1);
    const step = (id: string) => [f({ id, type: 'step', source: 'parts.step', data: '…' })];
    expect(stepTexts(step('a'))).not.toEqual(stepTexts(step('b')));
  });
});
