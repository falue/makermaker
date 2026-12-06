// A double-click ending a line, the pointer moving a few px between its presses: no extra tiny side at the end
// (bug report 2026-12-06: a 0.9 mm hook at the end of a bezier line). Free polygon and bezier modes.
export default async function (t) {
  const p = t.page;
  const s = await t.run('sketch', { plane: 'xy' });
  await t.app('look', [0, 0, 1], [[-100, -100, 0], [100, 100, 1]]);
  await t.wait(400);
  await p.evaluate((s) => window.makermaker.select([s]), s);
  await p.getByRole('button', { name: 'Draw', exact: true }).click();
  await t.wait(1200);
  for (const [mode, label] of [['polygon', 'Line: free polygon'], ['bezier', 'Line: bezier curve']]) {
    await t.mouse.move(800, 300);
    await t.keyboard.press('1');
    // the tool keeps its last mode: Alt on until this one
    for (let i = 0; i < 5 && !(await p.evaluate((l) => document.body.innerText.includes(l), label)); i++) await t.keyboard.press('Alt');
    t.ok(await p.evaluate((l) => document.body.innerText.includes(l), label), `${mode} mode not reached`);
    await t.wait(200);
    const y = mode === 'bezier' ? -40 : 40;
    for (const [u, v] of [[-50, y], [0, y + 30]]) {
      await t.mouse.click(...(await t.app('inSketch', s, u, v)));
      await t.wait(150);
    }
    const [x, z] = await t.app('inSketch', s, 50, y);
    await t.mouse.click(x, z);
    await t.mouse.move(x + 10, z + 6); // past the snap onto the point just set
    await t.mouse.down({ clickCount: 2 });
    await t.mouse.up({ clickCount: 2 });
    await t.wait(300);
    await t.shot(mode);
    const shapes = (await t.app('doc')).sketches[0].shapes;
    const line = shapes.at(-1);
    t.ok(line?.kind === 'line', `${mode}: no line made`);
    t.ok(line?.pts.length === 3, `${mode}: ${line?.pts.length} points, not 3: ${JSON.stringify(line?.pts)}`);
    await t.keyboard.press('Escape');
  }
}
