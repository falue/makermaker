// The left column's tabs: outside drawing mode Objects, Aids and Parameters, the first two with an eye that hides them
// all (a click on it does not open the tab); in drawing mode Drawings too, opened, and no eyes; back: the tab before.
export default async function (t) {
  await t.run('box', { length: 40, width: 40, height: 20 });
  await t.idle();
  await t.page.click('#left > .tabs > button[data-tab="objects"]'); // the open tab is remembered across checks
  await t.wait(100);
  const tabs = () => t.page.evaluate(() => [...document.querySelectorAll('#left > .tabs > button')].map((b) => `${b.dataset.tab}${b.classList.contains('on') ? '*' : ''}${b.querySelector('.eye') ? ' eye' : ''}`));
  t.ok(JSON.stringify(await tabs()) === JSON.stringify(['objects* eye', 'aids eye', 'params']), `modelling: ${await tabs()}`);
  t.ok(!(await t.page.$('#left .tree-head .icon')), 'an eye left beside the filter');
  // Aids' eye: hides all sketches, Objects stays open
  await t.page.click('#left > .tabs > button[data-tab="aids"] .eye');
  await t.wait(200);
  t.ok((await tabs())[0] === 'objects* eye', `the eye opened its tab: ${await tabs()}`);
  t.ok(await t.page.evaluate(() => !!document.querySelector('#left > .tabs > button[data-tab="aids"] .eye svg') && document.querySelector('#left > .tabs > button[data-tab="aids"] .eye').title.startsWith('Show')), 'the sketches eye did not switch to off');
  await t.page.click('#left > .tabs > button[data-tab="aids"] .eye');
  await t.page.click('#left > .tabs > button[data-tab="params"]');
  await t.wait(200);
  // drawing mode: four tabs, Drawings open, no eyes
  await t.page.evaluate(() => [...document.querySelectorAll('#topbar .tool')].find((b) => (b.title || b.dataset.tip || '').startsWith('Drawings'))?.click());
  await t.wait(1500);
  t.ok(JSON.stringify(await tabs()) === JSON.stringify(['objects', 'aids', 'params', 'drawings*']), `drawing mode: ${await tabs()}`);
  await t.shot('drawing-mode');
  await t.page.evaluate(() => [...document.querySelectorAll('#topbar .tool')].find((b) => (b.title || b.dataset.tip || '').startsWith('Drawings'))?.click());
  await t.wait(800);
  t.ok(JSON.stringify(await tabs()) === JSON.stringify(['objects eye', 'aids eye', 'params*']), `back: ${await tabs()}`);
  await t.shot('modelling');
  await t.page.click('#left > .tabs > button[data-tab="objects"]'); // left as the next check expects it
}
