// A drawing tool's key pressed again steps its mode, as its note says ("Change with 5 or Alt"); it only kept the tool.
export default async function (t) {
  const p = t.page;
  await t.run('box', { length: 20, width: 20, height: 20 });
  await t.idle();
  await p.evaluate(() => window.makermaker.select([]));
  const note = () => p.evaluate(() => [...document.querySelectorAll('.mode-note')].filter((e) => e.offsetParent).map((e) => e.innerText.split('\n')[0]).join(' | '));
  for (const key of ['5', '2']) {
    await t.mouse.move(800, 500);
    await t.keyboard.press(key);
    await t.wait(300);
    const seen = [await note()];
    for (let k = 0; k < 2; k++) {
      await t.keyboard.press(key);
      await t.wait(300);
      seen.push(await note());
    }
    await t.shot(`key-${key}`);
    t.ok(new Set(seen).size === 3, `key ${key}: modes ${JSON.stringify(seen)}`);
    await t.keyboard.press('Escape');
    await t.keyboard.press('Escape');
  }
}
