import { zipSync, strToU8 } from 'fflate';
import init from 'replicad-opencascadejs';
import wasmUrl from 'replicad-opencascadejs/wasm?url';
import { exportSTEP, getOC, setOC, type Shape3D } from 'replicad';
import type { Resolved } from '../doc/resolve';
import type { Profile } from '../doc/types';
import { placed, type Place } from '../doc/frames';
import { cutFiles, type Cut, type Label } from '../io/cutfile';
import { legend, type Anchor } from './legend';
import { projectSeeing, type DrawCut, type ViewDrawing } from './drawing';
import { faceOutline, laserPart, withKerf } from './laser';
import { unwrap, type Side, type UnwrapPiece } from './unwrap';
import { answer, Solid, type MeasureAnswer, type MeasureAsk } from './measure';
import { exactSteps, faceLoops, type Exact, type ExactEdge } from './exact';
import { areasOf, buildBody, cosmeticOf, loadImports, meshBody, placeShape, FeatureError, type AreaMesh, type BuildFeature, type BodyMesh, type Finishing } from './build';
import { solidChecks } from './exact';
import { stepsKey } from './key';
import type { SharedSolid } from './clashPool';

/**
 * export: one file per body: stl (binary, placed in the world) or svg / dxf (laser cuts of a flat face: `face`, else
 * its biggest; `kerf` allowed for); step and 3mf: one file with every body as a named part, placed in the world.
 * check: for 3D printing, whether each body is closed, manifold and sound, and its size.
 * share: solids of this worker's bodies as text, for the checking workers (see `ClashPool`).
 * later: bodies whose meshes the client had cached: their solids are built once asked for (see `solidOf`).
 */
export type ExportFile = { name: string; data: ArrayBuffer };
export type ExportFormat = 'stl' | '3mf' | 'obj' | 'svg' | 'dxf' | 'step';
export type ExportBody = { name: string; /** shown on a laser sheet (`name`: for a file) */ label?: string; color: string; features: BuildFeature[]; place: Place; face?: { at: V3; n: V3 }; kerf?: number; /** laser: in the key drawing */ keyed?: boolean };
/** A body unwrapped (see `unwrap`); `error`: why it could not be. */
export type Unwrapped = { name: string; pieces: UnwrapPiece[]; stretch: number; hollow?: boolean; side?: Side; error?: string };
export type PrintCheck = { name: string; closed: boolean; manifold: boolean; sound: boolean; size: V3; error?: string };
type V3 = [number, number, number];
export type Request =
  | { kind: 'build'; bodies: { id: string; features: BuildFeature[] }[]; tolerance: number }
  | { kind: 'later'; bodies: { id: string; features: BuildFeature[] }[] }
  | { kind: 'areas'; id: number; shapes: Resolved<Profile>[] }
  | { kind: 'export'; format: ExportFormat; id: number; bodies: ExportBody[]; apart?: boolean; /** an OBJ's file name, without the extension */ base?: string }
  | { kind: 'check'; id: number; bodies: ExportBody[] }
  | { kind: 'unwrap'; id: number; bodies: (Pick<ExportBody, 'name' | 'features'> & { side?: Side; limit?: number | null })[] }
  | { kind: 'laser'; id: number; bodies: ExportBody[] }
  | { kind: 'legend'; id: number; bodies: Pick<ExportBody, 'features' | 'place'>[]; anchors: (Anchor & { body: number })[] }
  | { kind: 'project'; id: number; bodies: (Pick<ExportBody, 'features' | 'place'> & { /** in steps of 1/4, see main's `opacityStep` */ opacity?: number })[]; eye: V3; right: V3; hidden: boolean; cut: DrawCut | null; perspective: boolean; shadows?: boolean; quick?: boolean }
  | { kind: 'measure'; id: number; asks: MeasureAsk[] }
  | { kind: 'outline'; id: number; features: BuildFeature[]; at: V3; n: V3; frame: { o: V3; x: V3; y: V3 } }
  | { kind: 'faceEdges'; id: number; features: BuildFeature[]; at: V3; n: V3 }
  | { kind: 'share'; id: number; bodies: string[] }
  | { kind: 'forget'; bodies: string[] };
/** `crashed`: OpenCascade crashed (a WebAssembly trap): this worker's memory may be broken. */
export type BodyResult = { id: string; mesh: BodyMesh } | { id: string; error: string; featureId: string; max?: number; crashed?: true };
/** `twin`: built as body `twin` of the same build (a linked copy), mesh and all: the client copies its result. */
export type Built = BodyResult | { id: string; twin: string };
export type Response =
  | { kind: 'build'; results: Built[]; done: boolean }
  /** A shell or coat of body `body` started (`feature`) or ended (null): the client stops a worker stuck in one. */
  | { kind: 'slow'; body: string; feature: string | null }
  | { kind: 'areas'; id: number; areas: AreaMesh[] }
  | { kind: 'export'; id: number; files: ExportFile[]; failed: string[] }
  | { kind: 'check'; id: number; results: PrintCheck[] }
  | { kind: 'unwrap'; id: number; results: Unwrapped[] }
  | { kind: 'laser'; id: number; pieces: Piece[]; failed: string[] }
  | { kind: 'legend'; id: number; piece: Piece | null }
  | { kind: 'project'; id: number; drawing: ViewDrawing }
  | { kind: 'measure'; id: number; answers: MeasureAnswer[] }
  | { kind: 'outline'; id: number; loops: Cut[] }
  | { kind: 'faceEdges'; id: number; loops: ExactEdge[][] }
  | { kind: 'share'; id: number; solids: SharedSolid[] }
  | { kind: 'exact'; results: { id: string; exact: Exact | null }[] };

const PRINT = { tolerance: 0.01, angularTolerance: 0.1 };

/** The bodies built and placed in the world; one that cannot be built is left out. */
const placedShapes = (bodies: Pick<ExportBody, 'features' | 'place'>[]) =>
  bodies.flatMap(({ features, place }) => {
    try {
      return [placeShape(buildBody(features), place)];
    } catch {
      return [];
    }
  });

/** A sheet's piece: its name, cuts and texts (a key's numbers). */
export type Piece = { name: string; cuts: Cut[]; notes?: Label[] };

/** The key drawing of `shapes` (placed) as one more piece, named Key; none when it cannot be drawn. */
function keyPiece(shapes: Shape3D[], anchors: Anchor[]): Piece[] {
  try {
    const key = legend(shapes, anchors);
    return key ? [{ name: 'Key', ...key }] : [];
  } catch {
    return [];
  }
}

/**
 * The laser pieces of `bodies`, named (their label), kerf allowed for; more than one numbered, with a key drawing of
 * them and the numbers on their faces (the last piece); each cut as modelled. Those that cannot be made go into `failed`, with why.
 */
function laserPieces(bodies: ExportBody[], failed: string[]) {
  const pieces: Piece[] = [];
  const anchors: Anchor[] = [];
  const made: ExportBody[] = [];
  for (const body of bodies) {
    const { name, label, features, place, face, kerf, keyed } = body;
    try {
      const { cuts, anchor } = laserPart(features, face);
      pieces.push({ name: label ?? name, cuts: withKerf(cuts, kerf ?? 0) });
      if (keyed) anchors.push({ n: pieces.length, at: placed(place, anchor.at), dir: placed(place, anchor.dir, true) }), made.push(body);
    } catch (e) {
      failed.push(`${label ?? name} (${e instanceof Error ? e.message : `OpenCascade error ${e}`})`);
    }
  }
  if (!made.length) return { pieces };
  // numbered, with a key drawing of the keyed bodies in the world
  const world = placedShapes(made);
  const key = keyPiece(world, anchors);
  for (const s of world) s.delete();
  return { pieces: [...pieces.map((p, i) => ({ ...p, name: `${p.name} ${i + 1}` })), ...key] };
}

/**
 * A placed body's triangles for printing, watertight: each face is meshed alone, and after cuts two faces can place their
 * shared edge's points a hair apart, so points within `near` (mm, 0.01 µm: wider merges surfaces of a sliver that close,
 * making edges of 4 triangles) of each other are merged and triangles that collapse go.
 */
function printMesh(shape: Shape3D, near = 1e-5) {
  const m = shape.mesh(PRINT);
  const points: number[] = [];
  const cells = new Map<string, number[]>(); // merged points by their cell of `near`
  const cell = (p: number[]) => p.map((v) => Math.floor(v / near));
  const remap = Array.from({ length: m.vertices.length / 3 }, (_, i) => {
    const p = [m.vertices[3 * i], m.vertices[3 * i + 1], m.vertices[3 * i + 2]];
    const [x, y, z] = cell(p);
    for (let dx = -1; dx <= 1; dx++)
      for (let dy = -1; dy <= 1; dy++)
        for (let dz = -1; dz <= 1; dz++)
          for (const j of cells.get(`${x + dx},${y + dy},${z + dz}`) ?? []) if (Math.hypot(points[3 * j] - p[0], points[3 * j + 1] - p[1], points[3 * j + 2] - p[2]) <= near) return j;
    const j = points.push(...p) / 3 - 1;
    const key = `${x},${y},${z}`;
    (cells.get(key) ?? cells.set(key, []).get(key)!).push(j);
    return j;
  });
  const triangles: number[] = [];
  for (let t = 0; t < m.triangles.length; t += 3) {
    const [a, b, c] = [remap[m.triangles[t]], remap[m.triangles[t + 1]], remap[m.triangles[t + 2]]];
    if (a !== b && b !== c && a !== c) triangles.push(a, b, c);
  }
  return { points, triangles };
}

/** A binary STL of `mesh` (see `printMesh`), each triangle with its normal. */
function stlOf({ points, triangles }: { points: number[]; triangles: number[] }): ArrayBuffer {
  const n = triangles.length / 3;
  const out = new DataView(new ArrayBuffer(84 + 50 * n));
  out.setUint32(80, n, true);
  const at = (k: number) => [points[3 * k], points[3 * k + 1], points[3 * k + 2]];
  for (let t = 0; t < n; t++) {
    const [a, b, c] = [at(triangles[3 * t]), at(triangles[3 * t + 1]), at(triangles[3 * t + 2])];
    const [u, v] = [b.map((x, i) => x - a[i]), c.map((x, i) => x - a[i])];
    const normal = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const len = Math.hypot(...normal) || 1;
    [...normal.map((x) => x / len), ...a, ...b, ...c].forEach((x, i) => out.setFloat32(84 + 50 * t + 4 * i, x, true));
  }
  return out.buffer;
}

/** A 3MF file (millimetres) of placed bodies, each its own named object. */
function threeMf(parts: { name: string; points: number[]; triangles: number[] }[]) {
  const esc = (t: string) => t.replace(/[<>&"]/g, (c) => `&#${c.charCodeAt(0)};`);
  const objects = parts.map((p, i) => {
    const vs = Array.from({ length: p.points.length / 3 }, (_, k) => `<vertex x="${p.points[3 * k]}" y="${p.points[3 * k + 1]}" z="${p.points[3 * k + 2]}"/>`).join('');
    const ts = Array.from({ length: p.triangles.length / 3 }, (_, k) => `<triangle v1="${p.triangles[3 * k]}" v2="${p.triangles[3 * k + 1]}" v3="${p.triangles[3 * k + 2]}"/>`).join('');
    return `<object id="${i + 1}" name="${esc(p.name)}" type="model"><mesh><vertices>${vs}</vertices><triangles>${ts}</triangles></mesh></object>`;
  });
  const model = `<?xml version="1.0" encoding="UTF-8"?>
<model unit="millimeter" xml:lang="en-US" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02">
<resources>${objects.join('')}</resources>
<build>${parts.map((_, i) => `<item objectid="${i + 1}"/>`).join('')}</build>
</model>`;
  return zipSync({
    '[Content_Types].xml': strToU8('<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/></Types>'),
    '_rels/.rels': strToU8('<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>'),
    '3D/3dmodel.model': strToU8(model),
  });
}

/**
 * An OBJ of placed bodies (millimetres, Y up as OBJ files are read: our Z up turned), each its own named object in a
 * material of its colour, and that material file (`base`.mtl, which the OBJ names); faces flat, no normals.
 */
function objOf(parts: { name: string; color: string; points: number[]; triangles: number[] }[], base: string): { obj: string; mtl: string } {
  const material = (c: string) => `colour_${c.replace('#', '')}`;
  const out = [`# makermaker, millimetres`, `mtllib ${base}.mtl`];
  let first = 1;
  for (const p of parts) {
    out.push(`o ${p.name.replace(/\s+/g, '_') || 'body'}`, `usemtl ${material(p.color)}`);
    for (let k = 0; k < p.points.length; k += 3) out.push(`v ${+p.points[k].toFixed(5)} ${+p.points[k + 2].toFixed(5)} ${+(-p.points[k + 1]).toFixed(5)}`);
    for (let k = 0; k < p.triangles.length; k += 3) out.push(`f ${p.triangles[k] + first} ${p.triangles[k + 1] + first} ${p.triangles[k + 2] + first}`);
    first += p.points.length / 3;
  }
  const rgb = (c: string) => [1, 3, 5].map((i) => (parseInt(c.slice(i, i + 2), 16) / 255).toFixed(4)).join(' ');
  const mtl = [...new Set(parts.map((p) => p.color))].map((c) => `newmtl ${material(c)}\nKd ${rgb(c)}\nKa 0 0 0\nKs 0 0 0\nd 1\nillum 1`).join('\n\n');
  return { obj: `${out.join('\n')}\n`, mtl: `${mtl}\n` };
}

const ready = init({ locateFile: () => wasmUrl }).then(setOC);

/** The last good solid of each body, for measuring (without its mesh: the view has that); linked copies share one. */
const solids = new Map<string, Solid>();
const users = new Map<Solid, number>();
/** Body `id`'s solid is `solid` now (none: forgotten); one no body has any more is freed. */
function keepSolid(id: string, solid?: Solid) {
  const old = solids.get(id);
  if (solid) solids.set(id, solid), users.set(solid, (users.get(solid) ?? 0) + 1);
  else solids.delete(id);
  if (!old) return;
  const left = users.get(old)! - 1;
  if (left) users.set(old, left);
  else users.delete(old), old.delete();
}

/** Bodies whose solids are built only once asked for (`later`), by id. */
const deferred = new Map<string, BuildFeature[]>();
/** Body `id`'s solid, built first if it was left for later; none if it has none (or cannot be built). */
async function solidOf(id: string): Promise<Solid | undefined> {
  const features = deferred.get(id);
  if (features) {
    await loadImports(features);
    if (deferred.get(id) === features) {
      deferred.delete(id);
      const finishing: Finishing = { bases: [], edges: [] };
      try {
        keepSolid(id, new Solid(buildBody(features, finishing)));
      } catch {
        // as a failed build: no solid
      } finally {
        for (const b of finishing.bases) b.delete();
      }
    }
  }
  return solids.get(id);
}

/** Builds running, and when the last one ended: exact numbers wait till builds rest (see `exactsWait`). */
let building = 0;
let built = 0;
const exactsWait = 150;
/** Builds still working out exact numbers; the last done marks 'exacts done' (for DevTools and scripts/bench-open.mjs). */
let exacting = 0;

self.onmessage = async ({ data }: MessageEvent<Request>) => {
  await ready;
  void handle(data);
};

async function handle(data: Request) {
  if (data.kind === 'later') {
    for (const { id, features } of data.bodies) keepSolid(id), deferred.set(id, features);
    return;
  }
  if (data.kind === 'forget') {
    for (const id of data.bodies) {
      deferred.delete(id);
      keepSolid(id);
    }
    return;
  }
  if (data.kind === 'share') {
    const by = new Map<Solid, string[]>();
    for (const id of data.bodies) {
      const solid = await solidOf(id).catch(() => undefined);
      if (solid) by.set(solid, [...(by.get(solid) ?? []), id]);
    }
    // one that cannot be written is left out of the check
    const solids = [...by].flatMap(([solid, ids]) => {
      try {
        return [{ ids, brep: solid.shape.serialize() }];
      } catch {
        return [];
      }
    });
    return postMessage({ kind: 'share', id: data.id, solids } satisfies Response);
  }
  if (data.kind === 'measure') {
    for (const ask of data.asks) await solidOf(ask.body);
    const answers = data.asks.map((ask) => {
      const solid = solids.get(ask.body);
      try {
        return solid ? answer(solid, ask) : null;
      } catch {
        return null;
      }
    });
    return postMessage({ kind: 'measure', id: data.id, answers } satisfies Response);
  }
  if (data.kind === 'areas') {
    let areas: AreaMesh[] = [];
    try {
      areas = areasOf(data.shapes);
    } catch {
      // invalid shapes have no areas
    }
    return postMessage({ kind: 'areas', id: data.id, areas } satisfies Response, { transfer: areas.map((a) => a.tris.buffer) });
  }
  if (data.kind === 'check') {
    for (const b of data.bodies) await loadImports(b.features);
    const results = data.bodies.map(({ name, features, place }): PrintCheck => {
      let shape: Shape3D | undefined;
      try {
        shape = placeShape(buildBody(features), place);
        const check = new (getOC().BRepCheck_Analyzer)(shape.wrapped, true, false, false);
        const sound = check.IsValid();
        check.delete();
        const [lo, hi] = shape.boundingBox.bounds;
        return { name, ...solidChecks(shape), sound, size: [0, 1, 2].map((k) => hi[k] - lo[k]) as V3 };
      } catch (e) {
        return { name, closed: false, manifold: false, sound: false, size: [0, 0, 0], error: (e as Error).message };
      } finally {
        shape?.delete();
      }
    });
    return postMessage({ kind: 'check', id: data.id, results } satisfies Response);
  }
  if (data.kind === 'outline') {
    await loadImports(data.features);
    let loops: Cut[] = [];
    try {
      loops = faceOutline(data.features, data.at, data.n, data.frame);
    } catch {
      // no flat face there: no outline
    }
    return postMessage({ kind: 'outline', id: data.id, loops } satisfies Response);
  }
  if (data.kind === 'faceEdges') {
    await loadImports(data.features);
    let loops: ExactEdge[][] = [];
    try {
      const shape = buildBody(data.features);
      try {
        loops = faceLoops(shape, data.at, data.n);
      } finally {
        shape.delete();
      }
    } catch {
      // it cannot be built: no edges
    }
    return postMessage({ kind: 'faceEdges', id: data.id, loops } satisfies Response);
  }
  if (data.kind === 'laser') {
    for (const b of data.bodies) await loadImports(b.features);
    const failed: string[] = [];
    return postMessage({ kind: 'laser', id: data.id, ...laserPieces(data.bodies, failed), failed } satisfies Response);
  }
  if (data.kind === 'legend') {
    for (const b of data.bodies) await loadImports(b.features);
    // anchors given in their body's coordinates
    const shapes = placedShapes(data.bodies);
    const anchors = data.anchors.map(({ body, at, dir, folds, ...rest }) => {
      const place = data.bodies[body].place;
      return { ...rest, at: placed(place, at), dir: placed(place, dir, true), folds: folds?.map((f) => ({ pts: f.pts.map((p) => placed(place, p)), normals: f.normals.map((ns) => ns.map((n) => placed(place, n, true)) as [V3, V3]) })) };
    });
    const piece = keyPiece(shapes, anchors)[0] ?? null;
    for (const s of shapes) s.delete();
    return postMessage({ kind: 'legend', id: data.id, piece } satisfies Response);
  }
  if (data.kind === 'project') {
    for (const b of data.bodies) await loadImports(b.features);
    const shapes = placedShapes(data.bodies);
    let drawing: ViewDrawing = { lines: [], hatch: [], holes: [], corners: [] };
    if (shapes.length) {
      try {
        drawing = projectSeeing(shapes, data.bodies.map((b) => b.opacity ?? 1), data.eye, data.hidden, data.cut, data.right, data.perspective, data.shadows, data.quick, JSON.stringify([data.bodies.map((b) => [b.features, b.place]), data.cut]));
      } catch {
        // nothing to draw
      }
    }
    for (const s of shapes) s.delete();
    return postMessage({ kind: 'project', id: data.id, drawing } satisfies Response);
  }
  if (data.kind === 'unwrap') {
    for (const b of data.bodies) await loadImports(b.features);
    const results = data.bodies.map(({ name, features, side, limit }): Unwrapped => {
      let shape: Shape3D | undefined;
      try {
        shape = buildBody(features);
        return { name, ...unwrap(shape, side, limit) };
      } catch (e) {
        return { name, pieces: [], stretch: 0, error: e instanceof Error ? e.message : `OpenCascade error ${e}` };
      } finally {
        shape?.delete();
      }
    });
    return postMessage({ kind: 'unwrap', id: data.id, results } satisfies Response);
  }
  if (data.kind === 'export') {
    for (const b of data.bodies) await loadImports(b.features);
    const files: ExportFile[] = [];
    const failed: string[] = [];
    if (data.format === '3mf' || data.format === 'obj') {
      const parts: { name: string; color: string; points: number[]; triangles: number[] }[] = [];
      for (const { name, color, features, place } of data.bodies) {
        let shape: Shape3D | undefined;
        try {
          shape = placeShape(buildBody(features), place);
          parts.push({ name, color, ...printMesh(shape) });
        } catch {
          failed.push(name);
        } finally {
          shape?.delete();
        }
      }
      if (parts.length && data.format === '3mf') files.push({ name: 'model', data: threeMf(parts).buffer as ArrayBuffer });
      else if (parts.length) {
        // the OBJ and its material file, named in full (it names the other)
        const { obj, mtl } = objOf(parts, data.base ?? 'model');
        files.push({ name: `${data.base ?? 'model'}.obj`, data: strToU8(obj).buffer as ArrayBuffer }, { name: `${data.base ?? 'model'}.mtl`, data: strToU8(mtl).buffer as ArrayBuffer });
      }
      return postMessage({ kind: 'export', id: data.id, files, failed } satisfies Response, { transfer: files.map((f) => f.data) });
    }
    if (data.format === 'step') {
      const parts: { shape: Shape3D; name: string; color: string }[] = [];
      for (const { name, color, features, place } of data.bodies)
        try {
          parts.push({ shape: placeShape(buildBody(features), place), name, color });
        } catch {
          failed.push(name);
        }
      if (parts.length) files.push({ name: 'model', data: await exportSTEP(parts, { unit: 'mm' }).arrayBuffer() });
      for (const p of parts) p.shape.delete();
      return postMessage({ kind: 'export', id: data.id, files, failed } satisfies Response, { transfer: files.map((f) => f.data) });
    }
    if (data.format === 'svg' || data.format === 'dxf') {
      const { pieces } = laserPieces(data.bodies, failed);
      for (const f of cutFiles(pieces, data.format, data.apart)) files.push({ name: f.name, data: new TextEncoder().encode(f.text).buffer as ArrayBuffer });
      return postMessage({ kind: 'export', id: data.id, files, failed } satisfies Response, { transfer: files.map((f) => f.data) });
    }
    for (const { name, features, place } of data.bodies) {
      let shape;
      try {
        shape = placeShape(buildBody(features), place);
        files.push({ name, data: stlOf(printMesh(shape)) });
      } catch {
        failed.push(name);
      } finally {
        shape?.delete();
      }
    }
    return postMessage({ kind: 'export', id: data.id, files, failed } satisfies Response, { transfer: files.map((f) => f.data) });
  }
  // a long build shows as it goes: what is ready goes out every so often
  const { tolerance } = data;
  const start = performance.now();
  building++;
  let results: Built[] = [];
  let sent = performance.now();
  const send = (done: boolean) => {
    const transfer = results.flatMap((r) => ('mesh' in r ? Object.values(r.mesh).flatMap((a) => (ArrayBuffer.isView(a) ? [a.buffer as ArrayBuffer] : [])) : []));
    postMessage({ kind: 'build', results, done } satisfies Response, { transfer });
    results = [];
    sent = performance.now();
  };
  const build = ({ id, features }: Extract<Request, { kind: 'build' }>['bodies'][number]): BodyResult => {
    const finishing: Finishing = { bases: [], edges: [] };
    try {
      const shape = buildBody(features, finishing, (feature) => postMessage({ kind: 'slow', body: id, feature } satisfies Response));
      try {
        const mesh = { ...meshBody(shape, finishing, tolerance, false), cosmetic: cosmeticOf(features) };
        getOC().BRepTools.Clean(shape.wrapped, true);
        keepSolid(id, new Solid(shape));
        return { id, mesh };
      } catch (err) {
        shape.delete();
        throw err;
      }
    } catch (err) {
      const crashed = err instanceof WebAssembly.RuntimeError || (err as Error).cause instanceof WebAssembly.RuntimeError ? { crashed: true as const } : {};
      // a crash's own words ("null function", "unreachable") say nothing about the design: said plainly, kept in brackets
      const said = (m: string) => (crashed.crashed ? `OpenCascade crashed building it, an error inside it, not in the design; changing this step a little (a size, a pick) usually gets past it (${m})` : m);
      // not a step's: where it came from too (the function it was in), for a bug report
      const where = err instanceof Error ? /at (?:\S+\.)?([\w$]+) /.exec(err.stack?.split('\n')[1] ?? '')?.[1] : undefined;
      return err instanceof FeatureError ? { id, error: said(err.message), featureId: err.featureId, max: err.max, ...crashed } : { id, error: said(`${err}${where ? ` (in ${where})` : ''}`), featureId: '', ...crashed };
    } finally {
      for (const b of finishing.bases) b.delete();
    }
  };
  // the same steps (linked copies: their source's) are built once: the others share its solid, and the client its mesh
  const made = new Map<string, string>();
  const keys = data.bodies.map((b) => stepsKey(b.features));
  const [seen, twice] = [new Set<string>(), new Set<string>()];
  for (const k of keys) (seen.has(k) ? twice : seen).add(k);
  // exact numbers still to work out: from a solid, for it and its twins (each with the solid it got)
  type Due = { solid: Solid; later: NonNullable<BodyMesh['later']>; to: { id: string; solid: Solid }[] };
  const due: Due[] = [];
  const dueOf = new Map<string, Due>();
  for (const b of data.bodies) deferred.delete(b.id);
  for (const [i, b] of data.bodies.entries()) {
    await loadImports(b.features);
    const key = keys[i];
    const twin = made.get(key);
    let result: Built;
    if (twin) {
      const solid = solids.get(twin);
      if (solid) keepSolid(b.id, solid);
      result = { id: b.id, twin };
      dueOf.get(key)?.to.push({ id: b.id, solid: solids.get(b.id)! });
    } else {
      result = build(b);
      if (twice.has(key)) made.set(key, b.id);
      if ('mesh' in result && result.mesh.later) {
        const d = { solid: solids.get(b.id)!, later: result.mesh.later, to: [{ id: b.id, solid: solids.get(b.id)! }] };
        due.push(d);
        if (twice.has(key)) dueOf.set(key, d);
      }
    }
    results.push(result);
    if (performance.now() - sent > 400) send(false);
  }
  send(true);
  [building, built] = [building - 1, performance.now()];
  // timings, only the latest kept: a mark 'exacts done' tells all of this and before is done
  performance.clearMeasures('build');
  performance.clearMarks('exacts done');
  performance.measure('build', { start });
  exacting++;
  // the exact numbers after all meshes (a change shows sooner), in steps; none for a body built again or gone meanwhile
  // (its solid replaced: dropped midway). A new build (the next lot, a drag's next step) goes first: these go on once
  // builds rested `exactsWait` ms, and let messages in every so often
  let exacts: { id: string; exact: Exact | null }[] = [];
  let [posted, paused] = [performance.now(), 0];
  for (const d of due) {
    const steps = exactSteps(d.solid.shape, d.later.faces, d.later.edges);
    let exact: Exact | null | undefined;
    for (let step; exact === undefined; ) {
      while (building || performance.now() - built < exactsWait || performance.now() - paused > 30) await new Promise((next) => setTimeout(next)), (paused = performance.now());
      if (solids.get(d.to[0].id) !== d.solid) {
        steps.return(null);
        break;
      }
      if ((step = steps.next()).done) exact = step.value;
    }
    if (exact === undefined) continue;
    exacts.push(...d.to.filter((t) => solids.get(t.id) === t.solid).map((t) => ({ id: t.id, exact })));
    if (performance.now() - posted < 400) continue;
    postMessage({ kind: 'exact', results: exacts } satisfies Response);
    [exacts, posted] = [[], performance.now()];
  }
  if (exacts.length) postMessage({ kind: 'exact', results: exacts } satisfies Response);
  if (--exacting === 0) performance.mark('exacts done');
};
