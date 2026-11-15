import { newId } from '../doc/sample';
import { merged, PRESETS, titleBlockOf, withBlock } from '../doc/sheets';
import type { Doc, PageImage, SheetText, TitleBlock } from '../doc/types';
import { pictureSize } from '../io/raster';
import { cssFamily, layout, linesBox, PLAIN_TEXT, restyled } from '../doc/text';
import { editInPlace, measureWidth, textStyleBar } from './textStyle';
import { closeButton, deleteButton } from './icons';
import { pressed } from './keys';

type P2 = [number, number];

/** Its look: the snap step and grid (mm), the room around the block (mm), how near (px) a line's end snaps and a line or text is picked. */
const LOOK = { step: 0.5, grid: 5, margin: 6, reach: 8 };

/** What the editor needs from the app. */
export interface TitleBlockHost {
  doc(): Doc;
  commit(next: Doc, join?: boolean): void;
  notify(text: string, bad?: boolean): void;
}

/** The pictures it takes. */
const PICTURES = { types: ['image/svg+xml', 'image/png', 'image/jpeg'], accept: '.svg,.png,.jpg,.jpeg', height: 15 };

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

/**
 * Picture files as pictures of a title block `high` mm high (SVG, PNG, JPG; others and unreadable ones named by
 * `notify` and left out), each `PICTURES.height` mm high (at most the block's), the first's bottom left at `at`, the
 * next ones beside it.
 */
export async function picturesFrom(files: File[], high: number, at: P2, notify: TitleBlockHost['notify']): Promise<PageImage[]> {
  const [ok, not] = [files.filter((f) => PICTURES.types.includes(f.type)), files.filter((f) => !PICTURES.types.includes(f.type))];
  if (not.length) notify(`Only SVG, PNG and JPG pictures: ${not.map((f) => f.name).join(', ')} left out`, true);
  const out: PageImage[] = [];
  let x = at[0];
  for (const f of ok) {
    const src = await new Promise<string>((done) => {
      const reader = new FileReader();
      reader.onload = () => done(reader.result as string);
      reader.readAsDataURL(f);
    });
    const size = await pictureSize(src).catch(() => null);
    if (!size) {
      notify(`${f.name} could not be read as a picture`, true);
      continue;
    }
    const h = Math.min(PICTURES.height, high - 2 > 0 ? high - 2 : PICTURES.height);
    out.push({ id: newId(), at: [x, at[1]], size: [(h * size[0]) / size[1], h], src });
    x += out.at(-1)!.size[0] + 1;
  }
  return out;
}

/** A point's distance to the segment a–b. */
function toSegment([x, y]: P2, [a, b]: [P2, P2]) {
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
  const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(x - a[0] - t * dx, y - a[1] - t * dy);
}

/** A text's box (mm: x0, y0, x1, y1). */
const textBox = (t: SheetText) => linesBox(linesOf(t));
/** A text's lines as laid out (an empty one: a space, to show and pick). */
const linesOf = (t: SheetText) => layout(t.text || ' ', t.at, t, measureWidth);

/**
 * The title block editor (a dialog, like a small sketch): Line draws by dragging (its ends snap to 0.5 mm and to other
 * lines' ends; a click without a drag selects the line under it), Text places a text with a click; a text is selected by
 * a click and moved by a drag in either, a double click edits it in place. Pictures (SVG, PNG, JPG) come by Picture… or
 * dropped onto it; one is moved by a drag, its width set above (it keeps its shape). Del removes the selected one. Above:
 * its name, width and height, the selected text's size or picture's width; a preset edited can go back to how it was. Each change is kept at once (undo takes it back); Esc or × closes it.
 */
export function titleBlockEditor(host: TitleBlockHost, id: string) {
  let mode: 'line' | 'rect' | 'text' = 'line';
  let picked: { kind: 'line'; i: number } | { kind: 'text' | 'image'; id: string } | null = null;
  /** A line or rectangle being drawn: from, to (mm). */
  let drawing: [P2, P2] | null = null;
  /** The four sides of a rectangle from corner `a` to `b`. */
  const sides = ([a, b]: [P2, P2]): [P2, P2][] => [[[a[0], a[1]], [b[0], a[1]]], [[b[0], a[1]], [b[0], b[1]]], [[a[0], b[1]], [b[0], b[1]]], [[a[0], a[1]], [a[0], b[1]]]];
  let editing = false;
  const block = () => titleBlockOf(host.doc(), id);
  const save = (b: TitleBlock, join = false) => {
    host.commit(withBlock(host.doc(), b), join);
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
  // the selected text's look (see `textStyleBar`), made anew when another is selected or its look changed
  const styleRow = html('div', { className: 'style-row' });
  let styleFor = '';
  // where the selected line, text or picture lies, typed exactly (mm from the block's bottom left)
  const placeRow = html('div', { className: 'row place-row' });
  let placeFor = '';
  const imageWidth = html('input', { title: "The selected picture's width (mm); it keeps its shape" });
  const imageLabel = html('label', { className: 'field' }, html('span', {}, 'Picture W'), imageWidth);
  imageWidth.onchange = () => {
    const w = +imageWidth.value;
    if (picked?.kind === 'image' && w > 0) save({ ...block(), images: block().images.map((im) => (im.id === (picked as { id: string }).id ? { ...im, size: [w, (w * im.size[1]) / im.size[0]] } : im)) });
  };
  const file = html('input', { type: 'file', accept: PICTURES.accept, multiple: true, onchange: () => (void addFiles([...(file.files ?? [])]), (file.value = '')) });
  const addPicture = html('button', { textContent: 'Picture…', title: 'Click: Add a picture (SVG, PNG or JPG); dropping files onto the drawing does it too', onclick: () => file.click() });
  const modes = html('span', { className: 'segmented' });
  const remove = deleteButton('Delete the selected line, text or picture (Del)', () => removePicked());
  const reset = html('button', { textContent: 'As built in', title: 'Click: This preset as it was built in (undo brings yours back)', onclick: () => {
    const doc = host.doc();
    host.commit({ ...doc, titleBlocks: (doc.titleBlocks ?? []).filter((b) => b.id !== id) });
    picked = null;
    draw();
  } });
  // the page's border with it, or not
  const borderBox = html('input', { type: 'checkbox', onchange: () => save({ ...block(), border: borderBox.checked }) });
  const border = html('label', { className: 'check', title: "The page's border (ISO 5457) drawn with this title block" }, borderBox, 'Border');
  const hint = html('p', { className: 'hint', textContent: "Line: drag to draw, click a line to select it · Rect: drag a rectangle · Text: click to place one · a selected one's place typed above (mm) · drag a text or picture to move it, double-click a text to edit it, a selected text's font, size, colour, bold, italic, alignment and wrapping above · drop SVG, PNG or JPG files to add pictures · Del removes · in a text {title} is the page's name, {scale}, {sheet}, {sheets} and {date} fill in by themselves; any other {variable} becomes a value in the page settings; $parameters fill in ($ply, {$ply * 2})." });
  const close = () => {
    dialog.remove();
    removeEventListener('keydown', keys, { capture: true });
  };
  const dialog = html(
    'div',
    // files dropped beside the drawing: not opened by the app either
    { className: 'settings title-block', ondrop: (e: DragEvent) => (e.preventDefault(), e.stopPropagation()) },
    html('div', { className: 'box' }, html('div', { className: 'head' }, html('h2', {}, 'Title block'), name, closeButton('Close (Esc)', close)), html('div', { className: 'row tools' }, modes, addPicture, wLabel, hLabel, border, imageLabel, remove, reset), html('div', { className: 'picked-row' }, placeRow, styleRow), svg, hint),
  );

  /** Pointer (client px) to block mm, y up; and px per mm. */
  const mmAt = (e: MouseEvent): P2 => {
    const m = svg.getScreenCTM()!.inverse();
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m);
    return [p.x, block().size[1] - p.y];
  };
  const pxPerMm = () => svg.getScreenCTM()!.a;
  /** A line's end near `p` (within `LOOK.reach` px), if any. */
  const endNear = (p: P2) => {
    const reach = LOOK.reach / pxPerMm();
    return block().lines.flat().find((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) < reach);
  };
  const snap = (p: P2): P2 => {
    const near = endNear(p);
    return near ? [...near] : [Math.round(p[0] / LOOK.step) * LOOK.step, Math.round(p[1] / LOOK.step) * LOOK.step];
  };
  /** The selected text's look while it is being chosen (scrubbed, picked; not kept yet). */
  let look: Partial<SheetText> | null = null;
  /** Where the pointer is over the drawing (mm), for the snap point it would take. */
  let pointer: P2 | null = null;
  /** The text, else the line, under `p`. */
  const under = (p: P2): typeof picked => {
    const reach = LOOK.reach / pxPerMm();
    const t = [...block().texts].reverse().find((x) => {
      const [x0, y0, x1, y1] = textBox(x);
      return p[0] >= x0 - reach && p[0] <= x1 + reach && p[1] >= y0 - reach && p[1] <= y1 + reach;
    });
    if (t) return { kind: 'text', id: t.id };
    const im = [...block().images].reverse().find((x) => p[0] >= x.at[0] && p[0] <= x.at[0] + x.size[0] && p[1] >= x.at[1] && p[1] <= x.at[1] + x.size[1]);
    if (im) return { kind: 'image', id: im.id };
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
    for (const im of b.images) {
      const box = { x: im.at[0], y: Y(im.at[1] + im.size[1]), width: im.size[0], height: im.size[1] };
      parts.push(svgEl('image', { ...box, href: im.src, preserveAspectRatio: 'none' }));
      if (picked?.kind === 'image' && picked.id === im.id) parts.push(svgEl('rect', { ...box, class: 'on' }));
    }
    b.lines.forEach(([a, c], i) => parts.push(svgEl('line', { x1: a[0], y1: Y(a[1]), x2: c[0], y2: Y(c[1]), class: picked?.kind === 'line' && picked.i === i ? 'on' : '' })));
    for (const kept of b.texts) {
      const on = picked?.kind === 'text' && picked.id === kept.id;
      const t = on && look ? restyled(kept, look, measureWidth) : kept; // the look being chosen, at once
      for (const l of linesOf(t)) {
        const el = svgEl('text', { x: l.at[0], y: Y(l.at[1]), 'font-size': l.size, 'font-family': cssFamily(l.font), 'font-weight': l.bold ? 'bold' : 'normal', 'font-style': l.italic ? 'italic' : 'normal', fill: on ? '#ff8c1a' : l.color });
        el.textContent = l.text;
        parts.push(el);
      }
      // wrapped: the width it wraps at
      if (on && t.wrap) {
        const [, y0, , y1] = textBox(t);
        parts.push(svgEl('rect', { x: t.at[0], y: Y(y1), width: t.wrap, height: y1 - y0, class: 'wrap' }));
      }
    }
    if (drawing) for (const [a, c] of mode === 'rect' ? sides(drawing) : [drawing]) parts.push(svgEl('line', { x1: a[0], y1: Y(a[1]), x2: c[0], y2: Y(c[1]), class: 'on' }));
    // the snap points: each line's end a small dot, the one the pointer would take an orange ring
    const px = 1 / pxPerMm();
    for (const [x, y] of [...new Set(b.lines.flat().map((q) => `${q[0]} ${q[1]}`))].map((k) => k.split(' ').map(Number))) parts.push(svgEl('circle', { cx: x, cy: Y(y), r: 2.5 * px, class: 'end' }));
    const near = pointer && endNear(pointer);
    if (near) parts.push(svgEl('circle', { cx: near[0], cy: Y(near[1]), r: 6 * px, class: 'snap' }));
    svg.replaceChildren(...parts);
    // the fields: what it is now (not the one typed in)
    for (const [el, v] of [[name, b.name], [wField, String(b.size[0])], [hField, String(b.size[1])]] as const) if (document.activeElement !== el) el.value = v;
    borderBox.checked = b.border;
    const text = picked?.kind === 'text' ? b.texts.find((t) => t.id === (picked as { id: string }).id) : undefined;
    // the selected one's place as fields: a line's ends, a text's or picture's corner
    const item = picked?.kind === 'line' ? b.lines[picked.i] : picked?.kind === 'text' ? text : picked?.kind === 'image' ? b.images.find((im) => im.id === (picked as { id: string }).id) : undefined;
    const placeKey = item ? JSON.stringify([picked, item]) : '';
    if (placeKey !== placeFor && !placeRow.contains(document.activeElement)) {
      placeFor = placeKey;
      const field = (label: string, v: number, set: (v: number) => void) => {
        const el = html('input', { value: String(+v.toFixed(2)), title: `${label} (mm from the block's bottom left)`, onchange: () => (Number.isFinite(+el.value) && el.value.trim() ? set(+el.value) : (el.value = String(v))) });
        return html('label', { className: 'field' }, html('span', {}, label), el);
      };
      const at = (k: 0 | 1, p: P2, v: number): P2 => (k ? [p[0], v] : [v, p[1]]);
      const sel = picked;
      placeRow.replaceChildren(
        ...(sel?.kind === 'line'
          ? ([0, 1] as const).flatMap((end) => ([0, 1] as const).map((k) => field(`${'XY'[k]}${end + 1}`, b.lines[sel.i][end][k], (v) => save({ ...block(), lines: block().lines.map((l, i) => (i === sel.i ? (end ? [l[0], at(k, l[1], v)] : [at(k, l[0], v), l[1]]) : l)) }))))
          : sel
            ? ([0, 1] as const).map((k) => {
                const key = sel.kind === 'text' ? 'texts' : 'images';
                const now = (block()[key] as { id: string; at: P2 }[]).find((x) => x.id === sel.id)!.at;
                return field('XY'[k], now[k], (v) => save({ ...block(), [key]: (block()[key] as { id: string; at: P2 }[]).map((x) => (x.id === sel.id ? { ...x, at: at(k, x.at, v) } : x)) }));
              })
            : []),
      );
    }
    const key = text ? JSON.stringify(text) : '';
    if (key !== styleFor) {
      styleFor = key;
      styleRow.replaceChildren(...(text ? [textStyleBar(text, (patch) => save({ ...block(), texts: block().texts.map((t) => (t.id === text.id ? restyled(t, patch, measureWidth) : t)) }), (patch) => ((look = patch), draw()))] : []));
    }
    const image = picked?.kind === 'image' ? b.images.find((im) => im.id === (picked as { id: string }).id) : undefined;
    imageLabel.style.display = image ? '' : 'none';
    if (image && document.activeElement !== imageWidth) imageWidth.value = String(+image.size[0].toFixed(2));
    remove.disabled = !picked;
    reset.style.display = id in PRESETS && host.doc().titleBlocks?.some((x) => x.id === id) ? '' : 'none';
    const tips = { line: 'Line: drag to draw one', rect: 'Rect: drag a rectangle (its sides as lines)', text: 'Text: click to place one' };
    modes.replaceChildren(...(['line', 'rect', 'text'] as const).map((k) => html('button', { textContent: { line: 'Line', rect: 'Rect', text: 'Text' }[k], className: mode === k ? 'on' : '', title: tips[k], onclick: () => ((mode = k), draw()) })));
  }

  function removePicked() {
    const b = block();
    if (picked?.kind === 'line') save({ ...b, lines: b.lines.filter((_, i) => i !== (picked as { i: number }).i) });
    else if (picked?.kind === 'text') save({ ...b, texts: b.texts.filter((t) => t.id !== (picked as { id: string }).id) });
    else if (picked?.kind === 'image') save({ ...b, images: b.images.filter((im) => im.id !== (picked as { id: string }).id) });
    picked = null;
    draw();
  }

  /**
   * Picture files added (SVG, PNG, JPG; others named and left out), each `PICTURES.height` mm high (at most the block's),
   * its bottom left at `at` (else 1 mm in), the next ones beside it; the last one selected.
   */
  async function addFiles(files: File[], at: P2 = [1, 1]) {
    const added = await picturesFrom(files, block().size[1], at, host.notify);
    if (!added.length) return;
    save({ ...block(), images: [...block().images, ...added] });
    picked = { kind: 'image', id: added.at(-1)!.id };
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
    const first = linesOf(t)[0].at;
    editInPlace(r.left + (first[0] + m) * k, r.top + (block().size[1] - first[1] - t.size + m) * k - 2, t.size * k, t, t.text, (text) => {
      editing = false;
      const b = block();
      if (!text.trim()) save({ ...b, texts: b.texts.filter((x) => x.id !== tid) }, fresh);
      else if (text !== t.text) save({ ...b, texts: b.texts.map((x) => (x.id === tid ? { ...x, text } : x)) }, fresh);
    });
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
    // a text or picture: selected, dragged it moves (snapped), one undo step
    if (hit?.kind === 'text' || hit?.kind === 'image') {
      picked = hit;
      draw();
      const key = hit.kind === 'text' ? 'texts' : 'images';
      const from = (block()[key] as { id: string; at: P2 }[]).find((t) => t.id === hit.id)!.at;
      return follow((q, join) => {
        const at: P2 = [Math.round((from[0] + q[0] - p[0]) / LOOK.step) * LOOK.step, Math.round((from[1] + q[1] - p[1]) / LOOK.step) * LOOK.step];
        save({ ...block(), [key]: (block()[key] as { id: string }[]).map((t) => (t.id === hit.id ? { ...t, at } : t)) }, join);
      });
    }
    if (mode === 'text') {
      const t: SheetText = { ...PLAIN_TEXT, id: newId(), at: snap(p), text: '' };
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
        if (mode === 'rect') {
          // its sides joined with the lines on them
          save({ ...block(), lines: merged([...block().lines, ...sides(line)]) });
          picked = null;
        } else {
          save({ ...block(), lines: [...block().lines, line] });
          picked = { kind: 'line', i: block().lines.length - 1 };
        }
        draw();
      },
    );
  };
  // files dropped onto it: pictures where they land
  svg.ondragover = (e) => (e.preventDefault(), svg.classList.add('drop'));
  svg.ondragleave = () => svg.classList.remove('drop');
  svg.ondrop = (e) => {
    e.preventDefault();
    e.stopPropagation(); // not the app's: it would open them
    svg.classList.remove('drop');
    void addFiles([...(e.dataTransfer?.files ?? [])], snap(mmAt(e)));
  };
  svg.onpointermove = (e) => ((pointer = mmAt(e)), draw());
  svg.onpointerleave = () => ((pointer = null), draw());
  svg.ondblclick = (e) => {
    const hit = under(mmAt(e));
    if (hit?.kind === 'text') editText(hit.id);
  };

  /** Del removes the selected line, text or picture, Esc closes (not while a field has the keys). */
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
