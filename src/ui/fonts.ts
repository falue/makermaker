import { fontMetrics } from '../io/sfnt';
import type { FontFile } from '../doc/types';
import { OSIFONT } from '../doc/text';
import osifontUrl from '../assets/fonts/osifont-lgpl3fe.ttf?url';
import { closeButton } from './icons';
import { pressed } from './keys';

/** Fonts named first when adding one: DIN, then the common web fonts. */
const FIRST = ['DIN', 'Arial', 'Helvetica', 'Helvetica Neue', 'Verdana', 'Tahoma', 'Trebuchet MS', 'Georgia', 'Times New Roman', 'Courier New', 'Gill Sans', 'Futura', 'Avenir', 'Optima', 'Palatino', 'Roboto', 'Open Sans', 'Lato', 'Source Sans Pro'];

/** The design's fonts registered with the browser (by id), so texts can be drawn and measured in them. */
const registered = new Set<string>();

/** Base64 to bytes and back. */
export const fromBase64 = (b64: string) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
const toBase64 = (bytes: Uint8Array) => {
  let out = '';
  for (let k = 0; k < bytes.length; k += 0x8000) out += String.fromCharCode(...bytes.subarray(k, k + 0x8000));
  return btoa(out);
};

/** The design's fonts usable for texts (CSS family `mm-` and its id); `loaded`: once one has come in (texts drawn again). */
export function useFonts(fonts: FontFile[], loaded: () => void) {
  for (const f of fonts) {
    if (registered.has(f.id)) continue;
    registered.add(f.id);
    const face = new FontFace(`mm-${f.id}`, fromBase64(f.data));
    document.fonts.add(face);
    void face.load().then(loaded, () => {});
  }
}

/** osifont, shipped with the app (see `OSIFONT`), once fetched: its file, for exports. */
let shipped: FontFile | null = null;
export const shippedFont = () => shipped;
/** osifont fetched and made usable for texts; `loaded`: once it has come in. */
export async function useShipped(loaded: () => void) {
  const bytes = new Uint8Array(await (await fetch(osifontUrl)).arrayBuffer());
  shipped = { id: OSIFONT, name: 'osifont', data: toBase64(bytes), format: 'truetype' };
  useFonts([shipped], loaded);
}

/** Font file `bytes`: a collection's (TTC) face named `postscript` taken out as a font of its own; its kind. */
export function fontFile(bytes: Uint8Array, postscript = ''): { data: Uint8Array; format: FontFile['format'] } | null {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const tag = (at: number) => String.fromCharCode(...bytes.subarray(at, at + 4));
  const kind = (at: number): FontFile['format'] => (tag(at) === 'OTTO' ? 'opentype' : 'truetype');
  if (tag(0) !== 'ttcf') return ['OTTO', 'true', '\u0000\u0001\u0000\u0000'].includes(tag(0)) ? { data: bytes, format: kind(0) } : null;
  const faces = Array.from({ length: view.getUint32(8) }, (_, k) => view.getUint32(12 + 4 * k));
  /** A face's tables: tag, checksum, offset, length. */
  const tables = (at: number) => Array.from({ length: view.getUint16(at + 4) }, (_, k) => ({ tag: tag(at + 12 + 16 * k), sum: view.getUint32(at + 16 + 16 * k), off: view.getUint32(at + 20 + 16 * k), len: view.getUint32(at + 24 + 16 * k) }));
  /** A face's PostScript name (name table, id 6, Windows or Mac). */
  const nameOf = (at: number) => {
    const t = tables(at).find((x) => x.tag === 'name');
    if (!t) return '';
    const [count, strings] = [view.getUint16(t.off + 2), t.off + view.getUint16(t.off + 4)];
    for (let k = 0; k < count; k++) {
      const r = t.off + 6 + 12 * k;
      if (view.getUint16(r + 6) !== 6) continue;
      const [len, off] = [view.getUint16(r + 8), strings + view.getUint16(r + 10)];
      const raw = bytes.subarray(off, off + len);
      return view.getUint16(r) === 3 ? String.fromCharCode(...Array.from({ length: len / 2 }, (_, i) => (raw[2 * i] << 8) | raw[2 * i + 1])) : String.fromCharCode(...raw);
    }
    return '';
  };
  const at = faces.find((o) => nameOf(o) === postscript) ?? faces[0];
  // a font of its own: its header, its table records (offsets anew), its tables (each on 4 bytes)
  const list = tables(at);
  const head = 12 + 16 * list.length;
  const size = list.reduce((n, t) => n + ((t.len + 3) & ~3), head);
  const out = new Uint8Array(size);
  const w = new DataView(out.buffer);
  out.set(bytes.subarray(at, at + 12));
  let next = head;
  list.forEach((t, k) => {
    out.set(bytes.subarray(at + 12 + 16 * k, at + 16 + 16 * k), 12 + 16 * k);
    w.setUint32(16 + 16 * k, t.sum);
    w.setUint32(20 + 16 * k, next);
    w.setUint32(24 + 16 * k, t.len);
    out.set(bytes.subarray(t.off, t.off + t.len), next);
    next += (t.len + 3) & ~3;
  });
  return { data: out, format: kind(at) };
}

/** A font as the browser's Local Font Access lists it (Chromium). */
type LocalFont = { family: string; fullName: string; style: string; postscriptName: string; blob(): Promise<Blob> };

/** Font family `family` from this computer (its regular face), to keep in a design; null: not there, or the browser does not let the page see it. */
export async function systemFont(family: string): Promise<Omit<FontFile, 'id'> | null> {
  const query = (window as unknown as { queryLocalFonts?: () => Promise<LocalFont[]> }).queryLocalFonts;
  const faces = (await query?.().catch(() => []))?.filter((f) => f.family === family) ?? [];
  const face = faces.find((f) => /^(regular|normal|roman|book)$/i.test(f.style)) ?? faces[0];
  if (!face) return null;
  const file = fontFile(new Uint8Array(await (await face.blob()).arrayBuffer()), face.postscriptName);
  return file && { name: family, data: toBase64(file.data), format: file.format };
}

/** Families tried, in order, for letters PDF's built-in fonts lack: wide ones first, then by script (macOS, Windows, Linux). */
const FALLBACKS = ['Arial Unicode MS', 'Noto Sans', 'DejaVu Sans', 'Segoe UI', 'Arial', 'Helvetica Neue', 'Lucida Grande', 'PingFang SC', 'Hiragino Sans', 'Apple SD Gothic Neo', 'Microsoft YaHei', 'Yu Gothic', 'Malgun Gothic', 'Noto Sans CJK SC', 'Nirmala UI', 'Kohinoor Devanagari', 'Apple Symbols', 'Segoe UI Symbol'];

/**
 * A font from this computer with every one of `letters` (the first of `FALLBACKS` that has them all, else the one with
 * the most); null: none has any, or the browser does not let the page see its fonts.
 */
export async function fallbackFont(letters: string[]): Promise<{ name: string; data: Uint8Array; format: FontFile['format'] } | null> {
  const query = (window as unknown as { queryLocalFonts?: () => Promise<LocalFont[]> }).queryLocalFonts;
  const all = (await query?.().catch(() => [])) ?? [];
  let best: { name: string; data: Uint8Array; format: FontFile['format']; has: number } | null = null;
  for (const family of FALLBACKS) {
    const faces = all.filter((f) => f.family === family);
    const face = faces.find((f) => /^(regular|normal|roman|book)$/i.test(f.style)) ?? faces[0];
    const file = face && fontFile(new Uint8Array(await (await face.blob()).arrayBuffer()), face.postscriptName);
    if (!file) continue;
    const m = fontMetrics(file.data);
    const has = letters.filter((ch) => m.glyph(ch.codePointAt(0)!)).length;
    if (has > (best?.has ?? 0)) best = { name: family, ...file, has };
    if (has === letters.length) break;
  }
  return best && { name: best.name, data: best.data, format: best.format };
}

/**
 * Picks a font to add: from the fonts on this computer (DIN and the common web fonts first, a filter narrows them; the
 * browser asks once to let the page see them), or from a TrueType / OpenType file. Resolves with it, or null.
 */
export function pickFont(): Promise<Omit<FontFile, 'id'> | null> {
  return new Promise((done) => {
    const make = <K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> = {}, ...children: (Node | string)[]): HTMLElementTagNameMap[K] => {
      const el = Object.assign(document.createElement(tag), props);
      el.append(...children);
      return el;
    };
    const end = (font: Omit<FontFile, 'id'> | null) => {
      dialog.remove();
      removeEventListener('keydown', keys, { capture: true });
      done(font);
    };
    const keys = (e: KeyboardEvent) => pressed(e, 'cancel') && (e.stopImmediatePropagation(), end(null));
    const take = (bytes: Uint8Array, name: string, postscript = '') => {
      const file = fontFile(bytes, postscript);
      if (!file) return (note.textContent = `${name}: not a TrueType or OpenType font`);
      end({ name, data: toBase64(file.data), format: file.format });
    };
    const note = make('p', { className: 'hint' });
    const filter = make('input', { className: 'filter', placeholder: 'Filter fonts', spellcheck: false });
    const list = make('div', { className: 'font-list' });
    const file = make('input', { type: 'file', accept: '.ttf,.otf,.ttc', onchange: async () => file.files?.[0] && take(new Uint8Array(await file.files[0].arrayBuffer()), file.files[0].name.replace(/\.\w+$/, '')) });
    const fromFile = make('button', { textContent: 'From a file…', title: 'Click: Add a TrueType or OpenType font file (.ttf, .otf)', onclick: () => file.click() });
    let fonts: LocalFont[] = [];
    const show = () => {
      const q = filter.value.trim().toLowerCase();
      const rank = (f: LocalFont) => {
        const k = FIRST.findIndex((n) => f.family.toLowerCase().startsWith(n.toLowerCase()));
        return k < 0 ? FIRST.length : k;
      };
      const shown = fonts.filter((f) => !q || f.fullName.toLowerCase().includes(q)).sort((a, b) => rank(a) - rank(b) || a.fullName.localeCompare(b.fullName)).slice(0, 300);
      list.replaceChildren(...shown.map((f) => make('button', { className: 'font-row', textContent: f.fullName, title: `Click: Add ${f.fullName}`, onclick: async () => take(new Uint8Array(await (await f.blob()).arrayBuffer()), f.fullName, f.postscriptName) })));
      for (const [k, el] of [...list.children].entries()) (el as HTMLElement).style.fontFamily = `"${shown[k].family}"`;
    };
    filter.oninput = show;
    const query = (window as unknown as { queryLocalFonts?: () => Promise<LocalFont[]> }).queryLocalFonts;
    const system = make('button', { textContent: 'Fonts of this computer', title: 'Click: List the fonts installed here (the browser asks once)', onclick: async () => {
      try {
        fonts = await query!();
        system.remove();
        show();
        filter.focus();
      } catch {
        note.textContent = 'The browser did not let the page see the fonts here; a font file works too.';
      }
    } });
    const dialog = make(
      'div',
      { className: 'settings add-font', onclick: (e: MouseEvent) => e.target === dialog && end(null) },
      make(
        'div',
        { className: 'box' },
        make('div', { className: 'head' }, make('h2', {}, 'Add a font'), closeButton('Close (Esc)', () => end(null))),
        make('div', { className: 'row' }, ...(query ? [system] : []), filter, fromFile),
        list,
        note,
        make('p', { className: 'hint' }, "It is kept in the design (its pages look the same on other computers) and embedded in PDFs. DIN and the common web fonts are listed first. Mind the font's licence when sharing designs."),
      ),
    );
    if (!query) note.textContent = 'This browser cannot list the fonts here: add a font file.';
    addEventListener('keydown', keys, { capture: true });
    document.body.append(dialog);
  });
}
