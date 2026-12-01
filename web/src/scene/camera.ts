/** Camera poses. `h` is the half-height of the world visible at the target, so zoom is independent of fov. */
import { MathUtils, Vector3, type PerspectiveCamera } from 'three';
import { UHIRE_ID } from '../lib/data';
import { CONTENT_MAX_X, HALF, UNSCORED_Z, hasUnscored, slabs, type ViewMode } from '../lib/layout';
import { positions, type Insets } from './shared';

export interface Pose {
  target: Vector3;
  theta: number;
  phi: number;
  h: number;
  fov: number;
}

/** Flat views use a very long lens, which reads as orthographic while still animating continuously. */
export const ANGLES: Record<ViewMode, { theta: number; phi: number; fov: number }> = {
  '3d': { theta: -0.5, phi: 1.2, fov: 30 },
  'price-depth': { theta: 0, phi: Math.PI / 2, fov: 3.5 },
  'price-fit': { theta: 0, phi: 0.0001, fov: 3.5 },
  'depth-fit': { theta: Math.PI / 2, phi: Math.PI / 2, fov: 3.5 },
};

export interface Screen {
  width: number;
  height: number;
  insets: Insets;
}

const freeArea = ({ width, height, insets }: Screen) => ({
  w: Math.max(200, width - insets.l - insets.r),
  h: Math.max(200, height - insets.t - insets.b),
});

function basis(theta: number, phi: number) {
  const forward = new Vector3(-Math.sin(phi) * Math.sin(theta), -Math.cos(phi), -Math.sin(phi) * Math.cos(theta));
  const right = new Vector3(Math.cos(theta), 0, -Math.sin(theta));
  const up = new Vector3().crossVectors(right, forward);
  return { forward, right, up };
}

/** Frames the whole benchmark (cube, side slabs, label margins) inside the unobstructed screen area. */
export function fitPose(mode: ViewMode, screen: Screen, theta = ANGLES[mode].theta, phi = ANGLES[mode].phi): Pose {
  const fov = ANGLES[mode].fov;
  const flatSide = mode === 'depth-fit';
  const maxX = flatSide || !slabs.length ? HALF : CONTENT_MAX_X;
  const min = new Vector3(-HALF, -HALF, -HALF);
  const max = new Vector3(maxX, HALF + (mode === 'price-fit' ? 0 : 0.7), hasUnscored ? UNSCORED_Z : HALF);
  const center = min.clone().add(max).multiplyScalar(0.5);
  const { right, up, forward } = basis(theta, phi);
  let r0 = Infinity, r1 = -Infinity, u0 = Infinity, u1 = -Infinity;
  const tan = Math.tan(MathUtils.degToRad(fov) / 2);
  const corners: Vector3[] = [];
  for (let i = 0; i < 8; i++) corners.push(new Vector3(i & 1 ? max.x : min.x, i & 2 ? max.y : min.y, i & 4 ? max.z : min.z));
  const free = freeArea(screen);
  // Two passes: estimate the distance, then correct for perspective enlargement of near corners.
  let h = 8;
  for (let pass = 0; pass < 3; pass++) {
    const dist = h / tan;
    r0 = u0 = Infinity;
    r1 = u1 = -Infinity;
    for (const c of corners) {
      const d = c.clone().sub(center);
      const k = dist / Math.max(dist * 0.4, dist + d.dot(forward));
      r0 = Math.min(r0, d.dot(right) * k);
      r1 = Math.max(r1, d.dot(right) * k);
      u0 = Math.min(u0, d.dot(up) * k);
      u1 = Math.max(u1, d.dot(up) * k);
    }
    // Pixel margins keep tick labels and axis titles on screen.
    const marginX = free.w < 600 ? 80 : 190;
    const marginY = 110;
    const worldPerPx = Math.max((r1 - r0) / Math.max(120, free.w - marginX), (u1 - u0) / Math.max(120, free.h - marginY));
    h = (worldPerPx * screen.height) / 2;
  }
  const target = center.addScaledVector(right, (r0 + r1) / 2).addScaledVector(up, (u0 + u1) / 2);
  return { target, theta, phi, h, fov };
}

export function focusPose(id: string, mode: ViewMode, screen: Screen, current: Pose, reach = 1): Pose {
  const { fov } = ANGLES[mode];
  const free = freeArea(screen);
  const zoom = Math.max(1, (screen.height / free.h) * Math.max(1, free.h / free.w));
  if (id === UHIRE_ID) {
    if (mode !== '3d') return fitPose(mode, screen);
    const wide = fitPose(mode, screen, -0.28, 1.28);
    return wide;
  }
  const target = positions.get(id)?.clone() ?? new Vector3();
  const theta = mode === '3d' ? MathUtils.clamp(current.theta, -1.1, 0.5) : ANGLES[mode].theta;
  const phi = mode === '3d' ? MathUtils.clamp(current.phi, 0.95, 1.4) : ANGLES[mode].phi;
  return { target, theta, phi, fov, h: 4.3 * zoom * reach };
}

export function landingPose(screen: Screen, sway = 0): Pose {
  const base = fitPose('3d', screen, -0.6 + sway, 1.16);
  return { ...base, h: base.h * 0.98, fov: 36 };
}

/** The mid-point of the enter/exit shot: a wide lens physically inside the cube. */
export const DIVE: Pose = { target: new Vector3(0.4, -0.3, -0.6), theta: -0.2, phi: 1.43, h: 2.5, fov: 70 };

export function readPose(camera: PerspectiveCamera, target: Vector3): Pose {
  const o = camera.position.clone().sub(target);
  const dist = o.length() || 1;
  return {
    target: target.clone(),
    theta: Math.atan2(o.x, o.z),
    phi: Math.acos(MathUtils.clamp(o.y / dist, -1, 1)),
    h: dist * Math.tan(MathUtils.degToRad(camera.fov) / 2),
    fov: camera.fov,
  };
}

export function applyPose(camera: PerspectiveCamera, p: Pose) {
  const dist = p.h / Math.tan(MathUtils.degToRad(p.fov) / 2);
  const phi = Math.max(0.0001, p.phi);
  camera.position.set(
    p.target.x + dist * Math.sin(phi) * Math.sin(p.theta),
    p.target.y + dist * Math.cos(phi),
    p.target.z + dist * Math.sin(phi) * Math.cos(p.theta),
  );
  camera.fov = p.fov;
  camera.lookAt(p.target);
}

const vec = (p: Pose) => [p.target.x, p.target.y, p.target.z, p.theta, p.phi, Math.log(p.h), p.fov];
const unvec = (v: number[]): Pose => ({ target: new Vector3(v[0], v[1], v[2]), theta: v[3], phi: v[4], h: Math.exp(v[5]), fov: v[6] });

/** Catmull-Rom through all keys, so a multi-point flight never stops or kinks in the middle. */
export function samplePath(keys: Pose[], u: number): Pose {
  const pts = keys.map(vec);
  for (let i = 1; i < pts.length; i++) {
    // Always turn the short way round.
    const d = pts[i][3] - pts[i - 1][3];
    pts[i][3] -= Math.round(d / (Math.PI * 2)) * Math.PI * 2;
  }
  const n = pts.length - 1;
  const s = MathUtils.clamp(u, 0, 1) * n;
  const i = Math.min(n - 1, Math.floor(s));
  const t = s - i;
  if (n === 1) return unvec(pts[0].map((a, k) => a + (pts[1][k] - a) * t));
  const tangent = (j: number, k: number) => (j <= 0 || j >= n ? 0 : (pts[j + 1][k] - pts[j - 1][k]) / 2);
  const t2 = t * t, t3 = t2 * t;
  return unvec(
    pts[i].map((a, k) => {
      const b = pts[i + 1][k];
      // End tangents follow the segment direction; the global easing handles start and stop.
      const m0 = i === 0 ? (b - a) * 0.8 : tangent(i, k);
      const m1 = i + 1 === n ? (b - a) * 0.4 : tangent(i + 1, k);
      return (2 * t3 - 3 * t2 + 1) * a + (t3 - 2 * t2 + t) * m0 + (-2 * t3 + 3 * t2) * b + (t3 - t2) * m1;
    }),
  );
}

export const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
export const easeSoft = (t: number) => -(Math.cos(Math.PI * t) - 1) / 2;
