// In the move fields (M), T starts To object: the box shows it is aiming (the key used to be swallowed).
export default async function (t) {
  const id = await t.run('box', { length: 20, width: 20, height: 20 });
  await t.run('box', { length: 20, width: 20, height: 20, at: [60, 0, 0] });
  await t.idle();
  await t.app('look', [1, -1, 1]);
  await t.wait(700);
  await t.page.evaluate((id) => window.makermaker.select([id]), id);
  await t.mouse.move(700, 500);
  await t.keyboard.press('m');
  await t.wait(200);
  await t.keyboard.press('t');
  await t.wait(200);
  const aiming = await t.page.evaluate(() => !!document.querySelector('.targeting'));
  await t.shot('aiming');
  t.ok(aiming, 'T in the move fields started no aiming');
}
