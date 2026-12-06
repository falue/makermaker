import type { DimStyle } from './dims';
import type { ViewDrawing } from '../kernel/drawing';
import type { TextStyle } from './text';

export type Unit = 'mm' | 'cm' | 'm' | 'in' | 'ft';

/** What a side of a line or polygon was told, its points following when a parameter changes: length, angle in degrees from `base` (radians), an arc's diameter. */
export type SideSize = { l?: Expr; deg?: Expr; base?: number; d?: Expr };

/** User-entered expression; bare numbers mean unit `u`, the display unit at entry time. */
export interface Expr {
  e: string;
  u: Unit;
}

export type BasePlane = 'xy' | 'xz' | 'yz';

/** Where an extrusion's shapes lie (body-local): a base plane of the body, or the end face of an earlier extrude feature. */
/** `start`: an extrusion's start face (at its plane, or as far back as it reaches), not its end. */
export type SketchPlane = { kind: 'base'; axis: BasePlane; offset: Expr } | { kind: 'cap'; feature: string; start?: true };

/**
 * Where a sketch object lies: a base plane (world); the end face of a body's extrude feature, or the side face made by
 * straight side `edge` of one of its shapes (`flip`: the face looks into the shape, a hole wall; both move with the
 * body and follow the feature); or a fixed plane in the
 * world (any other flat face; x, y in the plane, n = x × y); a work plane or a picture (`image`): on it, following it;
 * a drawing sheet: on its paper (mm, from its bottom left), shown only in the Drawings workspace.
 */
export type SketchPlacement =
  | { kind: 'base'; axis: BasePlane; offset: Expr }
  | { kind: 'cap'; body: string; feature: string; start?: true }
  | { kind: 'side'; body: string; feature: string; shape: string; edge: number; flip: boolean }
  /** `group`: o, x, y and n count in that group's frame (moving and turning with it), else in the world. */
  | { kind: 'plane'; o: [number, number, number]; x: [number, number, number]; y: [number, number, number]; n: [number, number, number]; group?: string }
  | { kind: 'work'; plane: string }
  | { kind: 'image'; image: string }
  | { kind: 'sheet'; sheet: string };

/** How a side bends, in plane coordinates (mm): a bezier curve's two handles, or a round arc through `mid`. */
export type Curve = { c1: [number, number]; c2: [number, number] } | { mid: [number, number] };

/**
 * A shape in sketch plane coordinates: rect, circle and regular polygon (`ngon`: `sides` corners on diameter `d`)
 * centred on x, y; polygon corners in mm; `line`: an open line through its points (mm), never extruded. `rot` (degrees) turns rect and ngon around their centre and a polygon around
 * the centre of its corners. `curves`: per side (from each point to the next; a polygon's last back to its first) how it bends: null straight.
 */
export type Profile = (
  | { id: string; kind: 'rect'; x: Expr; y: Expr; w: Expr; h: Expr; r: Expr; rot: Expr; rs?: Expr[] }
  | { id: string; kind: 'circle'; x: Expr; y: Expr; d: Expr }
  | { id: string; kind: 'ngon'; x: Expr; y: Expr; d: Expr; sides: Expr; rot: Expr; r?: Expr; rs?: Expr[] }
  | { id: string; kind: 'polygon'; pts: [number, number][]; curves?: (Curve | null)[]; sizes?: (SideSize | null)[]; r: Expr; rot: Expr; rs?: Expr[] }
  /** `z`: each point's height off the sketch plane (none: all 0); such a 3D line has straight sides only. */
  | { id: string; kind: 'line'; pts: [number, number][]; curves?: (Curve | null)[]; sizes?: (SideSize | null)[]; z?: number[] }
) & {
  /** A construction line: drawn dashed, snapped to, never extruded. */
  construction?: boolean;
  /** The sub-group of its sketch group it is in (none: directly in the sketch group). */
  group?: string;
  /** Its look on a drawing page (a sketch on a sheet; left out: the page's thin black line). */
  pen?: LinePen;
};

/** A drawn line's look on a page: width (mm), colour, dashed or dotted, arrowheads at an open line's start and end. */
export type LinePen = { width?: number; color?: string; dash?: 'dashed' | 'dotted' | 'dashdot'; start?: boolean; end?: boolean };

/** A group of shapes inside a sketch group; `parent`: the sub-group it is in (null: directly in the sketch group). */
export type ShapeGroup = { id: string; name: string; parent: string | null };

/**
 * A sketch group: shapes on one plane, in nested sub-groups (`groups`). Extrusions can use its shapes and follow their
 * changes.
 */
export interface Sketch {
  id: string;
  name: string;
  /** The group of objects it is in (null: none). */
  group: string | null;
  plane: SketchPlacement;
  shapes: Profile[];
  groups: ShapeGroup[];
  visible: boolean;
  /** Patterns of its shapes, in the order made: their copies follow the originals. */
  patterns?: SketchPattern[];
}

/**
 * Copies of sketch shapes `of` that follow them (see `patterned`): `copies`, per copy in pattern order, its shapes' ids
 * as in `of`, as many as its values ask for (parameters too). Grid: `pcs` along X / Y (negative: the other way), `gap`
 * between copies (`overall`: from the first's start to the last's end), each copy turned `turn`° more around the
 * originals' middle. Around: `count` with the originals over `angle`° (360: evenly all round) around plane point `at`;
 * `turn`: the copies turn with it. Counts and degrees are numbers in mm Exprs, as a revolve's angle.
 */
export type SketchPattern = { id: string; of: string[]; copies: string[][] } & ({ mode: 'grid'; pcs: [Expr, Expr]; gap: [Expr, Expr]; overall: boolean; turn: Expr } | { mode: 'around'; count: Expr; angle: Expr; at: [number, number]; turn: boolean });

/** Which edges a finish takes: by rule, or picked ones (`pts`: per edge, points along it in body coordinates). */
/** Picked edges: polylines where they were picked and, per polyline, the normals of the faces that met there: they find the edge again when an edit moves it. */
export type EdgeRule = 'all' | 'top' | 'bottom' | 'vertical' | { pts: [number, number, number][][]; normals?: [number, number, number][][] };

/**
 * An area of a sketch: inside all `in` shapes and outside all `out` shapes (shape ids); with `at`: the face that lines
 * (and the shapes they reach) enclose around that point (see `lineFaces`); with `piece`: of several pieces such an area
 * falls into (a circle across a rectangle), the one around that point.
 */
export interface Area {
  in: string[];
  out: string[];
  at?: [number, number];
  piece?: [number, number];
}

/**
 * Shapes taken from a sketch (linked; `areas`: only these areas of them, else shapes inside shapes are holes), or kept
 * in the feature itself (own; an unlinked copy).
 */
export type ExtrudeSource =
  | { kind: 'sketch'; sketch: string; shapes: string[]; areas?: Area[] }
  | { kind: 'own'; plane: SketchPlane | FramePlane; profiles: Profile[]; areas?: Area[] }; // a frame: in body coordinates, fixed (its sketch was deleted)

/**
 * Rounds or chamfers the edges its rule picks, except `skip` (body points on edges taken out one by one). Unbaked it
 * runs last, so it also finishes edges made later (by booleans); baked it stays where it is in the list.
 */
export type FinishFeature = { id: string; type: 'finish'; mode: 'fillet' | 'chamfer'; size: Expr; edges: EdgeRule; enabled: boolean; baked: boolean; skip: [number, number, number][] };

/** A ball with diameter `d` centred on x, y, z (body coordinates). */
export type SphereFeature = { id: string; type: 'sphere'; x: Expr; y: Expr; z: Expr; d: Expr };

/** Joins, cuts or intersects with another body (the tool body: stays editable, normally hidden). */
/**
 * `free`: its tool body was dragged elsewhere in the object list: it is listed there, and stays a tool in every other way.
 * `linked`: the other body stays an ordinary body, seen and moved on its own, and this one is cut where it is.
 * `grow`: the tool counts this much bigger all round, so a gap stays: a clearance.
 * `along`: all that joint's way Min to Max counts, so the two pass each other, wherever the joint is now.
 */
export type BooleanFeature = { id: string; type: 'boolean'; op: BooleanOp; body: string; free?: boolean; linked?: boolean; grow?: Expr; along?: string };
export type BooleanOp = 'union' | 'subtract' | 'intersect';

/**
 * An imported mesh (stays a mesh: no CAD operations on it yet): triangles as base64 data, `vertices` float32 xyz and
 * `triangles` uint32 corner indices (z up), times `scale`; `source`: the file it came from.
 */
/** A mesh read from a file: base64 float xyz `vertices`, uint32 `triangles`, `uvs` (float u, v per vertex: where its material's picture lies) if it had a texture. */
export type MeshFeature = { id: string; type: 'mesh'; source: string; vertices: string; triangles: string; uvs?: string; scale: Expr };

/** A solid read from a STEP file (`data`: the file's text, in mm); `source`: the file it came from. */
export type StepFeature = { id: string; type: 'step'; source: string; data: string };

/** Shapes turned `angle` degrees around `axis`, a line in their sketch plane (through `at` along `dir`, plane coordinates). */
export type RevolveFeature = { id: string; type: 'revolve'; source: ExtrudeSource; axis: { at: [number, number]; dir: [number, number] }; angle: Expr; mode: 'add' | 'cut' };

/**
 * A solid through closed sketch shapes in order (`ruled`: straight between them, else smooth); a line's outline: the
 * lines it closed with when picked (`lines`, itself among them).
 */
export type LoftFeature = { id: string; type: 'loft'; sections: { sketch: string; shape: string; lines?: string[] }[]; ruled: boolean };

/** A closed sketch shape (`profile`, its middle on the path's start, square to it) swept along a line or shape outline (`path`). */
export type SweepFeature = { id: string; type: 'sweep'; profile: { sketch: string; shape: string }; path: { sketch: string; shape: string } };

/** Hollows the body to walls `thickness` thick, its faces at `open` (body points on them) taken away. */
export type ShellFeature = { id: string; type: 'shell'; thickness: Expr; open: [number, number, number][] };
/**
 * The body made thicker all round by `thickness`, its corners `sharp` (a box stays a box) or `round` (the same distance
 * everywhere); faces `exclude`d stay where they are (a point on or over one, and its outward normal, body-local).
 * `skin`: only what it adds is left, hollow where the body was.
 */
export type CoatFeature = { id: string; type: 'coat'; thickness: Expr; corners: 'sharp' | 'round'; exclude: { at: [number, number, number]; n: [number, number, number] }[]; skin?: boolean };

/**
 * Copies of bodies and groups `of` (the Pattern tool) that follow them: `copies`, per copy in pattern order, the pairs
 * [original, copy] of every body and group copied (`of` and what is inside them). As many as its values ask for
 * (parameters too), each placed in the world where its original is, moved by the pattern. Grid: `pcs` along X / Y / Z
 * (negative: the other way), `gap` between copies (`overall`: from the first's start to the last's end) counting from
 * `size`, the originals' size when it was set (mm), each copy turned `turn`° more around `mid` (world). Around: `count`
 * with the originals over `angle`° (360: evenly all round) around the world axis through `at` along `dir`; `turn`:
 * the copies turn with it, else they only move (by `mid`). `linked`: its copies are linked copies. Counts and degrees
 * are numbers in mm Exprs, as a revolve's angle.
 */
export type BodyPattern = { id: string; of: string[]; copies: [string, string][][]; linked: boolean; mid: [number, number, number] } & (
  | { mode: 'grid'; pcs: [Expr, Expr, Expr]; gap: [Expr, Expr, Expr]; overall: boolean; turn: Expr; size: [number, number, number] }
  | { mode: 'around'; count: Expr; angle: Expr; at: [number, number, number]; dir: [number, number, number]; turn: boolean }
);
/** The body mirrored across a plane (body-local: through `o`, normal `n`). */
export type MirrorFeature = { id: string; type: 'mirror'; o: [number, number, number]; n: [number, number, number] };

/** The body scaled evenly by factor `by` (1.5: 150 %; an expression of parameters too) from point `at` (body-local). */
export type ScaleFeature = { id: string; type: 'scale'; at: [number, number, number]; by: Expr };

/**
 * A real thread (body-local): along `dir` from `at` (the middle of a hole's or shaft's end), `length` long, on the
 * round surface of radius `r` (a hole's: `inside`, cut outward into its wall; a shaft's: cut inward), with the ISO
 * basic profile of major diameter `d` and `pitch` per turn; `size`: the listed size it was set from (see threads.ts).
 */
/** A thread on a round face (body-local axis from `at` along `dir`); `modeled`: its groove cut into the solid, else cosmetic (only drawn, the hole at tap-drill size: CNC drawings and tapping). */
export type ThreadFeature = { id: string; type: 'thread'; at: [number, number, number]; dir: [number, number, number]; r: number; inside: boolean; size: string; d: Expr; pitch: Expr; length: Expr; modeled: boolean };

/**
 * A face bulged out smoothly (or dented in), its rim kept: a flat face through body point `at` (`mid`: its middle, `half`: half its size along x / y / z, `n`: its
 * outward normal), a
 * round one (body-local axis from `at` along `dir`, radius `r`, `length` long; `shaft`: material inside, else a hole),
 * or closed sketch shapes (a solid of its own on their plane). `peak` is the high point (x, y, z) from the face's
 * middle (body-local): its part along the face's normal is the height (negative: a dent), the rest moves it across the
 * face (a round face: along its axis; its distance from the axis, less the radius, is the height). `fullness` sets the
 * curve, -4 (pointy) to 4 (flat topped): 0 a pillow, 1 a dome.
 */
export type BulgeFeature = {
  id: string;
  type: 'bulge';
  on: { kind: 'face'; at: [number, number, number]; mid: [number, number, number]; half: [number, number, number]; n: [number, number, number] } | { kind: 'round'; at: [number, number, number]; dir: [number, number, number]; r: number; length: number; shaft: boolean } | { kind: 'sketch'; sketch: string; shapes: string[] };
  fullness: Expr;
  peak: [Expr, Expr, Expr];
};

/**
 * A finger joint with another body: where the two overlap is cut into `count` fingers across its longest side (`width`
 * set above 0: fingers exactly that long from the overlap's low end, the rest at the other end; `from` set: from that
 * point (world) both ways), every other one taken from each body, so they interlock. Both bodies have one; the `first`
 * keeps the first finger, and its count, width, point and `clearance` (the gap between mating fingers, half from each side; none: 0) count for both.
 */
export type FingersFeature = { id: string; type: 'fingers'; body: string; count: Expr; width: Expr; from: [number, number, number] | null; first: boolean; clearance?: Expr };

/** Any flat face (body point `at` on it, outward normal `n`, body-local) pushed or pulled `distance` along `n`: the face extruded and joined, or cut in. */
export type PushFeature = { id: string; type: 'push'; at: [number, number, number]; n: [number, number, number]; distance: Expr };

/**
 * A round face (a hole's wall or a shaft's side, `inside`: a hole; body-local axis from `at` along `dir`, `length` long,
 * radius `r` as picked) at Ø `d`: a hole too wide filled, too narrow drilled (0: filled up); a shaft too thick turned down, too thin built up.
 */
export type DiameterFeature = { id: string; type: 'diameter'; at: [number, number, number]; dir: [number, number, number]; r: number; length: number; inside: boolean; d: Expr };

/**
 * A flat face (body point `at` on it, outward normal `n`, body-local) drafted: turned `angle` degrees about its hinge
 * (a line in its plane from `axis.at` along `axis.dir`), its far side inward (negative: outward).
 */
export type DraftFeature = { id: string; type: 'draft'; at: [number, number, number]; n: [number, number, number]; axis: { at: [number, number, number]; dir: [number, number, number] }; angle: Expr };

/**
 * A body in separate pieces (solids, after a cut or a boolean) keeps only piece `index`: the pieces in the order of
 * their boxes' middles along x, then y, then z.
 */
export type PieceFeature = { id: string; type: 'piece'; index: number };

export type Feature =
  /** Shapes pushed along the plane normal by `depth` (`flip`: the other way, so H stays positive; negative: the other way too), or through everything. */
  /** `back`: how far it also reaches behind its sketch plane (none: 0). */
  | { id: string; type: 'extrude'; source: ExtrudeSource; depth: Expr; flip?: true; back?: Expr; mode: 'add' | 'cut'; through: boolean }
  | SphereFeature
  | BooleanFeature
  | FinishFeature
  | MeshFeature
  | StepFeature
  | SplitFeature
  | RevolveFeature
  | LoftFeature
  | SweepFeature
  | ShellFeature
  | CoatFeature
  | MirrorFeature
  | ScaleFeature
  | ThreadFeature
  | BulgeFeature
  | PushFeature
  | DiameterFeature
  | DraftFeature
  | FingersFeature
  | PieceFeature;

/**
 * A cut: keeps one side (`side` 1: where the cutter's normal points, a line's left, a closed shape's inside; -1: the
 * other) of a plane (body-local through `o`, normal `n`, `x` along it; moved `offset` along its normal, then turned
 * `turn` degrees around `axis`: a line through `at` along `dir`, none: its own x through its moved `o`), of a sketch shape cut straight through along its sketch's normal (linked;
 * a line moved `offset` to its left), or of a ball or cylinder (side 1: its inside; body-local, a ball centred on `c`,
 * a cylinder from `c` `h` mm along `dir`; diameter `d`, its radius grown by `offset`).
 */
export interface SplitFeature {
  id: string;
  type: 'split';
  cutter: { kind: 'plane'; o: [number, number, number]; x: [number, number, number]; n: [number, number, number]; turn: Expr; axis: { at: [number, number, number]; dir: [number, number, number] } | null; offset: Expr } | { kind: 'shape'; sketch: string; shape: string; offset: Expr } | { kind: 'sphere'; c: [number, number, number]; d: Expr; offset: Expr } | { kind: 'cylinder'; c: [number, number, number]; dir: [number, number, number]; h: number; d: Expr; offset: Expr };
  side: 1 | -1;
}

/** A cut as the kernel builds it: a plane, or a shape on a frame (body-local), with the side kept. */
export type SplitIn = {
  id: string;
  type: 'split';
  cutter: SplitFeature['cutter'] | { kind: 'frame'; frame: { o: [number, number, number]; x: [number, number, number]; y: [number, number, number]; n: [number, number, number] }; profile: Profile; offset: Expr };
  side: 1 | -1;
};

/** A plane given directly (body-local): a sketch on another body's face. */
export type FramePlane = { kind: 'frame'; o: [number, number, number]; x: [number, number, number]; y: [number, number, number]; n: [number, number, number] };

/** An extrusion with its plane and shapes at hand, as the kernel builds it. */
export type ExtrudeIn = {
  id: string;
  type: 'extrude';
  plane: SketchPlane | FramePlane;
  profiles: Profile[];
  areas?: Area[];
  depth: Expr;
  back?: Expr;
  mode: 'add' | 'cut';
  through: boolean;
};
/** A revolve with its plane and shapes at hand, as the kernel builds it. */
export type RevolveIn = Omit<RevolveFeature, 'source'> & { plane: SketchPlane | FramePlane; profiles: Profile[]; areas?: Area[] };
/** A loft with each shape on its frame (body-local), as the kernel builds it. */
export type LoftIn = { id: string; type: 'loft'; sections: { frame: Omit<FramePlane, 'kind'>; profile: Profile }[]; ruled: boolean };
/** A sweep with its path on its frame (body-local), as the kernel builds it. */
export type SweepIn = { id: string; type: 'sweep'; profile: Profile; path: { frame: Omit<FramePlane, 'kind'>; profile: Profile } };
/** A bulge with sketch shapes on their frame (body-local), as the kernel builds it. */
export type BulgeIn = Omit<BulgeFeature, 'on'> & { on: Exclude<BulgeFeature['on'], { kind: 'sketch' }> | { kind: 'frame'; frame: Omit<FramePlane, 'kind'>; profiles: Profile[] } };
export type BuildIn = ExtrudeIn | SphereFeature | FinishFeature | StepFeature | SplitIn | RevolveIn | LoftIn | SweepIn | ShellFeature | CoatFeature | MirrorFeature | ScaleFeature | ThreadFeature | BulgeIn | PushFeature | DiameterFeature | DraftFeature | PieceFeature;

export interface Body {
  id: string;
  name: string;
  /** The group it is in (null: none); its position counts from the group's origin. */
  group: string | null;
  /** Its own turn about its origin, degrees around the group's X, then Y, then Z. */
  rotation: { rx: Expr; ry: Expr; rz: Expr };
  /** Display colour (#rrggbb). */
  color: string;
  visible: boolean;
  position: [Expr, Expr, Expr];
  features: Feature[];
  /** A tool body folded into its body's boolean step: not listed or shown, kept as it is (unfolding lists it again). */
  folded?: boolean;
  /** Its own origin (body coordinates: mm, degrees around X, then Y, then Z): what its card's Position and Rotation show and set; none: its place. */
  origin?: { at: [number, number, number]; turn: [number, number, number] };
  /**
   * A linked copy: the body whose steps it shares (editing them edits all its copies); its own `features` come after
   * them (a mirror, say). Null: its own design.
   */
  link: string | null;
  /** Its place among its group's groups and bodies in the object list (none: after the groups, as listed). */
  order?: number;
  /** Its material (none: its group's, else its own colour). */
  material?: string;
  /**
   * Where its material's overlay lies (body coordinates, as `origin`): its middle (the rings' too; none: the middle
   * of its box), its X along grain and grooves, its Z the rings' axis. None: the middle of its box, unturned.
   */
  surfaceAt?: { at?: [number, number, number]; turn: [number, number, number] };
}

/** Custom section plane (world coordinates): keeps the side `normal` points to, cut at `origin` moved `offset` along it, turned `turn` degrees around `axis` (none: a line in the plane through that point). */
export interface Section {
  id: string;
  name: string;
  origin: [number, number, number];
  normal: [number, number, number];
  offset: Expr;
  turn?: Expr;
  axis?: { at: [number, number, number]; dir: [number, number, number] } | null;
  enabled: boolean;
}

/**
 * Groups organise bodies, sketches and other groups. `origin` parent: contents count from the parent's origin;
 * custom: from `position` (in the parent), turned by `rotation` (degrees around the parent's X, then Y, then Z), so
 * contents are edited unturned. Hiding a group hides its contents without changing their own eyes.
 */
export interface Group {
  id: string;
  name: string;
  parent: string | null;
  visible: boolean;
  origin: { kind: 'parent' } | { kind: 'custom'; position: [Expr, Expr, Expr]; rotation: { rx: Expr; ry: Expr; rz: Expr } };
  /** Its place among its parent's groups and bodies in the object list (none: first, as listed). */
  order?: number;
  /** The material of its contents that have none of their own. */
  material?: string;
}

/**
 * Pictures laid over a material's own values (see `MaterialLook.surface`), each a file shipped with the app
 * (src/viewer/surfaces) by its name, or a data URL. `mm`: they repeat every this many mm. `orm`: roughness green,
 * metalness blue. Colour and `orm` are details around mid-grey, laid by hard light over the material's own values
 * (mid-grey leaves them); `over`: its colour multiplies the material's instead (dirt, grids: white leaves it).
 * `brushed`: its `orm` scales the material's roughness and metalness, highlights stretch across x; radial: rings on
 * the faces along z. `sides`: the faces not along z take this colour instead (MDF's darker edges, plywood's plies),
 * repeating every its `mm`.
 */
export interface SurfacePictures {
  id: string;
  name: string;
  mm: number;
  color?: string;
  orm?: string;
  normal?: string;
  over?: boolean;
  brushed?: 'straight' | 'radial';
  sides?: { color: string; mm: number };
}

/**
 * What a surface looks like. `bump`: mirror (0) over matte (0.5) to bumpy (1); `reflection`: how much it mirrors what
 * is around it, in its colour, like metal; `translucency` runs 0 to 1, `glowStrength` 0 to about 1.26 (4 times the light of 1).
 */
export interface MaterialLook {
  color: string;
  bump: number;
  reflection: number;
  translucency: number;
  glow: string;
  glowStrength: number;
  /** A picture on it (a data URL; an imported mesh's texture), tinted by its colour. */
  image?: string;
  /** Its surface (`SurfacePictures.id`) over its own values. */
  surface?: string;
  /** How much its surface shows (0 to 1, over its own values); none: all of it. */
  surfaceStrength?: number;
  /** How it looks in renders, when not the same as in the 3D view (its picture stays the one above). */
  render?: Omit<MaterialLook, 'render' | 'image'>;
}

/** A look with a name, saved in the file. */
export interface Material extends MaterialLook {
  id: string;
  name: string;
}

/**
 * The sun (degrees above the horizon and around Z from +X; three's light intensity) and the light from all around.
 * `followCamera`: the sun stays behind the camera, 45° to its side, `sunAround` unused. `cameraOn`: a light from the
 * camera too, `cameraLight` strong. `standard`: all this is left aside for `DEFAULT_LIGHT`.
 */
export interface Light {
  sunHeight: number;
  sunAround: number;
  sun: number;
  sunColor: string;
  ambient: number;
  ambientColor: string;
  followCamera: boolean;
  cameraOn: boolean;
  cameraLight: number;
  standard: boolean;
}

/** A picture of all around (equirectangular, about 2:1), as a data URL. */
export interface PhotoSphere {
  id: string;
  name: string;
  data: string;
}

/** A camera as it was: enough to render the same picture again with newer model data. */
export interface CameraState {
  ortho: boolean;
  position: [number, number, number];
  target: [number, number, number];
  up: [number, number, number];
  /** Perspective: vertical field of view (degrees); ortho: visible height (mm). */
  fov: number;
  height: number;
  /** Picture size in px. */
  size: [number, number];
}

/**
 * A background around the horizon: colour stops from straight up (`at` 0) to straight down (`at` 1), blended over
 * `band` degrees above and below the horizon (looking further up or down shows only the end colours). One colour:
 * solid, and renders get a floor of it that catches the shadows. `photo`: a photo sphere of the document instead,
 * turned by `turn` degrees (the stops show if it is gone).
 */
export interface Backdrop {
  stops: { color: string; at: number }[];
  band: number;
  photo?: { id: string; turn: number };
}

/** A nice render: when, from where, on which background, and a small picture taken when it was asked for. */
/** Where files of one kind are saved: see `Doc.exportTo`. */
export type ExportTo = 'beside' | 'folder' | 'picked' | 'downloads';
/** What is saved: renders, drawings (pages), laser, unwrap, 3D print and STEP files. */
export type ExportKind = 'renders' | 'drawings' | 'laser' | 'unwrap' | 'print' | 'step';

export interface RenderShot {
  id: string;
  at: string;
  camera: CameraState;
  background: Backdrop;
  /** PNG data URL, about 320 px wide. */
  thumbnail: string;
  /** Its picture's shape (see `ASPECTS`); none: 16:9. */
  aspect?: string;
  /** Its number in the file's names (`<file>_render_<n>_<when>.png`), counting up from 1. */
  n?: number;
  /** Small data URLs of its pictures, newest first (rendered again: the older ones stay below); `nice`: path traced, else a snapshot. */
  results: { at: string; preview: string; nice: boolean }[];
}

/**
 * A work plane (world): its base frame (`o`, `x`, `y` in it, normal `n`: where it was made), then through its `points`
 * (one: turned around its axis until it passes through it; two: through both; three: through all three), else turned
 * `turn` degrees around its `axis` (null: its own x through `o`); moved `offset` along its normal last (see
 * `workFrame`). `mode` is how it was made: on a face, along an edge (its `axis`; then a point or a turn), or through
 * three points. Shown green: a rectangle around `hull` (world points: the face's corners, the edge's ends) and its
 * points, a margin on each side; `rect` once its sides were dragged (its own coordinates: u0, v0, u1, v1), grown only
 * to keep its points on it. Sketches go on it and follow it.
 */
export interface WorkPlane {
  id: string;
  name: string;
  o: [number, number, number];
  x: [number, number, number];
  y: [number, number, number];
  n: [number, number, number];
  offset: Expr;
  turn: Expr;
  axis: { at: [number, number, number]; dir: [number, number, number] } | null;
  points: [Expr, Expr, Expr][];
  mode: 'face' | 'edge' | 'points';
  hull: [number, number, number][];
  rect: [number, number, number, number] | null;
  visible: boolean;
}

/**
 * A picture placed as a reference, on a plane (`frame`, world: its middle at the origin, its x along x), `width` mm
 * wide (its height from its pixels), seen through by `opacity`; `key`: a colour shown transparent (as far off as
 * `tolerance`, 0–1); a PNG's own transparency is kept. `data`: the file as a data URL.
 */
export interface ImageRef {
  id: string;
  name: string;
  data: string;
  frame: { o: [number, number, number]; x: [number, number, number]; y: [number, number, number]; n: [number, number, number] };
  width: number;
  opacity: number;
  key: string | null;
  tolerance: number;
  visible: boolean;
}

/** Paper sizes of drawing sheets (see `PAPERS` in src/doc/sheets.ts). */
export type Paper = 'A4' | 'A3' | 'A2' | 'A1' | 'A0' | 'Letter' | 'Tabloid';
/** Where a drawing view looks from (world front: looking along +y, z up); `iso`: from the front right above. */
export type ViewDir = 'front' | 'back' | 'top' | 'bottom' | 'left' | 'right' | 'iso';

/**
 * A title block of drawing pages, at the border's bottom right: its size, lines, texts and pictures (mm from its bottom
 * left; a preset's lines; edited, its lines are sketches on its own page, placement `sheet` with its id). In its texts
 * {title} is the page's name, {scale}, {sheet}, {sheets} and {date} are filled in; any other {variable} is a value each
 * page types (`Sheet.fields`). The presets are built in (`PRESETS` in src/doc/sheets.ts); one edited is kept in the
 * design under its id.
 */
export interface TitleBlock {
  id: string;
  name: string;
  size: [number, number];
  lines: [[number, number], [number, number]][];
  texts: SheetText[];
  images: PageImage[];
  /** The page's border (ISO 5457) drawn with it. */
  border: boolean;
}

/** A font added to a design: its name in the lists, its file (TrueType or OpenType) in base64. */
export interface FontFile {
  id: string;
  name: string;
  data: string;
  format: 'truetype' | 'opentype';
}

/** A picture on a page (a title block's: from its bottom left): its bottom left corner and size (mm), the picture as a data URL (SVG, PNG or JPG). */
export interface PageImage {
  id: string;
  at: [number, number];
  size: [number, number];
  src: string;
}

/**
 * A drawing sheet (a page of the Drawings tab): paper, title block, views of bodies, texts. Lines drawn on it are
 * sketches placed on it. Paper mm, y up from its bottom left corner.
 */
export interface Sheet {
  id: string;
  name: string;
  paper: Paper;
  landscape: boolean;
  /** Its title block's id (see `TitleBlock`). */
  titleBlock: string;
  /** Its title block's values, by variable (left out: the variable's default, see `FIELDS` in src/doc/sheets.ts). */
  fields: Record<string, string>;
  /** Left out of the PDF and the page count. */
  hidden: boolean;
  views: SheetView[];
  texts: SheetText[];
  dims: Dimension[];
  /** Decimal places its dimensions show and their style (left out: the document's). */
  decimals?: number;
  dimStyle?: DimStyle;
  /** Pictures on it (dropped onto the paper). */
  images?: PageImage[];
  /** Its border (ISO 5457) drawn (left out: as its title block has it). */
  border?: boolean;
  /** Where its title block's bottom left lies (paper mm; left out: in the border's bottom right corner). */
  blockAt?: [number, number];
  /** Section lines (see `SectionMark`). */
  marks?: SectionMark[];
  /** A linear scale shown (a bar per scale its straight drawings have, stacked), its bottom left there (paper mm). */
  scaleBar?: { at: [number, number] };
  /** Groups of what lies on it (ids of drawings, texts, dimensions, pictures, section lines): selected and moved as one. */
  groups?: string[][];
  /** A title block's own page while it is edited (never kept): its paper is the block (`size`), its texts and pictures the block's. */
  block?: boolean;
  size?: [number, number];
}

/**
 * A dimension on a page (ISO 129, see src/doc/dims.ts), measuring drawing `view`: `linear` between `pts` (two points,
 * model mm in its picture, snapped to its corners and centres again when it is drawn: the value follows the model),
 * along `dir` (horizontal, vertical, or along the two), its line `offset` paper mm off the first point; `diameter` /
 * `radius` of the circle or arc around `pts[0]` (`r`: its radius as picked, model mm), its leader out to `at` (paper
 * mm from the centre); `angle` between two straight lines (`pts`: two ends each, picture mm), its arc through `at`
 * (paper mm from where they meet). `pts3`: a linear one between two corners of the model (world mm): their true distance, along
 * the line between them as drawn (a turned or angled drawing's too), following them as it turns.
 */
export interface Dimension {
  id: string;
  view: string;
  kind: 'linear' | 'diameter' | 'radius' | 'angle';
  pts: [number, number][];
  pts3?: [number, number, number][];
  dir: 'h' | 'v' | 'aligned';
  offset: number;
  r: number;
  at: [number, number];
  /** Decimal places its value shows and its style (left out: its drawing's). */
  decimals?: number;
  dimStyle?: DimStyle;
  /** Between model corners: which of the model axes its extension lines may run along it takes (0: the one most across; Tab while placing it). */
  slant?: number;
  /** The chain or cumulative series it was made in: they are selected and moved together. */
  chain?: string;
  /** Its own text, {value} the measurement (see `dimLabel`; left out: the measurement as it is, "Ø{value}", "R{value}", a thread's size). */
  text?: string;
  /** Its value moved off its place by this (paper mm; dragged by itself while the dimension is selected). */
  textShift?: [number, number];
  /** A linear one's extension lines: each one's start this much further from its point (paper mm; below 0 nearer), by its handle. */
  gaps?: [number, number];
}

/**
 * A view on a sheet (a drawing): bodies seen from `dir`, `scale` paper mm per model mm (0.5: 1:2), the middle of what it
 * shows at `at`; `hiddenLines`: hidden edges drawn too, thin dashed. Which bodies: the nearest of a body and its groups
 * listed in `show` or `hide` decides, none listed: `fresh` (new objects show). `locked`: its lines as they were when it
 * was locked, the model's changes not taken; null: it follows the model. `cut`: its own section; `joints`: its own
 * joint positions (degrees or mm, by joint id; one left out: where the model has it). `group`: whose axes it is seen
 * along (front, top … of that group as turned now); null: the world's. `orbit`: turned from where `dir` looks (degrees
 * around up, then around its right); `perspective`: seen in perspective, else straight (orthographic).
 */
export interface SheetView {
  id: string;
  /** Its own name (none: from what it shows and where it looks from); its section lines on other drawings show it. */
  name?: string;
  dir: ViewDir;
  scale: number;
  at: [number, number];
  hiddenLines: boolean;
  show: string[];
  hide: string[];
  fresh: boolean;
  locked: ViewDrawing | null;
  cut: ViewCut;
  joints: Record<string, number>;
  group: string | null;
  orbit: [number, number];
  perspective: boolean;
  /** Its faces shaded grey by how they face the light (top left), under its lines. */
  shadows?: boolean;
  /**
   * With shadows, the light grey squircle behind it: its box (picture mm from its middle, so it moves and scales with
   * it) as moved or sized on the page; left out: round its faces by itself; false: none (deleted).
   */
  backdrop?: [number, number, number, number] | false;
  /** Decimal places its dimensions show and their style (left out: its page's). */
  decimals?: number;
  dimStyle?: DimStyle;
  /**
   * A detail view: the circle around picture point `c` (model mm), `r` model mm, of view `of` again, at its own scale,
   * that point at `at`; `link`: a line from the circle on `of` to it; `ring: false`: no circle drawn round it.
   */
  detail?: { of: string; c: [number, number]; r: number; link: boolean; ring?: boolean };
  /** What it shows moved within it (picture mm; Space + drag); `crop`: its frame (x0, y0, x1, y1 from `at`, in picture mm at its scale; its box's edges dragged), only what lies inside drawn. */
  pan?: [number, number];
  crop?: [number, number, number, number];
  /** Not on the page (nor in its PDF), its eye in the Drawings tab off. */
  hidden?: boolean;
  /** The picture point its middle stays on (set when objects are shown or hidden in it, so it stays where it is; left out: the middle of what it shows). */
  mid?: [number, number];
  /** Bands cut out of it (a long part's middle): picture mm `from`–`to` across its x (`h`) or y (`v`); what lies beyond moves up to a gap, break lines mark it, dimensions keep the true length. */
  breaks?: { dir: 'h' | 'v'; from: number; to: number }[];
}

/**
 * A section line (ISO 128-40) on drawing `on`, where drawing `of`'s section (its `axis` range's low end, `end` 0, or
 * high end) cuts what it shows: thin dash-dot, thick at its ends, arrows looking at what is kept, at each the name of
 * drawing `of` (none: `letter`).
 * Drawn while that section is there; made with it, deleted on its own.
 */
export interface SectionMark {
  id: string;
  of: string;
  on: string;
  axis: 'x' | 'y' | 'z';
  end: 0 | 1;
  letter: string;
}

/** A drawing's section, as the Section view drawer sets it: per axis the range kept (world mm, null: open), inverted (what lies outside kept), and the custom sections switched on (`Doc.sections` ids). */
export interface ViewCut {
  sections: Record<'x' | 'y' | 'z', [number | null, number | null]>;
  inverted: Record<'x' | 'y' | 'z', boolean>;
  custom: string[];
}

/**
 * A text on a sheet or in a title block: where it stands (its first line's baseline: the left end, its middle or right
 * end by its alignment), what it says ({variables} and $parameters filled in, see `filled`), how it looks.
 */
export interface SheetText extends TextStyle {
  id: string;
  at: [number, number];
  text: string;
  /** A label's arrow tip: a leader from it to the text, which stands on a line; paper mm, or picture mm of drawing `on` (it moves with it). */
  leader?: [number, number];
  on?: string;
  /** A label's elbow, where its leader bends (paper mm from its `at`: it moves with the text); none: the leader runs straight to the text's line. */
  elbow?: [number, number];
  /** How high its box is at least (paper mm, a frame's padding in; set by H): it grows down. */
  height?: number;
}

/**
 * A joint: `parent` (a body or group) stays, `children` (bodies or groups) move with it and along the joint: a hinge
 * turns them around `axis`, a slider moves them along it (a line through `at` along `dir`, in the parent's
 * coordinates); `value` (degrees or mm, between `min` and `max`) is where they are now, only a placement (their bodies are built as with every joint at 0);
 * playing it runs from `min` to `max` `speed` times as fast as the play time set in Settings. A revolve turns around
 * `axis` endlessly, clockwise seen from the tip of `dir`: `value` its angle (0–360°), `speed` its turns per minute
 * (negative: the other way), `min` and `max` unused. An attach does not move:
 * its parent and children move and turn as one, whichever of them moves; `axis.at` is its anchor, where it shows;
 * `min`, `max`, `value`, `speed` and `axis.dir` are unused.
 */
export interface Joint {
  id: string;
  name: string;
  kind: 'hinge' | 'slider' | 'revolve' | 'attach';
  parent: string;
  children: string[];
  axis: { at: [number, number, number]; dir: [number, number, number] };
  min: Expr;
  max: Expr;
  value: Expr;
  speed: Expr;
}

/** A background of the 3D view and its renders: the theme's grey, two colours meeting sharply at the horizon, a sky preset (`sky`: its index), or a photo sphere (`turn`: degrees). */
export type ViewBackground = { mode: 'solid' | 'colours' | 'sky' | 'photo'; top: string; bottom: string; sky: number; photo: string | null; turn: number };

export interface Doc {
  schema: 39;
  units: Unit;
  /** Decimal places dimensions on its pages show and their style (left out: this computer's, see Settings); a page, drawing or dimension may have its own. */
  decimals?: number;
  dimStyle?: DimStyle;
  params: Record<string, Expr>;
  bodies: Body[];
  sketches: Sketch[];
  groups: Group[];
  /** Patterns of bodies and groups, in the order made: their copies follow them (see `patternedBodies`). */
  bodyPatterns?: BodyPattern[];
  sections: Section[];
  joints: Joint[];
  planes: WorkPlane[];
  images: ImageRef[];
  materials: Material[];
  /** Surfaces its materials use besides `SURFACES` (imported with them), their pictures as data URLs. */
  surfaces?: SurfacePictures[];
  photos: PhotoSphere[];
  /** Renders (snapshots and nice ones), newest first. */
  renders: RenderShot[];
  /** The light its renders take (none: the default one). */
  renderLight?: RenderLight;
  /** The laser export's kerf and the Unwrap export's Max stretch (%), as typed in their panels (none: 0 and 5). */
  cutting?: { kerf?: string; stretch?: string };
  /**
   * Where each kind of file is saved (this browser remembers the folders): next to the document, in its folder next to
   * it (named in Settings → Export: ./renderings, ./laser …), a picked folder, or Downloads; `name` as shown. None
   * chosen: its folder once the design is saved, else Downloads.
   */
  exportTo?: Partial<Record<ExportKind, { kind: ExportTo; name: string; path?: string[] }>>;
  /** How it was looked at when saved (written only into the file, see main's `save`). */
  views?: Views;
  /** Its shapes' reference points as chosen (by shape id; -1, 0, 1 per own axis), written only into the file as `views`. */
  shapeRefs?: Record<string, [number, number]>;
  /** The lists' folds (see `folded` in main), written only into the file as `views`. */
  folded?: string[];
  /** Its background (3D view and renders); set when it is first opened, from the background last chosen. */
  background?: ViewBackground;
  /** Drawing sheets (none: no drawings yet). */
  sheets?: Sheet[];
  /** Title blocks made or edited (the presets as built in otherwise). */
  titleBlocks?: TitleBlock[];
  /** The drawing page open last (the Drawings switch opens it again). */
  openSheet?: string;
  /** Fonts added for texts (from the system or a file), kept in the design so its pages look the same anywhere. */
  fonts?: FontFile[];
}

/** The main camera, the extra views beside it (each: from where, its visual style, its camera, its own section: null ends open, its explode) and where their borders lie. */
export interface Views {
  camera: CameraState;
  layout: { x: number; rows: Record<string, number[]> };
  views: { kind: string; mode: string; look?: { n: [number, number, number]; at: [number, number, number] }; ortho: boolean; position: [number, number, number]; target: [number, number, number]; height: number; zoom: number; live?: boolean; section?: { sections: Record<'x' | 'y' | 'z', [number | null, number | null]>; inverted: Record<'x' | 'y' | 'z', boolean> }; explode?: { amount: [number, number, number]; axis: number; depth: number } }[];
}

/** The light of renders (`same`: the 3D view's instead), and their haze: fast by depth (0 to 1), and real fog in the path tracer (0 to 10). */
export type RenderLight = Light & { same: boolean; haze: number; fog: number };
