import { unzipSync, zipSync, strToU8 } from 'fflate';
import { describe, expect, it } from 'vitest';
import { sampleDoc } from '../doc/sample';
import { addVersion, pack, unpack } from './design';
import { cacheKey } from '../kernel/meshCache';
import type { BodyMesh } from '../kernel/build';

describe('design file', () => {
  it('round-trips the document and its history', async () => {
    const doc = sampleDoc();
    const versions = addVersion(addVersion([], doc), doc);
    expect(versions).toHaveLength(1);
    const back = unpack(await pack(doc, versions));
    expect(back.doc).toEqual(doc);
    expect(back.versions).toEqual(versions);
  });

  it('keeps the names given to versions', async () => {
    const doc = sampleDoc();
    const versions = [{ ...addVersion([], doc)[0], name: 'Before the lid' }];
    expect(unpack(await pack(doc, versions)).versions[0].name).toBe('Before the lid');
  });

  // a body holding an imported file of `text`
  const base = sampleDoc();
  const withFile = (text: string, name = 'A') => {
    const doc = base;
    const body = { ...doc.bodies[0], name, features: [{ id: 'f', type: 'step' as const, source: 'x.step', data: text }] };
    return { ...doc, bodies: [body, ...doc.bodies.slice(1)] };
  };
  const long = (seed: number) => Array.from({ length: 4000 }, (_, i) => (i * seed) % 7919).join(',');

  it('stores a long text once, however many versions hold it', async () => {
    const text = long(31);
    const versions = Array.from({ length: 20 }, (_, i) => ({ savedAt: `t${String(i).padStart(2, '0')}`, doc: withFile(text, `v${i}`) }));
    const files = unzipSync(await pack(withFile(text), versions));
    expect(Object.keys(files).filter((k) => k.startsWith('blobs/'))).toHaveLength(1);
    const back = unpack(await pack(withFile(text), versions));
    expect(back.doc).toEqual(withFile(text));
    expect(back.versions).toEqual(versions);
  });

  it('keeps an older file text a version still uses', async () => {
    const [old, now] = [long(31), long(37)];
    const bytes = await pack(withFile(now), [{ savedAt: 't', doc: withFile(old) }]);
    expect(Object.keys(unzipSync(bytes)).filter((k) => k.startsWith('blobs/'))).toHaveLength(2);
    const back = unpack(bytes);
    expect(back.doc).toEqual(withFile(now));
    expect(back.versions[0].doc).toEqual(withFile(old));
  });

  it('packs again from what it kept: each blob still in, named as before', async () => {
    const [old, now] = [long(31), long(37)];
    const versions = [{ savedAt: 't', doc: withFile(old) }];
    const names = async () => Object.keys(unzipSync(await pack(withFile(now), versions))).filter((k) => k.startsWith('blobs/')).sort();
    const first = await names();
    expect(first).toHaveLength(2);
    expect(await names()).toEqual(first); // the version's JSON kept: its blob still comes along
    const back = unpack(await pack(withFile(now), versions));
    expect(back.versions[0].doc).toEqual(withFile(old));
  });

  it('packs a kept version again after a pack without it (a bug report)', async () => {
    const [old, now] = [long(41), long(43)];
    const versions = [{ savedAt: 't', doc: withFile(old) }];
    await pack(withFile(now), versions);
    await pack(withFile(now), []);
    expect(unpack(await pack(withFile(now), versions)).versions[0].doc).toEqual(withFile(old));
  });

  it('opens a file without blobs, and names a missing one', async () => {
    const doc = sampleDoc();
    expect(unpack(zipSync({ 'document.json': strToU8(JSON.stringify(doc)) })).doc).toEqual(doc);
    const broken = JSON.stringify(withFile(long(31))).replace(/"data":"[^"]*"/, '"data":{"$blob":"9"}');
    expect(() => unpack(zipSync({ 'document.json': strToU8(broken) }))).toThrow('blobs/9');
  });

  it('keeps worked out drawings, their numbers to a thousandth', async () => {
    const drawing = { lines: [{ hole: false, pts: [[0, 0], [10.123456, 3]] as [number, number][], curves: [null] }], hatch: [], holes: [], corners: [] };
    const { drawings } = unpack(await pack(sampleDoc(), [], [], [{ key: 'abc', drawing }]));
    expect(drawings).toEqual([{ key: 'abc', drawing: { ...drawing, lines: [{ ...drawing.lines[0], pts: [[0, 0], [10.123, 3]] }] } }]);
    expect(unpack(await pack(sampleDoc(), [])).drawings).toEqual([]);
  });

  it('rejects unknown schemas', async () => {
    const bytes = await pack({ ...sampleDoc(), schema: 9 as 39 }, []);
    expect(() => unpack(bytes)).toThrow('schema');
  });

  it('keeps cached meshes: exact numbers as they are, points and normals within a hair', async () => {
    // two faces sharing an edge (their own vertices, normals apart); an edge point off the vertices
    const mesh = {
      vertices: new Float32Array([0, 0, 0, 100, 0, 0, 0, 50, 0, 0, 0, 0, 0, 50, 0, 0, 0, -20.3]),
      normals: new Float32Array([0, 0, 1, 0, 0, 1, 0, 0, 1, -1, 0, 0, -0.6, 0, -0.8, 0.36, -0.48, -0.8]),
      indices: new Uint32Array([0, 1, 2, 3, 4, 5]),
      edges: new Float32Array([0, 0, 0, 0, 50, 0, 0, 50, 0, 7.25, 3, -1]),
      faces: new Uint32Array([0, 3, 3, 3]), corners: new Float64Array([Math.PI]), edgeGroups: new Uint32Array([0, 4]), finishEdges: new Uint8Array([1, 0, 1]),
      finishFaces: new Int32Array([-1, 0]), finishes: [], lostEdges: {}, capped: {}, pieces: 2, steps: ['a', ''],
      exact: { faces: [{ kind: 'plane', at: [0, 0.1 + 0.2, 0], n: [0, 0, 1] }, { kind: 'cylinder', at: [0, 0.1 + 0.2, 0], dir: [1, 0, 0], r: 1 / 3, shaft: false }], edges: [], volume: 1 / 3, area: 2, box: null },
    } satisfies BodyMesh;
    const [back, ...more] = unpack(await pack(sampleDoc(), [], [{ key: 'k', mesh }])).meshes;
    expect(more).toEqual([]);
    const { vertices, normals, edges, ...rest } = back.mesh;
    const { vertices: v, normals: n, edges: e, ...own } = mesh;
    expect({ key: back.key, ...rest }).toEqual({ key: 'k', ...own });
    expect(back.mesh.corners).toBeInstanceOf(Float64Array);
    const off = (a: Float32Array, b: Float32Array) => Math.max(...a.map((x, i) => Math.abs(x - b[i])));
    expect(off(vertices, v)).toBeLessThan(0.001);
    expect(off(edges, e)).toBeLessThan(0.001);
    expect(off(normals, n)).toBeLessThan(1e-4);
  });

  it('keeps a cached mesh without exact numbers or points', async () => {
    const none = new Float32Array(0);
    const mesh = { vertices: none, normals: none, indices: new Uint32Array(0), edges: none, faces: new Uint32Array(0), corners: new Float64Array(0), edgeGroups: new Uint32Array(0), finishEdges: new Uint8Array(0), finishFaces: new Int32Array(0), finishes: [], lostEdges: {}, capped: {}, exact: null } satisfies BodyMesh;
    expect(unpack(await pack(sampleDoc(), [], [{ key: 'k', mesh }])).meshes).toEqual([{ key: 'k', mesh }]);
  });

  it('keys a cached mesh by the STEP file and the mesh tolerance', async () => {
    const step = (data: string) => [{ id: 'f', type: 'step' as const, source: 'x.step', data }];
    const key = cacheKey(step('a'), 's', 0.05);
    expect(key).toBe(cacheKey(step('a'), 's', 0.05));
    expect(key).not.toBe(cacheKey(step('b'), 's', 0.05));
    expect(key).not.toBe(cacheKey(step('a'), 's', 0.1));
    expect(key).not.toBe(cacheKey(step('a'), 't', 0.05));
    expect(cacheKey([], 's', 0.05)).toBeNull();
  });

});
