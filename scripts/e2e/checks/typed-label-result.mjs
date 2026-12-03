// Drawing a rectangle at an angle: a calculation typed into its size label shows its result in grey ("= 43 mm"), and a
// longer text grows the label away from its side instead of moving it off along it.
export default async function (t) {
  const p = t.page;
  await p.evaluate(() => window.makermaker.select([]));
  await t.app('look', [1, -1, 0.8], [[-40, -40, 0], [40, 40, 0]]);
  await t.wait(600);
  await t.keyboard.press('2');
  await t.wait(200);
  const a = await t.app('at', [-20, -10, 0]);
  const b = await t.app('at', [25, 15, 0]);
  await t.mouse.move(a[0], a[1], { steps: 3 });
  await t.mouse.click(a[0], a[1]);
  await t.mouse.move(b[0], b[1], { steps: 6 });
  await t.wait(200);
  const label = () => p.evaluate(() => { const l = [...document.querySelectorAll('.size-label')].find((e) => e.querySelector('.typed-caret')); const r = l?.getBoundingClientRect(); return l && { text: l.textContent, l: r.left, r: r.right, t: r.top, b: r.bottom }; });
  await t.keyboard.type('39+4');
  await t.wait(200);
  const short = await label();
  await t.shot('result');
  t.ok(short?.text.includes('= 43'), `no result in the label: ${short?.text}`);
  await t.keyboard.type('+0+0+0+0+0+0+0+0+0+0+0+0');
  await t.wait(200);
  const long = await label();
  await t.shot('long');
  t.ok(long?.text.includes('= 43'), `no result in the long label: ${long?.text}`);
  const dy = Math.abs((long.t + long.b) / 2 - (short.t + short.b) / 2);
  const grownAway = Math.abs(long.l - short.l) < 3 || Math.abs(long.r - short.r) < 3;
  t.ok(dy < 3 && grownAway, `it moved: ${JSON.stringify({ short, long })}`);
  await t.keyboard.press('Escape');
  await t.keyboard.press('Escape');
}
