import { featureLabel, tierColor, TIER_META } from '../lib/data';

export function TierBadge({ tier }: { tier: number }) {
  return (
    <span className="tier-badge" style={{ ['--c' as string]: tierColor(tier) }} title={TIER_META[tier]?.label}>
      {tier ? `Tier ${tier}` : 'Untiered'}
    </span>
  );
}

export function Meter({ value, max }: { value: number | null; max: number }) {
  if (value === null) return <span className="muted">not scored</span>;
  return (
    <span className="meter" role="img" aria-label={`${value} of ${max}`}>
      {Array.from({ length: max }, (_, i) => (
        <i key={i} style={{ ['--fill' as string]: `${Math.min(1, Math.max(0, value - i)) * 100}%` }} />
      ))}
      <b>
        {value}/{max}
      </b>
    </span>
  );
}

export function FeatureList({ have, all }: { have: string[]; all: string[] }) {
  return (
    <ul className="feature-list">
      {all.map((f) => {
        const on = have.includes(f);
        return (
          <li key={f} className={on ? 'on' : 'off'}>
            <span aria-hidden="true">{on ? '●' : '○'}</span> {featureLabel(f)}
            <span className="sr-only">{on ? ' (listed)' : ' (not listed)'}</span>
          </li>
        );
      })}
    </ul>
  );
}
