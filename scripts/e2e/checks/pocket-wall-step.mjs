// A pocket (rectangle drawn on a box, pulled down): a click on its wall lights the pocket step and names it; Del removes the pocket.
export default async function (t) {
  const p = t.page;
  const box = await t.run('box', { length: 40, width: 40, height: 20 });
  await t.idle();
  await t.app('look', [1, -1, 0.8]);
  await t.wait(500);
  await p.evaluate(() => window.makermaker.select([]));
  await p.keyboard.press('2');
  const A = await t.app('at', [-10, -10, 20]);
  const B = await t.app('at', [10, 10, 20]);
  await t.drag(A, B);
  await t.drop();
  await p.mouse.move(B[0], B[1] + 20, { steps: 5 });
  await p.keyboard.type('-6');
  await p.keyboard.press('Enter');
  await t.idle();
  await p.keyboard.press('Escape');
  await p.keyboard.press('Escape');
  const v1 = (await t.app('solid', box)).volume;
  await p.evaluate(() => window.makermaker.select([]));
  await t.app('look', [0.3, -1, 1.6], [[-20, -20, 0], [20, 20, 20]]);
  await t.wait(500);
  const wall = await t.app('at', [0, 10, 17]); // mid-wall (a click near its top edge picks the sketch's outline)
  await p.mouse.move(...wall);
  await t.wait(250);
  await p.mouse.click(...wall);
  await t.wait(400);
  const sel = await t.app('selected');
  const text = await p.evaluate(() => document.body.innerText);
  await t.shot('wall-clicked');
  t.ok(sel.length === 1 && sel[0] === box, `selected ${JSON.stringify(sel)}, not the body`);
  t.ok(/Extrude|Cut|Pocket/.test(await p.evaluate(() => document.querySelector('footer')?.innerText ?? '')) || /Extrude 2|Cut 2/.test(text), 'the step is not named');
  await p.keyboard.press('Delete');
  await t.idle();
  await t.wait(300);
  const v2 = (await t.app('solid', box)).volume;
  t.ok(Math.abs(v2 - 32000) < 1, `volume after Del ${v2} (pocket ${v1})`);
}
