// Bakes the surfaces made in code (src/viewer/surfaces): fine bumps, brushing (grooves and their shine, rings and the
// direction their highlights stretch), measuring grids. Run from the repo: node --experimental-strip-types scripts/bake-surfaces.ts
// (needs ImageMagick's magick).
import { execFileSync } from 'node:child_process';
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
function bumpMap() {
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
  return data;
}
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

/**
 * Brushing along x, repeating, made once: fine grooves row by row, their depth wavering along the stroke, wider bands,
 * deep scratches fading in and out (`normal`); the bands shine a little differently (`shine`: roughness green, a
 * factor round 1).
 */
function straightGrooves() {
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
  const shine = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) shine.set([255, Math.min(255, Math.round(255 * (0.85 + 0.3 * bands[y]))), 255, 255], (x + y * n) * 4);
  return { normal: normalsOf(h, n, BRUSH_SLOPE, true), shine };
}

/**
 * Brushing in rings around the middle, made once, laid over a body (see `rings`): fine rings, their depth wavering
 * around, wider bands (`normal`); its highlights stretch outward (`outward`: the direction, none at the very middle).
 */
function ringGrooves() {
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
  return { normal: normalsOf(h, n, BRUSH_SLOPE, false), outward: dirs };
}

/** A grid picture: white, thin lines every 1/`cells` of it, a thick one on two edges. */
function grid(size: number, cells: number) {
  const d = new Uint8Array(size * size * 4).fill(255);
  const rect = (x0: number, y0: number, w: number, h: number, c: number[]) => {
    for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) d.set(c, (x + y * size) * 4);
  };
  for (let i = 0; i < cells; i++) {
    const at = Math.round((i / cells) * size);
    rect(at, 0, 1, size, [0x9a, 0xa0, 0xa8]);
    rect(0, at, size, 1, [0x9a, 0xa0, 0xa8]);
  }
  rect(0, 0, 5, size, [0x1c, 0x1c, 0x1e]);
  rect(0, 0, size, 5, [0x1c, 0x1c, 0x1e]);
  return d;
}

/**
 * `n` × `n` RGBA bytes as a lossless picture (alpha left out); `flip`: their rows bottom up (made as v runs), the
 * picture's top down, as a picture's rows are read.
 */
const out = (file: string, data: Uint8Array, n: number, flip = true) => execFileSync('magick', ['-size', `${n}x${n}`, '-depth', '8', 'rgba:-', '-alpha', 'off', ...(flip ? ['-flip'] : []), '-define', 'webp:lossless=true', '-define', 'png:compression-level=9', `src/viewer/surfaces/${file}`], { input: data });
out('bumps-normal.webp', bumpMap(), 512);
const g = straightGrooves();
out('brushed-normal.webp', g.normal, 1024);
out('brushed-orm.webp', g.shine, 1024);
const r = ringGrooves();
out('rings-normal.webp', r.normal, 1024);
out('rings-outward.webp', r.outward, 1024);
out('grid-metric-color.png', grid(1024, 10), 1024, false);
out('grid-imperial-color.png', grid(1024, 12), 1024, false);
