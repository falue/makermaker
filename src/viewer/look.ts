import * as THREE from 'three';
import type { Look } from '../doc/materials';

/** The bump pattern repeats every this many mm (bodies carry it, at any zoom the same size). */
const TILE = 24;

let pattern: THREE.DataTexture | null = null;

/** In-place FFT of `n` complex values (`re`, `im`) `stride` apart from `at`, turning by the table (`cos`, `sin` of 2πk/n, signed). */
function fft(re: Float64Array, im: Float64Array, n: number, at: number, stride: number, cos: Float64Array, sin: Float64Array) {
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i >= j) continue;
    const a = at + i * stride;
    const b = at + j * stride;
    let t = re[a];
    re[a] = re[b];
    re[b] = t;
    t = im[a];
    im[a] = im[b];
    im[b] = t;
  }
  for (let len = 2; len <= n; len <<= 1) {
    const step = n / len;
    for (let i = 0; i < n; i += len)
      for (let k = 0; k < len / 2; k++) {
        const c = cos[k * step];
        const s = sin[k * step];
        const a = at + (i + k) * stride;
        const b = a + (len / 2) * stride;
        const x = re[b] * c - im[b] * s;
        const y = re[b] * s + im[b] * c;
        re[b] = re[a] - x;
        im[b] = im[a] - y;
        re[a] += x;
        im[a] += y;
      }
  }
}

/** An `n` × `n` grid mirrored on its diagonal, in place. */
function transpose(a: Float64Array, n: number) {
  for (let y = 0; y < n; y++)
    for (let x = y + 1; x < n; x++) {
      const t = a[x + y * n];
      a[x + y * n] = a[y + x * n];
      a[y + x * n] = t;
    }
}

/** A 2D FFT of an `n` × `n` grid: rows, then columns as rows of it mirrored (memory read in order); `sign` -1 forward, 1 inverse (unscaled). */
function fft2(re: Float64Array, im: Float64Array, n: number, sign: number) {
  const cos = Float64Array.from({ length: n / 2 }, (_, k) => Math.cos((2 * Math.PI * k) / n));
  const sin = Float64Array.from({ length: n / 2 }, (_, k) => sign * Math.sin((2 * Math.PI * k) / n));
  for (let pass = 0; pass < 2; pass++) {
    for (let y = 0; y < n; y++) fft(re, im, n, y * n, 1, cos, sin);
    transpose(re, n);
    transpose(im, n);
  }
}

/**
 * A seamless normal map of a rough surface, made once, shared by all bumpy materials. Real ground and blasted surfaces
 * are fractal: their heights' spectrum falls as f^-2(H+1). White noise is shaped to that in frequency space, between
 * waves of TILE / 4 mm and about 0.25 mm, and its slopes taken there exactly (times i·2πf): periodic by construction.
 */
function bumpMap() {
  if (pattern) return pattern;
  const [n, H, low, high] = [512, 0.7, 4, 96]; // px; roughness exponent; waves per tile where it starts and fades
  let seed = 7;
  const random = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);
  const re = new Float64Array(n * n);
  for (let i = 0; i < n * n; i++) re[i] = random() - 0.5;
  const im = new Float64Array(n * n);
  fft2(re, im, n, -1);
  // both slopes in one inverse: i·kx·h + i·(i·ky·h), each real, the first lands in re, the second in im
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const kx = x <= n / 2 ? x : x - n;
      const ky = y <= n / 2 ? y : y - n;
      const f2 = kx * kx + ky * ky;
      // (f² / (f² + low²))² · f^-(H+1) · e^-(f / high)²
      const a = x === n / 2 || y === n / 2 || f2 === 0 ? 0 : (f2 / (f2 + low * low)) ** 2 * Math.exp(-0.5 * (H + 1) * Math.log(f2) - f2 / (high * high));
      const i = x + y * n;
      const hr = re[i] * a;
      const hi = im[i] * a;
      re[i] = -kx * hi - ky * hr;
      im[i] = kx * hr - ky * hi;
    }
  fft2(re, im, n, 1);
  let sum = 0;
  for (let i = 0; i < n * n; i++) sum += re[i] * re[i] + im[i] * im[i];
  const k = 0.5 / Math.sqrt(sum / (n * n)); // slopes 0.5 on average (before the bump strength)
  const data = new Uint8Array(n * n * 4);
  for (let i = 0; i < n * n; i++) {
    const x = -re[i] * k;
    const y = -im[i] * k;
    const l = 127.5 / Math.sqrt(x * x + y * y + 1);
    data[i * 4] = 127.5 + x * l;
    data[i * 4 + 1] = 127.5 + y * l;
    data[i * 4 + 2] = 127.5 + l;
    data[i * 4 + 3] = 255;
  }
  pattern = new THREE.DataTexture(data, n, n);
  Object.assign(pattern, { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, anisotropy: 4, needsUpdate: true });
  return pattern;
}

/** Where a surface lies on a body (body coordinates): its middle (none: the middle of its box) and its turn. */
export type SurfaceFrame = { at?: THREE.Vector3; turn: THREE.Quaternion };

/**
 * Gives a body's mesh texture coordinates in mm / TILE, laid in `frame` (none: the middle of its box, unturned): each
 * triangle projected along its own normal's main axis in it (one corner shared by triangles looking along different
 * axes is doubled, so no triangle smears across two projections; `userData.weld`: each corner's original, for what
 * finds neighbours by corners; `surfaceAxis`: that axis; `userData.surfaceSpan`: twice its farthest reach from the
 * frame's middle). Laid in another frame, it starts again from the mesh as it was built: its first corners (the copies
 * come after them) and its triangles led back to them by `weld`.
 */
export function boxUv(geometry: THREE.BufferGeometry, frame?: SurfaceFrame) {
  const key = frame ? `${frame.at?.toArray() ?? 'mid'} ${frame.turn.toArray()}` : 'mid';
  if (geometry.attributes.uv && geometry.userData.uvKey === key) return;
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
  // which axis each corner's triangle looks along (brushed rings on the ones along the frame's z, see `ringsOnTop`)
  geometry.setAttribute('surfaceAxis', new THREE.BufferAttribute(Float32Array.from(axisOf, (a) => (a < 0 ? 2 : a)), 1));
}

const strength = (bump: number) => bump * 1.5;

/** Whether a look needs a mesh's texture coordinates (`boxUv`). */
export const needsUv = (l: Look) => l.bump > 0 || !!l.image || !!l.surface;

/** How much of a look's surface shows (0 to 1). */
const strengthOf = (l: Look) => (l.surface ? (l.surfaceStrength ?? 1) : 0);

/** Whether a look's highlights stretch across a direction (brushed): it needs three's physical material for that. */
export const anisotropic = (l: Look) => (l.surface === 'brushed' || l.surface === 'brushed-radial') && strengthOf(l) > 0;

/** The photo scans (ambientCG, CC0; see surfaces/README.md), by file name. */
const SCANS = import.meta.glob<string>('./surfaces/*.{jpg,webp}', { query: '?url', import: 'default', eager: true });

/** A repeating surface's size (mm) on a body: a scan's patches and stains, the brushing's grooves. */
const SURFACE_MM = { 'old-brass': 150, 'old-steel': 150, 'mill-scale': 150, 'birch-plywood': 500, mdf: 300, slate: 400, concrete: 600, splotches: 300, dirt: 80, brushed: 30 };

/** The surfaces from photo scans. */
type Scanned = 'old-brass' | 'old-steel' | 'mill-scale' | 'birch-plywood' | 'mdf' | 'slate' | 'concrete' | 'splotches' | 'dirt';
const scanned = (s?: string): s is Scanned => !!s && s in SURFACE_MM && s !== 'brushed';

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

/** A canvas texture repeating every `mm` (none: laid over a body); `colour`: its values are colours (sRGB). */
function canvasTexture(canvas: HTMLCanvasElement, colour: boolean, mm?: number) {
  const t = new THREE.CanvasTexture(canvas);
  const wrap = mm ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  Object.assign(t, { wrapS: wrap, wrapT: wrap, anisotropy: 8, colorSpace: colour ? THREE.SRGBColorSpace : THREE.NoColorSpace });
  if (mm) t.repeat.setScalar(TILE / mm);
  return t;
}

/** `picture` (drawn once it has loaded) laid `strength` strong over a canvas of `under` (a CSS colour): each value blended from the one to the other. */
function over(under: string, picture: CanvasImageSource & { complete?: boolean; naturalWidth?: number }, strength: number, size: number, colour: boolean, mm?: number) {
  const canvas = Object.assign(document.createElement('canvas'), { width: size, height: size });
  const g = canvas.getContext('2d')!;
  const t = canvasTexture(canvas, colour, mm);
  const draw = () => {
    g.globalAlpha = 1;
    g.fillStyle = under;
    g.fillRect(0, 0, size, size);
    g.globalAlpha = strength;
    if (picture.complete !== false && picture.naturalWidth !== 0) g.drawImage(picture, 0, 0, size, size);
    t.needsUpdate = true;
  };
  draw();
  if (picture instanceof HTMLImageElement && !picture.complete) picture.addEventListener('load', () => (draw(), pictureLoaded.forEach((f) => f())), { once: true });
  return t;
}

const scanImages = new Map<string, HTMLImageElement>();
/** A scan's picture, loaded once. */
function scanImage(file: string) {
  let img = scanImages.get(file);
  if (!img) scanImages.set(file, (img = Object.assign(new Image(), { src: SCANS[`./surfaces/${file}`] })));
  return img;
}

const scanNormals = new Map<string, THREE.Texture>();
/** A scan's dents, repeating; the view draws again once they have loaded. */
function scanNormal(name: Scanned) {
  let t = scanNormals.get(name);
  if (!t) {
    t = new THREE.TextureLoader().load(SCANS[`./surfaces/${name}-normal.webp`], () => pictureLoaded.forEach((f) => f()));
    Object.assign(t, { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy: 8 });
    t.repeat.setScalar(TILE / SURFACE_MM[name]);
    scanNormals.set(name, t);
  }
  return t;
}

/** A measuring grid, `strength` strong over white (its colour multiplies it): thick lines every 10 cm (imperial: foot), thin ones every 1 cm (inch), repeating. */
function gridMap(kind: 'grid-metric' | 'grid-imperial', strength: number) {
  return keptBlend(`${kind} ${strength}`, () => {
    const { major, minor } = kind === 'grid-metric' ? { major: 100, minor: 10 } : { major: 304.8, minor: 25.4 };
    const size = 2048;
    const canvas = Object.assign(document.createElement('canvas'), { width: size, height: size });
    const g = canvas.getContext('2d')!;
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, size, size);
    g.globalAlpha = strength;
    const cells = Math.round(major / minor);
    g.fillStyle = '#9aa0a8';
    for (let i = 0; i < cells; i++) {
      const at = (i / cells) * size;
      g.fillRect(at, 0, 2, size);
      g.fillRect(0, at, size, 2);
    }
    g.fillStyle = '#1c1c1e';
    g.fillRect(0, 0, 10, size);
    g.fillRect(0, 0, size, 10);
    return canvasTexture(canvas, true, major); // texture coordinates count in TILE mm
  });
}

/** A data texture of `n` × `n` RGBA bytes (not colour: values), repeating every `mm` (none: laid over a body). */
function valueTexture(data: Uint8Array, n: number, mm?: number) {
  const t = new THREE.DataTexture(data, n, n);
  const wrap = mm ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  Object.assign(t, { wrapS: wrap, wrapT: wrap, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, anisotropy: 8, needsUpdate: true });
  if (mm) t.repeat.setScalar(TILE / mm);
  return t;
}

/** A height field's normals (central differences; `wrap`: repeating, else held at the edges), slopes `k` times its steps. */
function normalsOf(h: Float32Array, n: number, k: number, wrap: boolean) {
  const at = (x: number, y: number) => h[(wrap ? (x + n) % n : Math.min(n - 1, Math.max(0, x))) + (wrap ? (y + n) % n : Math.min(n - 1, Math.max(0, y))) * n];
  const data = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const i = x + y * n;
      const sx = -(at(x + 1, y) - at(x - 1, y)) * 0.5 * k;
      const sy = -(at(x, y + 1) - at(x, y - 1)) * 0.5 * k;
      const l = 127.5 / Math.sqrt(sx * sx + sy * sy + 1);
      data.set([127.5 + sx * l, 127.5 + sy * l, 127.5 + l, 255], i * 4);
    }
  return data;
}

/** A seeded random number generator (the same surface every time). */
const seeded = (seed: number) => () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);

/** `n` values, smooth over about `period` steps, repeating: random knots joined by smoothstep. */
function smoothNoise(random: () => number, n: number, period: number) {
  const knots = Array.from({ length: Math.max(1, Math.round(n / period)) }, () => random() - 0.5);
  return Float32Array.from({ length: n }, (_, i) => {
    const t = (i / n) * knots.length;
    const [k, f] = [Math.floor(t), t - Math.floor(t)];
    const s = f * f * (3 - 2 * f);
    return knots[k % knots.length] * (1 - s) + knots[(k + 1) % knots.length] * s;
  });
}

/** How steep brushing's grooves are, per step of their heights (deeper: more of them catch the light). */
const BRUSH_SLOPE = 0.55;

let grooves: { normal: THREE.Texture; shine: HTMLCanvasElement } | null = null;
/**
 * Brushing along x, repeating, made once: fine grooves row by row, their depth wavering along the stroke, wider bands,
 * deep scratches fading in and out (`normal`); the bands shine a little differently (`shine`: roughness green, a
 * factor round 1).
 */
function straightGrooves() {
  if (grooves) return grooves;
  const n = 1024;
  const random = seeded(11);
  const fine = Float32Array.from({ length: n }, () => random() - 0.5);
  const phase = Float32Array.from({ length: n }, () => random());
  const bands = smoothNoise(random, n, 24);
  const h = new Float32Array(n * n);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) h[x + y * n] = fine[y] * (0.75 + 0.25 * Math.sin(2 * Math.PI * ((3 * x) / n + phase[y]))) + 1.5 * bands[y];
  for (let s = 0; s < 90; s++) {
    const [y, from, length, depth] = [Math.floor(random() * n), random() * n, n * (0.2 + random() * 0.6), 1.5 + 3 * random()];
    for (let i = 0; i < length; i++) h[Math.floor(from + i) % n + y * n] -= depth * Math.sin((Math.PI * i) / length);
  }
  const shine = Object.assign(document.createElement('canvas'), { width: n, height: n });
  const pixels = new ImageData(n, n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) pixels.data.set([255, 255 * (0.85 + 0.3 * bands[y]), 255, 255], (x + y * n) * 4);
  shine.getContext('2d')!.putImageData(pixels, 0, 0);
  return (grooves = { normal: valueTexture(normalsOf(h, n, BRUSH_SLOPE, true), n, SURFACE_MM.brushed), shine });
}

let ringMaps: { normal: THREE.Texture; outward: THREE.Texture } | null = null;
/**
 * Brushing in rings around the middle, made once, laid over a body (see `rings`): fine rings, their depth wavering
 * around, wider bands (`normal`); its highlights stretch outward (`outward`: the direction, none at the very middle).
 */
function ringGrooves() {
  if (ringMaps) return ringMaps;
  const n = 1024;
  const random = seeded(23);
  const fine = Float32Array.from({ length: n }, () => random() - 0.5);
  const phase = Float32Array.from({ length: n }, () => random() * 2 * Math.PI);
  const bands = smoothNoise(random, n, 20);
  const h = new Float32Array(n * n);
  const dirs = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const [dx, dy] = [x + 0.5 - n / 2, y + 0.5 - n / 2];
      const r = Math.hypot(dx, dy);
      const ring = Math.min(n - 1, Math.floor(r));
      h[x + y * n] = fine[ring] * (0.75 + 0.25 * Math.sin(3 * Math.atan2(dy, dx) + phase[ring])) + 1.5 * bands[ring];
      dirs.set([127.5 + (127.5 * dx) / r, 127.5 + (127.5 * dy) / r, 255 * Math.min(1, r / 16), 255], (x + y * n) * 4);
    }
  return (ringMaps = { normal: valueTexture(normalsOf(h, n, BRUSH_SLOPE, false), n), outward: valueTexture(dirs, n) });
}

const laidRings = new Map<string, { normal: THREE.Texture; outward: THREE.Texture }>();
/** The rings laid over a body `span` mm big, their middle at its middle (see `boxUv`): copies kept per size. */
function rings(span = 100) {
  const key = span.toFixed(1);
  let laid = laidRings.get(key);
  if (!laid) {
    const fit = (t: THREE.Texture) => Object.assign(t.clone(), { offset: new THREE.Vector2(0.5, 0.5), repeat: new THREE.Vector2(TILE / span, TILE / span) });
    const { normal, outward } = ringGrooves();
    laidRings.set(key, (laid = { normal: fit(normal), outward: fit(outward) }));
  }
  return laid;
}

/** How big a body is for a surface laid over it: twice its farthest reach from the surface's middle (see `boxUv`), mm. */
const spanOf = (geometry?: THREE.BufferGeometry) => geometry?.userData.surfaceSpan as number | undefined;

/**
 * What a look's surface lays on (none: its plain values): colour (`map`), roughness green and metalness blue (`orm`),
 * dents (`normal`, `normalScale`), the values they go with; brushed: the strength its highlights stretch (radial: the rings too).
 * Each blended `strength` strong over the look's own: a scan from the look's colour, roughness and metalness to its
 * own (splotches and dirt: from white, over its colour), brushing's shine from 1 (no change) to its bands, a grid from white to
 * its lines; the dents `strength` deep.
 */
function layers(l: Look, geometry?: THREE.BufferGeometry) {
  const s = Math.round(strengthOf(l) * 100) / 100;
  const hex = (v: number) => Math.round(v * 255);
  if (scanned(l.surface)) {
    const name = l.surface;
    const base = `rgb(255, ${hex(l.roughness)}, ${hex(l.metalness)})`;
    // splotches and dirt darken its own colour where they are (from white); the others are a colour of their own
    const smudges = name === 'splotches' || name === 'dirt';
    return {
      color: smudges ? l.color : '#ffffff',
      roughness: 1,
      metalness: 1,
      map: keptBlend(`${name} colour ${smudges ? '' : l.color} ${s}`, () => over(smudges ? '#ffffff' : l.color, scanImage(`${name}-color.jpg`), s, 1024, true, SURFACE_MM[name])),
      orm: keptBlend(`${name} orm ${base} ${s}`, () => over(base, scanImage(`${name}-orm.jpg`), s, 1024, false, SURFACE_MM[name])),
      normal: scanNormal(name),
      normalScale: s,
    };
  }
  if (l.surface === 'brushed' || l.surface === 'brushed-radial') {
    const { normal, shine } = straightGrooves();
    const laid = l.surface === 'brushed-radial' ? rings(spanOf(geometry)) : undefined;
    return { color: l.color, roughness: l.roughness, metalness: l.metalness, map: l.image ? pictureMap(l.image) : null, orm: keptBlend(`brushed shine ${s}`, () => over('#ffffff', shine, s, 1024, false, SURFACE_MM.brushed)), normal, normalScale: s, rings: laid, stretch: 0.8 * s };
  }
  const grid = l.surface === 'grid-metric' || l.surface === 'grid-imperial' ? gridMap(l.surface, s) : null;
  return { color: l.color, roughness: l.roughness, metalness: l.metalness, map: grid ?? (l.image ? pictureMap(l.image) : null), orm: null, normal: l.bump > 0 ? bumpMap() : null, normalScale: strength(l.bump) };
}

/**
 * Brushed in the 3D view: rings on the faces looking along Z (`surfaceAxis` 2, see `boxUv`; the rings' normals in
 * `ringNormal`, laid as the outward directions are), straight grooves elsewhere, their highlights stretching across
 * them; `on`: none of this, three's own shader again.
 */
function ringsOnTop(m: THREE.MeshPhysicalMaterial, ringNormal: { value: THREE.Texture | null }, on: boolean) {
  const was = m.userData.rings === true;
  m.userData.rings = on;
  if (!on) {
    if (was) Object.assign(m, { onBeforeCompile: THREE.Material.prototype.onBeforeCompile, customProgramCacheKey: THREE.Material.prototype.customProgramCacheKey, needsUpdate: true });
    return;
  }
  m.userData.ringNormal = ringNormal;
  if (was) return;
  m.onBeforeCompile = (shader) => {
    shader.uniforms.ringNormalMap = m.userData.ringNormal;
    shader.vertexShader = `attribute float surfaceAxis;\nvarying float vSurfaceAxis;\n${shader.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\n\tvSurfaceAxis = surfaceAxis;')}`;
    shader.fragmentShader = `varying float vSurfaceAxis;\nuniform sampler2D ringNormalMap;\n${shader.fragmentShader
      .replace('#include <normal_fragment_maps>', THREE.ShaderChunk.normal_fragment_maps.replaceAll('texture2D( normalMap, vNormalMapUv )', '( vSurfaceAxis > 1.5 ? texture2D( ringNormalMap, vAnisotropyMapUv ) : texture2D( normalMap, vNormalMapUv ) )'))
      .replace('#include <lights_physical_fragment>', THREE.ShaderChunk.lights_physical_fragment.replace('texture2D( anisotropyMap, vAnisotropyMapUv ).rgb', '( vSurfaceAxis > 1.5 ? texture2D( anisotropyMap, vAnisotropyMapUv ).rgb : vec3( 0.5, 1.0, 1.0 ) )'))}`;
  };
  m.customProgramCacheKey = () => 'rings on top';
  m.needsUpdate = true;
}

const pictures = new Map<string, THREE.Texture>();
/** Called when a picture has loaded (the view draws again). */
export const pictureLoaded = new Set<() => void>();

/** A material's picture (a data URL) as a repeating texture, loaded once. */
function pictureMap(url: string) {
  let t = pictures.get(url);
  if (!t) {
    t = new THREE.TextureLoader().load(url, () => pictureLoaded.forEach((f) => f()));
    Object.assign(t, { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, colorSpace: THREE.SRGBColorSpace, anisotropy: 4 });
    pictures.set(url, t);
  }
  return t;
}

/**
 * Dresses a body's material in the 3D view; see-through there is plain opacity. `around`: what a reflecting one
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
  const physical = m instanceof THREE.MeshPhysicalMaterial ? m : null;
  const outward = physical && on.rings ? on.rings.outward : null;
  if (m.normalMap !== on.normal || m.map !== on.map || m.roughnessMap !== on.orm || m.transparent !== transparent || m.envMap !== around || (physical && physical.anisotropyMap !== outward)) m.needsUpdate = true;
  m.normalMap = on.normal;
  m.map = on.map;
  m.roughnessMap = m.metalnessMap = on.orm;
  m.envMap = around;
  m.normalScale.setScalar(on.normalScale);
  m.transparent = transparent;
  m.opacity = 1 - l.translucency;
  if (!physical) return;
  // brushed: the highlight stretches across the grooves (straight ones along x: turned a quarter; rings: outward, the
  // straight ones beside them set in the shader)
  Object.assign(physical, { anisotropy: on.stretch ?? 0, anisotropyMap: outward, anisotropyRotation: on.rings ? 0 : Math.PI / 2 });
  ringsOnTop(physical, { value: on.rings?.normal ?? null }, !!on.rings);
}

/** A geometry's bounding sphere, worked out when first asked for. */
export const sphereOf = (g: THREE.BufferGeometry) => g.boundingSphere ?? (g.computeBoundingSphere(), g.boundingSphere!);

/**
 * The light a glowing look gives off from the middle of a body (`radius`: of its bounding sphere), the same in the 3D
 * view and in renders: a faint glow up to many times the sun's light at its own size away, fading with distance
 * (1 / distance), gone at its reach. `k` scales it all.
 */
export function glowLight(l: Look, radius: number, light = new THREE.PointLight(), k = 2) {
  light.color.set(l.glow);
  light.intensity = k * (200 ** l.glowStrength - 1) * radius;
  light.distance = l.glowReach ?? 0;
  light.decay = 1;
  return light;
}

/**
 * The look for the path tracer (its own for renders if it has one): light really passes through and bends. A glowing
 * one casts no shadow, so its `glowLight` from inside gets out. `ringed`: brushed faces looking along Z (see
 * `renderMesh`). The path tracer has no anisotropy: brushing shows by its grooves alone, so there it is shinier along
 * them (down to `groove` of its roughness) and its grooves deeper (up to `deeper`): the light spreads across them only.
 */
export function renderMaterial(look: Look, geometry?: THREE.BufferGeometry, ringed = false, [groove, deeper] = [0.3, 2.5]) {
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
    map: on.map,
    roughnessMap: on.orm,
    metalnessMap: on.orm,
    normalMap: ringed && on.rings ? on.rings.normal : on.normal,
    normalScale: new THREE.Vector2().setScalar(on.normalScale * (brushed ? deeper : 1)),
  });
  return Object.assign(m, { castShadow: !(l.glowStrength > 0) }); // read by the path tracer
}

/** A body's mesh for the path tracer; brushed radial: its faces looking along Z apart, with the rings (see `ringsOnTop`). */
export function renderMesh(geometry: THREE.BufferGeometry, look: Look) {
  const mesh = new THREE.Mesh(geometry, renderMaterial(look, geometry));
  const axis = geometry.attributes.surfaceAxis;
  if ((look.render ?? look).surface !== 'brushed-radial' || !axis || !geometry.index) return mesh;
  const index = geometry.index.array;
  const [sides, tops]: number[][] = [[], []];
  for (let t = 0; t < index.length; t += 3) (axis.getX(index[t]) > 1.5 ? tops : sides).push(index[t], index[t + 1], index[t + 2]);
  const part = (list: number[]) => {
    const g = new THREE.BufferGeometry();
    for (const [name, attr] of Object.entries(geometry.attributes)) g.setAttribute(name, attr);
    return g.setIndex(list);
  };
  mesh.geometry = part(sides);
  mesh.add(new THREE.Mesh(part(tops), renderMaterial(look, geometry, true)));
  return mesh;
}
