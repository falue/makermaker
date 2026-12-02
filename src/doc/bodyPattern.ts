import { Matrix4, Vector3 } from 'three';
import { copiesOf, takenOf, withOwnTools } from './copies';
import { contents, listedAfter, ownersOf, within } from './groups';
import { jointsWithout } from './joints';
import { placementIn, placesOf } from './origins';
import { paramLookup, resolve, type Resolved } from './resolve';
import type { BodyPattern, Doc } from './types';

/** Each copy's move in the world (the originals left out). */
export function bodyPatternMoves(p: Resolved<BodyPattern>): Matrix4[] {
  const mid = new Vector3(...p.mid);
  const out: Matrix4[] = [];
  if (p.mode === 'around') {
    const [at, dir] = [new Vector3(...p.at), new Vector3(...p.dir).normalize()];
    const count = Math.max(1, Math.round(p.count));
    const step = Math.abs(p.angle) >= 360 ? p.angle / count : p.angle / Math.max(1, count - 1);
    for (let k = 1; k < count; k++) {
      const turn = new Matrix4().makeTranslation(at).multiply(new Matrix4().makeRotationAxis(dir, (k * step * Math.PI) / 180)).multiply(new Matrix4().makeTranslation(at.clone().negate()));
      // not turned: only moved where their middle goes
      out.push(p.turn ? turn : new Matrix4().makeTranslation(mid.clone().applyMatrix4(turn).sub(mid)));
    }
    return out;
  }
  const n = p.pcs.map((k) => Math.max(1, Math.abs(Math.round(k))));
  const steps = [0, 1, 2].map((k) => (Math.round(p.pcs[k]) < 0 ? -1 : 1) * (p.overall ? (p.gap[k] - p.size[k]) / Math.max(1, n[k] - 1) : p.size[k] + p.gap[k]));
  let index = 0;
  for (let z = 0; z < n[2]; z++)
    for (let y = 0; y < n[1]; y++)
      for (let x = 0; x < n[0]; x++) {
        if (!index++) continue;
        const spin = new Matrix4().makeTranslation(mid).multiply(new Matrix4().makeRotationZ(((index - 1) * p.turn * Math.PI) / 180)).multiply(new Matrix4().makeTranslation(mid.clone().negate()));
        out.push(new Matrix4().makeTranslation(x * steps[0], y * steps[1], z * steps[2]).multiply(spin));
      }
  return out;
}

/** `doc` without objects `ids` (a group with all it holds), their tool bodies and joints. */
function without(doc: Doc, ids: string[]): Doc {
  const groups = new Set(ids.filter((id) => doc.groups.some((g) => g.id === id)).flatMap((id) => [...within(doc, id)]));
  const gone = new Set([...contents(doc, ids), ...groups]);
  for (const [tool, owner] of ownersOf(doc)) if (gone.has(owner)) gone.add(tool);
  return { ...doc, bodies: doc.bodies.filter((b) => !gone.has(b.id)), sketches: doc.sketches.filter((s) => !gone.has(s.id)), groups: doc.groups.filter((g) => !gone.has(g.id)), joints: jointsWithout(doc.joints, gone) };
}

/** `doc` with one more copy of `of` (named on in their series), and its pairs [original, copy]; placed where they are. */
function copyOnce(doc: Doc, of: string[], linked: boolean) {
  const taken = takenOf(doc, of);
  const c = copiesOf(doc, taken.bodies, taken.sketches, null, linked, taken.groups);
  const next = listedAfter(withOwnTools({ ...doc, bodies: [...doc.bodies, ...c.bodies], sketches: [...doc.sketches, ...c.sketches], groups: [...doc.groups, ...c.groups] }, c.bodies.map((b) => b.id)), c.pairs);
  return { doc: next, pairs: c.pairs };
}

/** `doc` with the copies of `pairs` placed by `moves` (copy k: its originals moved by `moves[k]`), their tool bodies along. */
function placed(doc: Doc, copies: [string, string][][], moves: Matrix4[]): Doc {
  const { own, world } = placesOf(doc);
  const owners = ownersOf(doc);
  const to = new Map<string, Matrix4>(); // a body's world placement wanted
  copies.forEach((pairs, k) =>
    pairs.forEach(([o, c]) => {
      const from = world.get(o);
      if (from && doc.bodies.some((b) => b.id === c)) to.set(c, moves[k].clone().multiply(from));
    }),
  );
  // a copy's tool bodies move as it moves
  for (const [tool, owner] of owners) {
    const [a, b, t] = [to.get(owner), world.get(owner), world.get(tool)];
    if (a && b && t && !to.has(tool)) to.set(tool, a.clone().multiply(b.clone().invert()).multiply(t));
  }
  const lookup = paramLookup(doc.params);
  let changed = false;
  const bodies = doc.bodies.map((b) => {
    const [want, now, mine] = [to.get(b.id), world.get(b.id), own.get(b.id)];
    if (!want || !now || !mine) return b;
    // where it is already (its own values kept): as it is
    const r = resolve({ position: b.position, rotation: b.rotation }, lookup, '', new Map());
    const parent = now.clone().multiply(mine.clone().invert());
    const next = placementIn(parent, want, doc.units);
    const same = resolve(next, lookup, '', new Map());
    const close = (u: number, v: number, wrap = false) => Math.abs(wrap ? ((((u - v) % 360) + 540) % 360) - 180 : u - v) < 1e-4;
    if (r.position.every((v, i) => close(v, same.position[i])) && (['rx', 'ry', 'rz'] as const).every((k) => close(r.rotation[k], same.rotation[k], true))) return b;
    changed = true;
    return { ...b, ...next };
  });
  return changed ? { ...doc, bodies } : doc;
}

/**
 * `doc` with its body patterns' copies as their values ask for now (unchanged: `doc` itself): copies added (copies of
 * the originals as they are now) or the last ones dropped, all placed where their originals are, moved by the pattern.
 * A copy deleted stays gone; a pattern with no original or no copy left goes; one whose values do not resolve waits.
 */
export function patternedBodies(doc: Doc): Doc {
  if (!doc.bodyPatterns?.length) return doc;
  const lookup = paramLookup(doc.params);
  let next = doc;
  const has = (id: string) => next.bodies.some((b) => b.id === id) || next.groups.some((g) => g.id === id);
  const patterns: BodyPattern[] = [];
  for (const was of doc.bodyPatterns) {
    const of = was.of.filter(has);
    if (!of.length) continue;
    const errors = new Map<string, string>();
    const how = resolve(was, lookup, '', errors);
    if (errors.size) {
      if (was.copies.some((c) => c.some(([, id]) => has(id)))) patterns.push(was);
      continue;
    }
    const moves = bodyPatternMoves(how);
    let copies = was.copies.slice(0, moves.length);
    const tops = (c: [string, string][]) => c.filter(([o]) => was.of.includes(o)).map(([, id]) => id);
    if (was.copies.length > moves.length) next = without(next, was.copies.slice(moves.length).flatMap(tops));
    while (copies.length < moves.length) {
      const made = copyOnce(next, of, was.linked);
      [next, copies] = [made.doc, [...copies, made.pairs]];
    }
    if (!copies.some((c) => c.some(([, id]) => has(id)))) continue;
    next = placed(next, copies, moves);
    patterns.push(copies.length === was.copies.length && copies.every((c, k) => c === was.copies[k]) ? was : { ...was, copies });
  }
  if (next === doc && patterns.length === doc.bodyPatterns.length && patterns.every((p, i) => p === doc.bodyPatterns![i])) return doc;
  const { bodyPatterns: _p, ...rest } = next;
  return { ...rest, ...(patterns.length ? { bodyPatterns: patterns } : {}) };
}

/** A changed document's body patterns made anew (see `patternedBodies`), where what they copy, place or count from changed. */
export function followBodyPatterns(next: Doc, prev: Doc): Doc {
  if (!next.bodyPatterns?.length) return next;
  const same = next.params === prev.params && next.units === prev.units && next.bodies === prev.bodies && next.groups === prev.groups && next.joints === prev.joints && next.bodyPatterns === prev.bodyPatterns;
  return same ? next : patternedBodies(wholeMoved(next, prev));
}

/**
 * `next` with the patterns that moved as a whole since `prev` moved along (their axis and middle): the original and its
 * copies moved alike (together, by their group or a joint), or copies joined into it (its tool bodies: part of it) did
 * not move on their own. An original moved alone keeps them (its copies go round the axis where it is).
 */
function wholeMoved(next: Doc, prev: Doc): Doc {
  const [was, now] = [placesOf(prev).world, placesOf(next).world];
  const owners = ownersOf(next);
  /** Whether body `id` is joined into one of `of` (a tool body of it, or of one of its tool bodies). */
  const partOf = (id: string, of: string[]) => {
    for (let o = owners.get(id), seen = new Set<string>(); o && !seen.has(o); seen.add(o), o = owners.get(o)) if (of.includes(o)) return true;
    return false;
  };
  const alike = (a: Matrix4, b: Matrix4) => a.elements.every((v, i) => Math.abs(v - b.elements[i]) < 1e-6);
  let changed = false;
  const bodyPatterns = next.bodyPatterns!.map((p) => {
    const o = p.of.find((id) => was.has(id) && now.has(id));
    if (!o) return p;
    const by = now.get(o)!.clone().multiply(was.get(o)!.clone().invert());
    if (alike(by, new Matrix4())) return p;
    const copies = p.copies.flatMap((c) => c.filter(([id]) => p.of.includes(id)).map(([, id]) => id));
    const along = (c: string) => was.has(c) && now.has(c) && (alike(now.get(c)!, by.clone().multiply(was.get(c)!)) || (partOf(c, p.of) && alike(now.get(c)!, was.get(c)!)));
    if (!copies.every(along)) return p;
    changed = true;
    const point = (v: [number, number, number]) => new Vector3(...v).applyMatrix4(by).toArray();
    return { ...p, mid: point(p.mid), ...(p.mode === 'around' ? { at: point(p.at), dir: new Vector3(...p.dir).transformDirection(by).toArray() } : {}) };
  });
  return changed ? { ...next, bodyPatterns } : next;
}
