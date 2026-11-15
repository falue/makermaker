import { newId } from '../doc/sample';
import { PRESETS, titleBlockOf } from '../doc/sheets';
import type { Doc, SheetText, TitleBlock } from '../doc/types';
import { closeButton, deleteButton } from './icons';
import { pressed } from './keys';

type P2 = [number, number];

/** Its look: the snap step and grid (mm), the room around the block (mm), how near (px) a line's end snaps and a line or text is picked. */
const LOOK = { step: 0.5, grid: 5, margin: 6, reach: 8 };

/** What the editor needs from the app. */
export interface TitleBlockHost {
  doc(): Doc;
  commit(next: Doc, join?: boolean): void;
}

const NS = 'http://www.w3.org/2000/svg';
const svgEl = <K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number>) => {
  const el = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
  return el;
};
function html<K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> = {}, ...children: (Node | string)[]): HTMLElementTagNameMap[K] {
  const el = Object.assign(document.createElement(tag), props);
  el.append(...children);
  return el;
}

/** A point's distance to the segment a–b. */
function toSegment([x, y]: P2, [a, b]: [P2, P2]) {
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
  const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(x - a[0] - t * dx, y - a[1] - t * dy);
}

/** A text's box (mm: x0, y0, x1, y1), its letters taken as 0.6 of its height wide. */
const textBox = (t: SheetText) => [t.at[0], t.at[1] - t.size * 0.25, t.at[0] + Math.max(1, t.text.length) * t.size * 0.6, t.at[1] + t.size];

/**
 * The title block editor (a dialog, like a small sketch): Line draws by dragging (its ends snap to 0.5 mm and to other
 * lines' ends; a click without a drag selects the line under it), Text places a text with a click; a text is selected by
 * a click and moved by a drag in either, a double click edits it in place; Del removes the selected line or text. Above: its name, width and height, the selected text's size;
 * a preset edited can go back to how it was. Each change is kept at once (undo takes it back); Esc or × closes it.
 */
export function titleBlockEditor(host: TitleBlockHost, id: string) {
  let mode: 'line' | 'text' = 'line';
  let picked: { kind: 'line'; i: number } | { kind: 'text'; id: string } | null = null;
  /** A line being drawn: from, to (mm). */
  let drawing: [P2, P2] | null = null;
  let editing = false;
  const block = () => titleBlockOf(host.doc(), id);
  const save = (b: TitleBlock, join = false) => {
    const doc = host.doc();
    const list = doc.titleBlocks ?? [];
    host.commit({ ...doc, titleBlocks: list.some((x) => x.id === id) ? list.map((x) => (x.id === id ? b : x)) : [...list, b] }, join);
    draw();
  };

  const svg = svgEl('svg', { class: 'title-block-canvas' });
  const name = html('input', { className: 'name', spellcheck: false, title: 'Its name in the page settings', onchange: () => name.value.trim() && save({ ...block(), name: name.value.trim() }) });
  const sizeField = (k: 0 | 1, label: string): [HTMLLabelElement, HTMLInputElement] => {
    const el = html('input', { title: `Its ${k ? 'height' : 'width'} (mm)`, onchange: () => +el.value >= 0 && save({ ...block(), size: k ? [block().size[0], +el.value] : [+el.value, block().size[1]] }) });
    return [html('label', { className: 'field' }, html('span', {}, label), el), el];
  };
  const [wLabel, wField] = sizeField(0, 'W');
  const [hLabel, hField] = sizeField(1, 'H');
  const textSize = html('input', { title: "The selected text's height (mm)" });
  const sizeLabel = html('label', { className: 'field' }, html('span', {}, 'Text'), textSize);
  textSize.onchange = () => picked?.kind === 'text' && +textSize.value > 0 && save({ ...block(), texts: block().texts.map((t) => (t.id === (picked as { id: string }).id ? { ...t, size: +textSize.value } : t)) });
  const modes = html('span', { className: 'segmented' });
  const remove = deleteButton('Delete the selected line or text (Del)', () => removePicked());
  const reset = html('button', { textContent: 'As built in', title: 'Click: This preset as it was built in (undo brings yours back)', onclick: () => {
    const doc = host.doc();
    host.commit({ ...doc, titleBlocks: (doc.titleBlocks ?? []).filter((b) => b.id !== id) });
    picked = null;
    draw();
  } });
  const hint = html('p', { className: 'hint', textContent: "Line: drag to draw, click a line to select it · Text: click to place one · drag a text to move it, double-click to edit it · Del removes · in a text {title} is the page's name, {scale}, {sheet}, {sheets} and {date} fill in by themselves; any other {variable} becomes a value in the page settings." });
  const close = () => {
    dialog.remove();
    removeEventListener('keydown', keys, { capture: true });
  };
  const dialog = html(
    'div',
    { className: 'settings title-block' },
    html('div', { className: 'box' }, html('div', { className: 'head' }, html('h2', {}, 'Title block'), name, closeButton('Close (Esc)', close)), html('div', { className: 'row tools' }, modes, wLabel, hLabel, sizeLabel, remove, reset), svg, hint),
  );

  /** Pointer (client px) to block mm, y up; and px per mm. */
  const mmAt = (e: MouseEvent): P2 => {
    const m = svg.getScreenCTM()!.inverse();
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m);
    return [p.x, block().size[1] - p.y];
  };
  const pxPerMm = () => svg.getScreenCTM()!.a;
  const snap = (p: P2): P2 => {
    const reach = LOOK.reach / pxPerMm();
    const ends = block().lines.flat();
    const near = ends.find((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) < reach);
    return near ? [...near] : [Math.round(p[0] / LOOK.step) * LOOK.step, Math.round(p[1] / LOOK.step) * LOOK.step];
  };
  /** The text, else the line, under `p`. */
  const under = (p: P2): typeof picked => {
    const reach = LOOK.reach / pxPerMm();
    const t = [...block().texts].reverse().find((x) => {
      const [x0, y0, x1, y1] = textBox(x);
      return p[0] >= x0 - reach && p[0] <= x1 + reach && p[1] >= y0 - reach && p[1] <= y1 + reach;
    });
    if (t) return { kind: 'text', id: t.id };
    const i = block().lines.findIndex((l) => toSegment(p, l) < reach);
    return i >= 0 ? { kind: 'line', i } : null;
  };

  function draw() {
    const b = block();
    const [w, h] = b.size;
    const m = LOOK.margin;
    svg.setAttribute('viewBox', `${-m} ${-m} ${w + 2 * m} ${h + 2 * m}`);
    const Y = (y: number) => h - y;
    const parts: SVGElement[] = [svgEl('rect', { x: 0, y: 0, width: w, height: h, class: 'area' })];
    for (let x = 0; x <= w + 1e-9; x += LOOK.grid) parts.push(svgEl('line', { x1: x, y1: 0, x2: x, y2: h, class: 'grid' }));
    for (let y = 0; y <= h + 1e-9; y += LOOK.grid) parts.push(svgEl('line', { x1: 0, y1: Y(y), x2: w, y2: Y(y), class: 'grid' }));
    b.lines.forEach(([a, c], i) => parts.push(svgEl('line', { x1: a[0], y1: Y(a[1]), x2: c[0], y2: Y(c[1]), class: picked?.kind === 'line' && picked.i === i ? 'on' : '' })));
    for (const t of b.texts) {
      const el = svgEl('text', { x: t.at[0], y: Y(t.at[1]), 'font-size': t.size, class: picked?.kind === 'text' && picked.id === t.id ? 'on' : '' });
      el.textContent = t.text || ' ';
      parts.push(el);
    }
    if (drawing) parts.push(svgEl('line', { x1: drawing[0][0], y1: Y(drawing[0][1]), x2: drawing[1][0], y2: Y(drawing[1][1]), class: 'on' }));
    svg.replaceChildren(...parts);
    // the fields: what it is now (not the one typed in)
    for (const [el, v] of [[name, b.name], [wField, String(b.size[0])], [hField, String(b.size[1])]] as const) if (document.activeElement !== el) el.value = v;
    const text = picked?.kind === 'text' ? b.texts.find((t) => t.id === (picked as { id: string }).id) : undefined;
    sizeLabel.style.display = text ? '' : 'none';
    if (text && document.activeElement !== textSize) textSize.value = String(text.size);
    remove.disabled = !picked;
    reset.style.display = id in PRESETS && host.doc().titleBlocks?.some((x) => x.id === id) ? '' : 'none';
    modes.replaceChildren(...(['line', 'text'] as const).map((k) => html('button', { textContent: k === 'line' ? 'Line' : 'Text', className: mode === k ? 'on' : '', title: k === 'line' ? 'Line: drag to draw one' : 'Text: click to place one', onclick: () => ((mode = k), draw()) })));
  }

  function removePicked() {
    const b = block();
    if (picked?.kind === 'line') save({ ...b, lines: b.lines.filter((_, i) => i !== (picked as { i: number }).i) });
    else if (picked?.kind === 'text') save({ ...b, texts: b.texts.filter((t) => t.id !== (picked as { id: string }).id) });
    picked = null;
    draw();
  }

  /** Text `tid` edited in place: Enter or leaving keeps it, Esc not; emptied it goes. */
  function editText(tid: string, fresh = false) {
    const t = block().texts.find((x) => x.id === tid);
    if (!t) return;
    editing = true;
    const r = svg.getBoundingClientRect();
    const k = pxPerMm();
    const m = LOOK.margin;
    const input = html('input', { className: 'paper-text', value: t.text, spellcheck: false });
    Object.assign(input.style, { left: `${r.left + (t.at[0] + m) * k}px`, top: `${r.top + (block().size[1] - t.at[1] - t.size + m) * k - 2}px`, fontSize: `${t.size * k}px`, height: `${t.size * k * 1.4}px` });
    let ended = false;
    const end = (keep: boolean) => {
      if (ended) return;
      ended = true;
      editing = false;
      input.remove();
      const text = keep ? input.value : t.text;
      const b = block();
      if (!text.trim()) save({ ...b, texts: b.texts.filter((x) => x.id !== tid) }, fresh);
      else if (text !== t.text) save({ ...b, texts: b.texts.map((x) => (x.id === tid ? { ...x, text } : x)) }, fresh);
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

  svg.onpointerdown = (e) => {
    if (e.button !== 0 || editing) return;
    const p = mmAt(e);
    const hit = under(p);
    let first = true;
    const follow = (move: (q: P2, join: boolean) => void, up: () => void = () => {}) => {
      const onMove = (m: PointerEvent) => (move(mmAt(m), !first), (first = false));
      const onUp = () => (removeEventListener('pointermove', onMove), removeEventListener('pointerup', onUp), up());
      addEventListener('pointermove', onMove);
      addEventListener('pointerup', onUp);
    };
    // a text: selected, dragged it moves (snapped), one undo step
    if (hit?.kind === 'text') {
      picked = hit;
      draw();
      const from = block().texts.find((t) => t.id === hit.id)!.at;
      return follow((q, join) => {
        const at: P2 = [Math.round((from[0] + q[0] - p[0]) / LOOK.step) * LOOK.step, Math.round((from[1] + q[1] - p[1]) / LOOK.step) * LOOK.step];
        save({ ...block(), texts: block().texts.map((t) => (t.id === hit.id ? { ...t, at } : t)) }, join);
      });
    }
    if (mode === 'text') {
      const t: SheetText = { id: newId(), at: snap(p), text: '', size: 3.5 };
      save({ ...block(), texts: [...block().texts, t] });
      picked = { kind: 'text', id: t.id };
      // after this click: its focus would take the field's away
      e.preventDefault();
      return void requestAnimationFrame(() => editText(t.id, true));
    }
    const a = snap(p);
    drawing = [a, a];
    draw();
    follow(
      (q) => ((drawing = [a, snap(q)]), draw()),
      () => {
        const line = drawing!;
        drawing = null;
        // a click without a drag: the line under it selected (or none)
        if (Math.hypot(line[1][0] - line[0][0], line[1][1] - line[0][1]) < LOOK.step) return (picked = hit), draw();
        save({ ...block(), lines: [...block().lines, line] });
        picked = { kind: 'line', i: block().lines.length - 1 };
        draw();
      },
    );
  };
  svg.ondblclick = (e) => {
    const hit = under(mmAt(e));
    if (hit?.kind === 'text') editText(hit.id);
  };

  /** Del removes the selected line or text, Esc closes (not while a field has the keys). */
  function keys(e: KeyboardEvent) {
    if (editing || (e.target as HTMLElement).closest('input, textarea, select')) return;
    if (pressed(e, 'cancel')) return e.stopImmediatePropagation(), e.preventDefault(), close();
    if (pressed(e, 'delete') && picked) e.stopImmediatePropagation(), e.preventDefault(), removePicked();
    else e.stopImmediatePropagation(); // the app's keys wait while it is open
  }
  addEventListener('keydown', keys, { capture: true });
  document.body.append(dialog);
  draw();
}
