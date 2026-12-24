import * as THREE from 'three';
import { STOP_IDS, type StopId } from '@/content/stops';
import { TAU, vec } from './math';

/** Planet radius. */
export const R = 21.5;
/** West is to the left, so the rider travels right to left. */
export const WEST = -1;

/**
 * The road is divided into equal stretches, one per place. The Chicago skyline and the Loyola campus are
 * two stretches of the same stop.
 */
export const STRETCHES: readonly StopId[] = STOP_IDS.flatMap((id) => (id === 'loyola' ? [id, id] : [id]));
export const N = STRETCHES.length;
/** Length of the whole road, and of one stretch. */
export const ARC = TAU * R;
export const GAP = ARC / N;
export const LAST = N - 1;

/** Landmarks sit a little ahead of the rider at each stop. */
export const SHIFT = 2.3;
export const RIVER = SHIFT + 4.7;

/** Where along the road the rider rests for each stop, in stretches. A two-stretch stop rests in between. */
export const SPOTS: readonly number[] = STOP_IDS.map(
  (id) => (STRETCHES.indexOf(id) + STRETCHES.lastIndexOf(id)) / 2,
);

export const stopAtStretch = (stretch: number) => STOP_IDS.indexOf(STRETCHES[((stretch % N) + N) % N]!);

/** Distance from the road's start, folded so that it is measured the short way round. */
export const wrapU = (u: number) => {
  u = ((u % ARC) + ARC) % ARC;
  return u > ARC / 2 ? u - ARC : u;
};

/** The direction from the planet's center at angle a along the road and angle t to the side of it. */
export const direction = (a: number, t: number) =>
  vec(Math.cos(t) * Math.sin(a) * WEST, Math.cos(t) * Math.cos(a), Math.sin(t));

/** The other way round: the angle along the road and to the side of it, for a direction. */
export const anglesOf = (d: THREE.Vector3): [a: number, t: number] => [
  Math.atan2(d.x * WEST, d.y),
  Math.asin(Math.max(-1, Math.min(1, d.z))),
];

/** Places on the far side of the land, which the ride never reaches. Each one stands on level ground. */
export const FAR = {
  records: { u: 0, v: (-Math.PI / 2) * R, size: 8.6 },
  golf: { u: 0.11 * ARC, v: -20.4, size: 7.6 },
  velodrome: { u: 0.37 * ARC, v: -20.4, size: 6 },
  kitchen: { u: 0.63 * ARC, v: -20.4, size: 5.4 },
  camp: { u: 0.86 * ARC, v: -20.4, size: 5.4 },
} as const;
export const FAR_LEVEL = 0.3;
/** The sea. */
export const WATER_LEVEL = -0.28;

const zAxis = vec(0, 0, 1);
const xAxis = vec(1, 0, 0);
const side = new THREE.Quaternion();

/** Stands an object on the planet. u runs west along the road, v is the distance from it toward the viewer. */
export function place<T extends THREE.Object3D>(o: T, u: number, v: number, h = 0): T {
  const a = u / R;
  const t = v / R;
  o.position.copy(direction(a, t)).multiplyScalar(R + h);
  o.quaternion.setFromAxisAngle(zAxis, -a * WEST).multiply(side.setFromAxisAngle(xAxis, t));
  return o;
}
