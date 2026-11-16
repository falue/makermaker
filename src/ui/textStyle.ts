import { cssFont, FONTS, type Font, type Measure, type TextStyle } from '../doc/text';

/** The fonts a design has besides the built-in ones, and adding one (`family`: that one from this computer, else picked; its id; null: none added); set by the app. */
export const fontSource: { list(): { id: string; name: string }[]; add(family?: string): Promise<string | null> } = { list: () => [], add: async () => null };

/** The classic web-safe fonts, offered in every font list (taken from this computer into the design when chosen). */
export const WEB_SAFE = ['Arial', 'Verdana', 'Tahoma', 'Trebuchet MS', 'Georgia', 'Times New Roman', 'Courier New', 'Palatino', 'Garamond', 'Impact', 'Comic Sans MS', 'Lucida Console'];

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
export function textStyleBar(style: TextStyle, set: (patch: Partial<TextStyle>) => void, preview: (patch: Partial<TextStyle> | null) => void = () => {}): HTMLElement {
  // the built-in fonts, the design's, the web-safe ones (taken from this computer into the design when chosen), and adding any
  const font = make('select', { title: "Font: Sans, Serif and Mono are PDF's own; the others are kept in the design and embedded", onchange: async () => {
    if (!['+', ...WEB_SAFE.map((f) => `web:${f}`)].includes(font.value)) return set({ font: font.value as Font });
    const id = await fontSource.add(font.value.startsWith('web:') ? font.value.slice(4) : undefined);
    if (id) set({ font: id });
    else font.value = style.font;
  } });
  const own = fontSource.list();
  const fonts = [...Object.entries(FONTS).map(([id, f]) => ({ id, name: f.name })), ...own];
  const web = WEB_SAFE.filter((f) => !own.some((o) => o.name === f));
  font.append(...fonts.map((f) => make('option', { value: f.id, selected: f.id === style.font }, f.name)), make('optgroup', { label: 'Web-safe fonts' }, ...web.map((f) => make('option', { value: `web:${f}` }, f))), make('option', { value: '+' }, 'Add font…'));
  /** A number field (typed; Enter keeps it), dragged sideways it scrubs by `step` a pixel (`show` shows it at once), kept when let go. */
  const number = (value: number, title: string, apply: (v: number) => void, className: string, step: number, show: (v: number | null) => void) => {
    const el = make('input', { className, value: String(+value.toFixed(2)), title: `${title} · drag sideways: change it`, spellcheck: false, onchange: () => (+el.value > 0 ? apply(+el.value) : (el.value = String(value))) });
    el.onpointerdown = (e) => {
      if (document.activeElement === el) return; // typing in it: its text is selected as usual
      e.preventDefault();
      const x0 = e.clientX;
      let now = value;
      const move = (m: PointerEvent) => {
        now = Math.max(step, +(value + Math.round((m.clientX - x0) / 2) * step).toFixed(2));
        el.value = String(now);
        show(now);
      };
      const up = (m: PointerEvent) => {
        removeEventListener('pointermove', move);
        removeEventListener('pointerup', up);
        show(null);
        if (Math.abs(m.clientX - x0) < 3) return el.focus(), el.select(); // a click: type it
        if (now !== value) apply(now);
      };
      addEventListener('pointermove', move);
      addEventListener('pointerup', up);
    };
    return el;
  };
  const size = number(style.size, 'Font size (mm)', (v) => set({ size: v }), 'size', 0.1, (v) => preview(v === null ? null : { size: v }));
  // the colour as a swatch: a click opens the picker, shown at once while picking, kept when it closes
  const color = make('input', { type: 'color', value: style.color, title: 'Text colour', oninput: () => (swatch.style.setProperty('--color', color.value), preview({ color: color.value })), onchange: () => (preview(null), set({ color: color.value })) });
  const swatch = make('label', { className: 'swatch', title: 'Text colour' }, color);
  swatch.style.setProperty('--color', style.color);
  const button = (html: string, on: boolean, title: string, apply: () => void) => make('button', { innerHTML: html, title, className: on ? 'on' : '', onclick: apply });
  const group = (...buttons: HTMLElement[]) => make('span', { className: 'group' }, ...buttons);
  const lines = (rows: [number, number][]) => `<svg viewBox="0 0 16 16">${rows.map(([x, w], k) => `<rect x="${x}" y="${3 + 3 * k}" width="${w}" height="1.5" rx=".5"/>`).join('')}</svg>`;
  const faces = group(button('<b>B</b>', style.bold, 'Bold', () => set({ bold: !style.bold })), button('<i>I</i>', style.italic, 'Italic', () => set({ italic: !style.italic })));
  const ALIGN = { left: lines([[2, 12], [2, 8], [2, 12], [2, 6]]), center: lines([[2, 12], [4, 8], [2, 12], [5, 6]]), right: lines([[2, 12], [6, 8], [2, 12], [8, 6]]) };
  const align = group(...(['left', 'center', 'right'] as const).map((a) => button(ALIGN[a], style.align === a, `Align ${a === 'center' ? 'to the middle' : a}`, () => set({ align: a }))));
  // wrapping: on, its width beside it
  const wrapIcon = '<svg viewBox="0 0 16 16"><rect x="2" y="3" width="12" height="1.5" rx=".5"/><path d="M2 8.2h9.5a2.3 2.3 0 0 1 0 4.6H8" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M9.5 10.8 7.5 12.8l2 2" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>';
  const wrap = group(button(wrapIcon, style.wrap !== null, style.wrap === null ? 'Wrap its words at a width' : 'One line, not wrapped', () => set({ wrap: style.wrap === null ? 40 : null })), ...(style.wrap === null ? [] : [number(style.wrap, 'The width its words wrap at (mm)', (v) => set({ wrap: v }), 'width', 1, (v) => preview(v === null ? null : { wrap: v }))]));
  return make('div', { className: 'text-style' }, font, size, swatch, faces, align, wrap);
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
  // left by Tab: kept once the focus is in the next field
  area.onblur = () => area.value !== value && setTimeout(() => done(area.value));
  return area;
}

/**
 * A field over a text for typing it in place, its letters exactly where the text's are (`x`, `y`: its first line's
 * baseline start on screen, px; `px`: a size in screen pixels; `turn`: degrees counter-clockwise around that point; see
 * `wordsField`), its box outlined; `done` gets what it says then (unchanged too), once.
 */
export function editInPlace(x: number, y: number, px: number, look: TextStyle, value: string, done: (text: string) => void, turn = 0) {
  let ended = false;
  const end = (text: string) => (ended ? undefined : ((ended = true), area.remove(), done(text)));
  const area = wordsField(value, end, 'paper-text');
  area.onblur = () => end(area.value);
  // where the first baseline lies in its line box (its line 1.25 sizes high), and the box's border and padding
  ruler.font = cssFont(look, px);
  const m = ruler.measureText('Hg');
  const baseline = (1.25 * px - (m.fontBoundingBoxAscent + m.fontBoundingBoxDescent)) / 2 + m.fontBoundingBoxAscent;
  const [bx, by] = [1 + 2, 1];
  Object.assign(area.style, {
    left: `${x - bx}px`,
    top: `${y - by - baseline}px`,
    font: cssFont(look, px),
    lineHeight: '1.25',
    color: look.color,
    textAlign: look.align,
    ...(turn ? { transformOrigin: `${bx}px ${by + baseline}px`, transform: `rotate(${-turn}deg)` } : {}),
  });
  document.body.append(area);
  area.focus();
  area.select();
}
