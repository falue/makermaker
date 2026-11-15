type P2 = [number, number];

/** A picture's own size (px; an SVG's from its width and height, else its viewBox; none: 300 × 150, as browsers take it). */
export async function pictureSize(src: string): Promise<P2> {
  if (src.startsWith('data:image/svg')) {
    const text = src.includes(';base64,') ? atob(src.slice(src.indexOf(',') + 1)) : decodeURIComponent(src.slice(src.indexOf(',') + 1));
    const svg = new DOMParser().parseFromString(text, 'image/svg+xml').documentElement;
    const [w, h] = ['width', 'height'].map((k) => parseFloat(svg.getAttribute(k) ?? ''));
    if (w > 0 && h > 0) return [w, h];
    const box = (svg.getAttribute('viewBox') ?? '').split(/[\s,]+/).map(Number);
    if (box.length === 4 && box[2] > 0 && box[3] > 0) return [box[2], box[3]];
  }
  const img = new Image();
  img.src = src;
  await img.decode();
  return [img.naturalWidth || 300, img.naturalHeight || 150];
}

/** Picture `src` (a data URL: SVG, PNG or JPG) on a canvas at most `max` px on its longer side (an SVG drawn at that size, sharp). */
export async function rasterOf(src: string, max = 2048): Promise<HTMLCanvasElement> {
  const [w, h] = await pictureSize(src);
  const img = new Image();
  img.src = src;
  await img.decode();
  const k = src.startsWith('data:image/svg') ? max / Math.max(w, h) : Math.min(1, max / Math.max(w, h));
  const canvas = Object.assign(document.createElement('canvas'), { width: Math.max(1, Math.round(w * k)), height: Math.max(1, Math.round(h * k)) });
  canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas;
}

/** A picture's pixels as PDF takes them: its colours (RGB) and, where some are see-through, its alpha apart. */
export type Pixels = { w: number; h: number; rgb: Uint8Array; alpha: Uint8Array | null };

/** Picture `src`'s pixels (see `rasterOf`). */
export async function pixelsOf(src: string, max = 2048): Promise<Pixels> {
  const canvas = await rasterOf(src, max);
  const { data } = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height);
  const n = canvas.width * canvas.height;
  const [rgb, alpha] = [new Uint8Array(n * 3), new Uint8Array(n)];
  let clear = false;
  for (let i = 0; i < n; i++) {
    rgb.set(data.subarray(4 * i, 4 * i + 3), 3 * i);
    alpha[i] = data[4 * i + 3];
    clear ||= alpha[i] < 255;
  }
  return { w: canvas.width, h: canvas.height, rgb, alpha: clear ? alpha : null };
}
