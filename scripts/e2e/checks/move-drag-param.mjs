// A body dragged, `$d` typed: its X stays `$d` (it was stored as the number); dragged back: `-$d`.
export default async function (t) {
  const p = t.page;
  await t.run('parameter', { name: 'd', value: '12mm' });
  const box = await t.run('box', { length: 20, width: 20, height: 10 });
  await t.idle();
  await t.app('look', [0, 0, 1], [[-60, -40, 0], [60, 40, 10]]);
  await t.wait(400);
  const drag = async (x, dx) => {
    const at = await t.app('at', [x, 0, 10]);
    await p.evaluate((b) => window.makermaker.select([b]), box);
    await t.mouse.move(...at);
    await t.mouse.down();
    await t.mouse.move(at[0] + dx / 4, at[1], { steps: 3 });
    await t.mouse.move(at[0] + dx, at[1], { steps: 6 });
    await t.keyboard.type('$d');
    await t.mouse.up();
    await t.wait(200);
    await t.keyboard.press('Enter');
    await t.idle();
    await t.wait(300);
    const b = (await t.app('doc')).bodies.find((x) => x.id === box);
    const { features, ...rest } = b;
    return JSON.stringify(rest);
  };
  const a = await drag(0, 120);
  await t.shot('moved');
  t.ok(a.includes('"$d"'), `after the drag right: ${a}`);
  const b = await drag(12, -120);
  t.ok(b.includes('"$d + (-$d)"'), `after the drag back: ${b}`);
}
