// Pattern grid: an axis of 1 piece shows no gap field; typing 2 into its pcs shows it.
export default async function (t) {
  const a = await t.run('box', { length: 10, width: 10, height: 10 });
  await t.idle();
  await t.page.evaluate((id) => window.makermaker.select([id]), a);
  await t.tool('pattern');
  await t.wait(400);
  const shown = () => t.page.evaluate(() => [...document.querySelectorAll('.axis-move .cell')].filter((c) => c.offsetParent).map((c) => c.textContent.trim()).filter((s) => /gap/.test(s)));
  const first = await shown();
  await t.shot('three-by-one');
  t.ok(JSON.stringify(first) === JSON.stringify(['X gap']), `gaps shown: ${JSON.stringify(first)}`);
  const ypcs = t.page.locator('.axis-move input').nth(1);
  await ypcs.focus();
  await ypcs.evaluate((el) => el.select());
  await t.keyboard.type('2');
  await t.wait(100);
  const second = await shown();
  t.ok(JSON.stringify(second) === JSON.stringify(['X gap', 'Y gap']), `after Y 2: ${JSON.stringify(second)}`);
  await t.keyboard.press('Escape');
}
