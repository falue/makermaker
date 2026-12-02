// Sketch shapes drag free in their plane; Shift locks to the angle step's directions (ticks shown), A finer; a typed
// distance goes the way dragged (025296a, b9b5386).
const num = (e) => +e.e;
export default async function (t) {
  const sketch = await t.run('sketch', { plane: 'xy' });
  const rect = await t.run('rectangle', { sketch, x: 0, y: 0, width: 20, height: 10 });
  await t.app('look', [0, 0, 1]);
  await t.wait(800);
  const shape = async () => (await t.app('doc')).sketches[0].shapes.find((q) => q.id === rect);
  const moveBy = async (du, dv, opts) => {
    const s = await shape();
    const [x, y] = [num(s.x), num(s.y)];
    const from = await t.app('inSketch', sketch, x + 10, y + 3); // its right side, beside the resize handle in its middle
    const to = await t.app('inSketch', sketch, x + 10 + du, y + 3 + dv);
    await t.drag(from, to, opts);
  };
  const moved = async (was) => {
    const s = await shape();
    return [num(s.x) - was[0], num(s.y) - was[1]];
  };
  const where = async () => ((s) => [num(s.x), num(s.y)])(await shape());

  // free: both ways at once
  let was = await where();
  await moveBy(30, 12);
  t.ok(!(await t.app('view')).ticks, 'angle ticks show without Shift');
  await t.shot('free-drag');
  await t.drop();
  await t.keyboard.press('Enter');
  let [dx, dy] = await moved(was);
  t.ok(Math.abs(dx - 30) < 3 && Math.abs(dy - 12) < 3, `free drag moved it by ${dx}, ${dy}, not about 30, 12`);

  // Shift: the nearest 45° direction, ticks shown
  was = await where();
  await moveBy(-30, -22, { keys: ['Shift'] });
  t.ok((await t.app('view')).ticks, 'no angle ticks while Shift is held');
  await t.shot('shift-45');
  await t.drop(['Shift']);
  await t.keyboard.press('Enter');
  [dx, dy] = await moved(was);
  t.near(Math.atan2(dy, dx) * 180 / Math.PI, -135, 'Shift drag angle', 0.5);

  // A while dragging (before Shift: held, it is Shift A, coarser): 30° steps, 24° drawn → 30°, back near the middle
  was = await where();
  await moveBy(30, 13);
  await t.keyboard.press('a');
  await t.keyboard.down('Shift');
  await t.mouse.move(...(await t.app('inSketch', sketch, was[0] + 10 + 31, was[1] + 3 + 14)), { steps: 3 });
  await t.shot('shift-30');
  await t.drop(['Shift']);
  await t.keyboard.press('Enter');
  [dx, dy] = await moved(was);
  t.near(Math.atan2(dy, dx) * 180 / Math.PI, 30, 'after A the Shift drag angle', 0.5);
  // the step stays 30 for the session: back to 45 for later checks
  await moveBy(5, 0);
  await t.keyboard.press('Shift+A');
  await t.drop();
  await t.keyboard.press('Escape');

  // typed: that far, the way dragged
  was = await where();
  await moveBy(0, -20);
  await t.keyboard.type('15');
  await t.drop();
  await t.keyboard.press('Enter');
  [dx, dy] = await moved(was);
  t.near(Math.hypot(dx, dy), 15, 'typed distance', 0.01);
}
