// Project, double-click an edge: its chain is one shape (the clicked edge is not added again), one undo removes it.
export default async function (t) {
  const R = await t.run('box', { length: 60, width: 40, height: 20, radius: 5 });
  await t.run('hole', { id: R, x: 15, y: 0, diameter: 10 });
  const sk = await t.run('sketch', { plane: 'xy', offset: 40 });
  await t.idle();
  await t.page.evaluate(() => window.makermaker.select([]));
  await t.page.locator('#left .tabs > *').nth(1).click();
  await t.wait(200);
  await t.page.locator('#left').getByText('Sketch 1', { exact: true }).first().click();
  await t.wait(400);
  await t.app('look', [0.0001, -0.0001, 1], [[-35, -25, 0], [35, 25, 40]]);
  await t.wait(600);
  await t.keyboard.press('p');
  await t.wait(300);
  const shapes = async () => (await t.app('doc')).sketches.find((s) => s.id === sk).shapes.map((q) => q.kind);
  const r = 5 * Math.SQRT1_2;
  for (const [what, w] of [['hole rim', [15 + r, r, 20]], ['rounded outline', [25 + r, 15 + r, 20]]]) {
    const p = await t.app('at', w);
    await t.mouse.move(p[0] + 40, p[1] + 40);
    await t.wait(500);
    await t.mouse.move(p[0], p[1], { steps: 3 });
    await t.wait(250);
    await t.mouse.down();
    await t.mouse.up();
    await t.wait(150);
    await t.mouse.down({ clickCount: 2 });
    await t.mouse.up({ clickCount: 2 });
    await t.wait(800);
    const made = await shapes();
    await t.shot(what);
    t.ok(made.length === 1, `${what}: one shape, got ${JSON.stringify(made)}`);
    await t.keyboard.press('Meta+z');
    await t.wait(400);
    t.ok((await shapes()).length === 0, `${what}: one undo removes it all, left ${JSON.stringify(await shapes())}`);
  }
}
