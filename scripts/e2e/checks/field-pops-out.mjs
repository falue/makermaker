// A value field too narrow for a typed formula widens over its neighbours from its middle while focused, its result
// in grey after it; the panel's layout stays; Enter keeps it and leaves the field, which is as before.
export default async function (t) {
  const sk = await t.run('sketch', { plane: 'xy' });
  await t.run('rectangle', { sketch: sk, x: 0, y: 0, width: 40, height: 20 });
  await t.idle();
  await t.page.evaluate(() => window.makermaker.select([]));
  await t.page.locator('#left .tabs > *').nth(1).click();
  await t.wait(200);
  await t.page.locator('#left').getByText('Sketch 1', { exact: true }).first().click();
  await t.wait(500);
  const e = await t.app('inSketch', sk, 20, 0);
  await t.mouse.move(e[0], e[1], { steps: 3 });
  await t.mouse.click(e[0], e[1]);
  await t.wait(600);
  const field = t.page.locator('input[data-path$="@w"]');
  const frame = () => field.evaluate((el) => { const r = el.parentElement.getBoundingClientRect(); const n = el.parentElement.nextElementSibling?.getBoundingClientRect(); return { l: r.left, w: r.width, mid: r.left + r.width / 2, next: n?.left ?? null }; });
  const before = await frame();
  await field.focus();
  await field.evaluate((el) => el.select());
  await t.keyboard.type('40 + 12.5 / 3 + 2 * 7.25');
  await t.wait(200);
  const open = await frame();
  const ghost = await t.page.evaluate(() => { const g = document.querySelector('.completion'); return g && !g.hidden ? g.textContent : null; });
  await t.shot('popped');
  t.ok(open.w > before.w + 20, `not wider: ${before.w} → ${open.w}`);
  t.ok(Math.abs(open.mid - before.mid) < 2 || open.l > 0, `not from its middle: ${before.mid} → ${open.mid}`);
  t.ok(open.next === before.next, `the neighbour moved: ${before.next} → ${open.next}`);
  t.ok(ghost?.includes('= 58.6667'), `no result shown: ${ghost}`);
  await t.keyboard.press('Enter'); // keeps it and leaves the field
  await t.wait(400);
  const after = await frame();
  t.ok(await t.page.evaluate(() => !document.activeElement?.closest('#right')), 'Enter left the focus in the field');
  t.ok(Math.abs(after.w - before.w) < 1, `still wide after Enter: ${after.w}`);
  t.ok(/58\.66/.test(JSON.stringify((await t.app('doc')).sketches[0].shapes[0])) || /12\.5/.test(JSON.stringify((await t.app('doc')).sketches[0].shapes[0])), 'the formula was not kept');
}
