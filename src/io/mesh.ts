import * as THREE from 'three';
import { strFromU8, unzipSync } from 'fflate';
import { ThreeMFLoader } from 'three/addons/loaders/3MFLoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MTLLoader } from 'three/addons/loaders/MTLLoader.js';
import { OBJLoader } from 'three/addons/loaders/OBJLoader.js';
import { STLLoader } from 'three/addons/loaders/STLLoader.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import type { BodyMesh } from '../kernel/build';
import type { Unit } from '../doc/types';

/** Bytes as base64 (for meshes stored in the document). */
export function toBase64(bytes: ArrayBufferView) {
  const u8 = new Uint8Array(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let s = '';
  for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode(...u8.subarray(i, i + 0x8000));
  return btoa(s);
}

const fromBase64 = (text: string) => Uint8Array.from(atob(text), (c) => c.charCodeAt(0)).buffer;

/** An OBJ file's probable unit and up axis (OBJ stores neither): Autodesk's exporter (Fusion) writes cm and z up, others mostly mm and y up. */
export function objKind(text: string) {
  const autodesk = text.slice(0, 500).includes('Autodesk ATF');
  return { unit: autodesk ? 'cm' : 'mm', zUp: autodesk } as const;
}

/** A mesh's size along x, y, z. */
export function extents(vertices: ArrayLike<number>): [number, number, number] {
  return [0, 1, 2].map((k) => {
    let [lo, hi] = [Infinity, -Infinity];
    for (let i = k; i < vertices.length; i += 3) [lo, hi] = [Math.min(lo, vertices[i]), Math.max(hi, vertices[i])];
    return hi - lo;
  }) as [number, number, number];
}

/**
 * The triangles of mesh `o` in its world, added to `all`; a mirroring transform keeps the faces facing out. `uvs`: its
 * texture coordinates too, v upward (`flipV`: a glTF texture has it downward).
 */
function addTriangles(o: THREE.Mesh, all: number[], uvs?: number[], flipV = false) {
  const v = new THREE.Vector3();
  const { index, attributes } = o.geometry as THREE.BufferGeometry;
  const flip = o.matrixWorld.determinant() < 0;
  const count = (index ?? attributes.position).count;
  for (let i = 0; i + 2 < count; i += 3)
    for (const k of flip ? [0, 2, 1] : [0, 1, 2]) {
      const at = index ? index.getX(i + k) : i + k;
      v.fromBufferAttribute(attributes.position as THREE.BufferAttribute, at).applyMatrix4(o.matrixWorld);
      all.push(v.x, v.y, v.z);
      if (uvs) uvs.push(attributes.uv.getX(at), flipV ? 1 - attributes.uv.getY(at) : attributes.uv.getY(at));
    }
}

/** Triangle corners as a mesh, corners within `weld` (file units) shared (not where their texture coordinates differ). */
function shared(all: number[], uvs?: number[], weld = 1e-4) {
  const g = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(all), 3));
  if (uvs) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(uvs), 2));
  return mergeVertices(g, weld);
}

/**
 * A mesh's picture (its material's texture) as a data URL and the material's name: set by the reader (`userData.picture`),
 * else drawn from the loaded texture (in a browser only; a JPEG as JPEG); none without a texture.
 */
function pictureOf(o: THREE.Mesh): { url: string; name: string } | null {
  if (o.userData.picture) return o.userData.picture;
  const material = (Array.isArray(o.material) ? o.material[0] : o.material) as THREE.MeshStandardMaterial;
  const image = material?.map?.image as CanvasImageSource & { width: number; height: number } | undefined;
  if (!image?.width || typeof document === 'undefined' || !o.geometry.attributes.uv) return null;
  const canvas = Object.assign(document.createElement('canvas'), { width: image.width, height: image.height });
  canvas.getContext('2d')!.drawImage(image, 0, 0);
  // a JPEG stays one (as PNG it grows several times); others as PNG
  const jpeg = material.map!.userData.mimeType === 'image/jpeg';
  return { url: jpeg ? canvas.toDataURL('image/jpeg', 0.92) : canvas.toDataURL('image/png'), name: material.name };
}

/** All meshes under `root` as one, in its world, corners shared. */
function merged(root: THREE.Object3D, kind: string) {
  root.updateMatrixWorld(true);
  const all: number[] = [];
  root.traverse((o) => o instanceof THREE.Mesh && addTriangles(o, all));
  if (!all.length) throw new Error(`no triangles in this ${kind} file`);
  return shared(all);
}

/**
 * A part of an imported file: its name and colour (#rrggbb) as the file has them (none: '', null), its triangles, and
 * the groups (sub-assemblies) it lies in, outermost first (`id` tells two of the same name apart).
 */
export type MeshPart = { name: string; color: string | null; vertices: Float32Array; triangles: Uint32Array; in?: { id: string; name: string }[]; uvs?: Float32Array; picture?: { url: string; name: string } | null; /** 0–1: how see-through its material is (none: solid) */ translucency?: number };

/** A mesh's colour: its vertices' on average, else its material's; a texture alone tells none. */
function colorOf(o: THREE.Mesh) {
  const material = (Array.isArray(o.material) ? o.material[0] : o.material) as THREE.MeshStandardMaterial;
  const colors = o.geometry.attributes.color;
  if (colors) {
    const sum = [0, 0, 0];
    for (let i = 0; i < colors.count; i++) [colors.getX(i), colors.getY(i), colors.getZ(i)].forEach((c, k) => (sum[k] += c));
    return `#${new THREE.Color(sum[0] / colors.count, sum[1] / colors.count, sum[2] / colors.count).getHexString()}`;
  }
  return material?.color && !material.map ? `#${material.color.getHexString()}` : null;
}

/** An object's name as its file has it (GLTFLoader turns spaces in `name` into _, keeping the file's in `userData`). */
const nameOf = (o: THREE.Object3D): string => (typeof o.userData.name === 'string' ? o.userData.name : o.name);

/**
 * The meshes under `root` as parts, in its world, corners within `weld` (file units) shared. All white (textured ones aside): no colours
 * in the file. Very many: one per colour, as a body each would be too heavy to work with (`most`).
 */
function partsOf(root: THREE.Object3D, kind: string, weld = 1e-4, most = 200): (Omit<MeshPart, 'vertices' | 'triangles'> & { g: THREE.BufferGeometry })[] {
  root.updateMatrixWorld(true);
  const found: { name: string; color: string | null; all: number[]; in: { id: string; name: string }[]; uvs?: number[]; picture: { url: string; name: string } | null; translucency?: number }[] = [];
  root.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    const all: number[] = [];
    const picture = pictureOf(o);
    const uvs = picture ? [] : undefined;
    const material = (Array.isArray(o.material) ? o.material[0] : o.material) as THREE.MeshStandardMaterial;
    addTriangles(o, all, uvs, material?.map?.flipY === false);
    let name = '';
    for (let p: THREE.Object3D | null = o; p && p !== root && !name; p = p.parent) name = nameOf(p);
    const chain: { id: string; name: string }[] = [];
    for (let p = o.parent; p && p !== root; p = p.parent) chain.unshift({ id: p.uuid, name: nameOf(p) });
    // a see-through material (a GLB's alpha blend, say): how much light passes
    const clear = material?.transparent && material.opacity < 1 ? { translucency: +(1 - material.opacity).toFixed(3) } : {};
    if (all.length) found.push({ name, color: picture ? null : colorOf(o), all, in: chain, uvs, picture, ...clear });
  });
  if (!found.length) throw new Error(`no triangles in this ${kind} file`);
  if (found.every((f) => !f.color || f.color === '#ffffff')) found.forEach((f) => (f.color = null));
  let parts = found;
  if (found.length > most) {
    const byLook = new Map<string, (typeof found)[number]>();
    for (const f of found) {
      const key = `${f.color} ${f.picture?.url} ${f.translucency}`;
      const in_ = byLook.get(key);
      if (in_) for (const [to, from] of [[in_.all, f.all], [in_.uvs, f.uvs]]) for (const x of from ?? []) to!.push(x);
      else byLook.set(key, { ...f, name: '', in: [], all: [...f.all], uvs: f.uvs && [...f.uvs] });
    }
    parts = [...byLook.values()];
  }
  return parts.map(({ all, uvs, ...f }) => ({ ...f, g: shared(all, uvs, weld) }));
}

const meshOf = (g: THREE.BufferGeometry) => ({ vertices: g.attributes.position.array as Float32Array, triangles: new Uint32Array(g.index!.array), ...(g.attributes.uv ? { uvs: g.attributes.uv.array as Float32Array } : {}) });

/** A file name as a path in a file names it: its last part, lower case. */
const fileName = (path: string) => path.trim().split(/[\\/]/).pop()!.toLowerCase();

/** The .mtl files an OBJ file names (`mtllib`), lower case. */
export const mtlFiles = (obj: string) => [...obj.matchAll(/^mtllib\s+(.+?)\s*$/gm)].map((m) => fileName(m[1]));

/** The picture file a `map_Kd` names (options before the name left out), lower case. */
const pictureName = (value: string) => fileName(value.startsWith('-') ? value.split(/\s+/).pop()! : value);

/** The picture files an .mtl file's materials name, lower case. */
export const mtlPictures = (mtl: string) => [...mtl.matchAll(/^\s*map_Kd\s+(.+?)\s*$/gim)].map((m) => pictureName(m[1]));

/**
 * An OBJ file's triangles, corners shared; y up is turned to z up unless `zUp`. Without `mtl` (its .mtl files' text)
 * one part; with it a part per object and material, in its colour (`Kd`), picture (`map_Kd`, from `pictures`: data URLs
 * by file name, lower case; its tint not kept) and see-through (`d`, `Tr`).
 */
export function parseObj(text: string, zUp = false, mtl?: string, pictures: Record<string, string> = {}): MeshPart[] {
  const root = new OBJLoader().parse(text);
  if (!mtl) {
    const g = merged(root, 'OBJ');
    if (!zUp) g.rotateX(Math.PI / 2); // y up → z up
    return [{ ...meshOf(g), name: '', color: null }];
  }
  const looks = new MTLLoader().parse(mtl, '').materialsInfo as Record<string, { kd?: number[]; map_kd?: string; d?: string; tr?: string }>;
  const meshes: THREE.Mesh[] = [];
  root.traverse((o) => o instanceof THREE.Mesh && meshes.push(o));
  for (const o of meshes) {
    // one mesh per material (the loader's are not indexed)
    const materials = (Array.isArray(o.material) ? o.material : [o.material]) as THREE.Material[];
    const g = o.geometry as THREE.BufferGeometry;
    const groups = g.groups.length ? g.groups : [{ start: 0, count: g.attributes.position.count, materialIndex: 0 }];
    o.removeFromParent();
    for (const { start, count, materialIndex } of groups) {
      const part = new THREE.BufferGeometry();
      for (const k of ['position', 'uv'])
        if (g.attributes[k]) part.setAttribute(k, new THREE.BufferAttribute(g.attributes[k].array.slice(start * g.attributes[k].itemSize, (start + count) * g.attributes[k].itemSize), g.attributes[k].itemSize));
      const name = materials[materialIndex ?? 0]?.name ?? '';
      const look = looks[name] ?? {};
      const opacity = look.d !== undefined ? +look.d : look.tr !== undefined ? 1 - +look.tr : 1;
      const material = new THREE.MeshStandardMaterial({ transparent: opacity < 1, opacity, ...(look.kd ? { color: new THREE.Color().setRGB(look.kd[0], look.kd[1], look.kd[2], THREE.SRGBColorSpace) } : {}) });
      const mesh = Object.assign(new THREE.Mesh(part, material), { name: o.name || name });
      const picture = look.map_kd && part.attributes.uv && pictures[pictureName(look.map_kd)];
      if (picture) mesh.userData.picture = { url: picture, name };
      root.add(mesh);
    }
  }
  return partsOf(root, 'OBJ').map(({ g, ...p }) => ({ ...p, ...meshOf(zUp ? g : g.rotateX(Math.PI / 2)) }));
}

/** How near corners of a file in metres are shared: 1 µm (Float32 keeps about that on a 10 m model). */
const METRES = 1e-6;

/** A GLB's parts, corners shared. glTF is y up, in metres (the unit to show them in). */
export async function parseGlb(data: ArrayBuffer): Promise<MeshPart[]> {
  const { scene } = await new GLTFLoader().parseAsync(data, '');
  return partsOf(scene, 'GLB', METRES).map(({ g, ...p }) => ({ ...p, ...meshOf(g.rotateX(Math.PI / 2)) }));
}

/**
 * A picture (`data`, of type `mime`) colorized as SketchUp does toward `rgb` (0–1, sRGB): `tint` gives each pixel that
 * hue and saturation, else (shift) each pixel's hue, saturation and lightness move as far as `rgb` lies from the
 * picture's average (our reading of it: SketchUp does not say). As a data URL; in a browser only (elsewhere: null).
 */
async function colorize(data: Uint8Array, mime: string, rgb: number[], tint: boolean): Promise<string | null> {
  if (typeof document === 'undefined') return null;
  const image = await createImageBitmap(new Blob([data as BlobPart], { type: mime }));
  const canvas = Object.assign(document.createElement('canvas'), { width: image.width, height: image.height });
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(image, 0, 0);
  const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const px = pixels.data;
  const SRGB = THREE.SRGBColorSpace;
  const c = new THREE.Color();
  const hsl = (r: number, g: number, b: number) => c.setRGB(r, g, b, SRGB).getHSL({ h: 0, s: 0, l: 0 }, SRGB);
  const sum = [0, 0, 0];
  for (let i = 0; i < px.length; i += 4) for (let k = 0; k < 3; k++) sum[k] += px[i + k];
  const n = (px.length / 4) * 255;
  const [avg, to] = [hsl(sum[0] / n, sum[1] / n, sum[2] / n), hsl(rgb[0], rgb[1], rgb[2])];
  const clamp = (x: number) => Math.min(1, Math.max(0, x));
  const out = { r: 0, g: 0, b: 0 };
  for (let i = 0; i < px.length; i += 4) {
    const p = hsl(px[i] / 255, px[i + 1] / 255, px[i + 2] / 255);
    if (tint) c.setHSL(to.h, to.s, p.l, SRGB);
    else c.setHSL((p.h + to.h - avg.h + 1) % 1, clamp(p.s + to.s - avg.s), clamp(p.l + to.l - avg.l), SRGB);
    c.getRGB(out, SRGB);
    [px[i], px[i + 1], px[i + 2]] = [out.r * 255, out.g * 255, out.b * 255];
  }
  ctx.putImageData(pixels, 0, 0);
  return mime === 'image/jpeg' ? canvas.toDataURL('image/jpeg', 0.92) : canvas.toDataURL('image/png');
}

/**
 * A SketchUp file's parts (openskp, loaded when first needed): what is placed, as SketchUp shows it (hidden faces left
 * out, each face once), in metres, named, coloured and see-through as there (a texture colorized too), in its components and groups.
 */
export async function parseSkp(data: ArrayBuffer): Promise<MeshPart[]> {
  const { buildScene, parseSkp: readSkp } = await import('openskp');
  const scene = buildScene(data, { respectEdgeVisibility: true, frontSideOnly: true });
  // a textured material's name and colorize, found by its picture and colour (the scene's materials have neither)
  const same = (a: Uint8Array, b: Uint8Array) => a.length === b.length && a.subarray(0, 16).every((x, i) => x === b[i]);
  const materials = scene.textures.length ? readSkp(data).materials : [];
  const sourceOf = (texture: (typeof scene.textures)[number], c: number[]) =>
    materials.find((m) => m.texture?.data && same(m.texture.data, texture.data) && [m.color.r, m.color.g, m.color.b].every((v, k) => Math.abs(v / 255 - c[k]) < 1e-6));
  const pictures = new Map<string, string>();
  // the placed components and groups as a tree; each mesh goes to its instance, found by its path and place (in order)
  const root = new THREE.Group();
  const nodes: { path: string; at: number[]; group: THREE.Group }[] = [];
  const walk = (n: (typeof scene)['sceneHierarchy'], path: string, into: THREE.Group) => {
    for (const c of n.children ?? []) {
      const group = Object.assign(new THREE.Group(), { name: c.name || c.definitionName });
      into.add(group);
      nodes.push({ path: `${path} / ${c.name}`, at: c.positionMm, group });
      walk(c, `${path} / ${c.name}`, group);
    }
  };
  walk(scene.sceneHierarchy, scene.sceneHierarchy.name, root);
  let from = 0;
  for (const p of scene.glbPrimitives) {
    const g = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(p.positions, 3)).setIndex(new THREE.BufferAttribute(p.indices, 1));
    const look = scene.gltfMaterials[p.materialIndex] as { pbrMetallicRoughness?: { baseColorFactor?: number[]; baseColorTexture?: { index: number } } } | undefined;
    const c = look?.pbrMetallicRoughness?.baseColorFactor;
    const texture = scene.textures[look?.pbrMetallicRoughness?.baseColorTexture?.index ?? -1];
    if (texture) g.setAttribute('uv', new THREE.BufferAttribute(p.uvs, 2));
    const m = scene.meshIndex[p.geomName];
    const mine = (n: (typeof nodes)[number]) => !!m && n.path === m.path && n.at.every((v, k) => Math.abs(v - m.positionMm[k]) < 1e-3);
    const k = nodes.findIndex((n, i) => i >= from && mine(n));
    const at = k >= 0 ? k : nodes.findIndex(mine);
    if (at >= 0) from = at;
    // its colour as SketchUp's bytes (sRGB), its alpha how opaque
    const opacity = c?.[3] ?? 1;
    const mesh = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ transparent: opacity < 1, opacity, ...(c ? { color: new THREE.Color().setRGB(c[0], c[1], c[2], THREE.SRGBColorSpace) } : {}) }));
    if (texture) {
      const source = sourceOf(texture, c ?? []);
      const key = `${scene.textures.indexOf(texture)} ${c}`;
      const plain = `data:${texture.mimeType};base64,${toBase64(texture.data)}`;
      if (!pictures.has(key)) pictures.set(key, (source?.colorized && (await colorize(texture.data, texture.mimeType, c!, source.colorizeType === 1))) || plain);
      Object.assign(mesh.userData, { picture: { url: pictures.get(key)!, name: source?.name ?? '' } });
    }
    (nodes[at]?.group ?? root).add(mesh);
  }
  return partsOf(root, 'SketchUp', METRES).map(({ g, ...p }) => ({ ...p, ...meshOf(g.rotateX(Math.PI / 2)) }));
}

const UNITS_3MF: Record<string, Unit> = { millimeter: 'mm', centimeter: 'cm', meter: 'm', inch: 'in', foot: 'ft' };

/** A 3MF's parts as placed on its build plate, corners shared (z up), with their textures (drawn anew, see `pictureOf`), and the file's unit. */
export async function parse3mf(data: ArrayBuffer): Promise<{ parts: MeshPart[]; unit: Unit }> {
  // its textures load as pictures after parsing: waited for
  const manager = new THREE.LoadingManager();
  const loaded = new Promise<void>((done) => (manager.onLoad = done));
  let loading = false;
  manager.onStart = () => (loading = true);
  const root = new ThreeMFLoader(manager).parse(data);
  if (loading) await loaded;
  const model = strFromU8(Object.values(unzipSync(new Uint8Array(data), { filter: (f) => /\.model$/i.test(f.name) }))[0] ?? new Uint8Array());
  // JPEG textures stay JPEG when all are
  const types = [...model.matchAll(/<(?:\w+:)?texture2d\b[^>]*\bcontenttype="([^"]+)"/g)].map((m) => m[1]);
  if (types.length && types.every((t) => t === 'image/jpeg'))
    root.traverse((o) => {
      const map = o instanceof THREE.Mesh && (o.material as THREE.MeshStandardMaterial).map;
      if (map) map.userData.mimeType = 'image/jpeg';
    });
  const found = partsOf(root, '3MF');
  const named = /<model\b[^>]*\bunit="(\w+)"/.exec(model)?.[1] ?? 'millimeter';
  if (named === 'micron') found.forEach(({ g }) => g.scale(0.001, 0.001, 0.001));
  return { parts: found.map(({ g, ...p }) => ({ ...p, ...meshOf(g) })), unit: UNITS_3MF[named] ?? 'mm' };
}

/** The triangles of an STL file (binary or text; z up, as STL usually is), corners shared. */
export function parseStl(data: ArrayBuffer): { vertices: Float32Array; triangles: Uint32Array } {
  const g = new STLLoader().parse(data);
  if (!g.attributes.position?.count) throw new Error('no triangles in this STL file');
  const merged = mergeVertices(new THREE.BufferGeometry().setAttribute('position', g.getAttribute('position')));
  return { vertices: merged.attributes.position.array as Float32Array, triangles: new Uint32Array(merged.index!.array) };
}

/**
 * A stored mesh as the viewer shows it, `scale` times its size, then each of `scaled` (`by` times from `at`): smooth
 * normals, edges where faces bend more than 30°, its texture coordinates if any.
 */
export function meshBody(vertices: string, triangles: string, scale: number, uvs?: string, scaled: { at: [number, number, number]; by: number }[] = []): BodyMesh {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(fromBase64(vertices)), 3));
  g.setIndex(new THREE.BufferAttribute(new Uint32Array(fromBase64(triangles)), 1));
  if (uvs) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(fromBase64(uvs)), 2));
  g.scale(scale, scale, scale);
  for (const { at, by } of scaled) g.translate(-at[0], -at[1], -at[2]).scale(by, by, by).translate(...at);
  g.computeVertexNormals();
  const edges = new THREE.EdgesGeometry(g, 30).attributes.position.array as Float32Array;
  const segments = edges.length / 6;
  return {
    vertices: g.attributes.position.array as Float32Array,
    normals: g.attributes.normal.array as Float32Array,
    indices: g.index!.array as Uint32Array,
    edges,
    faces: new Uint32Array([0, g.index!.count]), // one face
    corners: new Float64Array(),
    edgeGroups: new Uint32Array(Array.from({ length: segments }, (_, i) => [i * 2, 2]).flat()),
    finishEdges: new Uint8Array(segments),
    finishFaces: new Int32Array(1).fill(-1),
    finishes: [],
    lostEdges: {},
    capped: {},
    ...(uvs ? { uvs: g.attributes.uv.array as Float32Array } : {}),
  };
}
