import { icon } from './icons';

/** A drawer at the bottom of the view: only its blue title shows; a click slides `body` up (remembered per browser, under `memory`). */
export function drawer(title: string, side: 'left' | 'right', body: HTMLElement, open = false, memory = title) {
  const key = `makermaker.drawer.${memory}`;
  const el = Object.assign(document.createElement('div'), { className: `drawer ${side}` });
  const tab = Object.assign(document.createElement('button'), { className: 'drawer-tab', innerHTML: `${icon('chevron')}<span>${title}</span>`, title: `Show or hide ${title}` });
  // the view's buttons ride on a left drawer: how high it shows (its tab, or all of it open) on its view
  const lift = () => side === 'left' && el.parentElement?.style.setProperty('--left-drawer', `${el.hidden ? 0 : el.classList.contains('open') ? el.offsetHeight : tab.offsetHeight}px`);
  const show = (on: boolean) => {
    el.classList.toggle('open', on);
    body.inert = !on;
    lift();
  };
  tab.onclick = () => {
    const on = !el.classList.contains('open');
    show(on);
    localStorage.setItem(key, on ? 'open' : 'closed');
  };
  const saved = localStorage.getItem(key);
  show(saved ? saved === 'open' : open);
  el.append(tab, body);
  new ResizeObserver(lift).observe(el);
  return el;
}
