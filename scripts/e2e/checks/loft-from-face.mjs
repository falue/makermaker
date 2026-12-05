// Loft from a flat face of a body to a sketch circle: the face gets a sketch with its outline, the loft runs from it to
// the circle (bug report 2026-12-05: a face click did nothing). Clicked quickly: the circle's click is not lost while
// the face's outline is read.
export default async function (t) {
  await t.run('box', { length: 40, width: 30, height: 10 });
  const sk = await t.run('sketch', { plane: 'xy', offset: 40 });
  await t.run('circle', { sketch: sk, x: 0, y: 0, diameter: 20 });
  await t.idle();
  await t.page.evaluate(() => window.makermaker.select([]));
  await t.app('look', [0.5, -1, 0.6], [[-25, -20, 0], [25, 20, 40]]);
  await t.wait(600);
  await t.keyboard.press('k');
  await t.wait(200);
  const face = await t.app('at', [10, -15, 3]); // the box's front face
  const ring = await t.app('at', [10, 0, 40]); // the circle's outline
  await t.mouse.move(face[0], face[1], { steps: 3 });
  await t.mouse.click(face[0], face[1]);
  await t.mouse.move(ring[0], ring[1], { steps: 3 });
  await t.mouse.click(ring[0], ring[1]);
  await t.keyboard.press('Enter');
  await t.wait(800);
  await t.idle();
  await t.shot('lofted');
  const out = await t.page.evaluate(() => {
    const d = window.makermakerTest.doc();
    const loft = d.bodies.find((b) => b.features.some((f) => f.type === 'loft'));
    return { sections: loft?.features[0].sections.length, faceSketch: d.sketches.at(-1).name, solid: loft && window.makermakerTest.solid(loft.id) };
  });
  t.ok(out.sections === 2 && out.faceSketch.startsWith('Loft face of') && out.solid?.volume > 1000 && !out.solid.error, JSON.stringify(out));
}
