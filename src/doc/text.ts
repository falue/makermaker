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
/** osifont (ISO 3098 lettering), shipped with the app: drawn and embedded as a font added to the design is. */
export const OSIFONT = 'osifont';
/** A text's font "default": the one this computer chose for pages (Settings; osifont unless changed), set by the app. */
export const DEFAULT_FONT = 'default';
export const defaultFont = { font: OSIFONT as Font };
/** The font `font` stands for (the default one: this computer's choice). */
export const fontOf = (font: Font): Font => (font === DEFAULT_FONT ? defaultFont.font : font);
/** A font without a bold face (any but the built-in ones) drawn bold: its letters stroked this wide too (sizes). */
export const BOLD_STROKE = 0.06;
/** Whether text in `look` is bold by stroking (see `BOLD_STROKE`). */
export const strokedBold = (look: Pick<Letters, 'font' | 'bold'>) => look.bold && !builtIn(fontOf(look.font));
/** A font's CSS family: a built-in one's look-alikes, another's own (`FontFace` named after its id), Helvetica while it loads. */
export const cssFamily = (font: Font) => {
  const f = fontOf(font);
  return builtIn(f) ? FONTS[f].css : `"mm-${f}", Helvetica, Arial, sans-serif`;
};

/**
 * How a text looks (pages and title blocks now, sketches later): its font, size (mm, the font's size), colour, bold,
 * italic, underlined, how its lines align to where it stands, the width (mm) its words wrap at (null: one line), its
 * lines' distance (sizes apart; left out: `LEADING`), a border's and a background's colour round it (left out: none),
 * `padding` mm out from its letters (left out: `FRAME_GAP`). Parts of its words can look otherwise (see `runs`).
 */
export interface TextStyle {
  font: Font;
  size: number;
  color: string;
  bold: boolean;
  italic: boolean;
  underline?: boolean;
  align: 'left' | 'center' | 'right';
  wrap: number | null;
  lineHeight?: number;
  border?: string;
  background?: string;
  padding?: number;
}

/** A text's look when nothing is set. */
export const PLAIN_TEXT: TextStyle = { font: DEFAULT_FONT, size: 3.5, color: '#000000', bold: false, italic: false, align: 'left', wrap: null };

/** What sets a text's letters and so its width. */
export type Letters = Pick<TextStyle, 'font' | 'size' | 'bold' | 'italic'>;
/** A text's width (mm) in a look. */
export type Measure = (text: string, look: Letters) => number;
/** A width without a browser to measure in: about half the size a letter (Courier 0.6). */
export const roughWidth: Measure = (text, look) => text.length * look.size * (look.font === 'mono' ? 0.6 : 0.52);

/** A look's CSS font at `px` pixels a size. */
export const cssFont = (look: Letters, px: number) => `${look.italic ? 'italic ' : ''}${look.bold ? 'bold ' : ''}${px}px ${cssFamily(look.font)}`;

/**
 * One piece of a text as laid out (a line, or a part of one in a look of its own): its letters, its baseline's left end
 * (mm, y up), its width, its look (`mark`: a highlight's colour behind it); `turn`: degrees counter-clockwise around
 * that end (90: reading upwards).
 */
export type TextLine = Letters & { text: string; at: P2; width: number; color: string; turn?: number; underline?: boolean; mark?: string };

/** Lines lie this many sizes apart (unless a text says otherwise). */
export const LEADING = 1.25;
/** A text's border and background lie this far (paper mm) out from its letters unless it says otherwise (`padding`). */
export const FRAME_GAP = 3;

/** What a part of a text has of its own (see `runs`). */
export type RunLook = { font?: Font; size?: number; bold?: boolean; italic?: boolean; underline?: boolean; color?: string; mark?: string };
const RUN = /<s((?: [fzbiucm]=[^ >]+)*)>([\s\S]*?)<\/s>/g;
const unescaped = (t: string) => t.replace(/&lt;/g, '<');

/**
 * A text's parts: plain ones, and those in `<s …>…</s>` with a look of their own (f: font, z: size mm, b, i, u: 1 or
 * 0, c: colour, m: a highlight's colour); "&lt;" stands for "<".
 */
export function runs(text: string): { text: string; look: RunLook }[] {
  const out: { text: string; look: RunLook }[] = [];
  let at = 0;
  for (const m of text.matchAll(RUN)) {
    if (m.index > at) out.push({ text: unescaped(text.slice(at, m.index)), look: {} });
    const look: RunLook = {};
    for (const [, k, v] of m[1].matchAll(/ ([fzbiucm])=([^ >]+)/g)) {
      if (k === 'f') look.font = v;
      else if (k === 'z') look.size = +v;
      else if (k === 'b') look.bold = v === '1';
      else if (k === 'i') look.italic = v === '1';
      else if (k === 'u') look.underline = v === '1';
      else if (k === 'c') look.color = v;
      else look.mark = v;
    }
    out.push({ text: unescaped(m[2]), look });
    at = m.index + m[0].length;
  }
  if (at < text.length || !out.length) out.push({ text: unescaped(text.slice(at)), look: {} });
  return out;
}

/** Parts (see `runs`) written as a text again, neighbours alike joined. */
export function richText(parts: { text: string; look: RunLook }[]): string {
  const key = (l: RunLook) => [l.font ? ` f=${l.font}` : '', l.size ? ` z=${l.size}` : '', l.bold === undefined ? '' : ` b=${+l.bold}`, l.italic === undefined ? '' : ` i=${+l.italic}`, l.underline === undefined ? '' : ` u=${+l.underline}`, l.color ? ` c=${l.color}` : '', l.mark ? ` m=${l.mark}` : ''].join('');
  const joined = parts.filter((p) => p.text).reduce<{ text: string; key: string }[]>((all, p) => {
    const k = key(p.look);
    const last = all.at(-1);
    if (last && last.key === k) last.text += p.text;
    else all.push({ text: p.text, key: k });
    return all;
  }, []);
  return joined.map(({ text, key }) => (key ? `<s${key}>${text.replace(/</g, '&lt;')}</s>` : text.replace(/</g, '&lt;'))).join('');
}

/** A text's letters alone, its parts' looks left out. */
export const plain = (text: string) => runs(text).map((r) => r.text).join('');

/**
 * `text` laid out from `at` (its first line's baseline; the others below it): a line per line typed, its words wrapped
 * at `style.wrap` (a word longer than that alone on its line), each line aligned to `at` (wrapped: within the wrap
 * width from it); a piece per part in a look of its own (see `runs`).
 */
export function layout(text: string, at: P2, style: TextStyle, measure: Measure): TextLine[] {
  type Bit = { text: string; look: RunLook };
  const letters = (l: RunLook): Letters => ({ font: fontOf(l.font ?? style.font), size: l.size ?? style.size, bold: l.bold ?? style.bold, italic: l.italic ?? style.italic });
  const width = (bits: Bit[]) => bits.reduce((w, b) => w + measure(b.text, letters(b.look)), 0);
  // the lines typed, each as its parts
  const typed: Bit[][] = [[]];
  for (const r of runs(text)) r.text.split('\n').forEach((t, k) => (k && typed.push([]), t && typed.at(-1)!.push({ text: t, look: r.look })));
  // wrapped: by words (a word may have parts in several looks), a space between them as the one typed
  const wrapped = (line: Bit[]): Bit[][] => {
    const words: { bits: Bit[]; space: Bit | null }[] = [];
    let space: Bit | null = null;
    let open = false;
    for (const b of line)
      for (const t of b.text.split(/(\s+)/).filter(Boolean)) {
        if (/^\s/.test(t)) (space = { text: ' ', look: b.look }), (open = false);
        else if (open) words.at(-1)!.bits.push({ text: t, look: b.look });
        else words.push({ bits: [{ text: t, look: b.look }], space }), (open = true), (space = null);
      }
    const rows: Bit[][] = [];
    for (const w of words) {
      const last = rows.at(-1);
      const joined = last ? [...last, ...(w.space ? [w.space] : [{ text: ' ', look: {} }]), ...w.bits] : w.bits;
      if (last && width(joined) > style.wrap!) rows.push([...w.bits]);
      else rows.splice(rows.length - (last ? 1 : 0), 1, joined);
    }
    return rows.length ? rows : [[]];
  };
  const rows = style.wrap ? typed.flatMap(wrapped) : typed;
  const room = style.wrap ?? 0;
  // each line below the one before by its biggest letters (`lineHeight` sizes); the first on `at`
  let y = at[1];
  return rows.flatMap((row, k) => {
    const w = width(row);
    let x = at[0] + (style.align === 'left' ? 0 : style.align === 'center' ? (room - w) / 2 : room - w);
    if (k) y -= (row.length ? Math.max(...row.map((b) => b.look.size ?? style.size)) : style.size) * (style.lineHeight ?? LEADING);
    if (!row.length) return [{ text: '', at: [x, y] as P2, width: 0, ...letters({}), color: style.color }];
    // neighbours alike as one piece
    const same = (a: RunLook, b: RunLook) => JSON.stringify(a) === JSON.stringify(b);
    const pieces = row.reduce<Bit[]>((all, b) => (all.length && same(all.at(-1)!.look, b.look) ? (all.at(-1)!.text += b.text, all) : [...all, { ...b }]), []);
    return pieces.map((b) => {
      const l = letters(b.look);
      const piece: TextLine = { text: b.text, at: [x, y], width: measure(b.text, l), ...l, color: b.look.color ?? style.color };
      if (b.look.underline ?? style.underline) piece.underline = true;
      if (b.look.mark) piece.mark = b.look.mark;
      x += piece.width;
      return piece;
    });
  });
}

/** A piece's corners from `y0` to `y1` sizes over its baseline, turned with it. */
const cornersOf = (l: TextLine, y0: number, y1: number): P2[] => {
  const [c, s] = [Math.cos(((l.turn ?? 0) * Math.PI) / 180), Math.sin(((l.turn ?? 0) * Math.PI) / 180)];
  return [[0, y0 * l.size], [l.width, y0 * l.size], [l.width, y1 * l.size], [0, y1 * l.size]].map(([x, y]) => [l.at[0] + x * c - y * s, l.at[1] + x * s + y * c]);
};

/** Something drawn with a text, behind its letters: an outline (`closed`) or line, filled and / or stroked (`width` mm); `mark`: a highlight, over a background. */
export type Frame = { pts: P2[]; closed: boolean; fill?: string; stroke?: string; width?: number; mark?: boolean };

/** A placed text: its look, where it stands, how high its box is at least (paper mm; left out: as its lines take). */
export type PlacedText = TextStyle & { at: P2; height?: number };

/**
 * Text `t` laid out as `lines`: its box (x0, y0, x1, y1): round its letters, a frame's padding out (with a border or
 * background); wrapped as wide as it wraps (from where it stands); at least `height` high, growing down.
 */
export function textBox(t: PlacedText, lines: TextLine[]): [number, number, number, number] {
  const g = t.border || t.background ? (t.padding ?? FRAME_GAP) : 0;
  const [x0, y0, x1, y1] = linesBox(lines);
  const [l, r] = t.wrap ? [t.at[0], t.at[0] + t.wrap] : [x0, x1];
  return [l - g, Math.min(y0 - g, y1 + g - (t.height ?? 0)), r + g, y1 + g];
}

/**
 * What text `t` laid out as `lines` has drawn with it: its background and border (round its box, see `textBox`), its
 * highlights behind their pieces, its underlines.
 */
export function framesOf(lines: TextLine[], t: PlacedText): Frame[] {
  const shown = lines.filter((l) => l.text);
  if (!shown.length) return [];
  const out: Frame[] = [];
  if (t.border || t.background) {
    const [x0, y0, x1, y1] = textBox(t, shown);
    out.push({ pts: [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], closed: true, ...(t.background ? { fill: t.background } : {}), ...(t.border ? { stroke: t.border, width: 0.35 } : {}) });
  }
  for (const l of shown) if (l.mark) out.push({ pts: cornersOf(l, -0.25, 0.9), closed: true, fill: l.mark, mark: true });
  for (const l of shown) if (l.underline) out.push({ pts: cornersOf(l, -0.12, -0.12).slice(0, 2), closed: false, stroke: l.color, width: l.size * 0.06 });
  return out;
}

/** Lines' box (x0, y0, x1, y1; mm): from below the last baseline to the top of the first line's letters. */
export function linesBox(lines: TextLine[]): [number, number, number, number] {
  if (!lines.length) return [0, 0, 0, 0];
  const pts = lines.flatMap((l) => cornersOf(l, -0.25, 0.8));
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
