// Bake shell front rebuilt: its tool bodies vanish (none listed as objects), the electronics part it cuts with a 1 mm
// clearance (a coat of it as a body) stays, the cuts stay in the baked solid; Undo brings the tools back (2990400).
export default async function (t) {
  const shell = await t.run('box', { length: 80, width: 50, height: 20, name: 'shell front' });
  const board = await t.run('box', { length: 30, width: 20, height: 6, at: [-15, 0, 10], name: 'electronics' });
  const clearance = await t.run('coat', { id: board, thickness: 1, newBody: true });
  const hole = await t.run('cylinder', { diameter: 8, height: 30, at: [25, 0, -5], name: 'hole' });
  await t.run('boolean', { op: 'subtract', target: shell, tools: [clearance, hole] });
  await t.idle();
  const before = await t.app('solid', shell);
  const was = (await t.app('doc')).bodies.map((b) => b.id).sort();
  await t.app('look', [1, -1, 1]);
  await t.wait(800);
  await t.page.evaluate((s) => window.makermaker.select([s]), shell);
  await t.tool('bake');
  let doc;
  for (let k = 0; k < 100; k++) {
    await t.wait(200);
    doc = await t.app('doc');
    if (doc.bodies.find((b) => b.id === shell)?.features[0]?.source === 'baked') break;
  }
  await t.idle();
  doc = await t.app('doc');
  await t.shot('baked');
  const left = doc.bodies.map((b) => b.name).sort();
  t.ok(JSON.stringify(left) === JSON.stringify(['electronics', 'shell front']), `after baking: ${JSON.stringify(left)}`);
  const listed = (name) => t.page.locator('#left').getByText(name, { exact: true }).count();
  t.ok((await listed('electronics')) === 1 && !(await listed('hole')), 'the list does not show electronics alone beside the shell');
  t.near((await t.app('solid', shell)).volume, before.volume, 'the baked solid lost its cuts', 10);
  await t.keyboard.press('Meta+z');
  await t.idle();
  const back = (await t.app('doc')).bodies.map((b) => b.id).sort();
  await t.shot('undone');
  t.ok(JSON.stringify(back) === JSON.stringify(was), `Undo: ${back.length} bodies, not the ${was.length} before`);
}
