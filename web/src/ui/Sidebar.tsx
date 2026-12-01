import { counts, features, featureLabel, groupLabel, players, segmentGroups, tierColor, tiers, TIER_META, uhire, UHIRE_COLOR, UHIRE_ID } from '../lib/data';
import { activeFilterCount, matchingIds, priceBands } from '../lib/filters';
import { useStore } from '../lib/store';

const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

export function Sidebar() {
  const filters = useStore((s) => s.filters);
  const selected = useStore((s) => s.selected);
  const open = useStore((s) => s.filtersOpen);
  const { setFilters, resetFilters, select, hover, setFiltersOpen } = useStore.getState();
  const on = matchingIds(filters);
  const active = activeFilterCount(filters);
  const ordered = [...players].sort((a, b) => a.tier - b.tier || a.name.localeCompare(b.name));
  return (
    <aside className={`sidebar glass ${open ? 'open' : ''}`} aria-label="Search, filters and player list">
      <div className="search">
        <input
          type="search"
          id="search"
          placeholder="Search players, segment, GTM…  ( / )"
          aria-label="Search players"
          value={filters.query}
          onChange={(e) => setFilters({ query: e.target.value })}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              const first = ordered.find((p) => on.has(p.id));
              if (first) select(first.id);
            }
          }}
        />
        <button className="icon-btn only-narrow" onClick={() => setFiltersOpen(false)} aria-label="Close filters">×</button>
      </div>
      <div className="sidebar-scroll">
        <div className="filter-head">
          <span aria-live="polite"><b>{on.size}</b> of {counts.total} shown</span>
          <button className="link" onClick={resetFilters} disabled={!active}>Reset{active ? ` (${active})` : ''}</button>
        </div>

        <fieldset>
          <legend>Tier</legend>
          <div className="chips">
            {tiers.map((t) => (
              <button key={t} className="chip" aria-pressed={filters.tiers.includes(t)} style={{ ['--c' as string]: tierColor(t) }} onClick={() => setFilters({ tiers: toggle(filters.tiers, t) })} title={TIER_META[t]?.label}>
                <i className="dot" /> Tier {t}
              </button>
            ))}
          </div>
        </fieldset>

        {segmentGroups.length > 1 && (
          <fieldset>
            <legend>Segment group</legend>
            <div className="chips">
              {segmentGroups.map((g) => (
                <button key={g} className="chip" aria-pressed={filters.groups.includes(g)} onClick={() => setFilters({ groups: toggle(filters.groups, g) })}>
                  {groupLabel(g)}
                </button>
              ))}
            </div>
          </fieldset>
        )}

        <fieldset>
          <legend>Price band</legend>
          <select value={filters.band} onChange={(e) => setFilters({ band: e.target.value })} aria-label="Price band">
            {priceBands.map((b) => <option key={b.id} value={b.id}>{b.label}</option>)}
          </select>
        </fieldset>

        <details className="feature-filter">
          <summary>Features{filters.features.length ? ` (${filters.features.length} required)` : ''}</summary>
          <div className="chips">
            {features.map((f) => (
              <button key={f} className="chip" aria-pressed={filters.features.includes(f)} onClick={() => setFilters({ features: toggle(filters.features, f) })}>
                {featureLabel(f)}
              </button>
            ))}
          </div>
        </details>

        <h2 className="roster-title">Players</h2>
        <ul className="roster">
          <li>
            <button className={selected === UHIRE_ID ? 'sel' : ''} onClick={() => select(UHIRE_ID)} onMouseEnter={() => hover(UHIRE_ID)} onMouseLeave={() => hover(null)} onFocus={() => hover(UHIRE_ID)} onBlur={() => hover(null)}>
              <i className="dot diamond" style={{ ['--c' as string]: UHIRE_COLOR }} />
              <span>{uhire.name.replace(/\s*\(.*\)$/, '')}</span>
              <em>price open</em>
            </button>
          </li>
          {ordered.map((p) => (
            <li key={p.id} className={on.has(p.id) ? '' : 'out'}>
              <button className={selected === p.id ? 'sel' : ''} onClick={() => select(p.id)} onMouseEnter={() => hover(p.id)} onMouseLeave={() => hover(null)} onFocus={() => hover(p.id)} onBlur={() => hover(null)}>
                <i className={`dot ${p.lane}`} style={{ ['--c' as string]: tierColor(p.tier) }} />
                <span>{p.name}</span>
                <em>{p.lane === 'priced' ? `$${p.range![0]}${p.range![1] === null ? '+' : `–${p.range![1]}`}` : p.lane === 'flat' ? 'flat fee' : 'unpublished'}</em>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </aside>
  );
}
