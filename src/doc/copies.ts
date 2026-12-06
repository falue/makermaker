import { Matrix4, Vector3 } from 'three';
import { contents, ownersOf, within } from './groups';
import { placementIn, placesOf, turnOf } from './origins';
import { paramLookup, resolve } from './resolve';
import { newId } from './sample';
import type { Body, Doc, Feature, Group, Sketch } from './types';

/**
 * The `i`th name of a series starting at `name`: a last number or single letter (after a space, or all of it) counts on,
 * zeros kept (Leg 09, Leg 10), letters as columns (Z, AA); any other name stays.
 */
export function inSeries(name: string, i: number) {
  const m = /(?:^|\s)(\d+|[A-Za-z])$/.exec(name);
  if (!m || !i) return name;
  const head = name.slice(0, -m[1].length);
  if (/\d/.test(m[1])) return head + String(Number(m[1]) + i).padStart(m[1].length, '0');
  const a = m[1] <= 'Z' ? 65 : 97;
  let s = '';
  for (let n = m[1].charCodeAt(0) - a + i + 1; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(a + ((n - 1) % 26)) + s;
  return head + s;
}

/**
 * Copies of bodies and sketches with new ids throughout, named with `suffix` (null: the next free name of their series
 * among what shares their group: Screw 1 → Screw 2, Bracket → Bracket 2); a copied body extruded from a copied
 * sketch is linked to that copy (its shapes and areas too). `linked`: the bodies are linked copies (sharing their
 * source's steps, keeping only their own); else a linked body's copy gets all its steps. `groups`: whole groups copied
 * too (with all their groups below; their bodies and sketches must be among those given), their contents keeping
 * their names, the topmost ones named as the bodies are.
 */
export function copiesOf(doc: Doc, bodies: Body[], sketches: Sketch[], suffix: string | null, linked = false, groups: Group[] = []) {
  const taken = new Map<string | null, Set<string>>(); // names per group, the copies' too
  const free = (name: string, group: string | null) => {
    if (suffix !== null) return name + suffix;
    const names = taken.get(group) ?? taken.set(group, new Set([...doc.bodies, ...doc.sketches].filter((o) => o.group === group).map((o) => o.name).concat(doc.groups.filter((g) => g.parent === group).map((g) => g.name)))).get(group)!;
    const first = inSeries(name, 1) === name ? `${name} 1` : name;
    let i = 1;
    while (names.has(inSeries(first, i))) i++;
    names.add(inSeries(first, i));
    return inSeries(first, i);
  };
  const shared = (b: Body) => doc.bodies.find((s) => s.id === b.link)?.features ?? [];
  bodies = bodies.map((b) => (linked ? { ...b, link: b.link ?? b.id, features: b.link ? b.features : [] } : { ...b, link: null, features: [...shared(b), ...b.features] }));
  const ids = new Map<string, string>(); // old id → new, for bodies, their features, sketches, their shapes and sub-groups
  const fresh = (id: string) => ids.get(id) ?? ids.set(id, newId()).get(id)!;
  const renamed = (id: string) => ids.get(id) ?? id;
  for (const p of bodies) [p.id, ...p.features.map((f) => f.id)].forEach(fresh);
  const inCopy = new Set(groups.map((g) => g.id));
  groups.forEach((g) => fresh(g.id));
  /** Its name and group as a copy: inside a copied group as it was, else named after it. */
  const placed = (name: string, group: string | null): { name: string; group: string | null } => (group && inCopy.has(group) ? { name, group: ids.get(group)! } : { name: free(name, group), group });
  const groupCopies = groups.map((g): Group => {
    const { name, group } = placed(g.name, g.parent);
    return { ...structuredClone(g), id: ids.get(g.id)!, name, parent: group };
  });
  const sketchCopies = sketches.map((s): Sketch => ({
    ...structuredClone(s),
    id: fresh(s.id),
    ...placed(s.name, s.group),
    plane: 'body' in s.plane ? { ...s.plane, body: renamed(s.plane.body), feature: renamed(s.plane.feature) } : s.plane, // on a copied body's face: on the copy's
    groups: s.groups.map((g) => ({ ...g, id: fresh(g.id), parent: g.parent && fresh(g.parent) })),
    shapes: s.shapes.map((q) => ({ ...structuredClone(q), id: fresh(q.id), group: q.group && fresh(q.group) })),
    ...(s.patterns ? { patterns: s.patterns.map((p) => ({ ...structuredClone(p), id: fresh(p.id), of: p.of.map(renamed), copies: p.copies.map((c) => c.map(renamed)) })) } : {}),
  }));
  const bodyCopies = bodies.map((p): Body => ({
    ...structuredClone(p),
    id: renamed(p.id),
    ...placed(p.name, p.group),
    features: p.features.map((f): Feature => {
      const c = { ...structuredClone(f), id: renamed(f.id) };
      if (c.type === 'boolean') return { ...c, body: renamed(c.body) };
      if (c.type === 'split' && c.cutter.kind === 'shape') return { ...c, cutter: { ...c.cutter, sketch: renamed(c.cutter.sketch), shape: renamed(c.cutter.shape) } };
      if (c.type === 'loft') return { ...c, sections: c.sections.map((q) => ({ sketch: renamed(q.sketch), shape: renamed(q.shape), ...(q.lines ? { lines: q.lines.map(renamed) } : {}) })) };
      if (c.type === 'sweep') return { ...c, profile: { sketch: renamed(c.profile.sketch), shape: renamed(c.profile.shape) }, path: { sketch: renamed(c.path.sketch), shape: renamed(c.path.shape) } };
      if (c.type === 'bulge') return c.on.kind === 'sketch' ? { ...c, on: { ...c.on, sketch: renamed(c.on.sketch), shapes: c.on.shapes.map(renamed) } } : c;
      if (c.type !== 'extrude' && c.type !== 'revolve') return c;
      const src = c.source;
      if (src.kind === 'own') return src.plane.kind === 'cap' ? { ...c, source: { ...src, plane: { ...src.plane, feature: renamed(src.plane.feature) } } } : c;
      return { ...c, source: { ...src, sketch: renamed(src.sketch), shapes: src.shapes.map(renamed), areas: src.areas?.map((a) => ({ ...a, in: a.in.map(renamed), out: a.out.map(renamed) })) } };
    }),
  }));
  return { bodies: bodyCopies, sketches: sketchCopies, groups: groupCopies, pairs: [...bodies, ...groups].map((p): [string, string] => [p.id, ids.get(p.id)!]) };
}

/** Copies as they are selected: whole groups, and what is not in one of them. */
export function topCopies({ bodies, sketches, groups }: { bodies: Body[]; sketches: Sketch[]; groups: Group[] }) {
  const inCopy = new Set(groups.map((g) => g.id));
  return [...groups.map((g) => ({ id: g.id, group: g.parent })), ...bodies, ...sketches].filter((c) => !c.group || !inCopy.has(c.group)).map((c) => c.id);
}

/** What `ids` stand for when copied: their bodies and sketches, a group's (with its groups below) whole. */
export function takenOf(doc: Doc, ids: string[]) {
  const all = new Set(ids.filter((id) => doc.groups.some((g) => g.id === id)).flatMap((id) => [...within(doc, id)]));
  const inside = new Set(contents(doc, ids));
  return { bodies: doc.bodies.filter((b) => inside.has(b.id)), sketches: doc.sketches.filter((s) => inside.has(s.id)), groups: doc.groups.filter((g) => all.has(g.id)) };
}

/**
 * `doc` with the tool bodies that bodies `ids` cut or join with but another body owns (a copy's: its source's) copied
 * for them, sitting by them as the originals sit by their owner, and so on for those tools' own: a copy moved takes
 * its tools along. Linked copies stay as they are (cut as their source is), and so do linked booleans.
 */
export function withOwnTools(doc: Doc, ids: string[]): Doc {
  const owners = ownersOf(doc);
  const places = placesOf(doc).world;
  const lookup = paramLookup(doc.params);
  const bodies = [...doc.bodies];
  const local = new Map<string, Matrix4>(); // the tool copies' placements (in their body's group)
  const localOf = (b: Body) => {
    const [at, r] = [resolve(b.position, lookup, '', new Map()), resolve(b.rotation, lookup, '', new Map())];
    return local.get(b.id) ?? ([...at, r.rx, r.ry, r.rz].every(Number.isFinite) ? new Matrix4().compose(new Vector3(...at), turnOf(r), new Vector3(1, 1, 1)) : null);
  };
  const todo = [...ids];
  for (let id = todo.shift(); id; id = todo.shift()) {
    const i = bodies.findIndex((b) => b.id === id);
    const b = bodies[i];
    const at = b && !b.link ? localOf(b) : null;
    if (!at) continue;
    const features = b.features.map((f) => {
      const owner = f.type === 'boolean' && !f.linked ? owners.get(f.body) : undefined;
      const src = owner && owner !== b.id ? doc.bodies.find((x) => x.id === (f as { body: string }).body) : undefined;
      const [by, place] = [owner && places.get(owner), src && places.get(src.id)];
      if (!src || !by || !place) return f;
      const m = at.clone().multiply(by.clone().invert().multiply(place));
      const [copy] = copiesOf(doc, [src], [], '').bodies;
      bodies.push({ ...copy, group: b.group, folded: true, ...placementIn(new Matrix4(), m, doc.units) });
      local.set(copy.id, m);
      todo.push(copy.id);
      return { ...f, body: copy.id };
    });
    bodies[i] = { ...b, features };
  }
  return { ...doc, bodies };
}
