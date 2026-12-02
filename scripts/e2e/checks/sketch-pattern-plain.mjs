// Pattern on a sketch's shapes: plain copies, no pattern kept (55a2268).
export default async function (t) {
  const sketch = await t.run('sketch', { plane: 'xy' });
  await t.run('rectangle', { sketch, x: 0, y: 0, width: 20, height: 10 });
  await t.app('look', [0, 0, 1]);
  await t.wait(800);
  await t.page.evaluate((s) => window.makermaker.select([s]), sketch);
  await t.tool('pattern');
  await t.wait(300);
  await t.shot('panel');
  await t.keyboard.press('Enter');
  const s = (await t.app('doc')).sketches[0];
  t.ok(s.shapes.length === 3, `${s.shapes.length} shapes, not 3`);
  t.ok(!s.patterns, 'a pattern step was kept in the sketch');
}
