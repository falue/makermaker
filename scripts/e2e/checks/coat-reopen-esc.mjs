// A reopened coat: Select faces to exclude, Done, Esc keeps the coat (it deleted the step); a curved face clicked to
// exclude is refused with a word (it was taken and made a two-piece mess).
export default async function (t) {
  const p = t.page;
  const id = await t.run('box', { length: 30, width: 30, height: 20 });
  await t.run('fillet', { id, size: 5, edges: 'top' });
  await t.run('coat', { id, thickness: 2 });
  await t.idle();
  await t.app('look', [1, -1, 0.8]);
  await t.wait(400);
  const coats = async () => (await t.app('doc')).bodies[0].features.filter((f) => f.type === 'coat');
  const reopen = async () => {
    await p.evaluate((i) => window.makermaker.select([i]), id);
    await t.wait(400);
    if (!(await p.locator('button[title^="Edit it in its panel"]:visible').count())) await p.getByText(/Object history/).first().click();
    await t.wait(300);
    const edits = p.locator('button[title^="Edit it in its panel"]:visible');
    await edits.nth((await edits.count()) - 1).click();
    await t.wait(600);
  };
  await reopen();
  await p.getByRole('button', { name: /Select faces to exclude/ }).click();
  await t.idle();
  await t.wait(500);
  // the top front fillet: a quarter round along the front edge
  const r = 5;
  const curved = await t.app('at', [0, -15 + r - r * Math.SQRT1_2, 20 - r + r * Math.SQRT1_2]);
  await t.mouse.move(...curved);
  await t.mouse.click(...curved);
  await t.wait(400);
  const said = await p.evaluate(() => document.body.innerText.includes('only flat faces can stay where they are'));
  const button = await p.getByRole('button', { name: /Done with faces/ }).innerText();
  await t.shot('curved-refused');
  t.ok(said, 'a curved face is not refused with a word');
  t.ok(button.includes('(0)'), `the curved face was taken: ${button}`);
  await p.getByRole('button', { name: /Done with faces/ }).click();
  await t.idle();
  await p.keyboard.press('Escape');
  await t.idle();
  await t.wait(300);
  const left = await coats();
  t.ok(left.length === 1 && left[0].thickness.e === '2', `coat after Esc: ${JSON.stringify(left)}`);
}
