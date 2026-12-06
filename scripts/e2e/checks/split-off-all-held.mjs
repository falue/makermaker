// Split off on a finish whose edges are all held (bug report 2026-12-06): it takes the size they take, no new step,
// the held note goes; it used to leave the step with no edges (an error) and the button stayed for more clicks.
export default async function (t) {
  const p = t.page;
  const box = await t.run('box', { length: 20, width: 20, height: 4 });
  await t.run('chamfer', { id: box, size: 15, edges: 'vertical' });
  await t.idle();
  await p.evaluate((b) => window.makermaker.select([b]), box);
  const button = p.getByRole('button', { name: 'Split off', exact: true });
  await button.waitFor({ timeout: 60000 });
  await t.shot('held');
  await button.click();
  await t.idle();
  await t.wait(500);
  await t.shot('split');
  const steps = (await t.app('doc')).bodies.find((b) => b.id === box).features;
  const finishes = steps.filter((f) => f.type === 'finish');
  t.ok(finishes.length === 1, `${finishes.length} finish steps, not 1`);
  const size = Number.parseFloat(finishes[0].size.e);
  t.ok(size > 9 && size < 15 && !finishes[0].skip.length, `step after Split off: ${JSON.stringify(finishes[0])}`);
  t.ok(!(await button.count()), 'Split off still shown');
  t.ok(!(await p.evaluate(() => document.body.innerText.includes('held at'))), 'held note still shown');
}
