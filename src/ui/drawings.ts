import { Vector3 } from 'three';
import type { DrawnProfile } from '../doc/profiles';
import { filled, movedViews, scaledViews, nearestScale, PAPERS, paperSize, parseScale, scaleText } from '../doc/sheets';
import { newId } from '../doc/sample';
import type { Doc, Paper, Sheet, SheetText, SheetView, ViewDir } from '../doc/types';
import { boxOf, sketchCuts } from '../io/cutfile';
import { mapCut, pagesPdf, pageSvg, placedLines, type Page } from '../io/drawings';
import type { DrawLine } from '../kernel/drawing';
import { closeButton, deleteButton } from './icons';
import { pressed } from './keys';

type P2 = [number, number];
type Box = [number, number, number, number];

/** What the Drawings workspace needs from the app. */
export interface DrawingsHost {
  doc(): Doc;
  commit(next: Doc, join?: boolean): void;
  /** A view's lines (bodies and groups `of`, as built now) and what they depend on; null: nothing of them built. */
  project(of: string[], dir: ViewDir, hidden: boolean): { key: string; lines: () => Promise<DrawLine[]> } | null;
  /** The shapes of the sketches on sheet `id` (resolved, plane mm). */
  sheetShapes(id: string): DrawnProfile[];
  /** The selected bodies and groups. */
  selection(): string[];
  /** A new sheet of the selection (the `drawing` command); its id, or null (said why). */
  newSheet(): string | null;
  viewer: {
    el: HTMLElement;
    activeTool: unknown;
    setPaper(id: string | null, page: Page | null, mark?: Box | null, corners?: boolean): void;
    pointOnPlane(e: MouseEvent, at: Vector3, n: Vector3): Vector3 | null;
    pixelsPerMm(at: Vector3): number;
    toScreen(p: Vector3): [number, number];
  };
  /** Opening and closing the workspace: the camera onto the paper, or back (and the model shown again). */
  enter(size: P2): void;
  leave(): void;
  /** Places the bar at the top of the view. */
  place(box: HTMLElement): void;
  download(blob: Blob, name: string): void;
  name(): string;
  notify(text: string, bad?: boolean): void;
}

/** The look of selection on the paper: its handles' reach (px). */
const PICK = { px: 8 };

/** The Drawings workspace (see STATUS "Drawings plan"): a bar over the view, the sheet on the paper in it. */
export function drawingsUI(host: DrawingsHost) {
  let open: string | null = null;
  /** A view or text selected on the paper. */
  let chosen: { kind: 'view' | 'text'; id: string } | null = null;
  /** Lines of views by what they depend on (see `project`), asked once. */
  const lines = new Map<string, DrawLine[] | Promise<DrawLine[]>>();
  /** Where each view and text lies on the open sheet (paper mm), as last drawn. */
  let boxes = new Map<string, Box>();
  const bar = Object.assign(document.createElement('div'), { className: 'axis-move cut-panel drawing-bar', onmousedown: (e: MouseEvent) => e.stopPropagation() });

  const sheets = () => host.doc().sheets ?? [];
  const sheet = () => sheets().find((s) => s.id === open);
  const change = (fn: (s: Sheet) => Sheet, join = false) => {
    const doc = host.doc();
    host.commit({ ...doc, sheets: (doc.sheets ?? []).map((s) => (s.id === open ? fn(s) : s)) }, join);
  };
  const changeView = (id: string, fn: (v: SheetView) => SheetView, join = false) => change((s) => ({ ...s, views: s.views.map((v) => (v.id === id ? fn(v) : v)) }), join);
  const changeText = (id: string, fn: (t: SheetText) => SheetText, join = false) => change((s) => ({ ...s, texts: s.texts.map((t) => (t.id === id ? fn(t) : t)) }), join);

  /** A view's lines if they are there; else asked, and drawn again once they come. */
  const viewLines = (v: SheetView): DrawLine[] | null => {
    const asked = host.project(v.of, v.dir, v.hidden);
    if (!asked) return [];
    const got = lines.get(asked.key);
    if (Array.isArray(got)) return got;
    if (!got) {
      const p = asked.lines();
      lines.set(asked.key, p);
      void p.then((l) => (lines.set(asked.key, l), show()));
    }
    return null;
  };

  /** A sheet as it goes on paper, where its views and texts lie, and how many views are still being worked out (left out). */
  const pageOf = (s: Sheet, all: Sheet[]): { page: Page; boxes: Map<string, Box>; waiting: number } => {
    const out = new Map<string, Box>();
    let waiting = 0;
    const drawn = sketchCuts(host.sheetShapes(s.id)).map((c) => ({ cut: mapCut(c, ([x, y]) => [x, -y]), pen: 'drawn' as const }));
    const views = s.views.flatMap((v) => {
      const l = viewLines(v);
      if (!l) return waiting++, [];
      const placed = placedLines(v, l);
      if (placed.length) out.set(v.id, boxOf(placed.map((p) => p.cut)) as Box);
      return placed;
    });
    const texts = s.texts.map((t) => ({ ...t, text: filled(t, s, all) }));
    for (const t of texts) if (t.text) out.set(t.id, [t.at[0], t.at[1] - t.size * 0.25, t.at[0] + t.text.length * t.size * 0.6, t.at[1] + t.size]);
    return { page: { size: paperSize(s), lines: [...drawn, ...views], texts }, boxes: out, waiting };
  };

  /** The open sheet drawn on the paper, the selected view or text marked; the bar redrawn. */
  function show() {
    const s = sheet();
    if (!s) return;
    const { page, boxes: b } = pageOf(s, sheets());
    boxes = b;
    if (chosen && !b.has(chosen.id) && !s.views.some((v) => v.id === chosen!.id)) chosen = null;
    host.viewer.setPaper(s.id, page, chosen && (b.get(chosen.id) ?? null), chosen?.kind === 'view');
    drawBar();
  }

  const paperAt = (e: MouseEvent): P2 | null => {
    const p = host.viewer.pointOnPlane(e, new Vector3(), new Vector3(0, 0, 1));
    return p && [p.x, p.y];
  };
  const pxPerMm = () => host.viewer.pixelsPerMm(new Vector3());
  /** What lies under paper point `p`: texts first (they are small), then views. */
  const under = (p: P2): { kind: 'view' | 'text'; id: string } | null => {
    const s = sheet()!;
    const reach = PICK.px / pxPerMm();
    const inBox = (b: Box | undefined) => b && p[0] >= b[0] - reach && p[0] <= b[2] + reach && p[1] >= b[1] - reach && p[1] <= b[3] + reach;
    const text = s.texts.find((t) => inBox(boxes.get(t.id)));
    if (text) return { kind: 'text', id: text.id };
    const view = [...s.views].reverse().find((v) => inBox(boxes.get(v.id)));
    return view ? { kind: 'view', id: view.id } : null;
  };
  /** The selected view's corner under `p`, if any. */
  const cornerAt = (p: P2) => {
    const b = chosen?.kind === 'view' && boxes.get(chosen.id);
    if (!b) return false;
    const reach = PICK.px / pxPerMm();
    return [b[0], b[2]].some((x) => Math.abs(p[0] - x) < reach) && [b[1], b[3]].some((y) => Math.abs(p[1] - y) < reach);
  };

  /** Moving a view or text, or resizing a view by a corner (its scale; standard ones unless Alt is held). */
  function press(e: PointerEvent) {
    if (!open || e.button !== 0 || host.viewer.activeTool) return;
    const p = paperAt(e);
    if (!p) return;
    const resizing = cornerAt(p);
    const hit = resizing ? chosen : under(p);
    if (!hit) return (chosen = null), show();
    e.stopPropagation();
    e.preventDefault();
    chosen = hit;
    const s = sheet()!;
    const v = s.views.find((x) => x.id === hit.id);
    const t = s.texts.find((x) => x.id === hit.id);
    const from: P2 = (v ?? t)!.at;
    const reach = Math.hypot(p[0] - from[0], p[1] - from[1]) || 1;
    let first = true;
    const move = (m: PointerEvent) => {
      const q = paperAt(m);
      if (!q) return;
      const join = !first;
      first = false;
      if (resizing && v) {
        const k = (v.scale * Math.hypot(q[0] - from[0], q[1] - from[1])) / reach;
        const scale = m.altKey ? +k.toPrecision(3) : nearestScale(k);
        if (scale !== sheet()!.views.find((x) => x.id === v.id)!.scale) change((s) => ({ ...s, views: scaledViews(s.views, v.id, scale) }), join);
        return;
      }
      const at: P2 = [+(from[0] + q[0] - p[0]).toFixed(2), +(from[1] + q[1] - p[1]).toFixed(2)];
      if (v) change((s) => ({ ...s, views: movedViews(s.views, v.id, at) }), join);
      else if (t) changeText(t.id, (x) => ({ ...x, at }), join);
    };
    // the view's own handling never sees this press: its letting go and click go nowhere else
    const swallow = (x: Event) => x.stopPropagation();
    const up = () => {
      removeEventListener('pointermove', move, { capture: true });
      removeEventListener('pointerup', up, { capture: true });
      setTimeout(() => ['pointerup', 'click'].forEach((k) => host.viewer.el.removeEventListener(k, swallow, { capture: true })));
      show();
    };
    ['pointerup', 'click'].forEach((k) => host.viewer.el.addEventListener(k, swallow, { capture: true }));
    addEventListener('pointermove', move, { capture: true });
    addEventListener('pointerup', up, { capture: true });
    show();
  }

  /** A double click: a text edited in place; on empty paper a new text there. */
  function twice(e: MouseEvent) {
    if (!open || host.viewer.activeTool) return;
    const p = paperAt(e);
    if (!p) return;
    const hit = under(p);
    if (hit?.kind === 'view') return;
    e.stopPropagation();
    if (hit) return editText(hit.id);
    const t: SheetText = { id: newId(), at: [+p[0].toFixed(1), +p[1].toFixed(1)], text: '', size: 3.5 };
    change((s) => ({ ...s, texts: [...s.texts, t] }));
    editText(t.id);
  }

  /** A field over text `id` on the paper: Enter (or leaving it) keeps what was typed, Esc keeps it as it was; left empty it goes. */
  function editText(id: string) {
    const t = sheet()?.texts.find((x) => x.id === id);
    if (!t) return;
    const r = host.viewer.el.getBoundingClientRect();
    const [sx, sy] = host.viewer.toScreen(new Vector3(t.at[0], t.at[1], 0));
    const px = t.size * pxPerMm();
    const input = Object.assign(document.createElement('input'), { className: 'paper-text', value: t.text, spellcheck: false });
    Object.assign(input.style, { left: `${r.left + sx}px`, top: `${r.top + sy - px * 1.15}px`, fontSize: `${px}px`, height: `${px * 1.4}px` });
    let done = false;
    const end = (keep: boolean) => {
      if (done) return;
      done = true;
      input.remove();
      const text = keep ? input.value : t.text;
      if (!text.trim()) change((s) => ({ ...s, texts: s.texts.filter((x) => x.id !== id) }), !t.text);
      else if (text !== t.text) changeText(id, (x) => ({ ...x, text }));
      show();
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

  /** Delete removes the selected view or text; Deselect (Esc) lets go of it. */
  function keys(e: KeyboardEvent) {
    if (!open || !chosen || (e.target as HTMLElement).closest('input, textarea, select')) return;
    if (pressed(e, 'deselect')) return e.stopPropagation(), (chosen = null), show();
    if (!pressed(e, 'delete')) return;
    e.stopPropagation();
    e.preventDefault();
    const id = chosen.id;
    chosen = null;
    change((s) => ({ ...s, views: s.views.filter((v) => v.id !== id), texts: s.texts.filter((t) => t.id !== id) }));
  }

  const button = (text: string, title: string, onclick: () => void, className = '') => Object.assign(document.createElement('button'), { textContent: text, title, onclick, className });
  const segmented = <T extends string>(items: [T, string][], now: T, set: (v: T) => void) => {
    const box = Object.assign(document.createElement('span'), { className: 'segmented' });
    box.append(...items.map(([v, label]) => button(label, `Click: ${label}`, () => set(v), v === now ? 'on' : '')));
    return box;
  };

  /** The bar: the sheets as tabs (a double click renames one) and +, the paper, the selected view's settings, export, close. */
  function drawBar() {
    const s = sheet();
    if (!s) return;
    const tabs = Object.assign(document.createElement('div'), { className: 'tabs' });
    for (const t of sheets()) {
      const b = button(t.name, t.id === open ? 'Double-click: Rename this sheet' : `Click: Open ${t.name}`, () => t.id !== open && go(t.id), t.id === open ? 'on' : '');
      b.ondblclick = () => {
        const input = Object.assign(document.createElement('input'), { value: t.name, className: 'sheet-name', spellcheck: false });
        const end = (keep: boolean) => {
          const name = input.value.trim();
          if (keep && name && name !== t.name) {
            const doc = host.doc();
            host.commit({ ...doc, sheets: (doc.sheets ?? []).map((x) => (x.id === t.id ? { ...x, name } : x)) });
          }
          show();
        };
        input.onkeydown = (e) => (e.stopPropagation(), e.key === 'Enter' ? end(true) : e.key === 'Escape' ? end(false) : undefined);
        input.onblur = () => end(true);
        b.replaceWith(input);
        input.focus();
        input.select();
      };
      tabs.append(b);
    }
    tabs.append(button('+', 'Click: New sheet of the selected objects (else all shown), views placed by themselves', () => add()));
    const paper = Object.assign(document.createElement('select'), { title: 'Paper size', onchange: () => change((x) => ({ ...x, paper: paper.value as Paper })) });
    paper.append(...Object.keys(PAPERS).map((k) => Object.assign(document.createElement('option'), { value: k, textContent: k, selected: k === s.paper })));
    const lying = segmented([['portrait', 'Portrait'], ['landscape', 'Landscape']], s.landscape ? 'landscape' : 'portrait', (v) => change((x) => ({ ...x, landscape: v === 'landscape' })));
    const parts: Node[] = [tabs, paper, lying];
    const v = chosen?.kind === 'view' ? s.views.find((x) => x.id === chosen!.id) : undefined;
    if (v) {
      const dir = Object.assign(document.createElement('select'), { title: 'Seen from', onchange: () => changeView(v.id, (x) => ({ ...x, dir: dir.value as ViewDir })) });
      dir.append(...(['front', 'back', 'top', 'bottom', 'left', 'right', 'iso'] as ViewDir[]).map((d) => Object.assign(document.createElement('option'), { value: d, textContent: d === 'iso' ? 'Angled' : `From the ${d}`, selected: d === v.dir })));
      const scale = Object.assign(document.createElement('input'), { className: 'scale', value: scaleText(v.scale), title: 'Scale (1:2, 2:1 …): Enter keeps it; dragging a corner of the view changes it too (Alt: any scale)', spellcheck: false });
      scale.onkeydown = (e) => {
        e.stopPropagation();
        if (e.key !== 'Enter') return;
        const k = parseScale(scale.value);
        if (k) change((s) => ({ ...s, views: scaledViews(s.views, v.id, k) }));
        else scale.select();
      };
      const hidden = Object.assign(document.createElement('label'), { className: 'check', title: v.hidden ? 'Click: Leave hidden edges out' : 'Click: Show hidden edges, thin dashed' });
      hidden.append(Object.assign(document.createElement('input'), { type: 'checkbox', checked: v.hidden, onchange: () => changeView(v.id, (x) => ({ ...x, hidden: !x.hidden })) }), document.createTextNode('Hidden lines'));
      parts.push(dir, scale, hidden);
    }
    parts.push(deleteButton(`Click: Delete the sheet ${s.name} (undo brings it back)`, () => remove(s.id)));
    parts.push(button('PDF', 'Click: Export all sheets as one PDF (true size when printed at 100 %)', () => void exportAs('pdf')), button('SVG', 'Click: Export this sheet as SVG (true size, mm)', () => void exportAs('svg')), closeButton('Close: back to the model', close));
    bar.replaceChildren(...parts);
    host.place(bar);
  }

  /** Every sheet (`svg`: the open one) as a file, once all its views are worked out. */
  async function exportAs(format: 'pdf' | 'svg') {
    const all = sheets();
    const of = format === 'svg' ? [sheet()!] : all;
    for (let tries = 0; tries < 600; tries++) {
      const pages = of.map((s) => pageOf(s, all));
      if (pages.every((p) => !p.waiting)) {
        const name = format === 'svg' ? `${host.name()} ${of[0].name}` : host.name();
        if (format === 'svg') host.download(new Blob([pageSvg(pages[0].page)], { type: 'image/svg+xml' }), `${name}.svg`);
        else host.download(new Blob([pagesPdf(pages.map((p) => p.page))], { type: 'application/pdf' }), `${name}.pdf`);
        return host.notify(`Exported ${format === 'pdf' ? `${of.length} sheet${of.length === 1 ? '' : 's'} as one PDF` : `${of[0].name} as SVG`}`);
      }
      await new Promise((r) => setTimeout(r, 100));
    }
    host.notify('Export: the views are still being worked out, try again in a moment', true);
  }

  /** Opens sheet `id`. */
  function go(id: string) {
    const s = sheets().find((x) => x.id === id);
    if (!s) return;
    const first = !open;
    open = id;
    chosen = null;
    if (!bar.isConnected) {
      document.body.append(bar);
      host.viewer.el.addEventListener('pointerdown', press, { capture: true });
      host.viewer.el.addEventListener('dblclick', twice, { capture: true });
      addEventListener('keydown', keys, { capture: true });
    }
    if (first) host.enter(paperSize(s));
    show();
  }

  /** Deletes sheet `id` and its sketches; another one opens, else the model shows again. */
  function remove(id: string) {
    const doc = host.doc();
    const left = (doc.sheets ?? []).filter((s) => s.id !== id);
    // the last one left opens (none: drawing again closes the workspace)
    [open, chosen] = [left.at(-1)?.id ?? open, null];
    host.commit({ ...doc, sheets: left, sketches: doc.sketches.filter((k) => !(k.plane.kind === 'sheet' && k.plane.sheet === id)) });
  }

  /** A new sheet of the selection, opened. */
  function add() {
    const id = host.newSheet();
    if (id) go(id);
  }

  function close() {
    if (!open) return;
    open = null;
    chosen = null;
    bar.remove();
    host.viewer.el.removeEventListener('pointerdown', press, { capture: true });
    host.viewer.el.removeEventListener('dblclick', twice, { capture: true });
    removeEventListener('keydown', keys, { capture: true });
    host.viewer.setPaper(null, null);
    host.leave();
  }

  return {
    /** What can be done on the paper, for the hint bar. */
    hint: 'Drag a view or text to move it (projected views stay in line with the front) · drag a selected view\'s corner: its scale ([Alt] any) · double-click a text: edit it, empty paper: a new text · [Del] removes · drawing tools draw on the paper · right-drag pans, wheel zooms',
    /** The open sheet's id (null: the model is shown). */
    get open() {
      return open;
    },
    /** The toolbar button: the selection's sheet (made if there is none), else the last one; again: back to the model. */
    toggle() {
      if (open) return close();
      const of = host.selection();
      const mine = of.length ? sheets().find((s) => s.views.some((v) => v.of.length === of.length && v.of.every((id) => of.includes(id)))) : sheets().at(-1);
      if (mine) go(mine.id);
      else add();
    },
    close,
    /** The design changed (or was built): the open sheet drawn again; its views asked anew where their bodies changed. */
    changed() {
      // views of objects all deleted go with them (into the same undo step)
      const doc = host.doc();
      const there = new Set([...doc.bodies, ...doc.groups].map((o) => o.id));
      const gone = (v: SheetView) => !v.of.some((id) => there.has(id));
      if ((doc.sheets ?? []).some((s) => s.views.some(gone))) return host.commit({ ...doc, sheets: doc.sheets!.map((s) => ({ ...s, views: s.views.filter((v) => !gone(v)) })) }, true);
      if (!open) return;
      if (!sheet()) return close();
      if (lines.size > 200) lines.clear(); // old versions' views
      show();
    },
  };
}
