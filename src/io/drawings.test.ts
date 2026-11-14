import { describe, expect, it } from 'vitest';
import { pagesPdf, pageSvg, placedLines, type Page } from './drawings';

const page: Page = {
  size: [420, 297],
  lines: [
    ...placedLines({ at: [100, 200], scale: 0.5 }, [
      { hole: false, pts: [[0, 0], [40, 0]], curves: [null], open: true },
      { hole: false, pts: [[0, 0], [40, 20]], curves: [null], open: true, hidden: true },
      { hole: false, pts: [], curves: [], circle: { c: [20, 10], r: 10 } },
    ]),
    { cut: { hole: false, pts: [[0, 0], [10, 0], [10, 10]], curves: [null, { mid: [10 - Math.SQRT1_2 * 10 + 10 - 10, 10 - Math.SQRT1_2 * 10 + 0] }, null] }, pen: 'drawn' },
  ],
  texts: [{ at: [300, 20], text: 'Größe (1:2)', size: 3.5 }],
};

describe('drawing files', () => {
  it('places a view around its middle at its scale; hidden lines first', () => {
    const lines = page.lines.slice(0, 3);
    expect(lines.map((l) => l.pen)).toEqual(['hidden', 'seen', 'seen']);
    // its middle (20, 10 from the circle and the line's box) at (100, 200), half size
    expect(lines[1].cut.pts).toEqual([[90, 195], [110, 195]]);
    expect(lines[2].cut.circle).toEqual({ c: [100, 200], r: 5 });
  });
  it('writes an SVG at true size, y down', () => {
    const svg = pageSvg(page);
    expect(svg).toContain('width="420mm" height="297mm" viewBox="0 0 420 297"');
    expect(svg).toContain('<circle cx="100" cy="97" r="5"/>');
    expect(svg).toContain('stroke-dasharray="3 1.5"');
    expect(svg).toContain('Größe (1:2)');
  });
  it('writes a PDF whose cross reference points at its objects', () => {
    const bytes = pagesPdf([page, page]);
    const text = String.fromCharCode(...bytes);
    expect(text.startsWith('%PDF-1.4')).toBe(true);
    expect(text).toContain('/Count 2');
    expect(text).toContain('(Gr\xf6\xdfe \\(1:2\\)) Tj');
    const start = +text.match(/startxref\n(\d+)/)![1];
    expect(text.slice(start, start + 4)).toBe('xref');
    const offsets = [...text.slice(start).matchAll(/(\d{10}) 00000 n/g)].map((m) => +m[1]);
    offsets.forEach((o, i) => expect(text.slice(o, o + `${i + 1} 0 obj`.length)).toBe(`${i + 1} 0 obj`));
    // a stream's length is its bytes
    const [, len, body] = text.match(/<< \/Length (\d+) >>\nstream\n([\s\S]*?)\nendstream/)!;
    expect(body.length).toBe(+len);
  });
});
