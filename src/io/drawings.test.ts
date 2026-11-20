import { describe, expect, it } from 'vitest';
import { hatchLines, hatchStyles, insideBox, insideCircle, pageDxf, pagesPdf, pageSvg, placedView, strokes, winAnsi, type Page } from './drawings';
import { readFileSync } from 'node:fs';

/** A TrueType font that comes with the packages: Monaco's icons (letters in the private use area). */
const ICONS_TTF = new Uint8Array(readFileSync('node_modules/monaco-editor/esm/vs/base/browser/ui/codicons/codicon/codicon.ttf'));

const page: Page = {
  size: [420, 297],
  lines: [
    ...placedView({ at: [100, 200], scale: 0.5 }, {
      lines: [
        { hole: false, pts: [[0, 0], [40, 0]], curves: [null], open: true },
        { hole: false, pts: [[0, 0], [40, 20]], curves: [null], open: true, hidden: true },
        { hole: false, pts: [], curves: [], circle: { c: [20, 10], r: 10 } },
      ],
      hatch: [],
      holes: [],
      corners: [],
    }),
    { cut: { hole: false, pts: [[0, 0], [10, 0], [10, 10]], curves: [null, { mid: [10 - Math.SQRT1_2 * 10 + 10 - 10, 10 - Math.SQRT1_2 * 10 + 0] }, null] }, pen: 'drawn' },
  ],
  texts: [{ at: [300, 20], text: 'Größe (1:2)', size: 3.5, width: 20, font: 'sans', bold: false, italic: false, color: '#000000' }],
  images: [],
};

describe('drawing files', () => {
  it('keeps a line lying on the edge of a crop, the crop rounded to 3 decimals (bug report 2026-11-20)', () => {
    const up = { cut: { hole: false, pts: [[42.34712, 0], [42.34712, 10]] as [number, number][], curves: [null], open: true }, pen: 'seen' as const };
    expect(insideBox([up], [-42.347, -5, 42.347, 20])).toHaveLength(1);
    expect(insideBox([up], [-42.347, -5, 42.3, 20])).toHaveLength(0);
  });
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
  it('hatches triangles at 45°, one line across where they meet', () => {
    // a 10 × 10 square as two triangles, 2 apart: lines up and to the right, each whole across the square
    const lines = hatchLines([0, 0, 10, 0, 10, 10, 0, 0, 10, 10, 0, 10], 2);
    expect(lines.length).toBe(Math.floor((10 * Math.SQRT1_2) / 2) * 2 + 1);
    for (const [a, b] of lines) {
      expect(b[0] - a[0]).toBeCloseTo(b[1] - a[1], 9);
      expect([...a, ...b].every((c) => c > -1e-9 && c < 10 + 1e-9)).toBe(true);
    }
    // the diagonal: corner to corner in one piece
    expect(lines.some(([a, b]) => Math.hypot(a[0], a[1]) < 1e-9 && Math.hypot(b[0] - 10, b[1] - 10) < 1e-9)).toBe(true);
  });
  it('hatches touching parts differently: 135° next to 45°, then both closer; apart ones alike', () => {
    const square = (x: number, y: number) => [x, y, x + 10, y, x + 10, y + 10, x, y, x + 10, y + 10, x, y + 10];
    const styles = hatchStyles([square(0, 0), square(10, 0), square(5, 10), square(50, 50)]);
    expect(styles).toEqual([{ flip: false, gap: 1 }, { flip: true, gap: 1 }, { flip: false, gap: 0.5 }, { flip: false, gap: 1 }]);
    const lines = hatchLines(square(0, 0), 2, true);
    expect(lines.every(([a, b]) => Math.abs(b[0] - a[0] + (b[1] - a[1])) < 1e-9)).toBe(true); // 135°: x falls as y rises
    expect(lines.length).toBe(hatchLines(square(0, 0), 2).length);
  });
  it('writes a DXF y up, each pen a layer, the texts as text', () => {
    const dxf = pageDxf(page).split('\r\n').map((l) => l.trim());
    const layers = dxf.flatMap((l, k) => (l === '8' ? [dxf[k + 1]] : []));
    expect(new Set(layers)).toEqual(new Set(['HIDDEN', 'SEEN', 'DRAWN', 'LABEL']));
    // the circle at (100, 200), y as on the page
    const c = dxf.indexOf('CIRCLE');
    expect(dxf.slice(c, c + 14)).toEqual(expect.arrayContaining(['10', '100', '20', '200', '40', '5']));
    expect(dxf).toContain('Gr\\U+00F6\\U+00DFe (1:2)');
  });
  it('writes WinAnsi letters in the built-in fonts (€ and quotes too), the others in a font embedded by glyph', () => {
    expect(['A', 'ö', '€', '“', '–', 'Ж', '中'].map(winAnsi)).toEqual([65, 0xf6, 0x80, 0x93, 0x96, undefined, undefined]);
    const line = (text: string, font = 'sans') => ({ ...page.texts[0], text, font });
    const font = { name: 'Icons', data: ICONS_TTF, format: 'truetype' as const };
    const pdf = (texts: Page['texts'], fallback?: typeof font) => String.fromCharCode(...pagesPdf([{ ...page, texts }], new Map(), new Map([['own', font]]), fallback));
    // built in: € as its WinAnsi byte; no font embedded
    const plain = pdf([line('5 €')]);
    expect(plain).toContain('(5 \x80) Tj');
    expect(plain).not.toContain('/Type0');
    // the design's font: Type0, Identity-H, glyph ids, a ToUnicode map
    const own = pdf([line('\uea60\uea61', 'own')]);
    expect(own).toMatch(/\/Subtype \/Type0 \/BaseFont \/Icons \/Encoding \/Identity-H/);
    expect(own).toContain('/CIDFontType2');
    expect(own).toContain('<02830127> Tj');
    expect(own).toContain('/W [295 [1000] 643 [1000]]');
    // a built-in line with letters it lacks: in the fallback when there is one, else ?
    expect(pdf([line('Ж\uea62')], font)).toContain('<000000ae> Tj'); // Ж: the font has none (glyph 0)
    expect(pdf([line('Ж')])).toContain('(?) Tj');
  });
  it('writes texts in their font, face and colour', () => {
    const styled: Page = { ...page, texts: [{ ...page.texts[0], font: 'serif', bold: true, italic: true, color: '#ff0000' }] };
    const text = String.fromCharCode(...pagesPdf([styled]));
    expect(text).toContain('/BaseFont /Times-BoldItalic');
    expect(text).toMatch(/1 0 0 rg BT \/F\d+ 3.5 Tf/);
    expect(pageSvg(styled)).toContain('font-weight="bold" font-style="italic" fill="#ff0000"');
  });
  it('keeps of lines what lies inside a detail view\'s circle', () => {
    const line = (pts: [number, number][]) => ({ cut: { hole: false, pts, curves: pts.slice(1).map(() => null), open: true }, pen: 'seen' as const });
    const kept = insideCircle([line([[-10, 0], [10, 0]]), line([[20, 20], [30, 30]])], [0, 0], 5);
    expect(kept.map((k) => k.cut.pts.map((p) => p.map((v) => +v.toFixed(6) + 0)))).toEqual([[[-5, 0], [5, 0]]]);
  });
  it('draws a line in its own look: width, colour, dots', () => {
    const own: Page = { ...page, texts: [], lines: [{ cut: { hole: false, pts: [[0, 0], [10, 0]], curves: [null], open: true }, pen: 'drawn', look: { width: 1, color: '#d02020', dash: 'dotted' } }] };
    expect(pageSvg(own)).toContain('stroke="#d02020" stroke-width="1" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="0 2.5"');
    expect(String.fromCharCode(...pagesPdf([own]))).toContain('0.8157 0.1255 0.1255 RG 1 w\n[0 2.5] 0 d');
  });
  it('writes turned texts turned around their baseline start (a vertical dimension value)', () => {
    const turned: Page = { ...page, texts: [{ ...page.texts[0], text: '52', turn: 90 }] };
    expect(String.fromCharCode(...pagesPdf([turned]))).toContain('0 1 -1 0 300 20 Tm (52) Tj');
    expect(pageSvg(turned)).toMatch(/<text x="300" y="(\d+)" [^>]* transform="rotate\(-90 300 \1\)">52</);
    expect(pageDxf(turned).split('\r\n').map((l) => l.trim()).join(' ')).toContain('1 52 50 90');
  });
  it('embeds a font of the design once; bold drawn by stroking, italic slanted', () => {
    const din = { ...page.texts[0], font: 'din1', bold: true, italic: true };
    const font = { name: 'DIN Regular', data: ICONS_TTF, format: 'truetype' as const };
    const text = String.fromCharCode(...pagesPdf([{ ...page, texts: [din, { ...din, bold: false }] }], new Map(), new Map([['din1', font]])));
    expect(text.match(/\/FontFile2/g)).toHaveLength(1);
    expect(text).toContain('/BaseFont /DINRegular');
    expect(text).toMatch(/2 Tr [\d.]+ w BT/);
    expect(text).toContain('1 0 0.21 1 300 20 Tm');
  });
  it('puts pictures into the PDF once each, see-through ones with a soft mask, and into the SVG', () => {
    const logo = 'data:image/png;base64,AAAA';
    const withLogo: Page = { ...page, images: [{ at: [10, 10], size: [20, 10], src: logo }, { at: [50, 10], size: [20, 10], src: logo }] };
    const px = { w: 2, h: 1, rgb: new Uint8Array(6), alpha: new Uint8Array([255, 0]) };
    const text = String.fromCharCode(...pagesPdf([withLogo, withLogo], new Map([[logo, px]])));
    expect(text.match(/\/Subtype \/Image/g)).toHaveLength(2); // the colours and their mask, once
    expect(text).toContain('/SMask');
    expect(text.match(/ cm \/Im\d+ Do Q/g)).toHaveLength(4);
    expect(pageSvg(withLogo)).toContain(`<image x="10" y="277" width="20" height="10" preserveAspectRatio="none" xlink:href="${logo}"/>`);
  });
  it('draws dash-dot with the dashed line\'s dash and the dotted line\'s dot and spacing', () => {
    const line = (dash: 'dashed' | 'dotted' | 'dashdot') => ({ cut: { hole: false, pts: [[0, 0], [9, 0]] as [number, number][], curves: [null], open: true }, pen: 'drawn' as const, look: { width: 0.7, color: '#000000', dash } });
    const [dashed, dotted, dashdot] = strokes({ ...page, lines: [line('dashed'), line('dotted'), line('dashdot')] }).map((x) => x.dash!);
    expect(dashdot).toEqual([dashed[0], dotted[1], 0, dotted[1]]);
  });
  it('writes well-formed attributes: a font family with quotes escaped, an embedded font by its name too', () => {
    const serif: Page = { ...page, texts: [{ text: 'a', at: [10, 10], width: 2, font: 'serif', size: 3.5, bold: false, italic: false, color: '#000000' }, { text: 'b', at: [10, 20], width: 2, font: 'osifont', size: 3.5, bold: false, italic: false, color: '#000000' }] };
    const svg = pageSvg(serif, new Map([['osifont', { name: 'osifont', data: 'AA==', format: 'truetype' as const }]]));
    expect(svg).toContain('font-family="&quot;Times New Roman&quot;, Times, serif"');
    expect(svg).toContain(`font-family="'mm-osifont', 'osifont', Helvetica, Arial, sans-serif"`);
    // every tag's attributes whole (none closed early by a quote inside it)
    for (const tag of svg.match(/<[a-z]+ [^>]*>/g)!) expect(tag).toMatch(/^<[a-z]+( [\w:-]+="[^"]*")*\s*\/?>$/);
  });
  it('draws what goes with texts over the lines, under the texts: a framed background, an underline', () => {
    const framed: Page = { ...page, frames: [{ pts: [[0, 0], [10, 0], [10, 5], [0, 5]], closed: true, fill: '#fff3b0', stroke: '#000000', width: 0.35 }, { pts: [[1, 1], [4, 1]], closed: false, stroke: '#ff0000', width: 0.2 }] };
    const svg = pageSvg(framed);
    expect(svg).toContain('<polygon points="0,297 10,297 10,292 0,292" fill="#fff3b0" stroke="#000000" stroke-width="0.35"/>');
    expect(svg).toContain('<polyline points="1,296 4,296" fill="none" stroke="#ff0000" stroke-width="0.2"/>');
    expect(svg.indexOf('<polygon')).toBeLessThan(svg.indexOf('<text'));
    const pdf = String.fromCharCode(...pagesPdf([framed]));
    expect(pdf).toContain('1 0.9529 0.6902 rg 0 0 0 RG 0.35 w [] 0 d 0 0 m 10 0 l 10 5 l 0 5 l h B');
    expect(pdf).toContain('1 0 0 RG 0.2 w [] 0 d 1 1 m 4 1 l S');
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
