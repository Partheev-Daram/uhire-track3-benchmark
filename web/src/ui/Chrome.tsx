import { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { asOf, counts, formatDate, rubrics, TIER_META, tiers, tierColor, UHIRE_COLOR } from '../lib/data';
import { VIEWS } from '../lib/layout';
import { tourSteps } from '../lib/tour';
import { activeFilterCount } from '../lib/filters';
import { useStore } from '../lib/store';

function AxisInfo({ onClose }: { onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.stopPropagation();
      onClose();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onClose]);
  return (
    <motion.div className="popover glass" role="dialog" aria-label="How the axes are scored" initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}>
      <button className="icon-btn close" onClick={onClose} aria-label="Close axis information">×</button>
      <h3>X · Price</h3>
      <p>Published price in USD per seat per month. A node marks the midpoint of the published range and the bar spans the whole range. Quote-only and flat-fee players are never placed on this axis.</p>
      <h3>Y · Feature depth (0–5)</h3>
      <p>{rubrics.featureDepth ?? 'Coverage of five workflow features: sourcing, screening, interview scheduling, reporting and client portal. The data file does not yet carry a written rubric.'}</p>
      <h3>Z · Segment fit (0–3)</h3>
      <p>{rubrics.segmentFit ?? 'Fit to specialist search. The data file does not yet carry a written rubric.'}</p>
      {counts.unscored > 0 && <p className="caveat">{counts.unscored} players have no fit score yet and sit in a separate lane in front of the cube.</p>}
      <h3>Reading overlaps</h3>
      <p>When players share a position, their nodes fan out around it. The small white dot and the leader line mark the true value. Empty space means no researched player scored there; it is not evidence of a market gap.</p>
    </motion.div>
  );
}

export function TopBar() {
  const [info, setInfo] = useState(false);
  const closeInfo = useCallback(() => setInfo(false), []);
  const matrixOpen = useStore((s) => s.matrixOpen);
  const touring = useStore((s) => s.tourStep !== null);
  const filtersOpen = useStore((s) => s.filtersOpen);
  const nf = useStore((s) => activeFilterCount(s.filters));
  const { leave, setMatrix, setTour, setFiltersOpen } = useStore.getState();
  return (
    <motion.header className="topbar glass" initial={{ y: -40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -40, opacity: 0 }}>
      <button className="btn ghost" onClick={leave}><span aria-hidden="true">←</span> <span className="hide-narrow">Fly out</span></button>
      <div className="brand">
        <strong>Uhire benchmark cube</strong>
        <small>{counts.total} players · data as of {formatDate(asOf)}</small>
      </div>
      <span className="spacer" />
      <button className="btn only-narrow" aria-expanded={filtersOpen} onClick={() => setFiltersOpen(!filtersOpen)}>Filters{nf ? ` (${nf})` : ''}</button>
      <button className="btn" aria-expanded={info} onClick={() => setInfo((v) => !v)}><span className="hide-narrow">How axes are scored</span><span className="only-narrow">Axes</span></button>
      <button className="btn" aria-pressed={touring} onClick={() => setTour(touring ? null : 0)}><span className="hide-narrow">Guided </span>Tour</button>
      <button className="btn primary" aria-pressed={matrixOpen} onClick={() => setMatrix(!matrixOpen)}>Matrix</button>
      <AnimatePresence>{info && <AxisInfo onClose={closeInfo} />}</AnimatePresence>
    </motion.header>
  );
}

export function ViewBar() {
  const mode = useStore((s) => s.view);
  const setView = useStore((s) => s.setView);
  return (
    <motion.div className="viewbar glass" initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 40, opacity: 0 }}>
      <div className="segmented" role="group" aria-label="View preset">
        {VIEWS.map((v, i) => (
          <button key={v.id} aria-pressed={mode === v.id} onClick={() => setView(v.id)} title={`${v.label} (key ${i + 1})`}>
            <span className="hide-narrow">{v.label}</span>
            <span className="only-narrow">{v.short}</span>
          </button>
        ))}
      </div>
      <div className="legend">
        {tiers.map((t) => (
          <span key={t}><i className="dot" style={{ ['--c' as string]: tierColor(t) }} />{TIER_META[t]?.label ?? 'Other'}</span>
        ))}
        <span><i className="beam" style={{ background: UHIRE_COLOR }} />Uhire (price open)</span>
        <span className="hint">{mode === '3d' ? 'Drag to orbit · scroll to zoom · right-drag to pan' : 'Flat view: drag to pan · scroll to zoom'}</span>
      </div>
    </motion.div>
  );
}

export function TourCard() {
  const step = useStore((s) => s.tourStep);
  const setTour = useStore((s) => s.setTour);
  if (step === null) return null;
  const s = tourSteps[step];
  const last = step === tourSteps.length - 1;
  return (
    <motion.section className="tour glass" aria-live="polite" aria-label="Guided tour" initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }}>
      <div className="tour-progress">{tourSteps.map((_, i) => <i key={i} className={i <= step ? 'on' : ''} />)}</div>
      <h3>{s.title}</h3>
      <p>{s.body}</p>
      <div className="tour-actions">
        <button className="link" onClick={() => setTour(null)}>End tour</button>
        <span className="muted small">{step + 1} / {tourSteps.length}</span>
        <button className="btn" disabled={step === 0} onClick={() => setTour(step - 1)}>Back</button>
        <button className="btn primary" onClick={() => setTour(last ? null : step + 1)}>{last ? 'Finish' : 'Next'}</button>
      </div>
    </motion.section>
  );
}
