// failed2.mmk rebuilt: a circle and the spike two lines close on it (one tangent) pull up as one solid; a line
// crossing itself closes two areas that both pull up (f413a86, 8a85f36).
export default async function (t) {
  const sketch = await t.run('sketch', { plane: 'xy' });
  await t.run('circle', { sketch, x: 0, y: 0, diameter: 41.4005 });
  await t.run('line', { sketch, points: [[-7.2653, 19.3834], [-41.5688, 64.9056]] });
  await t.run('line', { sketch, points: [[-19.7896, -6.0723], [-41.5688, 64.9056]] });
  // a figure eight: a line crossing itself once
  await t.run('line', { sketch, points: [[60, 0], [100, 40], [100, 0], [60, 40], [60, 0]] });
  await t.app('look', [0, 0, 1], [[-45, -25, 0], [105, 70, 0]]);
  await t.wait(800);
  await t.page.evaluate(() => window.makermaker.select([]));
  await t.keyboard.press('e');
  await t.wait(300);
  await t.keyboard.down('Shift'); // add-click: picks without pulling yet
  for (const p of [[0, 0], [-30, 45], [70, 20], [90, 20]]) {
    await t.mouse.click(...(await t.app('inSketch', sketch, ...p)));
    await t.wait(150);
  }
  await t.keyboard.up('Shift');
  await t.shot('picked');
  await t.keyboard.press('Enter'); // pull the picked ones
  await t.wait(200);
  await t.shot('pulling');
  await t.keyboard.type('27.5');
  await t.keyboard.press('Enter');
  await t.idle();
  await t.app('look', [1, -1, 1]);
  await t.wait(800);
  const doc = await t.app('doc');
  t.ok(doc.bodies.length >= 1, 'nothing was pulled');
  const solids = await Promise.all(doc.bodies.map((b) => t.app('solid', b.id)));
  const volume = solids.reduce((v, s) => v + s.volume, 0);
  const pieces = solids.reduce((v, s) => v + s.pieces, 0);
  await t.shot('pulled');
  t.ok(solids.every((s) => !s.broken && !s.error), `a build note: ${JSON.stringify(solids)}`);
  // circle 1346.17 + spike 612.03, the eight's two triangles 2 × 400, all × 27.5
  t.near(volume, (1346.17 + 612.03 + 800) * 27.5, 'volume', 50);
  t.ok(pieces === 3, `${pieces} pieces, not 3 (the circle with its spike one, the eight's two loops)`);
}
