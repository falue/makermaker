import { GLOW_MAX, STANDARD_SECTIONS, SURFACES, toLook } from '../doc/materials';
import type { Light, Material, MaterialLook, SurfacePictures } from '../doc/types';
import { MaterialPreview, PREVIEW_SCENE } from '../viewer/preview';
import { chooseLibrary, libraryFolder, readLibrary, saveToLibrary } from '../io/materialLibrary';
import { closeButton, deleteButton, icon } from './icons';
import { pressed } from './keys';

/** What the materials dialog needs of the app. */
export interface MaterialsHost {
  /** The materials saved in the file. */
  saved(): Material[];
  /** The file's own surfaces (see `Doc.surfaces`). */
  surfaces(): SurfacePictures[];
  /** What is selected (bodies and groups), as a name; none: only saved materials can be edited. */
  target(): string | null;
  /** How the selection looks now, and its material's id if it has its own. */
  current(): { material?: string; look: MaterialLook };
  assign(material?: string): void;
  /** The selection's look changes, nothing else's: see `changeLook`; `live`: not the first of a drag (one undo step). */
  changeLook(patch: Partial<MaterialLook>, live: boolean): void;
  /** A new material of the file; its id. */
  add(look?: MaterialLook): string;
  edit(id: string, patch: Partial<MaterialLook> | { name: string }, live: boolean): void;
  remove(id: string): void;
  /** Reads MaterialX files (.mtlx, .zip, or a .mtlx with its pictures) into the file's materials. */
  importFiles(files: File[]): Promise<void>;
  exportFile(): void;
  /** Copies a material (one of the library's, `surfaces` its surfaces) into the file; its id there. */
  adopt(material: Material, surfaces: SurfacePictures[]): string;
  /** Tells the user (`error`: something went wrong). */
  say(message: string, error?: boolean): void;
  light(): Light;
}

/** Pictures of the standard materials, made by scripts/render-material-previews.mjs: they never change by themselves. */
const SHIPPED = Object.fromEntries(
  Object.entries(import.meta.glob<string>('./material-previews/*.jpg', { query: '?url', import: 'default', eager: true })).map(([path, url]) => [/([^/]+)\.jpg$/.exec(path)![1], url]),
);

const THUMBS = 'makermaker.materialThumbnails';
const OPEN_SECTIONS = 'makermaker.materialSections';
const KEEP = 300;

/** Small pictures by look and light: they stay in this browser, not in design files. */
function thumbnails() {
  const saved = JSON.parse(localStorage.getItem(THUMBS) ?? '{}') as Record<string, string>;
  return {
    get: (key: string) => saved[key],
    set(key: string, url: string) {
      if (Object.keys(saved).length >= KEEP) for (const k of Object.keys(saved)) delete saved[k];
      saved[key] = url;
      localStorage.setItem(THUMBS, JSON.stringify(saved));
    },
  };
}

/**
 * The materials dialog: the list on the left (a click gives it to what is selected), on the right the teapot and
 * the sliders. On a standard material the first move makes a copy in the file; a material of the file changes,
 * everywhere it is used. ✎ edits a material of the file without selecting it; its save button puts it into the
 * library (a folder of MaterialX files, listed under My library: a click copies one into the file). All live; × or
 * Esc closes.
 */
export function openMaterials(host: MaterialsHost, startEditing?: string) {
  const make = (tag: string, props: object = {}, ...children: (Node | string)[]) => {
    const el = Object.assign(document.createElement(tag), props);
    el.append(...children);
    return el;
  };
  const preview = new MaterialPreview();
  const cache = thumbnails();
  // nothing selected: the file's first material, so the right side shows something
  let editing = startEditing ?? (host.target() ? null : (host.saved()[0]?.id ?? null));
  const search = make('input', { className: 'mat-search', placeholder: 'Search materials', title: 'Shows the materials with this in their name', oninput: () => drawList() }) as HTMLInputElement;
  const folded = new Set<string>(JSON.parse(localStorage.getItem(OPEN_SECTIONS) ?? '[]'));
  const list = make('div', { className: 'mat-list' });
  /** Which look the sliders change when renders have their own. */
  let tab: 'view' | 'render' = 'view';
  // the picture: the 3D view's left of the slider, the rendered one right of it; only the tab's while renders have their own look
  const split = make('input', { type: 'range', min: '0', max: '100', step: '0.1', value: '50', title: 'Left: as in the 3D view. Right: rendered', oninput: () => placeSplit() }) as HTMLInputElement;
  const [left, right] = [make('span', { className: 'left', textContent: '3D view' }), make('span', { className: 'right', textContent: 'Rendered' })];
  const placeSplit = () => {
    const only = editedLook()?.render ? tab : null;
    preview.viewCanvas.style.clipPath = only === 'view' ? 'none' : only === 'render' ? 'inset(0 100% 0 0)' : `inset(0 ${100 - +split.value}% 0 0)`;
    [split.hidden, left.hidden, right.hidden] = [!!only, only === 'render', only === 'view'];
  };
  const compare = make('div', { className: 'mat-compare' }, preview.canvas, preview.viewCanvas, left, right, split);
  const side = make('div', { className: 'mat-edit' });

  /** The library (see materialLibrary.ts): its folder; its materials once it may be read. */
  let library: { dir: FileSystemDirectoryHandle; materials?: Material[]; surfaces: SurfacePictures[]; failed: string[] } | null = null;
  /** Reads the library in `dir` (`ask`: for leave to, a click being there). */
  const openLibrary = async (dir: FileSystemDirectoryHandle, ask: boolean) => {
    const allowed = (await dir.queryPermission({ mode: 'readwrite' })) === 'granted' || (ask && (await dir.requestPermission({ mode: 'readwrite' })) === 'granted');
    library = { dir, surfaces: [], failed: [], ...(allowed ? await readLibrary(dir) : {}) };
    drawList();
  };
  void libraryFolder().then((dir) => dir && openLibrary(dir, false));
  /** The surfaces a shown material may use: the file's and the library's. */
  const surfaces = () => [...host.surfaces(), ...(library?.surfaces ?? [])];
  const saveToLib = async (m: Material) => {
    const dir = library?.dir ?? (await chooseLibrary());
    if (!dir || (await dir.requestPermission({ mode: 'readwrite' })) !== 'granted') return;
    try {
      await saveToLibrary(dir, m, host.surfaces());
      host.say(`Saved ${m.name} into your library (${dir.name})`);
    } catch (e) {
      host.say(`Could not save ${m.name} into your library: ${(e as Error).message}`, true);
    }
    await openLibrary(dir, false);
  };

  const editedLook = (): MaterialLook | undefined => (editing ? host.saved().find((m) => m.id === editing) : host.target() ? host.current().look : undefined);
  const showPreview = () => {
    const look = editedLook();
    if (!look) return;
    const shipped = !editing ? SHIPPED[host.current().material ?? ''] : undefined;
    preview.show(toLook(look, surfaces()), host.light(), shipped);
  };

  const thumb = (look: MaterialLook) => {
    const light = host.light();
    const { color, bump, reflection, translucency, glow, glowStrength, surface, surfaceStrength, render } = look;
    const key = JSON.stringify([PREVIEW_SCENE, color, bump, reflection, translucency, glow, glowStrength, surface, surfaceStrength, render, light]);
    const img = make('img', { className: 'mat-thumb', alt: '', ...(cache.get(key) ? { src: cache.get(key) } : {}) }) as HTMLImageElement;
    if (!cache.get(key))
      void preview.thumbnail(toLook(look, surfaces()), light).then((url) => {
        cache.set(key, url);
        img.src = url;
      });
    return img;
  };

  const drawList = () => {
    const now = host.target() ? host.current() : null;
    /** A material's row; `copy`: it is not in the file (the library's), a click copies it in first. */
    const row = (m: Material, buttons: Node[] = [], copy?: () => string) =>
      make(
        'div',
        {
          className: `mat-row${now?.material === m.id ? ' on' : ''}${editing === m.id ? ' editing' : ''}`,
          title: host.target() ? `Give ${m.name} to ${host.target()}` : copy ? `Copy ${m.name} into this file and edit it` : host.saved().includes(m) ? `Edit ${m.name}` : m.name,
          onclick: () => {
            if (host.target()) (editing = null), host.assign(copy ? copy() : m.id);
            else if (copy) editing = copy();
            else if (host.saved().includes(m)) editing = m.id; // nothing selected: a material of the file gets edited
            else return;
            drawAll();
          },
        },
        SHIPPED[m.id] ? make('img', { className: 'mat-thumb', alt: '', src: SHIPPED[m.id] }) : thumb(m),
        make('span', { className: 'name', textContent: m.name }),
        ...buttons,
      );
    const button = (text: string, title: string, click: () => void) =>
      make('button', {
        textContent: text,
        title,
        onclick: (e: Event) => {
          e.stopPropagation();
          click();
        },
      });
    const saved = host.saved();
    const importer = make('input', { type: 'file', accept: '.mtlx,.zip,image/*', multiple: true, hidden: true }) as HTMLInputElement;
    importer.onchange = async () => {
      if (!importer.files?.length) return;
      await host.importFiles([...importer.files]);
      drawAll();
    };
    const wanted = search.value.trim().toLowerCase();
    const matches = (m: Material) => m.name.toLowerCase().includes(wanted);
    /** The library's rows: its materials, else what it takes to see them. */
    const libraryRows = (): Node[] => {
      const hint = (text: string) => make('p', { className: 'hint', textContent: text });
      if (!library) return wanted ? [] : [make('div', { className: 'mat-actions' }, button('Choose a folder', 'Your own materials, in a folder of MaterialX files: they show here in every design; a material of this file goes in with its save button', () => void chooseLibrary().then((dir) => dir && openLibrary(dir, true))))];
      const { dir, materials, surfaces: own, failed } = library;
      if (!materials) return wanted ? [] : [make('div', { className: 'mat-actions' }, button(`Open ${dir.name}`, 'Let this page read your library folder again', () => void openLibrary(dir, true)))];
      return [
        ...materials.filter(matches).map((m) => row(m, [], () => host.adopt(m, own))),
        ...(wanted ? [] : [...(!materials.length ? [hint(`${dir.name} is empty: save a material of this file into it with its save button`)] : []), ...(failed.length ? [hint(`Not readable: ${failed.join(', ')}`)] : [])]),
      ];
    };
    /** A section's heading (a click folds it) and its rows; while searching, open, and gone if nothing matches. */
    const section = (name: string, rows: Node[]) => {
      if (wanted && !rows.length) return [];
      const open = wanted || !folded.has(name);
      const head = make('h3', {
        className: `mat-section${open ? ' open' : ''}`,
        title: open ? 'Fold' : 'Unfold',
        onclick: () => {
          if (!folded.delete(name)) folded.add(name);
          localStorage.setItem(OPEN_SECTIONS, JSON.stringify([...folded]));
          drawList();
        },
      }, name);
      return [head, ...(open ? rows : [])];
    };
    list.replaceChildren(
      ...section('In this file', saved.filter(matches).map((m) =>
        row(m, [
          Object.assign(make('button', { className: 'icon', innerHTML: icon('save'), title: library ? `Save into your library (${library.dir.name}), replacing one of its name` : 'Save into your library: pick its folder first' }), {
            onclick: (e: Event) => (e.stopPropagation(), void saveToLib(m)),
          }),
          button('✎', 'Edit this material, for everything using it', () => {
            editing = editing === m.id ? null : m.id;
            drawAll();
          }),
          deleteButton('Delete this material: what uses it goes back to its group or its own colour', (e) => {
            e.stopPropagation();
            if (editing === m.id) editing = null;
            host.remove(m.id);
            drawAll();
          }),
        ]),
      )),
      ...section('My library', libraryRows()),
      ...STANDARD_SECTIONS.flatMap(([name, materials]) => section(name, materials.filter(matches).map((m) => row(m)))),
      make(
        'div',
        { className: 'mat-actions' },
        button('+ New', 'A new material in this file', () => {
          editing = host.add();
          drawAll();
        }),
        button('Import', 'Add materials from MaterialX: a .mtlx, a .zip with its pictures, or a .mtlx and its pictures picked together', () => importer.click()),
        ...(saved.length ? [button('Export', "Save this file's materials as MaterialX (a .zip with their pictures, if they have any)", host.exportFile)] : []),
        ...(library ? [button('Library folder', `Your library is ${library.dir.name}: pick another folder`, () => void chooseLibrary().then((dir) => dir && openLibrary(dir, false)))] : []),
        importer,
      ),
    );
  };

  const drawSide = () => {
    const look = editedLook();
    const target = host.target();
    const saved = editing ? host.saved().find((m) => m.id === editing) : undefined;
    /** A change of what is edited; the list shows a material that appears by it, the sliders stay: one may be held. */
    const change = (patch: Partial<MaterialLook>, live: boolean) => {
      const before = !editing && host.current().material;
      if (editing) host.edit(editing, patch, live);
      else host.changeLook(patch, live);
      showPreview();
      if (!editing && host.current().material !== before) drawList();
    };
    // the tab's look: the render's own while it has one
    const own = tab === 'render' && look?.render;
    const shown = look && own ? { ...look, ...own } : look;
    /** A change of the tab's look. */
    const put = (patch: Partial<NonNullable<MaterialLook['render']>>, live: boolean) => {
      const render = tab === 'render' && editedLook()?.render;
      change(render ? { render: { ...render, ...patch } } : patch, live);
    };
    const same = make('input', {
      type: 'checkbox',
      checked: !look?.render,
      onchange: () => {
        const { color, bump, reflection, translucency, glow, glowStrength, surface, surfaceStrength } = editedLook()!;
        // its own: a copy of the 3D view's to start from, edited next
        change({ render: same.checked ? undefined : { color, bump, reflection, translucency, glow, glowStrength, ...(surface ? { surface, surfaceStrength } : {}) } }, false);
        tab = same.checked ? 'view' : 'render';
        drawAll();
      },
    }) as HTMLInputElement;
    const tabButton = (name: typeof tab, label: string) => make('button', { className: tab === name ? 'on' : '', textContent: label, onclick: () => ((tab = name), drawSide()) });
    const slider = (key: 'bump' | 'reflection' | 'translucency' | 'glowStrength' | 'surfaceStrength', label: string, title: string, left = '', right = '', max = 1) => {
      const el = make('input', { type: 'range', min: '0', max: String(max), step: '0.01', value: String(shown![key] ?? 1), title }) as HTMLInputElement;
      let live = false;
      el.oninput = () => (put({ [key]: +el.value }, live), (live = true));
      el.onchange = () => {
        live = false;
        drawList(); // its picture
      };
      return make('div', { className: 'row light' }, make('span', { textContent: label }), ...(left ? [make('small', { textContent: left })] : []), el, ...(right ? [make('small', { textContent: right })] : []));
    };
    const colour = (key: 'color' | 'glow', title: string) => {
      const el = make('input', { type: 'color', value: shown![key], title, className: 'color' }) as HTMLInputElement;
      let live = false;
      el.oninput = () => (put({ [key]: el.value }, live), (live = true));
      el.onchange = () => {
        live = false;
        drawList();
      };
      return el;
    };
    // the glow's strength, its label saying how much; its reach shows only while it glows
    const glow = (reachRow: HTMLElement) => {
      const label = make('span');
      const says = (v: number) => (label.textContent = `Glow ${Math.round(v * 100)} %`);
      const el = slider('glowStrength', '', 'How strong it glows: it lights what is around', '', '', GLOW_MAX).querySelector('input')!;
      el.addEventListener('input', () => (says(+el.value), (reachRow.hidden = +el.value <= 0)));
      says(shown!.glowStrength);
      return make('div', { className: 'row light' }, label, el, colour('glow', 'Colour of the glow'));
    };
    // the glow's reach, 20 mm to 50 m on a log scale; the right end: no limit
    const reach = (near = 20, far = 50000) => {
      const of = (v: number) => (v >= 1 ? undefined : Math.round(near * (far / near) ** v));
      const label = make('span');
      const says = (mm?: number) => (label.textContent = `Reach ${mm === undefined ? '∞' : mm < 1000 ? `${mm} mm` : `${+(mm / 1000).toFixed(1)} m`}`);
      const el = make('input', { type: 'range', min: '0', max: '1', step: '0.005', value: String(shown!.glowReach ? Math.log(shown!.glowReach / near) / Math.log(far / near) : 1), title: 'How far the glow lights the bodies around it, fading out on the way (right end: no limit)' }) as HTMLInputElement;
      let live = false;
      el.oninput = () => (put({ glowReach: of(+el.value) }, live), says(of(+el.value)), (live = true));
      el.onchange = () => (live = false);
      says(shown!.glowReach);
      return make('div', { className: 'row light', hidden: !shown!.glowStrength }, label, el);
    };
    // a surface over its own values (scans, brushing, grids), its strength below while it has one
    const overlay = make(
      'select',
      {
        title: 'Drawn over its own colour, shine and dents',
        onchange: () => {
          const v = (overlay as HTMLSelectElement).value;
          put({ surface: v || undefined, surfaceStrength: v ? (shown?.surfaceStrength ?? 1) : undefined }, false);
          drawAll();
        },
      },
      make('option', { value: '', textContent: 'None', selected: !shown?.surface }),
      ...[...SURFACES, ...host.surfaces()].map(({ id, name }) => make('option', { value: id, textContent: name, selected: shown?.surface === id })),
    );
    side.replaceChildren(
      compare,
      ...(!look
        ? [make('p', { className: 'hint', textContent: 'Select a body or group to give it a material, or edit a saved one with ✎.' })]
        : [
            saved
              ? make('input', {
                  className: 'mat-name',
                  value: saved.name,
                  title: 'Its name',
                  onchange: (e: Event) => {
                    host.edit(saved.id, { name: (e.target as HTMLInputElement).value }, false);
                    drawList();
                  },
                })
              : make('h3', { className: 'mat-title', textContent: `Custom material for object: ${target}` }),
            ...(saved ? [make('p', { className: 'hint', textContent: 'Changes everything that uses this material.' })] : []),
            make('label', { className: 'check', title: 'Off: renders get a look of their own, edited in its tab' }, same, 'Renders use the same settings as the 3D view'),
            ...(look.render ? [make('div', { className: 'tabs' }, tabButton('view', '3D view'), tabButton('render', 'Rendering'))] : []),
            make('div', { className: 'row light' }, make('span', { textContent: 'Colour' }), colour('color', 'Its colour')),
            slider('bump', 'Surface', 'From a mirror over matte to bumpy', 'mirror', 'bumpy'),
            slider('reflection', 'Reflection', 'How much it mirrors what is around it, like metal'),
            slider('translucency', 'See-through', 'Solid to clear'),
            ...((r) => [glow(r), r])(reach()),
            make('div', { className: 'row light' }, make('span', { textContent: 'Overlay' }), overlay),
            ...(shown?.surface ? [slider('surfaceStrength', 'Strength', 'How much the overlay shows over its own values', 'none', 'all')] : []),
          ]),
    );
    placeSplit();
    showPreview();
  };

  const drawAll = () => {
    drawList();
    drawSide();
  };

  const close = () => {
    removeEventListener('keydown', esc, { capture: true });
    preview.dispose();
    dialog.remove();
  };
  const esc = (e: KeyboardEvent) => pressed(e, 'cancel') && (e.stopImmediatePropagation(), close());
  const dialog = make(
    'div',
    {
      className: 'settings materials',
      onclick: (e: MouseEvent) => {
        if (e.target === dialog) close();
      },
    },
    make('div', { className: 'box' }, make('div', { className: 'head' }, make('h2', {}, 'Materials'), closeButton('Close (Esc)', close)), make('div', { className: 'mat-columns' }, make('div', { className: 'mat-left' }, search, list), side)),
  );
  addEventListener('keydown', esc, { capture: true });
  document.body.append(dialog);
  drawAll();
}
