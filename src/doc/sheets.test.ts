import { describe, expect, it } from 'vitest';
import { emptyDoc } from './sample';
import { PLAIN_TEXT } from './text';
import { autoLayout, autoSheet, boxSizes, filled, frame, FRAME, nearestScale, newSheet, newView, NO_CUT, paperSize, PRESETS, titleBlockOf, titleBlocks, variables, parseScale, scaleText, showsIn, withShown, withValue, withValueOnward, fieldOf, dateText, type Shown } from './sheets';
import type { Doc, Sheet } from './types';

describe('sheets', () => {
  it('writes and reads scales', () => {
    expect([2, 1, 0.5, 0.1].map(scaleText)).toEqual(['2:1', '1:1', '1:2', '1:10']);
    expect(['1:2', '2:1', '1/5', '0.25', 'x', '0'].map(parseScale)).toEqual([0.5, 2, 0.2, 0.25, null, null]);
    expect(nearestScale(0.4)).toBe(0.5);
    expect(nearestScale(3)).toBe(2);
  });
  it('places front, top, left and angled views in first angle at the largest scale that fits', () => {
    // a 100 × 60 × 40 box (x, y, z): front 100 × 40, top 100 × 60, left 60 × 40
    const paper = paperSize({ paper: 'A3', landscape: true });
    const out = autoLayout({ front: [100, 40], top: [100, 60], left: [60, 40], iso: [120, 90] }, paper)!;
    expect(out.scale).toBe(1);
    const { front, top, left, iso } = out.at as Record<string, [number, number]>;
    // the top view below the front, the view from the left to its right: aligned with it
    expect(top[0]).toBe(front[0]);
    expect(top[1]).toBeLessThan(front[1]);
    expect(left[1]).toBe(front[1]);
    expect(left[0]).toBeGreaterThan(front[0]);
    expect(iso).toEqual([left[0], top[1]]);
    // all above the title block
    expect(top[1] - 30).toBeGreaterThanOrEqual(FRAME.margin + 30);
    // too big for 1:1: 1:2, 1:5 …
    expect(autoLayout({ front: [600, 100], top: [600, 200] }, paper)!.scale).toBe(0.5);
    expect(autoLayout({ front: [2000, 2000] }, paper)!.scale).toBe(0.1);
    // small: enlarged
    expect(autoLayout({ front: [10, 5], top: [10, 5], left: [5, 5], iso: [12, 10] }, paper)!.scale).toBe(10);
  });
  it('fills in a title block, its values typed or by default; hidden pages not counted', () => {
    const sheet = newSheet('Bracket');
    const other = { ...newSheet('Cover'), hidden: true };
    sheet.views.push({ id: 'v', dir: 'front', scale: 0.5, at: [0, 0], hiddenLines: false, show: [], hide: [], fresh: true, locked: null, cut: NO_CUT, joints: {}, group: null, orbit: [0, 0], perspective: false });
    const doc = emptyDoc();
    // the ISO block's value texts (each label's text is followed by its value's)
    const values = (s: typeof sheet) => frame(s, titleBlockOf(doc, s.titleBlock)).texts.filter((t) => !t.id.endsWith(' label')).map((t) => filled(t.text, s, [other, s], undefined, new Date('2026-11-14T12:00:00Z')));
    // ISO 7200: the variables in reading order, the date and sheet filled in
    expect(values(sheet)).toEqual(['', '', '', '', '', '', '', 'Bracket', '', '', '2026 11. 14.', '', '1/1']);
    expect(variables(PRESETS.iso.texts)).toEqual(['responsible dept', 'technical reference', 'document type', 'document status', 'legal owner', 'created by', 'approved by', 'title', 'identification number', 'rev', 'lang']);
    const typed = withValue(withValue(sheet, 'document status', 'Released'), 'lang', 'en');
    expect(values(typed)).toContain('Released');
    expect(values(typed).at(-2)).toBe('en');
    expect(withValue(typed, 'lang', '').fields).toEqual({ 'document status': 'Released' }); // empty: its default
    // the title is the sheet's name, never empty
    expect(withValue(sheet, 'title', 'Bracket v2').name).toBe('Bracket v2');
    expect(withValue(sheet, 'title', ' ').name).toBe('Bracket');
    // the border, then the block's lines at the border's bottom right (A3 lying: 420 wide, 10 mm in)
    const small = frame({ ...sheet, titleBlock: 'small' }, PRESETS.small);
    expect(small.lines[0]).toHaveLength(5);
    expect(Math.max(...small.lines.slice(1).flat().map((p) => p[0]))).toBe(410);
    expect(frame({ ...sheet, titleBlock: 'none' }, PRESETS.none).lines).toHaveLength(1);
  });
  it('draws ISO 7200 exactly: 180 × 27, its columns 32, 42, 55, 9, 24, 9, 9 and rows of 9, lines merged', () => {
    const { size, lines } = PRESETS.iso;
    expect(size).toEqual([180, 27]);
    const upright = (x: number) => lines.filter(([a, b]) => a[0] === x && b[0] === x).map(([a, b]) => [a[1], b[1]]);
    expect(upright(32)).toEqual([[0, 27]]);
    expect(upright(74)).toEqual([[0, 27]]);
    expect(upright(129)).toEqual([[0, 18]]);
    expect(upright(135)).toEqual([[18, 27]]);
    expect([138, 162, 171].map((x) => upright(x))).toEqual([[[0, 9]], [[0, 9]], [[0, 9]]]);
    const level = (y: number) => lines.filter(([a, b]) => a[1] === y && b[1] === y).map(([a, b]) => [a[0], b[0]]);
    expect(level(18)).toEqual([[0, 180]]);
    expect(level(9)).toEqual([[32, 74], [129, 180]]);
    expect(PRESETS.iso36.size).toEqual([180, 36]);
    expect(PRESETS.iso36.lines.filter(([a, b]) => a[0] === 158 && b[0] === 158)).toEqual([[[158, 27], [158, 36]]]);
  });
  it('takes a title block of the design: edited presets and its own, a new {variable} a value', () => {
    const own = { ...PRESETS.small, id: 'mine', name: 'Mine', texts: [...PRESETS.small.texts, { ...PLAIN_TEXT, id: 'x', at: [0, 0] as [number, number], text: 'Rev {new var} of {sheets} · {$ply}', size: 3 }] };
    const edited = { ...PRESETS.iso, name: 'ISO, ours' };
    const doc: Doc = { ...emptyDoc(), titleBlocks: [edited, own] };
    expect(titleBlocks(doc).map((b) => b.name)).toEqual(['ISO, ours', 'ISO 7200 with names (180 × 36)', 'Small title block (140 × 10)', 'No title block', 'Mine']);
    expect(variables(own.texts)).toEqual(['title', 'customer', 'created by', 'new var']); // {$ply}: a parameter, no value of its own
    const sheet = withValue({ ...newSheet('P'), titleBlock: 'mine' }, 'new var', 'B');
    expect(filled('Rev {new var} of {sheets}', sheet, [sheet])).toBe('Rev B of 1');
    // a value set on a page goes on to the pages after it that had the same, a page's own stays; the title only there
    const pages: Sheet[] = ['a', 'b', 'c', 'd'].map((id) => ({ ...sheet, id, name: id, fields: (id === 'c' ? { owner: 'Own' } : {}) as Record<string, string> }));
    const next = withValueOnward(pages, ['b'], 'owner', 'ACME');
    expect(next.map((p) => fieldOf(p, 'owner'))).toEqual(['', 'ACME', 'Own', 'ACME']);
    expect(withValueOnward(pages, ['b'], 'title', 'New').map((p) => p.name)).toEqual(['a', 'New', 'c', 'd']);
    // {date} in a format; {scale}: each straight drawing's once
    expect(dateText(new Date(2026, 10, 16, 9, 5, 7), 'DD.MM.YYYY HH:mm:ss')).toBe('16.11.2026 09:05:07');
    const v = { id: 'v', dir: 'front' as const, scale: 0.5, at: [0, 0] as [number, number], hiddenLines: false, show: [], hide: [], fresh: true, locked: null, cut: NO_CUT, joints: {}, group: null, orbit: [0, 0] as [number, number], perspective: false };
    const two = { ...sheet, views: [v, { ...v, id: 'w', scale: 2 }, { ...v, id: 'i', scale: 5, dir: 'iso' as const }, { ...v, id: 'x' }] };
    expect(filled('{scale}', two, [two])).toBe('1:2, 2:1');
    // the file's name and last save, in any case
    const file = { name: 'Lever', saved: new Date(2026, 10, 16, 9, 5) };
    expect(filled('{documentName} · {LastSaved}', sheet, [sheet], undefined, undefined, file)).toBe('Lever · 2026 11. 16. 09:05');
    expect(filled('{lastSaved}', sheet, [sheet])).toBe('–');
    expect(titleBlockOf(doc, 'gone').id).toBe('iso');
  });
  it('shows objects as listed, the nearest of a body and its groups deciding, new ones by `fresh`', () => {
    const doc: Doc = { ...emptyDoc(), groups: [{ id: 'g', name: 'G', parent: null, visible: true } as Doc['groups'][number]], bodies: (['a', 'b', 'c'] as const).map((id) => ({ id, name: id, group: id === 'c' ? null : 'g' }) as Doc['bodies'][number]) };
    const v: Shown = { show: ['g'], hide: ['b'], fresh: false };
    expect(['a', 'b', 'c'].map((id) => showsIn(doc, v, id))).toEqual([true, false, false]);
    expect(showsIn(doc, { ...v, fresh: true }, 'c')).toBe(true);
    // hiding the group takes its bodies' own entries away
    const hidden = withShown(doc, v, 'g', false);
    expect(hidden).toEqual({ show: [], hide: ['g'], fresh: false });
    expect(withShown(doc, hidden, 'a', true)).toEqual({ show: ['a'], hide: ['g'], fresh: false });
  });
  it('sizes the auto views from a box, and the angled one from its corners', () => {
    const s = boxSizes([0, 0, 0], [100, 60, 40]);
    expect(s.front).toEqual([100, 40]);
    expect(s.top).toEqual([100, 60]);
    expect(s.left).toEqual([60, 40]);
    // a cube's angled view: √2 wide, √3·… high: its hexagon
    const c = boxSizes([0, 0, 0], [10, 10, 10]).iso;
    expect(c[0]).toBeCloseTo(10 * Math.SQRT2, 9);
    expect(c[1]).toBeCloseTo((10 * 4) / Math.sqrt(6), 9);
    const sheet = autoSheet('Box', { show: ['b'], hide: [], fresh: false }, [0, 0, 0], [100, 60, 40]);
    expect(sheet.views.map((v) => v.dir)).toEqual(['front', 'top', 'left', 'iso']);
    expect(sheet.views.every((v) => v.scale === 1)).toBe(true);
  });
  it('adds a drawing as the first one shows', () => {
    const sheet = autoSheet('Box', { show: ['b'], hide: [], fresh: false }, [0, 0, 0], [100, 60, 40]);
    expect(newView(sheet)).toMatchObject({ dir: 'front', show: ['b'], fresh: false, scale: 1, at: [215, 148.5] });
  });
});
