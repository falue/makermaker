import { describe, expect, it } from 'vitest';
import { runCommand } from '../api/commands';
import { emptyDoc, ex, sampleDoc } from './sample';
import { followPatterns, patterned } from './sketchPattern';
import { paramLookup, resolve } from './resolve';
import type { Doc } from './types';

/** A document with one sketch holding a 10 × 4 rectangle at (0, 0), its width `$w`. */
function start() {
  let doc: Doc = { ...emptyDoc('mm'), params: { $w: ex('10') } };
  const sketch = runCommand(doc, 'sketch', { plane: 'xy' });
  doc = sketch.doc;
  const rect = runCommand(doc, 'rectangle', { sketch: sketch.result, x: 0, y: 0, width: '$w', height: 4 });
  return { doc: rect.doc, sketch: sketch.result as string, rect: rect.result as string };
}
/** The sketch's shapes resolved (mm). */
const shapes = (doc: Doc) => resolve(doc.sketches[0].shapes, paramLookup(doc.params), '', new Map()) as unknown as { id: string; x: number; y: number; w: number; d: number; rot: number }[];

describe('sketch patterns', () => {
  it('a grid: copies beside the original, following it when it changes', () => {
    const { doc, sketch, rect } = start();
    const made = runCommand(doc, 'sketch_pattern', { sketch, shapes: [rect], mode: 'grid', pcs: [3, 1], gap: [5, 0] });
    expect(shapes(made.doc).map((q) => q.x)).toEqual([0, 15, 30]);
    // the original wider: the copies too, the gap kept
    const wider = { ...made.doc, params: { $w: ex('20') } };
    const next = followPatterns(wider, made.doc);
    expect(shapes(next).map((q) => [q.x, q.w])).toEqual([[0, 20], [25, 20], [50, 20]]);
    // the original moved: they move along
    const s = next.sketches[0];
    const moved = { ...next, sketches: [{ ...s, shapes: s.shapes.map((q) => (q.id === rect ? { ...q, y: ex(7) } : q)) }] };
    expect(shapes(followPatterns(moved, next)).map((q) => q.y)).toEqual([7, 7, 7]);
    // nothing changed: the same document
    expect(followPatterns({ ...next }, next).sketches).toBe(next.sketches);
  });

  it("the sample's pattern of holes is as its pattern makes it", () => {
    const doc = sampleDoc();
    const s = doc.sketches.find((x) => x.patterns)!;
    expect(patterned(s, paramLookup(doc.params), doc.units)).toBe(s);
  });

  it('plain: copies of their own, no pattern kept', () => {
    const { doc, sketch, rect } = start();
    const made = runCommand(doc, 'sketch_pattern', { sketch, shapes: [rect], mode: 'grid', pcs: [3, 1], gap: [5, 0], plain: true });
    expect(made.doc.sketches[0].patterns).toBeUndefined();
    expect(made.result).toHaveLength(2);
    // the original wider: the copies stay where they are (a following pattern would space them anew)
    expect(shapes(followPatterns({ ...made.doc, params: { $w: ex('20') } }, made.doc)).map((q) => q.x)).toEqual([0, 15, 30]);
  });

  it('around a point: turned copies all round', () => {
    const { doc, sketch } = start();
    const c = runCommand(doc, 'circle', { sketch, x: 10, y: 0, diameter: 2 });
    const made = runCommand(c.doc, 'sketch_pattern', { sketch, shapes: [c.result], mode: 'around', count: 4, angle: 360, at: [0, 0] });
    const round = shapes(made.doc).slice(1).map((q) => [Math.round(q.x * 1e6) / 1e6 || 0, Math.round(q.y * 1e6) / 1e6 || 0]);
    expect(round).toEqual([[10, 0], [0, 10], [-10, 0], [0, -10]]);
  });

  it('changed later: copies added or dropped; a deleted copy stays gone; no original left: the pattern goes', () => {
    const { doc, sketch, rect } = start();
    const made = runCommand(doc, 'sketch_pattern', { sketch, shapes: [rect], mode: 'grid', pcs: [3, 1], gap: [5, 0] });
    const fewer = runCommand(made.doc, 'sketch_pattern', { sketch, mode: 'grid', pcs: [2, 2], gap: [0, 1], pattern: made.result });
    expect(shapes(fewer.doc).map((q) => [q.x, q.y])).toEqual([[0, 0], [10, 0], [0, 5], [10, 5]]);
    expect(fewer.doc.sketches[0].patterns).toHaveLength(1);
    // a copy deleted: not made again when the original changes
    const s = fewer.doc.sketches[0];
    const cut = { ...fewer.doc, sketches: [{ ...s, shapes: s.shapes.filter((q) => q.id !== s.patterns![0].copies[0][0]) }] };
    const wider = followPatterns({ ...cut, params: { $w: ex('20') } }, cut);
    expect(shapes(wider).map((q) => [q.x, q.y])).toEqual([[0, 0], [0, 5], [20, 5]]);
    // the original deleted: the copies stay as they are, the pattern goes
    const t = wider.sketches[0];
    const gone = followPatterns({ ...wider, sketches: [{ ...t, shapes: t.shapes.filter((q) => q.id !== rect) }] }, wider);
    expect(gone.sketches[0].patterns).toBeUndefined();
    expect(gone.sketches[0].shapes).toHaveLength(2);
  });

  it('counts, gaps and degrees as parameters: the pattern follows them, copies added or dropped', () => {
    const { doc, sketch, rect } = start();
    const params = (n: string, g: string) => ({ ...doc.params, $n: ex(n), $g: ex(g, 'cm') });
    const withParams = { ...doc, params: params('3', '0.5') };
    const made = runCommand(withParams, 'sketch_pattern', { sketch, shapes: [rect], mode: 'grid', pcs: ['$n', 1], gap: ['$g', 0], units: 'cm' });
    expect(shapes(made.doc).map((q) => q.x)).toEqual([0, 15, 30]);
    // more: copies added at their places; fewer: dropped, the first ones keep their ids
    const more = followPatterns({ ...made.doc, params: params('4', '1') }, made.doc);
    expect(shapes(more).map((q) => q.x)).toEqual([0, 20, 40, 60]);
    const fewer = followPatterns({ ...more, params: params('2', '1') }, more);
    expect(shapes(fewer).map((q) => q.x)).toEqual([0, 20]);
    expect(fewer.sketches[0].shapes[1].id).toBe(made.doc.sketches[0].shapes[1].id);
    expect(fewer.sketches[0].patterns![0].copies).toHaveLength(1);
    // a gap typed in cm stays as typed
    const p = made.doc.sketches[0].patterns![0];
    expect(p.mode === 'grid' && [p.pcs[0], p.gap[0]]).toEqual([ex('$n'), ex('$g', 'cm')]);
    // an unknown name: refused
    expect(() => runCommand(withParams, 'sketch_pattern', { sketch, shapes: [rect], mode: 'around', count: '$nope' })).toThrow(/count: unknown name/);
  });
});
