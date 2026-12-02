// T lands on the true curve: a circle drawn to a round edge gets its exact size (it was rounded to 2 decimals), and in
// the move fields the second axis's T aims past the moved preview (it snapped to the preview's own corner).
const deg = Math.PI / 180;
export default async function (t) {
  const p = t.page;
  await t.run('cylinder', { diameter: 20.1234, height: 10 });
  await t.idle();
  await t.app('look', [0, 0, 1], [[-12, -12, 0], [34, 34, 10]]);
  await t.wait(800);
  const r = 20.1234 / 2;
  const aim = async (w) => {
    const q = await t.app('at', w);
    await t.mouse.move(q[0] + 5, q[1] + 5, { steps: 3 });
    await t.mouse.move(...q, { steps: 4 });
    await t.wait(200);
    return q;
  };
  // a circle from the top's centre, T on the edge
  await p.evaluate(() => window.makermaker.select([]));
  await t.keyboard.press('3');
  await t.wait(200);
  await t.mouse.click(...(await aim([0, 0, 10])));
  await t.wait(150);
  const c = await t.app('at', [0, 0, 10]);
  await t.mouse.move(c[0] + 40, c[1] - 30, { steps: 5 });
  await t.keyboard.press('t');
  await t.wait(150);
  await t.mouse.click(...(await aim([r * Math.cos(37 * deg), r * Math.sin(37 * deg), 10])));
  await t.wait(250);
  await t.keyboard.press('Enter');
  await t.wait(250);
  await t.keyboard.press('Escape'); // flat
  await t.wait(250);
  await t.idle();
  const circle = (await t.app('doc')).sketches.flatMap((s) => s.shapes.filter((q) => q.kind === 'circle')).at(-1);
  t.ok(circle && /^20\.1234\s*mm$/.test(circle.d.e), `circle d ${JSON.stringify(circle?.d)}`);
  for (let k = 0; k < 3; k++) await t.keyboard.press('Escape');
  // the box: M, T on the edge point for X, Tab, T on the same point for Y (afresh: the circle's own snaps lie on the edge)
  await t.app('reset');
  await t.run('cylinder', { diameter: 20.1234, height: 10 });
  const b = await t.run('box', { length: 5, width: 5, height: 5, at: [30, 30, 0] });
  await t.idle();
  await t.app('look', [0, 0, 1], [[-12, -12, 0], [34, 34, 10]]);
  await t.wait(800);
  await p.evaluate((b) => window.makermaker.select([b]), b);
  await t.wait(200);
  await t.mouse.move(700, 700);
  await t.keyboard.press('m');
  await t.wait(250);
  const e = [r * Math.cos(37 * deg), r * Math.sin(37 * deg), 10];
  await t.keyboard.press('t');
  const q = await aim(e);
  await t.mouse.click(...q);
  await t.wait(250);
  await t.keyboard.press('Tab');
  await t.wait(100);
  await t.keyboard.press('t');
  // slowly in: the hover moves the preview, its corner then lies under the pointer
  for (let k = 0; k <= 8; k++) {
    await t.mouse.move(q[0] + 8 - k, q[1] + 8 - k);
    await t.wait(120);
  }
  await t.mouse.click(...q);
  await t.wait(250);
  const vals = await p.evaluate(() => [...document.querySelectorAll('.axis-move input:not([type=checkbox])')].map((i) => +i.value));
  await t.shot('y-aimed');
  await t.keyboard.press('Escape');
  // the box spans 27.5 .. 32.5: its nearer sides reach the same point of the true edge
  const at = Math.hypot(vals[0] + 27.5, vals[1] + 27.5);
  t.ok(Math.abs(at - r) < 1e-3, `fields ${JSON.stringify(vals.slice(0, 2))} reach ${at.toFixed(4)} from the centre, the edge ${r}`);
}
