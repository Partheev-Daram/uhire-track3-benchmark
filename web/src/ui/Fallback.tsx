import { AnimatePresence } from 'motion/react';
import { asOf, counts, formatDate } from '../lib/data';
import { useStore } from '../lib/store';
import { Matrix } from './Matrix';
import { Sidebar } from './Sidebar';
import { DetailPanel } from './DetailPanel';

/** Shown when WebGL is unavailable or the GPU context is lost: the full data stays usable. */
export function Fallback() {
  const selected = useStore((s) => s.selected);
  return (
    <main className="fallback">
      <header>
        <h1>Uhire competitive and pricing benchmark</h1>
        <p className="muted">{counts.total} players · data as of {formatDate(asOf)} · confidential</p>
        <p className="notice" role="status">3D rendering is not available in this browser, so the comparison matrix is shown instead. Select a row for full detail.</p>
      </header>
      <div className="fallback-body">
        <Sidebar />
        <section className="glass fallback-table"><Matrix /></section>
      </div>
      <AnimatePresence>{selected && <DetailPanel id={selected} />}</AnimatePresence>
    </main>
  );
}
