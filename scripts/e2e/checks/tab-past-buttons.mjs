// A sketch rectangle's panel: Tab goes field by field, also onto and past the L / W link button after a typed change
// (the link button's Tab selected the next object under the pointer; the rebuild after a commit lost the button's focus).
export default async function (t) {
  const sk = await t.run('sketch', { plane: 'xy' });
  await t.run('rectangle', { sketch: sk, x: 0, y: 0, width: 40, height: 20 });
  await t.idle();
  await t.page.evaluate(() => window.makermaker.select([]));
  await t.page.locator('#left .tabs > *').nth(1).click();
  await t.wait(200);
  await t.page.locator('#left').getByText('Sketch 1', { exact: true }).first().click();
  await t.wait(500);
  const e = await t.app('inSketch', sk, 20, 0);
  await t.mouse.move(e[0], e[1], { steps: 3 });
  await t.mouse.click(e[0], e[1]);
  await t.wait(600);
  const at = () => t.page.evaluate(() => { const a = document.activeElement; return a?.dataset.path?.split('.').pop() ?? a?.title?.split(':')[0] ?? a?.tagName; });
  await t.page.locator('input[data-path$="@w"]').focus();
  await t.keyboard.type('+1');
  const seen = [];
  for (let i = 0; i < 3; i++) {
    await t.keyboard.press('Tab');
    await t.wait(400);
    seen.push(await at());
  }
  await t.shot('tabbed');
  t.ok(JSON.stringify(seen) === JSON.stringify(['Link L and W', '@h', 'r']), `Tab went ${JSON.stringify(seen)}`);
  const w = (await t.app('doc')).sketches[0].shapes[0];
  t.ok(JSON.stringify(w).includes('40+1') || JSON.stringify(w).includes('41'), `L not committed: ${JSON.stringify(w).slice(0, 200)}`);
}
