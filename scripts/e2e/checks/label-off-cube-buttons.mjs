// A floating label kept off the view's controls also keeps off the camera buttons under the view cube (it landed on them).
export default async function (t) {
  const r = await t.page.evaluate(async () => {
    const { keepInside } = await import('/src/ui/inside.ts');
    const cube = document.querySelector('.viewcube');
    const view = cube.parentElement;
    const at = view.getBoundingClientRect();
    const b = cube.querySelector('.below-cube').getBoundingClientRect();
    const el = Object.assign(document.createElement('div'), { className: 'size-label', textContent: 'X -0.2 mm Y -1.2 mm' });
    view.append(el);
    const avoid = [...view.children].filter((o) => o !== el && !(o instanceof HTMLCanvasElement) && o.offsetParent);
    keepInside(el, b.left + b.width / 2 - at.left, b.top + b.height / 2 - at.top, true, undefined, 4, avoid);
    const q = el.getBoundingClientRect();
    el.remove();
    return { label: [q.left, q.top, q.right, q.bottom], buttons: [b.left, b.top, b.right, b.bottom] };
  });
  const [l, b] = [r.label, r.buttons];
  t.ok(!(l[0] < b[2] && l[2] > b[0] && l[1] < b[3] && l[3] > b[1]), `the label ${JSON.stringify(l)} lay on the camera buttons ${JSON.stringify(b)}`);
}
