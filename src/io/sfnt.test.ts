import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { fontMetrics } from './sfnt';

/** A TrueType font that comes with the packages: Monaco's icons (letters in the private use area). */
const ICONS_TTF = new Uint8Array(readFileSync('node_modules/monaco-editor/esm/vs/base/browser/ui/codicons/codicon/codicon.ttf'));

it("reads a font's em, its letters' glyphs (none: 0) and their advances", () => {
  const m = fontMetrics(ICONS_TTF);
  expect(m.em).toBe(300);
  expect([0xea60, 0xea61, 0xea62].map(m.glyph)).toEqual([643, 295, 174]);
  expect(m.advance(643)).toBe(300);
  expect(m.glyph(65)).toBe(0); // no A
});
