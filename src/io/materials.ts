import { unzipSync, zipSync } from 'fflate';
import { newId } from '../doc/sample';
import type { Material, SurfacePictures } from '../doc/types';
import { GLOW_MAX, pictureUrl, plainLook, SURFACES } from '../doc/materials';

/*
 * Materials as MaterialX (standard_surface), standard nodes only: a surface's pictures are tiledimage nodes of their
 * real size, laid over the material's own values by overlay (its strength the mix), darkening its colour by multiply
 * (`over`), scaling its roughness by multiply (brushed); its dents a normalmap, `strength` deep. Brushed stretches its
 * highlights (specular_anisotropy, across x); radial: the rings on faces looking along z (ifgreater on the normal),
 * laid 100 mm big around the middle; a surface's sides' colour likewise on the other faces. A look of its own in
 * renders is a material of its own (`RENDER`).
 */

/** Fine bumps, as look.ts lays them on a material without a surface: every 24 mm. */
const BUMPS = { file: 'bumps-normal.webp', mm: 24 };
const RINGS = 'rings-normal.webp';

const escape = (text: string) => text.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const unescape = (text: string) => text.replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
const round = (v: number) => +v.toFixed(4);
/** A MaterialX name for a name. */
const slug = (name: string) => name.replace(/[^A-Za-z0-9_]+/g, '_').replace(/^(?=\d|$)/, 'M');

/** What a material's render look is named after it in a MaterialX file: "Steel (render)". */
const RENDER = ' (render)';

type Value = number | number[] | string;
/** An input: a value, or a node (by name) it takes; more attributes. */
type In = [name: string, type: string, value: Value | { node: string }, attrs?: string];

/**
 * Materials as a MaterialX file (colours sRGB) and the pictures it names: file name and picture (a file shipped with
 * the app by its name, or a data URL; see `SurfacePictures`). `own`: the surfaces of the file the materials may use.
 * A render look of its own comes out as a material of its own (`RENDER`).
 */
export function writeMtlx(materials: Material[], own: SurfacePictures[] = []) {
  const pictures = new Map<string, string>();
  /** A picture's file name: a shipped one keeps its own, a data URL is named `base` (numbered if taken). */
  const fileOf = (picture: string, base: string) => {
    if (!picture.startsWith('data:')) return pictures.set(picture, picture), picture;
    const ext = (/^data:image\/(\w+)/.exec(picture)?.[1] ?? 'png').replace('jpeg', 'jpg');
    let name = `${base}.${ext}`;
    for (let n = 2; pictures.has(name) && pictures.get(name) !== picture; n++) name = `${base}-${n}.${ext}`;
    pictures.set(name, picture);
    return name;
  };
  const taken = new Set<string>();
  const lines: string[] = [];
  const input = ([name, type, v, attrs = '']: In) => {
    if (typeof v === 'object' && !Array.isArray(v)) return `<input name="${name}" type="${type}" nodename="${v.node}" />`;
    const text = typeof v === 'string' ? escape(v) : [v].flat().map(round).join(', ');
    return `<input name="${name}" type="${type}" value="${text}"${attrs} />`;
  };
  // a look of its own for renders: a material of its own, named after it (see `RENDER`)
  for (const m of materials.flatMap(({ render, ...m }) => (render ? [m, { ...m, ...render, name: m.name + RENDER }] : [m]))) {
    let id = slug(m.name);
    while (taken.has(id)) id += '_';
    taken.add(id);
    /** A node `id_name`, its inputs; returns what takes it. */
    const node = (tag: string, name: string, type: string, inputs: In[]) => {
      lines.push(`  <${tag} name="${id}_${name}" type="${type}">`, ...inputs.map((i) => `    ${input(i)}`), `  </${tag}>`);
      return { node: `${id}_${name}` };
    };
    const tiled = (name: string, type: string, file: string, mm: number) =>
      node('tiledimage', name, type, [
        ['file', 'filename', file],
        ['realworldimagesize', 'vector2', [mm, mm], ' unittype="distance" unit="millimeter"'],
        ['realworldtilesize', 'vector2', [1, 1], ' unittype="distance" unit="millimeter"'],
      ]);
    const surface = m.surface ? [...SURFACES, ...own].find((s) => s.id === m.surface) : undefined;
    const s = surface ? (m.surfaceStrength ?? 1) : 0;
    const roughness = Math.min(1, m.bump * 2);
    const shader: In[] = [];
    // how much a face looks along z (rings, a surface's sides)
    let facingZ: { node: string } | undefined;
    const facing = () => (facingZ ??= node('absval', 'facing_z', 'float', [['in', 'float', node('extract', 'normal_z', 'float', [['in', 'vector3', node('normal', 'facing', 'vector3', [['space', 'string', 'object']])], ['index', 'integer', 2]])]]));
    // colour: its own, a surface's by overlay over it (`over`: multiplying it), or its picture tinted by it
    const colour = surface?.color ? fileOf(surface.color, `${slug(surface.name)}-color`) : m.image ? fileOf(m.image, `${id}-picture`) : undefined;
    if (!colour) shader.push(['base_color', 'color3', rgb(m.color)]);
    else {
      const picture = tiled('color_image', 'color3', colour, surface?.mm ?? BUMPS.mm);
      const over = !surface || surface.over;
      const sides = !over && surface?.sides;
      const mixed = node(over ? 'mix' : 'overlay', over ? 'color_mix' : sides ? 'top_color' : 'base_color', 'color3', [['fg', 'color3', picture], ['bg', 'color3', over ? [1, 1, 1] : rgb(m.color)], ['mix', 'float', surface ? s : 1]]);
      // its sides' colour on the faces not looking along z
      const side = sides && node('overlay', 'side_color', 'color3', [['fg', 'color3', tiled('side_image', 'color3', fileOf(sides.color, `${slug(surface.name)}-sides-color`), sides.mm)], ['bg', 'color3', rgb(m.color)], ['mix', 'float', s]]);
      shader.push(['base_color', 'color3', over ? node('multiply', 'base_color', 'color3', [['in1', 'color3', rgb(m.color)], ['in2', 'color3', mixed]]) : side ? node('ifgreater', 'base_color', 'color3', [['value1', 'float', facing()], ['value2', 'float', 0.5], ['in1', 'color3', mixed], ['in2', 'color3', side]]) : mixed]);
    }
    // roughness and metalness: their own, or a surface's by overlay over them (brushed: scaling them)
    if (surface?.orm) {
      const orm = tiled('orm_image', 'vector3', fileOf(surface.orm, `${slug(surface.name)}-orm`), surface.mm);
      for (const [name, index, own] of [['specular_roughness', 1, roughness], ['metalness', 2, m.reflection]] as const) {
        const picked = node('extract', `${name}_picture`, 'float', [['in', 'vector3', orm], ['index', 'integer', index]]);
        const mixed = node(surface.brushed ? 'mix' : 'overlay', surface.brushed ? `${name}_mix` : name, 'float', [['fg', 'float', picked], ['bg', 'float', surface.brushed ? 1 : own], ['mix', 'float', s]]);
        shader.push([name, 'float', surface.brushed ? node('multiply', name, 'float', [['in1', 'float', own], ['in2', 'float', mixed]]) : mixed]);
      }
    } else shader.push(['specular_roughness', 'float', roughness], ['metalness', 'float', m.reflection]);
    // dents: a surface's, else the fine bumps of a bumpy one
    const dents = surface?.normal ? { file: fileOf(surface.normal, `${slug(surface.name)}-normal`), mm: surface.mm, scale: s } : m.bump > 0.5 ? { file: fileOf(BUMPS.file, ''), mm: BUMPS.mm, scale: (m.bump * 2 - 1) * 1.5 } : undefined;
    if (dents) {
      const straight = node('normalmap', surface?.brushed === 'radial' ? 'grooves' : 'normal', 'vector3', [['in', 'vector3', tiled('normal_image', 'vector3', dents.file, dents.mm)], ['scale', 'float', dents.scale]]);
      if (surface?.brushed !== 'radial') shader.push(['normal', 'vector3', straight]);
      else {
        // rings around the middle, 100 mm big, on the faces looking along z
        const at = node('position', 'position', 'vector3', [['space', 'string', 'object']]);
        const xy = node('combine2', 'ring_xy', 'vector2', [['in1', 'float', node('extract', 'x', 'float', [['in', 'vector3', at], ['index', 'integer', 0]])], ['in2', 'float', node('extract', 'y', 'float', [['in', 'vector3', at], ['index', 'integer', 1]])]]);
        const uv = node('add', 'ring_uv', 'vector2', [['in1', 'vector2', node('multiply', 'ring_scaled', 'vector2', [['in1', 'vector2', xy], ['in2', 'vector2', [0.01, 0.01]]])], ['in2', 'vector2', [0.5, 0.5]]]);
        const rings = node('normalmap', 'rings', 'vector3', [['in', 'vector3', node('image', 'rings_image', 'vector3', [['file', 'filename', fileOf(RINGS, '')], ['texcoord', 'vector2', uv]])], ['scale', 'float', s]]);
        shader.push(['normal', 'vector3', node('ifgreater', 'normal', 'vector3', [['value1', 'float', facing()], ['value2', 'float', 0.5], ['in1', 'vector3', rings], ['in2', 'vector3', straight]])]);
      }
    }
    if (surface?.brushed) shader.push(['specular_anisotropy', 'float', 0.8 * s], ['specular_rotation', 'float', 0.25]);
    shader.push(['transmission', 'float', m.translucency], ['emission', 'float', m.glowStrength], ['emission_color', 'color3', rgb(m.glow)]);
    lines.push(`  <standard_surface name="${id}_shader" type="surfaceshader">`, ...shader.map((i) => `    ${input(i)}`), '  </standard_surface>');
    lines.push(`  <surfacematerial name="${id}" type="material" uiname="${escape(m.name)}">`, `    <input name="surfaceshader" type="surfaceshader" nodename="${id}_shader" />`, '  </surfacematerial>');
  }
  return { text: `<?xml version="1.0"?>\n<materialx version="1.38" colorspace="srgb_texture">\n${lines.join('\n')}\n</materialx>\n`, pictures: [...pictures] };
}

/** An XML element: its tag, attributes, children. */
type El = { tag: string; at: Record<string, string>; kids: El[] };

/** The elements of an XML text (no text content: MaterialX has none). */
function parseXml(text: string): El {
  const root: El = { tag: '', at: {}, kids: [] };
  const open = [root];
  for (const [, close, name, attrs, self] of text.replace(/<!--[\s\S]*?-->/g, '').matchAll(/<(\/?)([\w:.-]+)((?:[^>"']|"[^"]*"|'[^']*')*?)(\/?)>/g)) {
    if (close) {
      if (open.length > 1) open.pop();
      continue;
    }
    const el: El = { tag: name, at: Object.fromEntries([...attrs.matchAll(/([\w:.-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)].map(([, k, a, b]) => [k, unescape(a ?? b)])), kids: [] };
    open.at(-1)!.kids.push(el);
    if (!self) open.push(el);
  }
  return root;
}

/** What feeds a shader's input, as far as these materials go (see the top): a value, or a picture blended over one. */
interface Fed {
  value?: number[];
  /** The value is linear (not sRGB), if a colour. */
  linear?: boolean;
  file?: string;
  /** Which channel of the picture (none: as it is). */
  channel?: number;
  mm?: number;
  strength?: number;
  /** The picture scales the value (multiply) instead of standing in for it. */
  over?: boolean;
  /** The picture is laid over the value by overlay (as ours, see `SurfacePictures`). */
  merged?: boolean;
  /** Rings on the faces along z (see the top). */
  rings?: boolean;
  /** Another picture on the faces not along z (see `SurfacePictures.sides`). */
  sides?: { file?: string; mm?: number };
}

/** How many mm one of `unit` is (none: metres). */
const MM: Record<string, number> = { millimeter: 1, centimeter: 10, meter: 1000, kilometer: 1e6, inch: 25.4, foot: 304.8, yard: 914.4 };

/** A picture's file name without its folders. */
const base = (file?: string) => file?.split(/[\\/]/).pop();

/**
 * The materials of a MaterialX file (standard_surface shaders), each with the surface it brings (`pictures` named by
 * their files, see `Fed`): one of `SURFACES` if its pictures are theirs. A file with none throws.
 */
export function parseMtlx(text: string) {
  const root = parseXml(text).kids.find((k) => k.tag === 'materialx');
  const shaders = root?.kids.filter((k) => k.tag === 'standard_surface') ?? [];
  if (!root || !shaders.length) throw new Error('No materials in this file: it has no standard_surface');
  const gamma = (cs?: string) => !!cs && /srgb_texture|^g2|^g1/.test(cs);
  const named = (scope: El, name?: string) => scope.kids.find((k) => k.at.name === name && k.tag !== 'input' && k.tag !== 'output');
  const inputOf = (el: El | undefined, name: string) => el?.kids.find((k) => k.tag === 'input' && k.at.name === name);
  const feed = (input: El | undefined, scope: El, depth = 0): Fed => {
    if (!input || depth > 40) return {};
    const { value, nodename, nodegraph, output, interfacename, colorspace } = input.at;
    if (interfacename) return feed(inputOf(scope, interfacename), root, depth + 1);
    if (nodegraph) {
      const graph = named(root, nodegraph);
      const out = graph?.kids.find((k) => k.tag === 'output' && (!output || k.at.name === output));
      return graph && out ? fromNode(named(graph, out.at.nodename), graph, depth) : {};
    }
    if (nodename) return fromNode(named(scope, nodename), scope, depth);
    return value === undefined ? {} : { value: value.split(',').map(Number), linear: !gamma(colorspace ?? root.at.colorspace) };
  };
  const fromNode = (node: El | undefined, scope: El, depth: number): Fed => {
    if (!node) return {};
    const fed = (name: string) => feed(inputOf(node, name), scope, depth + 1);
    switch (node.tag) {
      case 'image':
      case 'tiledimage': {
        const size = inputOf(node, 'realworldimagesize');
        const tiling = fed('uvtiling').value?.[0];
        const mm = size ? parseFloat(size.at.value) * (MM[size.at.unit ?? 'meter'] ?? 1000) : 1000 / (tiling || 1);
        return { file: inputOf(node, 'file')?.at.value, mm };
      }
      case 'extract':
        return { ...fed('in'), channel: fed('index').value?.[0] ?? 0 };
      case 'mix':
      case 'overlay': {
        const bg = fed('bg');
        return { ...fed('fg'), value: bg.value, linear: bg.linear, strength: fed('mix').value?.[0] ?? (node.tag === 'mix' ? 0.5 : 1), merged: node.tag === 'overlay' };
      }
      case 'multiply': {
        const [a, b] = [fed('in1'), fed('in2')];
        const [picture, by] = a.file ? [a, b] : [b, a];
        return { ...picture, value: by.value, linear: by.linear, over: true };
      }
      case 'normalmap':
        return { ...fed('in'), strength: fed('scale').value?.[0] ?? 1 };
      case 'ifgreater': {
        // rings on the faces along z, else the faces along z and the sides apart
        const [along, others] = [fed('in1'), fed('in2')];
        return base(along.file) === RINGS ? { ...others, rings: true } : { ...along, ...(others.file ? { sides: { file: others.file, mm: others.mm } } : {}) };
      }
      default: {
        // anything else: what feeds its first input that is fed by a node
        const first = node.kids.find((k) => k.tag === 'input' && (k.at.nodename || k.at.nodegraph || k.at.interfacename));
        return first ? feed(first, scope, depth + 1) : {};
      }
    }
  };
  const hex = (fed: Fed, fallback: string) => {
    const v = fed.value;
    if (v?.length !== 3 || v.some(Number.isNaN)) return fallback;
    const srgb = (c: number) => (!fed.linear ? c : c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);
    return `#${v.map((c) => Math.round(Math.min(1, Math.max(0, srgb(c))) * 255).toString(16).padStart(2, '0')).join('')}`;
  };
  const number = (fed: Fed, fallback: number, max = 1) => (fed.value && !Number.isNaN(fed.value[0]) ? Math.min(max, Math.max(0, fed.value[0])) : fallback);
  return shaders.map((shader) => {
    const fed = (name: string) => feed(inputOf(shader, name), root);
    const [colour, roughness, metalness, normal] = [fed('base_color'), fed('specular_roughness'), fed('metalness'), fed('normal')];
    const material = root.kids.find((k) => k.tag === 'surfacematerial' && inputOf(k, 'surfaceshader')?.at.nodename === shader.at.name);
    const name = material?.at.uiname ?? shader.at.uiname ?? (material ?? shader).at.name.replace(/_/g, ' ');
    // a picture standing in for a value (another program's): laid over mid-grey, which leaves it as it is
    const alone = (fed: Fed) => !!fed.file && !fed.over && !fed.merged;
    const own = (fed: Fed, fallback: number) => (alone(fed) ? 0.5 : number(fed, fallback));
    const bumps = base(normal.file) === BUMPS.file;
    const look: Material = {
      ...plainLook(alone(colour) ? '#808080' : hex(colour, '#808080')),
      id: newId(),
      name,
      bump: bumps ? 0.5 + (normal.strength ?? 1) / 3 : own(roughness, 0.5) / 2,
      reflection: own(metalness, 0),
      translucency: number(fed('transmission'), 0),
      glow: hex(fed('emission_color'), '#ffffff'),
      glowStrength: number(fed('emission'), 0, GLOW_MAX),
    };
    // the surface its pictures make: roughness and metalness in one picture as ours (else two, joined on import)
    const orm = roughness.file && (!metalness.file || (metalness.file === roughness.file && metalness.channel === 2)) && roughness.channel === 1 ? roughness.file : undefined;
    const pictures = { color: colour.file, orm, roughness: orm ? undefined : roughness, metalness: orm ? undefined : metalness, normal: bumps ? undefined : normal.file };
    if (!pictures.color && !roughness.file && !metalness.file && !pictures.normal) return { material: look, surface: undefined };
    const strength = [colour, roughness, metalness, normal].find((f) => f.file && f.strength !== undefined)?.strength ?? 1;
    const brushed = roughness.over ? (normal.rings ? ('radial' as const) : ('straight' as const)) : undefined;
    const known = SURFACES.find((s) => base(pictures.color) === s.color && base(orm) === s.orm && base(pictures.normal) === s.normal && s.brushed === brushed);
    const surface = { name, mm: [colour, roughness, metalness, normal].find((f) => f.file)!.mm ?? 1000, ...pictures, over: !!colour.over, brushed, sides: colour.sides?.file ? { color: colour.sides.file, mm: colour.sides.mm ?? 1000 } : undefined };
    return { material: { ...look, ...(strength !== 1 ? { surfaceStrength: Math.min(1, Math.max(0, strength)) } : {}), surface: known?.id }, surface: known ? undefined : surface };
  });
}

/** A picture read as a data URL. */
const dataUrl = (blob: Blob) =>
  new Promise<string>((done, fail) => {
    const r = new FileReader();
    r.onload = () => done(r.result as string);
    r.onerror = () => fail(r.error);
    r.readAsDataURL(blob);
  });

const TYPES: Record<string, string> = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp' };

/** Roughness and metalness, each a picture's channel or mid-grey (its value the material's own), as one picture as ours (green, blue; see `SurfacePictures`); neither a picture: none. */
async function joined(parts: [Fed, Blob | undefined][]) {
  if (!parts.some(([, b]) => b)) return undefined;
  const pictures = await Promise.all(parts.map(([, b]) => (b ? createImageBitmap(b) : undefined)));
  const size = Math.max(...pictures.map((p) => p?.width ?? 0));
  const canvas = Object.assign(document.createElement('canvas'), { width: size, height: size });
  const g = canvas.getContext('2d', { willReadFrequently: true })!;
  const out = g.createImageData(size, size);
  out.data.fill(255);
  parts.forEach(([fed], k) => {
    const picture = pictures[k];
    const at = k + 1;
    if (!picture) {
      for (let i = 0; i < size * size; i++) out.data[i * 4 + at] = 128;
      return;
    }
    g.drawImage(picture, 0, 0, size, size);
    const src = g.getImageData(0, 0, size, size).data;
    for (let i = 0; i < size * size; i++) out.data[i * 4 + at] = src[i * 4 + (fed.channel ?? 0)];
  });
  g.putImageData(out, 0, 0);
  return canvas.toDataURL('image/jpeg', 0.9);
}

/**
 * The materials and their new surfaces in MaterialX files: .mtlx, .zip (a .mtlx with its pictures), or a .mtlx with
 * its pictures picked together. A picture is found by its file name; one not found or not readable is left out
 * (`missing`). "<name> (render)" beside "<name>" becomes its look in renders.
 */
export async function readMaterials(files: File[]) {
  const found = new Map<string, Blob>();
  const texts: string[] = [];
  for (const f of files) {
    if (/\.zip$/i.test(f.name))
      for (const [path, bytes] of Object.entries(unzipSync(new Uint8Array(await f.arrayBuffer())))) {
        const ext = path.split('.').pop()!.toLowerCase();
        if (ext === 'mtlx') texts.push(new TextDecoder().decode(bytes));
        else if (TYPES[ext]) found.set(base(path)!, new Blob([bytes as Uint8Array<ArrayBuffer>], { type: TYPES[ext] }));
      }
    else if (/\.mtlx$/i.test(f.name)) texts.push(await f.text());
    else found.set(f.name, f);
  }
  if (!texts.length) throw new Error('No MaterialX file (.mtlx) in what was picked');
  const missing = new Set<string>();
  const picture = async (file?: string) => {
    const blob = file ? found.get(base(file)!) : undefined;
    if (file && !blob) missing.add(base(file)!);
    return blob && dataUrl(blob);
  };
  const materials: Material[] = [];
  const surfaces: SurfacePictures[] = [];
  for (const { material, surface } of texts.flatMap(parseMtlx)) {
    if (!surface) {
      materials.push(material);
      continue;
    }
    const { roughness, metalness, ...rest } = surface;
    const blob = (fed?: Fed) => (fed?.file ? found.get(base(fed.file)!) : undefined);
    const [color, orm, normal, sides] = await Promise.all([picture(rest.color), rest.orm ? picture(rest.orm) : joined([[roughness ?? {}, blob(roughness)], [metalness ?? {}, blob(metalness)]]), picture(rest.normal), picture(rest.sides?.color)]);
    for (const f of [roughness?.file, metalness?.file]) if (f && !found.has(base(f)!)) missing.add(base(f)!);
    const made: SurfacePictures = { id: newId(), name: rest.name, mm: rest.mm, ...(color ? { color } : {}), ...(orm ? { orm } : {}), ...(normal ? { normal } : {}), ...(rest.over ? { over: true } : {}), ...(rest.brushed ? { brushed: rest.brushed } : {}), ...(sides ? { sides: { color: sides, mm: rest.sides!.mm } } : {}) };
    if (!made.color && !made.orm && !made.normal) {
      materials.push(material);
      continue;
    }
    surfaces.push(made);
    materials.push({ ...material, surface: made.id });
  }
  // "<name> (render)" beside "<name>": its look in renders
  const named = new Map(materials.map((m) => [m.name, m]));
  const paired = materials.flatMap((m) => {
    const of = m.name.endsWith(RENDER) && named.get(m.name.slice(0, -RENDER.length));
    if (!of) return [m];
    const { id: _id, name: _name, image: _image, ...render } = m;
    of.render = render;
    return [];
  });
  return { materials: paired, surfaces, missing: [...missing] };
}

/** Materials as a MaterialX file, a .zip with their pictures if they have any. */
export async function packMaterials(materials: Material[], own: SurfacePictures[] = []) {
  const { text, pictures } = writeMtlx(materials, own);
  if (!pictures.length) return { blob: new Blob([text], { type: 'application/xml' }), ext: 'mtlx' };
  const entries = await Promise.all(pictures.map(async ([name, p]) => [name, new Uint8Array(await (await fetch(pictureUrl(p))).arrayBuffer())] as const));
  const zip = zipSync({ 'materials.mtlx': new TextEncoder().encode(text), ...Object.fromEntries(entries.map(([n, b]) => [n, [b, { level: 0 }] as const])) });
  return { blob: new Blob([zip as Uint8Array<ArrayBuffer>], { type: 'application/zip' }), ext: 'zip' };
}
