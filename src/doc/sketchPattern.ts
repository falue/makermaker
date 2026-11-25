import { moved, rotated } from '../viewer/shapes';
import { fmt, UNITS, type Lookup } from './expr';
import { bounds, centre, mapPoints, type DrawnProfile } from './profiles';
import { paramLookup, resolve, type Resolved } from './resolve';
import { newId } from './sample';
import type { Doc, Profile, Sketch, SketchPattern, Unit } from './types';

type UV = [number, number];
/** A move in the plane: (x, y) to (a x + c y + e, b x + d y + f), as [a, b, c, d, e, f]. */
export type Move = [number, number, number, number, number, number];

const apply = (m: Move, [x, y]: UV): UV => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
const shift = (x: number, y: number): Move => [1, 0, 0, 1, x, y];
/** `m`, then `n`. */
const then = (m: Move, n: Move): Move => [n[0] * m[0] + n[2] * m[1], n[1] * m[0] + n[3] * m[1], n[0] * m[2] + n[2] * m[3], n[1] * m[2] + n[3] * m[3], ...apply(n, [m[4], m[5]])];
function turnAround([x, y]: UV, deg: number): Move {
  const [c, s] = [Math.cos((deg * Math.PI) / 180), Math.sin((deg * Math.PI) / 180)];
  return [c, s, -s, c, x - c * x + s * y, y - s * x - c * y];
}

/** Each copy's move (the originals left out), for originals within `box` ([x0, y0, x1, y1]). */
export function patternMoves(p: Resolved<SketchPattern>, box: [number, number, number, number]): Move[] {
  const mid: UV = [(box[0] + box[2]) / 2, (box[1] + box[3]) / 2];
  const out: Move[] = [];
  if (p.mode === 'around') {
    const count = Math.max(1, Math.round(p.count));
    const step = Math.abs(p.angle) >= 360 ? p.angle / count : p.angle / Math.max(1, count - 1);
    for (let k = 1; k < count; k++) {
      const turn = turnAround(p.at, k * step);
      // not turned: only moved where their middle goes
      const to = apply(turn, mid);
      out.push(p.turn ? turn : shift(to[0] - mid[0], to[1] - mid[1]));
    }
    return out;
  }
  const size = [box[2] - box[0], box[3] - box[1]];
  const n = p.pcs.map((k) => Math.max(1, Math.abs(Math.round(k))));
  const steps = [0, 1].map((k) => (Math.round(p.pcs[k]) < 0 ? -1 : 1) * (p.overall ? (p.gap[k] - size[k]) / Math.max(1, n[k] - 1) : size[k] + p.gap[k]));
  let index = 0;
  for (let y = 0; y < n[1]; y++)
    for (let x = 0; x < n[0]; x++) if (index++) out.push(then(turnAround(mid, (index - 1) * p.turn), shift(x * steps[0], y * steps[1])));
  return out;
}

/** A shape moved by `m`: a line's points, else its centre, turned with it. */
export function movedShape(p: DrawnProfile, m: Move): DrawnProfile {
  if (p.kind === 'line') return mapPoints(p, (q) => apply(m, q));
  const [c, to] = [centre(p), apply(m, centre(p))];
  return moved(rotated(p, (Math.atan2(m[1], m[0]) * 180) / Math.PI), to[0] - c[0], to[1] - c[1]);
}

/** Copy `copy` made anew from original `q` (`r`: it resolved) moved by `m`: its own id and sub-group kept, its place as plain numbers, no side formulas (it follows the original's). */
function copied(q: Profile, r: DrawnProfile, m: Move, copy: Profile, units: Unit): Profile {
  const s = movedShape(r, m);
  const { group: _g, ...rest } = q;
  const out: Record<string, unknown> = { ...rest, id: copy.id, ...(copy.group ? { group: copy.group } : {}) };
  delete out.sizes;
  const round = (v: UV): UV => [+v[0].toFixed(6), +v[1].toFixed(6)];
  if ('pts' in s) Object.assign(out, { pts: s.pts.map(round), ...(s.curves ? { curves: s.curves.map((c) => (!c ? null : 'c1' in c ? { c1: round(c.c1), c2: round(c.c2) } : { mid: round(c.mid) })) } : {}) });
  else Object.assign(out, { x: { e: fmt(s.x / UNITS[units]), u: units }, y: { e: fmt(s.y / UNITS[units]), u: units } });
  if ('rot' in s) out.rot = { e: fmt(s.rot), u: units };
  return out as Profile;
}

/**
 * The sketch with its patterns' copies made anew from their originals (unchanged ones stay the same objects), as many
 * as their values ask for now: copies added (new ids) or dropped. A copy deleted stays gone; a pattern with no original
 * or no copy left goes; one whose originals or values do not resolve waits.
 */
export function patterned(s: Sketch, lookup: Lookup, units: Unit): Sketch {
  if (!s.patterns?.length) return s;
  const byId = new Map(s.shapes.map((q) => [q.id, q]));
  const fresh = new Map<string, Profile>();
  const gone = new Set<string>();
  const patterns: SketchPattern[] = [];
  // in the order made: a pattern of copies sees them made anew
  for (const was of s.patterns) {
    const originals = was.of.map((id) => byId.get(id));
    if (!originals.some(Boolean)) continue;
    const errors = new Map<string, string>();
    const how = resolve(was, lookup, '', errors);
    const resolved = originals.map((q) => q && (resolve(q, lookup, '', errors) as DrawnProfile));
    if (errors.size) {
      if (was.copies.some((c) => c.some((id) => byId.has(id)))) patterns.push(was);
      continue;
    }
    const box = resolved.reduce<[number, number, number, number]>((b, r) => {
      if (!r) return b;
      const [x0, y0, x1, y1] = bounds(r);
      return [Math.min(b[0], x0), Math.min(b[1], y0), Math.max(b[2], x1), Math.max(b[3], y1)];
    }, [Infinity, Infinity, -Infinity, -Infinity]);
    const moves = patternMoves(how, box);
    // a copy more: new shapes (placed below); one fewer: its shapes go
    const copies = moves.length === was.copies.length ? was.copies : moves.map((_, k) => was.copies[k] ?? was.of.map(() => newId()));
    for (const id of was.copies.slice(moves.length).flat()) gone.add(id), byId.delete(id);
    copies.slice(was.copies.length).forEach((c) => c.forEach((id, n) => originals[n] && byId.set(id, { ...structuredClone(originals[n]), id })));
    if (!copies.some((c) => c.some((id) => byId.has(id)))) continue;
    patterns.push(copies === was.copies ? was : { ...was, copies });
    moves.forEach((m, k) =>
      copies[k].forEach((id, n) => {
        const [copy, q, r] = [byId.get(id), originals[n], resolved[n]];
        if (!copy || !q || !r) return;
        const made = copied(q, r, m, copy, units);
        if (JSON.stringify(made) === JSON.stringify(copy)) return;
        fresh.set(id, made);
        byId.set(id, made);
      }),
    );
  }
  const kept = new Set(s.shapes.map((q) => q.id));
  const added = [...byId.values()].filter((q) => !kept.has(q.id));
  if (!fresh.size && !gone.size && !added.length && patterns.every((p, i) => p === s.patterns![i]) && patterns.length === s.patterns.length) return s;
  const { patterns: _p, ...rest } = s;
  return { ...rest, shapes: [...s.shapes.filter((q) => !gone.has(q.id)).map((q) => fresh.get(q.id) ?? q), ...added.map((q) => fresh.get(q.id) ?? q)], ...(patterns.length ? { patterns } : {}) };
}

/** A changed document's sketch patterns made anew (see `patterned`), where their sketch or the parameters changed. */
export function followPatterns(next: Doc, prev: Doc): Doc {
  const all = next.params !== prev.params || next.units !== prev.units;
  if (next.sketches === prev.sketches && !all) return next;
  const lookup = paramLookup(next.params);
  const sketches = next.sketches.map((s) => (s.patterns && (all || !prev.sketches.includes(s)) ? patterned(s, lookup, next.units) : s));
  return sketches.some((s, i) => s !== next.sketches[i]) ? { ...next, sketches } : next;
}
