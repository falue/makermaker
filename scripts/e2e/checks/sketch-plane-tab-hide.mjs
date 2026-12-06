// New sketch, the origin's planes overlapping under the pointer (bug report 2026-11-25): Tab / Shift Tab step through
// them, V hides the lit one for this run, a click sketches on the one lit then; V over a body hides the body.
export default async function (t) {
  const p = t.page;
  const box = await t.run('box', { length: 40, width: 40, height: 20, at: [120, 0, 0] }); // beside the origin: the planes show
  await t.idle();
  await t.app('look', [1, -1, 1]);
  await t.wait(800);
  await p.evaluate(() => window.makermaker.select([]));
  await t.keyboard.press('s');
  await t.wait(200);
  const r = (await t.app('view')).aidPlanes.find((w) => w.id.endsWith(':xy')).rect[2];
  // on XY, with XZ in front of it (towards the camera)
  await t.mouse.move(...(await t.app('at', [0.5 * r, 0.3 * r, 0])));
  await t.wait(200);
  const lit = async () => (await p.evaluate(() => document.body.innerText.match(/Click (\w\w) plane to draw on it/)?.[1])) ?? null;
  const first = await lit();
  t.ok(first === 'XZ', `first lit: ${first}, not XZ`);
  await t.keyboard.press('Tab');
  await t.wait(100);
  const next = await lit();
  t.ok(next && next !== first, `Tab lit ${next}`);
  await t.shot('tab');
  await t.keyboard.press('Shift+Tab');
  await t.wait(100);
  t.ok((await lit()) === first, `Shift Tab lit ${await lit()}, not ${first}`);
  await t.keyboard.press('Tab');
  await t.wait(100);
  await t.keyboard.press('v');
  await t.wait(200);
  const planes = (await t.app('view')).aidPlanes.map((w) => w.id.split(':')[1].toUpperCase());
  t.ok(planes.length === 2 && !planes.includes(next), `after V: ${JSON.stringify(planes)}`);
  const now = await lit();
  t.ok(now && now !== next, `after V lit ${now}`);
  await t.shot('hidden');
  await t.mouse.click(...(await t.app('at', [0.5 * r, 0.3 * r, 0])));
  await t.wait(300);
  const sketch = (await t.app('doc')).sketches.at(-1);
  t.ok(sketch?.plane.kind === 'base' && sketch.plane.axis.toUpperCase() === now, `sketched on ${JSON.stringify(sketch?.plane)}, not ${now}`);
  // V on the plane lit first, no Tab before
  await t.keyboard.press('Escape');
  await t.wait(200);
  await t.keyboard.press('Escape');
  await p.evaluate(() => window.makermaker.select([]));
  await t.app('look', [1, -1, 1]); // entering the sketch turned the view
  await t.wait(600);
  await t.keyboard.press('s');
  await t.wait(200);
  const r2 = (await t.app('view')).aidPlanes.find((w) => w.id.endsWith(':xy')).rect[2];
  await t.mouse.move(...(await t.app('at', [0.5 * r2, 0.3 * r2, 0])));
  await t.wait(200);
  const lit0 = await lit();
  await t.keyboard.press('v');
  await t.wait(200);
  const left = (await t.app('view')).aidPlanes.map((w) => w.id.split(':')[1].toUpperCase());
  t.ok(lit0 && left.length === 2 && !left.includes(lit0), `V without Tab on ${lit0}: ${JSON.stringify(left)}`);
  await t.keyboard.press('Escape');
  await t.wait(200);
  await t.keyboard.press('Escape');
  await p.evaluate(() => window.makermaker.select([]));
  await t.app('look', [1, -1, 1]);
  await t.wait(600);
  await t.keyboard.press('s');
  await t.wait(200);
  await t.mouse.move(...(await t.app('at', [120, 0, 20])));
  await t.wait(200);
  await t.keyboard.press('v');
  await t.wait(300);
  t.ok((await t.app('doc')).bodies.find((b) => b.id === box)?.visible === false, 'V over the box left it shown');
  await t.keyboard.press('Escape');
}
