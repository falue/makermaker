import { comboOf, comboText, KEYS, pressed, type Action } from './keys';

/** One thing that happened, for a bug report: when (ms since the page opened), what kind, what. */
export type Activity = { at: number; kind: 'click' | 'key' | 'field' | 'tool' | 'note' | 'error' | 'step' | 'select'; text: string };

/** The last `MOST` things that happened, oldest first. */
const MOST = 200;
const log: Activity[] = [];

/** Notes one thing that happened (the same text twice in a row: once). */
export function noteActivity(kind: Activity['kind'], text: string) {
  if (!text || (log.at(-1)?.kind === kind && log.at(-1)?.text === text)) return;
  log.push({ at: Math.round(performance.now()), kind, text: text.slice(0, 300) });
  if (log.length > MOST) log.shift();
}

/** The last `n` things that happened, oldest first. */
export const recentActivity = (n = 50) => log.slice(-n);

/** What a clicked element is called: its button's label or tooltip, a list row's name. */
function nameOf(el: Element) {
  const target = el.closest('button, [role="button"], a, label, .row, li, summary') ?? el;
  const text = (target.getAttribute('aria-label') || target.textContent || '').replace(/\s+/g, ' ').trim();
  const title = (target.getAttribute('title') ?? target.getAttribute('data-tip'))?.split('\n')[0]; // the tooltips keep it in data-tip once hovered
  return [text, title && title !== text ? `(${title})` : ''].filter(Boolean).join(' ').slice(0, 160) || target.tagName.toLowerCase();
}

/** Listens to the page: clicks, keys outside fields, fields changed, errors. Once. */
export function watchActivity() {
  addEventListener('pointerdown', (e) => e.target instanceof Element && noteActivity('click', `${['', 'middle ', 'right '][e.button] ?? ''}${(e.target as Element).closest('canvas') ? 'in the view' : nameOf(e.target as Element)}`), true);
  addEventListener(
    'keydown',
    (e) => {
      const typing = e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || (e.target as HTMLElement)?.isContentEditable;
      const combo = comboOf(e);
      // typed text shows as the field's value when it changes; keys that act do show
      if (!combo || (typing && !['Enter', 'Escape', 'Tab'].includes(e.key) && !e.metaKey && !e.ctrlKey)) return;
      // what the key is set to do (one key can do more, by what runs: all named)
      const actions = (Object.keys(KEYS) as Action[]).filter((a) => pressed(e, a)).map((a) => KEYS[a].name);
      noteActivity('key', `${comboText(combo)}${actions.length ? ` (${actions.join(' / ')})` : ''}${typing ? ' in a field' : ''}`);
    },
    true,
  );
  addEventListener(
    'change',
    (e) => {
      const f = e.target;
      if (!(f instanceof HTMLInputElement || f instanceof HTMLSelectElement || f instanceof HTMLTextAreaElement)) return;
      const label = f.closest('label, .field, .cell, .row')?.querySelector('span, b, label')?.textContent?.trim() || f.title || f.dataset.tip || ('placeholder' in f ? f.placeholder : '') || f.name;
      noteActivity('field', `${label ? `${label}: ` : ''}${f instanceof HTMLInputElement && f.type === 'checkbox' ? f.checked : f.value}`);
    },
    true,
  );
  addEventListener('error', (e) => noteActivity('error', `${e.message} (${e.filename?.split('/').pop()}:${e.lineno})`));
  addEventListener('unhandledrejection', (e) => noteActivity('error', String((e.reason as Error)?.stack ?? e.reason)));
  const error = console.error.bind(console);
  console.error = (...args: unknown[]) => (noteActivity('error', args.map((a) => (a instanceof Error ? (a.stack ?? a.message) : String(a))).join(' ')), error(...args));
}
