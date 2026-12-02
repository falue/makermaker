// New sketch with nothing selected: three base planes at the origin, 120 % of the origin axes (60 px) on screen at any zoom (5872896).
export default async function (t) {
  await t.run('box', { length: 40, width: 40, height: 20, at: [120, 0, 0] }); // beside the origin: the planes show
  await t.idle();
  await t.app('look', [1, -1, 1]);
  await t.wait(800);
  await t.keyboard.press('Escape'); // nothing selected
  await t.page.evaluate(() => window.makermaker.select([]));
  await t.keyboard.press('s');
  await t.wait(200);
  const reach = async () => {
    const xy = (await t.app('view')).aidPlanes.find((p) => p.id.endsWith(':xy'));
    t.ok(xy, 'no base planes shown');
    const [o, e] = [await t.app('at', [0, 0, 0]), await t.app('at', [xy.rect[2], 0, 0])];
    return Math.hypot(e[0] - o[0], e[1] - o[1]); // along X on screen (foreshortened by the view)
  };
  const axes = async () => {
    const xy = (await t.app('view')).aidPlanes.find((p) => p.id.endsWith(':xy'));
    const [o, e] = [await t.app('at', [0, 0, 0]), await t.app('at', [(xy.rect[2] * 60) / 72, 0, 0])];
    return Math.hypot(e[0] - o[0], e[1] - o[1]);
  };
  const before = await reach();
  t.ok(before < 120, `the planes reach ${before.toFixed(0)} px along X, more than 120 % of the origin axes`);
  await t.shot('planes');
  // zoomed in: the same size on screen
  const o = await t.app('at', [0, 0, 0]);
  await t.mouse.move(...o);
  for (let k = 0; k < 5; k++) await t.mouse.wheel(0, -200), await t.wait(60);
  await t.wait(400);
  const after = await reach();
  t.near(after, before, 'their reach on screen after zooming', 3);
  t.near(after / (await axes()), 72 / 60, 'planes to axes', 0.01);
  await t.shot('zoomed');
  await t.keyboard.press('Escape');
}
