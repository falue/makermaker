// The view's buttons sit bottom left over the Section view drawer (rising as it opens); the sketch's crumbs and switches
// in the top row clear of a drawing tool's mode row (centred on its button, the mode in use marked); the mode note under that row.
export default async function (t) {
  await t.run('box', { length: 40, width: 40, height: 20 });
  await t.idle();
  await t.page.evaluate(() => window.makermaker.select([]));
  await t.keyboard.press('s');
  await t.wait(300);
  await t.page.mouse.click(...(await t.app('at', [0, 0, 0])));
  await t.wait(500);
  await t.keyboard.press('2'); // rectangle
  await t.wait(300);
  await t.keyboard.press('Alt'); // next mode: its note
  await t.wait(300);
  const box = (sel) => t.page.evaluate((s) => [...document.querySelectorAll(s)].filter((e) => e.offsetParent || getComputedStyle(e).position === 'fixed').map((e) => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom].map(Math.round); }), sel);
  const hit = (a, b) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];
  const [row] = await box('.flyout-at.modes > .flyout');
  t.ok(row, 'no mode row');
  const others = [...(await box('.overlay.crumbs')), ...(await box('.view-toggles > label:not([hidden])'))];
  t.ok(others.length, 'no crumbs or switches showing');
  for (const o of others) t.ok(!hit(row, o), `mode row ${row} covers ${o}`);
  // Alt went to the second mode: that one marked; the row centred on the tool's button
  const marked = await t.page.evaluate(() => [...document.querySelectorAll('.flyout-at.modes > .flyout > .tool')].map((b) => b.classList.contains('on')));
  t.ok(marked[1] && marked.filter(Boolean).length === 1, `marked modes ${marked}`);
  const [tool] = await box('.flyout-at.modes > .tool');
  t.near((row[1] + row[3]) / 2, (tool[1] + tool[3]) / 2, 'mode row middle to its button middle', 1);
  const [note] = await box('.mode-note');
  t.ok(note, 'no mode note');
  t.ok(note[1] >= row[3] && Math.abs(note[0] - row[0]) < 2, `mode note ${note} not under the row ${row}`);
  await t.shot('sketch-rect');
  const buttons = async () => (await box('.overlay.view-buttons'))[0];
  const drawer = async () => (await box('.drawer.left'))[0];
  const tab = async () => (await box('.drawer.left .drawer-tab'))[0];
  const clear = async (what) => {
    await t.wait(600);
    const [b, top] = [await buttons(), (await tab())[1]];
    t.ok(b[3] <= top, `${what}: view buttons ${b} reach under the drawer's top ${top}`);
    t.ok(top - b[3] < 20, `${what}: view buttons ${b} float far above the drawer (${top})`);
  };
  const open = await t.page.evaluate(() => document.querySelector('.drawer.left').classList.contains('open'));
  await clear(open ? 'open' : 'closed');
  await t.page.click('.drawer.left .drawer-tab');
  await clear(open ? 'closed' : 'open');
  await t.shot('drawer-toggled');
  await t.page.click('.drawer.left .drawer-tab');
  await t.keyboard.press('Escape');
}
