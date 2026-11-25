import type { BodyPattern, Doc, Expr, Body, Group, Joint, Profile, Sketch, Feature, Unit, Material, WorkPlane, Sheet, SheetView, SheetText, Dimension } from './types';
import { PLAIN_TEXT } from './text';

export const ex = (e: string | number, u: Unit = 'mm'): Expr => ({ e: String(e), u });

export const newId = () => crypto.randomUUID().slice(0, 8);

/** No turn. */
export const unturned = () => ({ rx: ex(0), ry: ex(0), rz: ex(0) });

export const newFinish = (u: Unit): Feature => ({
  id: newId(),
  type: 'finish',
  mode: 'fillet',
  size: ex(1, u),
  edges: 'top',
  enabled: true,
  baked: false,
  skip: [],
});

const rect = (w: number, h: number): Profile => ({ id: newId(), kind: 'rect', x: ex(0), y: ex(0), w: ex(w), h: ex(h), r: ex(0), rot: ex(0) });
const circle = (x: number, y: number, d: number): Profile => ({ id: newId(), kind: 'circle', x: ex(x), y: ex(y), d: ex(d) });
const ground = { kind: 'base', axis: 'xy', offset: ex(0) } as const;
/** A body pulled up from own shapes on its ground plane. */
const solid = (name: string, color: string, at: [number, number, number], profiles: Profile[], depth: number | string, group: string | null = null): Body => ({
  id: newId(),
  name,
  group,
  rotation: unturned(),
  link: null,
  color,
  visible: true,
  position: [ex(at[0]), ex(at[1]), ex(at[2])],
  features: [{ id: newId(), type: 'extrude', source: { kind: 'own', plane: ground, profiles }, depth: ex(depth), mode: 'add', through: false }],
});

/** A test piece for a group's own origin: turned around all three axes, a box and a pin inside (selecting one: grid, origin and view cube follow it). */
function turnedGroup(): { group: Group; bodies: Body[] } {
  const group: Group = { id: newId(), name: 'Turned group', parent: null, visible: true, origin: { kind: 'custom', position: [ex(0), ex(-210), ex(40)], rotation: { rx: ex(20), ry: ex(30), rz: ex(40) } } };
  return { group, bodies: [solid('Turned box', '#a9c4d8', [0, 0, 0], [rect(40, 30)], 20, group.id), solid('Turned pin', '#e3d48f', [12, 0, 20], [circle(0, 0, 10)], 25, group.id)] };
}

/** Test pieces for single-edge finishes: a block with one vertical edge chamfered, one with one top edge rounded. */
function edgeTests(): Body[] {
  const one = (mode: 'fillet' | 'chamfer', size: number, pts: [number, number, number][]) => ({ id: newId(), type: 'finish' as const, mode, size: ex(size), edges: { pts: [pts] }, enabled: true, baked: false, skip: [] });
  const block = (name: string, color: string, x: number, finish: ReturnType<typeof one>): Body => {
    const b = solid(name, color, [x, -90, 0], [rect(40, 30)], 20);
    return { ...b, features: [...b.features, finish] };
  };
  return [
    block('One chamfered edge', '#c9b8e8', -40, one('chamfer', 4, [[20, -15, 0], [20, -15, 20]])),
    block('One rounded edge', '#b8dcc8', 20, one('fillet', 5, [[-20, -15, 20], [20, -15, 20]])),
  ];
}

/** A test piece for bulges: a plate whose top is domed (its card edits the amount, curve and peak). */
function bulgeTest(): Body {
  const plate = solid('Domed plate', '#a9c4d8', [-160, -60, 0], [rect(40, 30)], 4);
  const dome = { id: newId(), type: 'bulge' as const, on: { kind: 'face' as const, at: [0, 0, 4] as [number, number, number], mid: [0, 0, 4] as [number, number, number], half: [30, 30, 0] as [number, number, number], n: [0, 0, 1] as [number, number, number] }, fullness: ex(1), peak: [ex(0), ex(0), ex(8)] as [Expr, Expr, Expr] };
  return { ...plate, features: [...plate.features, dome] };
}

/** A test piece for booleans: a block with a ball cut into its corner, a cylinder cut through it and a polygon joined on another corner (shown under it in the list). */
function cutTest(): Body[] {
  const ball: Body = { ...solid('Cut ball', '#d9a98f', [115, -110, 25], [], 0), features: [{ id: newId(), type: 'sphere', x: ex(0), y: ex(0), z: ex(0), d: ex(24) }] };
  const pipe = solid('Cut cylinder', '#a8c0dc', [90, -90, -5], [circle(0, 0, 12)], 35);
  // a 20 × 20 × 30 polygon on the block's back right corner, joined
  const square: Profile = { id: newId(), kind: 'polygon', pts: [[-10, -10], [10, -10], [10, 10], [-10, 10]], r: ex(0), rot: ex(0) };
  const post = { ...solid('Join polygon', '#b8d4a8', [115, -70, 0], [square], 30), visible: false }; // as the boolean tool leaves join tools
  const block = solid('Cut block', '#e0c9a0', [90, -90, 0], [rect(50, 40)], 25);
  const op = (tool: Body, op: 'subtract' | 'union') => ({ id: newId(), type: 'boolean' as const, op, body: tool.id });
  return [{ ...block, features: [...block.features, op(ball, 'subtract'), op(pipe, 'subtract'), op(post, 'union')] }, ball, pipe, post];
}

/** Test pieces for Interference and clearance: two overlapping (and a pin in a box, a ball in a plate), two 0.05 mm apart, an arm on a hinge that hits a post as it turns. */
function clashTests(): { bodies: Body[]; joint: Joint } {
  const y = 240;
  const base = solid('Hinge base', '#d0b0b0', [60, y, 0], [rect(16, 16)], 10);
  const arm = solid('Hinge arm', '#d09090', [100, y, 10], [rect(60, 8)], 6);
  const joint: Joint = { id: newId(), name: 'Arm hinge', kind: 'hinge', parent: base.id, children: [arm.id], axis: { at: [0, 0, 0], dir: [0, 0, 1] }, min: ex(0), max: ex(90), value: ex(0), speed: ex(1) };
  return {
    bodies: [
      solid('Overlap A', '#d0b0b0', [-120, y, 0], [rect(30, 30)], 20),
      solid('Overlap B', '#d09090', [-100, y, 8], [rect(30, 30)], 20),
      // the line views draw where they cross (`Creases`): a ring around the pin, a circle around the ball
      solid('Overlap: box', '#c8b8d8', [-120, y + 50, 0], [rect(30, 30)], 20),
      solid('Overlap: pin in the box', '#a898c8', [-120, y + 50, 10], [circle(0, 0, 12)], 25),
      solid('Overlap: plate', '#c8b8d8', [-75, y + 50, 0], [rect(30, 30)], 4),
      { ...solid('Overlap: ball in the plate', '#a898c8', [-75, y + 50, 9], [], 0), features: [{ id: newId(), type: 'sphere', x: ex(0), y: ex(0), z: ex(0), d: ex(20) }] },
      solid('Gap A', '#b0d0b0', [-40, y, 0], [rect(20, 20)], 20),
      solid('Gap B: 0.05 mm away', '#90d090', [-19.95, y, 0], [rect(20, 20)], 20),
      base,
      arm,
      solid('In the arm\'s way', '#c08080', [60 + 60 * Math.cos(0.7), y + 60 * Math.sin(0.7), 0], [rect(10, 10)], 30),
    ],
    joint,
  };
}

/** `body` with its upright edges filleted by `size` (a body rounds by fillets, not by its shape's corner radius). */
const rounded = (body: Body, size: number): Body => ({ ...body, features: [...body.features, { ...(newFinish('mm') as Extract<Feature, { type: 'finish' }>), size: ex(size), edges: 'vertical' }] });

/** Test pieces for Coat: a 5 mm cube (coated by 1 mm it is 7 mm), a rounded block with a hole. */
function coatTests(): Body[] {
  const coated = (body: Body, corners: 'sharp' | 'round'): Body => ({ ...body, features: [...body.features, { id: newId(), type: 'coat', thickness: ex(1), corners, exclude: [] }] });
  return [coated(solid('Coat: cube, sharp', '#9fd0c0', [-60, 110, 0], [rect(5, 5)], 5), 'sharp'), coated(solid('Coat: cube, round', '#9fd0c0', [-40, 110, 0], [rect(5, 5)], 5), 'round'), rounded(solid('Coat me: block with a hole', '#9fd0c0', [0, 110, 0], [rect(30, 20), circle(0, 0, 8)], 10), 3)];
}

/** Stress pieces for Shell and Coat: three fillets at every corner, 1 mm walls with round inside corners, no flat face, holes meeting in a lens. */
function shellCoatTests(): Body[] {
  const box = solid('Shell me: box rounded all over', '#c8b4d8', [-60, 480, 0], [rect(40, 30)], 20);
  const fillets = { ...(newFinish('mm') as Extract<Feature, { type: 'finish' }>), size: ex(3), edges: 'all' as const };
  const tray = solid('Coat me: thin tray', '#c8b4d8', [0, 480, 0], [rect(50, 40)], 15);
  const pocket: Feature = { id: newId(), type: 'extrude', source: { kind: 'own', plane: { kind: 'base', axis: 'xy', offset: ex(15) }, profiles: [{ id: newId(), kind: 'rect', x: ex(0), y: ex(0), w: ex(48), h: ex(38), r: ex(3), rot: ex(0) }] }, depth: ex(-13), mode: 'cut', through: false };
  const ring = solid('Shell me: ring', '#c8b4d8', [70, 480, 0], [], 0);
  const turn: Feature = { id: newId(), type: 'revolve', source: { kind: 'own', plane: { kind: 'base', axis: 'xz', offset: ex(0) }, profiles: [circle(20, 5, 10)] }, axis: { at: [0, 0], dir: [0, 1] }, angle: ex(360), mode: 'add' };
  // its 6 mm holes 0.25 mm apart make one lens-shaped hole: coated 4 mm round each block grows alone (`roundByParts`)
  const lens = solid('Coat me: two blocks, holes 0.25 mm apart', '#c8b4d8', [140, 480, 0], [rect(40, 30), circle(0, 0, 6)], 10);
  const half = { ...solid('Lens block, joined', '#c8b4d8', [140.25, 480, 0], [rect(40, 30), circle(0, 0, 6)], 10), visible: false }; // as the boolean tool leaves join tools
  const join: Feature = { id: newId(), type: 'boolean', op: 'union', body: half.id };
  return [{ ...box, features: [...box.features, fillets] }, { ...tray, features: [...tray.features, pocket] }, { ...ring, features: [turn] }, { ...lens, features: [...lens.features, join] }, half];
}

/** Test pieces for Entangle: a cap and its post, moving as one. */
function attachTest(): { bodies: Body[]; joint: Joint } {
  const post = solid('Entangle: post', '#d6b98c', [50, 110, 0], [rect(10, 10)], 20);
  const cap = solid('Entangle: cap', '#8cb4d6', [50, 110, 20], [rect(14, 14)], 3);
  const z = ex(0);
  return { bodies: [post, cap], joint: { id: newId(), name: 'Entanglement 1', kind: 'attach', parent: post.id, children: [cap.id], axis: { at: [0, 0, 20], dir: [0, 0, 1] }, min: z, max: z, value: z, speed: ex(1) } };
}

/**
 * A body of three steps, for its cards: a block, a pocket cut into its top (on top of Extrude 1) and a tab added on
 * the front plane, 20 out (Offset) where the block's front face is.
 */
function stepsTest(): Body {
  const block = solid('Three steps', '#c8c0a8', [230, 0, 0], [rect(50, 40)], 20);
  const pocket = { id: newId(), type: 'extrude' as const, source: { kind: 'own' as const, plane: { kind: 'cap' as const, feature: block.features[0].id }, profiles: [circle(0, 0, 20)] }, depth: ex(8), flip: true as const, mode: 'cut' as const, through: false };
  const tab = { id: newId(), type: 'extrude' as const, source: { kind: 'own' as const, plane: { kind: 'base' as const, axis: 'xz' as const, offset: ex(20) }, profiles: [{ ...rect(20, 10), y: ex(10) }] }, depth: ex(10), mode: 'add' as const, through: false };
  return { ...block, features: [...block.features, pocket, tab] };
}

/** A test piece for the cut tool: a block with a zig-zag line across it on the ground (cut along it, or by a plane). */
function splitTest(): { body: Body; sketch: Sketch } {
  const line: Profile = { id: newId(), kind: 'line', pts: [[-165, -10], [-145, 8], [-130, -8], [-112, 10], [-95, -2]] };
  const sketch: Sketch = { id: newId(), name: 'Cut line', group: null, groups: [], plane: { kind: 'base', axis: 'xy', offset: ex(0) }, shapes: [line], visible: true };
  return { body: solid('Cut me', '#c4b5e0', [-130, 0, 0], [rect(50, 40)], 30), sketch };
}

/**
 * Test pieces for loft, revolve and sweep: a square on the ground with a circle 40 mm above it (loft through them), on
 * the front plane a vase's half outline beside a construction line (revolve it around that line), and a bent line with
 * a small circle (sweep the circle along it).
 */
function shapeTests(): Sketch[] {
  const sketch = (name: string, plane: Sketch['plane'], shapes: Profile[]): Sketch => ({ id: newId(), name, group: null, groups: [], plane, shapes, visible: true });
  const square: Profile = { id: newId(), kind: 'rect', x: ex(-130), y: ex(90), w: ex(30), h: ex(30), r: ex(0), rot: ex(0) };
  const vase: Profile = { id: newId(), kind: 'polygon', pts: [[-165, 0], [-150, 0], [-152, 10], [-158, 25], [-155, 40], [-165, 40]], r: ex(0), rot: ex(0) };
  const axis: Profile = { id: newId(), kind: 'line', pts: [[-165, -5], [-165, 45]], construction: true };
  return [
    sketch('Loft base', { kind: 'base', axis: 'xy', offset: ex(0) }, [square]),
    sketch('Loft top', { kind: 'base', axis: 'xy', offset: ex(40) }, [circle(-130, 90, 16)]),
    sketch('Revolve me', { kind: 'base', axis: 'xz', offset: ex(-60) }, [vase, axis]),
    // a bent path 10 mm above the ground and a small circle to sweep along it (a pipe)
    sketch('Sweep path', { kind: 'base', axis: 'xy', offset: ex(10) }, [{ id: newId(), kind: 'line', pts: [[-60, -160], [-20, -160], [0, -140], [0, -120]] }]),
    // a 3D line on the ground: along x, 30 up, along y (sweep the profile along it: a pipe through all three axes)
    sketch('Sweep path 3D', { kind: 'base', axis: 'xy', offset: ex(0) }, [{ id: newId(), kind: 'line', pts: [[-60, -200], [-20, -200], [-20, -200], [-20, -180]], z: [0, 0, 30, 30] }]),
    // a closed line of a straight side, a bezier curve and a round arc (extrude it); a bent line with curves (sweep along it)
    sketch('Curved outline', { kind: 'base', axis: 'xy', offset: ex(0) }, [{ id: newId(), kind: 'polygon', pts: [[-200, 60], [-170, 60], [-170, 90]], curves: [null, { c1: [-160, 70], c2: [-160, 80] }, { mid: [-196, 84] }], r: ex(0), rot: ex(0) }]),
    sketch('Sweep profile', { kind: 'base', axis: 'xy', offset: ex(0) }, [circle(-80, -175, 8)]),
    patternTest(),
  ];
}

/** A sketch pattern: a hole of Ø 2 × $ply and three copies 6 apart that follow it (change $ply, or the hole). */
function patternTest(): Sketch {
  const hole: Profile = { id: newId(), kind: 'circle', x: ex(-200), y: ex(-120), d: ex('2*$ply') };
  const copies = [1, 2, 3].map((k): Profile => ({ ...hole, id: newId(), x: ex(-200 + 14 * k) }));
  const pattern = { id: newId(), of: [hole.id], copies: copies.map((c) => [c.id]), mode: 'grid' as const, pcs: [ex(4), ex(1)] as [Expr, Expr], gap: [ex(6), ex(6)] as [Expr, Expr], overall: false, turn: ex(0) };
  return { id: newId(), name: 'Pattern of holes', group: null, groups: [], plane: { kind: 'base', axis: 'xy', offset: ex(0) }, shapes: [hole, ...copies], visible: true, patterns: [pattern] };
}

/**
 * Test pieces for joints: a box with a lid on a hinge along its back top edge (opens 0–110°; the lid a group: plate,
 * handle and a lip inside the box, swinging together), and a cabinet with a drawer that slides out of its open front
 * (0–35 mm), and a propeller spinning endlessly on a post (a revolve, 30 turns a minute).
 */
function jointTests(): { bodies: Body[]; groups: Group[]; joints: Joint[] } {
  const hollow = (name: string, color: string, at: [number, number, number], w: number, h: number, depth: number, hole: Profile, holeDepth: number): Body => {
    const b = solid(name, color, at, [rect(w, h)], depth);
    const cut = { id: newId(), type: 'extrude' as const, source: { kind: 'own' as const, plane: { kind: 'cap' as const, feature: b.features[0].id }, profiles: [hole] }, depth: ex(holeDepth), flip: true as const, mode: 'cut' as const, through: false };
    return { ...b, features: [...b.features, cut] };
  };
  const box = hollow('Hinge box', '#d6b98c', [-40, 150, 0], 40, 30, 20, rect(36, 26), 16);
  const lid: Group = { id: newId(), name: 'Hinge lid', parent: null, visible: true, origin: { kind: 'parent' } };
  const plate = solid('Lid plate', '#c9a46e', [-40, 150, 20], [rect(40, 30)], 3, lid.id);
  const handle = solid('Lid handle', '#b08a55', [-40, 137, 23], [rect(14, 4)], 4, lid.id);
  const lip = { ...hollow('Lid lip', '#b08a55', [-40, 150, 17], 34, 24, 3, rect(30, 20), 3), group: lid.id };
  // the cabinet open at the front (-y): its inside cut from the top down to 4 mm above the floor
  const opening: Profile = { id: newId(), kind: 'rect', x: ex(0), y: ex(-2), w: ex(42), h: ex(38), r: ex(0), rot: ex(0) };
  const cabinet = hollow('Slide cabinet', '#a9bfd6', [40, 150, 0], 50, 40, 30, opening, 26);
  const drawer = solid('Slide drawer', '#c3d6a9', [40, 148, 5], [rect(40, 36)], 18);
  const post = solid('Spin post', '#b9b9c4', [-110, 340, 0], [circle(0, 0, 10)], 14);
  const propeller = solid('Spin propeller', '#e0a05a', [-110, 340, 14], [rect(50, 8)], 3);
  const deg = (v: number) => ex(v);
  const joints: Joint[] = [
    // along the back top edge, turning the lid's front up (-x: right-handed)
    { id: newId(), name: 'Hinge 1', kind: 'hinge', parent: box.id, children: [lid.id], axis: { at: [0, 15, 20], dir: [-1, 0, 0] }, min: deg(0), max: deg(110), value: deg(0), speed: ex(1) },
    { id: newId(), name: 'Slider 1', kind: 'slider', parent: cabinet.id, children: [drawer.id], axis: { at: [0, -20, 10], dir: [0, -1, 0] }, min: ex(0), max: ex(35), value: ex(0), speed: ex(1) },
    { id: newId(), name: 'Revolve 1', kind: 'revolve', parent: post.id, children: [propeller.id], axis: { at: [0, 0, 0], dir: [0, 0, 1] }, min: deg(0), max: deg(360), value: deg(0), speed: ex(30) },
  ];
  return { bodies: [box, plate, handle, lip, cabinet, drawer, post, propeller], groups: [lid], joints };
}

/** Test pieces for finger joints: two 4 mm boards meeting at a corner, overlapping in a 4 × 4 × 40 column. */
function fingerTests(): Body[] {
  return [solid('Joint board A', '#d8c3a5', [120, 132, 0], [rect(60, 4)], 40), solid('Joint board B', '#c4b08f', [148, 150, 0], [rect(4, 40)], 40)];
}

/**
 * A test piece for linked copies: a block with a pocket and its linked copy beside it (the copy shares its steps: edit
 * the pocket in either, both change).
 */
function linkTest(): Body[] {
  const block = solid('Linked original', '#b8cfa1', [-40, 340, 0], [rect(30, 30)], 15);
  const pocket: Feature = { id: newId(), type: 'extrude', source: { kind: 'own', plane: { kind: 'cap', feature: block.features[0].id }, profiles: [circle(0, 0, 14)] }, depth: ex(6), flip: true, mode: 'cut', through: false };
  const original = { ...block, features: [...block.features, pocket] };
  return [original, { ...solid('Linked copy', '#b8cfa1', [0, 340, 0], [], 15), link: original.id, features: [] }];
}

/**
 * Test pieces for the laser export: two 4 mm boards finger jointed at a corner (as Joint board A and B, joined), and a
 * 6 mm sheet with one side bevelled 30° (a draft: the export shows it from its face, the angle as a blue line), and two
 * 6 mm boards meeting in a 90° miter (Miter board A and B, each end drafted 45°).
 */
function laserTests(): Body[] {
  const a = solid('Jointed board A', '#d8c3a5', [80, 322, 0], [rect(60, 4)], 40);
  const b = solid('Jointed board B', '#c4b08f', [108, 340, 0], [rect(4, 40)], 40);
  const fingers = (other: string, first: boolean): Feature => ({ id: newId(), type: 'fingers', body: other, count: ex(5), width: ex(0), from: null, first, clearance: ex(0) });
  const sheet = solid('Bevelled sheet', '#c7a26b', [180, 340, 0], [rect(60, 40)], 6);
  const bevel: Feature = { id: newId(), type: 'draft', at: [30, 0, 3], n: [1, 0, 0], axis: { at: [30, -20, 0], dir: [0, 1, 0] }, angle: ex(30) };
  // two standing boards meeting in a 90° miter: each end drafted 45° about the frame's outer corner, lying on the other
  const mitreA = solid('Miter board A', '#d9b48a', [260, 330, 0], [rect(60, 6)], 40);
  const mitreB = solid('Miter board B', '#b9946a', [287, 357, 0], [rect(6, 60)], 40);
  const mitre = (at: [number, number, number], n: [number, number, number], corner: [number, number, number], angle: number): Feature => ({ id: newId(), type: 'draft', at, n, axis: { at: corner, dir: [0, 0, 1] }, angle: ex(angle) });
  return [
    { ...a, features: [...a.features, fingers(b.id, true)] },
    { ...b, features: [...b.features, fingers(a.id, false)] },
    { ...sheet, features: [...sheet.features, bevel] },
    { ...mitreA, features: [...mitreA.features, mitre([30, 0, 20], [1, 0, 0], [30, -3, 0], 45)] },
    { ...mitreB, features: [...mitreB.features, mitre([0, -30, 20], [0, -1, 0], [3, -30, 0], 45)] },
  ];
}

/** A test piece for Scale: a block with a hole, scaled to 150 % from a bottom corner (its step panel tells how much). */
function scaleTest(): Body {
  const block = solid('Scaled 150 %: block with a hole', '#c7b3dc', [-40, 410, 0], [rect(20, 20)], 10);
  const hole: Feature = { id: newId(), type: 'extrude', source: { kind: 'own', plane: { kind: 'cap', feature: block.features[0].id }, profiles: [circle(0, 0, 8)] }, depth: ex(10), flip: true, mode: 'cut', through: false };
  return { ...block, features: [...block.features, hole, { id: newId(), type: 'scale', at: [-10, -10, 0], by: ex(1.5) }] };
}

/** A body pattern: a peg and its copies 6 apart along X, $pegs in all (change $pegs: copies come and go). */
function bodyPatternTest(): { bodies: Body[]; pattern: BodyPattern } {
  const peg = solid('Peg 1', '#a9c4d8', [-40, 460, 0], [circle(0, 0, 8)], 12);
  const copies = [1, 2, 3].map((k): Body => ({ ...peg, id: newId(), name: `Peg ${k + 1}`, position: [ex(-40 + 14 * k), ex(460), ex(0)] }));
  const pattern: BodyPattern = { id: newId(), of: [peg.id], copies: copies.map((c) => [[peg.id, c.id]]), linked: false, mid: [-40, 460, 0], mode: 'grid', pcs: [ex('$pegs'), ex(1), ex(1)], gap: [ex(6), ex(6), ex(6)], size: [8, 8, 12], overall: false, turn: ex(0) };
  return { bodies: [peg, ...copies], pattern };
}

/** A test piece for the unwrap export: a lamp shade (a cone cut off, revolved), rolled out exactly round its apex. */
function unwrapTest(): Body {
  const shade: Profile = { id: newId(), kind: 'polygon', pts: [[0, 0], [22, 0], [12, 30], [0, 30]], r: ex(0), rot: ex(0) };
  return { ...solid('Unwrap me: lamp shade', '#f2e2b8', [-110, 410, 0], [], 0), features: [{ id: newId(), type: 'revolve', source: { kind: 'own', plane: { kind: 'base', axis: 'xz', offset: ex(0) }, profiles: [shade] }, axis: { at: [0, 0], dir: [0, 1] }, angle: ex(360), mode: 'add' }] };
}

/** A test piece for work planes: one along a 60 mm edge, turned 30° around it, free of the other pieces. */
function slantedPlane(): WorkPlane {
  const at: [number, number, number] = [-130, 150, 20];
  return { id: newId(), name: 'Slanted plane', o: at, x: [1, 0, 0], y: [0, 1, 0], n: [0, 0, 1], offset: ex(0), turn: ex(30), axis: { at, dir: [1, 0, 0] }, points: [], mode: 'edge', hull: [at, [-70, 150, 20]], rect: null, visible: true };
}

/** A design with nothing in it. */
export const emptyDoc = (units: Unit = 'mm'): Doc => ({ schema: 39, units, params: {}, bodies: [], sketches: [], groups: [], sections: [], joints: [], planes: [], images: [], materials: [], photos: [], renders: [] });

/**
 * A playground: a plate drawn as a sketch (the holes are circles inside the rectangle), a disc built from own shapes,
 * and overlapping pieces to try booleans on: a pin through the plate, a block over its back edge with a ball on its
 * corner (both in a group), a hex nut (M16 thread) sunk into the disc, a free sketch on the front plane that no body uses yet, and
 * test pieces for newer features (finishes, booleans, cuts, loft and revolve, joints, a slanted work plane, linked
 * copies, laser export).
 */
/**
 * The drawing showcase's part: a tapered lever arm, 10 thick, a tall boss with an M16 thread at one end, a lower one
 * with a Ø10 hole 240 away (its top edge rounded R2), a slot between, the top edges chamfered.
 */
function lever(): Body {
  const own = (profiles: Profile[]) => ({ kind: 'own' as const, plane: ground, profiles });
  const pull = (profiles: Profile[], depth: number, mode: 'add' | 'cut' = 'add') => ({ id: newId(), type: 'extrude' as const, source: own(profiles), depth: ex(depth), mode, through: mode === 'cut' });
  const arm: Profile = { id: newId(), kind: 'polygon', pts: [[0, -20], [240, -11], [240, 11], [0, 20]], r: ex(0), rot: ex(0) };
  const slot: Profile = { ...(rect(46, 10) as Extract<Profile, { kind: 'rect' }>), x: ex(95), r: ex(5) };
  const body = solid('Lever', '#b9c3cc', [-40, 600, 0], [], 0);
  return {
    ...body,
    features: [
      pull([arm], 10),
      pull([circle(0, 0, 44)], 24),
      pull([circle(240, 0, 28)], 16),
      pull([circle(0, 0, 14)], 24, 'cut'),
      pull([circle(240, 0, 10)], 16, 'cut'),
      pull([slot], 10, 'cut'),
      { id: newId(), type: 'finish', mode: 'chamfer', size: ex(1.5), edges: 'top', enabled: true, baked: false, skip: [] },
      { id: newId(), type: 'thread', at: [0, 0, 0], dir: [0, 0, 1], r: 7, inside: true, size: 'M16', d: ex(16), pitch: ex(2), length: ex(24), modeled: false },
      // the small boss's top edge rounded R2 (picked: its points round it, as a click on it gives them)
      { id: newId(), type: 'finish', mode: 'fillet', size: ex(2), edges: { pts: [Array.from({ length: 264 }, (_, k) => [+(240 + 14 * Math.cos((-2 * Math.PI * k) / 263)).toFixed(6), +(14 * Math.sin((-2 * Math.PI * k) / 263)).toFixed(6), 16] as [number, number, number])], normals: [[[-1, 0, 0], [0, 0, 1]]] }, enabled: true, baked: false, skip: [] },
    ],
  };
}

/**
 * A page showing what drawings do, of the lever (`id`, at y 600): section A–A with breaks and its section line on the
 * top view (broken alike), the view from the left with hidden lines, an angled one at 1:2, a 4:1 detail of the boss's
 * chamfers with its line, dimensions of every kind, a label, notes, a framed note in several looks, the title block
 * filled in.
 */
function leverPage(id: string): Sheet {
  const open = { sections: { x: [null, null], y: [null, null], z: [null, null] }, inverted: { x: false, y: false, z: false }, custom: [] } as SheetView['cut'];
  const view = (dir: SheetView['dir'], at: [number, number], more: Partial<SheetView> = {}): SheetView => ({ id: newId(), show: [id], hide: [], fresh: false, dir, scale: 1, at, hiddenLines: false, locked: null, cut: open, joints: {}, group: null, orbit: [0, 0], perspective: false, ...more });
  const breaks = [{ dir: 'h' as const, from: 95, to: 170 }];
  const front = view('front', [250, 240], { cut: { ...open, sections: { ...open.sections, y: [600, null] } }, breaks });
  const top = view('top', [250, 165], { breaks });
  const left = view('left', [370, 240], { hiddenLines: true });
  const angled = view('iso', [100, 75], { scale: 0.5 });
  const detail = view('front', [62, 250], { scale: 4, cut: front.cut, detail: { of: front.id, c: [-55, 21], r: 8.5, link: true } });
  const dim = (v: SheetView, d: Partial<Dimension> & Pick<Dimension, 'kind' | 'pts'>): Dimension => ({ id: newId(), view: v.id, dir: 'h', offset: 0, r: 0, at: [0, 0], ...d });
  const dims: Dimension[] = [
    // section: the heights (the whole height in the view from the left)
    dim(front, { kind: 'linear', pts: [[214, 0], [214, 16]], dir: 'v', offset: 16 }),
    dim(front, { kind: 'linear', pts: [[214, 0], [186, 10]], dir: 'v', offset: 8 }),
    // the small boss's rounded top edge
    dim(front, { kind: 'radius', pts: [[188, 14]], r: 2, at: [-5, 5] }),
    // top: centre distance, bosses, hole, slot
    dim(top, { kind: 'linear', pts: [[-40, 600], [200, 600]], dir: 'h', offset: -38 }),
    dim(top, { kind: 'linear', pts: [[-40, 600], [55, 600]], dir: 'h', offset: -28 }),
    dim(top, { kind: 'diameter', pts: [[-40, 600]], r: 22, at: [-22, -24] }),
    dim(top, { kind: 'radius', pts: [[200, 600]], r: 14, at: [14, 16] }),
    dim(top, { kind: 'diameter', pts: [[200, 600]], r: 5, at: [12, -14] }),
    dim(top, { kind: 'linear', pts: [[32, 605], [78, 605]], dir: 'h', offset: 12 }),
    dim(top, { kind: 'linear', pts: [[78, 595], [78, 605]], dir: 'v', offset: 8 }),
    dim(top, { kind: 'linear', pts: [[37, 605], [73, 605]], dir: 'h', offset: 5 }),
    // from the left: width, height
    dim(left, { kind: 'linear', pts: [[-622, 0], [-578, 0]], dir: 'h', offset: -10 }),
    dim(left, { kind: 'linear', pts: [[-578, 0], [-578, 24]], dir: 'v', offset: 10 }),
    // detail: the chamfer's size and angle
    dim(detail, { kind: 'linear', pts: [[-62, 22.5], [-62, 24]], dir: 'v', offset: -5 }),
    dim(detail, { kind: 'angle', pts: [[-62, 22.5], [-60.5, 24], [-60.5, 24], [-50, 24]], at: [13, 6] }),
  ];
  const text = (at: [number, number], words: string, more: Partial<SheetText> = {}): SheetText => ({ ...PLAIN_TEXT, id: newId(), at, text: words, ...more });
  const sheet: Sheet = {
    id: newId(),
    name: 'Lever',
    paper: 'A3',
    landscape: true,
    titleBlock: 'iso',
    fields: { 'responsible dept': 'Workshop', 'document type': 'Part drawing', 'document status': 'Released', 'created by': 'makermaker', 'approved by': 'ZOO', 'identification number': 'MM-0042', rev: 'A', lang: 'en', 'legal owner': 'makermaker ZOO', 'technical reference': 'EN AW-6082 T6' },
    hidden: false,
    views: [front, top, left, angled, detail],
    texts: [
      text([215, 262], 'A–A', { size: 5, bold: true, align: 'center' }),
      text([62, 208], 'B (4:1)', { size: 5, bold: true, align: 'center' }),
      text([112, 262], 'B', { size: 5, bold: true }),
      text([340, 160], 'General tolerances ISO 2768-m\nMaterial: EN AW-6082 T6\nTop edges chamfered 1.5 × 45°\nBreak all sharp edges', { size: 3.5, lineHeight: 1.5 }),
      text([52, 200], 'Thread M16 – 6H', { leader: [-45, 605], on: top.id }),
      text([248, 62], '<s b=1 c=#c62828>NOTE</s> Anodise <s u=1>after</s> machining, <s m=#fff176>colour natural</s>', { size: 3.5, border: '#000000', background: '#fffbe6' }),
    ],
    dims,
    // where the section of the front view cuts, on the top view
    marks: [{ id: newId(), of: front.id, on: top.id, axis: 'y', end: 0, letter: 'A' }],
  };
  return sheet;
}

export function sampleDoc(): Doc {
  const split = splitTest();
  const hinged = jointTests();
  const clash = clashTests();
  const material = (name: string, color: string, look: Partial<Material>): Material => ({ id: newId(), name, color, bump: 0.2, reflection: 0, translucency: 0, glow: '#ffffff', glowStrength: 0, ...look });
  const frosted = material('Frosted acrylic', '#d7e8ef', { translucency: 0.8, bump: 0.35 });
  const glowing = material('Glowing resin', '#332211', { glow: '#ff9a3c', glowStrength: 0.6 });
  const rough = material('Rough plywood', '#c7a26b', { bump: 0.8 });
  const splotched = material('Red, splotched', '#c8322d', { surface: 'splotches' });
  const fingered = material('Dark blue, fingerprints', '#1d2a44', { bump: 0.1, reflection: 0.6, surface: 'dirt' });
  // two groups apart: the standard materials (their overlays: scans; brushing, straight and radial: rings on the faces looking along Z, straight grooves on the others) and own ones (also overlays on colours of their own)
  const standardGroup: Group = { id: newId(), name: 'Default materials', parent: null, visible: true, origin: { kind: 'parent' } };
  const ownGroup: Group = { id: newId(), name: 'Own materials', parent: null, visible: true, origin: { kind: 'parent' } };
  const piece = (group: Group, name: string, at: [number, number], profiles: Profile[], depth: number, material: string) => ({ ...solid(name, '#ffffff', [at[0], at[1], 0], profiles, depth, group.id), material });
  const standardPieces: [string, [number, number], Profile[], number, string][] = [
    ['Old brass block', [220, -150], [rect(50, 40)], 20, 'std-old-brass'],
    ['Mill scale block', [220, -210], [rect(50, 40)], 20, 'std-mill-scale'],
    ['Brushed plate', [220, -270], [rect(60, 40)], 4, 'std-brushed-aluminium'],
    ['Brushed disc', [220, -340], [circle(0, 0, 60)], 8, 'std-brushed-aluminium-radial'],
    ['POM-C block', [220, -410], [rect(50, 40)], 20, 'std-pom-black'],
    ['POM-C disc', [220, -480], [circle(0, 0, 50)], 12, 'std-pom-black-radial'],
    ['Birch plywood sheet', [290, -150], [rect(60, 40)], 9, 'std-wood'],
    ['MDF sheet', [290, -210], [rect(60, 40)], 12, 'std-mdf'],
    ['Slate tile', [290, -270], [rect(60, 40)], 10, 'std-slate'],
    ['Concrete block', [290, -340], [rect(50, 50)], 30, 'std-concrete'],
    ['Dirty glass pane', [290, -410], [rect(60, 4)], 40, 'std-dirty-glass'],
    ['Old steel block', [290, -480], [rect(50, 40)], 20, 'std-old-steel'],
    ['Fabric sheet', [360, -150], [rect(60, 40)], 3, 'std-fabric-grey'],
  ];
  const ownPieces: [string, [number, number], Profile[], number, string][] = [
    ['Frosted plate', [470, -150], [rect(40, 40)], 4, frosted.id],
    ['Glowing pin', [470, -210], [circle(0, 0, 16)], 30, glowing.id],
    ['Rough sheet 6 mm', [470, -270], [rect(40, 40)], 6, rough.id],
    ['Splotched block', [470, -340], [rect(50, 40)], 20, splotched.id],
    ['Fingerprinted block', [470, -410], [rect(50, 40)], 20, fingered.id],
  ];
  // a 7-segment digit "6" in a black POM-C block with a 2 mm wall around it, 12 high: every segment's slot cut through
  // it, the six lit ones (all but the top right) red LEDs in theirs, 0.5 below its top
  const segments = [[0, 15, 11, 3], [-7.5, 7.5, 3, 11], [0, 0, 11, 3], [-7.5, -7.5, 3, 11], [0, -15, 11, 3], [7.5, -7.5, 3, 11], [7.5, 7.5, 3, 11]];
  const slotsOf = (n: number) => segments.slice(0, n).map(([x, y, w, h]): Profile => ({ ...(rect(w, h) as Extract<Profile, { kind: 'rect' }>), x: ex(x), y: ex(y) }));
  const housing = piece(standardGroup, '7-segment block', [360, -230], [rect(30, 50)], 6, 'std-pom-black');
  const pull = (profiles: Profile[], depth: number, mode: 'add' | 'cut'): Feature => ({ id: newId(), type: 'extrude', source: { kind: 'own', plane: ground, profiles }, depth: ex(depth), mode, through: mode === 'cut' });
  const digit = [
    { ...housing, features: [...housing.features, pull([rect(34, 54), rect(30, 50)], 12, 'add'), pull(slotsOf(7), 6, 'cut')] },
    { ...solid('7-segment "6"', '#ffffff', [360, -230, 0], slotsOf(6), 5.5, standardGroup.id), material: 'std-led-red' },
  ];
  const materialTests = [...standardPieces.map((p) => piece(standardGroup, ...p)), ...digit, ...ownPieces.map((p) => piece(ownGroup, ...p))];
  const outline: Sketch = {
    id: newId(),
    name: 'Plate outline',
    group: null,
    groups: [],
    plane: { kind: 'base', axis: 'xy', offset: ex(0) },
    shapes: [rect(120, 80), circle(-45, -25, 5), circle(45, -25, 5), circle(45, 25, 5), circle(-45, 25, 5)],
    visible: true,
  };
  const plate: Body = {
    id: newId(),
    name: 'Plate',
    group: null,
    rotation: unturned(),
    link: null,
    color: '#d8c3a0',
    visible: true,
    position: [ex(0), ex(0), ex(0)],
    features: [
      { id: newId(), type: 'extrude', source: { kind: 'sketch', sketch: outline.id, shapes: outline.shapes.map((s) => s.id) }, depth: ex('$ply'), mode: 'add', through: false },
      { id: newId(), type: 'finish', mode: 'fillet', size: ex(8), edges: 'vertical', enabled: true, baked: false, skip: [] },
      { id: newId(), type: 'finish', mode: 'chamfer', size: ex(0.8), edges: 'top', enabled: true, baked: false, skip: [] },
    ],
  };
  const base = newId();
  const disc: Body = {
    id: newId(),
    name: 'Disc',
    group: null,
    rotation: unturned(),
    link: null,
    color: '#a9c4d8',
    visible: true,
    position: [ex(110), ex(0), ex(0)],
    features: [
      { id: base, type: 'extrude', source: { kind: 'own', plane: { kind: 'base', axis: 'xy', offset: ex(0) }, profiles: [circle(0, 0, 50)] }, depth: ex('2 * $ply'), mode: 'add', through: false },
      { id: newId(), type: 'extrude', source: { kind: 'own', plane: { kind: 'cap', feature: base }, profiles: [circle(0, 0, 8)] }, depth: ex(4), flip: true, mode: 'cut', through: false },
      { id: newId(), type: 'finish', mode: 'fillet', size: ex(2), edges: 'top', enabled: true, baked: false, skip: [] },
    ],
  };
  const corner = { id: newId(), name: 'A group of objects', parent: null, visible: true, origin: { kind: 'parent' } as const };
  const pin = solid('Pin', '#c7b3dc', [30, 0, -10], [circle(0, 0, 16)], 30);
  const block = solid('Block', '#b8cfa1', [-30, 40, 0], [rect(50, 30)], 25, corner.id);
  const ball: Body = {
    id: newId(),
    name: 'Ball',
    group: corner.id,
    rotation: unturned(),
    link: null,
    color: '#d9a98f',
    visible: true,
    position: [ex(-5), ex(55), ex(25)],
    features: [{ id: newId(), type: 'sphere', x: ex(0), y: ex(0), z: ex(0), d: ex(36) }],
  };
  const attached = attachTest();
  const turned = turnedGroup();
  const hex = solid('Hex nut', '#e3d48f', [110, 0, 4], [{ id: newId(), kind: 'ngon', x: ex(0), y: ex(0), d: ex(30), sides: ex(6), rot: ex(0) }, circle(0, 0, 14)], 10);
  // its hole an M16 thread (shown, not modelled): a drawing's Ø dimension on it reads M16
  const arm = lever();
  const page = leverPage(arm.id);
  const pegs = bodyPatternTest();
  const nut: Body = { ...hex, features: [...hex.features, { id: newId(), type: 'thread', at: [0, 0, 0], dir: [0, 0, 1], r: 7, inside: true, size: 'M16', d: ex(16), pitch: ex(2), length: ex(10), modeled: false }] };
  return {
    schema: 39,
    units: 'mm',
    params: { $ply: ex('4mm'), $pegs: ex('4') },
    bodyPatterns: [pegs.pattern],
    bodies: [plate, disc, pin, block, ball, nut, ...materialTests, ...edgeTests(), ...cutTest(), split.body, ...hinged.bodies, bulgeTest(), ...fingerTests(), ...coatTests(), ...shellCoatTests(), ...attached.bodies, ...clash.bodies, stepsTest(), ...turned.bodies, ...linkTest(), ...laserTests(), unwrapTest(), scaleTest(), ...pegs.bodies, arm],
    sketches: [
      outline,
      {
        id: newId(),
        name: 'Free sketch',
        group: null,
        groups: [],
        plane: { kind: 'base', axis: 'xz', offset: ex(60) },
        shapes: [circle(-20, 20, 24), { ...rect(50, 30), construction: true }],
        visible: true,
      },
      split.sketch,
      ...shapeTests(),
      // a sketch on a body's face (Plate's top): goes along with Plate in an extra view's explode
      { id: newId(), name: 'On the plate’s top', group: null, groups: [], plane: { kind: 'cap', body: plate.id, feature: plate.features[0].id }, shapes: [circle(30, 15, 12)], visible: true },
    ],
    sheets: [page],
    groups: [corner, ...hinged.groups, turned.group, standardGroup, ownGroup],
    sections: [],
    joints: [...hinged.joints, clash.joint, attached.joint],
    planes: [slantedPlane()],
    images: [],
    materials: [frosted, glowing, rough, splotched, fingered],
    photos: [],
    renders: [],
  };
}
