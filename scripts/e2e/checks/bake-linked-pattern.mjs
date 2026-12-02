// Bake on a linked pattern's original: the original and each copy become bodies of their own, each a baked solid (19549b8).
export default async function (t) {
  const a = await t.run('box', { length: 10, width: 10, height: 10 });
  await t.run('body_pattern', { ids: [a], mode: 'grid', pcs: [3, 1, 1], gap: [5, 5, 5], size: [10, 10, 10], linked: true, mid: [0, 0, 5] });
  await t.idle();
  t.ok((await t.app('doc')).bodies.filter((b) => b.link === a).length === 2, 'the pattern made no 2 linked copies');
  await t.app('look', [1, -1, 1]);
  await t.wait(800);
  await t.page.evaluate((a) => window.makermaker.select([a]), a);
  await t.tool('bake');
  let doc;
  for (let k = 0; k < 100; k++) {
    await t.wait(200);
    doc = await t.app('doc');
    if (doc.bodies.every((b) => b.features[0]?.source === 'baked')) break;
  }
  await t.idle();
  doc = await t.app('doc');
  t.ok(doc.bodies.length === 3, `${doc.bodies.length} bodies after baking, not 3`);
  t.ok(doc.bodies.every((b) => !b.link && b.features.length === 1 && b.features[0].source === 'baked'), 'not every body is unlinked and baked');
}
