import * as THREE from 'three';
import { Kit, cap, dome, rb, sph, tor } from '../kit';
import { TAU } from '../math';

const TIRE = '#2a2f47';

/** Someone on a road bike, bent over the handlebars and facing right. */
export function cyclist(jersey: string, helmet: string, skin = '#efb68d') {
  const k = new Kit();
  for (const x of [-0.5, 0.5]) k.add(tor(0.33, 0.05, TAU, 20), TIRE, [x, 0.36, 0]);
  k.rod([-0.5, 0.36, 0], [-0.05, 0.36, 0], 0.035, helmet, 6)
    .rod([-0.05, 0.36, 0], [-0.2, 0.9, 0], 0.04, helmet, 6)
    .rod([-0.05, 0.36, 0], [0.36, 0.85, 0], 0.04, helmet, 6)
    .rod([-0.18, 0.8, 0], [0.36, 0.85, 0], 0.035, helmet, 6)
    .rod([0.36, 0.95, 0], [0.5, 0.36, 0], 0.035, helmet, 6)
    .add(rb(0.12, 0.06, 0.42, 0.02), TIRE, [0.44, 0.98, 0])
    .add(cap(0.17, 0.45), jersey, [0, 1.22, 0], [0, 0, -1.05])
    .add(sph(0.18), skin, [0.4, 1.5, 0])
    .add(dome(0.21), helmet, [0.4, 1.53, 0], [0, 0, -0.25], [1.2, 1, 1]);
  for (const z of [-0.15, 0.15]) k.rod([0.2, 1.3, z], [0.44, 1.02, z], 0.045, skin, 6);
  const legs = [-1, 1].map((side) => {
    const leg = new Kit()
      .rod([-0.18, 0.98, side * 0.1], [0.12, 0.7, side * 0.12], 0.07, TIRE, 8)
      .rod([0.12, 0.7, side * 0.12], [-0.02, 0.3, side * 0.12], 0.05, skin, 8)
      .add(rb(0.2, 0.08, 0.1, 0.03), '#ffffff', [0.02, 0.26, side * 0.12])
      .mesh();
    return leg;
  });
  const object = new THREE.Group().add(k.mesh(), ...legs);
  /** The feet take turns going up and down. */
  const pedal = (angle: number) =>
    legs.forEach((leg, i) => {
      const a = angle + i * Math.PI;
      leg.position.set(Math.cos(a) * 0.07, Math.sin(a) * 0.07 + 0.05, 0);
    });
  pedal(0.6);
  return { object, pedal };
}
