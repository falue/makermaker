// The top bar's loader: centred between Autosave and the 3D print button (the first after the gap), what runs only in its tooltip (a line each).
export default async function (t) {
  const run = t.page.evaluate(() => Promise.all([window.makermakerTest.busy('Opening a.mmk', 1500), window.makermakerTest.busy('Exporting STL', 1500)]));
  await t.wait(300);
  const at = await t.page.evaluate(() => {
    const r = (s) => document.querySelector(s).getBoundingClientRect();
    const busy = document.querySelector('#topbar .busy');
    return { bar: r('#topbar .busy .bar'), autosave: r('#topbar .autosave'), print: document.querySelector('#topbar .gap + .tool')?.getBoundingClientRect(), text: busy.textContent, tip: busy.title || busy.dataset.tip };
  });
  t.ok(at.print, 'no 3D print button');
  t.near((at.bar.left + at.bar.right) / 2, (at.autosave.right + at.print.left) / 2, 'loader middle to the middle between Autosave and 3D print', 3);
  t.ok(!at.text.trim(), `the loader shows words: ${at.text}`);
  t.ok(at.tip === 'Opening a.mmk\nExporting STL', `its tooltip: ${at.tip}`);
  await t.shot('loader');
  await run;
  await t.wait(100);
  t.ok(!(await t.page.$('#topbar .busy')), 'the loader stays after the work');
}
