// Two rods pulled from one sketch circle; one rod's round side pulled to Ø 14 (bug report 2026-12-05): only that rod
// grows (a Diameter step of its own), the circle and the other rod stay Ø 10.
export default async function (t) {
  const sketch = await t.run('sketch', { plane: 'xy' });
  await t.run('circle', { sketch, x: 0, y: 0, diameter: 10 });
  const a = await t.run('extrude', { sketch, depth: 20 });
  const b = await t.run('extrude', { sketch, depth: 20 });
  await t.run('move', { ids: [b], by: [30, 0, 0] });
  await t.idle();
  await t.app('look', [1, -1, 1], [[-10, -10, 0], [40, 10, 20]]);
  await t.wait(800);
  await t.page.evaluate(() => window.makermaker.select([]));
  await t.keyboard.press('e');
  await t.wait(200);
  await t.mouse.click(...(await t.app('at', [0, -5, 10])));
  await t.wait(300);
  await t.keyboard.type('14');
  await t.keyboard.press('Enter');
  await t.idle();
  await t.shot('pulled');
  const doc = await t.app('doc');
  const width = async (id) => {
    const s = await t.app('solid', id);
    return s.box[1][1] - s.box[0][1];
  };
  t.near(await width(a), 14, 'the pulled rod', 0.05);
  t.near(await width(b), 10, 'the other rod', 0.05);
  t.near(Number.parseFloat(doc.sketches[0].shapes[0].d.e), 10, 'the sketch circle', 1e-6);
  t.ok(doc.bodies.find((x) => x.id === a).features.some((f) => f.type === 'diameter'), 'no Diameter step on the pulled rod');
}
