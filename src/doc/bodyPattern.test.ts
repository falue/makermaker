import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { runCommand } from '../api/commands';
import { followBodyPatterns, patternedBodies } from './bodyPattern';
import { placesOf } from './origins';
import { emptyDoc, ex, sampleDoc } from './sample';
import type { Doc } from './types';

/** A 10 mm box at `at`, with parameter $n = `n`. */
function start(at = [0, 0, 0], n = '3') {
  const made = runCommand({ ...emptyDoc('mm'), params: { $n: ex(n), $g: ex('5') } }, 'box', { length: 10, width: 10, height: 10, at });
  return { doc: made.doc, box: made.result as string };
}
/** Where the bodies are in the world, rounded (mm). */
const where = (doc: Doc) => doc.bodies.map((b) => new Vector3().setFromMatrixPosition(placesOf(doc).world.get(b.id)!).toArray().map((v) => Math.round(v * 1e3) / 1e3 || 0));
const withN = (doc: Doc, n: string) => followBodyPatterns({ ...doc, params: { ...doc.params, $n: ex(n) } }, doc);

describe('body patterns', () => {
  it('a grid by parameters: copies added or dropped as $n asks, placed by the gap', () => {
    const { doc, box } = start();
    const made = runCommand(doc, 'body_pattern', { ids: [box], mode: 'grid', pcs: ['$n', 1, 1], gap: ['$g', 0, 0], size: [10, 10, 10] });
    expect(where(made.doc)).toEqual([[0, 0, 0], [15, 0, 0], [30, 0, 0]]);
    expect(made.doc.bodies.map((b) => b.name)).toEqual(['Body 1', 'Body 2', 'Body 3']);
    const more = withN(made.doc, '4');
    expect(where(more)).toEqual([[0, 0, 0], [15, 0, 0], [30, 0, 0], [45, 0, 0]]);
    const fewer = withN(more, '2');
    expect(where(fewer)).toEqual([[0, 0, 0], [15, 0, 0]]);
    expect(fewer.bodies[1].id).toBe(made.doc.bodies[1].id);
    expect(fewer.bodyPatterns![0].copies).toHaveLength(1);
    // nothing it uses changed: the same document
    expect(followBodyPatterns({ ...fewer, sections: [] }, fewer)).toEqual({ ...fewer, sections: [] });
    expect(() => runCommand(doc, 'body_pattern', { ids: [box], mode: 'grid', pcs: ['$nope', 1, 1] })).toThrow(/unknown name/);
  });

  it('around an axis; the copies follow their original when it moves; no original left: the pattern goes', () => {
    const { doc, box } = start([20, 0, 0]);
    const made = runCommand(doc, 'body_pattern', { ids: [box], mode: 'around', count: '$n + 1', angle: 360, at: [0, 0, 0], dir: [0, 0, 1] });
    expect(where(made.doc)).toEqual([[20, 0, 0], [0, 20, 0], [-20, 0, 0], [0, -20, 0]]);
    const moved = runCommand(made.doc, 'move', { ids: [box], by: [10, 0, 0] }).doc;
    expect(where(followBodyPatterns(moved, made.doc))).toEqual([[30, 0, 0], [0, 30, 0], [-30, 0, 0], [0, -30, 0]]);
    // all of them moved (the copies along, as its tool bodies or in its group): the axis goes along, nothing turns round it
    const ids = made.doc.bodies.map((x) => x.id);
    const together = runCommand(made.doc, 'move', { ids, by: [0, 0, 10] }).doc;
    const followed = followBodyPatterns(together, made.doc);
    expect(where(followed)).toEqual([[20, 0, 10], [0, 20, 10], [-20, 0, 10], [0, -20, 10]]);
    expect(followed.bodyPatterns![0]).toMatchObject({ at: [0, 0, 10] });
    // the copies joined into it: it moves alone, they come along as part of it
    const copies = ids.slice(1);
    const joined = followBodyPatterns(runCommand(made.doc, 'boolean', { op: 'union', target: box, tools: copies }).doc, made.doc);
    const carried = followBodyPatterns(runCommand(joined, 'move', { ids: [box], by: [5, 0, 0] }).doc, joined);
    expect(where(carried)).toEqual([[25, 0, 0], [5, 20, 0], [-15, 0, 0], [5, -20, 0]]);
    const gone = followBodyPatterns({ ...made.doc, bodies: made.doc.bodies.slice(1) }, made.doc);
    expect(gone.bodyPatterns).toBeUndefined();
    expect(gone.bodies).toHaveLength(3);
  });
});

it("the sample's pegs are as their pattern makes them", () => {
  const doc = sampleDoc();
  expect(patternedBodies(doc)).toBe(doc);
});
