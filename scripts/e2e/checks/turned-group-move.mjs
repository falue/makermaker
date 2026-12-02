// Inside a turned group (the ZOO's): the gizmo drag's label shows the distance along the group's X (it showed the
// world X part), and To object brings the box's side to the target corner (it stopped short: a world box measured it).
const sub = (a, b) => a.map((v, i) => v - b[i]);
const add = (a, b) => a.map((v, i) => v + b[i]);
const mul = (a, s) => a.map((v) => v * s);
const dot = (a, b) => a.reduce((n, v, i) => n + v * b[i], 0);
const len = (a) => Math.hypot(...a);
// the Turned group's axes (rx 20, ry 30, rz 40) and origin
const AX = [[0.6634139481689387, 0.5566703992264195, -0.5], [-0.47302145844036103, 0.8297694655894304, 0.296198132726024], [0.5797694655894311, 0.04000875654813854, 0.8137976813493737]];
const O = [0, -210, 40];
const inGroup = (w) => AX.map((a) => dot(sub(w, O), a));
export default async function (t) {
  const p = t.page;
  await t.app('zoo');
  await t.idle();
  const box = (await t.app('doc')).bodies.find((b) => b.name === 'Turned box').id;
  const pos = async () => (await t.app('doc')).bodies.find((b) => b.id === box).position.map((x) => +x.e);
  const sel = async () => { await p.evaluate((id) => window.makermaker.select([id]), box); await t.wait(300); };
  const fields = () => p.evaluate(() => [...document.querySelectorAll('.axis-move input')].map((i) => i.value));
  await t.app('look', [1, -1.3, 1], [[-60, -260, 0], [60, -150, 110]]);
  await t.wait(800);
  await sel();
  // the gizmo's X spoke dragged
  await t.mouse.move(1100, 850);
  await t.keyboard.press('m');
  await t.wait(400);
  const g = (await t.app('view')).gizmo;
  const c = await t.app('at', g);
  const sx = await t.app('at', add(g, AX[0]));
  const u = mul(sub(sx, c), 1 / len(sub(sx, c)));
  const p0 = add(c, mul(u, 45));
  await t.mouse.move(...p0);
  await t.mouse.down();
  await t.mouse.move(...add(p0, [4, 4]), { steps: 2 });
  await t.mouse.move(...add(p0, mul(u, 60)), { steps: 6 });
  await t.wait(250);
  const label = await p.evaluate(() => document.querySelector('.size-label.active')?.textContent.trim() ?? '');
  const [x] = await fields();
  await t.shot('gizmo-drag');
  await t.mouse.up();
  await p.keyboard.press('Escape');
  await t.wait(200);
  t.ok(+x && label.includes(`X ${x}`), `label "${label}" shows the X field ${x}`);
  // To object: X field, T, a target box's corner
  await p.keyboard.press('Escape');
  const tb = await t.run('box', { length: 10, width: 10, height: 10, at: [80, -200, 0] });
  await t.idle();
  const pb = (await t.app('solid', tb)).box;
  const target = [pb[0][0], pb[0][1], pb[1][2]];
  await t.app('look', [1, -1.3, 1], [[-40, -250, 0], [100, -160, 80]]);
  await t.wait(800);
  await sel();
  const before = await pos();
  await t.mouse.move(1100, 850);
  await t.keyboard.press('x');
  await t.wait(200);
  await t.keyboard.press('t');
  await t.wait(200);
  const tp = await t.app('at', target);
  await t.mouse.move(tp[0] - 10, tp[1] + 10);
  await t.mouse.move(...tp, { steps: 5 });
  await t.wait(400);
  await t.mouse.click(...tp);
  await t.wait(400);
  await t.keyboard.press('Enter');
  await t.idle();
  const after = await pos();
  await t.shot('to-object');
  // the Turned box spans group x ±20 around its position
  const side = after[0] + 20, goal = inGroup(target)[0];
  t.ok(after[0] !== before[0] && Math.abs(side - goal) < 0.01, `the box's +X side at group x ${side.toFixed(4)}, the corner at ${goal.toFixed(4)}`);
}
