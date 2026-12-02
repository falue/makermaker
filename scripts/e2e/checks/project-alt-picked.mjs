// In a sketch, edges Alt-picked then P: they become shapes at once (the Alt-click left the sketch: P projected nothing).
export default async function (t) {
  await t.run('box', { length: 60, width: 40, height: 20 });
  const sk = await t.run('sketch', { plane: 'xy', offset: 40 });
  await t.idle();
  await t.page.evaluate(() => window.makermaker.select([]));
  await t.page.locator('#left .tabs > *').nth(1).click();
  await t.wait(200);
  await t.page.locator('#left').getByText('Sketch 1', { exact: true }).first().click();
  await t.wait(400);
  await t.app('look', [0.0001, -0.0001, 1], [[-35, -25, 0], [35, 25, 40]]);
  await t.wait(600);
  await t.keyboard.down('Alt');
  for (const w of [[0, 20, 20], [0, -20, 20]]) {
    const p = await t.app('at', w);
    await t.mouse.move(p[0], p[1], { steps: 3 });
    await t.wait(200);
    await t.page.keyboard.down('Shift');
    await t.mouse.click(p[0], p[1]);
    await t.page.keyboard.up('Shift');
    await t.wait(200);
  }
  await t.keyboard.up('Alt');
  await t.shot('picked');
  await t.keyboard.press('p');
  await t.wait(800);
  const shapes = (await t.app('doc')).sketches.find((s) => s.id === sk)?.shapes.map((q) => q.kind) ?? 'the sketch is gone';
  await t.shot('projected');
  t.ok(shapes.length === 2 && shapes.every((k) => k === 'line'), `two lines, got ${JSON.stringify(shapes)}`);
}
