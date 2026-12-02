// A circle drawn on a body's top face and pulled up: the body it joins is outlined; Alt to New body: not (0bfc6fb).
export default async function (t) {
  const id = await t.run('box', { length: 60, width: 60, height: 20 });
  await t.idle();
  await t.app('look', [1, -1, 1]);
  await t.wait(800);
  await t.page.evaluate(() => window.makermaker.select([]));
  await t.keyboard.press('3'); // circle
  const a = await t.app('at', [0, 0, 20]);
  const b = await t.app('at', [10, 0, 20]);
  await t.drag(a, b);
  await t.drop();
  // moving now pulls (up on screen: out of the face)
  await t.mouse.move(b[0], b[1] - 60, { steps: 8 });
  await t.wait(100);
  const join = (await t.app('view')).lit;
  await t.shot('join-lit');
  t.ok(join.length === 1 && join[0] === id, `pulling a join lights ${JSON.stringify(join)}, not the body`);
  await t.keyboard.press('Alt');
  await t.mouse.move(b[0], b[1] - 62, { steps: 2 });
  const after = (await t.app('view')).lit;
  await t.shot('after-alt');
  await t.keyboard.press('Escape');
  await t.keyboard.press('Escape');
  t.ok(after.length === 0, `New body still lights ${JSON.stringify(after)}`);
}
