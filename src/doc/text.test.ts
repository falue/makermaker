import { describe, expect, it } from 'vitest';
import { paramLookup } from './resolve';
import { dimLabel, layout, linesBox, PLAIN_TEXT, restyled, roughWidth, withParams } from './text';

// a letter 1 mm wide at size 2: easy widths
const width = (text: string) => text.length;
const style = { ...PLAIN_TEXT, size: 2 };

describe('texts', () => {
  it('writes a dimension\'s own text: {value} the measurement, sums with it and parameters worked out', () => {
    const lookup = paramLookup({ $ply: { e: '18mm', u: 'mm' } });
    expect(dimLabel('{value}', 12.345, 2, lookup)).toBe('12.35');
    expect(dimLabel('about ~{value} (thereabouts)', 30, 2, lookup)).toBe('about ~30 (thereabouts)');
    expect(dimLabel('maybe {value * 1.1 + $ply}', 10, 2, lookup)).toBe('maybe 29');
    expect(dimLabel('{value +}', 10, 2, lookup)).toBe('{value +}');
  });
  it('keeps the top left of a restyled text: bigger, it grows right and down (centred too)', () => {
    const corner = (t: Parameters<typeof restyled>[0]) => {
      const b = linesBox(layout(t.text, t.at, t, roughWidth));
      return [b[0], b[3]].map((v) => +v.toFixed(2));
    };
    for (const align of ['left', 'center', 'right'] as const) {
      const t = { ...PLAIN_TEXT, align, at: [50, 80] as [number, number], text: 'Two\nlines' };
      const big = restyled(t, { size: 7 }, roughWidth);
      expect(big.size).toBe(7);
      expect(corner(big)).toEqual(corner(t));
    }
  });
  it('lays a text out on one line, aligned to where it stands', () => {
    expect(layout('abcd', [10, 20], style, width).map((l) => [l.text, l.at])).toEqual([['abcd', [10, 20]]]);
    expect(layout('abcd', [10, 20], { ...style, align: 'center' }, width)[0].at).toEqual([8, 20]);
    expect(layout('abcd', [10, 20], { ...style, align: 'right' }, width)[0].at).toEqual([6, 20]);
  });
  it('wraps words at its width, a long word alone; lines aligned within the width, 1.25 sizes apart', () => {
    const lines = layout('one two three fourteenletters', [0, 10], { ...style, wrap: 9 }, width);
    expect(lines.map((l) => l.text)).toEqual(['one two', 'three', 'fourteenletters']);
    expect(lines.map((l) => l.at[1])).toEqual([10, 7.5, 5]);
    expect(layout('ab cd', [0, 0], { ...style, wrap: 3, align: 'right' }, width).map((l) => l.at[0])).toEqual([1, 1]);
    expect(linesBox(lines)).toEqual([0, 4.5, 15, 11.6]);
  });
  it('breaks lines where typed, then wraps each', () => {
    const lines = layout('ab\ncd ef gh\n\nij', [0, 0], { ...style, wrap: 5 }, width);
    expect(lines.map((l) => l.text)).toEqual(['ab', 'cd ef', 'gh', '', 'ij']);
    expect(layout('ab\ncd', [0, 0], style, width).map((l) => l.at[1])).toEqual([0, -2.5]);
  });
  it('keeps its look on each line; a rough width without a browser', () => {
    const [line] = layout('x', [0, 0], { ...style, font: 'mono', bold: true, color: '#ff0000' }, roughWidth);
    expect(line).toMatchObject({ font: 'mono', bold: true, color: '#ff0000', width: 1.2 });
  });
  it('fills in parameters: bare and in braces as expressions, in the design units; unknown ones stay', () => {
    const lookup = paramLookup({ $ply: { e: '6', u: 'mm' }, $n: { e: '3', u: 'mm' } });
    expect(withParams('Ply $ply mm, {$ply * 2} total, $nope, {x}', lookup, 'mm')).toBe('Ply 6 mm, 12 total, $nope, {x}');
    // a length shows in the design's units, a plain number as it is
    const lengths = paramLookup({ $ply: { e: '6mm', u: 'mm' } });
    expect(withParams('{$ply}', lengths, 'cm')).toBe('0.6');
    expect(withParams('$n', lookup, 'cm')).toBe('3');
  });
});
