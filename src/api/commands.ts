import { assignMaterial, changeLook, findMaterial, lookOf, SURFACES } from '../doc/materials';
import { contents, listedAfter, ownersOf, sourceSketch, unlinkedFrom, withToolsFolded } from '../doc/groups';
import { BASE } from '../doc/frames';
import { ballAcross, ballOnFour, ballOnThree, ballsInCorner } from '../viewer/shapes';
import { attach, jointsWithout } from '../doc/joints';
import { Matrix4, Quaternion, Vector3 } from 'three';
import { alignedFrames, alignOrigins, bodyOrigin, originTo, placementOf, placesOf, turnOf } from '../doc/origins';
import { ex, newId, unturned } from '../doc/sample';
import { evalLength, isPlain, UNITS } from '../doc/expr';
import { paramLookup, paramName, resolve } from '../doc/resolve';
import { workFrame } from '../doc/workplane';
import { patternedBodies } from '../doc/bodyPattern';
import { inSeries } from '../doc/copies';
import { patterned } from '../doc/sketchPattern';
import { autoSheet, FIRST_PAGE, PAPERS, titleBlockOf } from '../doc/sheets';
import { scaledShape, type DrawnProfile } from '../doc/profiles';
import type { Body, BodyPattern, CoatFeature, Curve, Doc, Expr, Feature, Group, Material, MaterialLook, Paper, Profile, Sketch, SketchPattern, SketchPlacement, Unit } from '../doc/types';

/**
 * The CAD command API: every modelling command as a pure step from one document to the next, described well enough
 * for scripts and LLM tools to call (names, what each does, its parameters). The app runs them as undo steps (see
 * `cad` in main); `run` here stays free of the view and the kernel. Lengths are millimetres, angles degrees; a value
 * may also be an expression string (`'2*$ply'`).
 */
export type Param = { name: string; type: 'number' | 'boolean' | 'string' | 'id' | 'ids' | 'point2' | 'point3' | 'points2' | 'points3' | 'curves' | 'enum' | 'values'; doc: string; optional?: true; values?: readonly string[] };
export type Args = Record<string, unknown>;
export type Result = { doc: Doc; result?: unknown };
export interface Command {
  doc: string;
  params: Param[];
  run(doc: Doc, args: Args): Result;
}

const len = (v: unknown): Expr => ex(typeof v === 'number' ? +v.toFixed(6) : String(v ?? 0));
const deg = len;
const num = (v: unknown, fallback = 0) => (typeof v === 'number' ? v : v === undefined ? fallback : Number(v));
const xyz = (v: unknown): [number, number, number] => (Array.isArray(v) ? [num(v[0]), num(v[1]), num(v[2])] : [0, 0, 0]);
/** A value given: a number as it is (mm, a count, degrees), an expression kept (its bare numbers in `unit`); left out: `fallback`. */
const given = (v: unknown, fallback: number, unit: Unit = 'mm'): Expr => (v === undefined ? ex(fallback) : typeof v === 'number' ? ex(+v.toFixed(6)) : ex(String(v), unit));
/** `given` for each of `fallback`'s values (`v`: a list of them). */
const givenAll = (v: unknown, fallback: number[], unit?: Unit) => fallback.map((f, k) => given(Array.isArray(v) ? v[k] : undefined, f, unit));
/** Throws when values of command `name` do not resolve (an unknown name …). */
function resolves(name: string, values: object, doc: Doc) {
  const errors = new Map<string, string>();
  resolve(values, paramLookup(doc.params), '', errors);
  if (errors.size) throw new Error(`${name}: ${[...errors].map(([k, m]) => `${k.slice(1)}: ${m}`).join('; ')}`);
}

/** The command's input checked against its parameters: a missing one that is needed, or a wrong type, throws. */
function check(name: string, c: Command, args: Args) {
  for (const p of c.params) {
    const v = args[p.name];
    if (v === undefined) {
      if (!p.optional) throw new Error(`${name}: "${p.name}" is needed (${p.doc})`);
      continue;
    }
    const bad =
      (p.type === 'number' && typeof v !== 'number' && typeof v !== 'string') ||
      (p.type === 'boolean' && typeof v !== 'boolean') ||
      ((p.type === 'string' || p.type === 'id') && typeof v !== 'string') ||
      (p.type === 'ids' && !(Array.isArray(v) && v.every((x) => typeof x === 'string'))) ||
      (p.type === 'enum' && !p.values!.includes(v as string)) ||
      ((p.type === 'point2' || p.type === 'point3') && !(Array.isArray(v) && v.length === (p.type === 'point2' ? 2 : 3))) ||
      (p.type === 'values' && !(v && typeof v === 'object' && !Array.isArray(v)));
    if (bad) throw new Error(`${name}: "${p.name}" should be ${p.type === 'enum' ? `one of ${p.values!.join(', ')}` : `a ${p.type}`}`);
  }
}


const palette = ['#d8c3a0', '#a9c4d8', '#b8cfa1', '#d9a98f', '#c7b3dc', '#e3d48f'];

/** A coat as a body of its own beside body `i`, a skin around it: with its own steps, or `linked`, sharing those of the body and attached to it; the id it got. */
export function coatAsBody(doc: Doc, i: number, coat: CoatFeature, linked = false) {
  const { material: _, ...o } = doc.bodies[i];
  const steps = linked ? (o.link ? o.features : []) : [...(doc.bodies.find((b) => b.id === o.link)?.features ?? []), ...o.features];
  // new ids throughout, also where one step names another
  const own: Feature[] = JSON.parse(steps.reduce((text, f) => text.replaceAll(f.id, newId()), JSON.stringify(steps)));
  const body: Body = { ...structuredClone(o), id: newId(), name: `${o.name} coat`, color: palette.filter((c) => c !== o.color)[doc.bodies.length % 5], link: linked ? (o.link ?? o.id) : null, features: [...own, { ...coat, skin: true }], order: undefined };
  const joints = linked ? [...doc.joints, attach(doc, newId(), o.id, [body.id], [0, 0, 0])] : doc.joints;
  return { doc: listedAfter({ ...doc, bodies: [...doc.bodies, body], joints }, [[o.id, body.id]]), id: body.id };
}

/** A finger joint's fingers for an overlap `long` by `thick`: each about five thicknesses long, rounded up to an odd number so both ends match, 3 at least. */
export function fingersFor(long: number, thick: number) {
  const n = Math.ceil(long / (5 * thick) - 1e-9);
  return Math.max(3, n % 2 ? n : n + 1);
}

/** Fingers for a joint `span` long in a batch whose longest joint (`longest`) has `n`: about as long each, keeping n's odd or even, 3 at least, n at most. */
export function fingersScaled(n: number, span: number, longest: number) {
  if (!(span < longest)) return n;
  return Math.min(n, Math.max(3, n - 2 * Math.round((n - (n * span) / longest) / 2)));
}

/** Group `id`, checked: it must be there. */
const groupOf = (doc: Doc, id: unknown) => {
  if (!doc.groups.some((g) => g.id === id)) throw new Error(`no group "${id}"`);
  return id as string;
};
const bodyOf = (doc: Doc, id: unknown) => {
  const i = doc.bodies.findIndex((b) => b.id === id);
  if (i < 0) throw new Error(`no body "${String(id)}"`);
  return i;
};
const sketchOf = (doc: Doc, id: unknown) => {
  const i = doc.sketches.findIndex((s) => s.id === id);
  if (i < 0) throw new Error(`no sketch "${String(id)}"`);
  return i;
};
const withBody = (doc: Doc, i: number, b: Body): Doc => ({ ...doc, bodies: doc.bodies.map((x, k) => (k === i ? b : x)) });

/** A new body from `features`, at `at` (mm), named `name` (else "`kind` n", n counting all bodies). */
function addBody(doc: Doc, features: Feature[], at: unknown, name: unknown, kind = 'Body'): Result {
  const n = doc.bodies.length;
  const [x, y, z] = xyz(at);
  const body: Body = { id: newId(), name: typeof name === 'string' ? name : `${kind} ${n + 1}`, group: null, rotation: unturned(), color: palette[n % palette.length], visible: true, position: [len(x), len(y), len(z)], features, link: null };
  return { doc: { ...doc, bodies: [...doc.bodies, body] }, result: body.id };
}

/** A shape added to sketch `args.sketch`. */
function addShape(doc: Doc, args: Args, shape: Profile): Result {
  const i = sketchOf(doc, args.sketch);
  const s = doc.sketches[i];
  return { doc: { ...doc, sketches: doc.sketches.map((x, k) => (k === i ? { ...s, shapes: [...s.shapes, shape] } : x)) }, result: shape.id };
}

/** An extrusion of its own on the ground, centred on the body's origin. */
/** A depth as stored: positive, `flip` when a number below 0 goes the other way. */
const depthOf = (v: unknown) => (typeof v === 'number' && v < 0 ? { depth: len(-v), flip: true as const } : { depth: len(v) });
const pulled = (profile: Profile, depth: unknown): Feature => ({ id: newId(), type: 'extrude', source: { kind: 'own', plane: { kind: 'base', axis: 'xy', offset: ex(0) }, profiles: [profile] }, depth: len(depth), mode: 'add', through: false });
const rect = (x: unknown, y: unknown, w: unknown, h: unknown, r: unknown = 0): Profile => ({ id: newId(), kind: 'rect', x: len(x), y: len(y), w: len(w), h: len(h), r: len(r), rot: ex(0) });
const circle = (x: unknown, y: unknown, d: unknown): Profile => ({ id: newId(), kind: 'circle', x: len(x), y: len(y), d: len(d) });
const pts2 = (v: unknown) => (Array.isArray(v) ? v.map((p) => [num(p[0]), num(p[1])] as [number, number]) : []);
/** Per side how it bends: null straight, {c1, c2} a bezier curve's handles, {mid} a round arc through that point. */
const curvesOf = (v: unknown) => (Array.isArray(v) && v.some(Boolean) ? { curves: v as (Curve | null)[] } : {});
const curves: Param = { name: 'curves', type: 'curves', doc: 'per side from each point to the next: null straight, {c1: [x, y], c2: [x, y]} a bezier curve, {mid: [x, y]} a round arc through that point', optional: true };
const at3: Param = { name: 'at', type: 'point3', doc: 'where its origin goes, [x, y, z] mm', optional: true };
const named: Param = { name: 'name', type: 'string', doc: 'its name in the list', optional: true };

export const COMMANDS: Record<string, Command> = {
  list: {
    doc: 'What the design holds: bodies (id, name, group, owner: the body a tool body cuts, folded: folded into that body, position, steps), sketches (id, name, shapes, patterns: their originals and copies by id), groups, work planes, images, parameters.',
    params: [],
    run: (doc, _a, owners = ownersOf(doc)) => ({
      doc,
      result: {
        units: doc.units,
        parameters: Object.fromEntries(Object.entries(doc.params).map(([k, v]) => [k, v.e])),
        bodies: doc.bodies.map((b) => ({ id: b.id, name: b.name, group: b.group, owner: owners.get(b.id) ?? null, ...(b.folded ? { folded: true } : {}), position: b.position.map((p) => p.e), visible: b.visible, steps: b.features.map((f) => f.type) })),
        sketches: doc.sketches.map((s) => ({ id: s.id, name: s.name, plane: s.plane.kind, shapes: s.shapes.map((q) => ({ id: q.id, kind: q.kind })), ...(s.patterns ? { patterns: s.patterns.map((p) => ({ id: p.id, mode: p.mode, of: p.of, copies: p.copies })) } : {}) })),
        groups: doc.groups.map((g) => ({ id: g.id, name: g.name, parent: g.parent })),
        planes: doc.planes.map((w) => ({ id: w.id, name: w.name })),
        images: doc.images.map((im) => ({ id: im.id, name: im.name, width: im.width })),
      },
    }),
  },
  box: {
    doc: 'A new box body: length (x) × width (y), pulled up height (z), centred on its origin at the bottom.',
    params: [{ name: 'length', type: 'number', doc: 'along x, mm' }, { name: 'width', type: 'number', doc: 'along y, mm' }, { name: 'height', type: 'number', doc: 'up, mm' }, { name: 'radius', type: 'number', doc: 'its upright edges filleted by it, mm (a fillet step)', optional: true }, at3, named],
    run: (doc, a) => {
      const rounding: Feature[] = a.radius ? [{ id: newId(), type: 'finish', mode: 'fillet', size: len(a.radius), edges: 'vertical', enabled: true, baked: false, skip: [] }] : [];
      return addBody(doc, [pulled(rect(0, 0, a.length, a.width), a.height), ...rounding], a.at, a.name);
    },
  },
  cylinder: {
    doc: 'A new cylinder body standing up from its origin.',
    params: [{ name: 'diameter', type: 'number', doc: 'mm' }, { name: 'height', type: 'number', doc: 'mm' }, at3, named],
    run: (doc, a) => addBody(doc, [pulled(circle(0, 0, a.diameter), a.height)], a.at, a.name),
  },
  sphere: {
    doc: 'A new ball body centred on its origin.',
    params: [{ name: 'diameter', type: 'number', doc: 'mm' }, at3, named],
    run: (doc, a) => addBody(doc, [{ id: newId(), type: 'sphere', x: ex(0), y: ex(0), z: ex(0), d: len(a.diameter) }], a.at, a.name, 'Ball'),
  },
  'sphere-through': {
    doc: 'A new ball body through points (world): two across it, the smallest through three, or the one through four; its origin at its centre.',
    params: [{ name: 'points', type: 'points3', doc: '2, 3 or 4 points [[x, y, z], …] mm' }, named],
    run: (doc, a) => {
      const p = (a.points as [number, number, number][]).map((q) => new Vector3(...q));
      const ball = p.length === 2 ? ballAcross(p[0], p[1]) : p.length === 3 ? ballOnThree(p[0], p[1], p[2]) : p.length === 4 ? ballOnFour(p[0], p[1], p[2], p[3]) : undefined;
      if (ball === undefined) throw new Error('sphere-through: 2, 3 or 4 points');
      if (!ball) throw new Error('sphere-through: the points lie on one line (three) or one plane (four): no ball through them');
      return addBody(doc, [{ id: newId(), type: 'sphere', x: ex(0), y: ex(0), z: ex(0), d: len(ball.d) }], ball.center.toArray(), a.name, 'Ball');
    },
  },
  'sphere-planes': {
    doc: 'A new ball body of a diameter touching three planes (world), each a point on it and its normal: the ball lies on the side the normals point to; its origin at its centre.',
    params: [{ name: 'points', type: 'points3', doc: 'a point on each plane, [[x, y, z], …] mm' }, { name: 'normals', type: 'points3', doc: 'each plane\'s normal, [[x, y, z], …]' }, { name: 'diameter', type: 'number', doc: 'mm' }, named],
    run: (doc, a) => {
      const [pts, ns] = [a.points, a.normals] as [number, number, number][][];
      if (pts.length !== 3 || ns.length !== 3) throw new Error('sphere-planes: three points and three normals');
      const corner = ballsInCorner(pts.map((p, i) => ({ at: new Vector3(...p), n: new Vector3(...ns[i]).normalize() })));
      if (!corner) throw new Error('sphere-planes: two of the planes are parallel: no corner for a ball');
      const d = a.diameter as number;
      return addBody(doc, [{ id: newId(), type: 'sphere', x: ex(0), y: ex(0), z: ex(0), d: len(d) }], corner.at.clone().addScaledVector(corner.along, d / 2).toArray(), a.name, 'Ball');
    },
  },
  sketch: {
    doc: 'A new, empty sketch on a base plane (xy: the ground, xz: the front, yz: the side), moved `offset` along its normal; or `on` a work plane or picture, following it.',
    params: [{ name: 'plane', type: 'enum', values: ['xy', 'xz', 'yz'], doc: 'the base plane', optional: true }, { name: 'offset', type: 'number', doc: 'mm along its normal', optional: true }, { name: 'on', type: 'id', doc: 'a work plane or picture (instead of a base plane)', optional: true }, named],
    run: (doc, a) => {
      const on = a.on as string | undefined;
      if (on && !doc.planes.some((w) => w.id === on) && !doc.images.some((im) => im.id === on)) throw new Error(`sketch: no work plane or picture ${on}`);
      if (!on && !a.plane) throw new Error('sketch: "plane" or "on" is needed');
      const plane: SketchPlacement = on ? (doc.images.some((im) => im.id === on) ? { kind: 'image', image: on } : { kind: 'work', plane: on }) : { kind: 'base', axis: a.plane as 'xy' | 'xz' | 'yz', offset: len(a.offset ?? 0) };
      const s: Sketch = { id: newId(), name: typeof a.name === 'string' ? a.name : `Sketch ${doc.sketches.length + 1}`, group: null, plane, shapes: [], groups: [], visible: true };
      return { doc: { ...doc, sketches: [...doc.sketches, s] }, result: s.id };
    },
  },
  drawing: {
    doc: 'A new drawing page (Drawings tab) with front, top, side (from the left) and angled views of objects in first-angle projection, at the largest standard scale that fits the paper, and a title block; `box`: their box in the world, [[x, y, z] lowest, [x, y, z] highest] mm, which the views are laid out by.',
    params: [
      { name: 'of', type: 'ids', doc: 'the bodies and groups shown' },
      { name: 'fresh', type: 'boolean', doc: 'objects not listed in `of` or `hide` (new ones too) shown (false if left out)', optional: true },
      { name: 'hide', type: 'ids', doc: 'bodies and groups hidden (with `fresh`)', optional: true },
      { name: 'frame', type: 'string', doc: "a group whose axes the views are seen along (`box` then in that group's axes); the world's if left out", optional: true },
      { name: 'box', type: 'points3', doc: 'their world box: [lowest corner, highest corner] mm' },
      { name: 'paper', type: 'enum', values: Object.keys(PAPERS), doc: 'paper size (the last page\'s if left out, else A3)', optional: true },
      { name: 'landscape', type: 'boolean', doc: 'lying (the last page\'s if left out, else true)', optional: true },
      { name: 'titleBlock', type: 'string', doc: "its title block's id (the last page's if left out)", optional: true },
      named,
    ],
    run: (doc, a) => {
      const [lo, hi] = a.box as [number, number, number][];
      const taken = new Set((doc.sheets ?? []).map((s) => s.name));
      let n = 1;
      while (taken.has(`Page ${n}`)) n++;
      const name = typeof a.name === 'string' ? a.name : `Page ${n}`;
      // looking like the last page: paper, title block and its values
      const last = doc.sheets?.at(-1) ?? FIRST_PAGE;
      const look = { paper: (a.paper as Paper | undefined) ?? last.paper, landscape: typeof a.landscape === 'boolean' ? a.landscape : last.landscape, titleBlock: typeof a.titleBlock === 'string' ? a.titleBlock : last.titleBlock, fields: last.fields };
      const sheet = autoSheet(name, { show: a.of as string[], hide: (a.hide as string[] | undefined) ?? [], fresh: a.fresh === true }, lo, hi, look, titleBlockOf(doc, look.titleBlock).size[1], typeof a.frame === 'string' ? a.frame : null);
      return { doc: { ...doc, sheets: [...(doc.sheets ?? []), sheet] }, result: sheet.id };
    },
  },
  rectangle: {
    doc: 'A rectangle in a sketch, centred at x, y of its plane.',
    params: [{ name: 'sketch', type: 'id', doc: 'the sketch' }, { name: 'x', type: 'number', doc: 'centre, mm' }, { name: 'y', type: 'number', doc: 'centre, mm' }, { name: 'width', type: 'number', doc: 'mm' }, { name: 'height', type: 'number', doc: 'mm' }, { name: 'radius', type: 'number', doc: 'corner radius, mm', optional: true }],
    run: (doc, a) => addShape(doc, a, rect(a.x, a.y, a.width, a.height, a.radius)),
  },
  circle: {
    doc: 'A circle in a sketch.',
    params: [{ name: 'sketch', type: 'id', doc: 'the sketch' }, { name: 'x', type: 'number', doc: 'centre, mm' }, { name: 'y', type: 'number', doc: 'centre, mm' }, { name: 'diameter', type: 'number', doc: 'mm' }],
    run: (doc, a) => addShape(doc, a, circle(a.x, a.y, a.diameter)),
  },
  polygon: {
    doc: 'A closed shape in a sketch through its corners; its sides may curve.',
    params: [{ name: 'sketch', type: 'id', doc: 'the sketch' }, { name: 'points', type: 'points2', doc: 'corners [[x, y], …] mm, 3 or more (2 with a curve)' }, curves],
    run: (doc, a) => {
      if (pts2(a.points).length < (curvesOf(a.curves).curves ? 2 : 3)) throw new Error('polygon: 3 corners or more');
      return addShape(doc, a, { id: newId(), kind: 'polygon', pts: pts2(a.points), ...curvesOf(a.curves), r: ex(0), rot: ex(0) });
    },
  },
  line: {
    doc: 'An open line in a sketch through its points (never extruded on its own; lines closing areas are).',
    params: [{ name: 'sketch', type: 'id', doc: 'the sketch' }, { name: 'points', type: 'points2', doc: '[[x, y], …] mm, 2 or more; [x, y, z]: z off the sketch plane (a 3D line, straight sides only, a sweep path)' }, curves],
    run: (doc, a) => {
      if (pts2(a.points).length < 2) throw new Error('line: 2 points or more');
      const z = (a.points as unknown[][]).map((p) => num(p[2]));
      if (z.some(Boolean) && curvesOf(a.curves).curves) throw new Error('line: a 3D line has straight sides only');
      return addShape(doc, a, { id: newId(), kind: 'line', pts: pts2(a.points), ...curvesOf(a.curves), ...(z.some(Boolean) ? { z } : {}) });
    },
  },
  sketch_pattern: {
    doc: "Copies of sketch shapes in their sketch, in a grid along its X / Y or around a point in it; the copies follow the originals (editing one changes them). Counts, gaps and degrees may be expressions ('$n'): the pattern follows its parameters, copies added or removed as the count asks. With `pattern`: changes that pattern instead.",
    params: [
      { name: 'sketch', type: 'id', doc: 'the sketch' },
      { name: 'shapes', type: 'ids', doc: 'the shapes to repeat (with `pattern`: its own if left out)', optional: true },
      { name: 'mode', type: 'enum', values: ['grid', 'around'], doc: 'a grid or around a point' },
      { name: 'pcs', type: 'point2', doc: 'grid: [along X, along Y] counting the originals, negative: the other way (left out: [3, 1])', optional: true },
      { name: 'gap', type: 'point2', doc: 'grid: [X, Y] mm between copies (left out: 5)', optional: true },
      { name: 'overall', type: 'boolean', doc: "grid: `gap` is the whole size from the first copy's start to the last one's end", optional: true },
      { name: 'turnEach', type: 'number', doc: 'grid: degrees each copy turns more than the one before, around the middle', optional: true },
      { name: 'count', type: 'number', doc: 'around: how many, counting the originals (left out: 6)', optional: true },
      { name: 'angle', type: 'number', doc: 'around: degrees from the originals to the last copy; 360: evenly all round (left out)', optional: true },
      { name: 'at', type: 'point2', doc: 'around: the point turned around, [x, y] mm in the sketch (left out: its origin)', optional: true },
      { name: 'turnCopies', type: 'boolean', doc: 'around: the copies turn with it (left out: true), else they only move', optional: true },
      { name: 'pattern', type: 'id', doc: 'an existing pattern of the sketch to change', optional: true },
      { name: 'units', type: 'enum', values: ['mm', 'cm', 'm', 'in', 'ft'], doc: "the unit of bare numbers in `gap`'s expressions (left out: mm)", optional: true },
      { name: 'plain', type: 'boolean', doc: 'the copies are plain shapes, not following anything: no pattern kept (its result: their ids)', optional: true },
    ],
    run: (doc, a) => {
      const i = sketchOf(doc, a.sketch);
      const s = doc.sketches[i];
      const old = a.pattern === undefined ? undefined : s.patterns?.find((p) => p.id === a.pattern);
      if (a.pattern !== undefined && !old) throw new Error(`sketch_pattern: no pattern "${String(a.pattern)}" in that sketch`);
      const of = (a.shapes as string[] | undefined) ?? old?.of ?? [];
      const originals = of.map((id) => s.shapes.find((q) => q.id === id));
      if (!of.length || originals.some((q) => !q)) throw new Error('sketch_pattern: "shapes" should be shapes of that sketch');
      const u = (a.units as Unit | undefined) ?? 'mm';
      const how = a.mode === 'grid' ? { mode: 'grid' as const, pcs: givenAll(a.pcs, [3, 1]) as [Expr, Expr], gap: givenAll(a.gap, [5, 5], u) as [Expr, Expr], overall: !!a.overall, turn: given(a.turnEach, 0) } : { mode: 'around' as const, count: given(a.count, 6), angle: given(a.angle, 360), at: (Array.isArray(a.at) ? [num(a.at[0]), num(a.at[1])] : [0, 0]) as [number, number], turn: a.turnCopies !== false };
      resolves('sketch_pattern', how, doc);
      // its copies (the old ones' ids kept) as many as its values ask for: `patterned` adds and drops them
      const pattern: SketchPattern = { id: old?.id ?? newId(), of, copies: old?.copies ?? [], ...how };
      const patterns = old ? s.patterns!.map((p) => (p.id === old.id ? pattern : p)) : [...(s.patterns ?? []), pattern];
      const made = patterned({ ...s, patterns }, paramLookup(doc.params), doc.units);
      const copies = made.patterns?.find((p) => p.id === pattern.id)?.copies.flat() ?? [];
      // plain: the pattern goes, its copies stay as shapes of their own
      const rest = made.patterns?.filter((p) => p.id !== pattern.id) ?? [];
      const { patterns: _p, ...bare } = made;
      const sketch = a.plain ? { ...bare, ...(rest.length ? { patterns: rest } : {}) } : made;
      return { doc: { ...doc, sketches: doc.sketches.map((x, k) => (k === i ? sketch : x)) }, result: a.plain ? copies : pattern.id };
    },
  },
  body_pattern: {
    doc: "Copies of bodies and groups in a grid along X / Y / Z or around an axis, stored: counts, gaps and degrees may be expressions ('$n'), and the copies follow (added or dropped as the count asks, placed where their originals are, moved by the pattern). With `pattern`: changes that pattern instead.",
    params: [
      { name: 'ids', type: 'ids', doc: 'the bodies and groups to repeat (with `pattern`: its own if left out)', optional: true },
      { name: 'mode', type: 'enum', values: ['grid', 'around'], doc: 'a grid or around an axis' },
      { name: 'pcs', type: 'point3', doc: 'grid: [along X, Y, Z] counting the originals, negative: the other way (left out: [3, 1, 1])', optional: true },
      { name: 'gap', type: 'point3', doc: 'grid: [X, Y, Z] mm between copies (left out: 5)', optional: true },
      { name: 'size', type: 'point3', doc: "grid: the originals' size along X / Y / Z, mm, the gap counts from (left out: 0, the gap is the step)", optional: true },
      { name: 'overall', type: 'boolean', doc: "grid: `gap` is the whole size from the first copy's start to the last one's end", optional: true },
      { name: 'turnEach', type: 'number', doc: 'grid: degrees each copy turns more than the one before, around `mid` (Z)', optional: true },
      { name: 'count', type: 'number', doc: 'around: how many, counting the originals (left out: 6)', optional: true },
      { name: 'angle', type: 'number', doc: 'around: degrees from the originals to the last copy; 360: evenly all round (left out)', optional: true },
      { name: 'at', type: 'point3', doc: 'around: a point of the axis, [x, y, z] mm in the world (left out: the origin)', optional: true },
      { name: 'dir', type: 'point3', doc: 'around: the axis direction (left out: [0, 0, 1])', optional: true },
      { name: 'turnCopies', type: 'boolean', doc: 'around: the copies turn with it (left out: true), else they only move', optional: true },
      { name: 'mid', type: 'point3', doc: "the originals' middle in the world, mm: what Turn each turns around and unturned copies move by (left out: the first one's origin)", optional: true },
      { name: 'linked', type: 'boolean', doc: 'the copies are linked copies, sharing their steps (left out: false)', optional: true },
      { name: 'pattern', type: 'id', doc: 'an existing body pattern to change', optional: true },
      { name: 'units', type: 'enum', values: ['mm', 'cm', 'm', 'in', 'ft'], doc: "the unit of bare numbers in `gap`'s expressions (left out: mm)", optional: true },
    ],
    run: (doc, a) => {
      const old = a.pattern === undefined ? undefined : doc.bodyPatterns?.find((p) => p.id === a.pattern);
      if (a.pattern !== undefined && !old) throw new Error(`body_pattern: no pattern "${String(a.pattern)}"`);
      const of = (a.ids as string[] | undefined) ?? old?.of ?? [];
      if (!of.length || of.some((id) => !doc.bodies.some((b) => b.id === id) && !doc.groups.some((g) => g.id === id))) throw new Error('body_pattern: "ids" should be bodies or groups');
      const u = (a.units as Unit | undefined) ?? 'mm';
      const how = a.mode === 'grid' ? { mode: 'grid' as const, pcs: givenAll(a.pcs, [3, 1, 1]) as [Expr, Expr, Expr], gap: givenAll(a.gap, [5, 5, 5], u) as [Expr, Expr, Expr], size: a.size === undefined ? ([0, 0, 0] as [number, number, number]) : xyz(a.size), overall: !!a.overall, turn: given(a.turnEach, 0) } : { mode: 'around' as const, count: given(a.count, 6), angle: given(a.angle, 360), at: xyz(a.at), dir: a.dir === undefined ? ([0, 0, 1] as [number, number, number]) : xyz(a.dir), turn: a.turnCopies !== false };
      resolves('body_pattern', how, doc);
      const first = placesOf(doc).world.get(of[0]);
      const mid = a.mid === undefined ? ((first ? new Vector3().setFromMatrixPosition(first).toArray() : [0, 0, 0]) as [number, number, number]) : xyz(a.mid);
      const pattern: BodyPattern = { id: old?.id ?? newId(), of, copies: old?.copies ?? [], linked: !!a.linked, mid, ...how };
      const bodyPatterns = old ? doc.bodyPatterns!.map((p) => (p.id === old.id ? pattern : p)) : [...(doc.bodyPatterns ?? []), pattern];
      return { doc: patternedBodies({ ...doc, bodyPatterns }), result: pattern.id };
    },
  },
  extrude: {
    doc: "A new body pulled from a sketch's closed shapes (all, or those named) by `depth` (negative: the other way, stored positive and flipped); it stays linked to the sketch.",
    params: [{ name: 'sketch', type: 'id', doc: 'the sketch' }, { name: 'depth', type: 'number', doc: 'mm' }, { name: 'shapes', type: 'ids', doc: 'which shapes (all closed ones if left out)', optional: true }, named],
    run: (doc, a) => {
      const s = doc.sketches[sketchOf(doc, a.sketch)];
      const shapes = (a.shapes as string[] | undefined) ?? s.shapes.filter((q) => q.kind !== 'line' && !q.construction).map((q) => q.id);
      if (!shapes.length) throw new Error('extrude: the sketch has no closed shapes');
      return addBody(doc, [{ id: newId(), type: 'extrude', source: { kind: 'sketch', sketch: s.id, shapes }, ...depthOf(a.depth), mode: 'add', through: false }], [0, 0, 0], a.name);
    },
  },
  move: {
    doc: 'Moves bodies and groups by a distance (in their group’s coordinates; a group with all it holds, its sketches no body is made from too: on a work plane along it, across it off it onto a fixed plane).',
    params: [
      { name: 'ids', type: 'ids', doc: 'the bodies and groups' },
      { name: 'by', type: 'point3', doc: "[dx, dy, dz] mm; an expression ('$w + 5') stays in the bodies' and groups' positions, so they follow its parameters" },
      { name: 'units', type: 'enum', values: ['mm', 'cm', 'm', 'in', 'ft'], doc: "the unit of bare numbers in `by`'s expressions (left out: mm)", optional: true },
    ],
    run: (doc, a) => {
      const u = (a.units as Unit | undefined) ?? 'mm';
      const lookup = paramLookup(doc.params);
      const typed = (a.by as unknown[]).map((v) => (typeof v === 'string' && !isPlain(v) ? v.trim() : undefined));
      const by = (a.by as unknown[]).map((v) => (typeof v === 'string' ? evalLength(ex(v, u), lookup) : num(v))) as [number, number, number];
      const [bodies, groups, sketches] = [new Set<string>(), new Set<string>(), new Set<string>()];
      const made = new Set(doc.bodies.flatMap((b) => b.features.flatMap((f) => sourceSketch(f) ?? [])));
      const take = (id: string) => {
        const g = doc.groups.find((x) => x.id === id);
        if (!g) return void (bodyOf(doc, id), bodies.add(id));
        if (g.origin.kind === 'custom') return void groups.add(id); // what it holds sits in its coordinates
        doc.bodies.filter((x) => x.group === id).forEach((x) => bodies.add(x.id));
        // its sketches on a base or fixed plane no body is made from (those go with their body)
        doc.sketches.filter((k) => k.group === id && !made.has(k.id) && (k.plane.kind === 'base' || k.plane.kind === 'plane' || k.plane.kind === 'work')).forEach((k) => sketches.add(k.id));
        doc.groups.filter((x) => x.parent === id).forEach((x) => take(x.id));
      };
      (a.ids as string[]).forEach(take);
      // d mm, written in the value's own unit; `text` (an expression in `u`): added as it is, if the value can take it
      const add = (e: Expr, mm: number, text?: string): Expr => {
        const r = (v: number) => +v.toFixed(6);
        const term = text && (/^\$?\w+$/.test(text) ? text : `(${text})`);
        if (term && isPlain(e.e)) return ex(+e.e ? `${r((+e.e * UNITS[e.u]) / UNITS[u])} + ${term}` : text!, u);
        if (term && e.u === u) return ex(`${e.e} + ${term}`, u);
        const d = r(mm / UNITS[e.u]);
        return d ? ex(isPlain(e.e) ? String(r(Number(e.e) + d)) : `(${e.e})+${d}`, e.u) : e;
      };
      const moved = (at: [Expr, Expr, Expr]) => at.map((e, k) => add(e, by[k], typed[k])) as [Expr, Expr, Expr];
      const along = (v: number[]) => v[0] * by[0] + v[1] * by[1] + v[2] * by[2];
      /** Shapes moved `du`, `dv` in their plane. */
      const shiftedShapes = (shapes: Profile[], du: number, dv: number) => {
        const sh = ([x, y]: [number, number]): [number, number] => [x + du, y + dv];
        return shapes.map((q): Profile =>
          'pts' in q ? { ...q, pts: q.pts.map(sh), ...(q.curves ? { curves: q.curves.map((c): Curve | null => (!c ? null : 'c1' in c ? { c1: sh(c.c1), c2: sh(c.c2) } : { mid: sh(c.mid) })) } : {}) } : { ...q, x: add(q.x, du), y: add(q.y, dv) },
        );
      };
      let world: ReturnType<typeof placesOf>['world'] | undefined; // asked only for a work plane's sketch
      /**
       * A sketch moved: a base plane's shapes along it and its offset across it; a fixed plane itself; a work plane's
       * shapes along it, or (moved across it) the sketch onto a fixed plane where the work plane would be moved to.
       */
      const sketchMoved = (k: Sketch): Sketch => {
        const p = k.plane;
        if (p.kind === 'plane') return { ...k, plane: { ...p, o: p.o.map((v, i) => v + by[i]) as typeof p.o } };
        if (p.kind === 'work') {
          const w = doc.planes.find((x) => x.id === p.plane);
          if (!w) return k;
          const num = (e: Expr) => resolve(e, lookup, '', new Map()) || 0;
          const f = workFrame({ o: w.o, x: w.x, y: w.y, n: w.n }, num(w.offset), num(w.turn), w.axis, w.points.map((q) => q.map(num) as [number, number, number]));
          // the distance in the world (work planes lie in it), from its group's turned axes
          const b = new Vector3(...by).applyMatrix4(new Matrix4().extractRotation((world ??= placesOf(doc).world).get(k.group ?? '') ?? new Matrix4())).toArray();
          const on = (v: number[]) => v[0] * b[0] + v[1] * b[1] + v[2] * b[2];
          if (Math.abs(on(f.n)) < 1e-9) return { ...k, shapes: shiftedShapes(k.shapes, on(f.x), on(f.y)) };
          return { ...k, plane: { kind: 'plane', o: f.o.map((v, i) => v + b[i]) as [number, number, number], x: f.x, y: f.y, n: f.n } };
        }
        if (p.kind !== 'base') return k;
        const f = BASE[p.axis];
        return { ...k, shapes: shiftedShapes(k.shapes, along(f.x), along(f.y)), plane: { ...p, offset: add(p.offset, along(f.n)) } };
      };
      return {
        doc: {
          ...doc,
          sketches: doc.sketches.map((k) => (sketches.has(k.id) ? sketchMoved(k) : k)),
          bodies: doc.bodies.map((b) => (bodies.has(b.id) ? { ...b, position: moved(b.position) } : b)),
          groups: doc.groups.map((g) => (groups.has(g.id) && g.origin.kind === 'custom' ? { ...g, origin: { ...g.origin, position: moved(g.origin.position) } } : g)),
        },
      };
    },
  },
  scale: {
    doc: "Scales bodies and groups (the bodies in them) evenly by `by` (1.5: 150 %) from a point of the world: each body gets a Scale step (a linked copy's source scales its copies too; a boolean's tool body goes with its body).",
    params: [
      { name: 'ids', type: 'ids', doc: 'the bodies and groups' },
      { name: 'at', type: 'point3', doc: 'the point that stays, [x, y, z] mm in the world' },
      { name: 'by', type: 'number', doc: "the factor, above 0; an expression ('$k', '($w + 0mm) / 40mm') stays in the steps, so they follow its parameters" },
      { name: 'units', type: 'enum', values: ['mm', 'cm', 'm', 'in', 'ft'], doc: "the unit of bare lengths in `by`'s expression (left out: mm)", optional: true },
    ],
    run: (doc, a) => {
      const by = typeof a.by === 'number' ? ex(+a.by.toFixed(6)) : ex(String(a.by), (a.units as Unit | undefined) ?? 'mm');
      const errors = new Map<string, string>();
      const factor = resolve({ by }, paramLookup(doc.params), '', errors).by;
      if (errors.size) throw new Error(`scale: "by": ${[...errors.values()][0]}`);
      if (!(factor > 0)) throw new Error('scale: "by" must be above 0');
      for (const id of a.ids as string[]) if (!doc.groups.some((g) => g.id === id)) bodyOf(doc, id);
      const bodies = new Set(contents(doc, a.ids as string[]).filter((id) => doc.bodies.some((b) => b.id === id)));
      const owner = ownersOf(doc);
      // their steps run with their source's or owner's, scaled there
      for (const b of doc.bodies) if ((b.link && bodies.has(b.link)) || bodies.has(owner.get(b.id) ?? '')) bodies.delete(b.id);
      const world = placesOf(doc).world;
      const at = new Vector3(...xyz(a.at));
      const step = (b: Body): Feature => ({ id: newId(), type: 'scale', at: at.clone().applyMatrix4((world.get(b.id) ?? new Matrix4()).clone().invert()).toArray().map((v) => +v.toFixed(6)) as [number, number, number], by });
      return { doc: { ...doc, bodies: doc.bodies.map((b) => (bodies.has(b.id) ? { ...b, features: [...b.features, step(b)] } : b)) } };
    },
  },
  'scale-shapes': {
    doc: "Scales a sketch's shapes (all, or those named) in its plane from a point, by a factor along its X and one along its Y (1.5: 150 %); unevenly, circles, arcs, roundings and turned shapes become polygons with curved sides. Their values become plain numbers.",
    params: [
      { name: 'sketch', type: 'id', doc: 'the sketch' },
      { name: 'at', type: 'point2', doc: 'the point that stays, [x, y] mm in the sketch' },
      { name: 'by', type: 'point2', doc: '[along X, along Y], each above 0' },
      { name: 'shapes', type: 'ids', doc: 'which shapes (all if left out)', optional: true },
    ],
    run: (doc, a) => {
      const k = sketchOf(doc, a.sketch);
      const by = (a.by as unknown[]).map((v) => num(v)) as [number, number];
      if (!by.every((v) => v > 0)) throw new Error('scale-shapes: each factor must be above 0');
      const at = (a.at as unknown[]).map((v) => num(v)) as [number, number];
      const which = a.shapes as string[] | undefined;
      const lookup = paramLookup(doc.params);
      const r6 = ([x, y]: [number, number]): [number, number] => [+x.toFixed(6), +y.toFixed(6)];
      // the scaled shape in mm as a profile again: lengths as numbers in mm
      const written = (q: Profile, d: DrawnProfile): Profile => {
        const out: Record<string, unknown> = { id: q.id };
        for (const [key, v] of Object.entries(d))
          out[key] = typeof v === 'number' ? len(v) : key === 'rs' ? (v as number[]).map(len) : key === 'pts' ? (v as [number, number][]).map(r6) : key === 'curves' ? (v as (Curve | null)[]).map((c) => c && ('c1' in c ? { c1: r6(c.c1), c2: r6(c.c2) } : { mid: r6(c.mid) })) : v;
        return out as Profile;
      };
      const shapes = doc.sketches[k].shapes.map((q) => {
        if (which && !which.includes(q.id)) return q;
        const { id: _, ...d } = resolve(q, lookup, '', new Map());
        return written(q, scaledShape(d as DrawnProfile, at, by));
      });
      return { doc: { ...doc, sketches: doc.sketches.map((s, i) => (i === k ? { ...s, shapes } : s)) } };
    },
  },
  'set-origin': {
    doc: "Gives a group a custom origin at a point of the world, its contents staying where they are (their positions re-written in it); or a body its own origin there: the body stays, its Position and Rotation count from it.",
    params: [
      { name: 'id', type: 'id', doc: 'the group or body' },
      { name: 'at', type: 'point3', doc: 'the origin, [x, y, z] mm in the world' },
      { name: 'turn', type: 'point3', doc: 'its turn in the world, degrees around X, then Y, then Z (left out: as it is turned now)', optional: true },
    ],
    run: (doc, a) => {
      const k = doc.bodies.findIndex((b) => b.id === a.id);
      const id = k < 0 ? groupOf(doc, a.id) : (a.id as string);
      const [rx, ry, rz] = xyz(a.turn);
      const world = placesOf(doc).world.get(id) ?? new Matrix4();
      const to = (a.turn ? new Matrix4().makeRotationFromQuaternion(turnOf({ rx, ry, rz })) : new Matrix4().extractRotation(k < 0 ? world : world.clone().multiply(bodyOrigin(doc.bodies[k])))).setPosition(new Vector3(...xyz(a.at)));
      if (k < 0) return { doc: originTo(doc, id, to) };
      // a body: its origin in its own coordinates, nothing moves
      const { at, turn } = placementOf(world.clone().invert().multiply(to));
      const r = (v: number) => +v.toFixed(6);
      return { doc: withBody(doc, k, { ...doc.bodies[k], origin: { at: at.map(r) as [number, number, number], turn: [r(turn.rx), r(turn.ry), r(turn.rz)] } }) };
    },
  },
  'place-surface': {
    doc: "Lays a body's overlay (its material's surface: grain, grooves, rings, a scan): its middle at a point of the world, turned as given (rings around its Z, grain and grooves along its X); `spin` turns it on around its own Z after that, `next` gives it the next of its quarter-turn looks: its grain across, then its top (Z) on the next pair of faces (rings: only that). Nothing moves.",
    params: [
      { name: 'id', type: 'id', doc: 'the body' },
      { name: 'at', type: 'point3', doc: 'its middle, [x, y, z] mm in the world (left out: where it is)', optional: true },
      { name: 'turn', type: 'point3', doc: 'its turn in the world, degrees around X, then Y, then Z (left out: as it is)', optional: true },
      { name: 'spin', type: 'number', doc: 'degrees more around its own Z', optional: true },
      { name: 'next', type: 'boolean', doc: 'true: the next of its six looks (Z along z, x, y of the body, its X along each other axis; rings: the three Zs), then the first again', optional: true },
    ],
    run: (doc, a) => {
      const k = doc.bodies.findIndex((b) => b.id === a.id);
      if (k < 0) throw new Error(`${String(a.id)} is not a body`);
      const b = doc.bodies[k];
      const world = placesOf(doc).world.get(b.id) ?? new Matrix4();
      let at = b.surfaceAt?.at;
      const q = b.surfaceAt ? turnOf({ rx: b.surfaceAt.turn[0], ry: b.surfaceAt.turn[1], rz: b.surfaceAt.turn[2] }) : new Quaternion();
      if (a.at !== undefined) at = new Vector3(...xyz(a.at)).applyMatrix4(world.clone().invert()).toArray();
      if (a.turn !== undefined) {
        const [rx, ry, rz] = xyz(a.turn);
        q.copy(new Quaternion().setFromRotationMatrix(world).invert().multiply(turnOf({ rx, ry, rz })));
      }
      if (a.spin) q.multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), (num(a.spin) * Math.PI) / 180));
      if (a.next) {
        // [Z, X] along the body's axes; rings look alike either way across
        const looks = [[2, 0], [2, 1], [0, 1], [0, 2], [1, 2], [1, 0]];
        const main = (v: Vector3) => [Math.abs(v.x), Math.abs(v.y), Math.abs(v.z)].reduce((m, c, i, all) => (c > all[m] ? i : m), 0);
        const [z, x] = [main(new Vector3(0, 0, 1).applyQuaternion(q)), main(new Vector3(1, 0, 0).applyQuaternion(q))];
        const step = lookOf(doc, b).surface?.brushed === 'radial' ? 2 : 1;
        const [nz, nx] = looks[(looks.findIndex(([lz, lx]) => lz === z && lx === x) + step) % 6];
        const axis = (k: number) => new Vector3().setComponent(k, 1);
        q.setFromRotationMatrix(new Matrix4().makeBasis(axis(nx), axis(nz).cross(axis(nx)), axis(nz)));
      }
      const { turn } = placementOf(new Matrix4().makeRotationFromQuaternion(q));
      const r = (v: number) => +v.toFixed(6);
      return { doc: withBody(doc, k, { ...b, surfaceAt: { ...(at ? { at: at.map(r) as [number, number, number] } : {}), turn: [r(turn.rx), r(turn.ry), r(turn.rz)] } }) };
    },
  },
  'align-origins': {
    doc: "Turns the origins of groups (and of the groups inside them, those with an origin of their own) so that the axes chosen point as the drawing's, each origin where it is; or (`at`) gives them all that origin. Nothing moves. Returns how many changed.",
    params: [
      { name: 'ids', type: 'ids', doc: 'the groups (left out: all groups)', optional: true },
      { name: 'axes', type: 'string', doc: "the axes to straighten, of x, y and z ('z', 'xy' …): one is turned the least way, the turn around it kept; two or three: the whole turn (left out: 'z')", optional: true },
      { name: 'at', type: 'point3', doc: 'their new origin, [x, y, z] mm in the world (left out: each keeps its point)', optional: true },
      { name: 'turn', type: 'point3', doc: "that origin's turn, degrees around X, then Y, then Z (with `at`)", optional: true },
    ],
    run: (doc, a) => {
      const ids = (a.ids as string[] | undefined) ?? doc.groups.filter((g) => !g.parent).map((g) => g.id);
      ids.forEach((id) => groupOf(doc, id));
      const axes = [...new Set([...String(a.axes ?? 'z').toLowerCase()].map((c) => 'xyz'.indexOf(c)))].filter((k) => k >= 0).sort();
      if (!axes.length) throw new Error("align-origins: name the axes to straighten, of x, y and z ('z', 'xy' …)");
      const t = xyz(a.turn);
      const target = a.at ? new Matrix4().compose(new Vector3(...xyz(a.at)), turnOf({ rx: t[0], ry: t[1], rz: t[2] }), new Vector3(1, 1, 1)) : undefined;
      const frames = alignedFrames(doc, ids, axes, target);
      return { doc: alignOrigins(doc, frames), result: frames.size };
    },
  },
  place: {
    doc: 'Puts a body at a position (in its group’s coordinates).',
    params: [{ name: 'id', type: 'id', doc: 'the body' }, { name: 'at', type: 'point3', doc: '[x, y, z] mm' }],
    run: (doc, a) => {
      const i = bodyOf(doc, a.id);
      const [x, y, z] = xyz(a.at);
      return { doc: withBody(doc, i, { ...doc.bodies[i], position: [len(x), len(y), len(z)] }) };
    },
  },
  rotate: {
    doc: 'Turns a body about its origin: degrees around X, then Y, then Z (replacing its turn).',
    params: [{ name: 'id', type: 'id', doc: 'the body' }, { name: 'x', type: 'number', doc: 'degrees', optional: true }, { name: 'y', type: 'number', doc: 'degrees', optional: true }, { name: 'z', type: 'number', doc: 'degrees', optional: true }],
    run: (doc, a) => {
      const i = bodyOf(doc, a.id);
      return { doc: withBody(doc, i, { ...doc.bodies[i], rotation: { rx: deg(a.x ?? 0), ry: deg(a.y ?? 0), rz: deg(a.z ?? 0) } }) };
    },
  },
  boolean: {
    doc: 'Joins, cuts or intersects: `target` keeps the result, `tools` become its tool bodies, folded into its steps (not listed; unfolding lists them again).',
    params: [{ name: 'op', type: 'enum', values: ['union', 'subtract', 'intersect'], doc: 'join, cut or intersect' }, { name: 'target', type: 'id', doc: 'the body that keeps the result' }, { name: 'tools', type: 'ids', doc: 'the bodies it is joined with, cut by or intersected with' }],
    run: (doc, a) => {
      const i = bodyOf(doc, a.target);
      const tools = a.tools as string[];
      tools.forEach((id) => bodyOf(doc, id));
      const op = a.op as 'union' | 'subtract' | 'intersect';
      const bodies = doc.bodies.map((b, k) =>
        tools.includes(b.id) ? { ...b, visible: op === 'subtract' } : k === i ? { ...b, features: [...b.features, ...tools.map((body): Feature => ({ id: newId(), type: 'boolean', op, body }))] } : b,
      );
      return { doc: withToolsFolded({ ...doc, bodies }, tools) };
    },
  },
  fillet: {
    doc: 'Rounds a body’s edges by rule (all, top, bottom, vertical); stays editable, runs last.',
    params: [{ name: 'id', type: 'id', doc: 'the body' }, { name: 'size', type: 'number', doc: 'radius, mm' }, { name: 'edges', type: 'enum', values: ['all', 'top', 'bottom', 'vertical'], doc: 'which edges' }],
    run: (doc, a) => finish(doc, a, 'fillet'),
  },
  chamfer: {
    doc: 'Bevels a body’s edges by rule (all, top, bottom, vertical); stays editable, runs last.',
    params: [{ name: 'id', type: 'id', doc: 'the body' }, { name: 'size', type: 'number', doc: 'distance, mm' }, { name: 'edges', type: 'enum', values: ['all', 'top', 'bottom', 'vertical'], doc: 'which edges' }],
    run: (doc, a) => finish(doc, a, 'chamfer'),
  },
  hole: {
    doc: 'A round hole down into a body from the top of its first extrusion, at x, y in that extrusion\u2019s plane (body coordinates for one on the ground); through all unless `depth`.',
    params: [{ name: 'id', type: 'id', doc: 'the body' }, { name: 'x', type: 'number', doc: 'mm' }, { name: 'y', type: 'number', doc: 'mm' }, { name: 'diameter', type: 'number', doc: 'mm' }, { name: 'depth', type: 'number', doc: 'mm (through if left out)', optional: true }],
    run: (doc, a) => {
      const i = bodyOf(doc, a.id);
      const first = doc.bodies[i].features.find((f) => f.type === 'extrude');
      if (!first) throw new Error('hole: the body has no extrusion to start from');
      const through = a.depth === undefined;
      const cut: Feature = { id: newId(), type: 'extrude', source: { kind: 'own', plane: { kind: 'cap', feature: first.id }, profiles: [circle(a.x, a.y, a.diameter)] }, depth: through ? ex(0) : len(a.depth), ...(through ? {} : { flip: true as const }), mode: 'cut', through };
      return { doc: withBody(doc, i, { ...doc.bodies[i], features: [...doc.bodies[i].features, cut] }), result: cut.id };
    },
  },
  shell: {
    doc: 'Hollows a body to walls `thickness` thick (inside it); the faces through the `open` points are left open.',
    params: [{ name: 'id', type: 'id', doc: 'the body' }, { name: 'thickness', type: 'number', doc: 'mm' }, { name: 'open', type: 'points3', doc: 'body points [[x, y, z], …] on faces to leave open', optional: true }],
    run: (doc, a) => {
      const i = bodyOf(doc, a.id);
      const open = Array.isArray(a.open) ? a.open.map(xyz) : [];
      const f: Feature = { id: newId(), type: 'shell', thickness: len(a.thickness), open };
      return { doc: withBody(doc, i, { ...doc.bodies[i], features: [...doc.bodies[i].features, f] }), result: f.id };
    },
  },
  coat: {
    doc: 'Makes a body thicker all round by `thickness`, like paint: sharp corners (a 5 mm cube and 1 mm: 7 mm) or round (the same distance everywhere). `newBody`: the body stays as it is, the coat becomes a body of its own, hollow around it (its id comes back); `linked`: sharing the steps of the body.',
    params: [{ name: 'id', type: 'id', doc: 'the body' }, { name: 'thickness', type: 'number', doc: 'mm' }, { name: 'corners', type: 'enum', values: ['sharp', 'round'], doc: 'sharp (the default) or round', optional: true }, { name: 'newBody', type: 'boolean', doc: 'a body of its own', optional: true }, { name: 'linked', type: 'boolean', doc: 'that body a linked copy', optional: true }],
    run: (doc, a) => {
      const i = bodyOf(doc, a.id);
      const f: CoatFeature = { id: newId(), type: 'coat', thickness: len(a.thickness), corners: a.corners === 'round' ? 'round' : 'sharp', exclude: [] };
      if (a.newBody) {
        const made = coatAsBody(doc, i, f, a.linked === true);
        return { doc: made.doc, result: made.id };
      }
      return { doc: withBody(doc, i, { ...doc.bodies[i], features: [...doc.bodies[i].features, f] }), result: f.id };
    },
  },
  step: {
    doc: "Changes values of an existing step (in whichever body holds it: a linked copy's are its source's). `values` maps a field of the step (dotted for nested ones: 'depth', 'cutter.offset', 'source.profiles.0.d') to its new value: a length or angle as a number or expression string (kept in the field's unit), true / false, or a choice's word ('cut', 'round').",
    params: [{ name: 'step', type: 'id', doc: 'the step' }, { name: 'values', type: 'values', doc: "{field: value, …}" }],
    run: (doc, a) => {
      const i = doc.bodies.findIndex((b) => b.features.some((f) => f.id === a.step));
      if (i < 0) throw new Error(`no step "${String(a.step)}"`);
      const j = doc.bodies[i].features.findIndex((f) => f.id === a.step);
      let f: Feature = doc.bodies[i].features[j];
      for (const [key, v] of Object.entries(a.values as Args)) f = withValue(f, key.split('.'), v, doc.units);
      return { doc: withBody(doc, i, { ...doc.bodies[i], features: doc.bodies[i].features.map((x, k) => (k === j ? f : x)) }) };
    },
  },
  bake: {
    doc: "Bakes bodies: each one's steps become one stored solid (STEP text, in the body's coordinates). Tool bodies no longer used are deleted (theirs too; a linked cut's or finger joint's other body stays); sketches on its faces go onto the fixed planes given.",
    params: [{ name: 'solids', type: 'values', doc: '{body id: STEP text, …}' }, { name: 'planes', type: 'values', doc: '{sketch id: its fixed plane (a SketchPlacement of kind plane), …}', optional: true }],
    run: (doc, a) => ({ doc: baked(doc, a.solids as Record<string, string>, (a.planes ?? {}) as Record<string, SketchPlacement>) }),
  },
  group: {
    doc: 'Puts bodies and sketches into a new group (they stay where they are).',
    params: [{ name: 'ids', type: 'ids', doc: 'what goes in' }, named],
    run: (doc, a) => {
      const g: Group = { id: newId(), name: typeof a.name === 'string' ? a.name : `Group ${doc.groups.length + 1}`, parent: null, visible: true, origin: { kind: 'parent' } };
      const ids = a.ids as string[];
      const into = <T extends { id: string; group: string | null }>(o: T) => (ids.includes(o.id) ? { ...o, group: g.id } : o);
      return { doc: { ...doc, groups: [...doc.groups, g], bodies: doc.bodies.map(into), sketches: doc.sketches.map(into) }, result: g.id };
    },
  },
  attach: {
    doc: 'Attaches objects (bodies or groups) to one: they move and turn as one, whichever of them moves (its id comes back).',
    params: [{ name: 'id', type: 'id', doc: 'the body or group' }, { name: 'ids', type: 'ids', doc: 'what moves as one with it' }, { name: 'at', type: 'point3', doc: "its anchor, where it shows: [x, y, z] mm in that object's coordinates (its origin if left out)", optional: true }],
    run: (doc, a) => {
      const known = (id: unknown) => doc.bodies.some((b) => b.id === id) || doc.groups.some((g) => g.id === id);
      if (!known(a.id)) throw new Error(`no body or group "${String(a.id)}"`);
      const ids = (a.ids as string[]).filter((id) => id !== a.id);
      const missing = ids.find((id) => !known(id));
      if (missing || !ids.length) throw new Error(missing ? `no body or group "${missing}"` : 'nothing to attach');
      const j = attach(doc, newId(), a.id as string, ids, xyz(a.at));
      return { doc: { ...doc, joints: [...doc.joints, j] }, result: j.id };
    },
  },
  detach: {
    doc: 'Ends an attach: its objects move on their own again.',
    params: [{ name: 'id', type: 'id', doc: 'the attach' }],
    run: (doc, a) => {
      if (!doc.joints.some((j) => j.id === a.id && j.kind === 'attach')) throw new Error(`no attach "${String(a.id)}"`);
      return { doc: { ...doc, joints: doc.joints.filter((j) => j.id !== a.id) } };
    },
  },
  deleteJoint: {
    doc: 'Deletes a joint or an attach: what it moved goes back to where it is without it.',
    params: [{ name: 'id', type: 'id', doc: 'the joint' }],
    run: (doc, a) => {
      if (!doc.joints.some((j) => j.id === a.id)) throw new Error(`no joint "${String(a.id)}"`);
      return { doc: { ...doc, joints: doc.joints.filter((j) => j.id !== a.id) } };
    },
  },
  delete: {
    doc: 'Deletes bodies, sketches, work planes and images (a deleted tool body takes its boolean along).',
    params: [{ name: 'ids', type: 'ids', doc: 'what goes' }],
    run: (doc, a) => {
      const gone = new Set(a.ids as string[]);
      const bodies = doc.bodies.filter((b) => !gone.has(b.id)).map((b) => ({ ...b, features: b.features.filter((f) => (f.type !== 'boolean' && f.type !== 'fingers') || !gone.has(f.body)) }));
      return { doc: { ...doc, bodies, joints: jointsWithout(doc.joints, gone), sketches: doc.sketches.filter((s) => !gone.has(s.id)), planes: doc.planes.filter((w) => !gone.has(w.id)), images: doc.images.filter((im) => !gone.has(im.id)) } };
    },
  },
  rename: {
    doc: 'Renames bodies, sketches, groups, work planes, images, drawing pages or drawings: all alike, or, when the name ends in a number or a single letter after a space, counting on in the order given (Leg 1, Leg 2 …; Side A, Side B …).',
    params: [{ name: 'ids', type: 'ids', doc: 'what, in order' }, { name: 'name', type: 'string', doc: 'the new name (the first one\'s)' }],
    run: (doc, a) => {
      const ids = a.ids as string[];
      const to = <T extends { id: string; name: string }>(o: T) => {
        const i = ids.indexOf(o.id);
        return i < 0 ? o : { ...o, name: inSeries(a.name as string, i) };
      };
      return { doc: { ...doc, bodies: doc.bodies.map(to), sketches: doc.sketches.map(to), groups: doc.groups.map(to), planes: doc.planes.map(to), images: doc.images.map(to), ...(doc.sheets ? { sheets: doc.sheets.map((s) => ({ ...to(s), views: s.views.map((v) => (ids.includes(v.id) ? { ...v, name: inSeries(a.name as string, ids.indexOf(v.id)) } : v)) })) } : {}) } };
    },
  },
  color: {
    doc: 'A body’s colour (#rrggbb).',
    params: [{ name: 'id', type: 'id', doc: 'the body' }, { name: 'color', type: 'string', doc: '#rrggbb' }],
    run: (doc, a) => {
      if (!/^#[\da-f]{6}$/i.test(a.color as string)) throw new Error('color: #rrggbb');
      const i = bodyOf(doc, a.id);
      return { doc: withBody(doc, i, { ...doc.bodies[i], color: a.color as string }) };
    },
  },
  material: {
    doc: 'Gives bodies or groups a material (one of the file, or a standard one such as std-wood; none: their group\'s, else their own colour).',
    params: [{ name: 'ids', type: 'ids', doc: 'the bodies and groups' }, { name: 'material', type: 'id', doc: 'its id', optional: true }],
    run: (doc, a) => {
      if (a.material !== undefined && !findMaterial(doc, a.material as string)) throw new Error(`material: no material "${a.material}"`);
      return { doc: assignMaterial(doc, a.ids as string[], a.material as string | undefined) };
    },
  },
  look: {
    doc: 'Changes the look of bodies or groups: a material of the file they share changes, everywhere it is used; else they get a new one of the file. Each value 0 to 1; colours #rrggbb. render: the values go into its own look in renders (the 3D view keeps its look). Returns the material.',
    params: [
      { name: 'ids', type: 'ids', doc: 'the bodies and groups' },
      { name: 'color', type: 'string', doc: '#rrggbb', optional: true },
      { name: 'bump', type: 'number', doc: 'mirror 0, matte 0.5, bumpy 1', optional: true },
      { name: 'reflection', type: 'number', doc: 'how much it mirrors, like metal', optional: true },
      { name: 'translucency', type: 'number', doc: 'solid 0, clear 1', optional: true },
      { name: 'glow', type: 'string', doc: '#rrggbb', optional: true },
      { name: 'glowStrength', type: 'number', doc: 'off 0', optional: true },
      { name: 'surface', type: 'string', doc: `a surface drawn over it: ${SURFACES.map((s) => s.id).join(', ')} (photo scans, brushing straight or radial: rings on top and bottom, measuring grids) or one of the file's own (imported)`, optional: true },
      { name: 'surfaceStrength', type: 'number', doc: 'how much its surface shows, 0 to 1', optional: true },
      { name: 'render', type: 'boolean', doc: 'true: change its look in renders only (it starts as the 3D view\'s look)', optional: true },
    ],
    run: (doc, { ids, render, ...patch }) => {
      if (patch.surface && ![...SURFACES, ...(doc.surfaces ?? [])].some((s) => s.id === patch.surface)) throw new Error(`look: no surface "${patch.surface}"`);
      let next = changeLook(doc, ids as string[], render ? {} : (patch as Partial<MaterialLook>), newId());
      const id = [...next.bodies, ...next.groups].find((x) => (ids as string[]).includes(x.id))?.material;
      // its render look starts as its look in the 3D view
      const viewLook = ({ id: _id, name: _name, image: _image, render: _render, ...look }: Material) => look;
      if (render) next = { ...next, materials: next.materials.map((m) => (m.id === id ? { ...m, render: { ...(m.render ?? viewLook(m)), ...(patch as Partial<MaterialLook>) } } : m)) };
      return { doc: next, result: id };
    },
  },
  parameter: {
    doc: 'Sets a named parameter (a number with a unit, or an expression); any value may use it as $name, in any case (an existing name in other case is the one set).',
    params: [{ name: 'name', type: 'string', doc: 'a name (letters, digits, _); its $ is added' }, { name: 'value', type: 'string', doc: "e.g. '4mm' or '2*$ply'" }],
    run: (doc, a) => {
      if (!/^\$?[a-z_]\w*$/i.test(a.name as string)) throw new Error('parameter: a name of letters, digits and _');
      const name = `$${(a.name as string).replace(/^\$/, '')}`;
      return { doc: { ...doc, params: { ...doc.params, [paramName(doc.params, name) ?? name]: { e: a.value as string, u: doc.units } } } };
    },
  },
  units: {
    doc: 'The units numbers are shown in (values keep their size).',
    params: [{ name: 'units', type: 'enum', values: ['mm', 'cm', 'm', 'in', 'ft'], doc: 'the display unit' }],
    run: (doc, a) => ({ doc: { ...doc, units: a.units as Unit } }),
  },
};

/** `o` with the field at `path` set to `v`: an expression field (or a missing one) takes numbers and text as an expression in its unit, others take `v` as it is. */
function withValue<T>(o: T, path: string[], v: unknown, units: Unit): T {
  const [k, ...rest] = path;
  const now = (o as Record<string, unknown>)[k];
  const expr = !rest.length && (now === undefined || (!!now && typeof now === 'object' && 'e' in now)) && (typeof v === 'number' || typeof v === 'string');
  const next = rest.length ? withValue(now, rest, v, units) : expr ? { e: typeof v === 'number' ? String(+v.toFixed(6)) : v, u: (now as Expr | undefined)?.u ?? units } : v;
  return (Array.isArray(o) ? o.map((x, n) => (n === +k ? next : x)) : { ...o, [k]: next }) as T;
}

/** `doc` with the bodies of `solids` baked (see the `bake` command); sketches of `planes` moved onto their plane. */
export function baked(doc: Doc, solids: Record<string, string>, planes: Record<string, SketchPlacement>): Doc {
  for (const id of Object.keys(solids)) bodyOf(doc, id);
  const gone = bakedAway(doc, Object.keys(solids));
  const once = doc.bodies.map((b): Body => (b.id in solids ? { ...b, link: null, features: [{ id: newId(), type: 'step', source: 'baked', data: solids[b.id] }] } : b));
  const left = unlinkedFrom({ ...doc, bodies: once }, gone);
  return { ...left, bodies: left.bodies.filter((b) => !gone.has(b.id)), joints: jointsWithout(doc.joints, gone), sketches: doc.sketches.map((s) => (planes[s.id] ? { ...s, plane: planes[s.id] } : s)) };
}

/** The tool bodies baking bodies `ids` deletes: those no other body uses any more, then theirs (a linked cut's or finger joint's other body is a part of its own and stays). */
export function bakedAway(doc: Doc, ids: string[]): Set<string> {
  // tool bodies: plain (not linked) booleans' other bodies; any boolean or finger joint uses its other body
  const toolsOf = (b: Body) => b.features.flatMap((f) => (f.type === 'boolean' && !f.linked ? [f.body] : []));
  const uses = (b: Body) => b.features.flatMap((f) => (f.type === 'boolean' || f.type === 'fingers' ? [f.body] : []));
  const once = doc.bodies.map((b): Body => (ids.includes(b.id) ? { ...b, features: [] } : b)); // baked: no steps left
  const gone = new Set<string>();
  for (let next = doc.bodies.filter((b) => ids.includes(b.id)).flatMap(toolsOf); next.length; ) {
    const used = new Set(once.filter((b) => !gone.has(b.id)).flatMap(uses));
    const drop = next.filter((id) => !used.has(id) && !ids.includes(id) && !gone.has(id));
    for (const id of drop) gone.add(id);
    next = once.filter((b) => drop.includes(b.id)).flatMap(toolsOf);
  }
  return gone;
}

/** A fillet or chamfer by rule on a body. */
function finish(doc: Doc, a: Args, mode: 'fillet' | 'chamfer'): Result {
  const i = bodyOf(doc, a.id);
  const f: Feature = { id: newId(), type: 'finish', mode, size: len(a.size), edges: a.edges as 'all' | 'top' | 'bottom' | 'vertical', enabled: true, baked: false, skip: [] };
  return { doc: withBody(doc, i, { ...doc.bodies[i], features: [...doc.bodies[i].features, f] }), result: f.id };
}

/** Runs command `name` on `doc` with `args` (checked first); unknown names and bad input throw with what is wrong. */
export function runCommand(doc: Doc, name: string, args: Args = {}): Result {
  const c = COMMANDS[name];
  if (!c) throw new Error(`no command "${name}" (there are: ${Object.keys(COMMANDS).join(', ')})`);
  check(name, c, args);
  return c.run(doc, args);
}

/** The commands as a list of tool descriptions (for scripts and LLMs): name, what it does, its parameters. */
export const describe = () => Object.entries(COMMANDS).map(([name, c]) => ({ name, doc: c.doc, params: c.params }));

/** `next`, a copy from a worker, reusing what is unchanged from `old`: history stays small, big meshes stay one string. */
export function shared<T>(old: T, next: T): T {
  if (old === next || typeof old !== 'object' || typeof next !== 'object' || !old || !next || Array.isArray(old) !== Array.isArray(next)) return next;
  const [a, b] = [old as Record<string, unknown>, next as Record<string, unknown>];
  const out = (Array.isArray(next) ? [] : {}) as Record<string, unknown>;
  const keys = Object.keys(b);
  let same = keys.length === Object.keys(a).length;
  for (const k of keys) {
    out[k] = shared(a[k], b[k]);
    same &&= out[k] === a[k];
  }
  return same ? old : (out as T);
}
