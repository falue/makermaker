// A regular polygon's Sides typed as `$n` stays the parameter (it was stored as the plain number).
export default async function (t) {
  const p = t.page;
  await t.run('parameter', { name: 'n', value: '5' });
  await t.idle();
  const s = await t.run('sketch', { plane: 'xy' });
  await t.app('look', [0, 0, 1], [[-30, -30, 0], [30, 30, 1]]);
  await t.wait(400);
  await p.evaluate((s) => window.makermaker.select([s]), s);
  await p.getByRole('button', { name: 'Draw', exact: true }).click();
  await t.wait(400);
  await t.keyboard.press('4');
  const a = await t.app('inSketch', s, 0, 0);
  const b = await t.app('inSketch', s, 10, 0);
  await t.mouse.move(...a);
  await t.mouse.down();
  await t.mouse.move(...b, { steps: 5 });
  await t.keyboard.type('20');
  await t.keyboard.press('Tab');
  await t.keyboard.type('$n');
  await t.wait(300);
  await t.mouse.up();
  await t.keyboard.press('Enter');
  await t.wait(400);
  const shapes = (await t.app('doc')).sketches[0].shapes;
  t.ok(shapes.length === 1, `${shapes.length} shapes`);
  t.ok(shapes[0]?.sides?.e === '$n', `sides stored as ${JSON.stringify(shapes[0]?.sides)}`);
}
