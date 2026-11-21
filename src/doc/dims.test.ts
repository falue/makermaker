import { describe, expect, it } from 'vitest';
import { DIM, dimText, linear, linearSize, round } from './dims';

const close = (a: number[], b: number[]) => a.forEach((v, i) => expect(v).toBeCloseTo(b[i], 9));

describe('dimensions (ISO 129)', () => {
  it('measures along its direction and writes the value short', () => {
    expect(linearSize({ dir: 'h' }, [0, 0], [30, 4])).toBe(30);
    expect(linearSize({ dir: 'v' }, [0, 0], [30, 4])).toBe(4);
    expect(linearSize({ dir: 'aligned' }, [0, 0], [3, 4])).toBe(5);
    expect([dimText(30), dimText(12.5), dimText(1 / 3)]).toEqual(['30', '12.5', '0.33']);
  });
  it('draws a horizontal one: extension lines off the feature and past the line, ticks at 45°, the value above', () => {
    const d = linear('h', [10, 0], [40, 5], 10, '30', 0, undefined, 'sia400');
    const [ext1, ext2, line] = d.lines;
    const tick1 = d.ticks[0];
    const o = (DIM.tick / 2) * Math.SQRT1_2;
    close(ext1.flat(), [10, DIM.off, 10, 10 + DIM.over]);
    close(ext2.flat(), [40, 5 + DIM.off, 40, 10 + DIM.over]);
    // on past the extension lines as far as the ticks reach
    close(line.flat(), [10 - o, 10, 40 + o, 10]);
    expect(Math.hypot(tick1[1][0] - tick1[0][0], tick1[1][1] - tick1[0][1])).toBeCloseTo(DIM.tick, 9);
    expect(tick1[1][0] - tick1[0][0]).toBeCloseTo(tick1[1][1] - tick1[0][1], 9); // 45°
    expect(d.text).toEqual({ at: [25, 10 + DIM.lift], text: '30', align: 'left' });
  });
  it('draws a vertical one with its value turned on its left, reading upwards, and one below its points with extension lines downward', () => {
    const v = linear('v', [0, 0], [0, 20], -8, '20', 4, undefined, 'sia400');
    close(v.lines[2].flat(), [-8, -(DIM.tick / 2) * Math.SQRT1_2, -8, 20 + (DIM.tick / 2) * Math.SQRT1_2]);
    expect(v.text).toEqual({ at: [-8 - DIM.lift, 8], text: '20', align: 'left', turn: 90 });
    // its ticks from top left to bottom right
    const [t0, t1] = v.ticks[0];
    expect(Math.sign(t1[0] - t0[0])).toBe(-Math.sign(t1[1] - t0[1]));
    const below = linear('h', [0, 0], [10, 0], -6, '10', 0, undefined, 'sia400');
    close(below.lines[0].flat(), [0, -DIM.off, 0, -6 - DIM.over]);
  });
  it('puts a value too wide for the line past its far end, the line carried on under it', () => {
    const d = linear('h', [0, 0], [4, 0], 5, '12.5', 6, undefined, 'sia400');
    close(d.lines[2].flat(), [-(DIM.tick / 2) * Math.SQRT1_2, 5, 4 + 6 + 2 * DIM.gap, 5]);
    expect(d.text).toEqual({ at: [4 + DIM.gap, 5 + DIM.lift], text: '12.5', align: 'left' });
    close(linear('h', [0, 0], [20, 0], 5, '20', 6, undefined, 'sia400').lines[2].flat(), [-(DIM.tick / 2) * Math.SQRT1_2, 5, 20 + (DIM.tick / 2) * Math.SQRT1_2, 5]);
  });
  it('turns a slanted one\'s value along its line, reading left to right', () => {
    // from upper right to lower left: read the other way, its value above the line as read
    const d = linear('aligned', [10, 10], [0, 0], 0, '14.14', 6);
    expect(d.text.turn).toBeCloseTo(45, 9);
    close(d.text.at, [5 - DIM.lift * Math.SQRT1_2 - 3 * Math.SQRT1_2, 5 + DIM.lift * Math.SQRT1_2 - 3 * Math.SQRT1_2]);
  });
  it('draws ISO 129-1: filled arrows inside the extension lines (outside when short), the line ending at them, extension lines 2 mm off', () => {
    const d = linear('h', [10, 0], [40, 0], 10, '30', 4);
    expect(d.ticks).toEqual([]);
    close(d.lines[2].flat(), [10, 10, 40, 10]);
    close(d.lines[0][0], [10, DIM.offIso]);
    expect(d.fills!.map((f) => f[0])).toEqual([[10, 10], [40, 10]]);
    // the first arrow's body inside, towards the second
    expect(Math.min(...d.fills![0].map((p) => p[0]))).toBe(10);
    const short = linear('h', [0, 0], [4, 0], 5, '4', 2);
    expect(Math.max(...short.fills![0].map((p) => p[0]))).toBe(0);
  });
  it('draws a diameter as a label: its value on a shelf beside the elbow away from the tip, a leader to the rim', () => {
    const d = round([0, 0], 5, [10, 10], 'Ø10', undefined, 'sia400', 8);
    const [shelf, leader, arrow] = d.lines;
    expect(shelf).toEqual([[10, 10], [10 + DIM.shoulder / 2 + 8, 10]]); // the tip lies left: the value right of the elbow
    close(leader.at(-1)!, [5 * Math.SQRT1_2, 5 * Math.SQRT1_2]);
    expect(arrow[1]).toEqual(leader.at(-1)); // SIA 400: two lines at the rim
    expect(d.text).toEqual({ at: [10 + DIM.shoulder / 2, 10 + DIM.lift], text: 'Ø10', align: 'left' });
    // the tip to the right: the value left of the elbow, ending at its shelf's far end; ISO: a filled arrowhead
    const r = round([0, 0], 5, [-10, 0], 'R5', undefined, 'iso129', 4);
    expect(r.text.at[0]).toBe(-10 - DIM.shoulder / 2 - 4);
    expect(r.fills).toHaveLength(1);
  });
});
