import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { AdditiveBlending, BoxGeometry, BufferGeometry, EdgesGeometry, Float32BufferAttribute, Group, LineBasicMaterial, LineDashedMaterial, LineSegments, MeshBasicMaterial, Points, PointsMaterial, DoubleSide } from 'three';
import { HALF, PRICE_MAX, PRICE_STEP, UNSCORED_Z, hasUnscored, slabs, xPrice, yDepth, zFit, type Slab, type Vec3 } from '../lib/layout';
import { useStore } from '../lib/store';

const priceTicks = Array.from({ length: PRICE_MAX / PRICE_STEP + 1 }, (_, i) => i * PRICE_STEP);
const depthTicks = [0, 1, 2, 3, 4, 5];
const fitTicks = [0, 1, 2, 3];
export const ticks = { price: priceTicks, depth: depthTicks, fit: fitTicks };

function segments(pairs: [Vec3, Vec3][]) {
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pairs.flatMap(([a, b]) => [...a, ...b]), 3));
  return g;
}

const lineMat = (color: string, opacity: number) =>
  new LineBasicMaterial({ color, transparent: true, opacity, depthWrite: false, blending: AdditiveBlending });

function Wall({ pairs, name }: { pairs: [Vec3, Vec3][]; name: string }) {
  const obj = useMemo(() => new LineSegments(segments(pairs), lineMat('#5d86c9', 0.17)), [pairs]);
  return <primitive object={obj} name={name} />;
}

const H = HALF;
const floorPairs: [Vec3, Vec3][] = [
  ...priceTicks.map((p): [Vec3, Vec3] => [[xPrice(p), -H, -H], [xPrice(p), -H, H]]),
  ...fitTicks.map((f): [Vec3, Vec3] => [[-H, -H, zFit(f)], [H, -H, zFit(f)]]),
];
const zWall = (z: number): [Vec3, Vec3][] => [
  ...priceTicks.map((p): [Vec3, Vec3] => [[xPrice(p), -H, z], [xPrice(p), H, z]]),
  ...depthTicks.map((d): [Vec3, Vec3] => [[-H, yDepth(d), z], [H, yDepth(d), z]]),
];
const xWall = (x: number): [Vec3, Vec3][] => [
  ...fitTicks.map((f): [Vec3, Vec3] => [[x, -H, zFit(f)], [x, H, zFit(f)]]),
  ...depthTicks.map((d): [Vec3, Vec3] => [[x, yDepth(d), -H], [x, yDepth(d), H]]),
];
const walls = { zBack: zWall(-H), zFront: zWall(H), xRight: xWall(H), xLeft: xWall(-H) };

function Edges({ size, color, opacity, dashed }: { size: Vec3; color: string; opacity: number; dashed?: boolean }) {
  const obj = useMemo(() => {
    const geo = new EdgesGeometry(new BoxGeometry(...size));
    const mat = dashed
      ? new LineDashedMaterial({ color, transparent: true, opacity, dashSize: 0.28, gapSize: 0.18, depthWrite: false })
      : lineMat(color, opacity);
    const l = new LineSegments(geo, mat);
    if (dashed) l.computeLineDistances();
    return l;
  }, [size, color, opacity, dashed]);
  return <primitive object={obj} />;
}

const SLAB_COLOR: Record<Slab['lane'], string> = { unpublished: '#93a4c3', flat: '#e6c27a' };

function SlabBox({ slab }: { slab: Slab }) {
  const color = SLAB_COLOR[slab.lane];
  const grid = useMemo(() => {
    const x0 = slab.x - slab.width / 2, x1 = slab.x + slab.width / 2;
    return new LineSegments(
      segments([
        ...fitTicks.map((f): [Vec3, Vec3] => [[x0, -H, zFit(f)], [x1, -H, zFit(f)]]),
        ...fitTicks.map((f): [Vec3, Vec3] => [[slab.x, -H, zFit(f)], [slab.x, H, zFit(f)]]),
        ...depthTicks.map((d): [Vec3, Vec3] => [[slab.x, yDepth(d), -H], [slab.x, yDepth(d), H]]),
      ]),
      lineMat(color, 0.12),
    );
  }, [slab, color]);
  const size = useMemo<Vec3>(() => [slab.width, H * 2, H * 2], [slab.width]);
  return (
    <group>
      <group position={[slab.x, 0, 0]}>
        <mesh renderOrder={-1}>
          <boxGeometry args={size} />
          <meshBasicMaterial color={color} transparent opacity={0.028} depthWrite={false} />
        </mesh>
        <Edges size={size} color={color} opacity={0.5} dashed />
      </group>
      <primitive object={grid} />
    </group>
  );
}

function Stars() {
  const ref = useRef<Points>(null);
  const obj = useMemo(() => {
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const pos: number[] = [];
    for (let i = 0; i < 900; i++) {
      const r = 24 + rnd() * 60, a = rnd() * Math.PI * 2, c = rnd() * 2 - 1, s = Math.sqrt(1 - c * c);
      pos.push(r * s * Math.cos(a), r * c, r * s * Math.sin(a));
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(pos, 3));
    return new Points(g, new PointsMaterial({ color: '#9db8ee', size: 1.4, sizeAttenuation: false, transparent: true, opacity: 0.5, depthWrite: false }));
  }, []);
  const mode = useStore((s) => s.view);
  useFrame((_, dt) => {
    const m = (ref.current ?? obj).material as PointsMaterial;
    m.opacity += ((mode === '3d' ? 0.5 : 0.1) - m.opacity) * Math.min(1, dt * 3);
  });
  return <primitive ref={ref} object={obj} />;
}

export function CubeFrame() {
  const root = useRef<Group>(null);
  const slabGroup = useRef<Group>(null);
  const mode = useStore((s) => s.view);
  const fadeMat = useMemo(() => new MeshBasicMaterial({ color: '#3d6bd1', transparent: true, opacity: 0.035, depthWrite: false, side: DoubleSide }), []);
  const cube = useMemo<Vec3>(() => [H * 2, H * 2, H * 2], []);

  useFrame(({ camera }) => {
    const g = root.current;
    if (!g) return;
    // Only the walls behind the data are drawn, so grid lines never cross in front of nodes.
    const show = (name: string, on: boolean) => {
      const o = g.getObjectByName(name);
      if (o) o.visible = on;
    };
    const backZ = camera.position.z >= 0;
    const backX = camera.position.x < 0.5;
    show('zBack', mode !== 'price-fit' && mode !== 'depth-fit' && backZ);
    show('zFront', mode === '3d' && !backZ);
    show('xRight', mode !== 'price-depth' && mode !== 'price-fit' && backX && mode !== 'depth-fit');
    show('xLeft', mode === 'depth-fit' || (mode === '3d' && !backX));
    show('floor', mode === '3d' || mode === 'price-fit');
    if (slabGroup.current) slabGroup.current.visible = mode !== 'depth-fit';
  });

  return (
    <group ref={root}>
      <Stars />
      <Edges size={cube} color="#6f9be8" opacity={0.5} />
      <group name="floor">
        <Wall name="floorLines" pairs={floorPairs} />
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -H - 0.01, 0]} material={fadeMat} renderOrder={-2}>
          <planeGeometry args={[H * 2, H * 2]} />
        </mesh>
      </group>
      {(Object.keys(walls) as (keyof typeof walls)[]).map((k) => (
        <Wall key={k} name={k} pairs={walls[k]} />
      ))}
      <group ref={slabGroup}>
        {slabs.map((s) => (
          <SlabBox key={s.lane} slab={s} />
        ))}
      </group>
      {hasUnscored && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -H, UNSCORED_Z]}>
          <planeGeometry args={[H * 2, 1.2]} />
          <meshBasicMaterial color="#93a4c3" transparent opacity={0.07} depthWrite={false} />
        </mesh>
      )}
    </group>
  );
}
