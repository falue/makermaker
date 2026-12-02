// A fillet dragged from a picked edge, `$r` typed: stored as `$r`, not the number; `-$r`: a chamfer of `$r`.
export default async function (t) {
  const p = t.page;
  await t.run('parameter', { name: 'r', value: '2mm' });
  const box = await t.run('box', { length: 20, width: 20, height: 20 });
  await t.idle();
  await t.app('look', [1, -1, 1]);
  await t.wait(400);
  const finish = async (text) => {
    const at = await t.app('at', [0, -10, 20]); // the top front edge's middle
    await p.keyboard.down('Alt'); // Alt-click picks the edge
    await t.mouse.click(...at);
    await p.keyboard.up('Alt');
    await t.wait(400);
    await t.mouse.move(...at);
    await t.mouse.down();
    await t.mouse.move(at[0] + 3, at[1] - 3, { steps: 2 });
    await t.mouse.move(at[0], at[1] - 25, { steps: 6 });
    await t.keyboard.type(text);
    await t.keyboard.press('Enter');
    await t.mouse.up();
    await t.idle();
    await t.wait(300);
    return (await t.app('doc')).bodies.find((b) => b.id === box).features.filter((f) => f.type === 'finish').at(-1);
  };
  const f = await finish('$r');
  await t.shot('fillet');
  t.ok(f?.mode === 'fillet' && f.size.e === '$r', `fillet stored as ${JSON.stringify(f && [f.mode, f.size])}`);
  await p.evaluate(() => window.makermaker.select([]));
  await t.keyboard.press('Meta+z');
  await t.idle();
  await t.wait(600);
  const c = await finish('-$r');
  t.ok(c?.mode === 'chamfer' && c.size.e === '$r', `chamfer stored as ${JSON.stringify(c && [c.mode, c.size])}`);
}
