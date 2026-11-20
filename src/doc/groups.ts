import type { Body as DocBody, Doc, Feature } from './types';

/** The sketch a feature takes its shapes from (an extrusion's or revolve's), if any. */
export const sourceSketch = (f: Feature) => ((f.type === 'extrude' || f.type === 'revolve') && f.source.kind === 'sketch' ? f.source.sketch : null);

/** The sketches a feature takes shapes from. */
export function sketchesUsed(f: Feature): string[] {
  if (f.type === 'loft') return f.sections.map((s) => s.sketch);
  if (f.type === 'sweep') return [f.profile.sketch, f.path.sketch];
  if (f.type === 'bulge') return f.on.kind === 'sketch' ? [f.on.sketch] : [];
  if (f.type === 'split') return f.cutter.kind === 'shape' ? [f.cutter.sketch] : [];
  const s = sourceSketch(f);
  return s ? [s] : [];
}

/**
 * Bodies whose solid changes with sketch `sketch`: those taking shapes from it, and on from them those drawn on their
 * faces, cut or joined by them, finger jointed with them or linked copies of them.
 */
export function builtFrom(doc: Doc, sketch: string): Set<string> {
  const out = new Set(doc.bodies.filter((b) => b.features.some((f) => sketchesUsed(f).includes(sketch))).map((b) => b.id));
  const onOut = (id: string) => {
    const p = doc.sketches.find((s) => s.id === id)?.plane;
    return !!p && (p.kind === 'cap' || p.kind === 'side') && out.has(p.body);
  };
  for (let grew = true; grew; ) {
    grew = false;
    for (const b of doc.bodies) {
      if (out.has(b.id)) continue;
      const by = (b.link && out.has(b.link)) || b.features.some((f) => ((f.type === 'boolean' || f.type === 'fingers') && out.has(f.body)) || sketchesUsed(f).some(onOut));
      const partner = doc.bodies.some((o) => out.has(o.id) && o.features.some((f) => f.type === 'fingers' && f.body === b.id));
      if (by || partner) out.add(b.id), (grew = true);
    }
  }
  return out;
}

/** A row of the object list; `open`: a group shown unfolded (true) or folded (false). */
/** `open`: a group unfolded, a body's tool bodies shown; `copies`: a body's linked copies shown (undefined: none to fold). */
export type Row = { id: string; kind: 'group' | 'body'; depth: number; open?: boolean; copies?: boolean };

/**
 * Groups that are linked copies of another group (a pattern's): each of their bodies but tool bodies a linked copy of
 * one in that group, all of its bodies so copied, and both beside each other (one parent); by the source group.
 */
export function groupCopiesOf(doc: Doc): Map<string, string[]> {
  const tools = new Set(ownersOf(doc).keys());
  const bodiesIn = (g: string) => doc.bodies.filter((b) => b.group === g && !tools.has(b.id));
  const out = new Map<string, string[]>();
  for (const g of doc.groups) {
    const mine = bodiesIn(g.id);
    const sources = new Set(mine.map((b) => doc.bodies.find((s) => s.id === b.link)?.group));
    const [from] = sources;
    const source = sources.size === 1 && from && from !== g.id ? doc.groups.find((x) => x.id === from) : undefined;
    if (!mine.length || !mine.every((b) => b.link) || !source || source.parent !== g.parent || bodiesIn(source.id).length !== mine.length) continue;
    out.set(source.id, [...(out.get(source.id) ?? []), g.id]);
  }
  return out;
}

/** The group an object is in, if that group exists (else none: the object shows at the top level). */
export const parentOf = (doc: Doc, group: string | null) => (group && doc.groups.some((g) => g.id === group) ? group : null);

/** Sketches that belong to a body: those it extrudes or revolves, and those lying on its faces. */
export const sketchesOf = (doc: Doc, body: string) => doc.sketches.filter((s) => ownerOf(doc, s.id) === body);

/** The body a sketch belongs to: the first that extrudes or revolves it, else the one whose face it lies on. */
export function ownerOf(doc: Doc, sketch: string): string | null {
  const user = doc.bodies.find((b) => b.features.some((f) => sourceSketch(f) === sketch));
  const p = doc.sketches.find((s) => s.id === sketch)?.plane;
  const on = p && (p.kind === 'cap' || p.kind === 'side') && doc.bodies.some((b) => b.id === p.body) ? p.body : null;
  return user?.id ?? on;
}

/** The body a sketch moves along with: the first that extrudes or revolves it, unless the sketch lies on that body's own face. */
export function carrierOf(doc: Doc, sketch: string): string | null {
  const user = doc.bodies.find((b) => b.features.some((f) => sourceSketch(f) === sketch));
  const p = doc.sketches.find((s) => s.id === sketch)?.plane;
  return user && p && !((p.kind === 'cap' || p.kind === 'side') && p.body === user.id) ? user.id : null;
}

/** Whether body `tool` is extruded from a sketch lying on a face of body `on`. */
export function onFaceOf(doc: Doc, tool: string, on: string): boolean {
  const planes = doc.bodies.find((b) => b.id === tool)?.features.flatMap((f) => (sourceSketch(f) ?? [])).map((id) => doc.sketches.find((s) => s.id === id)?.plane);
  return !!planes?.some((p) => (p?.kind === 'cap' || p?.kind === 'side') && p.body === on);
}

/** Whose a sketch is, in words: the body extruded from it, the body it lies on, or none (a free sketch). */
export function whose(doc: Doc, sketch: string): string {
  const id = ownerOf(doc, sketch);
  const owner = doc.bodies.find((b) => b.id === id);
  if (!owner) return 'A free sketch: it belongs to no object (nothing is extruded from it, it lies on no face)';
  const extruded = owner.features.some((f) => sourceSketch(f) === sketch);
  return extruded ? `Belongs to ${owner.name}, which is extruded from it` : `Belongs to ${owner.name}: it lies on its face`;
}

/** The object list in order (sketches have their own list): per level its groups, each followed by its contents unless folded, then its bodies. */
/** Where a group or body sits among its siblings in the object list: its `order`, else groups first, then bodies, each as listed. */
export function rank(doc: Doc, id: string): number {
  const g = doc.groups.findIndex((x) => x.id === id);
  if (g >= 0) return doc.groups[g].order ?? g - 1e6;
  const b = doc.bodies.findIndex((x) => x.id === id);
  return doc.bodies[b]?.order ?? b;
}

/**
 * `doc` with each new body of `made` ([body it came from, new body]) listed right after the body it came from (after
 * the ones made of it before), when both are in the same group; that level numbered anew.
 */
export function listedAfter(doc: Doc, made: [string, string][]): Doc {
  const groupOf = (id: string) => {
    const b = doc.bodies.find((x) => x.id === id);
    return b ? b.group : doc.groups.find((g) => g.id === id)?.parent;
  };
  const mine = made.filter(([from, to]) => groupOf(from) !== undefined && groupOf(from) === groupOf(to));
  const order = new Map<string, number>();
  for (const parent of new Set(mine.map(([from]) => groupOf(from)!))) {
    const fresh = new Set(mine.map(([, to]) => to));
    const level = [...doc.groups.filter((g) => g.parent === parent && !fresh.has(g.id)), ...doc.bodies.filter((b) => b.group === parent && !fresh.has(b.id))].map((o) => o.id).sort((a, b) => rank(doc, a) - rank(doc, b));
    level.flatMap((id) => [id, ...mine.filter(([from]) => from === id).map(([, to]) => to)]).forEach((id, k) => order.set(id, k));
  }
  const numbered = <T extends { id: string; order?: number }>(list: T[]) => list.map((o) => (order.has(o.id) ? { ...o, order: order.get(o.id) } : o));
  return order.size ? { ...doc, bodies: numbered(doc.bodies), groups: numbered(doc.groups) } : doc;
}

export function tree(doc: Doc, folded: Set<string>): Row[] {
  const out: Row[] = [];
  const byId = new Map(doc.bodies.map((b) => [b.id, b]));
  // tool bodies listed under their body, but for those dragged elsewhere
  const owner = new Map([...ownersOf(doc)].filter(([tool, o]) => !byId.get(o)?.features.some((f) => f.type === 'boolean' && f.body === tool && f.free)));
  // a linked copy in its source's group sits under the source
  const under = (b: DocBody) => !!b.link && byId.get(b.link)?.group === b.group;
  const [toolsOf, copiesOf] = [new Map<string, DocBody[]>(), new Map<string, DocBody[]>()];
  const add = (m: Map<string, DocBody[]>, k: string, b: DocBody) => m.set(k, [...(m.get(k) ?? []), b]);
  for (const b of doc.bodies) {
    const o = owner.get(b.id);
    if (o) add(toolsOf, o, b);
    else if (b.link && under(b)) add(copiesOf, b.link, b);
  }
  const listed = new Set<string>();
  const push = (r: Row) => (out.push(r), listed.add(r.id));
  // a body, then the tool bodies of its booleans and its linked copies under it, like a group's contents; each starts
  // folded (`folded` holding the body, or `copies:` and the body, means open)
  const body = (id: string, depth: number) => {
    const shownHere = (t: DocBody) => !t.folded && !listed.has(t.id);
    const tools = (toolsOf.get(id) ?? []).filter(shownHere);
    const copies = (copiesOf.get(id) ?? []).filter(shownHere);
    const open = tools.length ? folded.has(id) : undefined;
    const shown = copies.length ? folded.has(`copies:${id}`) : undefined;
    push({ id, kind: 'body', depth, open, copies: shown });
    for (const t of [...(open ? tools : []), ...(shown ? copies : [])]) body(t.id, depth + 1);
  };
  // per level its groups and bodies in their places (see `rank`)
  const groupIds = new Set(doc.groups.map((g) => g.id));
  const parent = (g: string | null) => (g && groupIds.has(g) ? g : null); // as `parentOf`
  const ranks = new Map<string, number>();
  doc.bodies.forEach((b, i) => ranks.set(b.id, b.order ?? i));
  doc.groups.forEach((g, i) => ranks.set(g.id, g.order ?? i - 1e6));
  const level = new Map<string | null, { id: string; group: boolean }[]>();
  // a group's linked copies sit under it (folded away unless `copies:` and the group is in `folded`)
  const groupCopies = groupCopiesOf(doc);
  const isCopy = new Set([...groupCopies.values()].flat());
  for (const g of doc.groups) if (!isCopy.has(g.id)) level.set(parent(g.parent), [...(level.get(parent(g.parent)) ?? []), { id: g.id, group: true }]);
  for (const b of doc.bodies) if (!owner.has(b.id) && !under(b) && !b.folded) level.set(parent(b.group), [...(level.get(parent(b.group)) ?? []), { id: b.id, group: false }]);
  const walk = (at: string | null, depth: number) => {
    for (const { id, group } of (level.get(at) ?? []).sort((a, b) => ranks.get(a.id)! - ranks.get(b.id)! || +b.group - +a.group)) {
      if (!group) {
        body(id, depth);
        continue;
      }
      groupRow(id, depth);
    }
  };
  const groupRow = (id: string, depth: number) => {
    const open = !folded.has(id);
    const copies = groupCopies.get(id);
    const shown = copies ? folded.has(`copies:${id}`) : undefined;
    push({ id, kind: 'group', depth, open, copies: shown });
    if (open) walk(id, depth + 1);
    if (shown) for (const c of copies!) groupRow(c, depth + 1);
  };
  walk(null, 0);
  return out;
}

/** The body each boolean tool body belongs to (the first whose boolean uses it); a linked cut's other body is its own. */
export function ownersOf(doc: Doc) {
  const out = new Map<string, string>();
  for (const b of doc.bodies) for (const f of b.features) if (f.type === 'boolean' && !f.linked && !out.has(f.body)) out.set(f.body, b.id);
  return out;
}

/**
 * `doc` with bodies `gone` about to go: linked copies of them take over the steps (the first one keeps them, the others
 * link to it).
 */
export function unlinkedFrom(doc: Doc, gone: Set<string>): Doc {
  const heir = new Map<string, string>();
  const bodies = doc.bodies.map((b) => {
    if (!b.link || !gone.has(b.link) || gone.has(b.id)) return b;
    const first = heir.get(b.link);
    if (first) return { ...b, link: first };
    heir.set(b.link, b.id);
    const source = doc.bodies.find((s) => s.id === b.link)!;
    return { ...b, link: null, features: [...structuredClone(source.features), ...b.features] };
  });
  return { ...doc, bodies };
}

/** Group `id` and all groups inside it. */
export function within(doc: Doc, id: string): Set<string> {
  const out = new Set([id]);
  for (let grew = true; grew; ) {
    grew = false;
    for (const g of doc.groups)
      if (g.parent && out.has(g.parent) && !out.has(g.id)) {
        out.add(g.id);
        grew = true;
      }
  }
  return out;
}

/** `ids` with every selected group replaced by the bodies and sketches inside it (all the way down). */
export function contents(doc: Doc, ids: string[]): string[] {
  const groups = new Set(ids.filter((id) => doc.groups.some((g) => g.id === id)).flatMap((id) => [...within(doc, id)]));
  const inside = [...doc.bodies, ...doc.sketches].filter((o) => o.group && groups.has(o.group)).map((o) => o.id);
  return [...new Set([...ids.filter((id) => !groups.has(id)), ...inside])];
}

/**
 * `ids` with every group whose rows in the object list (its bodies but tool bodies, its groups) are all in it standing
 * in for them, all the way up, in the place of the first of them.
 */
export function wholeGroups(doc: Doc, ids: string[]): string[] {
  const tools = new Set(ownersOf(doc).keys());
  let out = ids;
  for (let grew = true; grew; ) {
    grew = false;
    const has = new Set(out);
    for (const g of doc.groups) {
      if (has.has(g.id)) continue;
      const kids = [...doc.bodies.filter((b) => !tools.has(b.id) && b.group === g.id), ...doc.groups.filter((x) => x.parent === g.id)].map((o) => o.id);
      if (!kids.length || !kids.every((k) => has.has(k))) continue;
      const at = out.findIndex((id) => kids.includes(id));
      out = [...out.slice(0, at).filter((id) => !kids.includes(id)), g.id, ...out.slice(at).filter((id) => !kids.includes(id))];
      grew = true;
      break;
    }
  }
  return out;
}

/** A boolean's tool body freed: the booleans using it go, and it is a normal body again (shown, no longer folded). */
export const freed = (doc: Doc, tool: string): Doc => ({
  ...doc,
  bodies: doc.bodies.map((b) => {
    if (b.id !== tool) return { ...b, features: b.features.filter((f) => f.type !== 'boolean' || f.body !== tool) };
    const { folded: _, ...free } = b;
    return { ...free, visible: true };
  }),
});

/** Why tool body `id` cannot fold into its body's step (null: it can): what needs it as an object of its own. */
export function whyNotFold(doc: Doc, id: string): string | null {
  const owner = ownersOf(doc).get(id);
  const tool = doc.bodies.find((b) => b.id === id);
  const op = doc.bodies.find((b) => b.id === owner)?.features.find((f) => f.type === 'boolean' && f.body === id);
  if (!tool || !owner || op?.type !== 'boolean') return 'only a tool body of a boolean folds into it';
  if (doc.joints.some((j) => j.parent === id || j.children.includes(id))) return 'it is in a joint';
  if (op.along) return 'it cuts along a joint';
  if (doc.bodies.some((b) => b.link === id)) return 'linked copies follow its steps';
  return null;
}

/** `doc` with tool bodies `ids` folded into their body's boolean step, those that can (see `whyNotFold`). */
export function withToolsFolded(doc: Doc, ids: string[]): Doc {
  return { ...doc, bodies: doc.bodies.map((b) => (ids.includes(b.id) && !whyNotFold(doc, b.id) ? { ...b, folded: true } : b)) };
}
