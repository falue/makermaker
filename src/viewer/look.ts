import * as THREE from 'three';
import { pictureUrl, type Look } from '../doc/materials';

/** Texture coordinates count in these mm (see `boxUv`); the fine bumps repeat every TILE. */
const TILE = 24;

/** Fine bumps of a rough surface (made by scripts/bake-surfaces.ts), for a look without a surface. */
const BUMPS = 'bumps-normal.webp';

/** Where a surface lies on a body (body coordinates): its middle (none: the middle of its box) and its turn. */
export type SurfaceFrame = { at?: THREE.Vector3; turn: THREE.Quaternion };

/**
 * Gives a body's mesh texture coordinates in mm / TILE, laid in `frame` (none: the middle of its box, unturned): each
 * triangle projected along its own normal's main axis in it (one corner shared by triangles looking along different
 * axes is doubled, so no triangle smears across two projections; `userData.weld`: each corner's original, for what
 * finds neighbours by corners; `surfaceAxis`: that axis; `userData.surfaceSpan`: twice its farthest reach from the
 * frame's middle). Laid in another frame, it starts again from the mesh as it was built: its first corners (the copies
 * come after them) and its triangles led back to them by `weld`. Coordinates a file brought (`userData.uvKey` 'own',
 * an imported mesh's) stay: its texture lies by them.
 */
export function boxUv(geometry: THREE.BufferGeometry, frame?: SurfaceFrame) {
  const key = frame ? `${frame.at?.toArray() ?? 'mid'} ${frame.turn.toArray()}` : 'mid';
  if (geometry.attributes.uv && (geometry.userData.uvKey === key || geometry.userData.uvKey === 'own')) return;
  // laid before: back to the mesh as built
  const welded = geometry.userData.weld as Uint32Array | undefined;
  if (welded) {
    const count = geometry.userData.plainCount as number;
    for (const [name, attr] of Object.entries(geometry.attributes)) geometry.setAttribute(name, new THREE.BufferAttribute(attr.array.slice(0, count * attr.itemSize), attr.itemSize, attr.normalized));
    geometry.setIndex(geometry.userData.plainIndexed ? new THREE.BufferAttribute(Uint32Array.from(geometry.index!.array, (c) => welded[c]), 1) : null);
    delete geometry.userData.weld;
  }
  geometry.deleteAttribute('uv');
  geometry.deleteAttribute('surfaceAxis');
  geometry.userData.plainCount ??= geometry.attributes.position.count;
  geometry.userData.plainIndexed ??= !!geometry.index;
  geometry.userData.uvKey = key;
  const p = geometry.attributes.position;
  const xyz = p.array;
  // the corners in the frame's coordinates
  const at = frame?.at ?? (geometry.boundingBox ?? (geometry.computeBoundingBox(), geometry.boundingBox!)).getCenter(new THREE.Vector3());
  const back = (frame?.turn ?? new THREE.Quaternion()).clone().invert();
  const local = new Float32Array(p.count * 3);
  const v = new THREE.Vector3();
  let reach = 0;
  for (let i = 0; i < p.count; i++) {
    v.set(xyz[i * 3] - at.x, xyz[i * 3 + 1] - at.y, xyz[i * 3 + 2] - at.z).applyQuaternion(back);
    local.set([v.x, v.y, v.z], i * 3);
    reach = Math.max(reach, Math.abs(v.x), Math.abs(v.y), Math.abs(v.z));
  }
  geometry.userData.surfaceSpan = Math.max(1, 2 * reach);
  const index = geometry.index?.array ?? Uint32Array.from({ length: p.count }, (_, i) => i);
  const weld: number[] = Array.from({ length: p.count }, (_, i) => i);
  const axisOf: number[] = Array.from({ length: p.count }, () => -1); // grows with the copies
  const copies = new Map<number, number>(); // corner * 3 + axis: its copy
  const out = new Uint32Array(index.length);
  for (let t = 0; t < index.length; t += 3) {
    const o = index[t] * 3;
    const q = index[t + 1] * 3;
    const r = index[t + 2] * 3;
    const ux = local[q] - local[o];
    const uy = local[q + 1] - local[o + 1];
    const uz = local[q + 2] - local[o + 2];
    const vx = local[r] - local[o];
    const vy = local[r + 1] - local[o + 1];
    const vz = local[r + 2] - local[o + 2];
    const x = Math.abs(uy * vz - uz * vy);
    const y = Math.abs(uz * vx - ux * vz);
    const z = Math.abs(ux * vy - uy * vx);
    const axis = z >= x && z >= y ? 2 : y >= x ? 1 : 0;
    for (let k = 0; k < 3; k++) {
      const c = index[t + k];
      if (axisOf[c] < 0 || axisOf[c] === axis) {
        axisOf[c] = axis;
        out[t + k] = c;
        continue;
      }
      let copy = copies.get(c * 3 + axis);
      if (copy === undefined) copies.set(c * 3 + axis, (copy = weld.push(c) - 1));
      out[t + k] = copy;
    }
  }
  for (const [k, copy] of copies) axisOf[copy] = k % 3;
  // the copies appended: every attribute of the corner they double
  if (copies.size) {
    for (const [name, attr] of Object.entries(geometry.attributes) as [string, THREE.BufferAttribute][]) {
      const size = attr.itemSize;
      const grown = new (attr.array.constructor as Float32ArrayConstructor)(weld.length * size);
      grown.set(attr.array as Float32Array);
      for (let i = p.count; i < weld.length; i++) for (let j = 0; j < size; j++) grown[i * size + j] = (attr.array as Float32Array)[weld[i] * size + j];
      geometry.setAttribute(name, new THREE.BufferAttribute(grown, size, attr.normalized));
    }
    geometry.setIndex(new THREE.BufferAttribute(out, 1));
    geometry.userData.weld = Uint32Array.from(weld);
  }
  const uv = new Float32Array(axisOf.length * 2);
  for (let i = 0; i < axisOf.length; i++) {
    // along z: x, y; along y: x, z; along x: y, z (of the frame)
    const axis = axisOf[i] < 0 ? 2 : axisOf[i];
    const [a, b] = [axis === 0 ? 1 : 0, axis === 2 ? 1 : 2];
    uv[i * 2] = local[weld[i] * 3 + a] / TILE;
    uv[i * 2 + 1] = local[weld[i] * 3 + b] / TILE;
  }
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  // which axis each corner's triangle looks along (brushed rings on the ones along the frame's z, see `facesApart`)
  geometry.setAttribute('surfaceAxis', new THREE.BufferAttribute(Float32Array.from(axisOf, (a) => (a < 0 ? 2 : a)), 1));
}

const strength = (bump: number) => bump * 1.5;

/** Whether a look needs a mesh's texture coordinates (`boxUv`). */
export const needsUv = (l: Look) => l.bump > 0 || !!l.image || !!l.surface;

/** How much of a look's surface shows (0 to 1). */
const strengthOf = (l: Look) => (l.surface ? (l.surfaceStrength ?? 1) : 0);

/** Whether a look's highlights stretch across a direction (brushed): it needs three's physical material for that. */
export const anisotropic = (l: Look) => !!l.surface?.brushed && strengthOf(l) > 0;

/**
 * Pictures blended for a strength (and a look's own values), kept for the newest `keep` (the older ones let go of
 * their memory; three uploads one again if it is still used).
 */
const blended = new Map<string, THREE.Texture>();
function keptBlend(key: string, make: () => THREE.Texture, keep = 32) {
  let t = blended.get(key);
  if (t) blended.delete(key);
  else t = make();
  blended.set(key, t);
  for (const [k, old] of blended) {
    if (blended.size <= keep) break;
    blended.delete(k);
    old.dispose();
  }
  return t;
}

/**
 * `picture` (drawn once it has loaded) laid `strength` strong over a canvas of `under` (a CSS colour), repeating every
 * `mm`, by `mode` (hard-light: its mid-grey leaves `under` as it is, lighter lightens, darker darkens); `colour`: they
 * are colours (sRGB); `then` changes its pixels after.
 */
function over(under: string, picture: HTMLImageElement, strength: number, colour: boolean, mm: number, mode: GlobalCompositeOperation, size = 1024, then?: (pixels: Uint8ClampedArray) => void) {
  const canvas = Object.assign(document.createElement('canvas'), { width: size, height: size });
  const g = canvas.getContext('2d')!;
  const t = new THREE.CanvasTexture(canvas);
  Object.assign(t, { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy: 8, colorSpace: colour ? THREE.SRGBColorSpace : THREE.NoColorSpace });
  t.repeat.setScalar(TILE / mm);
  const draw = () => {
    Object.assign(g, { globalAlpha: 1, globalCompositeOperation: 'source-over', fillStyle: under });
    g.fillRect(0, 0, size, size);
    Object.assign(g, { globalAlpha: strength, globalCompositeOperation: mode });
    if (picture.complete && picture.naturalWidth) {
      g.drawImage(picture, 0, 0, size, size);
      if (then) {
        const d = g.getImageData(0, 0, size, size);
        then(d.data);
        g.putImageData(d, 0, 0);
      }
    }
    t.needsUpdate = true;
  };
  draw();
  if (!picture.complete) picture.addEventListener('load', () => (draw(), pictureLoaded.forEach((f) => f())), { once: true });
  return t;
}

/**
 * For a see-through look in the 3D view: as opaque as `base`, more where colour picture `p` strays from mid-grey (its
 * smudges show), `strength` of that; green: three's alphaMap. `gain` scales that straying.
 */
function smudges(p: string, base: number, strength: number, mm: number, gain = 1.5) {
  return keptBlend(`smudges ${p} ${mm} ${base} ${strength}`, () =>
    over('#000000', image(p), 1, false, mm, 'source-over', 512, (px) => {
      for (let i = 0; i < px.length; i += 4) px[i] = px[i + 1] = px[i + 2] = 255 * Math.min(1, base + strength * gain * Math.abs(px[i + 1] - 128) / 128);
    }),
  );
}

/** Every picture's loading (also failed ones end). */
const loads: Promise<unknown>[] = [];
/** Once every picture asked for so far has loaded and been drawn into its blends. */
export const picturesLoaded = async () => (await Promise.all(loads), await new Promise(requestAnimationFrame));

const images = new Map<string, HTMLImageElement>();
/** A surface picture (see `SurfacePictures`), loaded once. */
function image(p: string) {
  let img = images.get(p);
  if (!img) {
    images.set(p, (img = Object.assign(new Image(), { src: pictureUrl(p) })));
    const i = img;
    loads.push(new Promise((done) => (i.addEventListener('load', done, { once: true }), i.addEventListener('error', done, { once: true }))));
  }
  return img;
}

/** `url` loaded as a texture; the view draws again once it has. */
const loaded = (url: string) => {
  let done = () => {};
  loads.push(new Promise<void>((r) => (done = r)));
  return new THREE.TextureLoader().load(url, () => (done(), pictureLoaded.forEach((f) => f())), undefined, done);
};

const textures = new Map<string, THREE.Texture>();
/** A surface picture of values (not colours) as a texture, loaded once, repeating every `mm` (none: laid over a body); the view draws again once it has loaded. */
function valueTexture(p: string, mm?: number) {
  const key = `${p} ${mm}`;
  let t = textures.get(key);
  if (!t) {
    t = loaded(pictureUrl(p));
    const wrap = mm ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
    Object.assign(t, { wrapS: wrap, wrapT: wrap, anisotropy: 8 });
    if (mm) t.repeat.setScalar(TILE / mm);
    textures.set(key, t);
  }
  return t;
}

const laidRings = new Map<string, { normal: THREE.Texture; outward: THREE.Texture }>();
/**
 * Brushing in rings (made by scripts/bake-surfaces.ts) laid over a body `span` mm big, their middle at its middle (see
 * `boxUv`): their dents (`normal`), the way their highlights stretch (`outward`: the direction, none at the very
 * middle); copies kept per size.
 */
function rings(span = 100) {
  const key = span.toFixed(1);
  let laid = laidRings.get(key);
  if (!laid) {
    const fit = (p: string) => Object.assign(valueTexture(p).clone(), { offset: new THREE.Vector2(0.5, 0.5), repeat: new THREE.Vector2(TILE / span, TILE / span) });
    laidRings.set(key, (laid = { normal: fit('rings-normal.webp'), outward: fit('rings-outward.webp') }));
  }
  return laid;
}

/** How big a body is for a surface laid over it: twice its farthest reach from the surface's middle (see `boxUv`), mm. */
const spanOf = (geometry?: THREE.BufferGeometry) => geometry?.userData.surfaceSpan as number | undefined;

/** What a look lays on its material (see `layers`). */
interface Layers {
  color: string;
  roughness: number;
  metalness: number;
  map: THREE.Texture | null;
  orm: THREE.Texture | null;
  normal: THREE.Texture | null;
  normalScale: number;
  rings?: { normal: THREE.Texture; outward: THREE.Texture };
  stretch?: number;
  /** The colour on the faces not looking along Z (see `SurfacePictures.sides`), and how much finer it repeats. */
  sides?: { map: THREE.Texture; scale: number };
}

/**
 * What a look's surface lays on (none: its plain values, its fine bumps): colour (`map`), roughness green and
 * metalness blue (`orm`), dents (`normal`, `normalScale`), the values they go with; brushed: the strength its
 * highlights stretch (radial: the rings too). Each picture `strength` strong: its colour by hard light over the
 * look's own (`over`: from white, darkening the look's colour; none: the look's picture, if it has one), its roughness
 * and metalness by hard light over the look's (brushed: from 1, scaling the look's); the dents `strength` deep (none of
 * its own: the fine bumps); its sides' colour as its colour.
 */
function layers(l: Look, geometry?: THREE.BufferGeometry): Layers {
  const on = l.surface;
  const s = Math.round(strengthOf(l) * 100) / 100;
  const hex = (v: number) => Math.round(v * 255);
  const blend = (p: string, under: string, colour: boolean, mode: GlobalCompositeOperation = 'source-over', mm = on!.mm) => keptBlend(`${p} ${mm} ${under} ${s} ${mode}`, () => over(under, image(p), s, colour, mm, mode));
  const colour = !on?.color ? { color: l.color, map: l.image ? pictureMap(l.image) : null } : on.over ? { color: l.color, map: blend(on.color, '#ffffff', true) } : { color: '#ffffff', map: blend(on.color, l.color, true, 'hard-light') };
  const values = !on?.orm ? { roughness: l.roughness, metalness: l.metalness, orm: null } : on.brushed ? { roughness: l.roughness, metalness: l.metalness, orm: blend(on.orm, '#ffffff', false) } : { roughness: 1, metalness: 1, orm: blend(on.orm, `rgb(255, ${hex(l.roughness)}, ${hex(l.metalness)})`, false, 'hard-light') };
  const dents = on?.normal ? { normal: valueTexture(on.normal, on.mm), normalScale: s } : { normal: l.bump > 0 ? valueTexture(BUMPS, TILE) : null, normalScale: strength(l.bump) };
  const brushed = on?.brushed ? { rings: on.brushed === 'radial' ? rings(spanOf(geometry)) : undefined, stretch: 0.8 * s } : {};
  const sides = on?.sides ? { sides: { map: blend(on.sides.color, l.color, true, 'hard-light', on.sides.mm), scale: on.mm / on.sides.mm } } : {};
  return { ...colour, ...values, ...dents, ...brushed, ...sides };
}

/**
 * The faces looking along Z (`surfaceAxis` 2, see `boxUv`) apart from the others in the 3D view. Brushed rings
 * (`rings`: their normals, laid as the outward directions are) on them, their highlights stretching outward, the
 * straight grooves' roughness bands left out there; `sides`: that colour on the others. Neither: three's own shader.
 */
function facesApart(m: THREE.MeshStandardMaterial, rings: THREE.Texture | null, sides: Layers['sides']) {
  const key = `${rings ? 'rings' : ''}${sides ? ' sides' : ''}`;
  const was = (m.userData.apart as string | undefined) ?? '';
  // the same uniforms all along: a compiled shader keeps the ones it was given
  const u = (m.userData.apartUniforms ??= { ringNormalMap: { value: null }, sidesMap: { value: null }, sidesScale: { value: 1 } });
  [u.ringNormalMap.value, u.sidesMap.value, u.sidesScale.value] = [rings, sides?.map ?? null, sides?.scale ?? 1];
  m.userData.apart = key;
  if (key === was) return;
  if (!key) return void Object.assign(m, { onBeforeCompile: THREE.Material.prototype.onBeforeCompile, customProgramCacheKey: THREE.Material.prototype.customProgramCacheKey, needsUpdate: true });
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, u);
    shader.vertexShader = `attribute float surfaceAxis;\nvarying float vSurfaceAxis;\n${shader.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\n\tvSurfaceAxis = surfaceAxis;')}`;
    let f = `varying float vSurfaceAxis;\nuniform sampler2D ringNormalMap;\nuniform sampler2D sidesMap;\nuniform float sidesScale;\n${shader.fragmentShader}`;
    if (rings)
      f = f
        .replace('#include <normal_fragment_maps>', THREE.ShaderChunk.normal_fragment_maps.replaceAll('texture2D( normalMap, vNormalMapUv )', '( vSurfaceAxis > 1.5 ? texture2D( ringNormalMap, vAnisotropyMapUv ) : texture2D( normalMap, vNormalMapUv ) )'))
        .replace('#include <roughnessmap_fragment>', THREE.ShaderChunk.roughnessmap_fragment.replace('texelRoughness.g', '( vSurfaceAxis > 1.5 ? 1.0 : texelRoughness.g )'))
        .replace('#include <lights_physical_fragment>', THREE.ShaderChunk.lights_physical_fragment.replace('texture2D( anisotropyMap, vAnisotropyMapUv ).rgb', '( vSurfaceAxis > 1.5 ? texture2D( anisotropyMap, vAnisotropyMapUv ).rgb : vec3( 0.5, 1.0, 1.0 ) )'));
    if (sides) f = f.replace('#include <map_fragment>', THREE.ShaderChunk.map_fragment.replace('texture2D( map, vMapUv )', '( vSurfaceAxis > 1.5 ? texture2D( map, vMapUv ) : texture2D( sidesMap, vMapUv * sidesScale ) )'));
    shader.fragmentShader = f;
  };
  m.customProgramCacheKey = () => key;
  m.needsUpdate = true;
}

/** Called when a picture has loaded (the view draws again). */
export const pictureLoaded = new Set<() => void>();

const pictures = new Map<string, THREE.Texture>();
/** A material's picture (a data URL) as a repeating texture, loaded once. */
function pictureMap(url: string) {
  let t = pictures.get(url);
  if (!t) {
    t = loaded(url);
    Object.assign(t, { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, colorSpace: THREE.SRGBColorSpace, anisotropy: 4 });
    pictures.set(url, t);
  }
  return t;
}

/**
 * Dresses a body's material in the 3D view; see-through there is plain opacity (an overlay's smudges more opaque, see
 * `smudges`). `around`: what a reflecting one
 * mirrors; `geometry`: the body's (rings are laid over it). Brushed stretches its highlights only on a physical
 * material (see `anisotropic`).
 */
export function applyLook(m: THREE.MeshStandardMaterial, l: Look, around: THREE.Texture | null = null, geometry?: THREE.BufferGeometry) {
  const on = layers(l, geometry);
  m.color.set(on.color);
  m.roughness = on.roughness;
  m.metalness = on.metalness;
  m.emissive.set(l.glow);
  m.emissiveIntensity = l.glowStrength * 10;
  const transparent = l.translucency > 0;
  const smudged = transparent && on.map && l.surface?.color && !l.surface.over ? smudges(l.surface.color, 1 - l.translucency, strengthOf(l), l.surface.mm) : null;
  const physical = m instanceof THREE.MeshPhysicalMaterial ? m : null;
  const outward = physical && on.rings ? on.rings.outward : null;
  if (m.normalMap !== on.normal || m.map !== on.map || m.roughnessMap !== on.orm || m.transparent !== transparent || m.alphaMap !== smudged || m.envMap !== around || (physical && physical.anisotropyMap !== outward)) m.needsUpdate = true;
  m.normalMap = on.normal;
  m.map = on.map;
  m.roughnessMap = m.metalnessMap = on.orm;
  m.envMap = around;
  m.normalScale.setScalar(on.normalScale);
  m.transparent = transparent;
  m.alphaMap = smudged;
  m.opacity = smudged ? 1 : 1 - l.translucency;
  // brushed: the highlight stretches across the grooves (straight ones along x: turned a quarter; rings: outward, the
  // straight ones beside them set in the shader)
  if (physical) Object.assign(physical, { anisotropy: on.stretch ?? 0, anisotropyMap: outward, anisotropyRotation: on.rings ? 0 : Math.PI / 2 });
  facesApart(m, (physical && on.rings?.normal) || null, on.sides);
}

/** A geometry's bounding sphere, worked out when first asked for. */
export const sphereOf = (g: THREE.BufferGeometry) => g.boundingSphere ?? (g.computeBoundingSphere(), g.boundingSphere!);

/**
 * The light a glowing look gives off from the middle of a body (`radius`: of its bounding sphere), the same in the 3D
 * view and in renders: a faint glow up to many times the sun's light at its own size away, fading with distance
 * (1 / distance), gone at its reach: `reach` mm per unit of its light (a 5 mm LED at strength 0.05: about 60 mm).
 * `k` scales the light.
 */
export function glowLight(l: Look, radius: number, light = new THREE.PointLight(), k = 2, reach = 40) {
  const power = (200 ** l.glowStrength - 1) * radius;
  light.color.set(l.glow);
  light.intensity = k * power;
  light.distance = reach * power;
  light.decay = 1;
  return light;
}

/**
 * The look for the path tracer (its own for renders if it has one): light really passes through and bends. A glowing
 * one casts no shadow, so its `glowLight` from inside gets out. `part`: the faces looking along Z (brushed: rings) or
 * the others (a surface's sides' colour), see `renderMesh`. The path tracer has no anisotropy: brushing shows by its grooves alone, so there it is shinier along
 * them (down to `groove` of its roughness) and its grooves deeper (up to `deeper`): the light spreads across them only.
 */
export function renderMaterial(look: Look, geometry?: THREE.BufferGeometry, part?: 'top' | 'side', [groove, deeper] = [0.3, 2.5]) {
  const l = look.render ?? look;
  const on = layers(l, geometry);
  const brushed = anisotropic(l) ? strengthOf(l) : 0;
  const m = new THREE.MeshPhysicalMaterial({
    color: on.color,
    roughness: on.roughness * (1 - brushed * (1 - groove)),
    metalness: on.metalness,
    emissive: l.glow,
    emissiveIntensity: l.glowStrength * 20,
    transmission: l.translucency,
    ior: 1.5,
    map: part === 'side' && on.sides ? on.sides.map : on.map,
    // the rings: their dents, not the straight grooves' roughness bands
    roughnessMap: part === 'top' && on.rings ? null : on.orm,
    metalnessMap: part === 'top' && on.rings ? null : on.orm,
    normalMap: part === 'top' && on.rings ? on.rings.normal : on.normal,
    normalScale: new THREE.Vector2().setScalar(on.normalScale * (brushed ? deeper : 1)),
  });
  return Object.assign(m, { castShadow: !(l.glowStrength > 0) }); // read by the path tracer
}

/** A body's mesh for the path tracer; brushed radial or a surface with sides: its faces looking along Z apart from the others (see `facesApart`). */
export function renderMesh(geometry: THREE.BufferGeometry, look: Look) {
  const axis = geometry.attributes.surfaceAxis;
  const on = (look.render ?? look).surface;
  if ((on?.brushed !== 'radial' && !on?.sides) || !axis || !geometry.index) return new THREE.Mesh(geometry, renderMaterial(look, geometry));
  const index = geometry.index.array;
  const [sides, tops]: number[][] = [[], []];
  for (let t = 0; t < index.length; t += 3) (axis.getX(index[t]) > 1.5 ? tops : sides).push(index[t], index[t + 1], index[t + 2]);
  const part = (list: number[]) => {
    const g = new THREE.BufferGeometry();
    for (const [name, attr] of Object.entries(geometry.attributes)) g.setAttribute(name, attr);
    return g.setIndex(list);
  };
  const mesh = new THREE.Mesh(part(sides), renderMaterial(look, geometry, 'side'));
  mesh.add(new THREE.Mesh(part(tops), renderMaterial(look, geometry, 'top')));
  return mesh;
}
