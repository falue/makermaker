import { evalQuantity, fmt, UNITS, type Lookup } from './expr';
import type { Unit } from './types';

type P2 = [number, number];

/**
 * The fonts every text can have: PDF's own (Helvetica, Times, Courier: nothing to embed; by regular, bold, italic, both),
 * and their look-alikes on screen (same letter widths). Fonts added to a design (`Doc.fonts`) go by their id.
 */
export const FONTS = {
  sans: { name: 'Sans', css: 'Helvetica, Arial, sans-serif', pdf: ['Helvetica', 'Helvetica-Bold', 'Helvetica-Oblique', 'Helvetica-BoldOblique'] },
  serif: { name: 'Serif', css: '"Times New Roman", Times, serif', pdf: ['Times-Roman', 'Times-Bold', 'Times-Italic', 'Times-BoldItalic'] },
  mono: { name: 'Mono', css: '"Courier New", Courier, monospace', pdf: ['Courier', 'Courier-Bold', 'Courier-Oblique', 'Courier-BoldOblique'] },
} as const;
/** A built-in font (see `FONTS`) or the id of one added to the design. */
export type Font = string;
/** Whether `font` is built in (else added to the design). */
export const builtIn = (font: Font): font is keyof typeof FONTS => font in FONTS;
/** A font's CSS family: a built-in one's look-alikes, an added one's own (`FontFace` named after its id), Helvetica while it loads. */
export const cssFamily = (font: Font) => (builtIn(font) ? FONTS[font].css : `"mm-${font}", Helvetica, Arial, sans-serif`);

/**
 * How a text looks (pages and title blocks now, sketches later): its font, size (mm, the font's size), colour, bold,
 * italic, how its lines align to where it stands, and the width (mm) its words wrap at (null: one line).
 */
export interface TextStyle {
  font: Font;
  size: number;
  color: string;
  bold: boolean;
  italic: boolean;
  align: 'left' | 'center' | 'right';
  wrap: number | null;
}

/** A text's look when nothing is set. */
export const PLAIN_TEXT: TextStyle = { font: 'sans', size: 3.5, color: '#000000', bold: false, italic: false, align: 'left', wrap: null };

/** What sets a text's letters and so its width. */
export type Letters = Pick<TextStyle, 'font' | 'size' | 'bold' | 'italic'>;
/** A text's width (mm) in a look. */
export type Measure = (text: string, look: Letters) => number;
/** A width without a browser to measure in: about half the size a letter (Courier 0.6). */
export const roughWidth: Measure = (text, look) => text.length * look.size * (look.font === 'mono' ? 0.6 : 0.52);

/** A look's CSS font at `px` pixels a size. */
export const cssFont = (look: Letters, px: number) => `${look.italic ? 'italic ' : ''}${look.bold ? 'bold ' : ''}${px}px ${cssFamily(look.font)}`;

/** One line of a text as laid out: its letters, its baseline's left end (mm, y up), its width, its look; `turn`: degrees counter-clockwise around that end (90: reading upwards). */
export type TextLine = Letters & { text: string; at: P2; width: number; color: string; turn?: number };

/** Lines lie this many sizes apart. */
const LEADING = 1.25;

/**
 * `text` laid out from `at` (its first line's baseline; the others below it): a line per line typed, its words wrapped
 * at `style.wrap` (a word longer than that alone on its line), each line aligned to `at` (wrapped: within the wrap
 * width from it).
 */
export function layout(text: string, at: P2, style: TextStyle, measure: Measure): TextLine[] {
  const wrapped = (typed: string) =>
    typed.split(/\s+/).filter(Boolean).reduce<string[]>((rows, word) => {
      const last = rows.at(-1);
      const joined = last ? `${last} ${word}` : word;
      return last && measure(joined, style) > style.wrap! ? [...rows, word] : [...rows.slice(0, -1), joined];
    }, []);
  const rows = text.split('\n').flatMap((typed) => (style.wrap ? wrapped(typed) : [typed]).concat(style.wrap && !typed.trim() ? [''] : []));
  const room = style.wrap ?? 0;
  return rows.map((row, k) => {
    const width = measure(row, style);
    const dx = style.align === 'left' ? 0 : style.align === 'center' ? (room - width) / 2 : room - width;
    const { font, size, bold, italic, color } = style;
    return { text: row, at: [at[0] + dx, at[1] - k * style.size * LEADING], width, font, size, bold, italic, color };
  });
}

/** Lines' box (x0, y0, x1, y1; mm): from below the last baseline to the top of the first line's letters. */
export function linesBox(lines: TextLine[]): [number, number, number, number] {
  if (!lines.length) return [0, 0, 0, 0];
  // each line's corners, turned around its baseline's left end
  const pts = lines.flatMap((l) => {
    const [c, s] = [Math.cos(((l.turn ?? 0) * Math.PI) / 180), Math.sin(((l.turn ?? 0) * Math.PI) / 180)];
    return [[0, -l.size * 0.25], [l.width, -l.size * 0.25], [0, l.size * 0.8], [l.width, l.size * 0.8]].map(([x, y]) => [l.at[0] + x * c - y * s, l.at[1] + x * s + y * c]);
  });
  const [xs, ys] = [pts.map((p) => p[0]), pts.map((p) => p[1])];
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
}

/** Text `t` in look `patch`, its top left kept where it was (bigger: it grows right and down). */
export function restyled<T extends TextStyle & { at: P2; text: string }>(t: T, patch: Partial<TextStyle>, measure: Measure): T {
  const next = { ...t, ...patch };
  const [a, b] = [linesBox(layout(t.text, t.at, t, measure)), linesBox(layout(next.text, t.at, next, measure))];
  return { ...next, at: [+(t.at[0] + a[0] - b[0]).toFixed(2), +(t.at[1] + a[3] - b[3]).toFixed(2)] };
}

/**
 * A dimension's own text `template` with its measurement `v` (mm) in: each {…} holding `value` evaluated with it put in
 * (`places` decimals at most: "{value}", "~{value}", "{value * 1.1 + $ply}"), then parameters as in `withParams`;
 * a wrong one stays as typed.
 */
export function dimLabel(template: string, v: number, places: number, lookup: Lookup): string {
  const filled = template.replace(/\{([^{}]*\bvalue\b[^{}]*)\}/g, (all, e: string) => {
    try {
      return String(+evalQuantity({ e: e.replace(/\bvalue\b/g, `(${v}mm)`), u: 'mm' }, lookup).v.toFixed(places));
    } catch {
      return all;
    }
  });
  return withParams(filled, lookup, 'mm');
}

/**
 * `text` with parameters filled in: `{…}` holding a $name evaluated as an expression (`{$ply * 2}`), a bare $name its
 * value; in `units`, no unit written. Unknown or wrong ones stay as typed.
 */
export function withParams(text: string, lookup: Lookup, units: Unit): string {
  const value = (e: string) => {
    try {
      const q = evalQuantity({ e, u: units }, lookup);
      return fmt(q.v / UNITS[units] ** q.dim);
    } catch {
      return null;
    }
  };
  return text.replace(/\{([^{}]*\$[^{}]*)\}/g, (all, e: string) => value(e) ?? all).replace(/\$[A-Za-z_]\w*/g, (name) => value(name) ?? name);
}
