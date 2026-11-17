/**
 * Where the main view and the extra views lie, as parts of the area: two columns, the main view first on the left.
 * `x`: the border between the columns; `rows`: per column (`l` or `r`) and number of panes in it (`l2`) the borders
 * between them, each column's its own.
 */
export interface ViewLayout {
  x: number;
  rows: Record<string, number[]>;
}
export type Pane = { x: number; y: number; w: number; h: number };
/** A border to drag: between the columns, or number `i` of the `k` - 1 in column `side` of `k` panes (there, at `from`..`to` across). */
export type ViewBorder = { kind: 'column'; at: number } | { kind: 'row'; side: Side; k: number; i: number; at: number; from: number; to: number };
type Side = 'l' | 'r';

export const newViewLayout = (): ViewLayout => ({ x: 0.5, rows: {} });

/** How many panes each column holds: from four panes on the left column has two (four panes: a 2 × 2 grid). */
const counts = (n: number): [number, number] => (n < 2 ? [n, 0] : n < 4 ? [1, n - 1] : [2, n - 2]);

/** Column `side`'s borders from the layout, evenly spaced if it has none that fit. */
function rowsOf(l: ViewLayout, side: Side, k: number) {
  const saved = l.rows[side + k];
  return saved?.length === k - 1 ? saved : Array.from({ length: k - 1 }, (_, i) => (i + 1) / k);
}

/** The `n` panes (the main view first). */
export function panes(n: number, l: ViewLayout): Pane[] {
  const [left, right] = counts(n);
  const column = (side: Side, k: number, x: number, w: number) => {
    const edges = [0, ...rowsOf(l, side, k), 1];
    return Array.from({ length: k }, (_, i) => ({ x, y: edges[i], w, h: edges[i + 1] - edges[i] }));
  };
  return right ? [...column('l', left, 0, l.x), ...column('r', right, l.x, 1 - l.x)] : column('l', left, 0, 1);
}

export function borders(n: number, l: ViewLayout): ViewBorder[] {
  const [left, right] = counts(n);
  if (!right) return [];
  const column = (side: Side, k: number, from: number, to: number): ViewBorder[] => rowsOf(l, side, k).map((at, i) => ({ kind: 'row', side, k, i, at, from, to }));
  return [{ kind: 'column', at: l.x }, ...column('l', left, 0, l.x), ...column('r', right, l.x, 1)];
}

/**
 * The layout with `b` dragged to `at` (0..1), kept at least `gap` from what lies beside it; a row border within `snap`
 * of one in the other column (`n` panes in all) lines up with it.
 */
export function dragged(l: ViewLayout, b: ViewBorder, at: number, n: number, snap = 0, gap = 0.1): ViewLayout {
  if (b.kind === 'column') return { ...l, x: Math.min(1 - gap, Math.max(gap, at)) };
  const [left, right] = counts(n);
  const other = b.side === 'l' ? rowsOf(l, 'r', right) : rowsOf(l, 'l', left);
  const near = other.reduce((best, y) => (Math.abs(y - at) < Math.abs(best - at) ? y : best), Infinity);
  const rows = [...rowsOf(l, b.side, b.k)];
  rows[b.i] = Math.min((rows[b.i + 1] ?? 1) - gap, Math.max((rows[b.i - 1] ?? 0) + gap, Math.abs(near - at) <= snap ? near : at));
  return { ...l, rows: { ...l.rows, [b.side + b.k]: rows } };
}
