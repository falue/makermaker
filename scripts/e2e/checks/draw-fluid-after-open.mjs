// Right after opening a big design (HASI FINAL, 360 bodies; online_file and LIO test are gone): Rectangle follows the
// pointer fluidly, draws, Esc ends it. Frames counted while the pointer moves.
export default async function (t) {
  await t.app('open', 'testdata/HASI FINAL FINAL FIANL.mmk');
  await t.idle();
  await t.shot('opened');
  const rects = (doc) => doc.sketches.reduce((n, s) => n + s.shapes.filter((q) => q.kind === 'rect').length, 0);
  const before = rects(await t.app('doc'));
  await t.keyboard.press('2'); // rectangle
  const frames = () => t.page.evaluate(() => new Promise((done) => {
    const times = [];
    const tick = (now) => (times.push(now), times.length < 60 ? requestAnimationFrame(tick) : done(times));
    requestAnimationFrame(tick);
  }));
  const counted = frames();
  for (let k = 0; k < 60; k++) await t.mouse.move(600 + 6 * k, 500 + 2 * k);
  const times = await counted;
  const gaps = times.slice(1).map((v, k) => v - times[k]).sort((a, b) => a - b);
  const fps = 1000 / gaps[Math.floor(gaps.length / 2)];
  const worst = gaps.at(-1);
  console.log(`    drawing after open: ${fps.toFixed(0)} fps (median), worst frame ${worst.toFixed(0)} ms`);
  await t.app('look', [1, -1, 1]); // saved looking from below the ground: from above to draw on it
  await t.wait(900);
  await t.drag([350, 300], [450, 380]); // in empty space, beside the model
  await t.drop();
  await t.wait(200);
  await t.keyboard.press('Escape'); // keep it flat
  await t.idle();
  await t.shot('drawn');
  await t.keyboard.press('Escape');
  const after = rects(await t.app('doc'));
  t.ok(fps >= 30, `only ${fps.toFixed(0)} fps while drawing`);
  t.ok(worst < 500, `a frame took ${worst.toFixed(0)} ms`);
  t.ok(after === before + 1, `${after - before} rectangles drawn, not 1`);
}
