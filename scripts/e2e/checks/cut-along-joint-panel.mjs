// A clash cut along a joint (Cut in the clash list): its step panel says along which joint (the floating panels lost it).
export default async function (t) {
  const p = t.page;
  await t.app('zoo');
  await t.idle();
  await p.evaluate(() => window.makermaker.select([]));
  await p.locator('[title^="Interference and clearance"]:visible').first().click();
  await t.wait(300);
  await p.locator('.clash-panel select').selectOption('all');
  await p.waitForFunction(() => [...document.querySelectorAll('.clash-panel button')].find((b) => b.textContent === 'Stop')?.hidden && document.querySelector('.clash-panel .hint')?.textContent, null, { timeout: 300000, polling: 300 });
  const row = p.locator('.clash-row', { hasText: 'Hinge arm' }).filter({ hasText: "In the arm's way" }).first();
  await row.hover();
  await row.locator('button', { hasText: "Cut In the arm's way" }).first().click();
  await t.idle();
  const doc = await t.app('doc');
  const way = doc.bodies.find((b) => b.name === "In the arm's way");
  const cut = way.features.find((f) => f.type === 'boolean' && f.along);
  t.ok(cut, 'no cut along a joint made');
  const joint = doc.joints.find((j) => j.id === cut?.along);
  await p.evaluate((b) => window.makermaker.select([b]), way.id);
  await t.wait(300);
  await p.getByText(/Object history/).first().click();
  await t.wait(300);
  await p.locator('#right').getByText(/^Cut \d+$/).last().click();
  await t.wait(500);
  await t.shot('panel');
  const says = await p.evaluate((name) => document.body.innerText.includes(`Along ${name}:`), joint?.name);
  t.ok(says, `the panel does not say "Along ${joint?.name}"`);
}
