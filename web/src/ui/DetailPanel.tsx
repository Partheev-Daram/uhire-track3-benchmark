import { useState } from 'react';
import { motion } from 'motion/react';
import { features, formatDate, groupLabel, playerById, players, tierColor, uhire, UHIRE_COLOR, UHIRE_ID, type Player } from '../lib/data';
import { PRICE_MAX, sameScores } from '../lib/layout';
import { useStore } from '../lib/store';
import { FeatureList, Meter, TierBadge } from './bits';

const host = (url: string) => {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
};

function Neighbours({ list }: { list: Player[] }) {
  const select = useStore((s) => s.select);
  return (
    <div className="chips">
      {list.map((p) => (
        <button key={p.id} className="chip" onClick={() => select(p.id)} style={{ ['--c' as string]: tierColor(p.tier) }}>
          <i className="dot" /> {p.name}
        </button>
      ))}
    </div>
  );
}

const sets = [
  { id: 'same', label: 'Same fit or higher', test: (p: Player) => uhire.fit !== null && p.fit !== null && p.fit >= uhire.fit },
  { id: 'near', label: 'Within 1 fit point', test: (p: Player) => uhire.fit !== null && p.fit !== null && p.fit >= uhire.fit - 1 },
  { id: 'all', label: 'All players', test: () => true },
];

/** Published per-seat ranges for a chosen comparison set: evidence, not a recommended price. */
function PriceEvidence() {
  const select = useStore((s) => s.select);
  const [set, setSet] = useState(uhire.fit === null ? 'all' : 'near');
  const chosen = players.filter(sets.find((s) => s.id === set)!.test);
  const priced = chosen.filter((p) => p.lane === 'priced').sort((a, b) => a.seatMid! - b.seatMid!);
  const flat = chosen.filter((p) => p.lane === 'flat').length;
  const quote = chosen.filter((p) => p.lane === 'unpublished').length;
  const pct = (v: number) => `${(v / PRICE_MAX) * 100}%`;
  const lows = priced.map((p) => p.range![0]);
  const highs = priced.map((p) => p.range![1] ?? p.range![0]);
  return (
    <section>
      <h3>Published per-seat price evidence</h3>
      {uhire.fit !== null && (
        <div className="segmented" role="group" aria-label="Comparison set">
          {sets.map((s) => (
            <button key={s.id} aria-pressed={set === s.id} onClick={() => setSet(s.id)}>
              {s.label}
            </button>
          ))}
        </div>
      )}
      <p className="muted small">
        {chosen.length} players in this set: {priced.length} publish a per-seat price, {quote} are quote-only, {flat} charge a flat fee.
        {priced.length > 0 && ` Published figures run from $${Math.min(...lows)} to $${Math.max(...highs)} per seat per month.`}
      </p>
      <div className="ranges">
        {priced.map((p) => (
          <button key={p.id} className="range-row" onClick={() => select(p.id)}>
            <span>{p.name}</span>
            <span className="range-track">
              <i style={{ left: pct(p.range![0]), width: pct((p.range![1] ?? PRICE_MAX) - p.range![0]), background: tierColor(p.tier) }} className={p.range![1] === null ? 'open' : ''} />
            </span>
            <span className="num">
              ${p.range![0]}
              {p.range![1] === null ? '+' : `–${p.range![1]}`}
            </span>
          </button>
        ))}
      </div>
      <p className="caveat">Reference ranges only. This is not a price recommendation for Uhire, and quote-only vendors may price very differently.</p>
    </section>
  );
}

function UhireDetail() {
  const peers = sameScores(uhire.depth, uhire.fit);
  return (
    <>
      <header>
        <span className="tier-badge" style={{ ['--c' as string]: UHIRE_COLOR }}>Subject of the benchmark</span>
        <h2>{uhire.name}</h2>
        <p className="muted">{uhire.segment}</p>
      </header>
      <section className="price-block open-price">
        <strong>Price open</strong>
        <p>No price exists yet, so Uhire is drawn as a line spanning the whole price axis at its depth and fit.</p>
      </section>
      <div className="scores">
        <div><label>Feature depth</label><Meter value={uhire.depth} max={5} /></div>
        <div><label>Segment fit</label><Meter value={uhire.fit} max={3} /></div>
      </div>
      <PriceEvidence />
      <section>
        <h3>Same depth and fit scores</h3>
        {peers.length ? <Neighbours list={peers} /> : <p className="muted small">None of the researched players has exactly these two scores. That reflects this sample and rubric only.</p>}
      </section>
      <section><h3>Features</h3><FeatureList have={uhire.features} all={features} /></section>
      <section><h3>Current state</h3><p>{uhire.notes}</p></section>
      <section>
        <h3>Differentiators (from the internal data pack)</h3>
        <ul className="bullets good">{uhire.differentiators.map((d) => <li key={d}>{d}</li>)}</ul>
      </section>
      <p className="meta-line">{uhire.source}</p>
    </>
  );
}

function PlayerDetail({ p }: { p: Player }) {
  const peers = sameScores(p.depth, p.fit).filter((o) => o.id !== p.id);
  const uhireGap = uhire.features.filter((f) => !p.features.includes(f));
  return (
    <>
      <header>
        <TierBadge tier={p.tier} />
        <h2>{p.name}</h2>
        <p className="muted">{p.type}</p>
        <p className="small">{p.segment} <span className="tag">{groupLabel(p.segmentGroup)}</span></p>
      </header>
      <section className={`price-block lane-${p.lane}`}>
        <strong>{p.priceLabel}</strong>
        <span className="tag">{p.basis}</span>
        <p>{p.priceNotes}</p>
        <p className="muted small">
          {p.priceModel}
          {p.lane === 'priced' && p.range && p.range[1] !== null && ' · node = midpoint, bar = full published range'}
          {p.lane === 'priced' && p.range && p.range[1] === null && ' · node = published starting price'}
          {p.lane === 'unpublished' && ' · kept off the price axis; nothing is estimated'}
          {p.lane === 'flat' && ' · kept off the per-seat axis'}
        </p>
      </section>
      <div className="scores">
        <div><label>Feature depth</label><Meter value={p.depth} max={5} /></div>
        <div><label>Segment fit</label><Meter value={p.fit} max={3} /></div>
      </div>
      <section><h3>Features</h3><FeatureList have={p.features} all={features} /></section>
      {uhireGap.length > 0 && (
        <section>
          <h3>In Uhire's list, not in theirs</h3>
          <p className="small muted">Based on the public information researched.</p>
          <FeatureList have={[]} all={uhireGap} />
        </section>
      )}
      <section><h3>Gaps / open issues</h3><ul className="bullets bad">{p.gaps.map((g) => <li key={g}>{g}</li>)}</ul></section>
      {p.differentiators.length > 0 && (
        <section><h3>Differentiators vs Uhire</h3><ul className="bullets good">{p.differentiators.map((d) => <li key={d}>{d}</li>)}</ul></section>
      )}
      <section><h3>Go-to-market</h3><p>{p.gtm}</p></section>
      {peers.length > 0 && <section><h3>Same depth and fit scores</h3><Neighbours list={peers} /></section>}
      <section>
        <h3>Sources</h3>
        <ul className="sources">
          {p.sources.map((u) => (
            <li key={u}><a href={u} target="_blank" rel="noopener noreferrer" title={u}>{host(u)} ↗</a></li>
          ))}
        </ul>
        <p className="meta-line">Pricing checked {formatDate(p.checked)}{p.website && ` · ${p.website}`}</p>
      </section>
    </>
  );
}

export function DetailPanel({ id }: { id: string }) {
  const select = useStore((s) => s.select);
  const player = playerById.get(id);
  if (!player && id !== UHIRE_ID) return null;
  return (
    <motion.aside
      className="detail glass"
      aria-label={`Details: ${player?.name ?? uhire.name}`}
      initial={{ x: 40, opacity: 0 }}
      animate={{ x: 0, opacity: 1 }}
      exit={{ x: 40, opacity: 0 }}
      transition={{ duration: 0.28, ease: 'easeOut' }}
    >
      <button className="icon-btn close" onClick={() => select(null)} aria-label="Close details">×</button>
      <motion.div key={id} className="detail-scroll" tabIndex={0} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
        {player ? <PlayerDetail p={player} /> : <UhireDetail />}
      </motion.div>
    </motion.aside>
  );
}
