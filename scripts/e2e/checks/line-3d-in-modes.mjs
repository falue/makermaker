// Line tool, seen at an angle: its "3D line" switch sits in the tool's mode row after its modes, not at the edit bar's right end.
export default async function (t) {
  await t.page.evaluate(() => window.makermaker.select([]));
  await t.app('look', [1, -1, 0.8], [[-40, -40, 0], [40, 40, 0]]);
  await t.wait(600);
  await t.keyboard.press('1');
  await t.wait(200);
  await t.mouse.move(800, 520, { steps: 4 });
  await t.wait(300);
  const where = await t.page.evaluate(() => {
    const box = [...document.querySelectorAll('label.check')].find((l) => l.textContent.trim() === '3D line');
    return { row: !!box?.closest('#toolbar .modes > .flyout'), shown: !!box?.offsetParent, corner: !!document.querySelector('#editbar .view-toggles label:not([hidden])') };
  });
  await t.shot('modes');
  t.ok(where.row && where.shown && !where.corner, JSON.stringify(where));
  await t.keyboard.press('Escape');
}
