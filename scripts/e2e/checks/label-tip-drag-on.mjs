// A selected label's tip dragged onto a drawing's outline (its top edge) stays on that drawing and moves with it
// (it was stored as a paper point when it landed on the drawing's box edge).
export default async function (t) {
  const p = t.page;
  await t.run('box', { length: 60, width: 40, height: 20, name: 'Plate' });
  await t.idle();
  await p.locator('button[title^="Drawings:"]').click();
  await t.idle();
  await t.wait(2500);
  await t.idle();
  const sheet = async () => (await t.app('doc')).sheets[0];
  // picture point (x, y) of the front view (60 x 20, middle at [0, 10]) on screen
  const P = async (x, y) => {
    const v = (await sheet()).views.find((w) => w.dir === 'front');
    return t.app('at', [v.at[0] + v.scale * x, v.at[1] + v.scale * (y - 10), 0]);
  };
  const click = async (q) => (await t.mouse.move(q[0], q[1], { steps: 4 }), await t.wait(60), await t.mouse.down(), await t.mouse.up(), await t.wait(150));
  await t.keyboard.press('t');
  await t.keyboard.press('t'); // Label mode
  await t.wait(150);
  await click(await P(-30, 20));
  const v = (await sheet()).views.find((w) => w.dir === 'front');
  await click(await t.app('at', [v.at[0] - 20, v.at[1] + 60, 0]));
  await t.keyboard.type('label');
  await t.keyboard.press('Enter');
  await t.wait(200);
  await t.keyboard.press('Escape');
  await t.keyboard.press('Escape');
  let L = (await sheet()).texts.find((x) => x.leader);
  await click(await t.app('at', [L.at[0] + 3, L.at[1] - 1, 0])); // select it by its text
  await t.drag(await P(-30, 20), await P(0, 20));
  await t.drop();
  await t.wait(300);
  L = (await sheet()).texts.find((x) => x.leader);
  await t.shot('tip-dragged');
  t.ok(L.on === v.id, `the tip left the drawing: ${JSON.stringify(L)}`);
}
