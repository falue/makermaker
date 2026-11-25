import { closeButton } from './icons';
import { pressed } from './keys';

/**
 * A question in a dialog in the middle of the page (as Settings): `title`, `text`, a button per answer (the last one
 * first in line: Enter takes it). Resolves with the answer's index; Esc, × or a click beside it: null.
 */
export const ask = (title: string, text: string, answers: string[]) => dialog(title, text, answers).then((r) => r?.answer ?? null);

/** A text typed in such a dialog (`value` in its field first, selected): Enter or `answer` gives it; Esc, × or a click beside it: null. */
export const askText = (title: string, text: string, value: string, answer: string) => dialog(title, text, [answer], value).then((r) => r?.value ?? null);

/** The dialog of `ask` (with `value`: a text field above the answers); the answer and the field's text. */
function dialog(title: string, text: string, answers: string[], value?: string): Promise<{ answer: number; value: string } | null> {
  return new Promise((done) => {
    const make = <K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> = {}, ...children: (Node | string)[]) => {
      const el = Object.assign(document.createElement(tag), props);
      el.append(...children);
      return el;
    };
    const field = value === undefined ? null : Object.assign(document.createElement('input'), { value, spellcheck: false });
    const end = (answer: number | null) => {
      dialog.remove();
      removeEventListener('keydown', keys, { capture: true });
      done(answer === null ? null : { answer, value: field?.value ?? '' });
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
      make('div', { className: 'box' }, make('div', { className: 'head' }, make('h2', {}, title), closeButton('Close ({cancel})', () => end(null))), make('p', {}, text), ...(field ? [field] : []), make('div', { className: 'answers' }, ...buttons)),
    );
    addEventListener('keydown', keys, { capture: true });
    document.body.append(dialog);
    if (field) field.focus(), field.select();
    else buttons.at(-1)?.focus();
  });
}
