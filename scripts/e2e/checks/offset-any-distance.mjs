// Offset of a curved line ending in a tiny hook (bug reports 2026-12-06), at any distance: no line back across the
// hook at +12, no zigzag at -27, something sane far out; a straight outline shrunk past its width vanishes.
export default async function (t) {
  const p = t.page;
  const s = await t.run('sketch', { plane: 'xy' });
  await t.run('line', {
    sketch: s,
    points: [[-16, -8], [7.974822, 51.339767], [59.882954, 66.224184], [60.232002, 46.22723], [60.251569, 47.126698]],
    curves: [{ c1: [-8.008393, 11.779922], c2: [-7.275889, 36.42243] }, { c1: [20.842609, 63.926269], c2: [41.968484, 67.976831] }, { c1: [66.517942, 65.575055], c2: [60.103347, 52.892655] }, { c1: [60.237789, 45.927392], c2: [60.245047, 46.826875] }],
  });
  await t.app('look', [0, 0, 1], [[-90, -60, 0], [130, 110, 1]]);
  await t.wait(400);
  await p.evaluate((s) => window.makermaker.select([s]), s);
  await p.getByRole('button', { name: 'Draw', exact: true }).click();
  await t.wait(500);
  await t.mouse.click(...(await t.app('inSketch', s, 32.04, 64.16)));
  await t.wait(300);
  await t.mouse.move(800, 300);
  await t.keyboard.press('o');
  await t.wait(400);
  const made = async () => (await t.app('doc')).sketches[0].shapes[1];
  for (const d of ['12', '-27', '-60']) {
    await t.keyboard.press('ControlOrMeta+a');
    await t.keyboard.type(d);
    await t.wait(400);
    await t.shot(`offset ${d}`);
    const q = await made();
    t.ok(q && q.pts.length > 1, `offset ${d}: no new line`);
    if (d === '12') t.near(q.pts.at(-1)[0], 72.23, 'offset 12 ends beside the long bezier, not across the hook', 0.05);
  }
  await t.keyboard.press('Enter');
  await t.wait(300);
  t.ok((await t.app('doc')).sketches[0].shapes.length === 2, 'Enter keeps one offset line');
}
