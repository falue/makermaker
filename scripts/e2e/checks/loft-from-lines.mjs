// Loft from lines that close an outline (meeting end to end, as Extrude takes them) to a circle: a click inside the area
// they close (or on one of them) takes the whole outline (bug reports 2026-12-05).
export default async function (t) {
  const a = await t.run('sketch', { plane: 'xy' });
  await t.run('line', { sketch: a, points: [[-15, -10], [15, -10], [15, 10]] });
  await t.run('line', { sketch: a, points: [[15, 10], [-15, 10], [-15, -10]] });
  const b = await t.run('sketch', { plane: 'xy', offset: 30 });
  await t.run('circle', { sketch: b, x: 0, y: 0, diameter: 16 });
  await t.idle();
  await t.page.evaluate(() => window.makermaker.select([]));
  await t.app('look', [0.5, -1, 0.6], [[-20, -15, 0], [20, 15, 30]]);
  await t.wait(600);
  await t.keyboard.press('k');
  await t.wait(200);
  for (const w of [[-11, -6, 0], [8, 0, 30]]) {
    const p = await t.app('at', w);
    await t.mouse.move(p[0], p[1], { steps: 3 });
    await t.mouse.click(p[0], p[1]);
  }
  await t.keyboard.press('Enter');
  await t.wait(600);
  await t.idle();
  await t.shot('lofted');
  const out = await t.page.evaluate(() => {
    const d = window.makermakerTest.doc();
    const loft = d.bodies.find((x) => x.features.some((f) => f.type === 'loft'));
    return loft && { sections: loft.features[0].sections.length, lines: loft.features[0].sections[0].lines?.length, solid: window.makermakerTest.solid(loft.id) };
  });
  // the outline's two lines kept with it: construction toggles later do not change it (unit test in src/doc/expand.test.ts)
  t.ok(out?.sections === 2 && out.lines === 2 && out.solid.volume > 3000 && !out.solid.error, JSON.stringify(out));
}
