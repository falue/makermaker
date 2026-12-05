// Shell on a loft from a curved outline to a circle, both ends open, walls 2 mm (bug report 2026-12-05: "walls 2 mm
// thick do not fit"): OpenCascade's walls were sound but their loose edges meshed past the body's box.
export default async function (t) {
  await t.app('open', 'testdata/loft-shell.mmk');
  await t.idle();
  await t.shot('shelled');
  const out = await t.page.evaluate(() => {
    const body = window.makermakerTest.doc().bodies.find((b) => b.name === 'Loft 349');
    return window.makermakerTest.solid(body.id);
  });
  t.ok(out && !out.error && !out.broken && out.volume > 20000 && out.volume < 25000, JSON.stringify(out));
}
