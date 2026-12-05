import { describe, expect, it } from 'vitest';
import { toBuild } from './expand';
import type { Resolved } from './resolve';
import type { Feature, Sketch } from './types';

const sketch = (constructionCircle: boolean): Resolved<Sketch> => ({
  id: 's',
  name: 'S',
  group: null,
  groups: [],
  visible: true,
  plane: { kind: 'base', axis: 'xy', offset: 0 },
  shapes: [
    { id: 'r', kind: 'rect', x: 0, y: 0, w: 10, h: 10, r: 0, rot: 0, construction: true },
    { id: 'c', kind: 'circle', x: 0, y: 0, d: 4, construction: constructionCircle },
  ],
});
const linked: Resolved<Feature> = { id: 'f', type: 'extrude', source: { kind: 'sketch', sketch: 's', shapes: ['r', 'c'] }, depth: 3, mode: 'add', through: false };

describe('toBuild', () => {
  it('leaves construction lines out of linked extrusions', () => {
    const built = toBuild(linked, 'b', new Map([['s', sketch(false)]]), () => undefined);
    expect(typeof built === 'object' && built?.type === 'extrude' && built.profiles.map((p) => p.id)).toEqual(['c']);
  });

  it('leaves out a shape deleted from the sketch: an area it cut out of grows, one made of it goes, none left: an error', () => {
    const deleted: Resolved<Feature> = { ...linked, source: { kind: 'sketch', sketch: 's', shapes: ['r', 'c', 'gone'], areas: [{ in: ['r'], out: ['c', 'gone'] }, { in: ['gone'], out: ['r'] }] } };
    const sk = new Map([['s', { ...sketch(false), shapes: [{ ...sketch(false).shapes[0], construction: false }, sketch(false).shapes[1]] }]]);
    const built = toBuild(deleted, 'b', sk, () => undefined);
    expect(typeof built === 'object' && built?.type === 'extrude' && [built.profiles.map((p) => p.id), built.areas]).toEqual([['r', 'c'], [{ in: ['r'], out: ['c'] }]]);
    const all: Resolved<Feature> = { ...linked, source: { kind: 'sketch', sketch: 's', shapes: ['gone'] } };
    expect(toBuild(all, 'b', sk, () => undefined)).toMatch('deleted');
  });

  it('drops a shape turned into a construction line from its picked areas, an area inside only it goes', () => {
    const areas = [{ in: ['r', 'c'], out: [] }, { in: ['r'], out: ['c'] }];
    const built = toBuild({ ...linked, source: { kind: 'sketch', sketch: 's', shapes: ['r', 'c'], areas } }, 'b', new Map([['s', sketch(false)]]), () => undefined);
    expect(typeof built === 'object' && built?.type === 'extrude' && built.areas).toEqual([{ in: ['c'], out: [] }]);
  });

  it('reports a sketch of construction lines only', () => {
    expect(toBuild(linked, 'b', new Map([['s', sketch(true)]]), () => undefined)).toMatch('construction or open lines');
  });

  it('takes a sweep in its group\'s coordinates, a cut by a shape where its sketch is', () => {
    const asked: string[] = [];
    const frame = { o: [0, 0, 0] as [number, number, number], x: [1, 0, 0] as [number, number, number], y: [0, 1, 0] as [number, number, number], n: [0, 0, 1] as [number, number, number] };
    const sketches = new Map([['s', sketch(false)]]);
    const cutter = () => (asked.push('cutter'), frame);
    const section = () => (asked.push('section'), frame);
    toBuild({ id: 'w', type: 'sweep', profile: { sketch: 's', shape: 'c' }, path: { sketch: 's', shape: 'r' } }, 'b', sketches, () => undefined, cutter, section);
    toBuild({ id: 'x', type: 'split', cutter: { kind: 'shape', sketch: 's', shape: 'c', offset: 0 }, side: 1 }, 'b', sketches, () => undefined, cutter, section);
    expect(asked).toEqual(['section', 'cutter']);
  });

  it('takes lines meeting end to end as one closed loft section; open again: an error', () => {
    const frame = { o: [0, 0, 0] as [number, number, number], x: [1, 0, 0] as [number, number, number], y: [0, 1, 0] as [number, number, number], n: [0, 0, 1] as [number, number, number] };
    const lines = (end: [number, number]): Resolved<Sketch> => ({
      ...sketch(false),
      shapes: [
        { id: 'a', kind: 'line', pts: [[0, 0], [10, 0], [10, 10]] },
        { id: 'b', kind: 'line', pts: [[10, 10], [0, 10], end] },
        { id: 'k', kind: 'line', pts: [[0, 0], [5, 5]], construction: true },
      ],
    });
    const loft: Resolved<Feature> = { id: 'l', type: 'loft', sections: [{ sketch: 's', shape: 'a' }, { sketch: 't', shape: 'c' }], ruled: false };
    const built = toBuild(loft, 'b', new Map([['s', lines([0, 0])], ['t', sketch(false)]]), () => undefined, undefined, () => frame);
    expect(typeof built === 'object' && built?.type === 'loft' && built.sections.map((q) => q.profile)).toEqual([
      { id: 'a', kind: 'polygon', pts: [[0, 0], [10, 0], [10, 10], [0, 10]], r: 0, rot: 0 },
      sketch(false).shapes[1],
    ]);
    expect(toBuild(loft, 'b', new Map([['s', lines([0, 2])], ['t', sketch(false)]]), () => undefined, undefined, () => frame)).toMatch('no longer close');
  });

  it('turns a flipped extrusion into a depth the other way', () => {
    const built = toBuild({ ...linked, flip: true as const }, 'b', new Map([['s', sketch(false)]]), () => undefined);
    expect(typeof built === 'object' && built?.type === 'extrude' && [built.depth, 'flip' in built]).toEqual([-3, false]);
  });
});
