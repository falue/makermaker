// A body hidden by its own eye: its row greys (as rows do while all are hidden), the others stay dark.
export default async function (t) {
  const a = await t.run('box', { length: 10, width: 10, height: 10, name: 'Hidden one' });
  await t.run('box', { length: 10, width: 10, height: 10, at: [20, 0, 0], name: 'Shown one' });
  await t.idle();
  await t.page.evaluate((a) => window.makermaker.select([a]), a);
  await t.mouse.move(800, 500);
  await t.keyboard.press('v');
  await t.wait(300);
  const dim = (name) => t.page.locator('#left .listed', { hasText: name }).evaluate((r) => r.classList.contains('dimmed'));
  await t.shot('list');
  t.ok(await dim('Hidden one'), 'the hidden body\'s row is not grey');
  t.ok(!(await dim('Shown one')), 'the shown body\'s row is grey');
}
