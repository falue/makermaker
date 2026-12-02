// On a page, Space + drag pans; letting go of Space then does not open the command box (it did).
export default async function (t) {
  const p = t.page;
  await t.run('box', { length: 60, width: 40, height: 20 });
  await t.idle();
  await p.locator('button[title^="Drawings:"]').click();
  await t.idle();
  await t.wait(2000);
  await t.mouse.move(800, 500);
  await t.keyboard.down(' ');
  await t.mouse.down();
  await t.mouse.move(860, 540, { steps: 8 });
  await t.mouse.up();
  await t.keyboard.up(' ');
  await t.wait(400);
  const open = await p.evaluate(() => !!document.querySelector('.command-box'));
  await t.shot('after');
  t.ok(!open, 'the command box opened');
}
