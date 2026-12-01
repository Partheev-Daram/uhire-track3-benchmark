/** Guided tour. Every number and name below is derived from the data file. */
import { counts, players, uhire, UHIRE_ID, type Player } from './data';
import { sameScores, type ViewMode } from './layout';

export interface TourStep {
  title: string;
  body: string;
  view: ViewMode;
  focus: string | null;
}

const names = (ps: Player[]) => ps.map((p) => p.name).join(', ');
const priced = players.filter((p) => p.lane === 'priced');
const top = [...priced].sort((a, b) => (b.range![1] ?? b.range![0]) - (a.range![1] ?? a.range![0]))[0];
const entry = [...priced].sort((a, b) => a.range![0] - b.range![0] || a.seatMid! - b.seatMid!)[0];
const peers = sameScores(uhire.depth, uhire.fit);
const flat = players.filter((p) => p.lane === 'flat');
const quote = players.filter((p) => p.lane === 'unpublished');
const fitText = uhire.fit === null ? 'no fit score yet' : `segment fit ${uhire.fit} of 3`;

export const tourSteps: TourStep[] = [
  {
    title: 'The whole field',
    body: `${counts.total} players. ${counts.priced} publish a per-seat price and sit inside the cube; ${counts.unpublished} are quote-only and ${counts.flat} charge a flat monthly fee, so both sit outside the price axis.`,
    view: '3d',
    focus: null,
  },
  {
    title: 'Uhire: price is the open question',
    body: `Uhire scores feature depth ${uhire.depth} of 5 with ${fitText}. It has no price, so it is drawn as a line across the entire price axis. ${
      peers.length ? `Same two scores: ${names(peers)}.` : 'No competitor has exactly the same two scores.'
    }`,
    view: '3d',
    focus: UHIRE_ID,
  },
  ...(top
    ? [{ title: 'Highest published per-seat price', body: `${top.name}: ${top.priceLabel}. The node marks the midpoint; the bar along the price axis spans the published range.`, view: '3d' as const, focus: top.id }]
    : []),
  ...(entry && entry !== top
    ? [{ title: 'Lowest published entry point', body: `${entry.name}: ${entry.priceLabel}. ${entry.priceNotes}`, view: '3d' as const, focus: entry.id }]
    : []),
  {
    title: 'Price against depth',
    body: 'A flat front view. Fit is hidden here, so nodes that overlap fan out around their shared point; leader lines lead back to the true values.',
    view: 'price-depth',
    focus: null,
  },
  {
    title: 'Depth against segment fit',
    body: 'Looking straight down the price axis, so every player is comparable regardless of whether it publishes a price. An empty cell only means none of the researched players scored there.',
    view: 'depth-fit',
    focus: null,
  },
  ...(quote.length
    ? [{ title: `${quote.length} players do not publish a price`, body: `${names(quote)}. They keep their depth and fit positions; no price is estimated for them.`, view: '3d' as const, focus: quote[0].id }]
    : []),
  ...(flat.length
    ? [{ title: 'Flat fees are a different unit', body: `${flat.map((p) => `${p.name}: ${p.priceLabel}`).join('; ')}. A flat fee cannot be placed on a per-seat axis without assuming a team size.`, view: '3d' as const, focus: flat[0].id }]
    : []),
];
