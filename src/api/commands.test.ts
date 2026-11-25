import { describe, expect, it } from 'vitest';
import { Vector3 } from 'three';
import { alignedFrames, originFrame, placedByOrigin, placementOf, placesOf, turnOf } from '../doc/origins';
import { paramLookup, resolve } from '../doc/resolve';
import type { Doc, Feature } from '../doc/types';
import { inSeries } from '../doc/copies';
import { COMMANDS, describe as tools, fingersFor, fingersScaled, runCommand, shared } from './commands';

const empty = (): Doc => ({ schema: 39, units: 'mm', params: {}, bodies: [], sketches: [], groups: [], sections: [], joints: [], planes: [], images: [], materials: [], photos: [], renders: [] });

/** Runs commands one after another, each on the last one's document; their results. */
function script(steps: [string, Record<string, unknown> | ((r: unknown[]) => Record<string, unknown>)][]) {
  let doc = empty();
  const results: unknown[] = [];
  for (const [name, args] of steps) {
    const out = runCommand(doc, name, typeof args === 'function' ? args(results) : args);
    doc = out.doc;
    results.push(out.result);
  }
  return { doc, results };
}

describe('commands', () => {
  it('draws a 3D line from points with z, straight only', () => {
    const { doc } = script([
      ['sketch', { plane: 'xy' }],
      ['line', (r) => ({ sketch: r[0], points: [[0, 0], [10, 0, 5], [10, 10, 5]] })],
      ['line', (r) => ({ sketch: r[0], points: [[0, 0], [10, 0]] })],
    ]);
    const [lifted, flat] = doc.sketches[0].shapes;
    expect(lifted.kind === 'line' && lifted.z).toEqual([0, 5, 5]);
    expect(flat.kind === 'line' && flat.z).toBeUndefined();
    expect(() => runCommand(doc, 'line', { sketch: doc.sketches[0].id, points: [[0, 0], [10, 0, 5]], curves: [{ mid: [5, 2] }] })).toThrow('straight sides only');
  });

  it('makes a plate from a sketch, a box cut out of it, a hole and a fillet', () => {
    const { doc, results } = script([
      ['parameter', { name: 'ply', value: '4mm' }],
      ['sketch', { plane: 'xy' }],
      ['rectangle', (r) => ({ sketch: r[1], x: 0, y: 0, width: 100, height: 60 })],
      ['extrude', (r) => ({ sketch: r[1], depth: '$ply', name: 'Plate' })],
      ['box', { length: 20, width: 20, height: 10, at: [30, 0, 0] }],
      ['boolean', (r) => ({ op: 'subtract', target: r[3], tools: [r[4]] })],
      ['hole', (r) => ({ id: r[3], x: -20, y: 0, diameter: 5 })],
      ['fillet', (r) => ({ id: r[3], size: 3, edges: 'vertical' })],
      ['move', (r) => ({ ids: [r[3]], by: [10, 0, 0] })],
    ]);
    const plate = doc.bodies.find((b) => b.id === results[3])!;
    expect(plate.name).toBe('Plate');
    expect(plate.features.map((f) => f.type)).toEqual(['extrude', 'boolean', 'extrude', 'finish']);
    expect(plate.position[0].e).toBe('10');
    expect(doc.bodies.find((b) => b.id === results[4])!.folded).toBe(true); // folded into the plate's step, not listed
    expect(doc.params.$ply.e).toBe('4mm');
    const listed = runCommand(doc, 'list').result as { bodies: { name: string }[] };
    expect(listed.bodies.map((b) => b.name)).toEqual(['Plate', 'Body 2']);
  });

  it("changes a step's values: expressions in their unit, choices and nested fields as given", () => {
    const { doc, results } = script([
      ['box', { length: 20, width: 20, height: 10 }],
      ['hole', (r) => ({ id: r[0], x: 0, y: 0, diameter: 5, depth: 4 })],
    ]);
    const next = runCommand(doc, 'step', { step: results[1], values: { depth: '2*3', mode: 'add', through: true, 'source.profiles.0.d': 8, back: 1 } }).doc;
    const f = next.bodies[0].features[1];
    expect(f.type === 'extrude' && [f.depth, f.mode, f.through, f.back, f.source.kind === 'own' && f.source.profiles[0]]).toMatchObject([{ e: '2*3', u: 'mm' }, 'add', true, { e: '1', u: 'mm' }, { kind: 'circle', d: { e: '8' } }]);
    expect(() => runCommand(doc, 'step', { step: 'nope', values: {} })).toThrow(/no step "nope"/);
  });

  it('puts a sketch on a picture or work plane', () => {
    const frame = { o: [0, 0, 0], x: [1, 0, 0], y: [0, 1, 0], n: [0, 0, 1] } as Doc['images'][number]['frame'];
    const doc: Doc = { ...empty(), images: [{ id: 'pic', name: 'pic', data: '', frame, width: 100, opacity: 1, key: null, tolerance: 0.1, visible: true }] };
    const { doc: next, result } = runCommand(doc, 'sketch', { on: 'pic' });
    expect(next.sketches.find((s) => s.id === result)?.plane).toEqual({ kind: 'image', image: 'pic' });
    expect(() => runCommand(doc, 'sketch', { on: 'nope' })).toThrow(/no work plane or picture nope/);
    expect(() => runCommand(doc, 'sketch', {})).toThrow(/"plane" or "on"/);
  });

  it('renames several alike or as a series, in the order given', () => {
    const { doc } = script([['box', { length: 1, width: 1, height: 1 }], ['box', { length: 1, width: 1, height: 1 }], ['sketch', { plane: 'xy' }]]);
    const ids = [doc.sketches[0].id, doc.bodies[1].id, doc.bodies[0].id];
    const names = (name: string) => { const d = runCommand(doc, 'rename', { ids, name }).doc; return [d.sketches[0].name, d.bodies[1].name, d.bodies[0].name]; };
    expect(names('Leg 1')).toEqual(['Leg 1', 'Leg 2', 'Leg 3']);
    expect(names('Side a')).toEqual(['Side a', 'Side b', 'Side c']);
    expect(names('Shelf')).toEqual(['Shelf', 'Shelf', 'Shelf']);
    expect(['Leg 09', 'Row Y', 'Row z', 'M3', '0'].map((n) => inSeries(n, 2))).toEqual(['Leg 11', 'Row AA', 'Row ab', 'M3', '2']);
  });

  it('says what is wrong with bad input', () => {
    expect(() => runCommand(empty(), 'cube')).toThrow(/no command "cube"/);
    expect(() => runCommand(empty(), 'box', { length: 10, width: 10 })).toThrow(/"height" is needed/);
    expect(() => runCommand(empty(), 'sketch', { plane: 'xz2' })).toThrow(/one of xy, xz, yz/);
    expect(() => runCommand(empty(), 'fillet', { id: 'nope', size: 2, edges: 'all' })).toThrow(/no body "nope"/);
  });

  it('describes every command for scripts and LLM tools', () => {
    const list = tools();
    expect(list.length).toBe(Object.keys(COMMANDS).length);
    for (const t of list) expect(t.doc.length).toBeGreaterThan(10);
  });
});

describe('shared', () => {
  it('reuses what did not change, also in a copy', () => {
    const old = { a: { b: [1, 2] }, c: { d: 'x' } };
    const next = structuredClone(old);
    expect(shared(old, next)).toBe(old);
    next.c.d = 'y';
    const out = shared(old, next);
    expect(out).not.toBe(old);
    expect(out.a).toBe(old.a);
    expect(out).toEqual(next);
  });
  it('notices removed keys and shorter arrays', () => {
    const old: { a?: number; l: number[] } = { a: 1, l: [1, 2] };
    expect(shared(old, { l: [1, 2] })).toEqual({ l: [1, 2] });
    expect(shared(old, { a: 1, l: [1] })).toEqual({ a: 1, l: [1] });
  });
});

describe('scale', () => {
  it('gives each body a Scale step from the point in its own coordinates; a linked copy goes with its source', () => {
    const { doc, results } = script([
      ['box', { length: 10, width: 10, height: 10, at: [10, 0, 0] }],
      ['group', (r) => ({ ids: [r[0]] })],
    ]);
    const copy = { ...doc.bodies[0], id: 'copy', link: doc.bodies[0].id, features: [] };
    const next = runCommand({ ...doc, bodies: [...doc.bodies, copy] }, 'scale', { ids: [results[1] as string, 'copy'], at: [0, 5, 0], by: 1.5 }).doc;
    expect(next.bodies[0].features.at(-1)).toMatchObject({ type: 'scale', at: [-10, 5, 0], by: { e: '1.5', u: 'mm' } });
    expect(next.bodies[1].features).toEqual([]);
    expect(() => runCommand(doc, 'scale', { ids: [doc.bodies[0].id], at: [0, 0, 0], by: 0 })).toThrow('above 0');
  });

  it('keeps an expression as the factor, so the step follows its parameters', () => {
    const { doc } = script([['box', { length: 40, width: 10, height: 10 }]]);
    // $w typed as the new 40 mm size in a cm document: plain $w counts in cm
    const withW = { ...doc, units: 'cm' as const, params: { $w: { e: '2', u: 'cm' as const } } };
    const next = runCommand(withW, 'scale', { ids: [doc.bodies[0].id], at: [0, 0, 0], by: '($w + 0mm) / 40mm', units: 'cm' }).doc;
    const step = next.bodies[0].features.at(-1) as Extract<Feature, { type: 'scale' }>;
    expect(step.by).toEqual({ e: '($w + 0mm) / 40mm', u: 'cm' });
    expect(resolve(step, paramLookup({ $w: { e: '6', u: 'cm' } }), '', new Map()).by).toBeCloseTo(1.5);
    expect(() => runCommand(withW, 'scale', { ids: [doc.bodies[0].id], at: [0, 0, 0], by: '$nope' })).toThrow(/unknown name/);
  });

  it("scales a sketch's shapes: evenly exact, unevenly a circle as curves, a straight rect by its sides", () => {
    const { doc, results } = script([
      ['sketch', { plane: 'xy' }],
      ['circle', (r) => ({ sketch: r[0], x: 10, y: 0, diameter: 10 })],
      ['rectangle', (r) => ({ sketch: r[0], x: 0, y: 10, width: 4, height: 2 })],
    ]);
    const even = runCommand(doc, 'scale-shapes', { sketch: results[0], at: [0, 0], by: [2, 2] }).doc.sketches[0].shapes;
    expect(even[0]).toMatchObject({ kind: 'circle', x: { e: '20' }, d: { e: '20' } });
    const [c, r] = runCommand(doc, 'scale-shapes', { sketch: results[0], at: [0, 0], by: [2, 1] }).doc.sketches[0].shapes;
    expect(c.kind === 'polygon' && [c.pts.length, c.curves?.every((k) => k && 'c1' in k)]).toEqual([4, true]);
    expect(c.kind === 'polygon' && c.pts).toEqual([[30, 0], [20, 5], [10, 0], [20, -5]]); // an ellipse 20 × 10 around (20, 0)
    expect(r).toMatchObject({ kind: 'rect', x: { e: '0' }, y: { e: '10' }, w: { e: '8' }, h: { e: '2' } });
  });
});

describe('move', () => {
  it('moves a group with what it holds, also a group inside it', () => {
    const body = (id: string, group: string | null) => ({ id, group, features: [], position: [{ e: '1', u: 'mm' }, { e: '0', u: 'mm' }, { e: '0', u: 'mm' }] });
    const doc = { ...empty(), bodies: [body('a', 'g'), body('b', 'h'), body('c', null)], groups: [{ id: 'g', parent: null, origin: { kind: 'parent' } }, { id: 'h', parent: 'g', origin: { kind: 'parent' } }] } as unknown as Doc;
    const next = runCommand(doc, 'move', { ids: ['g'], by: [5, 0, 0] }).doc;
    expect(next.bodies.map((b) => b.position[0].e)).toEqual(['6', '6', '1']);
  });
  it('takes a group\'s sketches along that no body is made from: shapes along the base plane, its offset across', () => {
    const mm = (e: string) => ({ e, u: 'mm' });
    const sketch = { id: 's', group: 'g', plane: { kind: 'base', axis: 'xy', offset: mm('2') }, shapes: [{ id: 'c', kind: 'circle', x: mm('1'), y: mm('1'), d: mm('4') }, { id: 'l', kind: 'line', pts: [[0, 0], [3, 0]] }] };
    const doc = { ...empty(), sketches: [sketch], groups: [{ id: 'g', parent: null, origin: { kind: 'parent' } }] } as unknown as Doc;
    const next = runCommand(doc, 'move', { ids: ['g'], by: [5, -1, 3] }).doc;
    const [s] = next.sketches as unknown as (typeof sketch)[];
    expect([s.plane.offset.e, s.shapes[0].x!.e, s.shapes[0].y!.e]).toEqual(['5', '6', '0']);
    expect(s.shapes[1].pts).toEqual([[5, -1], [8, -1]]);
  });
  it("takes a group's sketches on a work plane along: along it their shapes, across it onto a fixed plane", () => {
    const mm = (e: string) => ({ e, u: 'mm' });
    const plane = { id: 'w', o: [0, 0, 10], x: [1, 0, 0], y: [0, 1, 0], n: [0, 0, 1], offset: mm('2'), turn: mm('0'), axis: null, points: [] };
    const sketch = { id: 's', group: 'g', plane: { kind: 'work', plane: 'w' }, shapes: [{ id: 'l', kind: 'line', pts: [[0, 0], [3, 0]] }] };
    const doc = { ...empty(), planes: [plane], sketches: [sketch], groups: [{ id: 'g', parent: null, origin: { kind: 'parent' } }] } as unknown as Doc;
    const along = runCommand(doc, 'move', { ids: ['g'], by: [5, -1, 0] }).doc.sketches[0] as unknown as typeof sketch;
    expect([along.plane, along.shapes[0].pts]).toEqual([{ kind: 'work', plane: 'w' }, [[5, -1], [8, -1]]]);
    const off = runCommand(doc, 'move', { ids: ['g'], by: [5, 0, 3] }).doc.sketches[0];
    expect(off.plane).toEqual({ kind: 'plane', o: [5, 0, 15], x: [1, 0, 0], y: [0, 1, 0], n: [0, 0, 1] });
  });
  it('writes the distance (mm) in each value\'s own unit', () => {
    const doc = { ...empty(), bodies: [{ id: 'a', group: null, features: [], position: [{ e: '1', u: 'in' }, { e: '2', u: 'cm' }, { e: '$h', u: 'mm' }] }] } as unknown as Doc;
    const next = runCommand(doc, 'move', { ids: ['a'], by: [25.4, 10, 5] }).doc;
    expect(next.bodies[0].position.map((p) => p.e)).toEqual(['2', '3', '($h)+5']);
  });
  it('keeps an expression distance in the positions (bare numbers in `units`)', () => {
    const doc = { ...empty(), params: { $fuse: { e: '138', u: 'mm' } }, bodies: [{ id: 'a', group: null, features: [], position: [{ e: '0', u: 'mm' }, { e: '1', u: 'in' }, { e: '$h', u: 'cm' }] }] } as unknown as Doc;
    const next = runCommand(doc, 'move', { ids: ['a'], by: ['$fuse', '$fuse + 2', '$fuse'], units: 'cm' }).doc;
    expect(next.bodies[0].position).toEqual([{ e: '$fuse', u: 'cm' }, { e: '2.54 + ($fuse + 2)', u: 'cm' }, { e: '$h + $fuse', u: 'cm' }]);
    const mixed = runCommand(doc, 'move', { ids: ['a'], by: ['$fuse', 0, '1.5'] }).doc;
    expect(mixed.bodies[0].position.map((p) => p.e)).toEqual(['$fuse', '1', '($h)+0.15']); // a plain distance in the value's unit
  });
});

describe('finger joint fingers', () => {
  it('each about five thicknesses long, rounded up to an odd number, 3 at least', () => {
    expect(fingersFor(80, 5)).toBe(5); // 3.2: up to 5, 16 mm each
    expect(fingersFor(125, 5)).toBe(5); // exactly 5
    expect(fingersFor(150, 5)).toBe(7); // 6: the odd one above
    expect(fingersFor(300, 3)).toBe(21);
    expect(fingersFor(10, 5)).toBe(3);
  });
  it("a batch: the count is the longest joint's, shorter ones get fewer as long, 3 at least", () => {
    expect(fingersScaled(21, 300, 300)).toBe(21);
    expect(fingersScaled(21, 100, 300)).toBe(7); // 14.3 mm each, as the longest's
    expect(fingersScaled(7, 60, 100)).toBe(5); // 4.2: the nearest odd one
    expect(fingersScaled(8, 50, 100)).toBe(4); // even stays even
    expect(fingersScaled(9, 10, 100)).toBe(3);
    expect(fingersScaled(2, 10, 100)).toBe(2); // never more than the longest's
  });
});

describe('coat', () => {
  const made = runCommand({ schema: 39, units: 'mm', params: {}, bodies: [], sketches: [], groups: [], sections: [], joints: [], planes: [], images: [], materials: [], photos: [], renders: [] }, 'box', { length: 10, width: 10, height: 10 });
  it('as a new body: its own steps and the skin, the body itself as it was', () => {
    const out = runCommand(made.doc, 'coat', { id: made.result, thickness: 1, newBody: true });
    const [a, b] = out.doc.bodies;
    expect({ ...a, order: undefined }).toEqual({ ...made.doc.bodies[0], order: undefined });
    expect([a.order, b.order]).toEqual([0, 1]); // listed right after it
    expect(b).toMatchObject({ id: out.result, link: null });
    expect(b.features.map((f) => f.type)).toEqual([...a.features.map((f) => f.type), 'coat']);
    expect(b.features[0].id).not.toBe(a.features[0].id);
    expect(b.features.at(-1)).toMatchObject({ skin: true });
  });
  it('linked: only the skin, the steps shared, attached; not linked: none', () => {
    const out = runCommand(made.doc, 'coat', { id: made.result, thickness: 1, newBody: true, linked: true });
    expect(out.doc.bodies[1]).toMatchObject({ link: made.result, features: [{ type: 'coat', skin: true }] });
    expect(out.doc.joints).toMatchObject([{ kind: 'attach', parent: made.result, children: [out.result], name: 'Entanglement 1' }]);
    expect(runCommand(made.doc, 'coat', { id: made.result, thickness: 1, newBody: true }).doc.joints).toEqual([]);
  });
  it('deleting either takes the attach along', () => {
    const out = runCommand(made.doc, 'coat', { id: made.result, thickness: 1, newBody: true, linked: true });
    expect(runCommand(out.doc, 'delete', { ids: [out.result] }).doc.joints).toEqual([]);
    expect(runCommand(out.doc, 'delete', { ids: [made.result] }).doc.joints).toEqual([]);
  });
});

describe('attach', () => {
  it('attaches objects to one and detaches them; refuses what is not there', () => {
    let doc = runCommand({ schema: 39, units: 'mm', params: {}, bodies: [], sketches: [], groups: [], sections: [], joints: [], planes: [], images: [], materials: [], photos: [], renders: [] }, 'box', { length: 10, width: 10, height: 10 }).doc;
    doc = runCommand(doc, 'box', { length: 5, width: 5, height: 5 }).doc;
    const [a, b] = doc.bodies.map((x) => x.id);
    const made = runCommand(doc, 'attach', { id: a, ids: [b], at: [0, 0, 10] });
    expect(made.doc.joints).toMatchObject([{ id: made.result, kind: 'attach', parent: a, children: [b], axis: { at: [0, 0, 10] } }]);
    expect(runCommand(made.doc, 'detach', { id: made.result }).doc.joints).toEqual([]);
    expect(() => runCommand(doc, 'attach', { id: a, ids: ['nope'] })).toThrow();
    expect(() => runCommand(doc, 'attach', { id: a, ids: [a] })).toThrow();
  });
  it('sets and aligns group origins, nested ones too, nothing moving', () => {
    let { doc, results } = script([
      ['box', { length: 10, width: 10, height: 10, at: [20, 0, 0] }],
      ['box', { length: 10, width: 10, height: 10, at: [0, 30, 5] }],
      ['group', (r) => ({ ids: [r[0]] })],
      ['group', (r) => ({ ids: [r[1]] })],
    ]);
    const [outer, inner] = [results[2] as string, results[3] as string];
    doc = { ...doc, groups: doc.groups.map((g) => (g.id === inner ? { ...g, parent: outer } : g)) };
    const world = (d: Doc) => placesOf(d).world;
    const bodies = (d: Doc) => d.bodies.map((b) => world(d).get(b.id)!.elements.map((v) => +v.toFixed(3) + 0)); // stored values are rounded (µm)
    const before = bodies(doc);
    // the outer one upside down, the inner one turned and moved within it
    doc = runCommand(doc, 'set-origin', { id: outer, at: [5, 5, 5], turn: [180, 0, 0] }).doc;
    doc = runCommand(doc, 'set-origin', { id: inner, at: [0, 20, 0], turn: [0, 30, 90] }).doc;
    expect(bodies(doc)).toEqual(before);
    const z = (d: Doc, id: string) => new Vector3(0, 0, 1).transformDirection(world(d).get(id)!).toArray().map((v) => +v.toFixed(6) + 0);
    expect(z(doc, outer)).toEqual([0, 0, -1]);
    // Z straightened: both stand up, at their own points, the bodies where they were
    const aligned = runCommand(doc, 'align-origins', { ids: [outer], axes: 'z' });
    expect(aligned.result).toBe(2);
    expect([z(aligned.doc, outer), z(aligned.doc, inner)]).toEqual([[0, 0, 1], [0, 0, 1]]);
    expect(new Vector3().setFromMatrixPosition(world(aligned.doc).get(outer)!).toArray().map((v) => +v.toFixed(6))).toEqual([5, 5, 5]);
    expect(bodies(aligned.doc)).toEqual(before);
    expect(runCommand(aligned.doc, 'align-origins', { ids: [outer], axes: 'z' }).result).toBe(0);
    // no axes switched on (the panel's preview): none change
    expect(alignedFrames(doc, [outer], []).size).toBe(0);
    // to a picked origin: all take it
    const picked = runCommand(doc, 'align-origins', { axes: 'xyz', at: [1, 2, 3] }).doc;
    expect([outer, inner].map((id) => world(picked).get(id)!.elements.map((v) => +v.toFixed(6) + 0))).toEqual([0, 1].map(() => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 1, 2, 3, 1]));
    expect(bodies(picked)).toEqual(before);
  });
});


describe('look', () => {
  it('changes a material, or with render only its look in renders (starting as the 3D view\'s)', () => {
    const mat = { id: 'm', name: 'Oak', color: '#aa8855', bump: 0.5, reflection: 0, translucency: 0, glow: '#ffffff', glowStrength: 0 };
    const doc = { ...empty(), bodies: [{ id: 'a', group: null, features: [], material: 'm' }], materials: [mat] } as unknown as Doc;
    const view = runCommand(doc, 'look', { ids: ['a'], reflection: 0.4 }).doc.materials[0];
    expect([view.reflection, view.render]).toEqual([0.4, undefined]);
    const rendered = runCommand(doc, 'look', { ids: ['a'], reflection: 0.8, render: true }).doc.materials[0];
    expect(rendered.reflection).toBe(0);
    expect(rendered.render).toEqual({ color: '#aa8855', bump: 0.5, reflection: 0.8, translucency: 0, glow: '#ffffff', glowStrength: 0 });
  });
});

describe('sphere-through', () => {
  it('makes the ball through two, three or four points, at its centre', () => {
    const ball = (points: number[][]) => {
      const { doc, result } = runCommand(empty(), 'sphere-through', { points });
      const b = doc.bodies.find((x) => x.id === result)!;
      return [b.position.map((p) => +p.e), +(b.features[0] as { d: { e: string } }).d.e];
    };
    expect(ball([[0, 0, 0], [10, 0, 0]])).toEqual([[5, 0, 0], 10]);
    expect(ball([[-5, 0, 0], [5, 0, 0], [0, 5, 0]])).toEqual([[0, 0, 0], 10]);
    expect(ball([[5, 0, 0], [-5, 0, 0], [0, 5, 0], [0, 0, 5]])).toEqual([[0, 0, 0], 10]);
    expect(() => ball([[0, 0, 0], [1, 0, 0], [2, 0, 0]])).toThrow(/one line/);
  });
});

describe('sphere-planes', () => {
  it('puts a ball of a diameter into the corner of three planes, on the side their normals point to', () => {
    const { doc, result } = runCommand(empty(), 'sphere-planes', { points: [[0, 0, 0], [0, 0, 0], [0, 0, 0]], normals: [[1, 0, 0], [0, 1, 0], [0, 0, 1]], diameter: 10 });
    expect(doc.bodies.find((b) => b.id === result)!.position.map((p) => +p.e)).toEqual([5, 5, 5]);
    expect(() => runCommand(empty(), 'sphere-planes', { points: [[0, 0, 0], [5, 0, 0], [0, 0, 0]], normals: [[1, 0, 0], [1, 0, 0], [0, 0, 1]], diameter: 10 })).toThrow(/parallel/);
  });
});

describe('place-surface', () => {
  it("lays a body's overlay in its own coordinates: a quarter turn keeps its middle, a point of the world lands in the body", () => {
    const { doc, results } = script([['box', { length: 20, width: 20, height: 10, at: [100, 0, 0] }]]);
    const id = results[0] as string;
    const spun = runCommand(doc, 'place-surface', { id, spin: 90 }).doc;
    expect(spun.bodies[0].surfaceAt).toEqual({ turn: [0, 0, 90] }); // no point: the middle of its box
    const twice = runCommand(spun, 'place-surface', { id, spin: 90 }).doc;
    expect(twice.bodies[0].surfaceAt!.turn.map((v) => Math.abs(Math.round(v)))).toEqual([0, 0, 180]);
    const placed = runCommand(doc, 'place-surface', { id, at: [105, 2, 10], turn: [90, 0, 0] }).doc;
    expect(placed.bodies[0].surfaceAt).toEqual({ at: [5, 2, 10], turn: [90, 0, 0] });
    expect(() => runCommand(doc, 'place-surface', { id: 'nope', spin: 90 })).toThrow('not a body');
  });
  it('next: six looks (grain across, then the next pair of faces), rings three', () => {
    const { doc, results } = script([['box', { length: 20, width: 20, height: 10 }]]);
    const id = results[0] as string;
    const axes = (d: Doc) => {
      const [rx, ry, rz] = d.bodies[0].surfaceAt!.turn;
      const q = turnOf({ rx, ry, rz });
      return [new Vector3(0, 0, 1), new Vector3(1, 0, 0)].map((v) => v.applyQuaternion(q).toArray().findIndex((c) => Math.abs(c) > 0.5));
    };
    const walk = (start: Doc, n: number) => Array.from({ length: n }, () => axes((start = runCommand(start, 'place-surface', { id, next: true }).doc)));
    expect(walk(doc, 6)).toEqual([[2, 1], [0, 1], [0, 2], [1, 2], [1, 0], [2, 0]]);
    const ringed = { ...doc, bodies: [{ ...doc.bodies[0], material: 'std-brushed-aluminium-radial' }] };
    expect(walk(ringed, 3)).toEqual([[0, 1], [1, 2], [2, 0]]);
  });
});

describe('set-origin keeps free sketches with the group', () => {
  it('writes a base-plane sketch as a plane in the new origin, which then moves with the group', async () => {
    const { placeFrame } = await import('../doc/frames');
    const { toPlace } = await import('../doc/origins');
    const mm = (e: string) => ({ e, u: 'mm' });
    const doc = {
      ...empty(),
      groups: [{ id: 'g', name: 'G', parent: null, visible: true, origin: { kind: 'custom', position: [mm('0'), mm('0'), mm('0')], rotation: { rx: mm('0'), ry: mm('0'), rz: mm('0') } } }],
      sketches: [{ id: 's', name: 'S', group: 'g', plane: { kind: 'base', axis: 'xy', offset: mm('2') }, shapes: [], groups: [], visible: true }],
    } as unknown as Doc;
    const worldOf = (d: Doc) => {
      const p = d.sketches[0].plane as { o: number[]; x: number[]; y: number[]; n: number[]; group?: string };
      const f = { o: p.o, x: p.x, y: p.y, n: p.n } as Parameters<typeof placeFrame>[1];
      return p.group ? placeFrame(toPlace(placesOf(d).world.get(p.group)!), f) : f;
    };
    const round = (f: ReturnType<typeof worldOf>) => [f.o, f.n].map((v) => v.map((x) => +x.toFixed(6) + 0));
    const turned = runCommand(doc, 'set-origin', { id: 'g', at: [10, 0, 0], turn: [0, 0, 90] }).doc;
    expect(turned.sketches[0].plane).toMatchObject({ kind: 'plane', group: 'g' });
    expect(round(worldOf(turned))).toEqual([[0, 0, 2], [0, 0, 1]]); // where it was
    const moved = runCommand(turned, 'move', { ids: ['g'], by: [0, 0, 5] }).doc;
    expect(round(worldOf(moved))).toEqual([[0, 0, 7], [0, 0, 1]]); // along with the group
  });

  it('bakes: one stored solid; its tool bodies nothing else uses go, theirs too; sketches on its faces on their fixed plane', () => {
    const { doc, results } = script([
      ['box', { length: 20, width: 20, height: 10 }],
      ['box', { length: 5, width: 5, height: 20 }],
      ['box', { length: 5, width: 5, height: 20 }],
      ['box', { length: 30, width: 30, height: 5 }],
      ['box', { length: 2, width: 2, height: 2 }],
      ['box', { length: 8, width: 8, height: 8 }],
      ['boolean', (r) => ({ op: 'subtract', target: r[0], tools: [r[1], r[2]] })],
      ['boolean', (r) => ({ op: 'subtract', target: r[3], tools: [r[2]] })],
      ['boolean', (r) => ({ op: 'union', target: r[1], tools: [r[4]] })],
    ]);
    const [a, t1, t2, other, inner, part] = results as string[];
    // t1 folded; part cuts a by a linked cut: a part of its own
    const bodies = doc.bodies.map((b) => (b.id === t1 ? { ...b, folded: true } : b.id === a ? { ...b, features: [...b.features, { id: 'l', type: 'boolean', op: 'subtract', body: part, linked: true }] } : b));
    const plane = { kind: 'plane', o: [0, 0, 10], x: [1, 0, 0], y: [0, 1, 0], n: [0, 0, 1] } as const;
    const onFace = { ...doc, bodies, sketches: [{ id: 's', name: 'S', group: null, plane: { kind: 'cap', body: a, feature: 'x' }, shapes: [], groups: [], visible: true }] } as unknown as Doc;
    const out = runCommand(onFace, 'bake', { solids: { [a]: 'STEP' }, planes: { s: plane } }).doc;
    const of = (id: string) => out.bodies.find((b) => b.id === id);
    expect(of(a)!.features).toMatchObject([{ type: 'step', source: 'baked', data: 'STEP' }]);
    expect(of(a)!.link).toBeNull();
    expect([of(t1), of(inner)]).toEqual([undefined, undefined]);
    expect([!!of(t2), !!of(other), !!of(part)]).toEqual([true, true, true]); // t2 still cuts the other body
    expect(out.sketches[0].plane).toEqual(plane);
  });

  it("gives a body its own origin: nothing moves; its card's values put that origin where they say", () => {
    const { doc, results } = script([
      ['box', { length: 20, width: 20, height: 10 }],
      ['move', (r) => ({ ids: [r[0]], by: [5, 0, 0] })],
    ]);
    const id = results[0] as string;
    const out = runCommand(doc, 'set-origin', { id, at: [-7, 2, 3], turn: [0, 0, 90] }).doc;
    const b = out.bodies.find((x) => x.id === id)!;
    expect(b.position.map((x) => x.e)).toEqual(doc.bodies[0].position.map((x) => x.e));
    expect(b.origin!.at.map((v) => +v.toFixed(6))).toEqual([-12, 2, 3]);
    const lookup = paramLookup(out.params);
    const shown = originFrame(b, lookup)!;
    expect(placementOf(shown).at.map((v) => +v.toFixed(6))).toEqual([-7, 2, 3]);
    // the card's X typed 0: the origin goes there, the body along
    const moved = { ...b, ...placedByOrigin(b, shown.clone().setPosition(0, 2, 3)) };
    expect(+moved.position[0].e).toBeCloseTo(12);
    expect(placementOf(originFrame(moved, lookup)!).at[0]).toBeCloseTo(0);
  });
});


