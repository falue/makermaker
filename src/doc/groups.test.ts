import { describe, expect, it } from 'vitest';
import { builtFrom, contents, groupCopiesOf, listedAfter, sketchesOf, tree, wholeGroups } from './groups';
import { sampleDoc } from './sample';
import type { Doc } from './types';

const doc = (): Doc => {
  const d = sampleDoc();
  return {
    ...d,
    groups: [
      { id: 'a', name: 'A', parent: null, visible: true, origin: { kind: 'parent' } },
      { id: 'b', name: 'B', parent: 'a', visible: true, origin: { kind: 'parent' } },
    ],
    bodies: d.bodies.slice(0, 2).map((b, i) => ({ ...b, id: `p${i}`, group: i ? 'b' : 'gone' })),
  };
};

describe('groups', () => {
  it("lists a pattern's group copies under the original, folded first", () => {
    const d = sampleDoc();
    const [a, b] = d.bodies;
    const g = (id: string, name: string) => ({ id, name, parent: null, visible: true, origin: { kind: 'parent' as const } });
    const doc: Doc = { ...d, groups: [g('src', 'Fuse'), g('c2', 'Fuse 2')], bodies: [{ ...a, id: 'a', group: 'src', link: null }, { ...b, id: 'b', group: 'src', link: null }, { ...a, id: 'a2', group: 'c2', link: 'a' }, { ...b, id: 'b2', group: 'c2', link: 'b' }] };
    expect(groupCopiesOf(doc)).toEqual(new Map([['src', ['c2']]]));
    expect(tree(doc, new Set()).map((r) => r.id)).toEqual(['src', 'a', 'b']);
    expect(tree(doc, new Set(['copies:src'])).map((r) => [r.id, r.depth])).toEqual([['src', 0], ['a', 1], ['b', 1], ['c2', 1], ['a2', 2], ['b2', 2]]);
  });
  it('lets a group stand in for all its rows selected, all the way up', () => {
    const d = doc();
    const two = { ...d, bodies: [...d.bodies, { ...d.bodies[1], id: 'p2', group: 'b' }] };
    expect(wholeGroups(two, ['x', 'p1'])).toEqual(['x', 'p1']); // p2 of B not picked
    expect(wholeGroups(two, ['x', 'p1', 'p2'])).toEqual(['x', 'a']); // B whole, and so A (B is all it holds)
  });
  it('lists groups with their contents; a missing group counts as none', () => {
    const rows = tree(doc(), new Set()).map((r) => `${r.depth}:${r.id}`);
    expect(rows.slice(0, 4)).toEqual(['0:a', '1:b', '2:p1', '0:p0']);
    expect(tree(doc(), new Set(['a'])).map((r) => r.id).slice(0, 2)).toEqual(['a', 'p0']);
  });

  it('lists linked copies under their source (folded first), those in another group where they are', () => {
    const d = sampleDoc();
    const src = d.bodies[0];
    const copy = (id: string, group: string | null) => ({ ...src, id, link: src.id, features: [], group });
    const linked = { ...d, groups: [{ id: 'g', name: 'G', parent: null, visible: true, origin: { kind: 'parent' as const } }], bodies: [...d.bodies, copy('c1', src.group), copy('c2', 'g')] };
    const rows = (open: string[]) => tree(linked, new Set(open)).map((r) => `${r.depth}:${r.id}`);
    expect(rows([])).not.toContain('0:c1');
    expect(rows([])).toContain('1:c2'); // in its own group
    expect(tree(linked, new Set()).find((r) => r.id === src.id)?.copies).toBe(false);
    const open = rows([`copies:${src.id}`]);
    expect(open[open.indexOf(`0:${src.id}`) + 1]).toBe('1:c1');
  });

  it('folds a body\'s tool bodies and its linked copies apart', () => {
    const d = sampleDoc();
    const [src, tool] = d.bodies;
    const both = { ...d, bodies: [{ ...src, features: [...src.features, { id: 'f', type: 'boolean' as const, op: 'subtract' as const, body: tool.id }] }, tool, { ...src, id: 'c1', link: src.id, features: [] }] };
    const rows = (open: string[]) => tree(both, new Set(open)).map((r) => r.id);
    const row = tree(both, new Set()).find((r) => r.id === src.id);
    expect([row?.open, row?.copies]).toEqual([false, false]);
    expect(rows([src.id])).toContain(tool.id);
    expect(rows([src.id])).not.toContain('c1');
    expect(rows([`copies:${src.id}`])).toContain('c1');
    expect(rows([`copies:${src.id}`])).not.toContain(tool.id);
  });

  it('keeps sketches out of the object list; a body knows its sketches', () => {
    const d = sampleDoc();
    expect(tree(d, new Set()).some((r) => d.sketches.some((s) => s.id === r.id))).toBe(false);
    // the one it is pulled from, and the one drawn on its top face
    expect(sketchesOf(d, d.bodies[0].id).map((s) => s.name)).toEqual(['Plate outline', 'On the plate’s top']);
  });

  it('expands groups into what is inside', () => {
    expect(contents(doc(), ['a'])).toEqual(['p1']);
  });
});

describe('listedAfter', () => {
  it('puts each new body right after the one it came from, in its group, copies of one in the order made', () => {
    const doc = sampleDoc();
    const top = doc.bodies.filter((b) => b.group === null);
    const [a, b] = [top[0], top[1]];
    const copy = (from: typeof a, id: string) => ({ ...from, id, order: undefined });
    const next = listedAfter({ ...doc, bodies: [...doc.bodies, copy(a, 'a2'), copy(a, 'a3'), copy(b, 'b2')] }, [[a.id, 'a2'], [a.id, 'a3'], [b.id, 'b2']]);
    const rows = tree(next, new Set()).filter((r) => r.depth === 0 && r.kind === 'body').map((r) => r.id);
    expect(rows.slice(rows.indexOf(a.id), rows.indexOf(a.id) + 5)).toEqual([a.id, 'a2', 'a3', b.id, 'b2']);
  });

  it('tells which bodies a sketch changes: those pulled from it, and on from them what is drawn on, cut by or linked to them', () => {
    const d = sampleDoc();
    const [a, b, c, e] = d.bodies;
    const pulled = (sketch: string) => [{ id: `x${sketch}`, type: 'extrude' as const, source: { kind: 'sketch' as const, sketch, shapes: [] }, depth: { e: '1', u: 'mm' as const }, mode: 'add' as const, through: false }];
    const sketches = [
      { ...d.sketches[0], id: 's' },
      { ...d.sketches[0], id: 'onA', plane: { kind: 'cap' as const, body: 'A', feature: 'xs' } },
    ];
    const bodies = [
      { ...a, id: 'A', link: null, features: pulled('s') },
      { ...b, id: 'B', link: null, features: pulled('onA') },
      { ...c, id: 'C', link: null, features: [...pulled('t'), { id: 'cut', type: 'boolean' as const, op: 'subtract' as const, body: 'B' }] },
      { ...e, id: 'E', link: 'A', features: [] },
      { ...e, id: 'F', link: null, features: pulled('t') },
    ];
    expect([...builtFrom({ ...d, sketches, bodies }, 's')].sort()).toEqual(['A', 'B', 'C', 'E']);
  });
});
