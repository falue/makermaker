import { describe, expect, it } from 'vitest';
import { paramLookup } from './resolve';
import { dimLabel, FRAME_GAP, framesOf, layout, linesBox, plain, PLAIN_TEXT, restyled, richText, roughWidth, runs, withParams } from './text';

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
  it('reads and writes parts in looks of their own, "<" kept', () => {
    const text = 'a <s b=1 c=#ff0000>bold red</s> word <s m=#ffff00 u=1>x<y</s>';
    expect(runs('a <s b=1 c=#ff0000>bold</s> <s m=#ffff00 u=1>x&lt;y</s>')).toEqual([
      { text: 'a ', look: {} },
      { text: 'bold', look: { bold: true, color: '#ff0000' } },
      { text: ' ', look: {} },
      { text: 'x<y', look: { underline: true, mark: '#ffff00' } },
    ]);
    expect(richText(runs(richText(runs(text))))).toBe(richText(runs(text)));
    expect(plain('a <s b=1>b</s> c')).toBe('a b c');
    // a part in a font of its own: laid out in it
    expect(runs('<s f=serif i=1>x</s>')[0].look).toEqual({ font: 'serif', italic: true });
    expect(richText([{ text: 'x', look: { font: 'mono' } }])).toBe('<s f=mono>x</s>');
    expect(layout('a<s f=mono>b</s>', [0, 0], style, width).map((l) => l.font)).toEqual(['osifont', 'mono']);
    // a part in a size of its own: its letters that big, its line as far below as its biggest letters take
    const sized = layout('a\n<s z=4>b</s>', [0, 0], style, width);
    expect(sized.map((l) => [l.size, l.at[1]])).toEqual([[2, 0], [4, -5]]);
    expect(richText([{ text: 'a', look: { bold: true } }, { text: 'b', look: { bold: true } }, { text: 'c', look: {} }])).toBe('<s b=1>ab</s>c');
  });
  it('lays out a part in its own look as a piece of its line, after the one before', () => {
    const lines = layout('ab <s b=1>cd</s> e', [0, 0], style, width);
    expect(lines.map((l) => [l.text, l.at[0], l.bold])).toEqual([['ab ', 0, false], ['cd', 3, true], [' e', 5, false]]);
    // wrapped: a word in two looks stays whole
    expect(layout('ab c<s i=1>de</s> f', [0, 0], { ...style, wrap: 4 }, width).map((l) => [l.text, l.at[1]])).toEqual([['ab', 0], ['c', -2.5], ['de', -2.5], ['f', -5]]);
    expect(layout('a\nb', [0, 0], { ...style, lineHeight: 2 }, width).map((l) => l.at[1])).toEqual([0, -4]);
  });
  it('frames a text: border and background 3 mm out, highlights behind their pieces, underlines', () => {
    const lines = layout('ab <s m=#ffff00 u=1>cd</s>', [0, 0], style, width);
    const frames = framesOf(lines, { ...style, at: [0, 0], border: '#000000', background: '#ffffff' });
    const [x0, y0, x1, y1] = linesBox(lines);
    expect(frames[0]).toMatchObject({ closed: true, fill: '#ffffff', stroke: '#000000' });
    expect(frames[0].pts[0]).toEqual([x0 - FRAME_GAP, y0 - FRAME_GAP]);
    expect(frames[0].pts[2]).toEqual([x1 + FRAME_GAP, y1 + FRAME_GAP]);
    expect(frames[1]).toMatchObject({ fill: '#ffff00', mark: true });
    expect(frames[2]).toMatchObject({ closed: false, stroke: '#000000' });
    expect(frames[2].pts.map((p) => p[0])).toEqual([3, 5]);
    expect(framesOf(lines, { ...style, at: [0, 0] })).toHaveLength(2);
    // its own padding; wrapped: as wide as it wraps; at least `height` high, growing down
    expect(framesOf(lines, { ...style, at: [0, 0], border: '#000000', padding: 1, wrap: 20, height: 30 })[0].pts[0]).toEqual([-1, y1 + 1 - 30]);
    expect(framesOf(lines, { ...style, at: [0, 0], border: '#000000', padding: 1, wrap: 20 })[0].pts[1][0]).toBe(21);
  });
});
