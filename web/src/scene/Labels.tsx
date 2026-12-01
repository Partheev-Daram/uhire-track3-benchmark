/**
 * Labels are real DOM (crisp, focusable, no font fetching). A projector inside the canvas positions
 * them every frame and de-overlaps node labels, adding a leader line when one has to move away.
 */
import { memo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Vector3 } from 'three';
import { formatDate, playerById, players, tierColor, uhire, UHIRE_COLOR, UHIRE_ID } from '../lib/data';
import { HALF, PRICE_MAX, UNSCORED_Z, hasUnscored, slabs, uhireY, uhireZ, xPrice, yDepth, zFit, type Vec3, type ViewMode } from '../lib/layout';
import { matchingIds } from '../lib/filters';
import { useStore } from '../lib/store';
import { ticks } from './CubeFrame';
import { els, positions, view as shared } from './shared';

interface Side {
  /** Edge of the cube that carries Z ticks (x), X ticks (z), and the corner carrying Y ticks. */
  zx: number;
  xz: number;
  yc: [number, number];
}

interface Fixed {
  key: string;
  kind: 'tick' | 'axis' | 'slab';
  text: string;
  sub?: string;
  views: ViewMode[];
  landing?: boolean;
  /** World position and an interior reference point; the label is pushed away from the latter. */
  at: (v: ViewMode, s: Side) => [Vec3, Vec3];
  push: number;
}

const H = HALF;
const X_VIEWS: ViewMode[] = ['3d', 'price-depth', 'price-fit'];
const Y_VIEWS: ViewMode[] = ['3d', 'price-depth', 'depth-fit'];
const Z_VIEWS: ViewMode[] = ['3d', 'price-fit', 'depth-fit'];

const xAt = (x: number) => (v: ViewMode, s: Side): [Vec3, Vec3] => {
  const z = v === '3d' ? s.xz : H;
  return [[x, -H, z], v === 'price-depth' ? [x, -H + 1, z] : v === 'price-fit' ? [x, -H, z - 1] : [x, -H + 0.6, z - Math.sign(z)]];
};
const yAt = (y: number) => (v: ViewMode, s: Side): [Vec3, Vec3] => {
  if (v === 'depth-fit') return [[H, y, H], [H, y, H - 1]];
  if (v === 'price-depth') return [[-H, y, H], [-H + 1, y, H]];
  const [cx, cz] = s.yc;
  return [[cx, y, cz], [cx * 0.6, y, cz * 0.6]];
};
const zAt = (z: number) => (v: ViewMode, s: Side): [Vec3, Vec3] => {
  if (v === 'depth-fit') return [[H, -H, z], [H, -H + 1, z]];
  if (v === 'price-fit') return [[-H, -H, z], [-H + 1, -H, z]];
  return [[s.zx, -H, z], [s.zx - Math.sign(s.zx), -H + 0.5, z]];
};

const fixed: Fixed[] = [
  ...ticks.price.map((p): Fixed => ({ key: `x${p}`, kind: 'tick', text: `$${p}`, views: X_VIEWS, at: xAt(xPrice(p)), push: 15 })),
  ...ticks.depth.map((d): Fixed => ({ key: `y${d}`, kind: 'tick', text: `${d}`, views: Y_VIEWS, at: yAt(yDepth(d)), push: 21 })),
  ...ticks.fit.map((f): Fixed => ({ key: `z${f}`, kind: 'tick', text: `${f}`, views: Z_VIEWS, at: zAt(zFit(f)), push: 21 })),
  { key: 'ax', kind: 'axis', text: 'Price →', sub: 'USD / seat / month', views: X_VIEWS, landing: true, at: xAt(xPrice(PRICE_MAX / 2)), push: 44 },
  {
    key: 'ay', kind: 'axis', text: '↑ Feature depth', sub: '0–5', views: Y_VIEWS, landing: true, push: 34,
    at: (v, s) => {
      const [p, r] = yAt(H)(v, s);
      return [p, [r[0], r[1] - 40, r[2]]];
    },
  },
  {
    key: 'az', kind: 'axis', text: 'Segment fit', sub: 'to specialist search, 0–3', views: Z_VIEWS, landing: true, push: 50,
    // Seen from above, the title sits at the top of the axis so it never runs under the side panel.
    at: (v, s) => (v === 'price-fit' ? [[-H, -H, -H], [-H, -H, -H + 40]] : zAt(0)(v, s)),
  },
  ...slabs.map((s, i): Fixed => ({
    key: `s-${s.lane}`, kind: 'slab', text: `${s.title} · ${s.count}`, sub: s.subtitle,
    views: X_VIEWS, landing: true, push: i % 2 ? 62 : 26,
    at: (v) => (v === 'price-fit' ? [[s.x, H, -H], [s.x, H, -H + 1]] : [[s.x, H, v === '3d' ? -H : H], [s.x, H - 1, v === '3d' ? -H : H]]),
  })),
  ...(hasUnscored
    ? [{ key: 'unscored', kind: 'slab', text: 'Fit not yet scored', views: ['3d', 'price-fit', 'depth-fit'], push: 18, at: () => [[0, -H, UNSCORED_Z], [0, -H, 0]] } as Fixed]
    : []),
];

const reg = <T extends Element>(map: Map<string, T>, key: string) => (el: T | null) => {
  if (el) map.set(key, el);
  else map.delete(key);
};

function Tooltip() {
  const hovered = useStore((s) => s.hovered);
  const selected = useStore((s) => s.selected);
  const id = hovered && hovered !== selected ? hovered : null;
  const p = id ? playerById.get(id) : null;
  return (
    <div className={`tooltip ${id ? 'show' : ''}`} ref={(el) => void (els.tooltip = el)} role="status">
      {p && (
        <>
          <strong>{p.name}</strong>
          <span className="tt-type">Tier {p.tier || '?'} · {p.type}</span>
          <span className="tt-price">{p.priceLabel}</span>
          <span>Depth {p.depth}/5 · Fit {p.fit === null ? 'unscored' : `${p.fit}/3`}</span>
          <span className="tt-hint">Checked {formatDate(p.checked)} · click for detail</span>
        </>
      )}
      {id === UHIRE_ID && (
        <>
          <strong style={{ color: UHIRE_COLOR }}>Uhire portal</strong>
          <span className="tt-price">Price open: spans the whole axis</span>
          <span>Depth {uhire.depth}/5 · Fit {uhire.fit === null ? 'unscored' : `${uhire.fit}/3`}</span>
          <span className="tt-hint">Click for detail</span>
        </>
      )}
    </div>
  );
}

const ids = [UHIRE_ID, ...players.map((p) => p.id)];

export const LabelOverlay = memo(function LabelOverlay() {
  const { select, hover } = useStore.getState();
  const selected = useStore((s) => s.selected);
  const filters = useStore((s) => s.filters);
  const phase = useStore((s) => s.phase);
  const on = matchingIds(filters);
  return (
    <div className="labels">
      <svg className="leaders" aria-hidden="true">
        {ids.map((id) => (
          <line key={id} ref={reg(els.leaders, id)} />
        ))}
      </svg>
      {fixed.map((f) => (
        <div key={f.key} ref={reg(els.fixed, f.key)} className={`fixed fixed-${f.kind}`} aria-hidden="true">
          <span>{f.text}</span>
          {f.sub && <small>{f.sub}</small>}
        </div>
      ))}
      {ids.map((id) => {
        const p = playerById.get(id);
        const dim = !!p && !on.has(id);
        return (
          <button
            key={id}
            ref={reg(els.nodes, id)}
            className={`node-label ${id === UHIRE_ID ? 'is-uhire' : ''} ${selected === id ? 'is-selected' : ''} ${dim ? 'is-dim' : ''}`}
            style={{ ['--c' as string]: p ? tierColor(p.tier) : UHIRE_COLOR }}
            tabIndex={phase === 'explore' && !dim ? 0 : -1}
            onClick={() => select(id)}
            onMouseEnter={() => hover(id)}
            onMouseLeave={() => hover(null)}
            onFocus={() => hover(id)}
            onBlur={() => hover(null)}
          >
            {p ? p.name : 'Uhire · price open'}
          </button>
        );
      })}
      <Tooltip />
    </div>
  );
});

interface Rect {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}
const overlap = (a: Rect, b: Rect) =>
  Math.max(0, Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0)) * Math.max(0, Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0));

/** Candidate label offsets relative to the node, nearest first: [horizontal side, dy, extra gap]. */
const candidates: [number, number, number][] = [
  [1, 0, 0], [-1, 0, 0], [0, -19, 0], [0, 19, 0],
  [1, -17, 0], [1, 17, 0], [-1, -17, 0], [-1, 17, 0],
  [1, -36, 10], [1, 36, 10], [-1, -36, 10], [-1, 36, 10],
  [1, 0, 44], [-1, 0, 44], [0, -44, 0], [0, 44, 0],
  [1, -58, 18], [-1, -58, 18], [1, 58, 18], [-1, 58, 18],
  [1, -24, 78], [-1, -24, 78], [1, 24, 78], [-1, 24, 78],
  [0, -72, 0], [0, 72, 0], [1, -86, 40], [-1, -86, 40], [1, 86, 40], [-1, 86, 40],
];

const sizes = new WeakMap<Element, [number, number]>();
function sizeOf(el: HTMLElement): [number, number] {
  let s = sizes.get(el);
  if (!s || !s[0]) sizes.set(el, (s = [el.offsetWidth, el.offsetHeight]));
  return s;
}

const v = new Vector3();
const v2 = new Vector3();

export function LabelProjector() {
  const size = useThree((s) => s.size);
  const memory = useRef(new Map<string, number>());
  const last = useRef('');

  useFrame(({ camera }) => {
    const s = useStore.getState();
    const mode = s.view;
    const exploring = s.phase === 'explore';
    const landing = s.phase === 'landing';
    const { l, r, t, b } = shared.insets;
    const narrow = size.width < 760;
    const bounds: Rect = { x0: l + 4, y0: t, x1: size.width - r - 4, y1: size.height - b };
    const project = (p: Vector3) => {
      p.project(camera);
      return { x: ((p.x + 1) / 2) * size.width, y: ((1 - p.y) / 2) * size.height, front: p.z < 1 };
    };
    const placed: Rect[] = [];
    const matched = matchingIds(s.filters);

    // In free orbit the tick edges follow the camera so numbers stay on the outside of the cube.
    const side: Side = { zx: camera.position.x < 0.5 ? -H : H, xz: camera.position.z >= 0 ? H : -H, yc: [-H, -H] };
    let best = Infinity;
    for (const c of [[-H, -H], [-H, H], [H, -H], [H, H]] as [number, number][]) {
      const q = project(v.set(c[0], 0, c[1]));
      if (q.x < best) {
        best = q.x;
        side.yc = c;
      }
    }

    for (const f of fixed) {
      const el = els.fixed.get(f.key);
      if (!el) continue;
      const allowed = f.views.includes(mode) && (exploring || (landing && f.landing && !narrow)) && !(s.selected && f.kind !== 'tick' && s.selected !== UHIRE_ID);
      // Phones get every other price tick so the numbers do not collide.
      if (!allowed || (narrow && f.key.startsWith('x') && Number(f.key.slice(1)) % 100 !== 0)) {
        el.style.opacity = '0';
        continue;
      }
      const [at, ref] = f.at(mode, side);
      const a = project(v.set(...at));
      const i = project(v2.set(...ref));
      const dx = a.x - i.x, dy = a.y - i.y;
      const len = Math.hypot(dx, dy) || 1;
      const [w, h] = sizeOf(el);
      let x = a.x + (dx / len) * (f.push + (Math.abs(dx / len) * w) / (f.kind === 'axis' ? 2 : 3));
      // Titles are nudged back on screen rather than clipped.
      if (f.kind !== 'tick' && a.front) x = Math.min(Math.max(x, bounds.x0 + w / 2), Math.max(bounds.x0 + w / 2, bounds.x1 - w / 2));
      let y = a.y + (dy / len) * f.push;
      if (f.kind !== 'tick') {
        const free = (yy: number) => !placed.some((p) => overlap(p, { x0: x - w / 2, y0: yy - h / 2, x1: x + w / 2, y1: yy + h / 2 }) > 30);
        y = [0, 1, -1, 2, -2].map((n) => y + n * (h * 0.65)).find(free) ?? y;
      }
      const rect = { x0: x - w / 2, y0: y - h / 2, x1: x + w / 2, y1: y + h / 2 };
      const inside = a.front && x > bounds.x0 - 4 && x < bounds.x1 + 4 && y > bounds.y0 - 12 && y < bounds.y1 + 22;
      // Ticks that would stack on top of each other (edge seen end-on) are dropped.
      const clash = f.kind === 'tick' && placed.some((p) => overlap(p, rect) > 24);
      el.style.opacity = inside && !clash ? '1' : '0';
      el.style.transform = `translate3d(${Math.round(rect.x0)}px, ${Math.round(rect.y0)}px, 0)`;
      if (inside && !clash) placed.push(rect);
    }

    const items = ids.map((id) => {
      let world = positions.get(id)!;
      let beamEnd = false;
      if (id === UHIRE_ID && mode !== 'depth-fit') {
        // Label whichever point of the price-spanning beam is leftmost on screen.
        world = v2.set(-H, uhireY, uhireZ);
        beamEnd = true;
      }
      const q = project(v.copy(world));
      return { id, ...q, beamEnd, depth: camera.position.distanceToSquared(world) };
    });

    const dots: Rect[] = items.filter((i) => !i.beamEnd).map((i) => ({ x0: i.x - 8, y0: i.y - 8, x1: i.x + 8, y1: i.y + 8 }));
    const priority = (id: string) => (id === s.selected ? 0 : id === s.hovered ? 1 : id === UHIRE_ID ? 2 : 3);
    items.sort((a, b) => priority(a.id) - priority(b.id) || a.depth - b.depth);

    const signature = `${mode}|${s.selected}|${size.width}x${size.height}|${shared.flying}`;
    if (signature !== last.current) {
      last.current = signature;
      memory.current.clear();
    }

    for (const it of items) {
      const el = els.nodes.get(it.id);
      const line = els.leaders.get(it.id);
      if (!el || !line) continue;
      const dim = it.id !== UHIRE_ID && !matched.has(it.id);
      const onScreen = it.front && it.x > bounds.x0 - 10 && it.x < bounds.x1 + 10 && it.y > bounds.y0 - 10 && it.y < bounds.y1 + 10;
      // On phones only the focused or hovered names are drawn; the roster lists the rest.
      const crowded = narrow && it.id !== UHIRE_ID && it.id !== s.selected && it.id !== s.hovered;
      if (!exploring || !onScreen || dim || crowded) {
        el.style.opacity = '0';
        el.style.pointerEvents = 'none';
        line.style.opacity = '0';
        continue;
      }
      const [w, h] = sizeOf(el);
      let bestScore = Infinity;
      let bestRect: Rect = placed[0];
      let bestIndex = 0;
      const prevIndex = memory.current.get(it.id);
      for (let c = 0; c < candidates.length; c++) {
        const [dir, dy, gap] = candidates[c];
        const cx = it.x + dir * (11 + gap + w / 2);
        const cy = it.y + dy;
        const rect = { x0: cx - w / 2, y0: cy - h / 2, x1: cx + w / 2, y1: cy + h / 2 };
        let cost = c * 3 - (c === prevIndex ? 14 : 0);
        for (const p of placed) cost += overlap(p, rect) * 4;
        for (const d of dots) cost += overlap(d, rect) * 1.6;
        const outX = Math.max(0, bounds.x0 - rect.x0) + Math.max(0, rect.x1 - bounds.x1);
        const outY = Math.max(0, bounds.y0 - rect.y0) + Math.max(0, rect.y1 - bounds.y1);
        cost += (outX + outY) * 60;
        if (cost < bestScore) {
          bestScore = cost;
          bestRect = rect;
          bestIndex = c;
        }
        if (cost <= c * 3) break;
      }
      memory.current.set(it.id, bestIndex);
      placed.push(bestRect);
      el.style.opacity = s.selected && s.selected !== UHIRE_ID && s.selected !== it.id ? '0.62' : '1';
      el.style.pointerEvents = 'auto';
      el.style.transform = `translate3d(${Math.round(bestRect.x0)}px, ${Math.round(bestRect.y0)}px, 0)`;
      const nx = Math.max(bestRect.x0, Math.min(it.x, bestRect.x1));
      const ny = Math.max(bestRect.y0, Math.min(it.y, bestRect.y1));
      if (Math.hypot(nx - it.x, ny - it.y) > 16) {
        line.setAttribute('x1', String(it.x));
        line.setAttribute('y1', String(it.y));
        line.setAttribute('x2', String(nx));
        line.setAttribute('y2', String(ny));
        line.style.opacity = '1';
      } else line.style.opacity = '0';
    }

    const tip = els.tooltip;
    if (tip && s.hovered) {
      let at = positions.get(s.hovered);
      if (s.hovered === UHIRE_ID && mode !== 'depth-fit') at = v2.set(0, uhireY, uhireZ);
      if (at) {
        const q = project(v.copy(at));
        const [w, h] = [tip.offsetWidth, tip.offsetHeight];
        const x = Math.min(Math.max(8, q.x - w / 2), size.width - w - 8);
        const y = q.y - h - 24 < t ? q.y + 26 : q.y - h - 24;
        tip.style.transform = `translate3d(${Math.round(x)}px, ${Math.round(y)}px, 0)`;
      }
    }
  });
  return null;
}
