import { describe, expect, it } from 'vitest';
import { autoLayout, filled, FRAME, nearestScale, newSheet, paperSize, parseScale, scaleText } from './sheets';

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
    expect(top[1] - 30).toBeGreaterThanOrEqual(FRAME.margin + FRAME.title[1]);
    // too big for 1:1: 1:2, 1:5 …
    expect(autoLayout({ front: [600, 100], top: [600, 200] }, paper)!.scale).toBe(0.5);
    expect(autoLayout({ front: [2000, 2000] }, paper)!.scale).toBe(0.1);
    // small: enlarged
    expect(autoLayout({ front: [10, 5], top: [10, 5], left: [5, 5], iso: [12, 10] }, paper)!.scale).toBe(10);
  });
  it('fills in a title block', () => {
    const { sheet, sketch } = newSheet('Bracket');
    sheet.views.push({ id: 'v', of: [], dir: 'front', scale: 0.5, at: [0, 0], hidden: false });
    const texts = sheet.texts.map((t) => filled(t, sheet, [sheet], new Date('2026-11-14T12:00:00Z')));
    expect(texts).toContain('Bracket');
    expect(texts).toContain('1:2');
    expect(texts).toContain('1 / 1');
    expect(texts).toContain('2026-11-14');
    expect(sketch.plane).toEqual({ kind: 'sheet', sheet: sheet.id });
  });
});
