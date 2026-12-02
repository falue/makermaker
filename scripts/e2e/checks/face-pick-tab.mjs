// Tab while a tool picks a face (the laser's "Pick a face"): steps through the faces under the pointer without
// throwing (a line or helper under the pointer has no faces), and the click after it picks.
export default async function (t) {
  const p = t.page;
  const a = await t.run('box', { length: 40, width: 40, height: 20 });
  await t.idle();
  await t.app('look', [1, -1, 1]);
  await t.wait(500);
  await p.evaluate((a) => window.makermaker.select([a]), a);
  await p.locator('#topbar [title^="Export for the laser"]').first().click();
  await t.wait(1500);
  await p.locator('.export-panel button', { hasText: 'Pick a face' }).first().click();
  await t.wait(300);
  // the panel may lie over the box: let the pointer through to the view
  await p.evaluate(() => (document.querySelector('.export-panel').style.pointerEvents = 'none'));
  const top = await t.app('at', [-15, -15, 20]);
  await t.mouse.move(...top, { steps: 3 });
  await t.wait(200);
  await t.keyboard.press('Tab');
  await t.wait(200);
  await t.keyboard.press('Tab');
  await t.wait(200);
  await t.shot('stepped');
  await t.mouse.click(...top);
  await t.wait(800);
  const row = await p.evaluate(() => document.querySelector('.export-panel .export-row')?.textContent ?? '');
  t.ok(!/Auto face/.test(row), `no face was picked: the row reads "${row.slice(0, 80)}"`);
}
