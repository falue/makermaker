/**
 * What a TrueType or OpenType font file (one font, not a collection) tells about its letters: its em, each letter's
 * glyph (0: it has none; from its Unicode cmap, format 4 or 12) and each glyph's advance (in em units).
 */
export function fontMetrics(data: Uint8Array): { em: number; glyph(cp: number): number; advance(gid: number): number } {
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  const tag = (at: number) => String.fromCharCode(...data.subarray(at, at + 4));
  const tables = new Map(Array.from({ length: view.getUint16(4) }, (_, k) => [tag(12 + 16 * k), view.getUint32(20 + 16 * k)] as const));
  const at = (name: string) => {
    const off = tables.get(name);
    if (off === undefined) throw new Error(`font without a ${name} table`);
    return off;
  };
  const em = view.getUint16(at('head') + 18);
  const metrics = view.getUint16(at('hhea') + 34);
  const hmtx = at('hmtx');
  const advance = (gid: number) => view.getUint16(hmtx + 4 * Math.min(gid, metrics - 1));
  // the Unicode subtable: full range (3, 10 or 0, 4 / 6) before the basic plane (3, 1 or 0, any)
  const cmap = at('cmap');
  const subtables = Array.from({ length: view.getUint16(cmap + 2) }, (_, k) => ({ platform: view.getUint16(cmap + 4 + 8 * k), encoding: view.getUint16(cmap + 6 + 8 * k), off: cmap + view.getUint32(cmap + 8 + 8 * k) }));
  const rank = ({ platform, encoding, off }: (typeof subtables)[number]) => {
    const format = view.getUint16(off);
    if (format === 12 && ((platform === 3 && encoding === 10) || platform === 0)) return 2;
    if (format === 4 && ((platform === 3 && encoding === 1) || platform === 0)) return 1;
    return 0;
  };
  const best = subtables.filter(rank).sort((a, b) => rank(b) - rank(a))[0];
  if (!best) throw new Error('font without a Unicode cmap');
  const o = best.off;
  if (view.getUint16(o) === 12) {
    const groups = Array.from({ length: view.getUint32(o + 12) }, (_, k) => [view.getUint32(o + 16 + 12 * k), view.getUint32(o + 20 + 12 * k), view.getUint32(o + 24 + 12 * k)]);
    const glyph = (cp: number) => {
      const g = groups.find(([s, e]) => cp >= s && cp <= e);
      return g ? g[2] + cp - g[0] : 0;
    };
    return { em, advance, glyph };
  }
  const segs = view.getUint16(o + 6) / 2;
  const [ends, starts, deltas, ranges] = [o + 14, o + 16 + 2 * segs, o + 16 + 4 * segs, o + 16 + 6 * segs];
  const glyph = (cp: number) => {
    if (cp > 0xffff) return 0;
    for (let k = 0; k < segs; k++) {
      if (cp > view.getUint16(ends + 2 * k)) continue;
      const start = view.getUint16(starts + 2 * k);
      if (cp < start) return 0;
      const [delta, range] = [view.getUint16(deltas + 2 * k), view.getUint16(ranges + 2 * k)];
      if (!range) return (cp + delta) & 0xffff;
      const g = view.getUint16(ranges + 2 * k + range + 2 * (cp - start));
      return g ? (g + delta) & 0xffff : 0;
    }
    return 0;
  };
  return { em, advance, glyph };
}
