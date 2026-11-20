import { closeButton } from './icons';
import { pressed } from './keys';

/**
 * A question in a dialog in the middle of the page (as Settings): `title`, `text`, a button per answer (the last one
 * first in line: Enter takes it). Resolves with the answer's index; Esc, × or a click beside it: null.
 */
export const ask = (title: string, text: string, answers: string[]) => dialog(title, text, answers).then((r) => r?.answer ?? null);

/** A text typed in such a dialog (`value` in its field first, selected): Enter or `answer` gives it; Esc, × or a click beside it: null. */
export const askText = (title: string, text: string, value: string, answer: string) => dialog(title, text, [answer], value).then((r) => r?.value ?? null);

/** As `ask`, with a checkbox above the answers (`check`: its label and whether it starts on); the answer and the box. */
export const askChecked = (title: string, text: string, answers: string[], check: { label: string; on: boolean }) =>
  dialog(title, text, answers, undefined, check).then((r) => r && { answer: r.answer, checked: r.checked });

/** The dialog of `ask` (with `value`: a text field above the answers; `check`: a checkbox); the answer, the field's text and the box. */
function dialog(title: string, text: string, answers: string[], value?: string, check?: { label: string; on: boolean }): Promise<{ answer: number; value: string; checked: boolean } | null> {
  return new Promise((done) => {
    const make = <K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> = {}, ...children: (Node | string)[]) => {
      const el = Object.assign(document.createElement(tag), props);
      el.append(...children);
      return el;
    };
    const field = value === undefined ? null : Object.assign(document.createElement('input'), { value, spellcheck: false });
    const box = check ? Object.assign(document.createElement('input'), { type: 'checkbox', checked: check.on }) : null;
    const end = (answer: number | null) => {
      dialog.remove();
      removeEventListener('keydown', keys, { capture: true });
      done(answer === null ? null : { answer, value: field?.value ?? '', checked: !!box?.checked });
    };
    const keys = (e: KeyboardEvent) => {
      if (!pressed(e, 'confirm') && !pressed(e, 'cancel')) return;
      e.stopImmediatePropagation();
      e.preventDefault();
      end(pressed(e, 'confirm') ? answers.length - 1 : null);
    };
    const buttons = answers.map((label, i) => make('button', { textContent: label, className: i === answers.length - 1 ? 'primary' : '', onclick: () => end(i) }));
    const dialog = make(
      'div',
      { className: 'settings ask', onclick: (e: MouseEvent) => e.target === dialog && end(null) },
      make('div', { className: 'box' }, make('div', { className: 'head' }, make('h2', {}, title), closeButton('Close (Esc)', () => end(null))), make('p', {}, text), ...(field ? [field] : []), ...(box ? [make('label', { className: 'check' }, box, check!.label)] : []), make('div', { className: 'answers' }, ...buttons)),
    );
    addEventListener('keydown', keys, { capture: true });
    document.body.append(dialog);
    if (field) field.focus(), field.select();
    else buttons.at(-1)?.focus();
  });
}
