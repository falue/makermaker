import { cssFamily, cssFont, DEFAULT_FONT, defaultFont, fontOf, FONTS, LEADING, OSIFONT, richText, runs, type Measure, type RunLook, type TextStyle } from '../doc/text';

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
 * italic, alignment, wrapping and its width (mm). `set` gets what changed; font, colour, bold, italic and underlined go
 * to the letters selected in its words instead, if any (see `styleSelected`).
 */
export function textStyleBar(style: TextStyle, set: (patch: Partial<TextStyle>) => void, preview: (patch: Partial<TextStyle> | null) => void = () => {}): HTMLElement {
  // the fonts: this computer's page font standing for the default (osifont unless Settings say otherwise), the others,
  // the design's, the web-safe ones (taken from this computer into the design when chosen), and adding any; letters
  // selected in its words: just theirs
  const own = fontSource.list();
  const web = WEB_SAFE.filter((f) => !own.some((o) => o.name === f));
  const fonts = [{ id: OSIFONT, name: 'osifont (ISO 3098)' }, ...Object.entries(FONTS).map(([id, f]) => ({ id, name: f.name })), ...own].map((f) => (f.id === defaultFont.font ? { ...f, id: DEFAULT_FONT } : f));
  const shown = fontOf(style.font) === defaultFont.font ? DEFAULT_FONT : style.font;
  const font = make('select', { title: "Font (selected letters in its words: theirs): the first is this computer's page font (Settings), the default; Sans, Serif and Mono are PDF's own; the others are embedded (osifont comes with makermaker, added ones are kept in the design)", onchange: async () => {
    const id = ['+', ...web.map((f) => `web:${f}`)].includes(font.value) ? await fontSource.add(font.value.startsWith('web:') ? font.value.slice(4) : undefined) : font.value;
    if (!id) return (font.value = shown);
    if (!styleSelected('fontName', id)) set({ font: id });
  } });
  font.append(...fonts.map((f) => make('option', { value: f.id, selected: f.id === shown }, f.name)), make('optgroup', { label: 'Web-safe fonts' }, ...web.map((f) => make('option', { value: `web:${f}` }, f))), make('option', { value: '+' }, 'Add font…'));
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
  const lead = number(style.lineHeight ?? LEADING, 'Line height: its lines this many sizes apart', (v) => set({ lineHeight: v === LEADING ? undefined : v }), 'size', 0.05, (v) => preview(v === null ? null : { lineHeight: v }));
  const label = (text: string, ...els: HTMLElement[]) => make('label', { className: 'field' }, make('span', {}, text), ...els);
  // a colour as a swatch: a click opens the picker, shown at once while picking, kept when it closes
  const swatchOf = (value: string, title: string, key: 'color' | 'border' | 'background') => {
    // the text's colour: of the letters selected in its words, if any
    const own = () => key === 'color' && lettersPicked();
    const input = make('input', { type: 'color', value, title, oninput: () => (el.style.setProperty('--color', input.value), own() || preview({ [key]: input.value })), onchange: () => (preview(null), (key === 'color' && styleSelected('foreColor', input.value)) || set({ [key]: input.value })) });
    const el = make('label', { className: 'swatch', title }, input);
    el.style.setProperty('--color', value);
    return el;
  };
  // pressed, letters selected in its words stay selected
  const button = (html: string, on: boolean, title: string, apply: () => void) => make('button', { innerHTML: html, title, className: on ? 'on' : '', onpointerdown: (e: PointerEvent) => e.preventDefault(), onclick: apply });
  const group = (...buttons: HTMLElement[]) => make('span', { className: 'group' }, ...buttons);
  const lines = (rows: [number, number][]) => `<svg viewBox="0 0 16 16">${rows.map(([x, w], k) => `<rect x="${x}" y="${3 + 3 * k}" width="${w}" height="1.5" rx=".5"/>`).join('')}</svg>`;
  const faces = group(
    button('<b>B</b>', style.bold, 'Bold (letters selected in its words: they)', () => styleSelected('bold') || set({ bold: !style.bold })),
    button('<i>I</i>', style.italic, 'Italic (letters selected in its words: they)', () => styleSelected('italic') || set({ italic: !style.italic })),
    button('<u>U</u>', !!style.underline, 'Underlined (letters selected in its words: they)', () => styleSelected('underline') || set({ underline: !style.underline || undefined })),
  );
  const ALIGN = { left: lines([[2, 12], [2, 8], [2, 12], [2, 6]]), center: lines([[2, 12], [4, 8], [2, 12], [5, 6]]), right: lines([[2, 12], [6, 8], [2, 12], [8, 6]]) };
  const align = group(...(['left', 'center', 'right'] as const).map((a) => button(ALIGN[a], style.align === a, `Align ${a === 'center' ? 'to the middle' : a}`, () => set({ align: a }))));
  // wrapping: on, its width beside it
  const wrapIcon = '<svg viewBox="0 0 16 16"><rect x="2" y="3" width="12" height="1.5" rx=".5"/><path d="M2 8.2h9.5a2.3 2.3 0 0 1 0 4.6H8" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M9.5 10.8 7.5 12.8l2 2" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>';
  const wrap = group(button(wrapIcon, style.wrap !== null, style.wrap === null ? 'Wrap its words at a width' : 'One line, not wrapped', () => set({ wrap: style.wrap === null ? 40 : null })), ...(style.wrap === null ? [] : [number(style.wrap, 'The width its words wrap at (mm)', (v) => set({ wrap: v }), 'width', 1, (v) => preview(v === null ? null : { wrap: v }))]));
  // a border and a background round it, off at first; on: their colour beside
  const framing = (key: 'border' | 'background', icon: string, name: string, first: string) =>
    group(button(icon, !!style[key], style[key] ? `No ${name.toLowerCase()}` : `${name} round it, 3 mm out`, () => set({ [key]: style[key] ? undefined : first })), ...(style[key] ? [swatchOf(style[key]!, `${name} colour`, key)] : []));
  const border = framing('border', '<svg viewBox="0 0 16 16"><rect x="2.5" y="3.5" width="11" height="9" rx="1" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>', 'Border', '#000000');
  const background = framing('background', '<svg viewBox="0 0 16 16"><rect x="2" y="3" width="12" height="10" rx="1.5"/></svg>', 'Background', '#fff3b0');
  const row = (...els: HTMLElement[]) => make('div', { className: 'line' }, ...els);
  return make('div', { className: 'text-style' }, row(font, label('Size', size), label('Line', lead)), row(swatchOf(style.color, 'Text colour', 'color'), faces, align, wrap), row(make('span', { className: 'hint' }, 'Frame'), border, background));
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

/** A CSS colour as #rrggbb; null: transparent. */
const hex = (css: string) => {
  const m = css.match(/[\d.]+/g);
  return !m || (m.length > 3 && +m[3] === 0) ? null : `#${m.slice(0, 3).map((v) => Math.round(+v).toString(16).padStart(2, '0')).join('')}`;
};

/** A text with parts in looks of their own (see `runs`) as HTML: each part a span in its look. */
function richHtml(text: string) {
  const esc = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/\n/g, '<br>');
  const html = runs(text).map(({ text, look }) => {
    const css = [look.font && `font-family:${cssFamily(look.font).replace(/"/g, "'")}`, look.bold !== undefined && `font-weight:${look.bold ? 'bold' : 'normal'}`, look.italic !== undefined && `font-style:${look.italic ? 'italic' : 'normal'}`, look.underline && 'text-decoration:underline', look.color && `color:${look.color}`, look.mark && `background-color:${look.mark}`].filter(Boolean).join(';');
    return css ? `<span${look.font ? ` data-font="${look.font}"` : ''} style="${css}">${esc(text)}</span>` : esc(text);
  });
  // an ending line break shows its empty line only with another after it
  return html.join('') + (text.endsWith('\n') ? '<br>' : '');
}

/** What field `root` (a text in look `base`) says, each part's look as the browser shows it (see `runs`). */
function richOf(root: HTMLElement, base: TextStyle): string {
  const lookOf = (el: Element): RunLook => {
    const cs = getComputedStyle(el);
    const look: RunLook = {};
    const [bold, italic, color] = [+cs.fontWeight >= 600, cs.fontStyle === 'italic', hex(cs.color)];
    let [underline, mark] = [false, null as string | null];
    for (let e: Element | null = el; e; e = e === root ? null : e.parentElement) {
      const es = getComputedStyle(e);
      underline ||= es.textDecorationLine.includes('underline');
      if (e !== root) mark ??= hex(es.backgroundColor);
    }
    if (bold !== base.bold) look.bold = bold;
    if (italic !== base.italic) look.italic = italic;
    if (underline !== !!base.underline) look.underline = underline;
    if (color && color !== base.color.toLowerCase()) look.color = color;
    if (mark) look.mark = mark;
    // its own font: marked on the part that has it (see `styleSelected`)
    const font = el.closest<HTMLElement>('[data-font]');
    if (font && root.contains(font) && font !== root && fontOf(font.dataset.font!) !== fontOf(base.font)) look.font = font.dataset.font;
    return look;
  };
  const parts: { text: string; look: RunLook }[] = [];
  const walk = (n: Node) =>
    n.childNodes.forEach((c) => {
      if (c.nodeType === Node.TEXT_NODE) parts.push({ text: c.textContent ?? '', look: lookOf(c.parentElement!) });
      else if (c.nodeName === 'BR') parts.push({ text: '\n', look: {} });
      else if (c.nodeName === 'DIV' || c.nodeName === 'P') (parts.length && parts.push({ text: '\n', look: {} }), walk(c));
      else walk(c);
    });
  walk(root);
  const text = richText(parts);
  return root.lastChild?.nodeName === 'BR' ? text.replace(/\n$/, '') : text;
}

/** What a rich field offers as typed: the {variables} its text can hold, the $parameters (with their $). */
export type Completions = { variables: () => string[]; params: () => string[] };

/**
 * Completing in rich field `el`: { writes {} and lists the variables, $ the parameters, those starting as typed after
 * it; ↑ ↓ choose, Enter or Tab writes the rest (a variable: past its }), Esc closes; } before a } steps over it.
 * `key`: a key pressed in it, true when used up here.
 */
function completing(el: HTMLElement, from: Completions) {
  const list = make('div', { className: 'rich-complete' });
  let names: string[] = [];
  let at = 0;
  let typed = '';
  const close = () => ((names = []), list.remove());
  /** The text of the caret's line part before it. */
  const before = () => {
    const sel = getSelection();
    const n = sel?.anchorNode;
    return n && n.nodeType === Node.TEXT_NODE && el.contains(n) && sel!.isCollapsed ? (n.textContent ?? '').slice(0, sel!.anchorOffset) : '';
  };
  const after = () => {
    const sel = getSelection();
    const n = sel?.anchorNode;
    return n && n.nodeType === Node.TEXT_NODE && el.contains(n) ? (n.textContent ?? '').slice(sel!.anchorOffset) : '';
  };
  const show = () => {
    const text = before();
    const v = /\{([^{}$]*)$/.exec(text);
    const p = /(\$\w*)$/.exec(text);
    typed = v ? v[1] : p ? p[1] : '';
    const all = v ? from.variables() : p ? from.params() : [];
    names = all.filter((n) => n.toLowerCase().startsWith(typed.toLowerCase()) && n !== typed);
    if (!names.length) return close();
    at = Math.min(at, names.length - 1);
    list.replaceChildren(...names.map((n, k) => make('div', { className: k === at ? 'on' : '', onpointerdown: (e: PointerEvent) => (e.preventDefault(), (at = k), pick()) }, n)));
    const r = getSelection()!.getRangeAt(0).getBoundingClientRect();
    Object.assign(list.style, { left: `${r.left}px`, top: `${r.bottom + 4}px` });
    document.body.append(list);
  };
  const pick = () => {
    const name = names[at];
    document.execCommand('insertText', false, name.slice(typed.length));
    if (name.startsWith('$') === false && after().startsWith('}')) getSelection()?.modify('move', 'forward', 'character');
    close();
  };
  el.addEventListener('input', () => ((at = 0), show()));
  el.addEventListener('blur', close);
  return {
    key(e: KeyboardEvent) {
      // ⌥ allowed: some keyboards type { } $ with it (Swiss, German Mac)
      if (e.metaKey || e.ctrlKey) return false;
      if (e.key === '{') return e.preventDefault(), document.execCommand('insertText', false, '{}'), getSelection()?.modify('move', 'backward', 'character'), (at = 0), show(), true;
      if (e.key === '}' && after().startsWith('}')) return e.preventDefault(), getSelection()?.modify('move', 'forward', 'character'), close(), true;
      if (!names.length) return false;
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') return e.preventDefault(), (at = (at + (e.key === 'ArrowDown' ? 1 : names.length - 1)) % names.length), show(), true;
      if (e.key === 'Enter' || e.key === 'Tab') return e.preventDefault(), pick(), true;
      if (e.key === 'Escape') return e.preventDefault(), close(), true;
      return false;
    },
  };
}

/** Each rich field's way to hand on what it says now (see `richField`). */
const commits = new WeakMap<HTMLElement, () => void>();
/** The rich field whose letters were selected last, and them (none: nothing selected in one). */
let picked: { el: HTMLElement; range: Range } | null = null;
document.addEventListener('selectionchange', () => {
  const sel = getSelection();
  const at = sel?.anchorNode;
  const el = at && (at instanceof Element ? at : at.parentElement)?.closest<HTMLElement>('.rich');
  if (!el) return; // the focus in a list or on a button keeps them
  picked = sel!.rangeCount && !sel!.isCollapsed ? { el, range: sel!.getRangeAt(0).cloneRange() } : null;
});

/** Whether letters are selected in a rich field (see `styleSelected`). */
export const lettersPicked = () => !!picked?.el.isConnected && !picked.range.collapsed;

/**
 * The letters selected last in a rich field (still there) styled by editing command `command` (`arg`; fontName: a font
 * id, marked on its part), what the field says then handed on; false: none selected (the whole text is then meant).
 */
export function styleSelected(command: 'bold' | 'italic' | 'underline' | 'foreColor' | 'fontName', arg?: string): boolean {
  if (!picked?.el.isConnected || picked.range.collapsed) return false;
  const { el, range } = picked;
  el.focus();
  getSelection()?.removeAllRanges();
  getSelection()?.addRange(range);
  document.execCommand('styleWithCSS', false, 'true');
  if (command !== 'fontName') document.execCommand(command, false, arg);
  else {
    // a family no font has, found again and given the font's own
    const mark = `mm-pick-${arg}`;
    document.execCommand('fontName', false, mark);
    for (const part of el.querySelectorAll<HTMLElement>('[style*="mm-pick-"], font[face^="mm-pick-"]')) {
      part.removeAttribute('face');
      Object.assign(part.style, { fontFamily: cssFamily(arg!) });
      part.dataset.font = arg;
    }
  }
  commits.get(el)?.();
  return true;
}

/**
 * An editable field for a text's words with parts in looks of their own, as a word processor (⌘ / Ctrl B, I, U):
 * Enter or leaving it hands `done` what it says, Shift + Enter breaks the line, Esc puts back `value` (and leaves
 * it); pasted: as plain text. Its letters look as `base` says. `complete`: {variables} and $parameters offered as
 * typed (see `completing`).
 */
export function richField(value: string, base: TextStyle, done: (text: string) => void, className = '', complete?: Completions) {
  const el = make('div', { className: `rich ${className}`, contentEditable: 'true', spellcheck: false, innerHTML: richHtml(value) });
  const offer = complete ? completing(el, complete) : null;
  // handed on once per change: by the style bar (see `styleSelected`), or when left
  let now = value;
  commits.set(el, () => {
    const text = richOf(el, base);
    if (text !== now) (now = text), done(text);
  });
  Object.assign(el.style, { fontFamily: cssFamily(base.font), fontWeight: base.bold ? 'bold' : 'normal', fontStyle: base.italic ? 'italic' : 'normal', textDecoration: base.underline ? 'underline' : 'none', color: base.color });
  el.onkeydown = (e) => {
    e.stopPropagation();
    if (offer?.key(e)) return;
    if (e.key === 'Enter') e.preventDefault(), e.shiftKey ? document.execCommand('insertLineBreak') : el.blur();
    if (e.key === 'Escape') (el.innerHTML = richHtml(value)), el.blur();
    const k = (e.metaKey || e.ctrlKey) && !e.altKey && { b: 'bold', i: 'italic', u: 'underline' }[e.key.toLowerCase()];
    if (k) e.preventDefault(), document.execCommand(k);
  };
  el.onpaste = (e) => (e.preventDefault(), document.execCommand('insertText', false, e.clipboardData?.getData('text/plain') ?? ''));
  el.onblur = () => {
    const text = richOf(el, base);
    if (text !== now) (now = text), setTimeout(() => done(text));
  };
  return el;
}

/**
 * A small bar over rich field `field` for its selected letters: bold, italic, underlined, their colour, a highlight
 * behind them and none; the field keeps its focus and selection meanwhile.
 */
function richBar(field: HTMLElement) {
  let kept: Range | null = null;
  const keep = () => {
    const sel = getSelection();
    if (sel?.rangeCount && field.contains(sel.anchorNode)) kept = sel.getRangeAt(0).cloneRange();
  };
  document.addEventListener('selectionchange', keep);
  const run = (command: string, arg?: string) => {
    // back from a colour picker: its letters selected again
    if (kept && !field.contains(getSelection()?.anchorNode ?? null)) field.focus(), getSelection()?.removeAllRanges(), getSelection()?.addRange(kept);
    document.execCommand('styleWithCSS', false, 'true');
    document.execCommand(command, false, arg);
  };
  const button = (html: string, title: string, command: string, arg?: string) => make('button', { innerHTML: html, title, onpointerdown: (e: PointerEvent) => e.preventDefault(), onclick: () => run(command, arg) });
  const colour = (title: string, command: string, first: string) => {
    const input = make('input', { type: 'color', value: first, title, onchange: () => run(command, input.value) });
    const el = make('label', { className: 'swatch', title }, input);
    el.style.setProperty('--color', first);
    input.oninput = () => el.style.setProperty('--color', input.value);
    return el;
  };
  const bar = make('div', { className: 'rich-bar' },
    button('<b>B</b>', 'Bold (⌘ / Ctrl B): the selected letters', 'bold'),
    button('<i>I</i>', 'Italic (⌘ / Ctrl I)', 'italic'),
    button('<u>U</u>', 'Underlined (⌘ / Ctrl U)', 'underline'),
    colour('Colour of the selected letters', 'foreColor', '#d92020'),
    colour('Highlight behind the selected letters', 'hiliteColor', '#fff176'),
    button('<s>H</s>', 'No highlight behind them', 'hiliteColor', 'transparent'),
  );
  return { bar, off: () => (document.removeEventListener('selectionchange', keep), bar.remove()) };
}

/**
 * A field over a text for typing it in place, its letters exactly where the text's are (`x`, `y`: its first line's
 * baseline start on screen, px; `px`: a size in screen pixels; `turn`: degrees counter-clockwise around that point; see
 * `wordsField`), its box outlined; `done` gets what it says then (unchanged too), once. `rich`: parts of it can look
 * otherwise (see `richField`), a bar for that over it; `complete`: what it offers as typed.
 */
export function editInPlace(x: number, y: number, px: number, look: TextStyle, value: string, done: (text: string) => void, turn = 0, rich = false, complete?: Completions) {
  let ended = false;
  let tools: ReturnType<typeof richBar> | null = null;
  const end = (text: string) => (ended ? undefined : ((ended = true), area.remove(), tools?.off(), done(text)));
  const area: HTMLElement = rich ? richField(value, look, () => {}, 'paper-text', complete) : wordsField(value, end, 'paper-text');
  if (rich) {
    tools = richBar(area);
    // leaving it for its bar keeps it open
    area.onblur = (e) => !tools!.bar.contains(e.relatedTarget as Node) && end(richOf(area, look));
    tools.bar.addEventListener('focusout', (e) => !area.contains(e.relatedTarget as Node) && !tools!.bar.contains(e.relatedTarget as Node) && end(richOf(area, look)));
  } else area.onblur = () => end((area as HTMLTextAreaElement).value);
  // where the first baseline lies in its line box, and the box's border and padding
  const lead = look.lineHeight ?? LEADING;
  ruler.font = cssFont(look, px);
  const m = ruler.measureText('Hg');
  const baseline = (lead * px - (m.fontBoundingBoxAscent + m.fontBoundingBoxDescent)) / 2 + m.fontBoundingBoxAscent;
  const [bx, by] = [1 + 2, 1];
  Object.assign(area.style, {
    left: `${x - bx}px`,
    top: `${y - by - baseline}px`,
    font: cssFont(look, px),
    lineHeight: String(lead),
    color: look.color,
    textAlign: look.align,
    ...(rich && look.wrap ? { width: `${(look.wrap * px) / look.size + 2 * bx}px`, whiteSpace: 'pre-wrap' } : {}),
    ...(turn ? { transformOrigin: `${bx}px ${by + baseline}px`, transform: `rotate(${-turn}deg)` } : {}),
  });
  document.body.append(area);
  if (tools) Object.assign(tools.bar.style, { left: `${x - bx}px`, top: `${y - by - baseline - 36}px` }), document.body.append(tools.bar);
  area.focus();
  if (rich) getSelection()?.selectAllChildren(area);
  else (area as HTMLTextAreaElement).select();
}
