import { useMemo, useRef } from 'react';
import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import { AdditiveBlending, BufferAttribute, BufferGeometry, CanvasTexture, Color, DoubleSide, DynamicDrawUsage, Group, LineBasicMaterial, LineSegments, MathUtils, Mesh, MeshBasicMaterial, PerspectiveCamera, SpriteMaterial, Vector3 } from 'three';
import { players, tierColor, UHIRE_COLOR, UHIRE_ID, type Player } from '../lib/data';
import { HALF, PRICE_MAX, anchors, slotsByView, uhireY, uhireZ, xPrice, type Slot } from '../lib/layout';
import { matchingIds } from '../lib/filters';
import { useStore } from '../lib/store';
import { reducedMotion } from '../lib/env';
import { positions, view as shared } from './shared';

function glowTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, 'rgba(255,255,255,0.9)');
  grad.addColorStop(0.28, 'rgba(255,255,255,0.28)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  return new CanvasTexture(c);
}

const camRight = new Vector3();
const camUp = new Vector3();
const camFwd = new Vector3();
const goal = new Vector3();
const tmp = new Vector3();

/** Fans clustered nodes out in the screen plane around their shared point. */
function slotGoal(slot: Slot, camera: PerspectiveCamera, viewportHeight: number, out: Vector3) {
  out.set(...slot.center);
  const depth = tmp.copy(out).sub(camera.position).dot(camFwd);
  const worldPerPx = (2 * Math.max(1, depth) * Math.tan(MathUtils.degToRad(camera.fov) / 2)) / viewportHeight;
  const radius = MathUtils.clamp((13 + 4.4 * slot.size) * worldPerPx, 0.3, 1.35);
  const angle = Math.PI / 2 + (slot.index / slot.size) * Math.PI * 2;
  return out.addScaledVector(camRight, Math.cos(angle) * radius).addScaledVector(camUp, Math.sin(angle) * radius);
}

function pointerHandlers(id: string) {
  return {
    onPointerOver: (e: ThreeEvent<PointerEvent>) => {
      if (useStore.getState().phase !== 'explore') return;
      e.stopPropagation();
      useStore.getState().hover(id);
      document.body.style.cursor = 'pointer';
    },
    onPointerOut: () => {
      if (useStore.getState().hovered === id) useStore.getState().hover(null);
      document.body.style.cursor = '';
    },
    onClick: (e: ThreeEvent<MouseEvent>) => {
      // A drag that ends on a node is an orbit, not a selection.
      if (useStore.getState().phase !== 'explore' || e.delta > 5) return;
      e.stopPropagation();
      useStore.getState().select(id);
    },
  };
}

function PlayerNode({ player, glow }: { player: Player; glow: CanvasTexture }) {
  const group = useRef<Group>(null);
  const ring = useRef<Mesh>(null);
  const camera = useThree((s) => s.camera);
  const mats = useMemo(() => {
    const base = new Color(tierColor(player.tier));
    return {
      base,
      core: new MeshBasicMaterial({ color: base.clone(), toneMapped: false, transparent: true }),
      halo: new SpriteMaterial({ map: glow, color: base, transparent: true, depthWrite: false, blending: AdditiveBlending, opacity: 0.55 }),
      ring: new MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, depthWrite: false, side: DoubleSide }),
    };
  }, [player.tier, glow]);
  const anim = useRef({ scale: 1, light: 1 });

  useFrame(({ clock }, dt) => {
    const g = group.current;
    if (!g) return;
    const s = useStore.getState();
    const on = matchingIds_(s.filters).has(player.id);
    const active = s.selected === player.id || s.hovered === player.id;
    const others = s.selected !== null && s.selected !== UHIRE_ID && s.selected !== player.id;
    const k = reducedMotion() ? 1 : 1 - Math.exp(-dt * 8);
    anim.current.scale += ((on ? (active ? 1.35 : 1) : 0.42) - anim.current.scale) * k;
    anim.current.light += ((on ? (active ? 2.4 : others ? 1.05 : 1.65) : 0.22) - anim.current.light) * k;
    g.position.copy(positions.get(player.id)!);
    g.scale.setScalar(anim.current.scale * MathUtils.clamp(shared.halfHeight / 8.5, 0.42, 1.25));
    mats.core.color.copy(mats.base).multiplyScalar(anim.current.light);
    mats.core.opacity = on ? 1 : 0.5;
    mats.halo.opacity = on ? (active ? 0.95 : 0.5) : 0.06;
    const r = ring.current!;
    r.quaternion.copy(camera.quaternion);
    mats.ring.opacity += ((active ? 0.85 : 0) - mats.ring.opacity) * k;
    r.scale.setScalar(1 + (reducedMotion() ? 0 : Math.sin(clock.elapsedTime * 3.2) * 0.06));
  });

  return (
    <group ref={group}>
      <mesh material={mats.core}>
        {player.lane === 'priced' ? <sphereGeometry args={[0.17, 24, 24]} /> : player.lane === 'flat' ? <boxGeometry args={[0.28, 0.28, 0.28]} /> : <icosahedronGeometry args={[0.19, 0]} />}
      </mesh>
      <sprite material={mats.halo} scale={1.15} />
      <mesh ref={ring} material={mats.ring}>
        <ringGeometry args={[0.29, 0.32, 48]} />
      </mesh>
      <mesh {...pointerHandlers(player.id)}>
        <sphereGeometry args={[0.32, 8, 8]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
    </group>
  );
}

// Filtering is evaluated once per filter object rather than once per node per frame.
let cacheKey: unknown;
let cacheValue = new Set<string>();
function matchingIds_(filters: Parameters<typeof matchingIds>[0]) {
  if (filters !== cacheKey) {
    cacheKey = filters;
    cacheValue = matchingIds(filters);
  }
  return cacheValue;
}

/** Moves every node toward its slot for the active view. Runs before anything that reads positions. */
function Positioner() {
  const height = useThree((s) => s.size.height);
  useFrame(({ camera }, dt) => {
    const mode = useStore.getState().view;
    camRight.setFromMatrixColumn(camera.matrixWorld, 0);
    camUp.setFromMatrixColumn(camera.matrixWorld, 1);
    camera.getWorldDirection(camFwd);
    const k = reducedMotion() ? 1 : 1 - Math.exp(-dt * 7);
    for (const [id, pos] of positions) {
      const slot = slotsByView[mode].get(id);
      if (id === UHIRE_ID) {
        if (!slot) goal.set(-HALF, uhireY, uhireZ);
        else if (slot.index < 0) goal.set(HALF, uhireY, uhireZ);
        else slotGoal(slot, camera as PerspectiveCamera, height, goal);
      } else if (!slot || slot.index < 0) goal.set(...anchors.get(id)!);
      else slotGoal(slot, camera as PerspectiveCamera, height, goal);
      pos.lerp(goal, k);
    }
  }, -0.4);
  return null;
}

/** Leader lines, drop lines, hover cross-hairs and published price ranges, rebuilt each frame. */
function Connectors() {
  const MAX = 600;
  const obj = useMemo(() => {
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(MAX * 6), 3).setUsage(DynamicDrawUsage));
    g.setAttribute('color', new BufferAttribute(new Float32Array(MAX * 6), 3).setUsage(DynamicDrawUsage));
    const l = new LineSegments(g, new LineBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, blending: AdditiveBlending }));
    l.frustumCulled = false;
    return l;
  }, []);
  const colors = useMemo(() => new Map(players.map((p) => [p.id, new Color(tierColor(p.tier))])), []);
  const white = useMemo(() => new Color('#dce8ff'), []);
  const pink = useMemo(() => new Color(UHIRE_COLOR), []);
  const ref = useRef<LineSegments>(null);

  useFrame(({ camera }) => {
    const geo = (ref.current ?? obj).geometry;
    const pos = geo.getAttribute('position') as BufferAttribute;
    const col = geo.getAttribute('color') as BufferAttribute;
    let n = 0;
    const line = (ax: number, ay: number, az: number, bx: number, by: number, bz: number, c: Color, a: number) => {
      if (n >= MAX) return;
      pos.setXYZ(n * 2, ax, ay, az);
      pos.setXYZ(n * 2 + 1, bx, by, bz);
      col.setXYZ(n * 2, c.r * a, c.g * a, c.b * a);
      col.setXYZ(n * 2 + 1, c.r * a, c.g * a, c.b * a);
      n++;
    };
    const s = useStore.getState();
    const on = matchingIds_(s.filters);
    const mode = s.view;
    const farZ = camera.position.z >= 0 ? -HALF : HALF;
    const farX = camera.position.x < 0.5 ? HALF : -HALF;
    const edgeZ = -farZ;
    const edgeX = -farX;
    for (const p of players) {
      const [x, y, z] = anchors.get(p.id)!;
      const c = colors.get(p.id)!;
      const d = positions.get(p.id)!;
      const match = on.has(p.id);
      const active = s.selected === p.id || s.hovered === p.id;
      if (Math.abs(d.x - x) + Math.abs(d.y - y) + Math.abs(d.z - z) > 0.06) line(d.x, d.y, d.z, x, y, z, white, match ? (active ? 0.95 : 0.5) : 0.1);
      if (mode === '3d' && match) line(x, y, z, x, -HALF, z, c, active ? 0.95 : 0.24);
      if (p.lane === 'priced' && p.range && mode !== 'depth-fit') {
        const lo = xPrice(p.range[0]);
        const hi = xPrice(p.range[1] ?? PRICE_MAX);
        const a = !match ? 0.07 : active ? 1 : 0.4;
        // Three offset strands make the range bar visible at any zoom.
        for (const dy of [-0.025, 0, 0.025]) line(lo, y + dy, z, hi, y + dy, z, c, a);
        const cap = 0.14;
        line(lo, y - cap, z, lo, y + cap, z, c, a);
        if (p.range[1] !== null) line(hi, y - cap, z, hi, y + cap, z, c, a);
        else {
          line(hi - 0.25, y + cap, z, hi, y, z, c, a);
          line(hi - 0.25, y - cap, z, hi, y, z, c, a);
        }
      }
      if (active) {
        // Cross-hairs that run from the true point out to the labelled axes.
        if (p.lane === 'priced') {
          if (mode === '3d') {
            line(x, -HALF, z, x, -HALF, edgeZ, white, 0.75);
            line(x, -HALF, z, edgeX, -HALF, z, white, 0.75);
            line(x, y, z, x, y, farZ, c, 0.6);
            line(x, y, z, farX, y, z, c, 0.6);
            line(x, y, farZ, edgeX, y, farZ, c, 0.35);
          } else if (mode === 'price-depth') {
            line(x, y, z, x, -HALF, z, white, 0.7);
            line(x, y, z, -HALF, y, z, white, 0.7);
          } else if (mode === 'price-fit') {
            line(x, y, z, x, y, HALF, white, 0.7);
            line(x, y, z, -HALF, y, z, white, 0.7);
          }
        } else if (mode === '3d') line(x, -HALF, z, HALF, -HALF, z, white, 0.3);
        if (mode === 'depth-fit') {
          line(x, y, z, x, -HALF, z, white, 0.7);
          line(x, y, z, x, y, HALF, white, 0.7);
        }
      }
    }
    if (mode === '3d') {
      const active = s.selected === UHIRE_ID || s.hovered === UHIRE_ID;
      for (const x of [-HALF, HALF]) line(x, uhireY, uhireZ, x, -HALF, uhireZ, pink, active ? 0.9 : 0.35);
      line(-HALF, -HALF, uhireZ, HALF, -HALF, uhireZ, pink, active ? 0.7 : 0.25);
    }
    if (mode === 'depth-fit') {
      const d = positions.get(UHIRE_ID)!;
      if (Math.hypot(d.y - uhireY, d.z - uhireZ) > 0.06) line(d.x, d.y, d.z, HALF, uhireY, uhireZ, white, 0.5);
    }
    geo.setDrawRange(0, n * 2);
    pos.needsUpdate = true;
    col.needsUpdate = true;
  });
  return <primitive ref={ref} object={obj} />;
}

/** The true data point: a small marker shown whenever a node has been fanned away from it. */
function TruePoint({ id }: { id: string }) {
  const ref = useRef<Mesh>(null);
  const a = anchors.get(id)!;
  useFrame(() => {
    const m = ref.current!;
    m.visible = positions.get(id)!.distanceTo(tmp.set(...a)) > 0.08;
    m.scale.setScalar(MathUtils.clamp(shared.halfHeight / 8.5, 0.42, 1.2));
  });
  return (
    <mesh ref={ref} position={a}>
      <sphereGeometry args={[0.055, 10, 10]} />
      <meshBasicMaterial color="#ffffff" />
    </mesh>
  );
}

/** Soft footprints on the floor and the two far walls, so depth reads without rotating. */
function Shadows({ player }: { player: Player }) {
  const floor = useRef<Mesh>(null);
  const back = useRef<Mesh>(null);
  const side = useRef<Mesh>(null);
  const [x, y, z] = anchors.get(player.id)!;
  const color = tierColor(player.tier);
  useFrame(({ camera }) => {
    const s = useStore.getState();
    const on = matchingIds_(s.filters).has(player.id);
    const active = s.selected === player.id || s.hovered === player.id;
    const is3d = s.view === '3d';
    const set = (m: Mesh | null, visible: boolean, opacity: number, activeOpacity: number) => {
      if (!m) return;
      m.visible = visible;
      (m.material as MeshBasicMaterial).opacity = on ? (active ? activeOpacity : opacity) : 0.04;
    };
    set(floor.current, is3d, 0.34, 0.9);
    set(back.current, is3d && player.lane === 'priced', 0.2, 0.75);
    set(side.current, is3d && player.lane === 'priced', 0.2, 0.75);
    if (back.current) back.current.position.z = camera.position.z >= 0 ? -HALF : HALF;
    if (side.current) side.current.position.x = camera.position.x < 0.5 ? HALF : -HALF;
  });
  const mat = <meshBasicMaterial color={color} transparent depthWrite={false} side={DoubleSide} blending={AdditiveBlending} />;
  return (
    <>
      <mesh ref={floor} position={[x, -HALF + 0.015, z]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.2, 24]} />
        {mat}
      </mesh>
      <mesh ref={back} position={[x, y, -HALF]}>
        <ringGeometry args={[0.09, 0.125, 24]} />
        {mat}
      </mesh>
      <mesh ref={side} position={[HALF, y, z]} rotation={[0, Math.PI / 2, 0]}>
        <ringGeometry args={[0.09, 0.125, 24]} />
        {mat}
      </mesh>
    </>
  );
}

/** Uhire has no price, so it is a translucent beam across the whole price axis, never a point on it. */
function UhireBeam({ glow }: { glow: CanvasTexture }) {
  const beam = useRef<Mesh>(null);
  const shell = useRef<Mesh>(null);
  const gem = useRef<Group>(null);
  useFrame(({ clock }) => {
    const s = useStore.getState();
    const active = s.selected === UHIRE_ID || s.hovered === UHIRE_ID;
    const pulse = reducedMotion() ? 0.5 : (Math.sin(clock.elapsedTime * 1.8) + 1) / 2;
    const along = s.view !== 'depth-fit';
    beam.current!.visible = shell.current!.visible = along;
    (beam.current!.material as MeshBasicMaterial).opacity = active ? 0.95 : 0.6 + pulse * 0.2;
    (shell.current!.material as MeshBasicMaterial).opacity = (active ? 0.2 : 0.09) + pulse * 0.04;
    const g = gem.current!;
    g.visible = !along;
    g.position.copy(positions.get(UHIRE_ID)!);
    g.scale.setScalar((active ? 1.3 : 1) * MathUtils.clamp(shared.halfHeight / 8.5, 0.42, 1.25));
  });
  const color = useMemo(() => new Color(UHIRE_COLOR).multiplyScalar(1.7), []);
  return (
    <>
      <group position={[0, uhireY, uhireZ]} rotation={[0, 0, Math.PI / 2]}>
        <mesh ref={beam}>
          <cylinderGeometry args={[0.055, 0.055, HALF * 2, 16]} />
          <meshBasicMaterial color={color} toneMapped={false} transparent />
        </mesh>
        <mesh ref={shell} {...pointerHandlers(UHIRE_ID)}>
          <cylinderGeometry args={[0.24, 0.24, HALF * 2, 20, 1, true]} />
          <meshBasicMaterial color={UHIRE_COLOR} transparent depthWrite={false} blending={AdditiveBlending} />
        </mesh>
      </group>
      <group ref={gem}>
        <mesh {...pointerHandlers(UHIRE_ID)}>
          <octahedronGeometry args={[0.29, 0]} />
          <meshBasicMaterial color={color} toneMapped={false} />
        </mesh>
        <sprite scale={1.5}>
          <spriteMaterial map={glow} color={UHIRE_COLOR} transparent depthWrite={false} blending={AdditiveBlending} opacity={0.7} />
        </sprite>
      </group>
    </>
  );
}

export function Nodes() {
  const glow = useMemo(glowTexture, []);
  return (
    <>
      <Positioner />
      <UhireBeam glow={glow} />
      <Connectors />
      {players.map((p) => (
        <group key={p.id}>
          <Shadows player={p} />
          <TruePoint id={p.id} />
          <PlayerNode player={p} glow={glow} />
        </group>
      ))}
    </>
  );
}

