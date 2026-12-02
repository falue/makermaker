// A hovered line's points and handles stay a moment after the pointer slips off it (coyote time), then go; back on in time: they stay.
export default async function (t) {
  const p = t.page;
  const s = await t.run('sketch', { plane: 'xy' });
  const line = await t.run('line', { sketch: s, points: [[-20, 0], [20, 0]] });
  await t.app('look', [0, 0, 1], [[-30, -30, 0], [30, 30, 1]]);
  await t.wait(400);
  await p.evaluate((s) => window.makermaker.select([s]), s);
  await p.getByRole('button', { name: 'Draw', exact: true }).click();
  await t.wait(1200); // the camera glides to the sketch
  const helped = async () => (await t.app('view')).helped;
  const on = await t.app('inSketch', s, 0, 0);
  const off = await t.app('inSketch', s, 0, 15);
  await t.mouse.move(...on);
  await t.wait(200);
  t.ok((await helped()) === line, `hovered: ${await helped()}`);
  await t.mouse.move(...off);
  await t.wait(150);
  t.ok((await helped()) === line, 'its handles went at once');
  await t.mouse.move(...on); // back in time
  await t.wait(700);
  t.ok((await helped()) === line, 'back on the line: they went anyway');
  await t.mouse.move(...off);
  await t.wait(800);
  t.ok((await helped()) === null, 'its handles stay for good');
}
