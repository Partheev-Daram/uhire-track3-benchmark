import { players, type Player } from './data';

export interface Filters {
  tiers: number[];
  groups: string[];
  features: string[];
  band: string;
  query: string;
}
export const emptyFilters: Filters = { tiers: [], groups: [], features: [], band: 'all', query: '' };

interface Band {
  id: string;
  label: string;
  test: (p: Player) => boolean;
}
/** A per-seat range matches a band when any part of the published range falls inside it. */
const seat = (lo: number, hi: number) => (p: Player) =>
  p.lane === 'priced' && !!p.range && p.range[0] < hi && (p.range[1] ?? Infinity) >= lo;

export const priceBands: Band[] = [
  { id: 'all', label: 'Any price', test: () => true },
  { id: 'lt50', label: 'Under $50 / seat', test: seat(0, 50) },
  { id: '50-100', label: '$50–99 / seat', test: seat(50, 100) },
  { id: 'gte100', label: '$100+ / seat', test: seat(100, Infinity) },
  { id: 'flat', label: 'Flat monthly', test: (p: Player) => p.lane === 'flat' },
  { id: 'unpublished', label: 'Unpublished', test: (p: Player) => p.lane === 'unpublished' },
].filter((b) => b.id === 'all' || players.some(b.test));

export function matches(p: Player, f: Filters): boolean {
  if (f.tiers.length && !f.tiers.includes(p.tier)) return false;
  if (f.groups.length && !f.groups.includes(p.segmentGroup)) return false;
  if (!f.features.every((x) => p.features.includes(x))) return false;
  if (!(priceBands.find((b) => b.id === f.band)?.test(p) ?? true)) return false;
  const q = f.query.trim().toLowerCase();
  return !q || `${p.name} ${p.type} ${p.segment} ${p.gtm}`.toLowerCase().includes(q);
}

export const matchingIds = (f: Filters) => new Set(players.filter((p) => matches(p, f)).map((p) => p.id));
export const activeFilterCount = (f: Filters) =>
  f.tiers.length + f.groups.length + f.features.length + (f.band !== 'all' ? 1 : 0) + (f.query.trim() ? 1 : 0);
