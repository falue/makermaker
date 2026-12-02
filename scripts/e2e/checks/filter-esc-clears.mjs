// The list filter: typing narrows at once; Esc shows all again and empties the field.
export default async function (t) {
  await t.app('zoo');
  await t.idle();
  const find = t.page.locator('#left input.filter');
  await find.click();
  await t.keyboard.type('hinge');
  await t.wait(200);
  const narrowed = await t.page.locator('#left').getByText('Plate', { exact: true }).count();
  await t.keyboard.press('Escape');
  await t.wait(200);
  t.ok(narrowed === 0, 'typing did not narrow the list');
  t.ok((await find.inputValue()) === '', `the field still reads "${await find.inputValue()}"`);
  t.ok((await t.page.locator('#left').getByText('Plate', { exact: true }).count()) === 1, 'Esc did not show all again');
}
