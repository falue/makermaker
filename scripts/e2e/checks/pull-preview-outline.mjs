// The pull preview of picked areas: walls only along their outline together, none where two picked areas meet (user
// 2026-12-05: a rectangle picked by its lines looked as if its circles were holes or picked twice).
export default async function (t) {
  const sketch = await t.run('sketch', { plane: 'xy' });
  await t.run('rectangle', { sketch, x: 0, y: 0, width: 80, height: 60 });
  for (const [x, y] of [[-40, -30], [40, -30], [-40, 30], [40, 30]]) {
    await t.run('circle', { sketch, x, y, diameter: 30 });
    await t.run('circle', { sketch, x: x * 0.85, y: y * 0.8, diameter: 6 });
  }
  await t.app('look', [0.6, -1, 0.8], [[-55, -45, 0], [55, 45, 20]]);
  await t.wait(800);
  await t.page.evaluate(() => window.makermaker.select([]));
  await t.keyboard.press('e');
  await t.wait(300);
  await t.keyboard.down('Shift');
  await t.mouse.click(...(await t.app('inSketch', sketch, 0, 30))); // the rectangle's top line: all inside it
  await t.keyboard.up('Shift');
  await t.wait(200);
  await t.shot('picked');
  await t.keyboard.press('Enter');
  await t.wait(200);
  await t.keyboard.type('15');
  await t.wait(500);
  await t.shot('pulling');
  // walls along the outline only: unit test in src/viewer/extrude.test.ts; the pull itself: the plain block
  await t.keyboard.press('Enter');
  await t.idle();
  const doc = await t.app('doc');
  const solid = await t.app('solid', doc.bodies[0].id);
  t.near(solid.volume, 80 * 60 * 15, 'volume', 1);
}
