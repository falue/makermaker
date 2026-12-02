// 3MF and GLB with several parts: a group, the parts' names and colours; the size dialog scales all of them as one;
// a 3MF of one part: a plain body. Files from scripts/make-test-parts.mjs.
import { execFileSync } from 'node:child_process';

export default async function (t) {
  execFileSync('node', ['scripts/make-test-parts.mjs']);
  for (const file of ['two-parts.3mf', 'two-parts.glb']) {
    await t.app('reset');
    await t.app('open', `testdata/${file}`);
    await t.idle();
    const doc = await t.app('doc');
    t.ok(doc.groups.length === 1 && doc.groups[0].name === 'two-parts', `${file}: groups ${JSON.stringify(doc.groups.map((g) => g.name))}`);
    const parts = doc.bodies.map((b) => [b.name, b.color, b.group]);
    t.ok(JSON.stringify(parts) === JSON.stringify([['Red cube', '#cc2222', doc.groups[0].id], ['Blue cube', '#2244cc', doc.groups[0].id]]), `${file}: parts ${JSON.stringify(parts)}`);
    // the size dialog: 40 mm along X typed as 100 scales both by 2.5
    const x = t.page.locator('.mesh-units input').first();
    t.ok(await x.inputValue() === '40', `${file}: X shows ${await x.inputValue()}, not 40`);
    await x.fill('100');
    await t.idle();
    await t.shot(file.replace('.', '-'));
    await t.page.locator('.mesh-units input').first().press('Enter');
    await t.page.keyboard.press('Enter');
    await t.idle();
    t.ok(!(await t.page.locator('.mesh-units').count()), `${file}: the size dialog stays open`);
    const [red, blue] = await Promise.all(doc.bodies.map((b) => t.app('solid', b.id)));
    t.near(red.box[1][0] - red.box[0][0], 25, `${file}: red cube's size`, 0.01);
    t.near(blue.box[0][0], 50, `${file}: blue cube's start`, 0.01);
  }
  await t.app('reset');
  await t.app('open', 'testdata/one-part.3mf');
  await t.idle();
  await t.page.keyboard.press('Enter');
  const doc = await t.app('doc');
  t.ok(!doc.groups.length && doc.bodies.length === 1 && doc.bodies[0].name === 'one-part', `one part: ${JSON.stringify(doc.bodies.map((b) => b.name))}, ${doc.groups.length} groups`);
}
