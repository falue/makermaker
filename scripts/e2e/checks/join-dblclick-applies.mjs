// Join picking ('.' with nothing selected, two bodies clicked): a double-click on empty space joins, as Enter does
// (the first click cleared the picks).
export default async function (t) {
  const p = t.page;
  const a = await t.run('box', { length: 20, width: 20, height: 20, name: 'Base' });
  const b = await t.run('box', { length: 20, width: 20, height: 20, at: [10, 0, 0], name: 'Other' });
  await t.idle();
  await t.app('look', [1, -1, 0.8], [[-40, -40, 0], [60, 40, 20]]);
  await t.wait(400);
  await p.evaluate(() => window.makermaker.select([]));
  await t.mouse.move(5, 600);
  await t.keyboard.press('.');
  await t.wait(200);
  await t.mouse.click(...(await t.app('at', [-8, -10, 10])));
  await t.wait(200);
  await t.mouse.click(...(await t.app('at', [18, -10, 10])));
  await t.wait(200);
  await t.mouse.dblclick(1100, 800);
  await t.idle();
  await t.wait(400);
  const doc = await t.app('doc');
  const join = doc.bodies.find((x) => x.id === a)?.features.find((f) => f.type === 'boolean' && f.body === b);
  await t.shot('joined');
  t.ok(join, 'nothing joined');
}
