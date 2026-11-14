import { describe, expect, it } from 'vitest';
import { BASE, capFrame, startFrame } from './frames';

describe('startFrame', () => {
  const tidy = (v: number[]) => v.map((x) => x + 0);
  it('an extrusion up from the ground: its start face looks down, on the ground or as far back as it reaches', () => {
    const f = startFrame(BASE.xy, 20);
    expect([f.o, f.n, f.y].map(tidy)).toEqual([[0, 0, 0], [0, 0, -1], [0, -1, 0]]);
    expect(tidy(startFrame(BASE.xy, 20, 5).o)).toEqual([0, 0, -5]);
  });
  it('one growing against its plane (flipped): its start face looks up', () => {
    const f = startFrame(BASE.xy, -20, 5);
    expect([f.o, f.n].map(tidy)).toEqual([[0, 0, 5], [0, 0, 1]]);
  });
});

describe('capFrame', () => {
  const tidy = (v: number[]) => v.map((x) => x + 0);
  it('its end face looks out of the body, up or down', () => {
    expect([capFrame(BASE.xy, 20).o, capFrame(BASE.xy, 20).n].map(tidy)).toEqual([[0, 0, 20], [0, 0, 1]]);
    const f = capFrame(BASE.xy, -20);
    expect([f.o, f.n, f.y].map(tidy)).toEqual([[0, 0, -20], [0, 0, -1], [0, -1, 0]]);
  });
});
