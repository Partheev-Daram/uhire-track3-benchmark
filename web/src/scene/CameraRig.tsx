import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import { MathUtils, MOUSE, PerspectiveCamera, TOUCH, Vector3 } from 'three';
import type { OrbitControls as OrbitImpl } from 'three-stdlib';
import { useStore, type Phase } from '../lib/store';
import { reducedMotion } from '../lib/env';
import { ANGLES, DIVE, applyPose, easeInOut, easeSoft, fitPose, focusPose, landingPose, readPose, samplePath, type Pose, type Screen } from './camera';
import { view as shared, type Insets } from './shared';

interface Flight {
  keys: Pose[];
  start: number | null;
  duration: number;
  ease: (t: number) => number;
}

/** The guided tour keeps more context around each stop than a direct selection does. */
const reach = () => (useStore.getState().tourStep === null ? 1 : 1.3);

export function CameraRig({ insets }: { insets: Insets }) {
  const camera = useThree((s) => s.camera) as PerspectiveCamera;
  const size = useThree((s) => s.size);
  const controls = useRef<OrbitImpl>(null);
  const phase = useStore((s) => s.phase);
  const mode = useStore((s) => s.view);
  const selected = useStore((s) => s.selected);
  const recenter = useStore((s) => s.recenter);
  const arrived = useStore((s) => s.arrived);

  const target = useRef(new Vector3());
  const flight = useRef<Flight | null>(null);
  const prev = useRef<{ phase: Phase; key: string } | null>(null);
  const screen: Screen = { width: size.width, height: size.height, insets };
  const screenRef = useRef(screen);
  screenRef.current = screen;

  useEffect(() => {
    const sc = screenRef.current;
    const key = `${mode}|${selected}|${recenter}`;
    const before = prev.current;
    const first = !before;
    const still = reducedMotion();
    if (controls.current) target.current.copy(controls.current.target);

    if (first) {
      Object.assign(shared.insets, sc.insets);
      const p = phase === 'landing' ? landingPose(sc) : fitPose(mode, sc);
      target.current.copy(p.target);
      applyPose(camera, p);
      camera.updateProjectionMatrix();
      prev.current = { phase, key };
      return;
    }
    const current = readPose(camera, target.current);
    const phaseChanged = before.phase !== phase;
    const intentChanged = before.key !== key;
    prev.current = { phase, key };
    // 'entering' -> 'explore' is the end of a flight, not a new one.
    if (phaseChanged && !intentChanged && (phase === 'explore' || (phase === 'landing' && before.phase === 'leaving'))) return;

    let keys: Pose[];
    let duration = 1.15;
    let ease = easeInOut;
    if (phase === 'entering') {
      keys = [current, DIVE, fitPose('3d', sc)];
      duration = 3.8;
      ease = easeSoft;
    } else if (phase === 'leaving') {
      keys = [current, DIVE, landingPose(sc)];
      duration = 3;
      ease = easeSoft;
    } else if (phase === 'landing') {
      keys = [current, landingPose(sc)];
      duration = 0.5;
    } else if (intentChanged || phaseChanged) {
      keys = [current, selected ? focusPose(selected, mode, sc, current, reach()) : fitPose(mode, sc)];
      duration = mode === '3d' ? 1.25 : 1.4;
    } else {
      // Only the free screen area changed (panel, drawer, resize): reframe, keeping the user's angle.
      const next = selected ? focusPose(selected, mode, sc, current, reach()) : fitPose(mode, sc, mode === '3d' ? current.theta : undefined, mode === '3d' ? current.phi : undefined);
      keys = [current, next];
      duration = 0.7;
    }
    flight.current = { keys, start: null, duration: still ? 0 : duration, ease };
    shared.flying = true;
  }, [phase, mode, selected, recenter, size.width, size.height, insets.l, insets.r, insets.t, insets.b, camera]);

  useFrame((state, delta) => {
    const f = flight.current;
    const sc = screenRef.current;
    const still = reducedMotion();
    const k = still ? 1 : 1 - Math.exp(-delta * 5);
    const ins = shared.insets;
    (['l', 'r', 't', 'b'] as const).forEach((s) => (ins[s] = MathUtils.lerp(ins[s], sc.insets[s], k)));

    if (f) {
      f.start ??= state.clock.elapsedTime;
      const t = f.duration === 0 ? 1 : Math.min(1, (state.clock.elapsedTime - f.start) / f.duration);
      const pose = samplePath(f.keys, f.ease(t));
      target.current.copy(pose.target);
      applyPose(camera, pose);
      if (controls.current) {
        controls.current.target.copy(pose.target);
        controls.current.enabled = false;
      }
      if (t >= 1) {
        flight.current = null;
        shared.flying = false;
        arrived();
      }
    } else if (useStore.getState().phase === 'landing') {
      const time = state.clock.elapsedTime;
      const sway = still ? 0 : Math.sin(time * 0.16) * 0.26 + state.pointer.x * 0.07;
      const pose = landingPose(sc, sway);
      if (!still) pose.phi += Math.sin(time * 0.23) * 0.05 - state.pointer.y * 0.04;
      const now = readPose(camera, target.current);
      const a = still ? 1 : 1 - Math.exp(-delta * 3);
      now.target.lerp(pose.target, a);
      now.theta = MathUtils.lerp(now.theta, pose.theta, a);
      now.phi = MathUtils.lerp(now.phi, pose.phi, a);
      now.h = MathUtils.lerp(now.h, pose.h, a);
      now.fov = pose.fov;
      target.current.copy(now.target);
      applyPose(camera, now);
      if (controls.current) controls.current.enabled = false;
    } else if (controls.current && !controls.current.enabled) {
      controls.current.target.copy(target.current);
      controls.current.enabled = true;
      controls.current.update();
    } else if (controls.current) {
      target.current.copy(controls.current.target);
    }

    const dist = camera.position.distanceTo(target.current);
    shared.halfHeight = dist * Math.tan(MathUtils.degToRad(camera.fov) / 2);
    // Shift the optical centre into the area not covered by panels.
    camera.setViewOffset(sc.width, sc.height, -(ins.l - ins.r) / 2, -(ins.t - ins.b) / 2, sc.width, sc.height);
    camera.updateMatrixWorld();
  }, -0.5);

  const flat = mode !== '3d';
  return (
    <OrbitControls
      ref={controls}
      makeDefault
      enabled={false}
      enableDamping
      dampingFactor={0.09}
      enableRotate={!flat}
      screenSpacePanning
      minDistance={2}
      maxDistance={ANGLES[mode].fov < 10 ? 900 : 140}
      zoomSpeed={0.8}
      mouseButtons={{ LEFT: flat ? MOUSE.PAN : MOUSE.ROTATE, MIDDLE: MOUSE.DOLLY, RIGHT: MOUSE.PAN }}
      touches={{ ONE: flat ? TOUCH.PAN : TOUCH.ROTATE, TWO: TOUCH.DOLLY_PAN }}
    />
  );
}
