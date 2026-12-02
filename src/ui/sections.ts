import type { Axis } from '../viewer/viewer';
import { drawer } from './drawer';
import { icon } from './icons';

/**
 * Section panel (a drawer at the bottom left of the 3D view), as in incase: per axis a two-handle slider for the shown range,
 * reset and invert (show only what is outside the handles); double-click a slider to reset it. A box before each axis
 * switches its cut off for a while (the handles stay where they are). Below: custom
 * sections (rows rendered into #custom-sections by the panels) and a button that starts a new one.
 * Cuts are world positions (mm, ±Infinity: open): they stay where they are when bodies change; the sliders span the
 * bodies and the cuts (`bounds`). No `add`: no custom sections (an extra view's panel); `start`: the cuts it starts with.
 */
export function sectionControls(host: HTMLElement, set: (axis: Axis, from: number, to: number, inverted: boolean) => void, add?: () => void, start?: { sections: Record<Axis, [number, number]>; inverted: Record<Axis, boolean> }) {
  const spans: ((box: { min: Record<Axis, number>; max: Record<Axis, number> }) => void)[] = [];
  const loads: ((state: NonNullable<typeof start>) => void)[] = [];
  const panel = Object.assign(document.createElement('div'), { className: 'sections' });
  const tips: Record<Axis, [string, string]> = {
    x: ['Show only a slice left to right', 'Drag the handles to cut the 3D view left / right (they snap at 0 and at the middle of the objects) · double-click to reset'],
    y: ['Show only a slice front to back', 'Drag the handles to cut the 3D view front / back (they snap at 0 and at the middle of the objects) · double-click to reset'],
    z: ['Show only a slice bottom to top', 'Drag the handles to cut the 3D view bottom / top (they snap at 0 and at the middle of the objects) · double-click to reset'],
  };
  for (const axis of ['x', 'y', 'z'] as const) {
    const range = (value: number) => Object.assign(document.createElement('input'), { type: 'range', min: '0', max: '1000', value: String(value) });
    const from = range(0);
    const to = range(1000);
    const slider = Object.assign(document.createElement('span'), { className: 'dual', title: tips[axis][1] });
    // notches on the track where the handles snap: 0 and the objects' middle
    const zero = Object.assign(document.createElement('span'), { className: 'zero', title: `${axis.toUpperCase()} 0: the design's zero point (the handles snap here)` });
    const middle = Object.assign(document.createElement('span'), { className: 'zero', title: 'The middle of the objects (the handles snap here)' });
    slider.append(zero, middle, from, to);
    const button = (text: string, title: string, onclick: () => void) => Object.assign(document.createElement('button'), { className: 'icon', textContent: text, title, onclick });
    let cut: [number, number] = start ? [...start.sections[axis]] : [-Infinity, Infinity];
    let span: [number, number] = [0, 1]; // mm the slider spans
    let mid: number | null = null; // the objects' middle along it (mm)
    /** Where the handles snap (mm): 0 and the objects' middle, those on the slider. */
    const snaps = () => [0, ...(mid === null ? [] : [mid])].filter((mm) => mm > span[0] && mm < span[1]);
    const value = (mm: number) => (Number.isFinite(mm) ? Math.round(((mm - span[0]) / (span[1] - span[0] || 1)) * 1000) : mm < 0 ? 0 : 1000);
    const show = () => {
      [from.value, to.value] = cut.map((mm) => String(value(mm)));
      // nothing lies outside the whole range: invert is off there, but remembered for when a handle moves in
      invert.disabled = !cut.some(Number.isFinite);
      const inverted = !invert.disabled && invert.classList.contains('active');
      slider.classList.toggle('inverted', inverted);
      slider.style.setProperty('--from', String(from.valueAsNumber / 1000));
      slider.style.setProperty('--to', String(to.valueAsNumber / 1000));
      zero.hidden = !(span[0] < 0 && span[1] > 0);
      slider.style.setProperty('--zero', String(value(0) / 1000));
      middle.hidden = mid === null || !snaps().includes(mid);
      if (mid !== null) middle.style.left = `calc(7px + (100% - 14px) * ${value(mid) / 1000})`;
      return inverted;
    };
    const update = (moved?: HTMLInputElement) => {
      // handles may not cross: the moved one stops at the other
      if (from.valueAsNumber > to.valueAsNumber) moved!.value = (moved === from ? to : from).value;
      // only the moved handle changes its cut; at the ends of the slider it is open
      if (moved) {
        const v = moved.valueAsNumber;
        const other = (moved === from ? to : from).valueAsNumber;
        // within 6 px of 0 or the objects' middle (and not past the other handle) it snaps there
        const reach = (6 * 1000) / Math.max(1, slider.clientWidth - 14);
        const snap = snaps().find((mm) => Math.abs(v - value(mm)) <= reach && (moved === from ? value(mm) <= other : value(mm) >= other));
        cut[moved === from ? 0 : 1] = snap !== undefined ? snap : v === 0 ? -Infinity : v === 1000 ? Infinity : span[0] + (v / 1000) * (span[1] - span[0]);
      }
      const inverted = show();
      set(axis, ...(on.checked ? cut : ([-Infinity, Infinity] as const)), on.checked && inverted);
    };
    // off: nothing cut along it, the handles kept for switching it on again
    const on = Object.assign(document.createElement('input'), { type: 'checkbox', checked: true, title: `${axis.toUpperCase()} cut off for a while (the handles stay) · again: on`, onchange: () => (slider.classList.toggle('off', !on.checked), (on.title = `${axis.toUpperCase()} cut ${on.checked ? 'off for a while (the handles stay)' : 'on again'}`), update()) });
    spans.push((box) => {
      if (!Number.isFinite(box.min[axis])) return;
      span = [Math.min(box.min[axis], ...cut.filter(Number.isFinite)), Math.max(box.max[axis], ...cut.filter(Number.isFinite))];
      mid = (box.min[axis] + box.max[axis]) / 2;
      show();
    });
    loads.push((state) => {
      cut = [...state.sections[axis]];
      invert.classList.toggle('active', state.inverted[axis]);
      show();
    });
    const reset = () => {
      cut = [-Infinity, Infinity];
      invert.classList.remove('active');
      update();
    };
    const invert = Object.assign(button('', 'Invert: show only what is outside the handles', () => {
      invert.classList.toggle('active');
      update();
    }), { innerHTML: icon('swap') });
    invert.disabled = true;
    invert.classList.toggle('active', !!start?.inverted[axis]);
    from.oninput = () => update(from);
    to.oninput = () => update(to);
    // a click on the track moves the nearest handle there (the inputs only take clicks on their handles); on the 0 notch: to 0
    slider.onpointerdown = (e) => {
      if (e.target !== slider && e.target !== zero && e.target !== middle) return;
      const r = slider.getBoundingClientRect();
      const v = e.target === zero ? value(0) : e.target === middle ? value(mid!) : Math.round(Math.max(0, Math.min(1, (e.clientX - r.left - 7) / (r.width - 14))) * 1000);
      const near = Math.abs(v - from.valueAsNumber) < Math.abs(v - to.valueAsNumber) || v < from.valueAsNumber ? from : to;
      near.value = String(v);
      update(near);
    };
    slider.ondblclick = reset;
    const tools = document.createElement('span');
    tools.append(Object.assign(button('', 'Show the whole range again', reset), { innerHTML: icon('undo') }), invert);
    const label = Object.assign(document.createElement('label'), { title: tips[axis][0], className: `axis-${axis}` });
    label.append(on, axis.toUpperCase());
    panel.append(label, tools, slider);
  }
  const more = Object.assign(document.createElement('button'), { textContent: '+ Section', title: 'A section parallel to a face you click: slanted planes too', onclick: add });
  if (add) panel.append(Object.assign(document.createElement('div'), { id: 'custom-sections' }), more);
  host.append(drawer('Section view', 'left', panel, true, add ? 'Section view' : 'Section view, extra views')); // the extra views (no + Section) remember theirs apart
  return {
    /** While a face is being picked the button says what to do. */
    picking(on: boolean) {
      more.textContent = on ? 'Click any face or plane' : '+ Section';
      more.classList.toggle('on', on);
    },
    /** The bodies' bounding box changed: the sliders span it (and the cuts). */
    bounds: (box: { min: Record<Axis, number>; max: Record<Axis, number> }) => spans.forEach((f) => f(box)),
    /** The sliders showing `state` (another section's: a drawing's), nothing set. */
    load: (state: NonNullable<typeof start>) => loads.forEach((f) => f(state)),
    /** On a drawing page: + Section (it picks in the 3D view) is off. */
    paper(on: boolean) {
      more.disabled = on;
      more.title = on ? 'Made in the 3D view (back to the model); on a page: switch the sections on for the selected drawings' : 'A section parallel to a face you click: slanted planes too';
    },
  };
}
