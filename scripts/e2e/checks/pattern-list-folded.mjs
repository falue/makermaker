// Pattern: bodies clicked for it unfold nothing; the groups it makes start folded (067c84b).
export default async function (t) {
  const a = await t.run('box', { length: 10, width: 10, height: 10 });
  const g = await t.run('group', { ids: [a], name: 'Holder' });
  await t.idle();
  await t.app('look', [1, -1, 1]);
  await t.wait(800);
  // folded by its arrow in the list (a group made by a command starts open)
  await t.page.click('#left .tabs [data-tab="objects"]');
  if (!(await t.app('folded')).includes(g)) await t.page.click(`#left [data-id="${g}"] .fold`);
  t.ok((await t.app('folded')).includes(g), 'the group did not fold');
  // tool first, then the body clicked in the view
  await t.page.evaluate(() => window.makermaker.select([]));
  await t.tool('pattern');
  await t.mouse.click(...(await t.app('body', a)));
  await t.wait(100);
  t.ok((await t.app('folded')).includes(g), 'clicking the body for Pattern unfolded its group');
  await t.keyboard.press('Escape');
  // the group patterned: its copies (groups) folded
  await t.page.evaluate((g) => window.makermaker.select([g]), g);
  await t.tool('pattern');
  await t.wait(300);
  await t.shot('panel');
  await t.keyboard.press('Enter');
  await t.idle();
  const doc = await t.app('doc');
  const made = doc.groups.filter((x) => x.id !== g).map((x) => x.id);
  t.ok(made.length >= 2, `the pattern made ${made.length} groups`);
  const folded = await t.app('folded');
  t.ok(made.every((id) => folded.includes(id)), 'a group the pattern made is not folded');
}
