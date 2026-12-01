/** World-space mapping of the three axes, and honest collision grouping. */
import { players, uhire, counts, UHIRE_ID, type Player } from './data';

export type ViewMode = '3d' | 'price-depth' | 'price-fit' | 'depth-fit';
export type Vec3 = [number, number, number];

export const VIEWS: { id: ViewMode; label: string; short: string }[] = [
  { id: '3d', label: '3D cube', short: '3D' },
  { id: 'price-depth', label: 'Price × Depth', short: '$ × D' },
  { id: 'price-fit', label: 'Price × Fit', short: '$ × F' },
  { id: 'depth-fit', label: 'Depth × Fit', short: 'D × F' },
];

export const HALF = 5;
const SIZE = HALF * 2;

const publishedMax = Math.max(0, ...players.filter((p) => p.lane === 'priced').flatMap((p) => p.range!.map((v) => v ?? 0)));
export const PRICE_STEP = 50;
export const PRICE_MAX = Math.max(PRICE_STEP, Math.ceil((publishedMax * 1.05) / PRICE_STEP) * PRICE_STEP);

export const xPrice = (v: number) => -HALF + (v / PRICE_MAX) * SIZE;
export const yDepth = (d: number) => -HALF + (d / 5) * SIZE;
/** Fit 0 is at the front (+z), fit 3 at the back, so "fit up / right" reads naturally in flat views. */
export const zFit = (f: number) => HALF - (f / 3) * SIZE;
/** Players without a fit score sit in a separate lane in front of the cube. */
export const UNSCORED_Z = HALF + 2;
export const zOf = (fit: number | null) => (fit === null ? UNSCORED_Z : zFit(fit));
export const hasUnscored = counts.unscored > 0 || uhire.fit === null;

export interface Slab {
  lane: 'unpublished' | 'flat';
  x: number;
  width: number;
  title: string;
  subtitle: string;
  count: number;
}
const slabDefs = [
  { lane: 'unpublished' as const, title: 'Unpublished price', subtitle: 'quote-only · no value assumed', count: counts.unpublished },
  { lane: 'flat' as const, title: 'Flat monthly fee', subtitle: 'not a per-seat price', count: counts.flat },
];
export const SLAB_W = 1.7;
export const slabs: Slab[] = slabDefs
  .filter((s) => s.count > 0)
  .map((s, i) => ({ ...s, width: SLAB_W, x: HALF + 2.2 + i * (SLAB_W + 2.1) }));

export const CONTENT_MAX_X = slabs.length ? slabs[slabs.length - 1].x + SLAB_W / 2 : HALF;

const slabX = new Map(slabs.map((s) => [s.lane, s.x]));

export function anchorOf(p: Player): Vec3 {
  const x = p.lane === 'priced' ? xPrice(p.seatMid!) : slabX.get(p.lane)!;
  return [x, yDepth(p.depth), zOf(p.fit)];
}
export const anchors = new Map<string, Vec3>(players.map((p) => [p.id, anchorOf(p)]));

/** Uhire has no price: it is a line across the whole price axis. This is only its label/focus point. */
export const uhireY = yDepth(uhire.depth);
export const uhireZ = zOf(uhire.fit);

export interface Slot {
  /** Index within a cluster, or -1 when the node sits exactly on its true point. */
  index: number;
  size: number;
  /** Mean of the member anchors, the centre of the fan-out ring. */
  center: Vec3;
  members: string[];
}

const hidden: Record<ViewMode, number | null> = { '3d': null, 'price-depth': 2, 'price-fit': 1, 'depth-fit': 0 };

/**
 * Groups points that would overlap in a given view (only the visible dimensions count).
 * Grouped nodes fan out around a shared centre and keep a leader line to their true point.
 */
export function clusterSlots(view: ViewMode): Map<string, Slot> {
  const threshold = view === '3d' ? 0.62 : 0.5;
  const skip = hidden[view];
  const items: { id: string; p: Vec3 }[] = players.map((p) => ({ id: p.id, p: anchors.get(p.id)! }));
  // Looking down the price axis, Uhire's line is seen end-on and becomes a point.
  if (view === 'depth-fit') items.unshift({ id: UHIRE_ID, p: [0, uhireY, uhireZ] });

  const parent = items.map((_, i) => i);
  const find = (i: number): number => (parent[i] === i ? i : (parent[i] = find(parent[i])));
  for (let i = 0; i < items.length; i++) {
    for (let j = i + 1; j < items.length; j++) {
      let d2 = 0;
      for (let k = 0; k < 3; k++) if (k !== skip) d2 += (items[i].p[k] - items[j].p[k]) ** 2;
      if (d2 < threshold * threshold) parent[find(j)] = find(i);
    }
  }
  const groups = new Map<number, typeof items>();
  items.forEach((it, i) => {
    const root = find(i);
    groups.set(root, [...(groups.get(root) ?? []), it]);
  });

  const out = new Map<string, Slot>();
  for (const g of groups.values()) {
    const center = [0, 1, 2].map((k) => g.reduce((s, m) => s + m.p[k], 0) / g.length) as Vec3;
    const members = g.map((m) => m.id);
    g.forEach((m, index) => out.set(m.id, { index: g.length > 1 ? index : -1, size: g.length, center, members }));
  }
  return out;
}

export const slotsByView = Object.fromEntries(VIEWS.map((v) => [v.id, clusterSlots(v.id)])) as Record<ViewMode, Map<string, Slot>>;

/** Players sharing exactly the same depth and fit scores. */
export const sameScores = (depth: number, fit: number | null) => players.filter((p) => p.depth === depth && p.fit === fit);
