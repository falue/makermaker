import { cast, getOC, ProjectionCamera, type Edge, type Shape3D } from 'replicad';
import { arcOf, biarcs } from '../doc/profiles';
import type { Cut } from '../io/cutfile';

type V3 = [number, number, number];
type P2 = [number, number];

const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (v: V3): V3 => {
  const l = Math.hypot(...v);
  return [v[0] / l, v[1] / l, v[2] / l];
};

/** The picture's axes seen from `eye` (toward the viewer): x right, y up; world z up, else (seen along z) world x right. */
export function pictureAxes(eye: V3) {
  const e = unit(eye);
  const side = cross([0, 0, 1], e);
  const x = Math.hypot(...side) < 1e-9 ? ([1, 0, 0] as V3) : unit(side);
  return { eye: e, x, y: cross(e, x) };
}

/** Which of OpenCascade's hidden-line results: sharp edges, smooth ones (tangent: Rg1), seams (RgN), outlines; seen or hidden. */
export type LineKind = 'sharp' | 'smooth' | 'seam' | 'outline';

/**
 * OpenCascade's hidden line removal of `shape` seen from `eye`: `each` gets every edge of the kinds asked for (seen, and
 * hidden when `hidden`), in the picture plane (its x and y are the picture's, see `pictureAxes`). Edges are freed after.
 */
export function hiddenLines(shape: Shape3D, eye: V3, kinds: LineKind[], hidden: boolean, each: (edge: Edge, seen: boolean) => void) {
  const oc = getOC();
  const { eye: e, x } = pictureAxes(eye);
  const camera = new ProjectionCamera([0, 0, 0], e, x);
  const algo = new oc.HLRBRep_Algo();
  algo.Add(shape.wrapped, 0);
  const projector = new oc.HLRAlgo_Projector(camera.wrapped);
  algo.Projector(projector);
  algo.Update();
  algo.Hide();
  const shapes = new oc.HLRBRep_HLRToShape(algo);
  const parts = {
    sharp: [() => shapes.VCompound(), () => shapes.HCompound()],
    smooth: [() => shapes.Rg1LineVCompound(), () => shapes.Rg1LineHCompound()],
    seam: [() => shapes.RgNLineVCompound(), () => shapes.RgNLineHCompound()],
    outline: [() => shapes.OutLineVCompound(), () => shapes.OutLineHCompound()],
  };
  for (const k of kinds)
    for (const seen of hidden ? [true, false] : [true]) {
      const part = parts[k][seen ? 0 : 1]();
      if (part.IsNull()) continue;
      for (const edge of cast(part).edges) {
        oc.BRepLib.BuildCurves3d(edge.wrapped);
        each(edge, seen);
        edge.delete();
      }
      part.delete();
    }
  [shapes, projector, algo, camera].forEach((o) => o.delete());
}

/** A drawing's line: a path (arcs exact) or a circle, `hidden`: behind the shape (drawn thin dashed). */
export type DrawLine = Cut & { hidden?: boolean };

/** An edge in the picture plane as a path: straight, an arc (or a whole circle) exact, any other curve as arcs within 1 µm. */
function lineOf(edge: Edge): Cut {
  const at = (t: number): P2 => {
    const p = edge.pointAt(t);
    return [p.x, p.y];
  };
  if (edge.geomType === 'LINE') return { hole: false, pts: [at(0), at(1)], curves: [null], open: true };
  const [a, b] = [at(0), at(1)];
  if (edge.geomType === 'CIRCLE') {
    if (Math.hypot(a[0] - b[0], a[1] - b[1]) < 1e-7) {
      const arc = arcOf(a, at(1 / 3), at(2 / 3));
      if (arc) return { hole: false, pts: [], curves: [], circle: { c: arc.c, r: arc.r } };
    }
    return { hole: false, pts: [a, b], curves: [{ mid: at(0.5) }], open: true };
  }
  const fit = biarcs(at, (t) => {
    const d = edge.tangentAt(t);
    return [d.x, d.y];
  });
  return { hole: false, pts: fit.pts, curves: fit.curves, open: true };
}

/**
 * A drawing view of `shape` seen from `eye` (toward the viewer): its sharp and smooth edges and outlines where they show,
 * and (`hidden`) where they are hidden behind it, in the picture plane (mm; x right, y up, see `pictureAxes`).
 */
export function project(shape: Shape3D, eye: V3, hidden = false): DrawLine[] {
  const out: DrawLine[] = [];
  hiddenLines(shape, eye, ['sharp', 'smooth', 'outline'], hidden, (edge, seen) => {
    const line = lineOf(edge);
    out.push(seen ? line : { ...line, hidden: true });
  });
  return out;
}
