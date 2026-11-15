import { cssFont, FONTS, type Font, type Measure, type TextStyle } from '../doc/text';

/** The fonts a design has besides the built-in ones, and adding one (its id; null: none added); set by the app. */
export const fontSource: { list(): { id: string; name: string }[]; add(): Promise<string | null> } = { list: () => [], add: async () => null };

const ruler = document.createElement('canvas').getContext('2d')!;
/** A text's width (mm) as the browser sets it (measured at 100 px a size, for its fractions). */
export const measureWidth: Measure = (text, look) => {
  ruler.font = cssFont(look, 100);
  return (ruler.measureText(text).width / 100) * look.size;
};

const make = <K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> = {}, ...children: (Node | string)[]): HTMLElementTagNameMap[K] => {
  const el = Object.assign(document.createElement(tag), props);
  el.append(...children);
  return el;
};

/**
 * A text's look as a row of controls (any text: pages, title blocks, sketches later): font, size (mm), colour, bold,
 * italic, alignment, wrapping and its width (mm). `set` gets what changed.
 */
export function textStyleBar(style: TextStyle, set: (patch: Partial<TextStyle>) => void): HTMLElement {
  // the built-in fonts, the design's, and adding one (it is then taken)
  const font = make('select', { title: "Font: Sans, Serif and Mono are PDF's own; added ones are kept in the design and embedded", onchange: async () => {
    if (font.value !== '+') return set({ font: font.value as Font });
    const id = await fontSource.add();
    if (id) set({ font: id });
    else font.value = style.font;
  } });
  const fonts = [...Object.entries(FONTS).map(([id, f]) => ({ id, name: f.name })), ...fontSource.list()];
  font.append(...fonts.map((f) => make('option', { value: f.id, selected: f.id === style.font }, f.name)), make('option', { value: '+' }, 'Add font…'));
  const number = (value: number, title: string, apply: (v: number) => void) => {
    const el = make('input', { value: String(+value.toFixed(2)), title, onchange: () => (+el.value > 0 ? apply(+el.value) : (el.value = String(value))) });
    return el;
  };
  const size = make('label', { className: 'field' }, make('span', {}, 'Size'), number(style.size, 'Font size (mm)', (v) => set({ size: v })));
  const color = make('input', { type: 'color', className: 'color', value: style.color, title: 'Colour', onchange: () => set({ color: color.value }) });
  const toggle = (label: string, on: boolean, title: string, apply: () => void, className: string) => make('button', { textContent: label, title, className: `${className}${on ? ' on' : ''}`, onclick: apply });
  const bold = toggle('B', style.bold, 'Bold', () => set({ bold: !style.bold }), 'bold');
  const italic = toggle('I', style.italic, 'Italic', () => set({ italic: !style.italic }), 'italic');
  const align = make('span', { className: 'segmented' }, ...(['left', 'center', 'right'] as const).map((a) => toggle({ left: '⇤', center: '↔', right: '⇥' }[a], style.align === a, `Align ${a === 'center' ? 'the middle' : a}`, () => set({ align: a }), '')));
  const wrap = toggle('Wrap', style.wrap !== null, style.wrap === null ? 'Click: Wrap its words at a width' : 'Click: One line, not wrapped', () => set({ wrap: style.wrap === null ? 40 : null }), '');
  const width = style.wrap === null ? [] : [make('label', { className: 'field' }, make('span', {}, 'W'), number(style.wrap, 'The width its words wrap at (mm)', (v) => set({ wrap: v })))];
  return make('div', { className: 'row text-style' }, font, size, color, bold, italic, align, wrap, ...width);
}

/**
 * A field for a text's words (any text): Enter or leaving it hands `done` what was typed, Shift + Enter breaks the
 * line, Esc puts back `value` (and leaves it); it grows with its lines; $names complete in it.
 */
export function wordsField(value: string, done: (text: string) => void, className = '') {
  const area = make('textarea', { className, value, spellcheck: false, rows: Math.max(1, value.split('\n').length) });
  area.dataset.complete = ''; // $parameters complete as in value fields
  area.oninput = () => (area.rows = Math.max(1, area.value.split('\n').length));
  area.onkeydown = (e) => {
    e.stopPropagation();
    if (e.key === 'Enter' && !e.shiftKey) e.preventDefault(), area.blur();
    if (e.key === 'Escape') (area.value = value), area.blur();
  };
  area.onblur = () => area.value !== value && done(area.value);
  return area;
}

/**
 * A field over a text for typing it in place (`left`, `top`: its first line's top left on screen, px; `px`: a size in
 * screen pixels; see `wordsField`); `done` gets what it says then (unchanged too), once.
 */
export function editInPlace(left: number, top: number, px: number, look: TextStyle, value: string, done: (text: string) => void) {
  let ended = false;
  const end = (text: string) => (ended ? undefined : ((ended = true), area.remove(), done(text)));
  const area = wordsField(value, end, 'paper-text');
  area.onblur = () => end(area.value);
  Object.assign(area.style, { left: `${left}px`, top: `${top}px`, font: cssFont(look, px), lineHeight: '1.25', color: look.color, textAlign: look.align });
  document.body.append(area);
  area.focus();
  area.select();
}
