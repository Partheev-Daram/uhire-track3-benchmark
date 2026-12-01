import { motion } from 'motion/react';
import { asOf, counts, formatDate } from '../lib/data';
import { useStore } from '../lib/store';

export function Landing({ onSkip }: { onSkip: () => void }) {
  const enter = useStore((s) => s.enter);
  const stats = [
    { n: counts.total, label: 'players benchmarked' },
    { n: counts.priced, label: 'publish a per-seat price' },
    { n: counts.unpublished, label: 'are quote-only' },
    ...(counts.flat ? [{ n: counts.flat, label: 'charge a flat monthly fee' }] : []),
  ];
  const item = { hidden: { opacity: 0, y: 18 }, show: { opacity: 1, y: 0 } };
  return (
    <motion.main className="landing" exit={{ opacity: 0, x: -60, transition: { duration: 0.45 } }}>
      <motion.div className="landing-copy" initial="hidden" animate="show" transition={{ staggerChildren: 0.09, delayChildren: 0.15 }}>
        <motion.p variants={item} className="eyebrow">Track 03 · Portal productisation</motion.p>
        <motion.h1 variants={item}>
          Can Uhire's portal be sold?
          <span>To whom, and at what price?</span>
        </motion.h1>
        <motion.p variants={item} className="lede">
          A live, three-dimensional benchmark of ATS and recruitment-CRM players: published price, feature depth and fit to specialist search.
        </motion.p>
        <motion.div variants={item} className="cta-row">
          <button className="btn cta" onClick={enter} autoFocus>
            Enter the cube <span aria-hidden="true">→</span>
          </button>
          <button className="btn ghost" onClick={onSkip}>Open comparison matrix</button>
        </motion.div>
        <motion.dl variants={item} className="stats">
          {stats.map((s) => (
            <div key={s.label}>
              <dt>{s.label}</dt>
              <dd>{s.n}</dd>
            </div>
          ))}
        </motion.dl>
        <motion.p variants={item} className="nda">
          Confidential · contains NDA-covered material · public pricing checked as of {formatDate(asOf)}
        </motion.p>
      </motion.div>
    </motion.main>
  );
}
