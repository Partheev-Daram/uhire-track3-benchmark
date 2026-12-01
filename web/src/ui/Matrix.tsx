import { useState } from 'react';
import { featureLabel, groupLabel, players, uhire, UHIRE_COLOR, UHIRE_ID, type Player } from '../lib/data';
import { matchingIds } from '../lib/filters';
import { useStore } from '../lib/store';
import { Meter, TierBadge } from './bits';

type Key = 'name' | 'tier' | 'group' | 'price' | 'depth' | 'fit' | 'features' | 'gtm';
const columns: { key: Key; label: string; value: (p: Player) => string | number | null }[] = [
  { key: 'name', label: 'Player', value: (p) => p.name.toLowerCase() },
  { key: 'tier', label: 'Tier', value: (p) => p.tier },
  { key: 'group', label: 'Segment', value: (p) => `${groupLabel(p.segmentGroup)} ${p.segment}` },
  // Only per-seat prices are comparable; other bases return null and always sort last.
  { key: 'price', label: 'Published price', value: (p) => p.seatMid },
  { key: 'depth', label: 'Depth', value: (p) => p.depth },
  { key: 'fit', label: 'Fit', value: (p) => p.fit },
  { key: 'features', label: 'Features', value: (p) => p.features.length },
  { key: 'gtm', label: 'Go-to-market', value: (p) => p.gtm.toLowerCase() },
];

export function Matrix({ hideFiltered = false }: { hideFiltered?: boolean }) {
  const [sort, setSort] = useState<{ key: Key; dir: 1 | -1 }>({ key: 'tier', dir: 1 });
  const filters = useStore((s) => s.filters);
  const selected = useStore((s) => s.selected);
  const { select, hover } = useStore.getState();
  const on = matchingIds(filters);
  const col = columns.find((c) => c.key === sort.key)!;
  const rows = [...players]
    .filter((p) => !hideFiltered || on.has(p.id))
    .sort((a, b) => {
      // Players matching the filters stay on top; the sort applies within each group.
      if (on.has(a.id) !== on.has(b.id)) return on.has(a.id) ? -1 : 1;
      const va = col.value(a), vb = col.value(b);
      if (va === vb) return a.name.localeCompare(b.name);
      if (va === null) return 1;
      if (vb === null) return -1;
      return (va < vb ? -1 : 1) * sort.dir;
    });
  const rowProps = (id: string) => ({
    onClick: () => select(id),
    onMouseEnter: () => hover(id),
    onMouseLeave: () => hover(null),
    'aria-selected': selected === id,
  });
  return (
    <div className="table-scroll">
      <table className="matrix">
        <thead>
          <tr>
            {columns.map((c) => (
              <th key={c.key} aria-sort={sort.key === c.key ? (sort.dir === 1 ? 'ascending' : 'descending') : 'none'}>
                <button onClick={() => setSort((s) => ({ key: c.key, dir: s.key === c.key ? (-s.dir as 1 | -1) : 1 }))}>
                  {c.label}
                  <span aria-hidden="true">{sort.key === c.key ? (sort.dir === 1 ? ' ▲' : ' ▼') : ''}</span>
                </button>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          <tr className={`uhire-row ${selected === UHIRE_ID ? 'sel' : ''}`} {...rowProps(UHIRE_ID)}>
            <th scope="row"><button onClick={() => select(UHIRE_ID)}>{uhire.name}</button></th>
            <td><span className="tier-badge" style={{ ['--c' as string]: UHIRE_COLOR }}>Uhire</span></td>
            <td>{uhire.segment}</td>
            <td><b style={{ color: UHIRE_COLOR }}>Price open</b></td>
            <td><Meter value={uhire.depth} max={5} /></td>
            <td><Meter value={uhire.fit} max={3} /></td>
            <td className="small">{uhire.features.map(featureLabel).join(', ')}</td>
            <td className="muted">Not yet sold</td>
          </tr>
          {rows.map((p) => (
            <tr key={p.id} className={`${selected === p.id ? 'sel' : ''} ${on.has(p.id) ? '' : 'out'}`} {...rowProps(p.id)}>
              <th scope="row">
                <button onClick={(e) => { e.stopPropagation(); select(p.id); }}>{p.name}</button>
                <small>{p.type}</small>
              </th>
              <td><TierBadge tier={p.tier} /></td>
              <td>{p.segmentGroup !== 'unclassified' && <span className="tag">{groupLabel(p.segmentGroup)}</span>}<small>{p.segment}</small></td>
              <td className={`num lane-${p.lane}`}>{p.priceLabel}<small>{p.priceModel}</small></td>
              <td><Meter value={p.depth} max={5} /></td>
              <td><Meter value={p.fit} max={3} /></td>
              <td className="small">{p.features.map(featureLabel).join(', ')}</td>
              <td className="small">{p.gtm}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="table-note">
        Price sorting compares published per-seat midpoints only; flat-fee and unpublished players always sort last. Rows outside the current filters are faded and listed last.
      </p>
    </div>
  );
}
