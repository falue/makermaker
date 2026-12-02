// The view's buttons top middle; the sketch's crumbs and switches at the edit bar's right end, the ✓ last; a drawing tool's
// mode row centred on its button, the mode in use marked; the mode note under that row, also for a hovered mode (no tooltip).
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
  const markedNow = () => t.page.evaluate(() => [...document.querySelectorAll('.flyout-at.modes > .flyout > .tool')].map((b) => b.classList.contains('on')));
  const before = (await markedNow()).indexOf(true);
  await t.keyboard.press('Alt'); // next mode: its note
  await t.wait(300);
  const box = (sel) => t.page.evaluate((s) => [...document.querySelectorAll(s)].filter((e) => e.offsetParent || getComputedStyle(e).position === 'fixed').map((e) => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom].map(Math.round); }), sel);
  const hit = (a, b) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];
  const [row] = await box('.flyout-at.modes > .flyout');
  t.ok(row, 'no mode row');
  const others = [...(await box('#editbar .overlay.crumbs')), ...(await box('#editbar .view-toggles > label:not([hidden])'))];
  t.ok(others.length > 1, 'no crumbs or switches in the edit bar');
  for (const o of others) t.ok(!hit(row, o), `mode row ${row} covers ${o}`);
  // right-aligned: the ✓ last, at the bar's right end, the corner just before it
  const end = await t.page.evaluate(() => { const bar = document.getElementById('editbar'); const ok = bar.lastElementChild; return [ok.classList.contains('ok'), ok.previousElementSibling?.classList.contains('view-corner'), Math.round(bar.getBoundingClientRect().right - ok.getBoundingClientRect().right)]; });
  t.ok(end[0] && end[1], `edit bar ends ${end}`);
  t.ok(end[2] < 20, `✓ ${end[2]} px from the bar's right end`);
  // Alt went to the next mode: that one marked; the row centred on the tool's button
  const marked = await markedNow();
  t.ok(marked[(before + 1) % marked.length] && marked.filter(Boolean).length === 1, `marked modes ${marked} after ${before}`);
  const [tool] = await box('.flyout-at.modes > .tool');
  t.near((row[1] + row[3]) / 2, (tool[1] + tool[3]) / 2, 'mode row middle to its button middle', 1);
  const [note] = await box('.mode-note');
  t.ok(note, 'no mode note');
  t.ok(note[1] >= row[3] && Math.abs(note[0] - row[0]) < 2, `mode note ${note} not under the row ${row}`);
  await t.shot('sketch-rect');
  // the view's buttons centred at the top, clear of the top row
  const [bar] = await box('.overlay.view-buttons');
  const view = await t.page.evaluate(() => { const r = document.querySelector('.overlay.view-buttons').parentElement.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; });
  t.near((bar[0] + bar[2]) / 2, (view[0] + view[2]) / 2, 'view buttons middle to the view middle', 1);
  t.ok(bar[1] - view[1] < 20, `view buttons ${bar} not at the top of the view ${view}`);
  // a mode hovered: its note under the row, no tooltip
  await t.wait(3200); // Alt's note gone
  const third = await box('.flyout-at.modes > .flyout > .tool');
  await t.page.mouse.move((third[2][0] + third[2][2]) / 2, (third[2][1] + third[2][3]) / 2);
  await t.wait(900);
  const hovered = await t.page.evaluate(() => [document.querySelector('.mode-note')?.textContent ?? '', !document.querySelector('.tooltip:not([hidden]):not(.follow)')]);
  t.ok(/turned/.test(hovered[0]), `hovered mode's note says ${hovered[0]}`);
  t.ok(hovered[1], 'a tooltip shows over the mode button');
  await t.shot('hovered-mode');
  await t.page.mouse.move(view[0] + 500, view[1] + 400);
  await t.wait(200);
  t.ok(!(await box('.mode-note')).length, 'the hovered note stays after the pointer left');
  await t.keyboard.press('Escape');
}
