import { Component, lazy, Suspense, useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { detectWebGL, useMedia } from './lib/env';
import { useStore } from './lib/store';
import { VIEWS } from './lib/layout';
import { tourSteps } from './lib/tour';
import { Landing } from './ui/Landing';
import { Sidebar } from './ui/Sidebar';
import { DetailPanel } from './ui/DetailPanel';
import { Matrix } from './ui/Matrix';
import { TopBar, TourCard, ViewBar } from './ui/Chrome';
import { Fallback } from './ui/Fallback';
import type { Insets } from './scene/shared';

const Stage = lazy(() => import('./scene/Stage'));

class SceneBoundary extends Component<{ onError: () => void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    this.props.onError();
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

function useViewport() {
  const [size, setSize] = useState({ w: window.innerWidth, h: window.innerHeight });
  useEffect(() => {
    const on = () => setSize({ w: window.innerWidth, h: window.innerHeight });
    window.addEventListener('resize', on);
    return () => window.removeEventListener('resize', on);
  }, []);
  return size;
}

function useKeyboard() {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const s = useStore.getState();
      const el = e.target as HTMLElement;
      const typing = /^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName);
      if (e.key === 'Escape') {
        if (typing) el.blur();
        else if (s.tourStep !== null) s.setTour(null);
        else if (s.selected) s.select(null);
        else if (s.matrixOpen) s.setMatrix(false);
        else if (s.filtersOpen) s.setFiltersOpen(false);
        else if (s.phase === 'explore') s.leave();
        return;
      }
      if (typing || e.metaKey || e.ctrlKey || e.altKey || s.phase !== 'explore') return;
      const preset = VIEWS[Number(e.key) - 1];
      if (preset) s.setView(preset.id);
      else if (e.key === 'm') s.setMatrix(!s.matrixOpen);
      else if (e.key === 't') s.setTour(s.tourStep === null ? 0 : null);
      else if (e.key === '0') useStore.setState({ selected: null, recenter: s.recenter + 1 });
      else if (s.tourStep !== null && e.key === 'ArrowRight') s.setTour(Math.min(tourSteps.length - 1, s.tourStep + 1));
      else if (s.tourStep !== null && e.key === 'ArrowLeft') s.setTour(Math.max(0, s.tourStep - 1));
      else if (e.key === '/') {
        e.preventDefault();
        s.setFiltersOpen(true);
        document.getElementById('search')?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
}

/** Each tour step drives the same view and selection state a user would. */
function useTour() {
  const step = useStore((s) => s.tourStep);
  useEffect(() => {
    if (step === null) return;
    const t = tourSteps[step];
    useStore.setState((s) => ({ view: t.view, selected: t.focus, matrixOpen: false, recenter: s.recenter + 1 }));
  }, [step]);
}

export default function App() {
  const [webgl, setWebgl] = useState(detectWebGL);
  const fail = useCallback(() => setWebgl(false), []);
  const phase = useStore((s) => s.phase);
  const selected = useStore((s) => s.selected);
  const matrixOpen = useStore((s) => s.matrixOpen);
  const touring = useStore((s) => s.tourStep !== null);
  const { w, h } = useViewport();
  const narrow = useMedia('(max-width: 899px)');
  useKeyboard();
  useTour();

  const exploring = phase === 'explore';
  const insets = useMemo<Insets>(() => {
    if (phase === 'landing' || phase === 'leaving') {
      return narrow ? { l: 0, r: 0, t: 0, b: Math.round(h * 0.55) } : { l: Math.round(w * 0.4), r: 0, t: 20, b: 20 };
    }
    // The guided tour keeps the detail panel closed so the 3D flight stays centre stage.
    const detail = selected && !touring;
    if (narrow) return { l: 0, r: 0, t: 64, b: matrixOpen || detail ? Math.round(h * 0.52) : touring ? 270 : 64 };
    return { l: 296, r: detail ? 408 : 0, t: 76, b: matrixOpen ? Math.round(h * 0.46) : touring ? 230 : 84 };
  }, [phase, narrow, w, h, selected, matrixOpen, touring]);

  if (!webgl) return <Fallback />;

  return (
    <MotionConfig reducedMotion="user">
    <div className={`app phase-${phase} ${matrixOpen ? 'has-matrix' : ''}`}>
      <SceneBoundary onError={fail}>
        <Suspense fallback={<div className="loading" role="status">Rendering the cube…</div>}>
          <Stage insets={insets} onContextLost={fail} />
        </Suspense>
      </SceneBoundary>

      <AnimatePresence>
        {phase === 'landing' && (
          <Landing
            key="landing"
            onSkip={() => {
              useStore.getState().enter();
              useStore.getState().setMatrix(true);
            }}
          />
        )}
      </AnimatePresence>

      {phase === 'entering' && (
        <button className="btn skip" onClick={() => useStore.setState((s) => ({ phase: 'explore', recenter: s.recenter + 1 }))} autoFocus>
          Skip flight
        </button>
      )}

      <AnimatePresence>{exploring && <TopBar key="top" />}</AnimatePresence>
      {exploring && <Sidebar />}
      <AnimatePresence>{exploring && !matrixOpen && !touring && <ViewBar key="views" />}</AnimatePresence>
      {exploring && <TourCard />}
      <AnimatePresence>{exploring && selected && !touring && <DetailPanel key="detail" id={selected} />}</AnimatePresence>
      <AnimatePresence>
        {exploring && matrixOpen && (
          <motion.section key="matrix" className={`drawer glass ${selected ? 'with-detail' : ''}`} aria-label="Comparison matrix" initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }} transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}>
            <div className="drawer-head">
              <h2>Comparison matrix</h2>
              <button className="icon-btn" onClick={() => useStore.getState().setMatrix(false)} aria-label="Close matrix">×</button>
            </div>
            <Matrix />
          </motion.section>
        )}
      </AnimatePresence>
    </div>
    </MotionConfig>
  );
}
