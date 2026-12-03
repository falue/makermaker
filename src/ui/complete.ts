import { pressed } from './keys';

/** The parameter names now. */
let paramNames: () => string[] = () => [];
/** A typed calculation's result as shown for the value at `path` (its unit by it); null: none. */
let resultOf: (text: string, path: string) => string | null = () => null;

/** The rest of the first parameter whose start is what `text` ends in (after a `$`, case not mattering), else ''. */
export function restOf(text: string) {
  const typed = /(?:^|[^\w.$])(\$\w*)$/.exec(text)?.[1];
  const name = typed && paramNames().find((n) => n.length > typed.length && n.toLowerCase().startsWith(typed.toLowerCase()));
  return name ? name.slice(typed.length) : '';
}

/** A typed value marked whole by Cmd / Ctrl + A (see `selectTyped`); null: none. */
let marked: string | null = null;

/**
 * Cmd / Ctrl + A on a value typed without a field (`typed`: it now): marks it whole, so the next character typed
 * replaces it (`clear` empties it first) and Backspace clears it. True: the key was used up here.
 */
export function selectTyped(e: KeyboardEvent, typed: string | undefined, clear: () => void, typing = e.key.length === 1 && !e.metaKey && !e.ctrlKey) {
  if (pressed(e, 'selectAll')) return (marked = typed ?? null), true;
  if (marked === null || MODIFIERS.includes(e.key)) return false;
  const was = marked === typed;
  marked = null;
  if (was && pressed(e, 'erase')) return clear(), true;
  if (was && typing) clear();
  return false;
}
const MODIFIERS = ['Shift', 'Alt', 'Control', 'Meta'];
const PAIRS: Record<string, string> = { '(': ')', '[': ']', '{': '}' };
const CLOSING = Object.values(PAIRS);

/**
 * What is typed while drawing or dragging (no field there), as a label shows it: the caret, then what Tab would add;
 * `active`: the value keys go to (only it shows marked, and a calculation's result); `path`: what it is, as a field's
 * (e.g. `.rot` an angle, `.sides` a count; else a length).
 */
export const caret = (typed: string, active = true, path = '') => {
  const result = active ? resultOf(typed, path) : null;
  return `${active && typed === marked ? `\uE000${typed}\uE000` : typed}▏${restOf(typed)}${result ? `\uE001${result}\uE002` : ''}`;
};

/** A label's text as HTML: the caret takes no room (the glyph's is wide), what comes after it in grey, a marked value highlighted. */
export const caretHtml = (text: string) =>
  text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/\uE000(.*?)\uE000/g, '<span class="typed-all">$1</span>')
    .replace(/▏(\w*)/g, '<span class="typed-caret"></span><span class="typed-rest">$1</span>')
    .replace(/\uE001(.*?)\uE002/g, '<span class="typed-rest typed-result">= $1</span>');

/**
 * Parameter names completed in value fields (inputs with `data-complete`): after a `$`, the rest of the first name that
 * starts with what is typed shows in grey after it, Tab writes it out with a space. Typed values without a field get
 * the same from `restOf` and `caret`.
 * A calculation shows its result after that (`preview`: the text as shown for a field's `data-path`, null: none). The field's value holds only
 * what was typed. ( [ { add their closing bracket after the caret (a selection: around it), a closing one typed before
 * the same steps over it, Backspace between an empty pair takes both.
 */
export function installCompletion(names: () => string[], preview: (text: string, path: string) => string | null) {
  paramNames = names;
  resultOf = preview;
  const ghost = Object.assign(document.createElement('div'), { className: 'completion', hidden: true });
  document.body.append(ghost);
  const measure = document.createElement('canvas').getContext('2d')!;
  let field: HTMLInputElement | HTMLTextAreaElement | null = null;
  let rest = '';

  let popped: HTMLElement | null = null;
  const unpop = () => {
    popped?.classList.remove('popped');
    for (const k of ['--pop-width', '--pop-left', '--pop-right']) popped?.style.removeProperty(k);
    popped = null;
  };
  /**
   * A focused field too narrow for its text and what follows (`need` px): it (with its label's frame) widens over its
   * neighbours from its middle while its place in the layout stays, inside its nearest clipping box.
   */
  const pop = (el: HTMLInputElement, need: number) => {
    const extra = need - el.getBoundingClientRect().width;
    if (extra <= 0) return;
    const frame = el.parentElement?.matches('.field, .cell') ? el.parentElement : el;
    const r = frame.getBoundingClientRect();
    let box = frame.parentElement;
    while (box && getComputedStyle(box).overflowX === 'visible') box = box.parentElement;
    const b = box?.getBoundingClientRect() ?? { left: 0, right: innerWidth };
    const width = Math.min(r.width + extra, b.right - b.left - 4);
    const left = Math.max(b.left + 2, Math.min(r.left - (width - r.width) / 2, b.right - 2 - width));
    frame.style.setProperty('--pop-width', `${width}px`);
    frame.style.setProperty('--pop-left', `${left - r.left}px`);
    frame.style.setProperty('--pop-right', `${r.right - left - width}px`);
    frame.classList.add('popped');
    popped = frame;
  };
  const hide = () => {
    rest = '';
    ghost.hidden = true;
  };
  const update = (el: EventTarget | null) => {
    hide();
    if (!(el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) || el.dataset.complete === undefined) return;
    field = el;
    if (popped && popped.contains(el)) unpop();
    const end = el.value.length;
    const atEnd = el.selectionStart === end && el.selectionEnd === end;
    rest = atEnd ? restOf(el.value) : '';
    let result = preview(el.value, el.dataset.path ?? '');
    // right after the typed text, in the field's font
    const css = getComputedStyle(el);
    measure.font = `${css.fontStyle} ${css.fontWeight} ${css.fontSize} ${css.fontFamily}`;
    // a field of several lines: after its last line
    const lines = el.value.split('\n');
    const typed = measure.measureText(lines.at(-1)!).width;
    const down = (lines.length - 1) * (parseFloat(css.lineHeight) || parseFloat(css.fontSize) * 1.25);
    const tail = () => measure.measureText(`${rest}${result ? `  = ${result}` : ''}`).width;
    const pad = parseFloat(css.borderLeftWidth) + parseFloat(css.paddingLeft) + parseFloat(css.paddingRight) + parseFloat(css.borderRightWidth);
    const need = typed + tail() + pad + 4;
    // a field marked `data-grow` widens in place; another one line field pops out while focused
    if (el.dataset.grow !== undefined) el.style.width = `${Math.max(parseFloat(el.dataset.grow) || 0, need)}px`;
    else if (el instanceof HTMLInputElement && el === document.activeElement) pop(el, need);
    if (!rest && !result) return;
    // a result that still does not fit is left out (cut off it would mislead)
    const r = el.getBoundingClientRect();
    const left = r.left + parseFloat(css.borderLeftWidth) + parseFloat(css.paddingLeft) + typed - el.scrollLeft;
    const room = r.right - parseFloat(css.paddingRight) - parseFloat(css.borderRightWidth) - left;
    if (result && tail() > room) result = null;
    if ((!rest && !result) || tail() > room) return;
    ghost.replaceChildren(rest, ...(result ? [Object.assign(document.createElement('span'), { className: 'result', textContent: `  = ${result}` })] : []));
    ghost.hidden = false;
    Object.assign(ghost.style, { left: `${left}px`, top: `${r.top + down}px`, height: `${lines.length > 1 ? r.height / lines.length : r.height}px`, font: measure.font });
  };

  document.addEventListener('input', (e) => update(e.target));
  document.addEventListener('focusin', (e) => update(e.target));
  document.addEventListener('keyup', (e) => e.key.startsWith('Arrow') && update(e.target));
  document.addEventListener('focusout', () => (hide(), unpop()));
  addEventListener('scroll', hide, true);
  const write = (el: HTMLInputElement | HTMLTextAreaElement, text: string, from: number, to: number, caret: [number, number]) => {
    el.setRangeText(text, from, to);
    el.setSelectionRange(...caret);
    el.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText' }));
  };
  document.addEventListener(
    'keydown',
    (e) => {
      const el = e.target;
      if (!(el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) || el.dataset.complete === undefined || e.metaKey || e.ctrlKey || e.altKey) return;
      const [a, b] = [el.selectionStart ?? 0, el.selectionEnd ?? 0];
      // an opening bracket: round a selection; right before a character (not a space or closing bracket) alone
      const next = el.value[a];
      const close = PAIRS[e.key] && (a !== b || !next || /\s/.test(next) || CLOSING.includes(next)) ? PAIRS[e.key] : undefined;
      if (close) write(el, `${e.key}${el.value.slice(a, b)}${close}`, a, b, [a + 1, b + 1]);
      else if (a === b && next && e.key === next && CLOSING.includes(next)) el.setSelectionRange(a + 1, a + 1);
      else if (a === b && a > 0 && e.key === 'Backspace' && PAIRS[el.value[a - 1]] === next) write(el, '', a - 1, a + 1, [a - 1, a - 1]);
      else return;
      e.preventDefault();
      e.stopImmediatePropagation();
    },
    { capture: true },
  );
  document.addEventListener(
    'keydown',
    (e) => {
      const el = field;
      if (e.key !== 'Tab' || e.shiftKey || !rest || !el || e.target !== el) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      el.setRangeText(`${rest} `, el.value.length, el.value.length, 'end'); // a space: ready for what follows
      el.dispatchEvent(new Event('input', { bubbles: true }));
    },
    { capture: true },
  );
}
