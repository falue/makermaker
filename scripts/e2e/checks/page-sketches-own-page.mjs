// A page's own lines (a circle drawn on Page 1) show only on that page: not on a new Page 2, nor after switching back
// and forth (they stayed on screen until something else was changed); drawing tools draw only on the paper, also once
// the page has lines (they drew beside it).
export default async function (t) {
  const p = t.page;
  await t.run('box', { length: 60, width: 40, height: 20, name: 'Plate' });
  await t.idle();
  await p.locator('button[title^="Drawings:"]').click();
  await t.idle();
  await t.wait(2500);
  await t.idle();
  await t.keyboard.press('3');
  await t.wait(200);
  await t.drag(await t.app('at', [80, 150, 0]), await t.app('at', [100, 150, 0]));
  await t.drop();
  await t.wait(300);
  const sketch = (await t.app('doc')).sketches[0].id;
  await t.drag(await t.app('at', [-40, 150, 0]), await t.app('at', [-20, 150, 0])); // left of the paper, the tool still on
  await t.drop();
  await t.wait(300);
  await t.keyboard.press('Escape');
  await t.keyboard.press('Escape');
  const shapes = (await t.app('doc')).sketches.flatMap((k) => k.shapes).length;
  t.ok(shapes === 1, `${shapes} shapes: one was drawn beside the paper`);
  t.ok((await t.app('sketches')).includes(sketch), 'the circle does not show on its page');
  await p.getByRole('button', { name: '+ New page' }).click();
  await t.idle();
  await t.wait(800);
  t.ok(!(await t.app('sketches')).includes(sketch), 'Page 1\'s circle shows on the new Page 2');
  await p.locator('#left').getByText('Page 1', { exact: true }).click();
  await t.wait(500);
  t.ok((await t.app('sketches')).includes(sketch), 'the circle is gone from Page 1');
  await p.locator('#left').getByText('Page 2', { exact: true }).click();
  await t.wait(500);
  await t.shot('page2');
  t.ok(!(await t.app('sketches')).includes(sketch), 'Page 1\'s circle shows on Page 2 again');
}
