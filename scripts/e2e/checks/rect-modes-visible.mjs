// Rectangle on (2): its mode buttons beside the tool button are not covered by the mode note.
export default async function (t) {
  const p = t.page;
  await p.evaluate(() => window.makermaker.select([]));
  await t.mouse.move(800, 500);
  for (const key of ['2', '3', '4']) {
    await t.keyboard.press(key);
    await t.wait(400);
    const hidden = await p.evaluate(() => {
      const buttons = [...document.querySelectorAll('.modes .flyout button')].filter((b) => b.offsetParent);
      return { n: buttons.length, covered: buttons.filter((b) => { const r = b.getBoundingClientRect(); const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return !b.contains(top); }).map((b) => b.title.slice(0, 30)) };
    });
    await t.shot(`modes-${key}`);
    t.ok(hidden.n > 0 && !hidden.covered.length, `key ${key}: ${hidden.n} mode buttons, covered: ${JSON.stringify(hidden.covered)}`);
    await t.keyboard.press('Escape');
  }
}
