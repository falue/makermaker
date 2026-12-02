import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { create } from 'openskp';
import { extents, mtlFiles, mtlPictures, objKind, parseGlb, parseObj, parseSkp, parseStl } from './mesh';

// a 50 × 50 × 50 mm cube exported from Fusion 360 (z up, standing on the ground)
const fixture = (name: string) => readFileSync(new URL(`./fixtures/${name}`, import.meta.url));

describe('mesh import sizes', () => {
  it('reads an STL in mm', () => {
    const data = fixture('cube50.stl');
    const { vertices } = parseStl(data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength));
    expect(extents(vertices)).toEqual([50, 50, 50]);
  });

  it('takes a Fusion OBJ as cm and z up', () => {
    const text = fixture('cube50.obj').toString();
    const kind = objKind(text);
    expect(kind).toEqual({ unit: 'cm', zUp: true });
    const [{ vertices }] = parseObj(text, kind.zUp);
    expect(extents(vertices).map((v) => v * 10)).toEqual([50, 50, 50]);
    // still standing on the ground: z from 0 up
    expect(Math.min(...Array.from(vertices).filter((_, i) => i % 3 === 2))).toBe(0);
  });
});

describe('OBJ with its .mtl', () => {
  const obj = `mtllib My parts.mtl
v 0 0 0
v 1 0 0
v 0 1 0
v 0 0 2
vt 0 0
vt 1 0
vt 0 1
o Lid
usemtl Red
f 1 2 3
usemtl Glass
f 2 3 4
o Box
usemtl Flag
f 1/1 2/2 4/3
`;
  const mtl = `newmtl Red\nKd 1 0 0\n\nnewmtl Flag\nKd 0.5 0.5 0.5\nmap_Kd -s 1 1 1 textures\\Flag.PNG\n\nnewmtl Glass\nKd 0 0 1\nd 0.25\n`;
  it('finds the .mtl files it names and the pictures they name', () => {
    expect(mtlFiles(obj)).toEqual(['my parts.mtl']);
    expect(mtlPictures(mtl)).toEqual(['flag.png']);
  });
  it('makes a part per object and material, in its colour, picture and see-through', () => {
    const url = 'data:image/png;base64,AAAA';
    const parts = parseObj(obj, false, mtl, { 'flag.png': url });
    expect(parts.map((p) => [p.name, p.color, p.picture?.url ?? null, p.translucency ?? 0])).toEqual([
      ['Lid', '#ff0000', null, 0],
      ['Lid', '#0000ff', null, 0.75],
      ['Box', null, url, 0],
    ]);
    // y up turned to z up; the picture's corners where the file puts them
    expect(extents(parts[2].vertices).map((v) => +v.toFixed(6))).toEqual([1, 2, 0]);
    expect([...parts[2].uvs!].sort()).toEqual([0, 0, 0, 0, 1, 1]);
  });
  it('stays one part without one', () => {
    expect(parseObj(obj)).toHaveLength(1);
  });
});

describe('GLB', () => {
  // one triangle, 1 m wide along x and 2 m up along y; `extra`: over the plain file
  const glb = (extra: object = {}) => {
    const bin = new Float32Array([0, 0, 0, 1, 0, 0, 0, 2, 0]);
    const json = JSON.stringify({
      asset: { version: '2.0' },
      scene: 0,
      scenes: [{ nodes: [0] }],
      nodes: [{ mesh: 0 }],
      meshes: [{ primitives: [{ attributes: { POSITION: 0 } }] }],
      accessors: [{ bufferView: 0, componentType: 5126, count: 3, type: 'VEC3', min: [0, 0, 0], max: [1, 2, 0] }],
      bufferViews: [{ buffer: 0, byteLength: 36 }],
      buffers: [{ byteLength: 36 }],
      ...extra,
    });
    const text = new TextEncoder().encode(json.padEnd(Math.ceil(json.length / 4) * 4, ' '));
    const out = new ArrayBuffer(12 + 8 + text.length + 8 + 36);
    const d = new DataView(out);
    [0x46546c67, 2, out.byteLength, text.length, 0x4e4f534a].forEach((v, i) => d.setUint32(i * 4, v, true));
    new Uint8Array(out, 20).set(text);
    d.setUint32(20 + text.length, 36, true);
    d.setUint32(24 + text.length, 0x004e4942, true);
    new Uint8Array(out, 28 + text.length).set(new Uint8Array(bin.buffer));
    return out;
  };
  it('reads its triangles, y up turned to z up', async () => {
    const [{ vertices, triangles }] = await parseGlb(glb());
    expect(triangles.length).toBe(3);
    const [x, y, z] = extents(vertices);
    expect([x, y, z].map((v) => +v.toFixed(5))).toEqual([1, 0, 2]);
  });
  it('keeps its parts, their names (as written) and colours; all white is no colour', async () => {
    expect((await parseGlb(glb()))[0].color).toBeNull();
    const parts = await parseGlb(
      glb({
        scenes: [{ nodes: [0, 1] }],
        nodes: [{ mesh: 0, name: 'Upper arm' }, { mesh: 1, name: 'Leg' }],
        meshes: [{ primitives: [{ attributes: { POSITION: 0 }, material: 0 }] }, { primitives: [{ attributes: { POSITION: 0 }, material: 1 }] }],
        materials: [{ pbrMetallicRoughness: { baseColorFactor: [1, 0, 0, 1] } }, { pbrMetallicRoughness: { baseColorFactor: [0, 0, 1, 1] } }],
      }),
    );
    expect(parts.map((p) => [p.name, p.color])).toEqual([['Upper arm', '#ff0000'], ['Leg', '#0000ff']]); // the file's names, spaces kept
  });
  it('keeps how see-through a blended material is', async () => {
    const [part] = await parseGlb(
      glb({
        meshes: [{ primitives: [{ attributes: { POSITION: 0 }, material: 0 }] }],
        materials: [{ alphaMode: 'BLEND', pbrMetallicRoughness: { baseColorFactor: [0, 1, 0, 0.25] } }],
      }),
    );
    expect(part.translucency).toBe(0.75);
  });
});

describe('SketchUp import', () => {
  it('reads a box placed as a component, in metres, z up, with its colour', async () => {
    // 10 × 20 × 30 inches, red, placed 100 inches along x
    const skp = create();
    const red = skp.addMaterial('Red', [255, 0, 0, 255]);
    const box = skp.addComponentDefinition('Box', (d) => {
      const [x, y, z] = [10, 20, 30];
      const c = (i: number, j: number, k: number): [number, number, number] => [i * x, j * y, k * z];
      for (const f of [
        [c(0, 0, 0), c(0, 1, 0), c(1, 1, 0), c(1, 0, 0)],
        [c(0, 0, 1), c(1, 0, 1), c(1, 1, 1), c(0, 1, 1)],
        [c(0, 0, 0), c(1, 0, 0), c(1, 0, 1), c(0, 0, 1)],
        [c(0, 1, 0), c(0, 1, 1), c(1, 1, 1), c(1, 1, 0)],
        [c(0, 0, 0), c(0, 0, 1), c(0, 1, 1), c(0, 1, 0)],
        [c(1, 0, 0), c(1, 1, 0), c(1, 1, 1), c(1, 0, 1)],
      ])
        d.addFace(f, { material: red });
    });
    skp.addInstance(box, { translation: [100, 0, 0] });
    const bytes = skp.toBytes();
    const parts = await parseSkp(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer);
    const vertices = parts.flatMap((p) => [...p.vertices]);
    expect(extents(vertices).map((v) => +(v / 0.0254).toFixed(3))).toEqual([10, 20, 30]);
    expect(Math.min(...vertices.filter((_, i) => i % 3 === 0)) / 0.0254).toBeCloseTo(100, 3);
    expect(parts.reduce((n, p) => n + p.triangles.length / 3, 0)).toBe(12);
    expect(parts[0].color).toBe('#ff0000');
    expect(parts[0].name).toBe('Box');
  });
  it('keeps a texture: its picture and where it lies', async () => {
    // one face 40 × 20 inches, the picture once across it
    const skp = create();
    const png = new Uint8Array(readFileSync('src/io/fixtures/texture.png'));
    skp.addFace([[0, 0, 0], [40, 0, 0], [40, 20, 0], [0, 20, 0]], { material: skp.addTextureMaterial('Flag', png, 'flag.png', 20, 40) });
    const bytes = skp.toBytes();
    const [part] = await parseSkp(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer);
    expect(part.picture?.url).toBe(`data:image/png;base64,${Buffer.from(png).toString('base64')}`);
    expect(part.color).toBeNull();
    // u along x, v along y (up), 0 to 1
    const at = (k: number) => [part.vertices[k * 3] / 0.0254, part.vertices[k * 3 + 1] / 0.0254, part.uvs![k * 2], part.uvs![k * 2 + 1]].map((x) => +x.toFixed(3));
    expect(Array.from({ length: part.vertices.length / 3 }, (_, k) => at(k)).sort((a, b) => a[0] - b[0] || a[1] - b[1])).toEqual([[0, 0, 0, 0], [0, 20, 0, 1], [40, 0, 1, 0], [40, 20, 1, 1]]);
  });
  it('keeps a texture\'s name and how see-through it is', async () => {
    const skp = create();
    const png = new Uint8Array(readFileSync('src/io/fixtures/texture.png'));
    skp.addFace([[0, 0, 0], [40, 0, 0], [40, 20, 0], [0, 20, 0]], { material: skp.addTextureMaterial('Flag', png, 'flag.png', 20, 40, 0.4) });
    const bytes = skp.toBytes();
    const [part] = await parseSkp(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer);
    expect(part.picture?.name).toBe('Flag');
    expect(part.translucency).toBeCloseTo(0.6, 3);
  });
  it('keeps colours as SketchUp has them, and how see-through', async () => {
    const skp = create();
    const [grey, glass] = [skp.addMaterial('Grey', [128, 128, 128, 255]), skp.addMaterial('Glass', [0, 0, 255, 255], 0.25)];
    skp.addFace([[0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0]], { material: grey });
    skp.addFace([[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]], { material: glass });
    const bytes = skp.toBytes();
    const parts = await parseSkp(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer);
    expect(parts.map((p) => [p.color, p.translucency ?? 0])).toEqual([['#808080', 0], ['#0000ff', 0.75]]);
  });
  it('keeps its components inside each other, each placement apart', async () => {
    // two tables, each a component of two legs
    const skp = create();
    const leg = skp.addComponentDefinition('Leg', (d) => d.addFace([[0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0]]));
    const table = skp.addComponentDefinition('Table', (d) => [0, 10].forEach((x) => d.addInstance(leg, { translation: [x, 0, 0] })));
    [0, 50].forEach((x) => skp.addInstance(table, { translation: [x, 0, 0] }));
    const bytes = skp.toBytes();
    const parts = await parseSkp(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer);
    expect(parts.map((p) => [p.name, ...(p.in ?? []).map((g) => g.name)])).toEqual(Array(4).fill(['Leg', 'Table', 'Leg']));
    const tables = parts.map((p) => p.in![0].id);
    expect(new Set(tables).size).toBe(2);
    expect(tables[0]).toBe(tables[1]);
    expect(Math.min(...parts[2].vertices.filter((_, i) => i % 3 === 0)) / 0.0254).toBeCloseTo(50, 3);
  });
});
