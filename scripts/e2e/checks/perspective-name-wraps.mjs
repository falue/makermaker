// A perspective drawing's row in the Drawings tab: its name stays whole on one line ("Angl (perspective) ed" wrapped letter by letter).
export default async function (t) {
  const p = t.page;
  await t.run('box', { length: 40, width: 40, height: 20, name: 'A' });
  await t.idle();
  await p.locator('button[title^="Drawings:"]').click();
  await t.idle();
  await t.wait(2000);
  await t.idle();
  await p.getByText('Angled', { exact: true }).first().click();
  await t.wait(300);
  await p.getByText('Perspective', { exact: true }).click();
  await t.wait(1000);
  await t.idle();
  const row = p.locator('#left .listed .item', { hasText: '(perspective)' }).first();
  const name = row.locator('.name');
  const lines = await name.evaluate((e) => Math.round(e.getBoundingClientRect().height / parseFloat(getComputedStyle(e).lineHeight || '16')));
  const width = await name.evaluate((e) => e.getBoundingClientRect().width);
  await t.shot('list');
  t.ok(width > 60, `the name is ${width} px wide`);
  t.ok(lines <= 2, `the name takes ${lines} lines`);
}
