import type { Frame } from './frames';
import { closedLoop, lifted } from './profiles';
import type { Resolved } from './resolve';
import type { BooleanFeature, BuildIn, Feature, FingersFeature, MeshFeature, Sketch, SketchPlacement } from './types';

/** An extrusion as the kernel takes it: `flip` turned into a depth the other way. */
function signed(f: Resolved<Extract<Feature, { type: 'extrude' }>>) {
  const { flip, ...rest } = f;
  return flip ? { ...rest, depth: -rest.depth } : rest;
}

/**
 * A feature as the kernel builds it: an own extrusion as it is, a linked one with its sketch's plane and chosen
 * shapes. A sketch on a face (or a fixed plane) uses that frame (`faceOf`, in this body's coordinates; undefined
 * while the face's body is not built yet: then null, try again later); on this body's own end face it follows the
 * feature directly. `flip` turns into a depth the other way. A string says why it cannot be built. A cut by a shape
 * and a bulge take their sketch where it is in the world (`cutterFrame`); a loft's and a sweep's shapes lie in the
 * body's group's coordinates (`sectionFrame`), so the body's own position and turn move and turn them.
 */
export function toBuild(
  feature: Resolved<Exclude<Feature, BooleanFeature | MeshFeature | FingersFeature>>,
  body: string,
  sketches: Map<string, Resolved<Sketch>>,
  faceOf: (placement: Exclude<Resolved<SketchPlacement>, { kind: 'base' }>) => Frame | undefined,
  cutterFrame: (sketch: Resolved<Sketch>) => Frame | undefined = () => undefined,
  sectionFrame: (sketch: Resolved<Sketch>) => Frame | undefined = cutterFrame,
): Resolved<BuildIn> | string | null {
  if (feature.type === 'split') {
    // a sketch shape cuts where the sketch is in the world (`cutterFrame`: its plane in this body's coordinates)
    const c = feature.cutter;
    if (c.kind !== 'shape') return feature;
    const sketch = sketches.get(c.sketch);
    const profile = sketch?.shapes.find((s) => s.id === c.shape);
    if (!sketch || !profile) return 'its cutting shape was deleted';
    const frame = cutterFrame(sketch);
    if (!frame) return null;
    return { ...feature, cutter: { kind: 'frame', frame, profile, offset: c.offset } };
  }
  if (feature.type === 'loft') {
    const sections = [];
    for (const { sketch: id, shape } of feature.sections) {
      const sketch = sketches.get(id);
      const found = sketch?.shapes.find((s) => s.id === shape);
      if (!sketch || !found) return 'one of its shapes was deleted';
      // a line: with the lines it meets end to end, one closed outline
      const loop = found.kind === 'line' && closedLoop(sketch.shapes.flatMap((q) => (q.kind === 'line' && !q.construction && !lifted(q) ? [q] : [])), shape);
      if (found.kind === 'line' && !loop) return 'the lines of one of its outlines no longer close';
      const profile = loop ? { id: shape, kind: 'polygon' as const, pts: loop.pts, ...(loop.curves ? { curves: loop.curves } : {}), r: 0, rot: 0 } : found;
      const frame = sectionFrame(sketch);
      if (!frame) return null;
      sections.push({ frame, profile });
    }
    return { ...feature, sections };
  }
  if (feature.type === 'sweep') {
    const shape = (q: { sketch: string; shape: string }) => sketches.get(q.sketch)?.shapes.find((s) => s.id === q.shape);
    const [profile, path] = [shape(feature.profile), shape(feature.path)];
    const sketch = sketches.get(feature.path.sketch);
    if (!profile || !path || !sketch) return 'its profile or path was deleted';
    const frame = sectionFrame(sketch);
    return frame ? { ...feature, profile, path: { frame, profile: path } } : null;
  }
  if (feature.type === 'bulge') {
    const on = feature.on;
    if (on.kind !== 'sketch') return { ...feature, on };
    const sketch = sketches.get(on.sketch);
    const profiles = on.shapes.map((id) => sketch?.shapes.find((s) => s.id === id)).filter((s) => s && !s.construction && s.kind !== 'line');
    if (!sketch || !profiles.length) return 'its shapes were deleted';
    const frame = cutterFrame(sketch);
    return frame ? { ...feature, on: { kind: 'frame', frame, profiles: profiles as Resolved<Sketch>['shapes'] } } : null;
  }
  if (feature.type !== 'extrude' && feature.type !== 'revolve') return feature;
  const { source, ...rest } = feature.type === 'extrude' ? signed(feature) : feature;
  if (source.kind === 'own') return { ...rest, plane: source.plane, profiles: source.profiles, areas: source.areas };
  const sketch = sketches.get(source.sketch);
  if (!sketch) return 'its sketch was deleted';
  // a shape deleted from the sketch is left out: an area it cut out of grows over where it was, one made of it goes;
  // one turned into a construction line no longer bounds its areas (an area inside only such lines goes)
  const has = (id: string) => sketch.shapes.some((s) => s.id === id);
  const bounds = (id: string) => sketch.shapes.some((s) => s.id === id && !s.construction);
  const kept = source.areas?.filter((a) => a.in.every(has));
  const found = source.shapes.filter(has).map((id) => sketch.shapes.find((s) => s.id === id));
  if (!found.length || kept?.length === 0) return 'its shapes were deleted from its sketch';
  // construction lines never extrude, open lines only where they close areas picked (else also when a shape became one later)
  const lined = source.areas?.some((a) => a.at);
  const profiles = found.filter((s) => !s!.construction && (lined || s!.kind !== 'line'));
  const areas = kept
    ?.map((a) => (a.in.every(bounds) && a.out.every(bounds) ? a : { ...a, in: a.in.filter(bounds), out: a.out.filter(bounds) }))
    .filter((a) => a.at || a.in.length);
  if (!profiles.length || areas?.length === 0) return 'its shapes are all construction or open lines';
  const p = sketch.plane;
  const plane = p.kind === 'base' ? p : p.kind === 'cap' && p.body === body ? ({ kind: 'cap' as const, feature: p.feature, ...(p.start ? { start: true as const } : {}) }) : faceOf(p);
  if (!plane) return null;
  return { ...rest, plane: 'kind' in plane ? plane : { kind: 'frame', ...plane }, profiles: profiles as Resolved<Sketch>['shapes'], areas };
}
