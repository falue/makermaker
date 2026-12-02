// Offset further inside than a shape holds (Ø6 circle, -5): the tool says it vanishes and Enter makes nothing
// (it made a Ø0.01 circle without a word).
export default async function (t) {
  const p = t.page;
  const s = await t.run('sketch', { plane: 'xy' });
  await t.run('circle', { sketch: s, x: 0, y: 0, diameter: 6 });
  await t.app('look', [0, 0, 1], [[-20, -20, 0], [20, 20, 1]]);
  await t.wait(400);
  await p.evaluate((s) => window.makermaker.select([s]), s);
  await p.getByRole('button', { name: 'Draw', exact: true }).click();
  await t.wait(500);
  await t.mouse.click(...(await t.app('inSketch', s, 3, 0)));
  await t.wait(300);
  await t.mouse.move(800, 300);
  await t.keyboard.press('o');
  await t.wait(400);
  await t.keyboard.type('-5');
  await t.wait(400);
  const says = await p.evaluate(() => document.body.innerText.includes('vanishes this far inside'));
  await t.shot('vanishes');
  await t.keyboard.press('Enter');
  await t.wait(400);
  const shapes = (await t.app('doc')).sketches[0].shapes.length;
  t.ok(says, 'the tool does not say the shape vanishes');
  t.ok(shapes === 1, `${shapes} shapes after Enter, not 1`);
}
