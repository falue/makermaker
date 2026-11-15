import { strToU8, zipSync } from 'fflate';
import { Vector3 } from 'three';
import type { DrawnProfile } from '../doc/profiles';
import { fieldOf, filled, frame, FRAME, movedViews, newView, scaledViews, nearestScale, paperSize, titleBlockOf, variables, withBlock, withValue } from '../doc/sheets';
import { picturesFrom } from './titleBlocks';
import { newId } from '../doc/sample';
import type { Doc, Sheet, SheetText, SheetView, ViewCut } from '../doc/types';
import type { TextStyle } from '../doc/text';
import { boxOf, sketchCuts } from '../io/cutfile';
import { mapCut, pageDxf, pagesPdf, pageSvg, placedView, type Page } from '../io/drawings';
import type { PaperOverlay } from '../viewer/paper';
import { pixelsOf } from '../io/raster';
import { paramLookup } from '../doc/resolve';
import { cssFont, layout, linesBox, PLAIN_TEXT, withParams } from '../doc/text';
import { fromBase64 } from './fonts';
import { editInPlace, measureWidth } from './textStyle';
import type { ViewDrawing } from '../kernel/drawing';
import { pressed, role } from './keys';

type P2 = [number, number];
type Box = [number, number, number, number];

/** What the Drawings workspace needs from the app. */
export interface DrawingsHost {
  doc(): Doc;
  commit(next: Doc, join?: boolean): void;
  /** The panels drawn again (what is selected on the paper changed). */
  refresh(): void;
  /** A view as the model is built now (its bodies, section and joints) and what it depends on; null: nothing of it built. */
  project(v: SheetView): { key: string; drawing: () => Promise<ViewDrawing> } | null;
  /** The shapes of the sketches on sheet `id` (resolved, plane mm). */
  sheetShapes(id: string): DrawnProfile[];
  /** The selected bodies and groups. */
  selection(): string[];
  /** A new sheet of the selection (the `drawing` command); its id, or null (said why). */
  newSheet(): string | null;
  /** Front, top, side and angled views of objects `ids` for sheet `s`, laid out on its paper (see `autoSheet`); null: nothing to draw. */
  viewsFor(ids: string[], s: Sheet): SheetView[] | null;
  viewer: {
    el: HTMLElement;
    activeTool: unknown;
    setPaper(id: string | null, page: Page | null, overlay?: PaperOverlay): void;
    pointOnPlane(e: MouseEvent, at: Vector3, n: Vector3): Vector3 | null;
    pixelsPerMm(at: Vector3): number;
    toScreen(p: Vector3): [number, number];
  };
  /** Opening and closing the workspace: the camera onto the paper, or back (and the model shown again). */
  enter(size: P2): void;
  leave(): void;
  download(blob: Blob, name: string): void;
  name(): string;
  notify(text: string, bad?: boolean): void;
}

/** The look of selection on the paper: its handles' reach, how near a dragged view snaps (px); degrees a turning point's pixel turns, and its steps. */
const PICK = { px: 8, snap: 6, orbit: 0.5, orbitStep: 5 };

/** What lies on the paper: a view, a text, a title block text holding a value (`hdr:` and its id), or the rest of the title block (`BLOCK`). */
type Hit = { kind: 'view' | 'text' | 'field' | 'block'; id: string };
/** The title block's id among what is selected on the paper. */
const BLOCK = 'title-block';

/** The Drawings workspace (see STATUS "Drawings plan"): the open sheet on the paper in the view. */
export function drawingsUI(host: DrawingsHost) {
  let open: string | null = null;
  /** The views and texts selected on the open sheet (none: the sheet itself). */
  let chosen: string[] = [];
  /** The sheets selected in the Drawings tab (the open one among them; several: their settings set together). */
  let pages: string[] = [];
  /** The Text tool on: the next click on the paper places a text. */
  let placing = false;
  /** The paper's own pointer, key and drop handlers are on. */
  let listening = false;
  /** Drawing mode: a page open, or none yet (`empty` shows instead). */
  let active = false;
  /** The page open last: the switch opens it again (kept in the design when saved, `Doc.openSheet`). */
  let last: string | null = null;
  /** What drawing mode shows while the design has no pages. */
  const empty = Object.assign(document.createElement('div'), { className: 'drawings-empty' });
  empty.append(
    Object.assign(document.createElement('p'), { textContent: 'No pages yet' }),
    Object.assign(document.createElement('button'), { className: 'primary', textContent: 'New page', title: 'Click: A page of the selected objects (else all shown), its drawings placed by themselves', onclick: () => add() }),
  );
  /** Views by what they depend on (see `project`), asked once. */
  const lines = new Map<string, ViewDrawing | Promise<ViewDrawing>>();
  /** Where each view and text lies on the open sheet (paper mm), as last drawn. */
  let boxes = new Map<string, Box>();

  const sheets = () => host.doc().sheets ?? [];
  /** A sheet's border and title block (see `frame`). */
  const borderOf = (s: Sheet) => frame(s, titleBlockOf(host.doc(), s.titleBlock));
  const sheet = () => sheets().find((s) => s.id === open);
  const changeSheet = (id: string, fn: (s: Sheet) => Sheet, join = false) => {
    const doc = host.doc();
    host.commit({ ...doc, sheets: (doc.sheets ?? []).map((s) => (s.id === id ? fn(s) : s)) }, join);
  };
  const change = (fn: (s: Sheet) => Sheet, join = false) => open && changeSheet(open, fn, join);
  const changeText = (id: string, fn: (t: SheetText) => SheetText, join = false) => change((s) => ({ ...s, texts: s.texts.map((t) => (t.id === id ? fn(t) : t)) }), join);

  /** A view's drawing: its locked one, else asked once per state of what it shows. */
  /** Per view: the drawing last shown (it stands in while the next is worked out: nothing flickers), and whether one is being worked out. */
  const lastShown = new Map<string, ViewDrawing>();
  const busy = new Set<string>();
  /** Texts of the open page shown in another look while it is being chosen (scrubbed, picked; not kept yet). */
  let textLook: { ids: string[]; patch: Partial<TextStyle> } | null = null;
  /** A view being turned by its blue point: its turn so far (kept when let go). */
  let live: { id: string; orbit: [number, number] } | null = null;
  /**
   * A view's drawing: its locked one, else asked once per state of what it shows (being turned: as turned now), one
   * at a time per view; null: its last one is still being worked out (the newest is asked once that one is in).
   */
  const linesOf = (v: SheetView): ViewDrawing | Promise<ViewDrawing> | null => {
    if (v.locked) return v.locked;
    const asked = host.project(live?.id === v.id ? { ...v, orbit: live.orbit } : v);
    if (!asked) return { lines: [], hatch: [] };
    const got = lines.get(asked.key);
    if (got) return got;
    if (busy.has(v.id)) return null;
    busy.add(v.id);
    const p = asked.drawing();
    lines.set(asked.key, p);
    void p.then((l) => (lines.set(asked.key, l), busy.delete(v.id), show()));
    return p;
  };
  /** A view's drawing to show (`fresh`: the one for what it shows now; else its last one stands in). */
  const viewLines = (v: SheetView): { drawing: ViewDrawing | null; fresh: boolean } => {
    const l = linesOf(v);
    if (l && !(l instanceof Promise)) return lastShown.set(v.id, l), { drawing: l, fresh: true };
    return { drawing: lastShown.get(v.id) ?? null, fresh: false };
  };

  /** A sheet as it goes on paper, where its views and texts lie, and how many views are still being worked out (left out). */
  const pageOf = (s: Sheet, all: Sheet[]): { page: Page; boxes: Map<string, Box>; waiting: number } => {
    const out = new Map<string, Box>();
    let waiting = 0;
    const border = borderOf(s);
    const drawn = [...border.lines.map((pts) => ({ hole: false, pts, curves: pts.slice(1).map(() => null), open: true })), ...sketchCuts(host.sheetShapes(s.id)).map((c) => mapCut(c, ([x, y]) => [x, -y]))].map((cut) => ({ cut, pen: 'drawn' as const }));
    const views = s.views.flatMap((v) => {
      const { drawing: l, fresh } = viewLines(v);
      if (!fresh) waiting++;
      if (!l) return [];
      const placed = placedView(v, l);
      if (placed.length) out.set(v.id, boxOf(placed.map((p) => p.cut)) as Box);
      return placed;
    });
    // each text laid out with its variables and parameters filled in; where it lies, for picking
    const doc = host.doc();
    const params = (text: string) => withParams(text, paramLookup(doc.params), doc.units);
    const own = textLook ? s.texts.map((t) => (textLook!.ids.includes(t.id) ? { ...t, ...textLook!.patch } : t)) : s.texts;
    const texts = [...border.texts, ...own].flatMap((t) => {
      const lines = layout(filled(t.text, s, all, params), t.at, t, measureWidth).filter((l) => l.text);
      if (lines.length) out.set(t.id, linesBox(lines));
      return lines;
    });
    const [bw, bh] = titleBlockOf(host.doc(), s.titleBlock).size;
    const right = paperSize(s)[0] - FRAME.margin;
    if (bw && bh) out.set(BLOCK, [right - bw, FRAME.margin, right, FRAME.margin + bh]);
    return { page: { size: paperSize(s), lines: [...drawn, ...views], texts, images: border.images }, boxes: out, waiting };
  };

  /** The open sheet drawn on the paper, the selected views and texts marked. */
  function show() {
    const s = sheet();
    if (!s) return;
    const { page, boxes: b } = pageOf(s, sheets());
    boxes = b;
    chosen = chosen.filter((id) => s.views.some((v) => v.id === id) || s.texts.some((t) => t.id === id) || (id === BLOCK && b.has(BLOCK)));
    const one = chosen.length === 1 && s.views.some((v) => v.id === chosen[0]);
    // one drawing selected: its blue point to turn it by, in its middle
    const box = one ? b.get(chosen[0]) : undefined;
    dot = box ? [(box[0] + box[2]) / 2, (box[1] + box[3]) / 2] : null;
    host.viewer.setPaper(s.id, page, { marks: chosen.flatMap((id) => (b.has(id) ? [b.get(id)!] : [])), corners: one, dot, guides });
  }
  /** The selected drawing's turning point (paper mm), as last drawn; the lines a dragged view snapped to. */
  let dot: P2 | null = null;
  let guides: [P2, P2][] = [];

  /**
   * View `id` dragged from `from` (its box `start` then) to `at`: its box's edges and middle snap to the other views'
   * (within `PICK.snap` px), each axis on its own; the lines they meet on as guides across the paper.
   */
  function snapped(id: string, start: Box | undefined, from: P2, at: P2): P2 {
    guides = [];
    if (!start) return at;
    const [dx, dy] = [at[0] - from[0], at[1] - from[1]];
    const mine = [start[0] + dx, start[1] + dy, start[2] + dx, start[3] + dy];
    const others = [...boxes].filter(([k]) => k !== id && sheet()!.views.some((v) => v.id === k)).map(([, b]) => b);
    const reach = PICK.snap / pxPerMm();
    const [w, h] = paperSize(sheet()!);
    const out: P2 = [...at];
    for (const k of [0, 1] as const) {
      const lines = (b: number[]) => [b[k], (b[k] + b[k + 2]) / 2, b[k + 2]];
      let best: { by: number; on: number } | null = null;
      for (const o of others) for (const a of lines(mine)) for (const c of lines(o)) if (Math.abs(c - a) < reach && (!best || Math.abs(c - a) < Math.abs(best.by))) best = { by: c - a, on: c };
      if (!best) continue;
      out[k] += best.by;
      guides.push(k ? [[0, best.on], [w, best.on]] : [[best.on, 0], [best.on, h]]);
    }
    return [+out[0].toFixed(2), +out[1].toFixed(2)];
  }

  /** The selected drawing turned by dragging its blue point (`PICK.orbit` degrees a pixel, in `PICK.orbitStep` steps; Alt: any); kept when let go. */
  function orbit(e: PointerEvent, v: SheetView) {
    const [x0, y0] = [e.clientX, e.clientY];
    const label = Object.assign(document.createElement('div'), { className: 'orbit-label' });
    document.body.append(label);
    let turn = v.orbit;
    let frame = 0;
    const move = (m: PointerEvent) => {
      const step = m.altKey ? 1 : PICK.orbitStep;
      const round = (d: number) => Math.round(d / step) * step;
      turn = [round(v.orbit[0] + (m.clientX - x0) * PICK.orbit), Math.max(-90, Math.min(90, round(v.orbit[1] - (m.clientY - y0) * PICK.orbit)))];
      label.textContent = `↻ ${turn[0]}°  ↕ ${turn[1]}°`;
      Object.assign(label.style, { left: `${m.clientX + 14}px`, top: `${m.clientY + 14}px` });
      // shown turned at once (drawn anew as fast as the worker gives it)
      live = { id: v.id, orbit: turn };
      frame ||= requestAnimationFrame(() => ((frame = 0), show()));
    };
    const up = () => {
      removeEventListener('pointermove', move, { capture: true });
      removeEventListener('pointerup', up, { capture: true });
      label.remove();
      live = null;
      if (turn !== v.orbit) change((s) => ({ ...s, views: s.views.map((x) => (x.id === v.id ? { ...x, orbit: turn } : x)) }));
    };
    addEventListener('pointermove', move, { capture: true });
    addEventListener('pointerup', up, { capture: true });
  }
  /** The selection on the paper changed: drawn again, the panels too. */
  const picked = () => (show(), host.refresh());

  const paperAt = (e: MouseEvent): P2 | null => {
    const p = host.viewer.pointOnPlane(e, new Vector3(), new Vector3(0, 0, 1));
    return p && [p.x, p.y];
  };
  const pxPerMm = () => host.viewer.pixelsPerMm(new Vector3());
  /** What lies under paper point `p`: texts first (they are small), then views, then the title block (its values first). */
  const under = (p: P2): Hit | null => {
    const s = sheet()!;
    const reach = PICK.px / pxPerMm();
    const inBox = (b: Box | undefined) => b && p[0] >= b[0] - reach && p[0] <= b[2] + reach && p[1] >= b[1] - reach && p[1] <= b[3] + reach;
    const text = s.texts.find((t) => inBox(boxes.get(t.id)));
    if (text) return { kind: 'text', id: text.id };
    const view = [...s.views].reverse().find((v) => inBox(boxes.get(v.id)));
    if (view) return { kind: 'view', id: view.id };
    const field = borderOf(s).texts.find((t) => variables([t]).length && inBox(boxes.get(t.id)));
    if (field) return { kind: 'field', id: field.id };
    return inBox(boxes.get(BLOCK)) ? { kind: 'block', id: BLOCK } : null;
  };
  /** The only selected view's corner under `p`, if any. */
  const cornerAt = (p: P2) => {
    const b = chosen.length === 1 && sheet()!.views.some((v) => v.id === chosen[0]) && boxes.get(chosen[0]);
    if (!b) return false;
    const reach = PICK.px / pxPerMm();
    return [b[0], b[2]].some((x) => Math.abs(p[0] - x) < reach) && [b[1], b[3]].some((y) => Math.abs(p[1] - y) < reach);
  };

  /**
   * Moving a view or text, or resizing the selected view by a corner (its scale; standard ones unless Alt is held);
   * Shift or ⌘ / Ctrl adds one to the selection or takes it away.
   */
  function press(e: PointerEvent) {
    // the view's drawers and buttons lie over the paper: only the paper itself counts
    if (!open || e.button !== 0 || host.viewer.activeTool || !(e.target instanceof HTMLCanvasElement)) return;
    const p = paperAt(e);
    if (!p) return;
    if (placing) {
      e.stopPropagation();
      e.preventDefault(); // its focus would take the field's away
      placing = false;
      host.refresh();
      return void requestAnimationFrame(() => newText(p));
    }
    // the selected drawing's blue point: turning it
    const turning = dot && Math.hypot(p[0] - dot[0], p[1] - dot[1]) < PICK.px / pxPerMm() && sheet()!.views.find((v) => v.id === chosen[0]);
    if (turning) {
      e.stopPropagation();
      e.preventDefault();
      return orbit(e, turning);
    }
    const resizing = cornerAt(p);
    const hit = resizing ? { kind: 'view' as const, id: chosen[0] } : under(p);
    if (!hit) return chosen.length && ((chosen = []), picked());
    e.stopPropagation();
    e.preventDefault();
    // the title block: selected (the page's settings show), its values edited by a double click
    if (hit.kind === 'field' || hit.kind === 'block') return (chosen = [BLOCK]), picked();
    if (role(e, 'add') || role(e, 'addOne')) return (chosen = chosen.includes(hit.id) ? chosen.filter((id) => id !== hit.id) : [...chosen, hit.id]), picked();
    const many = chosen.includes(hit.id) && chosen.length > 1; // a click without a drag selects it alone
    if (!many) (chosen = [hit.id]), picked();
    const s = sheet()!;
    const v = s.views.find((x) => x.id === hit.id);
    const t = s.texts.find((x) => x.id === hit.id);
    const from: P2 = (v ?? t)!.at;
    const start = boxes.get(hit.id);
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
      if (v) change((s) => ({ ...s, views: movedViews(s.views, v.id, snapped(v.id, start, from, at)) }), join);
      else if (t) changeText(t.id, (x) => ({ ...x, at }), join);
    };
    // the view's own handling never sees this press: its letting go and click go nowhere else
    const swallow = (x: Event) => x.stopPropagation();
    const up = () => {
      removeEventListener('pointermove', move, { capture: true });
      removeEventListener('pointerup', up, { capture: true });
      setTimeout(() => ['pointerup', 'click'].forEach((k) => host.viewer.el.removeEventListener(k, swallow, { capture: true })));
      guides = [];
      if (many && first) chosen = [hit.id];
      picked();
    };
    ['pointerup', 'click'].forEach((k) => host.viewer.el.addEventListener(k, swallow, { capture: true }));
    addEventListener('pointermove', move, { capture: true });
    addEventListener('pointerup', up, { capture: true });
  }

  /** A double click: a text or title block value edited in place; on empty paper a new text there. */
  function twice(e: MouseEvent) {
    if (!open || host.viewer.activeTool || !(e.target instanceof HTMLCanvasElement)) return;
    const p = paperAt(e);
    if (!p) return;
    const hit = under(p);
    if (hit?.kind === 'view' || hit?.kind === 'block') return;
    e.stopPropagation();
    if (hit?.kind === 'field') return editField(hit.id);
    if (hit) return editText(hit.id);
    newText(p);
  }

  /** A new text at paper point `p`, typed in place (left empty it goes). */
  function newText(p: P2) {
    const t: SheetText = { ...PLAIN_TEXT, id: newId(), at: [+p[0].toFixed(1), +p[1].toFixed(1)], text: '' };
    change((s) => ({ ...s, texts: [...s.texts, t] }));
    editText(t.id);
  }

  /** A field over text `t` on the paper (at its first line), typing `value`: Enter (or leaving it) hands `done` what was typed, Esc what it was. */
  function editOnPaper(t: SheetText, value: string, done: (text: string) => void) {
    const r = host.viewer.el.getBoundingClientRect();
    const first = layout(value || ' ', t.at, t, measureWidth)[0].at;
    const [sx, sy] = host.viewer.toScreen(new Vector3(first[0], first[1], 0));
    const px = t.size * pxPerMm();
    editInPlace(r.left + sx, r.top + sy - px * 1.15, px, t, value, (text) => (done(text), show()));
  }

  /** Text `id` edited on the paper; left empty it goes. */
  function editText(id: string) {
    const t = sheet()?.texts.find((x) => x.id === id);
    if (!t) return;
    editOnPaper(t, t.text, (text) => {
      if (!text.trim()) change((s) => ({ ...s, texts: s.texts.filter((x) => x.id !== id) }), !t.text);
      else if (text !== t.text) changeText(id, (x) => ({ ...x, text }));
    });
  }

  /** The value of title block text `id`'s (first) variable edited on the paper. */
  function editField(id: string) {
    const s = sheet()!;
    const t = borderOf(s).texts.find((x) => x.id === id)!;
    const key = variables([t])[0];
    editOnPaper(t, fieldOf(s, key), (text) => text !== fieldOf(s, key) && change((x) => withValue(x, key, text)));
  }

  /** Delete removes the selected views and texts; Deselect (Esc) lets go of them. */
  function keys(e: KeyboardEvent) {
    if (placing && pressed(e, 'cancel')) return e.stopPropagation(), (placing = false), picked();
    if (!open || !chosen.length || (e.target as HTMLElement).closest('input, textarea, select')) return;
    if (pressed(e, 'deselect')) return e.stopPropagation(), (chosen = []), picked();
    if (!pressed(e, 'delete')) return;
    e.stopPropagation();
    e.preventDefault();
    removeViews(chosen);
  }

  /** Views and texts `ids` of the open sheet deleted. */
  function removeViews(ids: string[]) {
    chosen = chosen.filter((id) => !ids.includes(id));
    change((s) => ({ ...s, views: s.views.filter((v) => !ids.includes(v.id)), texts: s.texts.filter((t) => !ids.includes(t.id)) }));
  }

  /** Every shown sheet, once all their views are worked out: one PDF, or an SVG or DXF each (several in a ZIP). */
  async function exportAs(format: 'pdf' | 'svg' | 'dxf') {
    const all = sheets();
    const of = all.filter((s) => !s.hidden);
    if (!of.length) return host.notify('Export: all pages are hidden', true);
    for (let tries = 0; tries < 600; tries++) {
      const laid = of.map((s) => pageOf(s, all));
      const pages = laid.map((l) => l.page);
      if (laid.every((l) => !l.waiting)) {
        const count = `${of.length} page${of.length === 1 ? '' : 's'}`;
        // the design's fonts the texts use
        const used = (host.doc().fonts ?? []).filter((font) => pages.some((p) => p.texts.some((t) => t.font === font.id)));
        if (format === 'pdf') {
          // the pictures' pixels, each once; the fonts' files and letter widths
          const srcs = [...new Set(pages.flatMap((p) => p.images.map((im) => im.src)))];
          const pixels = new Map(await Promise.all(srcs.map(async (src) => [src, await pixelsOf(src)] as const)));
          const fonts = new Map(
            await Promise.all(
              used.map(async (font) => {
                await document.fonts.load(cssFont({ ...PLAIN_TEXT, font: font.id }, 10));
                const widths = Array.from({ length: 224 }, (_, k) => measureWidth(String.fromCharCode(32 + k), { ...PLAIN_TEXT, font: font.id, size: 1000 }));
                return [font.id, { name: font.name, data: fromBase64(font.data), format: font.format, widths }] as const;
              }),
            ),
          );
          host.download(new Blob([pagesPdf(pages, pixels, fonts)], { type: 'application/pdf' }), `${host.name()}.pdf`);
          return host.notify(`Exported ${count} as one PDF`);
        }
        const faces = new Map(used.map((font) => [font.id, font]));
        const files = pages.map((p, k) => ({ name: `${host.name()} ${of[k].name}.${format}`, text: format === 'svg' ? pageSvg(p, faces) : pageDxf(p) }));
        if (files.length === 1) host.download(new Blob([files[0].text], { type: format === 'svg' ? 'image/svg+xml' : 'application/dxf' }), files[0].name);
        else host.download(new Blob([zipSync(Object.fromEntries(files.map((f) => [f.name, strToU8(f.text)])))], { type: 'application/zip' }), `${host.name()}_${format}.zip`);
        return host.notify(`Exported ${count} as ${files.length === 1 ? `one ${format.toUpperCase()}` : `${format.toUpperCase()} files in a ZIP`}`);
      }
      await new Promise((r) => setTimeout(r, 100));
    }
    host.notify('Export: the views are still being worked out, try again in a moment', true);
  }

  /** Opens sheet `id`. */
  function go(id: string) {
    const s = sheets().find((x) => x.id === id);
    if (!s) return;
    const first = !open; // from the model or from no pages: the camera onto the paper
    active = true;
    open = last = id;
    chosen = [];
    pages = [id];
    empty.remove();
    if (!listening) {
      listening = true;
      host.viewer.el.addEventListener('pointerdown', press, { capture: true });
      host.viewer.el.addEventListener('dblclick', twice, { capture: true });
      host.viewer.el.addEventListener('dragover', over);
      host.viewer.el.addEventListener('drop', drop);
      addEventListener('keydown', keys, { capture: true });
    }
    if (first) host.enter(paperSize(s));
    show();
  }

  /** Objects dragged from the Objects tab (their ids as JSON text) over the open page: they may be dropped; files too (pictures for its title block). */
  const objectsIn = (e: DragEvent) => open && e.dataTransfer?.types.includes('text/plain') && !e.dataTransfer.types.includes('Files');
  const filesIn = (e: DragEvent) => open && e.dataTransfer?.types.includes('Files');
  function over(e: DragEvent) {
    if (objectsIn(e) || filesIn(e)) e.preventDefault();
  }
  /**
   * Dropped onto the open page: objects get their own front, top, side and angled views, their middle where they land,
   * selected; picture files go into its title block where they land (elsewhere on the paper: said where they go).
   */
  function drop(e: DragEvent) {
    if (!objectsIn(e) && !filesIn(e)) return;
    e.preventDefault();
    e.stopPropagation(); // not the app's drop (it opens files)
    const s = sheet()!;
    const p = paperAt(e);
    if (filesIn(e)) {
      const b = boxes.get(BLOCK);
      if (!p || !b || p[0] < b[0] || p[0] > b[2] || p[1] < b[1] || p[1] > b[3]) return host.notify('Drop pictures onto the title block (or into its editor: ✎ in the page settings)', true);
      const block = titleBlockOf(host.doc(), s.titleBlock);
      void picturesFrom([...e.dataTransfer!.files], block.size[1], [+(p[0] - b[0]).toFixed(1), +(p[1] - b[1]).toFixed(1)], host.notify).then((added) => {
        const now = titleBlockOf(host.doc(), s.titleBlock);
        if (added.length) host.commit(withBlock(host.doc(), { ...now, images: [...now.images, ...added] }));
      });
      return;
    }
    const ids = JSON.parse(e.dataTransfer!.getData('text/plain')) as string[];
    const views = p && host.viewsFor(ids, s);
    if (!views) return host.notify('Nothing to draw of what was dropped', true);
    const mid = [0, 1].map((k) => views.reduce((n, v) => n + v.at[k], 0) / views.length);
    const placed = views.map((v) => ({ ...v, at: [+(v.at[0] + p[0] - mid[0]).toFixed(2), +(v.at[1] + p[1] - mid[1]).toFixed(2)] as P2 }));
    chosen = placed.map((v) => v.id);
    change((x) => ({ ...x, views: [...x.views, ...placed] }));
  }

  /** A new sheet of the selection, opened. */
  function add() {
    const id = host.newSheet();
    if (id) go(id), host.refresh();
  }

  /** Drawing mode without pages: the model hidden, `empty` over the view. */
  function noPages() {
    active = true;
    open = null;
    [chosen, pages] = [[], []];
    host.enter([420, 297]);
    host.viewer.setPaper(null, null);
    host.viewer.el.append(empty);
    host.refresh();
  }

  function close() {
    if (!active) return;
    active = false;
    open = null;
    chosen = [];
    empty.remove();
    placing = false;
    listening = false;
    host.viewer.el.removeEventListener('pointerdown', press, { capture: true });
    host.viewer.el.removeEventListener('dblclick', twice, { capture: true });
    host.viewer.el.removeEventListener('dragover', over);
    host.viewer.el.removeEventListener('drop', drop);
    removeEventListener('keydown', keys, { capture: true });
    host.viewer.setPaper(null, null);
    host.leave();
  }

  return {
    /** What can be done on the paper, for the hint bar. */
    hint: "Drag a view or text to move it (projected views stay in line with the front) · [Shift] or [⌘] click: add one · drag a selected view's corner: its scale ([Alt] any) · double-click a text or title block value: edit it, empty paper: a new text · [Del] removes · drawing tools draw on the paper · right-drag pans, wheel zooms",
    /** The open sheet's id (null: the model is shown). */
    get open() {
      return open;
    },
    /** The views and texts selected on the open sheet. */
    get chosen() {
      return chosen;
    },
    /** The sheets selected in the Drawings tab. */
    get pages() {
      return pages;
    },
    /** The toolbar button: the selection's sheet (made if there is none), else the last one; again: back to the model. */
    /** Drawing mode, from the model or back to it (the toolbar button): the page open last, else the first, else none yet; it never makes one. */
    toggle() {
      if (active) return close();
      const s = sheets().find((x) => x.id === (last ?? host.doc().openSheet)) ?? sheets()[0];
      if (s) go(s.id);
      else noPages();
    },
    /** The open page's paper (mm, as it lies), for Fit; null: none open. */
    paper: (): P2 | null => (sheet() ? paperSize(sheet()!) : null),
    /** Texts `ids` of the open page shown in look `patch` at once (null: as they are). */
    previewTexts(ids: string[], patch: Partial<TextStyle> | null) {
      textLook = patch && { ids, patch };
      show();
    },
    /** The Text tool on (see `placing`), and switching it (the toolbar's Text). */
    get placing() {
      return placing;
    },
    placeText() {
      placing = !placing;
      host.refresh();
    },
    /** Whether drawing mode is on (a page open or none yet). */
    get active() {
      return active;
    },
    /** The page open last (see `last`). */
    get last() {
      return last;
    },
    add,
    close,
    /**
     * Sheet `id` opened (if it was not) and `view` selected on it as in a list (`how`: Shift a range, ⌘ / Ctrl one
     * more or less), null: the sheet itself.
     */
    pick(id: string, view: string | null, how: boolean | 'range' = false) {
      // pages: Shift a range, ⌘ / Ctrl one more or less; the open one stays open
      if (!view && how && open) {
        const order = sheets().map((s) => s.id);
        const last = pages.at(-1) ?? open;
        const [a, b] = [order.indexOf(last), order.indexOf(id)].sort((x, y) => x - y);
        pages = how === 'range' ? [...new Set([...pages, ...order.slice(a, b + 1)])] : pages.includes(id) ? pages.filter((x) => x !== id) : [...pages, id];
        if (!pages.length) pages = [open];
        chosen = [];
        return picked();
      }
      if (id !== open) go(id);
      pages = [id];
      const order = sheet()?.views.map((v) => v.id) ?? [];
      const last = chosen.at(-1);
      if (!view) chosen = [];
      else if (how === 'range' && last && order.includes(last)) {
        const [a, b] = [order.indexOf(last), order.indexOf(view)].sort((x, y) => x - y);
        chosen = [...new Set([...chosen, ...order.slice(a, b + 1)])];
      } else if (how) chosen = chosen.includes(view) ? chosen.filter((x) => x !== view) : [...chosen, view];
      else chosen = [view];
      picked();
    },
    /** Views `ids` of the open sheet locked (their lines kept as they are now) or following the model again. */
    async lock(ids: string[], on: boolean) {
      const s = sheet();
      if (!s) return;
      const views = s.views.filter((v) => ids.includes(v.id));
      const got = new Map(await Promise.all(views.map(async (v) => [v.id, on ? ((await linesOf(v)) ?? lastShown.get(v.id) ?? { lines: [], hatch: [] }) : null] as const)));
      changeSheet(s.id, (x) => ({ ...x, views: x.views.map((v) => (got.has(v.id) ? { ...v, locked: got.get(v.id)! } : v)) }));
    },
    removeViews,
    exportAs,
    /** The drawings the Section view and Joint animation drawers set: the selected ones, else all on the open page (locked ones left out). */
    targets(): SheetView[] {
      const views = sheet()?.views ?? [];
      const picked = views.filter((v) => chosen.includes(v.id));
      return (picked.length ? picked : views).filter((v) => !v.locked);
    },
    /** The target drawings' section (see `targets`) changed by `fn`; `join`: into the last undo step (a drag). */
    setCut(fn: (c: ViewCut) => ViewCut, join = false) {
      const ids = this.targets().map((v) => v.id);
      if (ids.length) change((s) => ({ ...s, views: s.views.map((v) => (ids.includes(v.id) ? { ...v, cut: fn(v.cut) } : v)) }), join);
    },
    /** Joint `id` at `value` (degrees or mm) in the target drawings; `join`: into the last undo step (a drag). */
    setJoint(id: string, value: number, join = false) {
      const ids = this.targets().map((v) => v.id);
      if (ids.length) change((s) => ({ ...s, views: s.views.map((v) => (ids.includes(v.id) ? { ...v, joints: { ...v.joints, [id]: value } } : v)) }), join);
    },
    /** A drawing added to sheet `id` (see `newView`), opened and selected. */
    addView(id: string) {
      const s = sheets().find((x) => x.id === id);
      if (!s) return;
      const v = newView(s);
      changeSheet(id, (x) => ({ ...x, views: [...x.views, v] }));
      go(id);
      chosen = [v.id];
      picked();
    },
    /** Drawings `ids` (from any sheets) moved onto sheet `to`, where they lie on the paper; it opens with them selected. */
    moveViews(ids: string[], to: string) {
      const doc = host.doc();
      const moving = (doc.sheets ?? []).flatMap((s) => (s.id === to ? [] : s.views.filter((v) => ids.includes(v.id))));
      if (!moving.length) return;
      host.commit({ ...doc, sheets: doc.sheets!.map((s) => (s.id === to ? { ...s, views: [...s.views, ...moving] } : { ...s, views: s.views.filter((v) => !ids.includes(v.id)) })) });
      go(to);
      chosen = moving.map((v) => v.id);
      picked();
    },
    /** Deletes sheet `id` and its sketches; deleting the open one opens another, else the model shows again. */
    remove(id: string) {
      const doc = host.doc();
      const left = (doc.sheets ?? []).filter((s) => s.id !== id);
      if (id === open) [open, chosen] = [left.at(-1)?.id ?? open, []];
      host.commit({ ...doc, sheets: left, sketches: doc.sketches.filter((k) => !(k.plane.kind === 'sheet' && k.plane.sheet === id)) });
    },
    /** The design changed (or was built): the open sheet drawn again; its views asked anew where their bodies changed. */
    changed() {
      // views of objects all deleted go with them (into the same undo step); those showing new objects or locked stay
      const doc = host.doc();
      const there = new Set([...doc.bodies, ...doc.groups].map((o) => o.id));
      const gone = (v: SheetView) => !v.fresh && !v.locked && !v.show.some((id) => there.has(id));
      if ((doc.sheets ?? []).some((s) => s.views.some(gone))) return host.commit({ ...doc, sheets: doc.sheets!.map((s) => ({ ...s, views: s.views.filter((v) => !gone(v)) })) }, true);
      if (!active) return;
      // the open page gone: the last one opened (else the first), else none left
      const now = sheet();
      if (!now) {
        const next = sheets().find((s) => s.id === last) ?? sheets()[0];
        if (next) return go(next.id);
        if (open) noPages();
        return;
      }
      pages = pages.filter((id) => doc.sheets?.some((s) => s.id === id));
      if (!pages.length) pages = [now.id];
      if (lines.size > 200) lines.clear(); // old versions' views
      show();
    },
  };
}
