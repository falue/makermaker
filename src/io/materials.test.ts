import { expect, it } from 'vitest';
import { STANDARD_MATERIALS } from '../doc/materials';
import type { Material, SurfacePictures } from '../doc/types';
import { parseMtlx, readMaterials, writeMtlx } from './materials';

it('the standard materials come back from their MaterialX file, their surfaces known by their pictures', () => {
  const { text, pictures } = writeMtlx(STANDARD_MATERIALS);
  const back = parseMtlx(text);
  expect(back.every((b) => !b.surface)).toBe(true);
  const said = (m: Material) => ({ name: m.name, color: m.color, bump: +m.bump.toFixed(3), reflection: m.reflection, translucency: m.translucency, glow: m.glow, glowStrength: m.glowStrength, surface: m.surface, surfaceStrength: m.surfaceStrength });
  expect(back.map((b) => said(b.material))).toEqual(STANDARD_MATERIALS.map(said));
  // every picture named once, by its own file name
  expect(pictures.map(([name]) => name)).toContain('rings-normal.webp');
  expect(new Set(pictures.map(([name]) => name)).size).toBe(pictures.length);
});

it("a file's own surface comes back with its pictures named, over its colour and brushed", () => {
  const own: SurfacePictures = { id: 's1', name: 'Rust & co', mm: 250, color: 'data:image/jpeg;base64,AAAA', orm: 'data:image/png;base64,BBBB', normal: 'data:image/png;base64,CCCC', over: true, brushed: 'straight' };
  const m: Material = { ...STANDARD_MATERIALS[0], id: 'x', name: 'Odd "name" & <co>', surface: 's1', surfaceStrength: 0.4 };
  const { text, pictures } = writeMtlx([m], [own]);
  expect(pictures).toEqual([['Rust_co-color.jpg', own.color], ['Rust_co-orm.png', own.orm], ['Rust_co-normal.png', own.normal]]);
  const [{ material, surface }] = parseMtlx(text);
  expect(material).toMatchObject({ name: m.name, color: m.color, surfaceStrength: 0.4 });
  expect(surface).toMatchObject({ mm: 250, color: 'Rust_co-color.jpg', orm: 'Rust_co-orm.png', normal: 'Rust_co-normal.png', over: true, brushed: 'straight' });
});

it("a surface's sides go out as their own picture on the faces not along z and come back", () => {
  const own: SurfacePictures = { id: 's1', name: 'Ply', mm: 500, color: 'data:image/jpeg;base64,AAAA', sides: { color: 'data:image/jpeg;base64,DDDD', mm: 24 } };
  const { text, pictures } = writeMtlx([{ ...STANDARD_MATERIALS[0], id: 'x', name: 'Ply', surface: 's1' }], [own]);
  expect(pictures.map(([name]) => name)).toEqual(['Ply-color.jpg', 'Ply-sides-color.jpg']);
  expect(parseMtlx(text)[0].surface).toMatchObject({ mm: 500, color: 'Ply-color.jpg', sides: { color: 'Ply-sides-color.jpg', mm: 24 } });
});

it('a look of its own in renders goes out as "<name> (render)" and comes back as its render look', async () => {
  const m: Material = { ...STANDARD_MATERIALS[0], id: 'x', name: 'Steel', render: { ...STANDARD_MATERIALS[0], color: '#102030', glowStrength: 0.5 } };
  const { text } = writeMtlx([m]);
  expect(parseMtlx(text).map((b) => b.material.name)).toEqual(['Steel', 'Steel (render)']);
  const { materials } = await readMaterials([new File([text], 'steel.mtlx')]);
  expect(materials).toHaveLength(1);
  expect(materials[0]).toMatchObject({ name: 'Steel', color: m.color, render: { color: '#102030', glowStrength: 0.5, reflection: m.reflection } });
});

it('reads a file from another program: linear colours, a node graph, roughness in a picture of its own, tiling', () => {
  const [gold, scan] = parseMtlx(`<?xml version="1.0"?><materialx version="1.38">
    <standard_surface name="Gold" type="surfaceshader">
      <input name="base_color" type="color3" value="0.9, 0.7, 0.2"/><input name="metalness" type="float" value="1"/><input name="specular_roughness" type="float" value="0.3"/>
    </standard_surface>
    <nodegraph name="NG_Bricks">
      <tiledimage name="col" type="color3"><input name="file" type="filename" value="textures/Bricks_Color.jpg" colorspace="srgb_texture"/><input name="uvtiling" type="vector2" value="2.0, 2.0"/></tiledimage>
      <tiledimage name="rough" type="float"><input name="file" type="filename" value="textures/Bricks_Roughness.jpg"/><input name="uvtiling" type="vector2" value="2.0, 2.0"/></tiledimage>
      <tiledimage name="nrm" type="vector3"><input name="file" type="filename" value="textures/Bricks_NormalGL.png"/><input name="uvtiling" type="vector2" value="2.0, 2.0"/></tiledimage>
      <normalmap name="normalmap" type="vector3"><input name="in" type="vector3" nodename="nrm"/></normalmap>
      <output name="out_color" type="color3" nodename="col"/><output name="out_rough" type="float" nodename="rough"/><output name="out_normal" type="vector3" nodename="normalmap"/>
    </nodegraph>
    <standard_surface name="Bricks_shader" type="surfaceshader">
      <input name="base_color" type="color3" nodegraph="NG_Bricks" output="out_color"/>
      <input name="specular_roughness" type="float" nodegraph="NG_Bricks" output="out_rough"/>
      <input name="normal" type="vector3" nodegraph="NG_Bricks" output="out_normal"/>
    </standard_surface>
    <surfacematerial name="Bricks" type="material"><input name="surfaceshader" type="surfaceshader" nodename="Bricks_shader"/></surfacematerial>
  </materialx>`);
  expect(gold.material).toMatchObject({ name: 'Gold', color: '#f3da7c', reflection: 1, bump: 0.15, translucency: 0, glowStrength: 0 });
  expect(gold.surface).toBeUndefined();
  expect(scan.material.name).toBe('Bricks');
  expect(scan.surface).toMatchObject({ mm: 500, color: 'textures/Bricks_Color.jpg', normal: 'textures/Bricks_NormalGL.png', over: false });
  expect(scan.surface?.orm).toBeUndefined();
  expect(scan.surface?.roughness).toMatchObject({ file: 'textures/Bricks_Roughness.jpg' });
});

it('a file without materials says so', () => {
  expect(() => parseMtlx('<materialx></materialx>')).toThrow('No materials');
});
