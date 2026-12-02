// The move gizmo grabs a press only on its spokes (or a selected body): elsewhere in its circle the press does not
// start a move (e7764a2).
export default async function (t) {
  const id = await t.run('box', { length: 6, width: 6, height: 6 });
  await t.run('box', { length: 6, width: 6, height: 6, at: [400, 0, 0] }); // far off: fitted, the first one is small inside the circle
  await t.idle();
  await t.app('look', [1, -1, 1]);
  await t.wait(800);
  await t.page.evaluate((id) => window.makermaker.select([id]), id);
  await t.keyboard.press('m'); // the move fields, their gizmo
  await t.wait(300);
  const g = (await t.app('view')).gizmo;
  t.ok(g, 'no gizmo with the move fields open');
  const c = await t.app('at', g);
  await t.shot('gizmo');
  // off the spokes, inside the circle, on empty space: no move
  const off = [c[0] + 35, c[1] + 35];
  await t.mouse.move(...off);
  await t.mouse.down();
  await t.mouse.move(off[0] + 20, off[1] + 5, { steps: 4 });
  const offDrag = (await t.app('view')).dragging;
  await t.mouse.up();
  t.ok(!offDrag, 'a press inside the circle but off the spokes started a move');
  // on the X spoke: a move
  const x = await t.app('at', [g[0] + 1, g[1], g[2]]);
  const len = Math.hypot(x[0] - c[0], x[1] - c[1]);
  const on = [c[0] + ((x[0] - c[0]) / len) * 40, c[1] + ((x[1] - c[1]) / len) * 40];
  await t.mouse.move(...on);
  await t.mouse.down();
  await t.mouse.move(on[0] + 30, on[1] + 10, { steps: 4 });
  const onDrag = (await t.app('view')).dragging;
  await t.shot('spoke-drag');
  await t.mouse.up();
  await t.keyboard.press('Escape');
  t.ok(onDrag, 'a press on a spoke did not start a move');
}
