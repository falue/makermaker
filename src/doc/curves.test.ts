import { describe, expect, it } from 'vitest';
import { arcOf, area, biarcs, bakeTurn, bounds, closedLoop, edgeDistance, flattened, inside, mapPoints, nesting, ontoArcThrough, outlineLength, pointAlong, segCrossings, segLength, segPoints, segments, sideDirs, sidesOf, offsetPath } from './profiles';
import { centreMoved, controlMoved, isSmooth, pointHandles, pointMoved, smoothToggled } from '../viewer/shapes';
import { followSizes, sized } from './sizes';
import type { Curve, Doc } from './types';

type UV = [number, number];
const halfDisc = { kind: 'polygon' as const, pts: [[-10, 0], [10, 0]] as UV[], curves: [null, { mid: [0, 10] as UV }], r: 0, rot: 0 };

describe('curved sides', () => {
  it('finds an arc through three points, running through the middle', () => {
    const arc = arcOf([-10, 0], [0, 10], [10, 0])!;
    expect(arc.c[0]).toBeCloseTo(0);
    expect(arc.c[1]).toBeCloseTo(0);
    expect(arc.r).toBeCloseTo(10);
    expect(Math.abs(arc.a1 - arc.a0)).toBeCloseTo(Math.PI);
    expect(arcOf([0, 0], [1, 1], [2, 2])).toBeNull();
  });

  it('flattens: a half disc has its area, box and inside', () => {
    expect(area(halfDisc)).toBeCloseTo((Math.PI * 100) / 2, 0);
    const [x0, y0, x1, y1] = bounds(halfDisc);
    expect([x0, y0, x1]).toEqual([-10, 0, 10]);
    expect(y1).toBeCloseTo(10);
    expect(inside(halfDisc, 0, 9)).toBe(true);
    expect(inside(halfDisc, 9, 9)).toBe(false);
  });

  it('flattens a bezier curve through its ends, an open line too', () => {
    const line = { kind: 'line' as const, pts: [[0, 0], [30, 0]] as UV[], curves: [{ c1: [0, 20], c2: [30, 20] } as Curve] };
    const pts = flattened(line);
    expect(pts[0]).toEqual([0, 0]);
    expect(pts.at(-1)).toEqual([30, 0]);
    expect(Math.max(...pts.map((p) => p[1]))).toBeCloseTo(15); // 3/4 of the handles' height
  });

  it('tells which way a side leaves and arrives', () => {
    const [out, into] = sideDirs([-10, 0], { mid: [0, 10] }, [10, 0]);
    expect(out[0]).toBeCloseTo(0);
    expect(out[1]).toBeCloseTo(1);
    expect(into[0]).toBeCloseTo(0);
    expect(into[1]).toBeCloseTo(-1);
  });

  it('moves and turns its handles with its points', () => {
    const moved = mapPoints(halfDisc, ([x, y]) => [x + 5, y]);
    expect(moved.curves![1]).toEqual({ mid: [5, 10] });
    const baked = bakeTurn({ ...halfDisc, rot: 180 });
    expect(baked.rot).toBe(0);
    expect(baked.pts[0][0]).toBeCloseTo(10);
    expect((baked.curves![1] as { mid: UV }).mid[1]).toBeCloseTo(-10);
  });

  it('joins lines into a loop with their curves, one drawn backwards', () => {
    const lines = [
      { id: 'a', pts: [[0, 0], [10, 0]] as UV[], curves: [{ c1: [2, 5], c2: [8, 5] } as Curve] },
      { id: 'b', pts: [[0, 0], [10, 0]] as UV[], curves: [{ c1: [3, -5], c2: [7, -5] } as Curve] },
    ];
    const loop = closedLoop(lines, 'a')!;
    expect(loop.ids).toEqual(['a', 'b']);
    expect(loop.pts).toEqual([[0, 0], [10, 0]]);
    expect(loop.curves).toEqual([{ c1: [2, 5], c2: [8, 5] }, { c1: [7, -5], c2: [3, -5] }]);
  });

  it('straight lines still need three corners to close', () => {
    expect(closedLoop([{ id: 'a', pts: [[0, 0], [10, 0]] }, { id: 'b', pts: [[10, 0], [0, 0]] }], 'a')).toBeNull();
  });
});

describe('editing points and handles', () => {
  const s = { kind: 'line' as const, pts: [[0, 0], [10, 0], [20, 0]] as UV[], curves: [{ c1: [3, 3], c2: [7, -3] }, { c1: [13, 3], c2: [17, 3] }] as Curve[] };

  it('a point takes its handles along', () => {
    const q = pointMoved(s, 1, [10, 5]);
    expect(q.pts[1]).toEqual([10, 5]);
    expect(q.curves![0]).toEqual({ c1: [3, 3], c2: [7, 2] });
    expect(q.curves![1]).toEqual({ c1: [13, 8], c2: [17, 3] });
  });

  it('an arc keeps its shape when an end moves', () => {
    const q = pointMoved(halfDisc, 1, [30, 0]); // the chord twice as long
    const m = (q.curves![1] as { mid: UV } | null) ?? (q.curves![0] as { mid: UV });
    expect(m.mid[0]).toBeCloseTo(10);
    expect(m.mid[1]).toBeCloseTo(20);
  });

  describe('tangents stay when a point moves', () => {
    const k = Math.SQRT1_2 * 10;
    // along x, a quarter arc up, straight up
    const fillet = { kind: 'line' as const, pts: [[0, 0], [10, 0], [20, 10], [20, 30]] as UV[], curves: [null, { mid: [10 + k, 10 - k] }, null] as (Curve | null)[] };
    const smoothAll = (p: typeof fillet | ReturnType<typeof pointMoved>, ...at: number[]) => at.forEach((i) => expect(isSmooth(p, i)).toBe(true));

    it('the start of the line before a fillet: the fillet follows, its end sliding up its side', () => {
      const q = pointMoved(fillet, 0, [0, -5]);
      smoothAll(q, 1, 2);
      expect(q.pts[1]).toEqual([10, 0]);
      expect(q.pts[3]).toEqual([20, 30]);
      expect(q.pts[2][0]).toBeCloseTo(20);
    });
    it('the arc\'s own start: tangent to both sides still', () => {
      const q = pointMoved(fillet, 1, [8, -3]);
      smoothAll(q, 1, 2);
      expect(q.pts[1]).toEqual([8, -3]);
      expect(q.pts[2][0]).toBeCloseTo(20);
    });
    it('arcs running on from each other stay so, in turn', () => {
      // along x, a quarter up, then a quarter on to the left: radius 10 both, turning the same way
      const chain = { kind: 'line' as const, pts: [[0, 0], [10, 0], [20, 10], [10, 20]] as UV[], curves: [null, { mid: [10 + k, 10 - k] }, { mid: [10 + k, 10 + k] }] as (Curve | null)[] };
      smoothAll(chain, 1, 2);
      smoothAll(pointMoved(chain, 0, [0, -5]), 1, 2);
    });
    it('a point between two arcs: both stay tangent there', () => {
      const r = 10;
      const a: UV[] = [[0, 0], [r, r], [2 * r, 2 * r]];
      const s = { kind: 'line' as const, pts: a, curves: [{ mid: [r * Math.SQRT1_2, r * (1 - Math.SQRT1_2)] }, { mid: [r + r * (1 - Math.SQRT1_2), r + r * Math.SQRT1_2] }] as Curve[] };
      smoothAll(s as never, 1);
      smoothAll(pointMoved(s, 1, [12, 8]), 1);
    });
    it('a corner stays a corner', () => {
      const corner = { kind: 'line' as const, pts: [[0, 0], [10, 0], [10, 10]] as UV[], curves: [null, null] as (Curve | null)[] };
      expect(isSmooth(pointMoved(corner, 1, [12, 3]), 1)).toBe(false);
    });
  });

  it('a smooth point turns the handle across it, keeping its length', () => {
    expect(isSmooth(s, 1)).toBe(true);
    const q = controlMoved(s, 1, 'c1', [10, 8]);
    const c2 = (q.curves![0] as { c2: UV }).c2;
    expect(c2[0]).toBeCloseTo(10);
    expect(c2[1]).toBeCloseTo(-Math.hypot(3, 3));
  });

  it('double-click: smooth to sharp, and back', () => {
    const sharp = smoothToggled(s, 1);
    expect(isSmooth(sharp, 1)).toBe(false);
    expect(smoothToggled(sharp, 1).curves).toBeTruthy();
    const corner = { kind: 'polygon' as const, pts: [[0, 0], [10, 0], [10, 10]] as UV[], r: 0, rot: 0 };
    expect(isSmooth(smoothToggled(corner, 1), 1)).toBe(true);
    expect(sidesOf(smoothToggled(corner, 1))[0].length).toBeGreaterThan(2);
  });

  it('an arc stays an arc: only the bezier side turns', () => {
    const q = { kind: 'polygon' as const, pts: [[0, 0], [10, 0]] as UV[], curves: [{ c1: [2, 5], c2: [8, 5] }, { mid: [5, -20] }] as Curve[], r: 0, rot: 0 };
    const t = smoothToggled(q, 1);
    expect(t.curves![1]).toEqual({ mid: [5, -20] });
    expect(isSmooth(t, 1)).toBe(true);
  });

  describe('an arc\'s middle', () => {
    // straight along x to (10, 0), then a quarter arc to the left, radius 10, middle at (10, 10)
    const k = Math.SQRT1_2 * 10;
    const after = { kind: 'line' as const, pts: [[0, 0], [10, 0], [20, 10]] as UV[], curves: [null, { mid: [10 + k, 10 - k] }] as (Curve | null)[] };

    it('is a handle', () => {
      const h = pointHandles(after).find((x) => x.handle.kind === 'centre')!;
      expect(h.at[0]).toBeCloseTo(10);
      expect(h.at[1]).toBeCloseTo(10);
    });

    it('moves square to the line before it: still tangent, its angle kept, the end moving', () => {
      const q = centreMoved(after, 1, [99, 20]); // only its y counts
      expect(q.pts[1]).toEqual([10, 0]);
      expect(q.pts[2][0]).toBeCloseTo(30);
      expect(q.pts[2][1]).toBeCloseTo(20);
      expect(isSmooth(q, 1)).toBe(true);
    });

    it('takes a typed radius, on the step otherwise', () => {
      expect(centreMoved(after, 1, [0, 0], 5).pts[2][0]).toBeCloseTo(15);
      expect(centreMoved(after, 1, [10, 13], undefined, 5).pts[2][0]).toBeCloseTo(25);
    });

    it('with no tangent: square to its chord, both ends staying', () => {
      const free = { kind: 'line' as const, pts: [[-10, 0], [10, 0]] as UV[], curves: [{ mid: [0, 10] }] as Curve[] };
      const q = centreMoved(free, 0, [50, 10]); // the middle above the chord: a smaller bulge, on the same side
      expect(q.pts).toEqual(free.pts);
      const m = (q.curves![0] as { mid: UV }).mid;
      expect(m[0]).toBeCloseTo(0);
      expect(m[1]).toBeCloseTo(Math.hypot(10, 10) + 10);
      const low = centreMoved(free, 0, [0, -5], 20);
      expect((low.curves![0] as { mid: UV }).mid[1]).toBeCloseTo(20 - Math.sqrt(300));
    });
  });

  it('a line end has nothing to toggle', () => {
    expect(smoothToggled(s, 0)).toEqual(s);
  });
});

describe('offsetPath', () => {
  const slot = { kind: 'polygon' as const, pts: [[0, 0], [40, 0], [40, 20], [0, 20]] as [number, number][], curves: [null, { mid: [50, 10] as [number, number] }, null, { mid: [-10, 10] as [number, number] }], r: 0, rot: 0 };
  it('a slot: arcs round the same middles, sides moved out, in both directions of travel', () => {
    for (const shape of [slot, { ...slot, pts: [...slot.pts].reverse() as [number, number][], curves: [null, slot.curves[1], null, slot.curves[3]] }]) {
      const { pts, curves } = offsetPath(shape, 5);
      const ys = pts.map((q) => q[1]).sort((a, b) => a - b);
      expect(ys[0]).toBeCloseTo(-5);
      expect(ys[3]).toBeCloseTo(25);
      const mids = curves.flatMap((c) => (c && 'mid' in c ? [c.mid[0]] : [])).sort((a, b) => a - b);
      expect(mids[0]).toBeCloseTo(-15);
      expect(mids[1]).toBeCloseTo(55);
    }
    const inner = offsetPath(slot, -5);
    expect(inner.curves[1] && 'mid' in inner.curves[1] && inner.curves[1].mid[0]).toBeCloseTo(45);
  });
  it('a line goes to its left', () => {
    const line = { kind: 'line' as const, pts: [[0, 0], [20, 0]] as [number, number][], curves: [{ c1: [5, 5] as [number, number], c2: [15, 5] as [number, number] }] };
    const { pts } = offsetPath(line, 2);
    expect(pts[0][1]).toBeGreaterThan(0);
    expect(pts[0][0]).toBeLessThan(0);
  });
  it('a corner between a line and an arc: they meet on the arc\'s circle', () => {
    const shape = { kind: 'polygon' as const, pts: [[0, 0], [20, 0], [0, 20]] as [number, number][], curves: [null, { mid: [14.1421, 14.1421] as [number, number] }, null], r: 0, rot: 0 };
    const { pts, curves } = offsetPath(shape, 2);
    expect(Math.hypot(...pts[1])).toBeCloseTo(22, 3);
    expect(pts[1][1]).toBeCloseTo(-2, 5);
    const c = curves[1]!;
    expect('mid' in c && Math.hypot(...c.mid)).toBeCloseTo(22, 3);
  });
});

describe('an arc tangent at both ends', () => {
  // a rounded corner: x axis, a quarter arc, then up
  const corner = { kind: 'line' as const, pts: [[0, 0], [20, 0], [30, 10], [30, 40]] as [number, number][], curves: [null, { mid: [20 + 10 * Math.SQRT1_2, 10 - 10 * Math.SQRT1_2] as [number, number] }, null] };
  it('slides its ends along both sides, as a fillet', () => {
    const q = centreMoved(corner, 1, [0, 0], 5);
    expect(q.pts[1][0]).toBeCloseTo(25);
    expect(q.pts[1][1]).toBeCloseTo(0);
    expect(q.pts[2][0]).toBeCloseTo(30);
    expect(q.pts[2][1]).toBeCloseTo(5);
    expect(isSmooth(q, 1)).toBe(true);
    expect(isSmooth(q, 2)).toBe(true);
    expect(q.pts[0]).toEqual([0, 0]);
    expect(q.pts[3]).toEqual([30, 40]);
  });
  it('stops where a side ends', () => {
    const q = centreMoved(corner, 1, [0, 0], 500);
    expect(q.pts[1][0]).toBeCloseTo(0);
    expect(q.pts[1][1]).toBeCloseTo(0);
  });
});

describe('sides keep their formulas', () => {
  const ex2 = (e: string) => ({ e, u: 'mm' as const });
  const doc = (d: string) => ({ params: { $d: ex2(d) }, bodies: [], sketches: [{ shapes: [{ id: 'a', kind: 'line', pts: [[0, 0], [30, 0], [30, 10]], sizes: [{ l: ex2('$d*3') }, null] }, { id: 'b', kind: 'line', pts: [[0, 0], [10, 0], [20, 10]], curves: [null, { mid: [17.0711, 2.9289] }], sizes: [null, { d: ex2('$d*2') }] }, { id: 'c', kind: 'line', pts: [[0, 0], [10, 0]] }] }] }) as unknown as Doc;
  it('a side follows its length, what comes after it along; an arc its diameter', () => {
    const prev = doc('10');
    const next = followSizes({ ...prev, params: { $d: ex2('20') } }, prev);
    const [a, b, c] = next.sketches[0].shapes as unknown as { pts: UV[]; curves?: ({ mid: UV } | null)[] }[];
    expect(a.pts[1]).toEqual([60, 0]);
    expect(a.pts[2]).toEqual([60, 10]);
    expect(arcOf(b.pts[1], b.curves![1]!.mid, b.pts[2])!.r).toBeCloseTo(20, 2);
    expect(c).toBe(prev.sketches[0].shapes[2]);
  });
  it('a polygon keeps its form: a rectangle stays one, its last point stays', () => {
    const p = sized({ kind: 'polygon', pts: [[0, 0], [30, 0], [30, 10], [0, 10]], r: 0, rot: 0, sizes: [{ l: 50 }] } as Parameters<typeof sized>[0]);
    expect(p.pts).toEqual([[0, 0], [50, 0], [50, 10], [0, 10]]);
  });
  it('a rectangle drawn as a polygon with three sides sized stays one when any of them changes (the closing side takes it up)', () => {
    const rect = (sizes: { l: number }[]) => sized({ kind: 'polygon', pts: [[0, 0], [30, 0], [30, 20], [0, 20]], r: 0, rot: 0, sizes } as Parameters<typeof sized>[0]).pts.map(([x, y]) => [+x.toFixed(9), +y.toFixed(9)]);
    expect(rect([{ l: 30 }, { l: 8 }, { l: 30 }])).toEqual([[0, 0], [30, 0], [30, 8], [0, 8]]);
    expect(rect([{ l: 50 }, { l: 20 }, { l: 50 }])).toEqual([[0, 0], [50, 0], [50, 20], [0, 20]]);
  });
  it('a bend after a changed side comes along unchanged', () => {
    const p = sized({ kind: 'line', pts: [[0, 0], [10, 0], [20, 0], [30, 10]], curves: [null, { c1: [12, 2], c2: [18, 2] }, { mid: [26, 2] }], sizes: [{ l: 15 }] } as Parameters<typeof sized>[0]);
    expect(p.pts).toEqual([[0, 0], [15, 0], [25, 0], [35, 10]]);
    expect(p.curves).toEqual([null, { c1: [17, 2], c2: [23, 2] }, { mid: [31, 2] }]);
  });
  it('nothing happens while the parameters stay', () => {
    const prev = doc('10');
    const next = { ...prev, bodies: [] };
    expect(followSizes(next, prev)).toBe(next);
  });
  it('a turned polygon keeps its reference point, not its first one', () => {
    const shape = (l: string) => ({ id: 't', kind: 'polygon', pts: [[0, 0], [30, 0], [30, 10], [0, 10]], r: ex2('0'), rot: { e: '30', u: 'mm' }, sizes: [{ l: ex2(l) }, null, null, null] });
    const turned = (pts: UV[]) => bakeTurn({ kind: 'polygon', pts, r: 0, rot: 30 }).pts;
    const prev = { params: { $w: ex2('30') }, bodies: [], sketches: [{ shapes: [shape('$w')] }] } as unknown as Doc;
    const next = { ...prev, params: { $w: ex2('50') } };
    for (const [ref, corner] of [[[-1, -1], 0], [[1, 1], 2]] as [UV, number][]) {
      const s = followSizes(next, prev, () => ref).sketches[0].shapes[0] as unknown as { pts: UV[] };
      const [was, now] = [turned(shape('').pts as UV[])[corner], turned(s.pts)[corner]];
      expect(Math.hypot(now[0] - was[0], now[1] - was[1])).toBeLessThan(1e-3);
      expect(Math.hypot(s.pts[1][0] - s.pts[0][0], s.pts[1][1] - s.pts[0][1])).toBeCloseTo(50, 3);
    }
  });
  it('an unturned polygon keeps its chosen reference point; none chosen, its first point', () => {
    const shape = { id: 'u', kind: 'polygon', pts: [[0, 0], [30, 0], [30, 10], [0, 10]], r: ex2('0'), rot: ex2('0'), sizes: [{ l: ex2('$w') }, null, null, null] };
    const prev = { params: { $w: ex2('30') }, bodies: [], sketches: [{ shapes: [shape] }] } as unknown as Doc;
    const next = { ...prev, params: { $w: ex2('50') } };
    const pts = (ref?: UV) => (followSizes(next, prev, () => ref).sketches[0].shapes[0] as unknown as { pts: UV[] }).pts;
    expect(pts([1, 1])[2]).toEqual([30, 10]); // the top right corner stays
    expect(pts([1, 1])[0]).toEqual([-20, 0]);
    expect(pts()[0]).toEqual([0, 0]);
  });
  it("an arc's sweep stays: its start and the way it leaves it stay, its end and what follows move", () => {
    // straight on, then a quarter arc of R 10 turning left, then straight up
    const line = (deg: string) => ({ id: 'q', kind: 'line', pts: [[0, 0], [10, 0], [20, 10], [20, 30]], curves: [null, { mid: [10 + 10 * Math.SQRT1_2, 10 - 10 * Math.SQRT1_2] }, null], sizes: [null, { deg: ex2(deg) }, null] });
    const prev = { params: { $a: ex2('90') }, bodies: [], sketches: [{ shapes: [line('$a')] }] } as unknown as Doc;
    const s = followSizes({ ...prev, params: { $a: ex2('180') } }, prev).sketches[0].shapes[0] as unknown as { pts: UV[]; curves: ({ mid: UV } | null)[] };
    expect(s.pts[1]).toEqual([10, 0]);
    expect(s.pts[2][0]).toBeCloseTo(10, 3); // half round: back above its start
    expect(s.pts[2][1]).toBeCloseTo(20, 3);
    const arc = arcOf(s.pts[1], s.curves[1]!.mid, s.pts[2])!;
    expect(arc.r).toBeCloseTo(10, 3);
    expect(Math.abs(arc.a1 - arc.a0)).toBeCloseTo(Math.PI, 3);
    expect(s.pts[3][0]).toBeCloseTo(10, 3); // the side after it moved along
    expect(s.pts[3][1]).toBeCloseTo(40, 3);
    // with a diameter too: that radius
    const both = sized({ kind: 'line', pts: [[0, 0], [10, 0], [20, 10]], curves: [null, { mid: [10 + 10 * Math.SQRT1_2, 10 - 10 * Math.SQRT1_2] }], sizes: [null, { d: 40, deg: 90 }] } as Parameters<typeof sized>[0]);
    expect(both.pts[2][0]).toBeCloseTo(30, 6);
    expect(both.pts[2][1]).toBeCloseTo(20, 6);
    // in a polygon its last point stays
    const shut = sized({ kind: 'polygon', pts: [[0, 0], [10, 0], [20, 10], [20, 30], [0, 30]], curves: [null, { mid: [10 + 10 * Math.SQRT1_2, 10 - 10 * Math.SQRT1_2] }, null, null, null], r: 0, rot: 0, sizes: [null, { deg: 180 }] } as Parameters<typeof sized>[0]);
    expect(shut.pts.map(([x, y]) => [+x.toFixed(6), +y.toFixed(6)])).toEqual([[0, 0], [10, 0], [10, 20], [10, 40], [0, 30]]);
  });
  it('an angle from its base', () => {
    const p = sized({ kind: 'line', pts: [[0, 0], [10, 0]], sizes: [{ l: 10, deg: 90, base: 0 }] } as Parameters<typeof sized>[0]);
    expect(p.pts[1][0]).toBeCloseTo(0);
    expect(p.pts[1][1]).toBeCloseTo(10);
  });
});

describe('onto the true curve', () => {
  it('a point on a chord goes onto the circle through its neighbours', () => {
    const at = (deg: number): UV => [25 * Math.cos((deg * Math.PI) / 180), 25 * Math.sin((deg * Math.PI) / 180)];
    const [a, b, c] = [at(0), at(5), at(10)];
    const on = ontoArcThrough(a, b, c, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]);
    expect(Math.hypot(...on)).toBeCloseTo(25, 9);
  });
  it('three points in line: stays', () => {
    expect(ontoArcThrough([0, 0], [1, 0], [2, 0], [0.5, 0])).toEqual([0.5, 0]);
  });
});

const hillLine = { kind: 'line' as const, pts: [[0, 0], [30, 0]] as UV[], curves: [{ c1: [0, -20], c2: [30, -20] } as Curve] };

describe('exact outlines', () => {
  const rounded = { kind: 'rect' as const, x: 0, y: 0, w: 40, h: 20, r: 5, rot: 0 };
  const hill = { kind: 'polygon' as const, pts: [[0, 0], [30, 0]] as UV[], curves: [{ c1: [0, -20], c2: [30, -20] } as Curve, null], r: 0, rot: 0 };
  const dense = (p: Parameters<typeof segments>[0]) => {
    const pts = segments(p).flatMap((g) => segPoints(g, 1e-6).slice(0, -1));
    return Math.abs(pts.reduce((s, [x, y], i) => s + x * pts[(i + 1) % pts.length][1] - pts[(i + 1) % pts.length][0] * y, 0)) / 2;
  };

  it('areas: rounded corners taken off, arcs and beziers exact', () => {
    expect(area(rounded)).toBeCloseTo(800 - (4 - Math.PI) * 25, 9);
    expect(area(halfDisc)).toBeCloseTo(50 * Math.PI, 9);
    expect(area(hill)).toBeCloseTo(dense(hill), 4);
    expect(area({ ...rounded, r: -5 })).toBeCloseTo(800 - 4 * 12.5, 9); // chamfers
  });

  it('lengths along the true curve, not its chords', () => {
    expect(outlineLength({ kind: 'line', pts: [[-50, 0], [50, 0]], curves: [{ mid: [0, 50] }] })).toBeCloseTo(50 * Math.PI, 9);
    const pts = segPoints(segments(hill)[0], 1e-7);
    expect(outlineLength({ kind: 'line', pts: hill.pts, curves: [hill.curves[0]] })).toBeCloseTo(pts.reduce((n, q, i) => n + (i ? Math.hypot(q[0] - pts[i - 1][0], q[1] - pts[i - 1][1]) : 0), 0), 6);
  });

  it('bounds, inside and distance on the true outline', () => {
    expect(bounds(halfDisc)).toEqual([-10, 0, 10, 10]);
    expect(bounds(hill)[1]).toBeCloseTo(-15, 9); // the bezier's lowest point: ¾ of its handles' depth
    expect(inside(rounded, 19.5, 9.5)).toBe(false); // cut off by the rounding
    expect(inside(rounded, 19, 0)).toBe(true);
    expect(inside(halfDisc, 0, 9.9999)).toBe(true);
    expect(inside(halfDisc, 7.072, 7.072)).toBe(false);
    expect(edgeDistance(rounded, 20, 10)).toBeCloseTo(5 * Math.SQRT2 - 5, 9);
  });

  it('a half disc in a rect is a hole even with its centre on its own edge', () => {
    expect(nesting([{ kind: 'rect', x: 0, y: 0, w: 40, h: 40, r: 0, rot: 0 }, { ...halfDisc, pts: [[-10, 0], [10, 0]] }])).toEqual([0, 1]);
    expect(nesting([{ kind: 'rect', x: 0, y: 20, w: 40, h: 40, r: 0, rot: 0 }, halfDisc])).toEqual([0, 1]);
  });

  it('crossings of lines and arcs found exactly; points along a side by its true length', () => {
    const circle = segments({ kind: 'circle', x: 0, y: 0, d: 20 });
    const tangent = { a: [-20, 10] as UV, b: [20, 10] as UV };
    expect(circle.flatMap((g) => segCrossings(g, tangent)!)).toEqual([[0, 10]]);
    const other = segments({ kind: 'circle', x: 10, y: 0, d: 20 });
    const ys = circle.flatMap((g) => other.flatMap((h) => segCrossings(g, h)!)).map((q) => +q[1].toFixed(9)).sort((a, b) => a - b);
    expect(ys).toEqual([-8.660254038, 8.660254038]);
    const half = segments(halfDisc)[1];
    const q = pointAlong(half, segLength(half) / 3);
    expect(Math.atan2(q[1], q[0])).toBeCloseTo(Math.PI / 3, 9); // from (10, 0) round to (-10, 0)
    expect(segCrossings(segments(hillLine)[0], tangent)).toBeNull();
  });
});

describe('biarcs', () => {
  it('a bezier as arcs, every point of it within 1 µm of them, tangent where they meet', () => {
    const [a, c1, c2, b]: UV[] = [[0, 0], [10, 40], [60, -30], [70, 10]];
    const at = (t: number): UV => [0, 1].map((k) => (1 - t) ** 3 * a[k] + 3 * (1 - t) ** 2 * t * c1[k] + 3 * (1 - t) * t ** 2 * c2[k] + t ** 3 * b[k]) as UV;
    const dir = (t: number): UV => [0, 1].map((k) => 3 * (1 - t) ** 2 * (c1[k] - a[k]) + 6 * (1 - t) * t * (c2[k] - c1[k]) + 3 * t ** 2 * (b[k] - c2[k])) as UV;
    const fit = biarcs(at, dir, 1e-3);
    const segs = fit.curves.map((c, i) => ({ a: fit.pts[i], b: fit.pts[i + 1], c }));
    for (let i = 0; i <= 2000; i++) {
      const q = at(i / 2000);
      expect(Math.min(...segs.map((g) => edgeDistance({ kind: 'line', pts: [g.a, g.b], curves: [g.c] }, ...q)))).toBeLessThan(1e-3);
    }
    // neighbours run on in the same direction
    for (let i = 1; i < segs.length; i++) {
      const [, out] = sideDirs(segs[i - 1].a, segs[i - 1].c, segs[i - 1].b);
      const [into] = sideDirs(segs[i].a, segs[i].c, segs[i].b);
      expect((out[0] * into[1] - out[1] * into[0]) / (Math.hypot(...out) * Math.hypot(...into))).toBeCloseTo(0, 6);
    }
  });
});

describe('offsets of beziers', () => {
  const [a, c1, c2, b]: UV[] = [[0, 0], [10, 30], [40, -20], [50, 10]];
  const at = (t: number): UV => [0, 1].map((k) => (1 - t) ** 3 * a[k] + 3 * (1 - t) ** 2 * t * c1[k] + 3 * (1 - t) * t ** 2 * c2[k] + t ** 3 * b[k]) as UV;
  const dir = (t: number): UV => [0, 1].map((k) => 3 * (1 - t) ** 2 * (c1[k] - a[k]) + 6 * (1 - t) * t * (c2[k] - c1[k]) + 3 * t ** 2 * (b[k] - c2[k])) as UV;
  /** The true offset's point at t: d mm to the left. */
  const offAt = (t: number, d: number): UV => {
    const [q, v] = [at(t), dir(t)];
    const l = Math.hypot(...v);
    return [q[0] - (v[1] / l) * d, q[1] + (v[0] / l) * d];
  };

  it('every point of the true offset lies within 1 µm of the offset line, both ways', () => {
    for (const d of [2, -2, 5]) {
      const out = offsetPath({ kind: 'line', pts: [a, b], curves: [{ c1, c2 }] }, d);
      const line = { kind: 'line' as const, ...out };
      for (let i = 0; i <= 400; i++) expect(edgeDistance(line, ...offAt(i / 400, d)), `d ${d}`).toBeLessThan(1e-3);
      // and the offset line lies on the true offset: its pieces' points are d from the bezier
      for (const g of segments(line)) for (const q of segPoints(g, 1e-4)) expect(Math.abs(edgeDistance({ kind: 'line', pts: [a, b], curves: [{ c1, c2 }] }, ...q) - Math.abs(d))).toBeLessThan(1e-3);
    }
  });

  it('a corner that opens takes a mitre on the end tangents; one that closes, the offsets crossing', () => {
    // a bezier then a straight line on, turned left at the joint: offset to the right (-) opens, to the left (+) closes
    const shape = { kind: 'line' as const, pts: [a, b, [50, 40]] as UV[], curves: [{ c1, c2 }, null] };
    for (const d of [-3, 3]) {
      const out = { kind: 'line' as const, ...offsetPath(shape, d) };
      // the end is d from the straight line and the start d from the bezier's
      const last = out.pts.at(-1)!;
      expect(Math.abs(last[0] - 50)).toBeCloseTo(Math.abs(d), 9);
      // all of it d from the shape (a mitre's tip is farther: that one only where it opens)
      for (const g of segments(out)) for (const q of segPoints(g, 1e-4)) expect(edgeDistance(shape, ...q)).toBeGreaterThan(Math.abs(d) - 1e-3);
    }
  });
});

describe('offsets turning sides inside out', () => {
  it('an arc offset past its radius goes, its neighbours meet', () => {
    // a 30 × 20 plate with a bump R2 on its right side, shrunk by 3: the bump goes, the right side is straight at x 27
    const plate = { kind: 'polygon' as const, pts: [[0, 0], [30, 0], [30, 8], [30, 12], [30, 20], [0, 20]] as UV[], curves: [null, null, { mid: [32, 10] } as Curve, null, null, null], r: 0, rot: 0 };
    const out = offsetPath(plate, -3);
    expect(out.curves.every((c) => !c)).toBe(true);
    expect(area({ kind: 'polygon', ...out, r: 0, rot: 0 })).toBeCloseTo(24 * 14, 9);
  });

  it('a bezier bending tighter than the offset loses its loop: nothing of it nearer its bend than the offset, no crossing', () => {
    // a sharp tip (R about 3.6 at its middle), its legs 20 apart: offset 5 or 6 into it loops round the tip and crosses back
    const tip = { kind: 'line' as const, pts: [[-10, 0], [10, 0]] as UV[], curves: [{ c1: [-2, 15], c2: [2, 15] } as Curve] };
    for (const d of [6, -5, -6]) {
      const out = { kind: 'line' as const, ...offsetPath(tip, d) };
      expect(out.pts.length, `d ${d}`).toBeGreaterThan(1);
      // never nearer than the offset to its bend (a loop would be)
      const bend = Array.from({ length: 2001 }, (_, k): UV => {
        const t = 0.3 + (0.4 * k) / 2000;
        return [0, 1].map((m) => (1 - t) ** 3 * tip.pts[0][m] + 3 * (1 - t) ** 2 * t * (tip.curves[0] as { c1: UV }).c1[m] + 3 * (1 - t) * t ** 2 * (tip.curves[0] as { c2: UV }).c2[m] + t ** 3 * tip.pts[1][m]) as UV;
      });
      for (const g of segments(out)) for (const q of segPoints(g, 1e-3)) expect(Math.min(...bend.map((b) => Math.hypot(b[0] - q[0], b[1] - q[1]))), `d ${d}`).toBeGreaterThan(Math.abs(d) - 1e-3);
      // and it does not cross itself
      const flat = segments(out).flatMap((g, i) => segPoints(g, 1e-3).slice(i ? 1 : 0));
      for (let i = 0; i + 1 < flat.length; i++)
        for (let j = i + 2; j + 1 < flat.length; j++) {
          const [p, q, r, t] = [flat[i], flat[i + 1], flat[j], flat[j + 1]];
          const den = (q[0] - p[0]) * (t[1] - r[1]) - (q[1] - p[1]) * (t[0] - r[0]);
          if (Math.abs(den) < 1e-15) continue;
          const u = ((r[0] - p[0]) * (t[1] - r[1]) - (r[1] - p[1]) * (t[0] - r[0])) / den;
          const w = ((r[0] - p[0]) * (q[1] - p[1]) - (r[1] - p[1]) * (q[0] - p[0])) / den;
          expect(u > 1e-9 && u < 1 - 1e-9 && w > 1e-9 && w < 1 - 1e-9, `d ${d} crosses itself`).toBe(false);
        }
    }
    // offset wider than the curve holds (12 into a U 20 wide): it never comes back, nothing is left
    const u = { kind: 'line' as const, pts: [[-10, 0], [10, 0]] as UV[], curves: [{ c1: [-10, 15], c2: [10, 15] } as Curve] };
    expect(offsetPath(u, -12).pts).toHaveLength(0);
  });
});


describe('offsets at any distance (bug reports 2026-12-06)', () => {
  /** Whether an outline's pieces cross each other anywhere. */
  const crossesItself = (p: Parameters<typeof segments>[0]) => {
    const flat = segments(p).flatMap((g, i) => segPoints(g, 1e-3).slice(i ? 1 : 0));
    for (let i = 0; i + 1 < flat.length; i++)
      for (let j = i + 2; j + 1 < flat.length; j++) {
        const [a, b, c, e] = [flat[i], flat[i + 1], flat[j], flat[j + 1]];
        const den = (b[0] - a[0]) * (e[1] - c[1]) - (b[1] - a[1]) * (e[0] - c[0]);
        if (Math.abs(den) < 1e-15) continue;
        const u = ((c[0] - a[0]) * (e[1] - c[1]) - (c[1] - a[1]) * (e[0] - c[0])) / den;
        const w = ((c[0] - a[0]) * (b[1] - a[1]) - (c[1] - a[1]) * (b[0] - a[0])) / den;
        if (u > 1e-9 && u < 1 - 1e-9 && w > 1e-9 && w < 1 - 1e-9) return true;
      }
    return false;
  };
  // a line of four beziers, its last a 0.9 mm hook turning back up
  const hook = {
    kind: 'line' as const,
    pts: [[-16, -8], [7.974822, 51.339767], [59.882954, 66.224184], [60.232002, 46.22723], [60.251569, 47.126698]] as UV[],
    curves: [{ c1: [-8.008393, 11.779922], c2: [-7.275889, 36.42243] }, { c1: [20.842609, 63.926269], c2: [41.968484, 67.976831] }, { c1: [66.517942, 65.575055], c2: [60.103347, 52.892655] }, { c1: [60.237789, 45.927392], c2: [60.245047, 46.826875] }] as Curve[],
  };

  it('a line: nothing nearer it than the offset, never crossing itself, whatever the distance', () => {
    for (const d of [0.5, -1, 3, -5, 12, -27, 30, -60, 100, -200]) {
      const out = { kind: 'line' as const, ...offsetPath(hook, d) };
      expect(out.pts.length, `d ${d}`).toBeGreaterThan(1);
      for (const g of segments(out)) for (const q of segPoints(g, 1e-3)) expect(edgeDistance(hook, ...q), `d ${d}`).toBeGreaterThan(Math.abs(d) - 3e-3);
      expect(crossesItself(out), `d ${d}`).toBe(false);
    }
    // into the hook: no line back across it, the offset ends beside its last long bezier
    expect(offsetPath(hook, 12).pts.at(-1)![0]).toBeCloseTo(72.23, 1);
  });

  it('a straight outline shrunk past its width: what stays is a true inset, or nothing', () => {
    const plate = { kind: 'polygon' as const, pts: [[0, 0], [40, 0], [40, 20], [0, 20]] as UV[], r: 0, rot: 0 };
    expect(area({ kind: 'polygon', ...offsetPath(plate, -8), r: 0, rot: 0 })).toBeCloseTo(24 * 4, 9);
    expect(offsetPath(plate, -12).pts).toHaveLength(0);
    // an L, its arms 10 wide: shrunk by 4 an L again, by 30 nothing near it left
    const l = { kind: 'polygon' as const, pts: [[0, 0], [50, 0], [50, 10], [10, 10], [10, 50], [0, 50]] as UV[], r: 0, rot: 0 };
    expect(area({ kind: 'polygon', ...offsetPath(l, -4), r: 0, rot: 0 })).toBeCloseTo(42 * 2 + 2 * 40, 6);
    for (const d of [-6, -30]) {
      const out = offsetPath(l, d);
      for (const q of out.pts) expect(edgeDistance(l, ...q), `d ${d}`).toBeGreaterThan(Math.abs(d) - 3e-3);
    }
  });
});
