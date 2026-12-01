/**
 * Normalises ../data/competitors.json. The file is imported directly so edits show up live.
 * Fields from the newer data contract (segment_group, segment_fit, pricing.basis, rubrics)
 * are optional here; when absent we fall back without inventing scores.
 */
import raw from '../../../data/competitors.json';

export type Basis = 'per-seat' | 'flat-monthly' | 'quote-only';
/** Where a player sits relative to the price axis. */
export type Lane = 'priced' | 'flat' | 'unpublished';
export type Range = [number, number | null];

interface RawPricing {
  model?: string;
  basis?: string;
  range_usd?: (number | null)[] | null;
  notes?: string;
}
interface RawEntry {
  name: string;
  tier?: number;
  type?: string;
  segment?: string;
  segment_group?: string;
  segment_fit?: number;
  feature_depth?: number;
  website?: string;
  pricing_checked?: string;
  pricing?: RawPricing;
  features?: string[];
  gtm?: string;
  gaps?: string[];
  differentiators?: string[] | string;
  differentiators_vs_uhire?: string[] | string;
  sources?: string[];
  notes?: string;
  source?: string;
}
interface RawFile {
  as_of?: string;
  rubrics?: { feature_depth?: unknown; segment_fit?: unknown };
  uhire: RawEntry;
  competitors: RawEntry[];
}

export const CORE_FEATURES = ['sourcing', 'screening', 'interview-scheduling', 'reporting', 'client-portal'];

const FEATURE_LABELS: Record<string, string> = {
  sourcing: 'Sourcing',
  screening: 'Screening',
  'interview-scheduling': 'Interview scheduling',
  reporting: 'Reporting',
  'client-portal': 'Client portal',
  ai: 'AI features',
  'bd-crm': 'BD / sales CRM',
};
const GROUP_LABELS: Record<string, string> = {
  'agency-search': 'Agency / search',
  staffing: 'Staffing',
  'in-house-enterprise': 'In-house enterprise',
  'in-house-smb': 'In-house SMB',
  unclassified: 'Not yet grouped',
};
export const TIER_META: Record<number, { label: string; color: string }> = {
  1: { label: 'Close comparables', color: '#35e0c0' },
  2: { label: 'Indian AI-ATS entrants', color: '#ffb547' },
  3: { label: 'HR-suite benchmark', color: '#a68bff' },
};
export const UHIRE_COLOR = '#ff5d8f';
export const UHIRE_ID = 'uhire';
export const tierColor = (tier: number) => TIER_META[tier]?.color ?? '#9fb3c8';

const titleCase = (s: string) => s.replace(/-/g, ' ').replace(/^./, (c) => c.toUpperCase());
export const featureLabel = (f: string) => FEATURE_LABELS[f] ?? titleCase(f);
export const groupLabel = (g: string) => GROUP_LABELS[g] ?? titleCase(g);

export interface Player {
  id: string;
  name: string;
  tier: number;
  type: string;
  segment: string;
  segmentGroup: string;
  website: string;
  checked: string;
  basis: Basis;
  lane: Lane;
  range: Range | null;
  priceModel: string;
  priceNotes: string;
  priceLabel: string;
  /** Midpoint of a published per-seat range. Null for flat and quote-only players. */
  seatMid: number | null;
  depth: number;
  fit: number | null;
  features: string[];
  gtm: string;
  gaps: string[];
  differentiators: string[];
  sources: string[];
}

const list = (v: string[] | string | undefined): string[] => (!v ? [] : Array.isArray(v) ? v : [v]);
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const usd = (n: number) => `$${n.toLocaleString('en-US')}`;
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

function parseRange(r: (number | null)[] | null | undefined): Range | null {
  if (!Array.isArray(r) || typeof r[0] !== 'number') return null;
  return [r[0], typeof r[1] === 'number' ? r[1] : null];
}

function depthOf(e: RawEntry): number {
  if (typeof e.feature_depth === 'number') return clamp(e.feature_depth, 0, 5);
  return CORE_FEATURES.filter((f) => e.features?.includes(f)).length;
}
const fitOf = (e: RawEntry) => (typeof e.segment_fit === 'number' ? clamp(e.segment_fit, 0, 3) : null);

function basisOf(p: RawPricing, range: Range | null): Basis {
  if (!range) return 'quote-only';
  if (p.basis === 'per-seat' || p.basis === 'flat-monthly' || p.basis === 'quote-only') return p.basis;
  return /flat/i.test(p.model ?? '') ? 'flat-monthly' : 'per-seat';
}

function priceLabelOf(basis: Basis, range: Range | null): string {
  if (!range || basis === 'quote-only') return 'Unpublished';
  const [lo, hi] = range;
  const amount = hi === null ? `from ${usd(lo)}` : lo === hi ? usd(lo) : `${usd(lo)}–${usd(hi)}`;
  return basis === 'flat-monthly' ? `${amount} flat / month` : `${amount} / seat / month`;
}

const file = raw as unknown as RawFile;

export const players: Player[] = file.competitors.map((c) => {
  const pricing = c.pricing ?? {};
  const parsed = parseRange(pricing.range_usd);
  const basis = basisOf(pricing, parsed);
  // A quote-only player never gets a number, whatever else the file says.
  const range = basis === 'quote-only' ? null : parsed;
  const lane: Lane = basis === 'quote-only' ? 'unpublished' : basis === 'flat-monthly' ? 'flat' : 'priced';
  return {
    id: slug(c.name),
    name: c.name,
    tier: c.tier ?? 0,
    type: c.type ?? '',
    segment: c.segment ?? '',
    segmentGroup: c.segment_group ?? 'unclassified',
    website: c.website ?? '',
    checked: c.pricing_checked ?? file.as_of ?? '',
    basis,
    lane,
    range,
    priceModel: pricing.model ?? '',
    priceNotes: pricing.notes ?? '',
    priceLabel: priceLabelOf(basis, range),
    seatMid: lane === 'priced' && range ? (range[1] === null ? range[0] : (range[0] + range[1]) / 2) : null,
    depth: depthOf(c),
    fit: fitOf(c),
    features: c.features ?? [],
    gtm: c.gtm ?? '',
    gaps: c.gaps ?? [],
    differentiators: [...list(c.differentiators), ...list(c.differentiators_vs_uhire)],
    sources: (c.sources ?? []).filter((u) => /^https?:\/\//i.test(u)),
  };
});

export const uhire = {
  id: UHIRE_ID,
  name: file.uhire.name,
  segment: file.uhire.segment ?? '',
  depth: depthOf(file.uhire),
  fit: fitOf(file.uhire),
  features: file.uhire.features ?? [],
  notes: file.uhire.notes ?? '',
  differentiators: list(file.uhire.differentiators),
  source: file.uhire.source ?? '',
};

export const playerById = new Map(players.map((p) => [p.id, p]));
export const asOf = file.as_of ?? '';

export function formatDate(iso: string): string {
  const d = new Date(`${iso}T00:00:00`);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

const rubricText = (v: unknown): string | null =>
  typeof v === 'string' ? v : v && typeof v === 'object' ? Object.entries(v).map(([k, t]) => `${k}: ${String(t)}`).join(' · ') : null;

export const rubrics = {
  featureDepth: rubricText(file.rubrics?.feature_depth),
  segmentFit: rubricText(file.rubrics?.segment_fit),
};

export const features = Array.from(new Set([...players.flatMap((p) => p.features), ...uhire.features])).sort(
  (a, b) => {
    const order = Object.keys(FEATURE_LABELS);
    return (order.indexOf(a) + 1 || 99) - (order.indexOf(b) + 1 || 99);
  },
);
export const segmentGroups = Array.from(new Set(players.map((p) => p.segmentGroup))).sort();
export const tiers = Array.from(new Set(players.map((p) => p.tier))).sort();

export const counts = {
  total: players.length,
  priced: players.filter((p) => p.lane === 'priced').length,
  flat: players.filter((p) => p.lane === 'flat').length,
  unpublished: players.filter((p) => p.lane === 'unpublished').length,
  unscored: players.filter((p) => p.fit === null).length,
};
