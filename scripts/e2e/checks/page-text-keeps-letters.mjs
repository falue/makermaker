// A text typed on a drawing page keeps every key: A (snap points), digits (tools) and other hotkeys stay in the text
// (its editor is contentEditable, which the key guards did not skip: "label" became "lbel").
export default async function (t) {
  await t.run('box', { length: 60, width: 40, height: 20 });
  await t.idle();
  await t.page.locator('button[title^="Drawings:"]').click();
  await t.idle();
  await t.wait(2500);
  await t.keyboard.press('t'); // Text
  await t.wait(150);
  const [x, y] = await t.app('at', [60, 40, 0]);
  await t.mouse.move(x, y, { steps: 4 });
  await t.mouse.down();
  await t.mouse.up();
  await t.wait(200);
  const typed = 'label A 2e5 lmrv';
  await t.keyboard.type(typed);
  await t.keyboard.press('Enter');
  await t.wait(300);
  const texts = (await t.app('doc')).sheets[0].texts.map((x) => x.text);
  t.ok(texts.includes(typed), `typed "${typed}", the page has ${JSON.stringify(texts)}`);
}
