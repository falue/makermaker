// An imported, textured GLB (bug report 2026-12-06, testdata's citizen): its texture lies by the file's own texture
// coordinates (they were replaced by box-projected ones, tiling it all over); Scale shrinks it (Scale steps were
// added but not shown); Edit material… → Picture: Remove leaves its colour alone.
export default async function (t) {
  const p = t.page;
  await t.app('reset');
  await t.app('open', 'testdata/citizen_npc_pack_1_character_lowpoly_mobile.glb');
  await t.idle();
  await p.keyboard.press('Enter'); // the size dialog
  await t.idle();
  const doc = await t.app('doc');
  const textured = doc.bodies.filter((b) => b.features[0]?.uvs);
  t.ok(textured.length, 'no textured body imported');
  const body = textured[0];
  await p.evaluate((b) => window.makermaker.select([b]), body.id);
  await t.app('look', [1, -1, 0.3]);
  await t.wait(600);
  await t.shot('textured');
  // the file's coordinates, as stored
  const stored = await p.evaluate((text) => {
    const v = new Float32Array(Uint8Array.from(atob(text), (c) => c.charCodeAt(0)).buffer);
    return [Math.min(...v), Math.max(...v)];
  }, body.features[0].uvs);
  const shown = await t.app('uvRange', body.id);
  t.ok(shown && Math.abs(shown[0] - stored[0]) < 1e-6 && Math.abs(shown[1] - stored[1]) < 1e-6, `texture coordinates shown ${JSON.stringify(shown)}, stored ${JSON.stringify(stored)}`);
  // Scale by 0.5 from its box's low corner
  const before = await t.app('solid', body.id);
  await t.run('scale', { ids: [body.id], at: before.box[0], by: 0.5 });
  await t.idle();
  await t.wait(300);
  const after = await t.app('solid', body.id);
  t.near(after.box[1][2] - after.box[0][2], (before.box[1][2] - before.box[0][2]) / 2, 'height after Scale 0.5', 0.01);
  // its picture off
  await p.locator('[title="Edit material…"]').first().click();
  await t.wait(400);
  await p.getByRole('button', { name: 'Remove', exact: true }).click();
  await t.wait(400);
  await t.shot('picture removed');
  const now = await t.app('doc');
  const material = now.materials.find((m) => m.id === now.bodies.find((b) => b.id === body.id).material);
  t.ok(material && !material.image, `its material still has a picture: ${material?.name}`);
}
