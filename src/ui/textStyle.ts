import { cssFont, FONTS, type Font, type Measure, type TextStyle } from '../doc/text';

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
  const font = make('select', { title: 'Font (PDF keeps it without embedding)', onchange: () => set({ font: font.value as Font }) });
  font.append(...(Object.keys(FONTS) as Font[]).map((k) => make('option', { value: k, selected: k === style.font }, FONTS[k].name)));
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
 * A field over a text for typing it in place (`left`, `top`: its box's top left on screen, px; `px`: a size in screen
 * pixels): Enter or leaving it hands `done` what was typed, Esc what it was. $names complete in it.
 */
export function editInPlace(left: number, top: number, px: number, look: TextStyle, value: string, done: (text: string) => void) {
  const input = make('input', { className: 'paper-text', value, spellcheck: false });
  input.dataset.complete = ''; // $parameters complete as in value fields
  Object.assign(input.style, { left: `${left}px`, top: `${top}px`, font: cssFont(look, px), color: look.color, height: `${px * 1.4}px` });
  let ended = false;
  const end = (keep: boolean) => {
    if (ended) return;
    ended = true;
    input.remove();
    done(keep ? input.value : value);
  };
  input.onkeydown = (e) => {
    e.stopPropagation();
    if (e.key === 'Enter') end(true);
    if (e.key === 'Escape') end(false);
  };
  input.onblur = () => end(true);
  document.body.append(input);
  input.focus();
  input.select();
}
