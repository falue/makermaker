import type { BuildFeature } from './build';

/** Steps' texts, once per step (linked copies share their source's steps). */
const known = new WeakMap<BuildFeature, string>();
/** A step as text (its STEP file's text left out, a boolean's other body's steps in). */
export const keyOf = (f: BuildFeature): string => {
  let key = known.get(f);
  if (key === undefined) {
    // a STEP file's text left out (megabytes; it never changes); a boolean's or finger joint's other body's steps each once too
    const { features, ...rest } = f as BuildFeature & { features?: BuildFeature[] };
    key = JSON.stringify(f.type === 'step' ? { ...f, data: undefined } : rest) + (features ? `[${stepsKey(features)}]` : '');
    known.set(f, key);
  }
  return key;
};

/** A body's steps as text, to compare. */
export const stepsKey = (features: BuildFeature[]) => features.map(keyOf).join('\n');

const texts = new WeakMap<BuildFeature[], string[]>();
/**
 * A body's steps as texts with its steps' ids written as their place (`#0`, `#1` …): steps alike but for their ids (a
 * body's pieces and copies) read alike. A STEP file's step keeps its id: its text is left out, its id tells it apart.
 */
export function stepTexts(features: BuildFeature[]): string[] {
  let out = texts.get(features);
  if (!out) {
    const place = new Map(features.flatMap((f, i) => (f.type === 'step' ? [] : [[`"${f.id}"`, `"#${i}"`]])));
    const ids = new RegExp([...place.keys()].map((id) => id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|'), 'g');
    out = place.size ? features.map((f) => keyOf(f).replace(ids, (id) => place.get(id)!)) : features.map(keyOf);
    texts.set(features, out);
  }
  return out;
}

/** How many first steps two bodies share (see `stepTexts`). */
export function sharedSteps(a: BuildFeature[], b: BuildFeature[]) {
  const [x, y] = [stepTexts(a), stepTexts(b)];
  let n = 0;
  while (n < x.length && n < y.length && x[n] === y[n]) n++;
  return n;
}
