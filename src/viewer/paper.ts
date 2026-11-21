import * as THREE from 'three';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js';
import { polylineOf, strokes, type Page } from '../io/drawings';
import { rasterOf } from '../io/raster';
import { BOLD_STROKE, cssFont, strokedBold } from '../doc/text';
import { marks as squircles } from './marks';
import { icon } from '../ui/icons';

type P2 = [number, number];

/** How the sheet looks on screen: text sharpness (canvas px per mm), a corner grip's and a snap point's size (px). */
const LOOK = { textPx: 24 };
/** The radius (px) of the blue point a selected drawing turns by. */
export const DOT_PX = 11;

/** A text as a flat picture on the paper, its baseline's left end at `at`. */
function textPlane(t: Page['texts'][number]) {
  const canvas = document.createElement('canvas');
  const g = canvas.getContext('2d')!;
  // bold without a bold face: its regular letters stroked (see `BOLD_STROKE`), room for that round them
  const stroked = strokedBold(t);
  const look = stroked ? { ...t, bold: false } : t;
  // a long line in fewer pixels a mm: a canvas is 4096 px wide at most
  g.font = cssFont(look, t.size * LOOK.textPx);
  const k = LOOK.textPx * Math.min(1, 4000 / (g.measureText(t.text).width + 4));
  const px = t.size * k;
  const font = cssFont(look, px);
  const pad = stroked ? Math.ceil(BOLD_STROKE * px) : 0;
  g.font = font;
  const w = Math.min(4096, Math.ceil(g.measureText(t.text).width) + 4 + 2 * pad);
  const h = Math.ceil(px * 1.3) + 2 * pad;
  Object.assign(canvas, { width: w, height: h });
  g.font = font;
  g.fillStyle = t.color;
  g.textBaseline = 'alphabetic';
  g.fillText(t.text, pad, px + pad);
  if (stroked) Object.assign(g, { strokeStyle: t.color, lineWidth: BOLD_STROKE * px, lineJoin: 'round' }).strokeText(t.text, pad, px + pad);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  const [mw, mh] = [w / k, h / k];
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(mw, mh), new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false }));
  // the canvas' baseline lies `px` down from its top; turned around its left end
  const turn = ((t.turn ?? 0) * Math.PI) / 180;
  const [dx, dy] = [mw / 2 - pad / k, t.size + pad / k - mh / 2];
  mesh.position.set(t.at[0] + dx * Math.cos(turn) - dy * Math.sin(turn), t.at[1] + dx * Math.sin(turn) + dy * Math.cos(turn), 0.02);
  mesh.rotation.z = turn;
  return mesh;
}

/** The turning point's look, made once: a blue disc, the orbit icon white in it (drawn in once loaded: `redraw` then shows it). */
let dotTexture: THREE.CanvasTexture | null = null;
function dotLook(redraw: () => void) {
  if (dotTexture) return dotTexture;
  const canvas = Object.assign(document.createElement('canvas'), { width: 96, height: 96 });
  const g = canvas.getContext('2d')!;
  // a squircle, as every point marker (see `marks`)
  g.fillStyle = '#2f7cf6';
  g.beginPath();
  for (let i = 0; i <= 64; i++) {
    const [c, s] = [Math.cos((i / 32) * Math.PI), Math.sin((i / 32) * Math.PI)];
    g.lineTo(48 + 47 * Math.sign(c) * Math.abs(c) ** 0.5, 48 + 47 * Math.sign(s) * Math.abs(s) ** 0.5);
  }
  g.fill();
  const made = new THREE.CanvasTexture(canvas);
  made.colorSpace = THREE.SRGBColorSpace;
  const svg = icon('viewOrbit').replace('<svg ', '<svg width="64" height="64" ').replaceAll('currentColor', '#ffffff').replace('stroke-width="1.5"', 'stroke-width="2"').replace('class="faint"', 'opacity="0.6"');
  const img = new Image();
  img.onload = () => (g.drawImage(img, 16, 16, 64, 64), (made.needsUpdate = true), redraw());
  img.src = `data:image/svg+xml,${encodeURIComponent(svg)}`;
  return (dotTexture = made);
}

/** Pictures' textures by data URL, made once (filled in once drawn: `redraw` then shows them). */
const pictures = new Map<string, THREE.CanvasTexture>();

/** A picture as a flat plane on the paper (its bottom left at `at`), under the lines. */
function imagePlane(im: Page['images'][number], redraw: () => void) {
  let texture = pictures.get(im.src);
  if (!texture) {
    const made = new THREE.CanvasTexture(document.createElement('canvas'));
    made.colorSpace = THREE.SRGBColorSpace;
    made.anisotropy = 4;
    pictures.set(im.src, made);
    // freed first: the picture's own size needs new room on the graphics card
    void rasterOf(im.src).then((canvas) => (made.dispose(), (made.image = canvas), (made.needsUpdate = true), redraw()));
    texture = made;
  }
  const material = new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false });
  material.userData.shared = true; // its texture stays for the next drawing of the paper
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(im.size[0], im.size[1]), material);
  mesh.position.set(im.at[0] + im.size[0] / 2, im.at[1] + im.size[1] / 2, 0.005);
  return mesh;
}

/**
 * What is drawn over a sheet: `marks` (x0, y0, x1, y1) outlined orange a little outside, with grips at their `corners`;
 * `dot`: the blue point a drawing turns by; `guides`: orange dashed lines a drag snapped to; `orange`: a tool's preview
 * (polylines); `rings`: snap points a tool would take and main handles, `blueRings`: secondary handles; `snaps`: the page's own lines drawing tools snap to (paper mm).
 */
export type PaperOverlay = { marks?: [number, number, number, number][]; corners?: boolean; dot?: P2 | null; guides?: [P2, P2][]; orange?: P2[][]; rings?: P2[]; blueRings?: P2[]; snaps?: P2[][] };

/** A sheet on screen (paper mm on the world's xy plane, its bottom left at the origin): white paper, its pictures, lines and texts. */
export function paperGroup(page: Page, w: number, h: number, redraw = () => {}): THREE.Group {
  const group = new THREE.Group();
  const [pw, ph] = page.size;
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(pw, ph), new THREE.MeshBasicMaterial({ color: 0xffffff }));
  sheet.position.set(pw / 2, ph / 2, -0.05);
  // a soft edge around it, as paper lying on a desk
  const shade = new THREE.Mesh(new THREE.PlaneGeometry(pw + 2, ph + 2), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.18 }));
  shade.position.set(pw / 2 + 0.8, ph / 2 - 0.8, -0.1);
  group.add(shade, sheet, ...page.images.map((im) => imagePlane(im, redraw)));
  // the drawings' shading: one flat mesh, its triangles painted in order (the later over the earlier), under the lines
  if (page.fills?.length) {
    const pos: number[] = [];
    const col: number[] = [];
    for (const { tris, color } of page.fills) {
      const c = new THREE.Color(color);
      for (let k = 0; k < tris.length; k += 2) pos.push(tris[k], tris[k + 1], 0.005), col.push(c.r, c.g, c.b);
    }
    const geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)).setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    group.add(new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, depthWrite: false })));
  }
  for (const { width, color, dash, fill, cuts } of strokes(page)) {
    // filled shapes (arrowheads): a flat mesh each, under their outline
    if (fill)
      for (const c of cuts) {
        const pts = polylineOf(c);
        if (pts.length < 3) continue;
        const mesh = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)))), new THREE.MeshBasicMaterial({ color: new THREE.Color(color) }));
        mesh.position.z = 0.009;
        group.add(mesh);
      }
    const segs = cuts.flatMap((c) => {
      const pts = polylineOf(c);
      return pts.slice(1).flatMap((b, i) => [pts[i][0], pts[i][1], 0.01, b[0], b[1], 0.01]);
    });
    // as thick as on paper (mm, not pixels); dashed: a line per dash of its pattern (dash-dot: its dashes, its dots),
    // each repeating once a pattern; a dot a dash as long as the line is wide (its lines have no round ends)
    const geometry = new LineSegmentsGeometry().setPositions(segs);
    const period = dash ? dash.reduce((a, b) => a + b, 0) : 0;
    const parts = dash ? dash.flatMap((on, i) => (i % 2 ? [] : [{ size: on || width, start: dash.slice(0, i).reduce((a, b) => a + b, 0) - (on ? 0 : width / 2) }])) : [null];
    for (const part of parts) {
      const material = new LineMaterial({ color: new THREE.Color(color), worldUnits: true, linewidth: width, ...(part ? { dashed: true, dashSize: part.size, gapSize: period - part.size, dashOffset: period - part.start } : {}) });
      material.resolution.set(w, h);
      const lines = new LineSegments2(geometry, material);
      if (part) lines.computeLineDistances();
      group.add(lines);
    }
  }
  // what is drawn with the texts: backgrounds over the lines, highlights over them, borders and underlines over those
  for (const fr of page.frames ?? []) {
    if (fr.fill && fr.pts.length > 2) {
      const mesh = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(fr.pts.map(([x, y]) => new THREE.Vector2(x, y)))), new THREE.MeshBasicMaterial({ color: new THREE.Color(fr.fill) }));
      mesh.position.z = fr.mark ? 0.014 : 0.012;
      group.add(mesh);
    }
    if (!fr.stroke) continue;
    const pts = fr.closed ? [...fr.pts, fr.pts[0]] : fr.pts;
    const material = new LineMaterial({ color: new THREE.Color(fr.stroke), worldUnits: true, linewidth: fr.width ?? 0.35 });
    material.resolution.set(w, h);
    group.add(new LineSegments2(new LineSegmentsGeometry().setPositions(pts.slice(1).flatMap((b, i) => [pts[i][0], pts[i][1], 0.016, b[0], b[1], 0.016])), material));
  }
  for (const t of page.texts) if (t.text) group.add(textPlane(t));
  return group;
}

/** `overlay` over a sheet on screen, its grips, point, rings and dashes the same size on screen at `mmPerPx` (made anew when the zoom changes). */
export function overlayGroup({ marks = [], corners = false, dot = null, guides = [], orange = [], rings = [], blueRings = [] }: PaperOverlay, w: number, h: number, mmPerPx: number, redraw = () => {}): THREE.Group {
  const group = new THREE.Group();
  for (const mark of marks) {
    const [x0, y0, x1, y1] = mark;
    const material = new LineMaterial({ color: 0xff8c1a, linewidth: 1.5 });
    material.resolution.set(w, h);
    group.add(new LineSegments2(new LineSegmentsGeometry().setPositions([x0, y0, 0.03, x1, y0, 0.03, x1, y0, 0.03, x1, y1, 0.03, x1, y1, 0.03, x0, y1, 0.03, x0, y1, 0.03, x0, y0, 0.03]), material));
    // its grips as a sketch shape's resize handles: orange squircles
    if (corners) group.add(squircles([[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(([x, y]) => new THREE.Vector3(x, y, 0.03)), 0xff8c1a));
  }
  if (guides.length) {
    const material = new LineMaterial({ color: 0xff8c1a, linewidth: 1, dashed: true, dashSize: 6 * mmPerPx, gapSize: 4 * mmPerPx });
    material.resolution.set(w, h);
    const lines = new LineSegments2(new LineSegmentsGeometry().setPositions(guides.flatMap(([a, b]) => [a[0], a[1], 0.03, b[0], b[1], 0.03])), material);
    lines.computeLineDistances();
    group.add(lines);
  }
  // a tool's preview and the snap points it would take: orange (temporary)
  if (orange.length) {
    const material = new LineMaterial({ color: 0xff8c1a, linewidth: 1.5 });
    material.resolution.set(w, h);
    group.add(new LineSegments2(new LineSegmentsGeometry().setPositions(orange.flatMap((pts) => pts.slice(1).flatMap((b, i) => [pts[i][0], pts[i][1], 0.035, b[0], b[1], 0.035]))), material));
  }
  // snap points and main handles as everywhere: orange squircles; secondary handles blue (as a sketch shape's turn handle)
  if (rings.length) group.add(squircles(rings.map(([x, y]) => new THREE.Vector3(x, y, 0.04)), 0xff8c1a));
  if (blueRings.length) group.add(squircles(blueRings.map(([x, y]) => new THREE.Vector3(x, y, 0.04)), 0x1d4ed8));
  if (dot) {
    const material = new THREE.MeshBasicMaterial({ map: dotLook(redraw), transparent: true, depthWrite: false });
    material.userData.shared = true;
    const point = new THREE.Mesh(new THREE.PlaneGeometry(2 * DOT_PX * mmPerPx, 2 * DOT_PX * mmPerPx), material);
    point.position.set(dot[0], dot[1], 0.04);
    group.add(point);
  }
  return group;
}

/** Frees what `paperGroup` made. */
export function disposePaper(group: THREE.Group) {
  group.traverse((o) => {
    // markers' squircle picture is shared: theirs stays
    if (o instanceof THREE.Points) o.geometry.dispose(), (o.material as THREE.Material).dispose();
    if (o instanceof THREE.Mesh || o instanceof LineSegments2) {
      o.geometry.dispose();
      const m = o.material as THREE.MeshBasicMaterial;
      if (!m.userData.shared) m.map?.dispose();
      m.dispose();
    }
  });
}
