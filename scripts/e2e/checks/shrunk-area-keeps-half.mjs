// hasi new repaired rebuilt: a rect a line splits, its upper half pulled; the rect shrunk (20 → 6 tall, by its
// parameter) until the picked point lies outside: the pull keeps the upper half, smaller, and does not fail (5f50d20).
export default async function (t) {
  await t.run('parameter', { name: 'h', value: '20mm' });
  const sketch = await t.run('sketch', { plane: 'xy' });
  await t.run('rectangle', { sketch, x: 0, y: 0, width: 20, height: '$h' });
  await t.run('line', { sketch, points: [[-15, 0], [15, 0]] });
  await t.app('look', [0, 0, 1], [[-15, -10, 0], [15, 10, 0]]);
  await t.wait(800);
  await t.page.evaluate(() => window.makermaker.select([]));
  await t.keyboard.press('e');
  await t.wait(200);
  await t.keyboard.down('Shift');
  await t.mouse.click(...(await t.app('inSketch', sketch, 0, 8)));
  await t.keyboard.up('Shift');
  await t.keyboard.press('Enter');
  await t.wait(200);
  await t.keyboard.type('5');
  await t.keyboard.press('Enter');
  await t.idle();
  const [body] = (await t.app('doc')).bodies;
  t.ok(body, 'nothing was pulled');
  const big = await t.app('solid', body.id);
  t.near(big.box[1][1] - big.box[0][1], 10, 'the pulled half before', 0.01);
  await t.run('parameter', { name: 'h', value: '6mm' });
  await t.idle();
  await t.app('look', [1, -1, 1]);
  await t.wait(800);
  await t.shot('shrunk');
  const small = await t.app('solid', body.id);
  t.ok(!small.broken && !small.error, `after shrinking: ${small.broken ?? small.error}`);
  t.near(small.box[0][1], 0, 'the kept half starts at the line', 0.01);
  t.near(small.box[1][1], 3, 'the kept half ends at the shrunk top', 0.01);
}
