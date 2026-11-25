import { closeButton, deleteButton, icon } from './icons';
import { UNITS } from '../doc/expr';
import { DIM_STYLES, type DimStyle } from '../doc/dims';
import { FONTS, OSIFONT } from '../doc/text';
import { DATE_FORMAT, dateText } from '../doc/sheets';
import { DEFAULT_LIGHT, effectiveLight, STANDARD_MATERIALS, toLook } from '../doc/materials';
import { MaterialPreview } from '../viewer/preview';
import type { ExportKind, Light, PhotoSphere, RenderLight, Unit, ViewBackground } from '../doc/types';
import { lightRows } from './light';
import { BUILT_IN_PHOTOS } from './photospheres';
import { backdropCss, SKIES } from '../viewer/sky';
import { CHAPTERS, comboOf, comboText, KEYS, keysOf, MAC, MODIFIER_NAMES, MODS, pressed, resetKeys, roleKey, sameCombo, setKeys, setRole, withKeys, type Action, type Binding, type Combo, type Modifier, type Role } from './keys';

/** Settings of this browser (not of the document). */
export interface Settings {
  /** Ambient occlusion in the 3D view. */
  ao: boolean;
  /** The smallest step values move in when dragged precisely (Ctrl), in mm. */
  minStep: number;
  /** The smallest step angles move in when drawn precisely (Ctrl), in degrees. */
  minAngle: number;
  /** How long (ms) the pointer rests on a line or point while drawing before it gets guide lines. */
  guideMs: number;
  /** How long a joint plays from its min to its max at speed 1, in seconds. */
  jointSeconds: number;
  /** The background last chosen: the one a design opened without its own takes (each design keeps its own, see `Doc.background`). */
  background: ViewBackground;
  /** The light of the 3D view. */
  light: Light;
  /** The 3D view without light: faces flat in their colours (renders keep their light). */
  noLight: boolean;
  /** How far (mm) the 3D view's surfaces may stray from the real ones. */
  meshDetail: number;
  /** How the rest looks while a group's objects are selected, and in a sketch: see-through (`xray`: seeing each other), faded (`dim`: hiding each other) or as it is. */
  surroundings: { group: Surroundings; sketch: Surroundings };
  /** How fast the views zoom, pan and turn: factors (1: as they come). */
  speeds: { zoom: number; pan: number; orbit: number };
  /** Two-finger swipes pan (Shift: orbit), pinching zooms; off: the wheel zooms. */
  trackpad: boolean;
  /** Laser and unwrap exports: a file per piece (and the key), in a ZIP; off: all pieces on one sheet. */
  filesApart: boolean;
  /** Dimensions' style and decimal places where a document sets none (this computer's). */
  dimStyle: DimStyle;
  decimals: number;
  /** The font of page texts and dimensions set to the default one (see `DEFAULT_FONT`). */
  paperFont: string;
  /** How {date} is written on pages (see `dateText`). */
  dateFormat: string;
  /** The folder next to the document each kind of file goes to by default (./renderings, ./laser …). */
  exportFolders: Record<ExportKind, string>;
}

/** Each kind of file in words, for its folder's setting and row. */
export const EXPORT_KINDS: Record<ExportKind, string> = { renders: 'Renders', drawings: 'Drawings', laser: 'Laser', unwrap: 'Unwrap', print: '3D print', step: 'STEP' };

export type Surroundings = 'xray' | 'dim' | 'none';

const KEY = 'makermaker.settings';
const DEFAULTS: Settings = { ao: false, minStep: 0.01, minAngle: 0.01, guideMs: 333, jointSeconds: 4, background: { mode: 'solid', top: '#fafafa', bottom: '#c9ccd2', sky: 4, photo: null, turn: 0 }, light: DEFAULT_LIGHT, noLight: false, meshDetail: 0.05, surroundings: { group: 'xray', sketch: 'dim' }, speeds: { zoom: 1, pan: 1, orbit: 1 }, trackpad: false, filesApart: false, dimStyle: 'iso129', decimals: 2, paperFont: OSIFONT, dateFormat: DATE_FORMAT, exportFolders: { renders: 'renderings', drawings: 'drawings', laser: 'laser', unwrap: 'unwrap', print: '3d-print', step: 'step' } };

export function loadSettings(): Settings {
  const saved = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Settings>;
  return { ...DEFAULTS, ...saved, background: { ...DEFAULTS.background, ...saved.background }, light: { ...DEFAULTS.light, ...saved.light }, surroundings: { ...DEFAULTS.surroundings, ...saved.surroundings }, speeds: { ...DEFAULTS.speeds, ...saved.speeds }, exportFolders: { ...DEFAULTS.exportFolders, ...saved.exportFolders } };
}

/** Keeps the settings in this browser. */
export const saveSettings = (s: Settings) => localStorage.setItem(KEY, JSON.stringify(s));

/**
 * The settings dialog: changes apply and are saved at once; × or Esc closes it. `doc`: the open document's own
 * settings (its units, shown under General; its render light, under Light) and its photo spheres.
 */
export function openSettings(settings: Settings, changed: (next: Settings) => void, doc: { units(): Unit; setUnits(units: Unit): void; decimals(): number | undefined; setDecimals(n: number | undefined): void; dimStyle(): DimStyle | undefined; setDimStyle(style: DimStyle | undefined): void; renderLight(): RenderLight; setRenderLight(light: RenderLight): void; photos(): PhotoSphere[]; addPhoto(file: File): Promise<string>; removePhoto(id: string): void; }, start?: 'light' | 'light-render') {
  const make = (tag: string, props: object = {}, ...children: (Node | string)[]) => {
    const el = Object.assign(document.createElement(tag), props);
    el.append(...children);
    return el;
  };
  const input = (props: object) => make('input', props) as HTMLInputElement;
  let s = settings;
  let keyQuery = ''; // Hotkeys' search, kept while its chapter redraws
  const set = (next: Settings, redraw = true) => {
    s = next;
    saveSettings(s);
    changed(s);
    showLight();
    if (redraw) draw();
  };
  const body = make('div', { className: 'body' });
  const nav = make('nav', { className: 'chapters' });
  /** How closely the view draws curves: applied when the slider is let go, as all bodies mesh anew. */
  const meshRows = () => {
    const value = make('span', {}, `${s.meshDetail} mm`);
    const slider = input({ type: 'range', min: '0.02', max: '0.12', step: '0.01', value: String(s.meshDetail), title: 'Left: finer curves, slower. Right: coarser curves, faster' });
    slider.oninput = () => (value.textContent = `${slider.value} mm`);
    slider.onchange = () => set({ ...s, meshDetail: +slider.value }, false);
    return [
      make('h3', {}, 'Mesh detail'),
      make('p', { className: 'hint' }, 'How far the 3D view may stray from the real curves. Smaller: rounder, slower. Your model and its exports stay exact; renders and the Info panel use this mesh, so they follow it a little.'),
      make('div', { className: 'row light' }, slider, value),
    ];
  };
  /**
   * Zoom, pan and orbit speed: sliders from 0.1 to 8 times (by their logarithm, so 1 sits near the middle), snapping to
   * 1 near it (a tick there), each with a reset to 1.
   */
  const speedRows = () => {
    const [lo, hi, snap] = [Math.log10(0.1), Math.log10(8), 0.04];
    const ticks = make('datalist', { id: 'speed-one' }, make('option', { value: '0' }));
    const row = (key: keyof Settings['speeds'], label: string, title: string) => {
      const value = make('span', {}, `×${s.speeds[key].toFixed(2)}`);
      const slider = input({ type: 'range', min: String(lo), max: String(hi), step: 'any', value: String(Math.log10(s.speeds[key])), title }); // any: its ends exactly 0.1 and 8
      slider.setAttribute('list', 'speed-one');
      const put = (f: number) => {
        value.textContent = `×${f.toFixed(2)}`;
        set({ ...s, speeds: { ...s.speeds, [key]: f } }, false);
      };
      slider.oninput = () => {
        if (Math.abs(+slider.value) < snap) slider.value = '0'; // 1: as they come
        put(10 ** +slider.value);
      };
      const reset = make('button', { className: 'icon', innerHTML: icon('undo'), title: 'Back to 1 (as it comes)', onclick: () => ((slider.value = '0'), put(1)) });
      return make('div', { className: 'row light' }, make('span', {}, label), slider, value, reset);
    };
    return [
      make('h3', {}, 'Camera speed'),
      make('p', { className: 'hint' }, 'How fast the views follow the mouse, 0.1 to 8 times; 1 is as they come.'),
      ticks,
      row('zoom', 'Zoom', 'The wheel and pinching'),
      row('pan', 'Pan', 'Right-drag, Space held + mouse, scrolling sideways, Shift + wheel'),
      row('orbit', 'Orbit', 'Dragging to turn the view, Shift + Space held + mouse'),
      make('label', { className: 'check', title: 'For a trackpad; off for a mouse wheel (browsers cannot tell them apart, so with this on the wheel pans)' }, input({ type: 'checkbox', checked: s.trackpad, onchange: (e: Event) => set({ ...s, trackpad: (e.target as HTMLInputElement).checked }) }), 'Trackpad: two fingers pan, with Shift they orbit, pinching zooms (the mouse wheel then pans, it no longer zooms)'),
    ];
  };
  /** The document's photo spheres to pick from, adding one, and how far the shown one is turned. */
  const photoRows = () => {
    const bg = s.background;
    const add = input({ type: 'file', accept: 'image/*', hidden: true });
    add.onchange = async () => {
      const file = add.files?.[0];
      if (!file) return;
      set({ ...s, background: { ...s.background, photo: await doc.addPhoto(file) } });
    };
    const turn = input({ type: 'range', min: '-180', max: '180', step: '1', value: String(bg.turn), title: 'Turn the photo around, degrees' });
    turn.oninput = () => set({ ...s, background: { ...s.background, turn: +turn.value } }, false);
    const sphere = (p: { id: string }, picture: string, title: string) => {
      const el = make('button', { className: `sky photo${bg.photo === p.id ? ' on' : ''}`, title, onclick: () => set({ ...s, background: { ...bg, photo: p.id } }) });
      el.style.backgroundImage = `url(${picture})`;
      return el;
    };
    return [
      make(
        'div',
        { className: 'skies' },
        ...BUILT_IN_PHOTOS.map((p) => sphere(p, p.thumb, `${p.name}: click to show`)),
        ...doc.photos().map((p) => {
          const el = sphere(p, p.data, `${p.name}: click to show`);
          el.append(Object.assign(deleteButton('Delete this photo sphere', (e) => (e.stopPropagation(), doc.removePhoto(p.id), draw())), { className: 'icon danger remove' }));
          return el;
        }),
        make('button', { className: 'sky add', title: 'Add a photo sphere: an equirectangular picture, about 2:1 (saved in this document)', textContent: '+', onclick: () => add.click() }),
      ),
      add,
      make('div', { className: 'row light' }, make('span', {}, 'Turn'), turn),
    ];
  };
  let lightTab: 'view' | 'render' = start === 'light-render' ? 'render' : 'view';
  let lightPreview: MaterialPreview | null = null;
  /** The open tab's preview on the teapot of the material pictures, in Plastic, light grey: as the 3D view draws it, or rendered in the renders' light (with their haze). */
  const showLight = () => {
    const r = doc.renderLight();
    const look = toLook(STANDARD_MATERIALS.find((m) => m.id === 'std-light-grey')!);
    if (lightTab === 'view') lightPreview?.show(look, effectiveLight(s.light), undefined, undefined, false);
    else lightPreview?.show(look, effectiveLight(r.same ? s.light : r), undefined, r);
  };
  /** The open tab's preview, made once. */
  const preview = () => {
    lightPreview ??= new MaterialPreview();
    const canvas = lightTab === 'view' ? lightPreview.viewCanvas : lightPreview.canvas;
    canvas.className = 'light-preview';
    canvas.title = lightTab === 'view' ? 'These settings on the teapot of the material pictures, as the 3D view draws it' : 'These settings on the teapot of the material pictures, rendered';
    showLight();
    return canvas;
  };
  /** Chapters: the left column lists them, the right shows the open one. */
  const chapters: [string, () => Node[]][] = [
    [
      'General',
      () => {
        // a setting in two columns: its heading and what it does on the left, its field on the right
        const pair = (title: string, hint: string, field: HTMLElement) => make('div', { className: 'pair' }, make('div', {}, make('h3', {}, title), make('p', { className: 'hint' }, hint)), field);
        // a positive number setting
        const number = (key: 'minStep' | 'minAngle' | 'guideMs' | 'jointSeconds', title: string, hint: string) => {
          const field = input({ type: 'number', min: '0', step: 'any', value: String(s[key]), className: 'number' });
          field.onchange = () => +field.value > 0 && set({ ...s, [key]: +field.value }, false);
          return pair(title, hint, field);
        };
        const units = make('select', { onchange: () => (doc.setUnits(units.value as Unit), draw()) }, ...Object.keys(UNITS).map((u) => make('option', { value: u, selected: u === doc.units(), textContent: u }))) as HTMLSelectElement;
        return [
          pair('Units', "Of this document (saved in its file): how lengths show, and what plain numbers you type mean. Values keep the unit they were typed in.", units),
          // dimensions: this document's style and decimals (empty: this computer's), and this computer's
          pair('Dimension style', "Of this document (saved in its file); a page, drawing or dimension may have its own. As this computer's: the one below.", Object.assign(make('select', {}, make('option', { value: '', textContent: `As this computer's (${DIM_STYLES[s.dimStyle]})` }), ...(Object.entries(DIM_STYLES) as [DimStyle, string][]).map(([k, name]) => make('option', { value: k, textContent: name, selected: doc.dimStyle() === k }))), { onchange(this: HTMLSelectElement) { doc.setDimStyle((this.value || undefined) as DimStyle | undefined); } })),
          pair('Dimension decimals', "Of this document (saved in its file): the decimal places dimensions on its pages show; a page, drawing or dimension may have its own. Empty: this computer's.", Object.assign(input({ type: 'number', min: '0', max: '6', step: '1', value: doc.decimals() === undefined ? '' : String(doc.decimals()), placeholder: String(s.decimals), className: 'number' }), { onchange(this: HTMLInputElement) { const n = +this.value; if (!this.value) doc.setDecimals(undefined); else if (Number.isInteger(n) && n >= 0 && n <= 6) doc.setDecimals(n); } })),
          pair("This computer's dimension style", 'For documents that set none (new ones too).', Object.assign(make('select', {}, ...(Object.entries(DIM_STYLES) as [DimStyle, string][]).map(([k, name]) => make('option', { value: k, textContent: name, selected: s.dimStyle === k }))), { onchange(this: HTMLSelectElement) { set({ ...s, dimStyle: this.value as DimStyle }, false); } })),
          pair("This computer's dimension decimals", 'For documents that set none (new ones too).', Object.assign(input({ type: 'number', min: '0', max: '6', step: '1', value: String(s.decimals), className: 'number' }), { onchange(this: HTMLInputElement) { const n = +this.value; if (Number.isInteger(n) && n >= 0 && n <= 6) set({ ...s, decimals: n }, false); } })),
          pair("This computer's page font", 'Texts and dimensions on pages set to the default font are drawn in it, and embedded in PDF and SVG. osifont follows ISO 3098, as technical drawings are lettered.', Object.assign(make('select', {}, ...Object.entries({ [OSIFONT]: 'osifont (ISO 3098)', ...Object.fromEntries(Object.entries(FONTS).map(([k, f]) => [k, f.name])) }).map(([k, name]) => make('option', { value: k, textContent: name, selected: s.paperFont === k }))), { onchange(this: HTMLSelectElement) { set({ ...s, paperFont: this.value }, false); } })),
          pair('Date format', `How {date} is written on pages: YYYY, MM, DD, HH, mm, ss its parts (now: ${dateText(new Date(), s.dateFormat)}). Pick one or type your own.`, (() => {
            const list = make('datalist', { id: 'date-formats' }, ...[DATE_FORMAT, 'YYYY-MM-DD', 'YYYY-MM-DD HH:mm:ss', 'DD.MM.YYYY', 'MM/DD/YYYY'].map((f) => make('option', { value: f })));
            const field = Object.assign(input({ value: s.dateFormat, className: 'number' }), { onchange(this: HTMLInputElement) { set({ ...s, dateFormat: this.value.trim() || DATE_FORMAT }, false); } });
            field.setAttribute('list', 'date-formats');
            return make('span', {}, field, list);
          })()),
          number('minStep', 'Minimum step', 'The smallest step a drag moves in while Ctrl is held (precise), in mm. Without Ctrl the step follows the zoom.'),
          number('minAngle', 'Minimum angle', 'The smallest step a drawn line turns in while Ctrl is held, in degrees. Without a key it turns in 1° steps.'),
          number('guideMs', 'Guide delay', 'How long the pointer rests on a line or a point while drawing before guide lines show, in milliseconds.'),
          number('jointSeconds', 'Joint play time', "How long a joint plays from its min to its max, in seconds; each joint's Speed (in its edit panel) makes it faster or slower."),
        ];
      },
    ],
    [
      '3D view',
      () => {
        const ao = input({ type: 'checkbox', checked: s.ao, onchange: () => set({ ...s, ao: ao.checked }) });
        const bg = s.background;
        const mode = (value: Settings['background']['mode'], label: string) =>
          make('label', { className: 'check' }, input({ type: 'radio', name: 'bg', checked: bg.mode === value, onchange: () => set({ ...s, background: { ...bg, mode: value, photo: value === 'photo' ? (bg.photo ?? BUILT_IN_PHOTOS[0].id) : bg.photo } }) }), label);
        const colour = (key: 'top' | 'bottom', label: string) => {
          const el = input({ type: 'color', value: bg[key], className: 'color' });
          el.oninput = () => set({ ...s, background: { ...s.background, [key]: el.value } }, false); // a redraw would close the picker
          return make('label', { className: 'check' }, el, label);
        };
        const around = (key: 'group' | 'sketch') =>
          make(
            'span',
            { className: 'segmented' },
            ...([['xray', 'X-ray'], ['dim', 'Reduced opacity'], ['none', 'No effect']] as const).map(([v, label]) =>
              make('button', { className: s.surroundings[key] === v ? 'on' : '', textContent: label, title: { xray: 'See-through, all seen through each other', dim: 'Faded, hiding what lies behind', none: 'As it is' }[v], onclick: () => set({ ...s, surroundings: { ...s.surroundings, [key]: v } }) }),
            ),
          );
        return [
          make('h3', {}, 'Surroundings'),
          make('p', { className: 'hint' }, 'How everything else looks while objects of a group are selected, and while drawing in a sketch.'),
          make('div', { className: 'row surround' }, make('span', { textContent: 'Group view' }), around('group')),
          make('div', { className: 'row surround' }, make('span', { textContent: 'Sketch view' }), around('sketch')),
          ...speedRows(),
          make('h3', {}, 'Ambient occlusion'),
          make('label', { className: 'check' }, ao, 'Soft shadows in corners and creases'),
          make('h3', {}, 'Background'),
          make('p', { className: 'hint' }, 'Of the 3D view, and of new renders (each render keeps its own).'),
          make('div', { className: 'row wrap' }, mode('solid', 'Solid (the theme grey)'), mode('colours', 'Two colours'), mode('sky', 'Sky'), mode('photo', 'Photo sphere')),
          ...(bg.mode === 'colours' ? [make('div', { className: 'row' }, colour('top', 'Above the horizon'), colour('bottom', 'Below'))] : []),
          ...(bg.mode === 'sky'
            ? [
                make(
                  'div',
                  { className: 'skies' },
                  ...SKIES.map(([name, b], i) => {
                    const el = make('button', { className: `sky${bg.sky === i ? ' on' : ''}`, title: name, onclick: () => set({ ...s, background: { ...bg, sky: i } }) });
                    el.style.background = backdropCss(b);
                    return el;
                  }),
                ),
              ]
            : []),
          ...(bg.mode === 'photo' ? photoRows() : []),
          ...meshRows(),
        ];
      },
    ],
    [
      'Light',
      () => {
        const tab = (name: 'view' | 'render', label: string) => make('button', { className: lightTab === name ? 'on' : '', textContent: label, onclick: () => ((lightTab = name), draw()) });
        const standard = (l: Light, put: (next: Partial<Light>) => void) => {
          const box = input({ type: 'checkbox', checked: l.standard, onchange: () => put({ standard: box.checked }) });
          return make('label', { className: 'check', title: 'The settings below left aside while it is on (they are kept)' }, box, 'Use standard light');
        };
        const head = make('div', { className: 'tabs' }, tab('view', '3D view'), tab('render', 'Rendering'));
        if (lightTab === 'view') {
          const put = (patch: Partial<Light>) => set({ ...s, light: { ...s.light, ...patch } });
          const off = input({ type: 'checkbox', checked: s.noLight, onchange: () => set({ ...s, noLight: off.checked }) });
          const none = make('label', { className: 'check', title: 'Faces flat in their colours, unshaded; the line view types draw only lines. Renders keep their light' }, off, 'No light');
          if (s.noLight) return [head, make('div', { className: 'row' }, none)];
          return [
            head,
            preview(),
            make('div', { className: 'row' }, none),
            make('div', { className: 'row' }, standard(s.light, put)),
            ...(s.light.standard ? [] : lightRows(s.light, (light, _, layout) => set({ ...s, light }, !!layout))),
          ];
        }
        const r = doc.renderLight();
        // the document's: saved in its file
        const put = (patch: Partial<RenderLight>, redraw = true) => {
          doc.setRenderLight({ ...doc.renderLight(), ...patch });
          showLight();
          if (redraw) draw();
        };
        const same = input({ type: 'checkbox', checked: r.same, onchange: () => put({ same: same.checked }) });
        const haze = (key: 'haze' | 'fog', label: string, title: string, max = 1, step = 0.01) => {
          const el = input({ type: 'range', min: '0', max: String(max), step: String(step), value: String(r[key]), title });
          el.oninput = () => put({ [key]: +el.value }, false);
          return make('div', { className: 'row light' }, make('span', {}, label), el);
        };
        return [
          head,
          preview(),
          make('p', { className: 'hint' }, 'Of this document (saved in its file): every render takes these when it runs. In renders a photo sphere lights the model too, instead of the ambient colour.'),
          make('label', { className: 'check' }, same, 'Same as 3D viewer'),
          ...(r.same
            ? []
            : [
                make('div', { className: 'row' }, standard(r, put)),
                ...(r.standard ? [] : lightRows(r, (light, _, layout) => put(light, !!layout), 32)),
              ]),
          make('h3', {}, 'Haze'),
          haze('haze', 'Haze', 'Far things fade into haze. Fast, no grain'),
          haze('fog', 'Real fog', 'A fog in the path tracer: light scatters in it, the sun can make beams. For people with time: slower, and grainier', 2, 0.01),
        ];
      },
    ],
    [
      'Export',
      () => [
        make('h3', {}, 'Folders'),
        make('p', { className: 'hint' }, "The folder next to the document each kind of file goes to, unless an export panel's Save to says otherwise. Made when missing."),
        ...(Object.entries(EXPORT_KINDS) as [ExportKind, string][]).map(([k, label]) => {
          const name = input({ value: s.exportFolders[k], spellcheck: false, title: `${label}: the folder next to the document (./${s.exportFolders[k]})` });
          name.onchange = () => {
            const v = name.value.trim().replace(/[\\/:*?"<>|]+/g, '-');
            set({ ...s, exportFolders: { ...s.exportFolders, [k]: v || DEFAULTS.exportFolders[k] } });
          };
          return make('div', { className: 'row' }, make('span', {}, label), make('span', { className: 'hint' }, './'), name);
        }),
        make('h3', {}, 'Laser and unwrap files'),
        make('p', { className: 'hint' }, 'How the laser and unwrap exports write their pieces.'),
        make(
          'span',
          { className: 'segmented' },
          ...([[false, 'One file', 'All pieces on one sheet'], [true, 'One per piece', 'Each piece (and the key) a file of its own, in a ZIP']] as const).map(([v, label, title]) =>
            make('button', { className: s.filesApart === v ? 'on' : '', textContent: label, title, onclick: () => set({ ...s, filesApart: v }) }),
          ),
        ),
      ],
    ],
    [
      'Hotkeys',
      () => {
        // every key the app reacts to (the key table), by chapter: a click on a key records a new one, × drops it, + adds one
        const keys = (Object.entries(KEYS) as [Action, Binding][]).sort((a, b) => a[1].order - b[1].order);
        const clash = (action: Action, c: Combo) =>
          keys.filter(([other, k]) => other !== action && (k.chapter === KEYS[action].chapter || k.chapter !== 'While a tool runs') && keysOf(other).some((o) => sameCombo(o, c))).map(([, k]) => k.name);
        /** A field that takes the next key press (with its modifiers) as `action`'s key number `n` (past the end: a new one); Esc alone stops. */
        const recorder = (action: Action, n: number, shown: string) => {
          const field = input({ value: shown, readOnly: true, className: 'key-rec', placeholder: 'Press keys …', title: 'Click, then press the keys (Esc: keep it as it was)' });
          field.onfocus = () => ((field.value = ''), field.classList.add('on'));
          field.onblur = () => ((field.value = shown), field.classList.remove('on'));
          field.onkeydown = (e) => {
            e.preventDefault();
            e.stopPropagation();
            if (e.key === 'Escape' && !e.shiftKey && !e.metaKey && !e.ctrlKey && !e.altKey) return field.blur();
            const c = comboOf(e);
            if (!c) return; // a modifier alone: the key still to come
            const list = [...keysOf(action)];
            list[n] = c;
            setKeys(action, list);
            draw();
          };
          return field;
        };
        const found: [HTMLElement, HTMLElement[]][] = []; // each chapter's head and rows, for the search
        const rows = CHAPTERS.flatMap((chapter) => {
          const members = keys
            .filter(([, k]) => k.chapter === chapter)
            .map(([action, k]) => {
              const combos = keysOf(action);
              const warn = combos.flatMap((c) => clash(action, c));
              const row = make(
                'tr',
                { title: k.hint },
                make('td', {}, k.name, ...(keysOf(action) !== k.default ? [make('span', { className: 'changed', title: 'Changed from its default' }, ' •')] : []), make('div', { className: 'hint' }, withKeys(k.hint))),
                make(
                  'td',
                  {},
                  make(
                    'div',
                    { className: 'keys' },
                    ...combos.map((c, i) => make('span', { className: 'key' }, recorder(action, i, comboText(c)), Object.assign(deleteButton('Drop this key', () => (setKeys(action, combos.filter((_, j) => j !== i)), draw())), { className: 'icon danger drop' }))),
                    make('button', {
                      className: 'add',
                      textContent: '+',
                      title: 'Add a key: click, then press it',
                      onclick: (e: Event) => {
                        const field = recorder(action, combos.length, '');
                        field.onblur = () => draw(); // none pressed: the + comes back
                        (e.target as HTMLElement).replaceWith(field);
                        field.focus();
                      },
                    }),
                  ),
                  ...(warn.length ? [make('div', { className: 'warn' }, `Also: ${[...new Set(warn)].join(', ')}`)] : []),
                ),
              );
              row.dataset.action = action;
              return row;
            });
          const head = make('tr', { className: 'chapter' }, make('th', { colSpan: 2 }, chapter));
          found.push([head, members]);
          return [head, ...members];
        });
        // one character: where that key is used (with any modifiers); more: names, hints and keys that contain it
        const search = input({ type: 'search', className: 'key-search', value: keyQuery, placeholder: 'Find a command, or a key (one letter: where it is used)', spellcheck: false });
        const filter = () => {
          keyQuery = search.value;
          const q = keyQuery.length === 1 ? keyQuery.toLowerCase() : keyQuery.trim().toLowerCase();
          const hits = (a: Action) =>
            q.length === 1 ? keysOf(a).some((c) => c.key === q) : `${KEYS[a].name} ${withKeys(KEYS[a].hint)}`.toLowerCase().includes(q) || keysOf(a).some((c) => comboText(c).toLowerCase().includes(q));
          for (const [head, members] of found) {
            for (const tr of members) tr.hidden = !!q && !hits(tr.dataset.action as Action);
            head.hidden = members.every((tr) => tr.hidden);
          }
        };
        search.oninput = filter;
        filter();
        setTimeout(() => search.isConnected && search.focus());
        // the modifiers: what they mean at a click and while moving, each switched to another
        const roles = Object.entries(MODS) as [Role, (typeof MODS)[Role]][];
        const modRows = roles.map(([r, m]) => {
          const now = roleKey(r);
          const warn = [
            ...roles.filter(([o, n]) => o !== r && n.when === m.when && roleKey(o) === now).map(([, n]) => `also ${n.name}`),
            ...(MAC && now === 'ctrl' && m.when === 'click' ? ['Ctrl-click is a right click on a Mac'] : []),
            ...(now === 'meta' && !MAC ? ['the Windows key opens the start menu'] : []),
          ];
          const choice = make('span', { className: 'segmented' }, ...(Object.keys(MODIFIER_NAMES) as Modifier[]).map((k) => make('button', { className: k === now ? 'on' : '', textContent: MODIFIER_NAMES[k], onclick: () => (setRole(r, k), draw()) })));
          return make('tr', { title: m.hint }, make('td', {}, `${m.name} (${m.when})`, make('div', { className: 'hint' }, withKeys(m.hint))), make('td', {}, choice, ...(warn.length ? [make('div', { className: 'warn' }, `Careful: ${warn.join('; ')}`)] : [])));
        });
        return [
          make('h3', {}, 'Hotkeys'),
          make('p', { className: 'hint' }, 'Click a key and press the new one (with its modifiers); + adds one more, the bin drops one. Keys also used elsewhere are marked. They are kept in this browser.'),
          make('div', { className: 'row' }, search, make('button', { textContent: 'Reset to defaults', title: 'Every key and modifier back as it came', onclick: () => (resetKeys(), draw()) })),
          make('table', { className: 'hotkeys' }, make('tbody', {}, ...rows)),
          make('h3', {}, 'Modifiers'),
          make('p', { className: 'hint' }, 'At a click they change what is picked; while moving, how things move. Without one, a drag moves in steps that follow the zoom. Changing them can clash with the system or each other: the app warns, but lets you.'),
          make('table', { className: 'hotkeys' }, make('tbody', {}, ...modRows)),
        ];
      },
    ],
  ];
  // the chapter open and how far each is scrolled, remembered per browser
  const seen = 'makermaker.settings.seen';
  const last = JSON.parse(localStorage.getItem(seen) ?? '{}') as { open?: string; scrolled?: Record<string, number> };
  const scrolled = last.scrolled ?? {};
  let open = Math.max(0, chapters.findIndex(([name]) => name === (start ? 'Light' : last.open)));
  const remember = () => localStorage.setItem(seen, JSON.stringify({ open: chapters[open][0], scrolled }));
  const restore = () => (body.scrollTop = scrolled[chapters[open][0]] ?? 0);
  body.onscroll = () => {
    scrolled[chapters[open][0]] = body.scrollTop;
    remember();
  };
  const draw = () => {
    nav.replaceChildren(...chapters.map(([name], i) => make('button', { className: `chapter${i === open ? ' on' : ''}`, textContent: name, onclick: () => ((open = i), remember(), draw()) })));
    body.replaceChildren(...chapters[open][1]());
    restore();
  };
  draw();
  const close = () => {
    removeEventListener('keydown', esc, { capture: true });
    lightPreview?.dispose();
    dialog.remove();
  };
  const esc = (e: KeyboardEvent) => pressed(e, 'cancel') && (e.stopImmediatePropagation(), close());
  const shown = document.getElementById('version'); // hidden in the footer (filled in by vite.config.ts)
  const dialog = make(
    'div',
    {
      className: 'settings',
      // a click beside the box closes it (no value returned: false would cancel clicks inside)
      onclick: (e: MouseEvent) => {
        if (e.target === dialog) close();
      },
    },
    make('div', { className: 'box' }, make('div', { className: 'head' }, make('h2', {}, 'Settings'), closeButton('Close ({cancel})', close)), make('div', { className: 'columns' }, nav, body), make('p', { className: 'version hint', textContent: shown?.textContent ?? '', title: shown?.title ?? '' })),
  );
  addEventListener('keydown', esc, { capture: true });
  document.body.append(dialog);
  restore();
}
