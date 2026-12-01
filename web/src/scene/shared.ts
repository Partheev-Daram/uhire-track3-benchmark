/** Per-frame data shared between the 3D scene and the DOM label layer (no React re-renders). */
import { Vector3 } from 'three';
import { players, UHIRE_ID } from '../lib/data';
import { anchors, uhireY, uhireZ } from '../lib/layout';

export interface Insets {
  l: number;
  r: number;
  t: number;
  b: number;
}

export const positions = new Map<string, Vector3>([
  ...players.map((p) => [p.id, new Vector3(...anchors.get(p.id)!)] as const),
  [UHIRE_ID, new Vector3(0, uhireY, uhireZ)] as const,
]);

export const els = {
  nodes: new Map<string, HTMLElement>(),
  fixed: new Map<string, HTMLElement>(),
  leaders: new Map<string, SVGLineElement>(),
  tooltip: null as HTMLElement | null,
};

export const view = {
  /** Currently animated overlay insets in px. */
  insets: { l: 0, r: 0, t: 0, b: 0 } as Insets,
  flying: false,
  /** Half of the visible world height at the camera target. */
  halfHeight: 8,
};
