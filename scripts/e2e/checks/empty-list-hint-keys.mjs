// The empty design's list hint names the drawing keys as bound now (was "R, C, L" after R became Rotate).
export default async function (t) {
  const hint = await t.page.locator('#left .hint', { hasText: 'Draw a shape' }).first().textContent();
  t.ok(hint.includes('(2, 3, 1)'), `the hint reads "${hint}"`);
}
