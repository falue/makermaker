// A real design from testdata opens and builds (t.app('open', path)): testdata/desk-lamp.mmk (node scripts/make-test-lamp.mjs).
export default async function (t) {
  await t.app('open', 'testdata/desk-lamp.mmk');
  await t.idle();
  const doc = await t.app('doc');
  t.ok(doc.bodies.length > 0, 'desk-lamp.mmk opened with no bodies');
}
