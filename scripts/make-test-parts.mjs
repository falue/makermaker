// Writes testdata/two-parts.3mf, two-parts.glb (two named, coloured cubes apart) and one-part.3mf: multi-part imports.
import { writeFileSync } from 'node:fs';
import { strToU8, zipSync } from 'fflate';

const cube = ([x, y, z], s) => ({
  vertices: [0, 1, 2, 3, 4, 5, 6, 7].flatMap((k) => [x + (k & 1 ? s : 0), y + (k & 2 ? s : 0), z + (k & 4 ? s : 0)]),
  triangles: [0, 2, 1, 1, 2, 3, 4, 5, 6, 5, 7, 6, 0, 1, 4, 1, 5, 4, 2, 6, 3, 3, 6, 7, 0, 4, 2, 2, 4, 6, 1, 3, 5, 3, 7, 5],
});
const parts = [
  { name: 'Red cube', color: '#cc2222', ...cube([0, 0, 0], 10) },
  { name: 'Blue cube', color: '#2244cc', ...cube([20, 0, 0], 20) },
];

function threeMf(parts) {
  const object = (p, k) => `<object id="${k + 2}" type="model" name="${p.name}" pid="1" pindex="${k}"><mesh><vertices>${Array.from({ length: p.vertices.length / 3 }, (_, i) => `<vertex x="${p.vertices[3 * i]}" y="${p.vertices[3 * i + 1]}" z="${p.vertices[3 * i + 2]}"/>`).join('')}</vertices><triangles>${Array.from({ length: p.triangles.length / 3 }, (_, i) => `<triangle v1="${p.triangles[3 * i]}" v2="${p.triangles[3 * i + 1]}" v3="${p.triangles[3 * i + 2]}"/>`).join('')}</triangles></mesh></object>`;
  const model = `<?xml version="1.0" encoding="UTF-8"?><model unit="millimeter" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02"><resources><basematerials id="1">${parts.map((p) => `<base name="${p.name}" displaycolor="${p.color.toUpperCase()}FF"/>`).join('')}</basematerials>${parts.map(object).join('')}</resources><build>${parts.map((_, k) => `<item objectid="${k + 2}"/>`).join('')}</build></model>`;
  return zipSync({
    '[Content_Types].xml': strToU8('<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/></Types>'),
    '_rels/.rels': strToU8('<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>'),
    '3D/3dmodel.model': strToU8(model),
  });
}

function glb(parts) {
  // metres, Y up: (x, y, z) mm → (x, z, -y) / 1000
  const chunks = [];
  const json = { asset: { version: '2.0' }, scene: 0, scenes: [{ nodes: parts.map((_, k) => k) }], nodes: [], meshes: [], materials: [], accessors: [], bufferViews: [], buffers: [] };
  let at = 0;
  parts.forEach((p, k) => {
    const pos = new Float32Array(p.vertices.length);
    for (let i = 0; i < pos.length; i += 3) pos.set([p.vertices[i] / 1000, p.vertices[i + 2] / 1000, -p.vertices[i + 1] / 1000], i);
    const idx = new Uint32Array(p.triangles);
    const [min, max] = [0, 1].map((m) => [0, 1, 2].map((a) => Math[m ? 'max' : 'min'](...pos.filter((_, i) => i % 3 === a))));
    json.bufferViews.push({ buffer: 0, byteOffset: at, byteLength: pos.byteLength }, { buffer: 0, byteOffset: at + pos.byteLength, byteLength: idx.byteLength });
    json.accessors.push({ bufferView: 2 * k, componentType: 5126, count: pos.length / 3, type: 'VEC3', min, max }, { bufferView: 2 * k + 1, componentType: 5125, count: idx.length, type: 'SCALAR' });
    const rgb = [1, 3, 5].map((i) => parseInt(p.color.slice(i, i + 2), 16) / 255);
    json.materials.push({ name: p.name, pbrMetallicRoughness: { baseColorFactor: [...rgb.map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)), 1] } });
    json.meshes.push({ name: p.name, primitives: [{ attributes: { POSITION: 2 * k }, indices: 2 * k + 1, material: k }] });
    json.nodes.push({ name: p.name, mesh: k });
    chunks.push(new Uint8Array(pos.buffer), new Uint8Array(idx.buffer));
    at += pos.byteLength + idx.byteLength;
  });
  json.buffers.push({ byteLength: at });
  const pad = (b, fill) => (b.length % 4 ? Uint8Array.from([...b, ...Array(4 - (b.length % 4)).fill(fill)]) : b);
  const text = pad(strToU8(JSON.stringify(json)), 0x20);
  const bin = pad(Uint8Array.from(chunks.flatMap((c) => [...c])), 0);
  const out = new Uint8Array(12 + 8 + text.length + 8 + bin.length);
  const v = new DataView(out.buffer);
  v.setUint32(0, 0x46546c67, true), v.setUint32(4, 2, true), v.setUint32(8, out.length, true);
  v.setUint32(12, text.length, true), v.setUint32(16, 0x4e4f534a, true), out.set(text, 20);
  v.setUint32(20 + text.length, bin.length, true), v.setUint32(24 + text.length, 0x004e4942, true), out.set(bin, 28 + text.length);
  return out;
}

writeFileSync('testdata/two-parts.3mf', threeMf(parts));
writeFileSync('testdata/two-parts.glb', glb(parts));
writeFileSync('testdata/one-part.3mf', threeMf(parts.slice(0, 1)));
console.log('wrote testdata/two-parts.3mf, two-parts.glb, one-part.3mf');
