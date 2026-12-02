// The thread's floating panel lists its size first (the main value), Modelled / Plain and Metric / Imperial after it.
export default async function (t) {
  const P = t.page;
  await t.run('cylinder', { diameter: 16, height: 30, name: 'Shaft' });
  await t.idle();
  await t.app('look', [1, -1, 0.7], [[-20, -30, 0], [30, 30, 30]]);
  await t.wait(500);
  await P.evaluate(() => window.makermaker.select([]));
  await P.locator('button.tool[title^="Thread"]').click();
  await t.wait(300);
  const p = await t.app('at', [8 * Math.cos(-Math.PI / 4), 8 * Math.sin(-Math.PI / 4), 15]);
  await t.mouse.move(p[0], p[1], { steps: 3 });
  await t.mouse.click(p[0], p[1]);
  await t.wait(800);
  await t.idle();
  await t.shot('panel');
  const order = await P.evaluate(() => {
    const select = [...document.querySelectorAll('select')].find((s) => s.offsetParent && /M16/.test(s.textContent));
    const box = select?.closest('div');
    return box ? [...box.children].map((c) => (c.tagName === 'SELECT' ? 'size' : c.classList.contains('segmented') ? 'choice' : c.querySelector('input')?.offsetParent ? 'value' : '')).filter(Boolean) : [];
  });
  t.ok(order[0] === 'size', `the panel's order: ${JSON.stringify(order)}`);
  t.ok(order.indexOf('choice') > order.indexOf('value'), `the choices come before the values: ${JSON.stringify(order)}`);
}
