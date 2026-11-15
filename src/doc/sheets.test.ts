import { describe, expect, it } from 'vitest';
import { emptyDoc } from './sample';
import { PLAIN_TEXT } from './text';
import { autoLayout, autoSheet, boxSizes, filled, frame, movedViews, scaledViews, FRAME, nearestScale, newSheet, newView, NO_CUT, paperSize, PRESETS, titleBlockOf, titleBlocks, variables, parseScale, scaleText, showsIn, withShown, withValue, type Shown } from './sheets';
import type { Doc } from './types';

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
    expect(values(sheet)).toEqual(['', '', '', '', '', '', '', 'Bracket', '', '', '2026-11-14', '', '1/1']);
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
    expect(titleBlocks(doc).map((b) => b.name)).toEqual(['ISO, ours', 'ISO 7200 with names (180 × 36)', 'Small title block (130 × 10)', 'No title block', 'Mine']);
    expect(variables(own.texts)).toEqual(['title', 'new var']); // {$ply}: a parameter, no value of its own
    const sheet = withValue({ ...newSheet('P'), titleBlock: 'mine' }, 'new var', 'B');
    expect(filled('Rev {new var} of {sheets}', sheet, [sheet])).toBe('Rev B of 1');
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
  it('keeps projected views in line with the front view', () => {
    const sheet = autoSheet('Box', { show: ['b'], hide: [], fresh: false }, [0, 0, 0], [100, 60, 40]);
    const [front, top, left, iso] = sheet.views;
    const moved = movedViews(sheet.views, front.id, [front.at[0] + 10, front.at[1] + 5]);
    expect(moved.map((v) => v.at)).toEqual([[front.at[0] + 10, front.at[1] + 5], [top.at[0] + 10, top.at[1] + 5], [left.at[0] + 10, left.at[1] + 5], iso.at]);
    expect(movedViews(sheet.views, top.id, [0, 0])[1].at).toEqual([top.at[0], 0]);
    expect(movedViews(sheet.views, left.id, [0, 0])[2].at).toEqual([0, left.at[1]]);
    expect(movedViews(sheet.views, iso.id, [1, 2])[3].at).toEqual([1, 2]);
  });
  it('scales projected views together, the angled one alone', () => {
    const sheet = autoSheet('Box', { show: ['b'], hide: [], fresh: false }, [0, 0, 0], [100, 60, 40]);
    expect(scaledViews(sheet.views, sheet.views[1].id, 0.5).map((v) => v.scale)).toEqual([0.5, 0.5, 0.5, 1]);
    expect(scaledViews(sheet.views, sheet.views[3].id, 2).map((v) => v.scale)).toEqual([1, 1, 1, 2]);
  });
  it('adds a drawing as the first one shows; a second front view moves and scales alone', () => {
    const sheet = autoSheet('Box', { show: ['b'], hide: [], fresh: false }, [0, 0, 0], [100, 60, 40]);
    const v = newView(sheet);
    expect(v).toMatchObject({ dir: 'front', show: ['b'], fresh: false, scale: 1, at: [215, 148.5] });
    const views = [...sheet.views, v];
    expect(movedViews(views, v.id, [1, 2]).map((x) => x.at)).toEqual([...sheet.views.map((x) => x.at), [1, 2]]);
    expect(scaledViews(views, v.id, 2).map((x) => x.scale)).toEqual([1, 1, 1, 1, 2]);
    // the first front still takes its projected views along, not the second
    expect(movedViews(views, sheet.views[0].id, [0, 0]).at(-1)!.at).toEqual(v.at);
  });
});
