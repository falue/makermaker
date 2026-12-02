// restored hasi's Cut 2 rebuilt: a shell cut by a coated (1 mm) powerbank, then by a second one lying on the cavity's
// faces a hair apart: the cavity stays as it was, no "broken solid" note (d8100f3).
export default async function (t) {
  const shell = await t.run('box', { length: 70, width: 40, height: 24, name: 'shell front' });
  const bank = async (name) => {
    const id = await t.run('box', { length: 50, width: 20, height: 12, radius: 4, at: [0, 0, 6], name });
    await t.run('coat', { id, thickness: 1, corners: 'round' });
    return id;
  };
  await t.run('boolean', { op: 'subtract', target: shell, tools: [await bank('INIU Powerbank')] });
  await t.idle();
  const once = await t.app('solid', shell);
  await t.run('boolean', { op: 'subtract', target: shell, tools: [await bank('INIU Powerbank 2')] });
  await t.idle();
  const twice = await t.app('solid', shell);
  await t.app('look', [1, -1, 1]);
  await t.wait(600);
  await t.shot('cut-twice');
  t.ok(!twice.broken && !twice.error, `the second cut: ${twice.broken ?? twice.error}`);
  t.ok(once.volume < 70 * 40 * 24 - 12000, `the first cut left ${once.volume} mm³: no cavity`);
  t.near(twice.volume, once.volume, 'the second cut changed the cavity', 1);
}
