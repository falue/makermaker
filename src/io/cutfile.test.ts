import { describe, expect, it } from 'vitest';
import { cutFiles, dxfOf, sheetOf, sheetSvg, sketchCuts, svgOf, svgShape, type Cut } from './cutfile';

describe('sketch drawings', () => {
  it('writes a broken line as one line with its dash pattern (SVG) or line type (DXF)', () => {
    const cut: Cut = { hole: false, pts: [[0, 0], [10, 0]], curves: [null, null], open: true, dash: 'dotted' };
    expect(svgShape(cut)).toBe('<path d="M0 0L10 0" stroke-dasharray="0 1" stroke-linecap="round"/>');
    const dxf = dxfOf([cut]).split('\r\n');
    expect(dxf.filter((l, i) => l === 'POLYLINE' || (l === 'DOTTED' && dxf[i - 1] === '  6'))).toEqual(['POLYLINE', 'DOTTED']);
    expect(dxf.some((l, i) => l === 'DOTTED' && dxf[i - 1] === '  2')).toBe(true); // its line type defined
  });
  const shapes = [
    { kind: 'line' as const, pts: [[0, 0], [10, 0], [10, 5]] as [number, number][] },
    { kind: 'circle' as const, x: 20, y: 10, d: 6 },
    { kind: 'rect' as const, x: 0, y: 0, w: 4, h: 2, r: 0, rot: 0 },
    { kind: 'line' as const, pts: [[0, 0], [0, 9]] as [number, number][], construction: true },
  ];

  it('keeps lines open, circles whole, y down, and leaves construction lines out', () => {
    const cuts = sketchCuts(shapes);
    expect(cuts).toHaveLength(3);
    expect(cuts[0]).toMatchObject({ open: true, pts: [[0, -0], [10, -0], [10, -5]] });
    expect(cuts[1].circle).toEqual({ c: [20, -10], r: 3 });
    expect(cuts[2].open).toBeUndefined();
    expect(cuts[2].pts).toHaveLength(4);
  });

  it('writes an open line without closing it', () => {
    const [line] = sketchCuts(shapes);
    expect(svgOf([line])).toMatch(/<path d="M0 0L10 0L10 -5"\/>/);
    const dxf = dxfOf([line]).split('\r\n').map((l) => l.trim());
    const at = dxf.indexOf('POLYLINE');
    expect(dxf[at + dxf.slice(at).indexOf('70') + 1]).toBe('0'); // flag 70: open
    expect(dxf.filter((l) => l === 'VERTEX')).toHaveLength(3);
  });
  it('lays pieces out on one sheet, each named over its top left, 1 pt lines, the names in orange', () => {
    const square = (w: number): Cut[] => [{ hole: false, pts: [[0, 0], [w, 0], [w, w], [0, w]], curves: [null, null, null, null] }];
    const sheet = sheetOf([{ name: 'small', cuts: square(10) }, { name: 'big & tall', cuts: square(30) }]);
    const [cuts, labels] = [sheet.flatMap((p) => p.cuts), sheet.map((p) => p.label)];
    expect(labels.map((l) => l.text)).toEqual(['big & tall', 'small']); // tallest first
    const box = (c: Cut) => [Math.min(...c.pts.map((p) => p[0])), Math.min(...c.pts.map((p) => p[1])), Math.max(...c.pts.map((p) => p[0])), Math.max(...c.pts.map((p) => p[1]))];
    const [a, b] = cuts.map(box);
    expect(a[2] <= b[0] || b[2] <= a[0] || a[3] <= b[1] || b[3] <= a[1]).toBe(true); // apart
    labels.forEach((l, i) => {
      const [x0, y0] = box(cuts[i]);
      expect(l.at[0]).toBeCloseTo(x0, 6); // at its left
      expect(l.at[1]).toBeLessThan(y0); // over its top (y down)
    });
    expect(Math.max(b[0] - a[2], a[0] - b[2], b[1] - a[3], a[1] - b[3])).toBeGreaterThanOrEqual(20 - 1e-9); // 20 mm apart at least
    // each piece a group of its cuts and its name
    const svg = sheetSvg(sheet);
    expect(svg).toContain('stroke-width="0.3528"');
    expect(svg).toMatch(/<g id="big_tall">\s*<g fill="none" stroke="#ff0000"[^>]*>\s*<path[^>]*\/>\s*<\/g>\s*<text[^>]*fill="#ff8000">big &amp; tall<\/text>\s*<\/g>/);
    expect(svg.match(/<g id=/g)).toHaveLength(2);
    expect(dxfOf(cuts, labels)).toMatch(/\r\nTEXT\r\n  8\r\nLABEL\r\n 62\r\n30\r\n/);
    // tiny pieces with long names: the names do not run into each other
    const named = sheetOf([{ name: 'a long name for a tiny piece', cuts: square(2) }, { name: 'another long name', cuts: square(2) }]);
    const ends = named.map((p) => [p.label.at[0], p.label.at[0] + p.label.text.length * p.label.size * 0.6]).sort((x, y) => x[0] - y[0]);
    expect(ends[1][0] >= ends[0][1] || named[0].label.at[1] !== named[1].label.at[1]).toBe(true);
  });
  it('draws key lines orange (not lasered), cuts by their sheet: 1 mm cyan, 3 mm blue, 8 mm red, others magenta, none red', () => {
    const line = (y: number, more: Partial<Cut> = {}): Cut => ({ hole: false, pts: [[0, y], [10, y]], curves: [null, null], open: true, ...more });
    const cuts = [line(0, { key: true }), line(1, { thick: 1 }), line(2, { thick: 3.02 }), line(3, { thick: 8 }), line(4, { thick: 2.5 }), line(5), line(6, { mark: true, thick: 3 })];
    const svg = svgOf(cuts);
    const colour = (y: number) => svg.match(new RegExp(`stroke="(#[0-9a-f]+)"[^<]*>(?:\\s*<path[^>]*/>)*?\\s*<path d="M0 ${y}L`))![1];
    expect([0, 1, 2, 3, 4, 5, 6].map(colour)).toEqual(['#ff8000', '#00ffff', '#0000ff', '#ff0000', '#ff00ff', '#ff0000', '#00ff00']);
    const dxf = dxfOf(cuts).split('\r\n').map((l) => l.trim());
    const polylines = dxf.flatMap((v, i) => (v === 'POLYLINE' ? [[dxf[i + 2], dxf[i + 4]]] : []));
    expect(polylines).toEqual([['KEY', '30'], ['CUT_1MM', '4'], ['CUT_3MM', '5'], ['CUT_8MM', '1'], ['CUT_2_5MM', '6'], ['CUT', '1'], ['MARK', '3']]);
  });
  it('writes a whole R12 file as strict readers want it: version, tables of its layers, CRLF, letters outside ASCII escaped', () => {
    const line = (y: number): Cut => ({ hole: false, pts: [[0, y], [10, y]], curves: [null, null], open: true });
    const text = dxfOf([{ ...line(0), mark: true }, line(5)], [{ at: [0, 0], text: 'Größe', size: 3 }]);
    expect(text.startsWith('  0\r\nSECTION\r\n  2\r\nHEADER\r\n  9\r\n$ACADVER\r\n  1\r\nAC1009\r\n')).toBe(true);
    const dxf = text.split('\r\n').map((l) => l.trim());
    const layers = dxf.flatMap((v, i) => (v === 'LAYER' && dxf[i - 1] === '0' ? [dxf[i + 2]] : []));
    expect(layers).toEqual(['0', 'LABEL', 'MARK', 'CUT']);
    expect(dxf).toContain('Gr\\U+00F6\\U+00DFe');
    expect(text.endsWith('  0\r\nEOF\r\n')).toBe(true);
    expect(text).not.toMatch(/[^\r]\n/);
  });
  it('writes pieces on one sheet, or each a file of its own, named after it', () => {
    const square = (x: number): Cut => ({ hole: false, pts: [[x, 0], [x + 10, 0], [x + 10, 10], [x, 10]], curves: [null, null, null, null] });
    const pieces = [{ name: 'Lid 1', cuts: [square(0)] }, { name: 'Lid 1', cuts: [square(0)] }, { name: 'Key', cuts: [square(0)] }];
    expect(cutFiles(pieces, 'svg').map((f) => f.name)).toEqual(['sheet']);
    const apart = cutFiles(pieces, 'dxf', true);
    expect(apart.map((f) => f.name)).toEqual(['Lid_1', 'Lid_1_2', 'Key']);
    expect(apart.every((f) => f.text.includes('POLYLINE'))).toBe(true);
  });
});

