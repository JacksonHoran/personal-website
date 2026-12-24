import * as THREE from 'three';
import { Kit, WHITE, cyl, lit, plane, rb, tor, windowPaint } from '../kit';
import { TAU } from '../math';
import { board } from '../signs';
import type { Spot } from '../stage';

/** The balloon, the crane and a city being built. */
export function buildNext(spot: Spot) {
  const { stage } = spot;
  spot.keep(-5, 5, -6.6, -1);
  {
    const b = new THREE.Group(),
      k = new Kit(),
      C = ['#e8372c', '#ffd23f', '#ff8a3d', WHITE];
    for (let i = 0; i < 16; i++)
      k.add(
        new THREE.SphereGeometry(1.35, 4, 22, (i / 16) * TAU, TAU / 16, 0, 2.5),
        lit(C[i % 4]!, ['#c9452f', '#f0b545', '#e27f38', '#f3dba6'][i % 4]),
        [0, 3.5, 0],
        [0, 0, 0],
        [1, 1.16, 1],
      );
    k.add(cyl(0.82, 0.5, 0.5, 24), '#e8372c', [0, 1.98, 0])
      .add(cyl(0.34, 0.28, 0.42, 18), '#c98d5a', [0, 0.92, 0])
      .add(tor(0.34, 0.04), '#8a5636', [0, 1.13, 0], [Math.PI / 2, 0, 0]);
    for (let i = 0; i < 6; i++)
      k.rod(
        [Math.cos(i * 1.047) * 0.32, 1.12, Math.sin(i * 1.047) * 0.32],
        [Math.cos(i * 1.047) * 0.52, 1.8, Math.sin(i * 1.047) * 0.52],
        0.012,
        '#8a5636',
        5,
      );
    b.add(k.mesh());
    spot.put(b, -2.5, -3.4, 0.4);
    stage.ticks.push((_, t) => {
      b.position.y = 0.35 + (stage.calm ? 0 : Math.sin(t * 0.5) * 0.35);
      b.rotation.y = stage.calm ? 0 : t * 0.12;
    });
    const c = new Kit(),
      Y = '#ffb52e';
    c.add(rb(1.9, 0.12, 1.5, 0.03), '#d8cfc2', [0, 0.06, 0]);
    for (let f = 0; f < 4; f++) {
      c.add(rb(1.7, 0.1, 1.3, 0.03), '#e9e2d4', [0, 0.8 + f * 0.75, 0]);
      for (const x of [-0.75, 0, 0.75])
        for (const z of [-0.55, 0.55])
          if (f < 3 || x < 0.1) c.rod([x, 0.1 + f * 0.75, z], [x, 0.8 + f * 0.75, z], 0.05, '#c0564f');
    }
    for (let f = 0; f < 2; f++)
      for (const x of [-0.4, 0.4])
        c.add(rb(0.6, 0.55, 0.04, 0.02), windowPaint('#8fd8ee', x, f, 0.7), [x, 0.45 + f * 0.75, 0.6]);
    spot.put(c.mesh(), 1.1, -4);
    const cr = new Kit(),
      arm = new Kit();
    for (const x of [-0.13, 0.13]) for (const z of [-0.13, 0.13]) cr.rod([x, 0, z], [x, 4.8, z], 0.025, Y);
    for (let i = 0; i < 12; i++)
      cr.rod([-0.13, i * 0.4, 0.13], [0.13, i * 0.4 + 0.4, 0.13], 0.015, Y, 5).rod(
        [0.13, i * 0.4, 0.13],
        [-0.13, i * 0.4 + 0.4, 0.13],
        0.015,
        Y,
        5,
      );
    cr.add(rb(0.4, 0.4, 0.42, 0.06), '#f7f9fc', [0, 4.95, 0]).add(
      plane(0.26, 0.2),
      lit('#8fd8ee', '#ffdf98'),
      [0, 4.98, 0.22],
    );
    for (const y of [5.15, 5.4]) arm.rod([1, y - 5, 0], [-3, y - 5, 0], 0.025, Y);
    for (let i = 0; i < 12; i++)
      arm
        .rod([1 - i * 0.33, 0.15, 0], [0.835 - i * 0.33, 0.4, 0], 0.014, Y, 5)
        .rod([0.835 - i * 0.33, 0.4, 0], [0.67 - i * 0.33, 0.15, 0], 0.014, Y, 5);
    arm
      .add(rb(0.5, 0.35, 0.3, 0.05), '#8a93a5', [0.8, 0, 0])
      .rod([-2.2, 0.15, 0], [-2.2, -1.1, 0], 0.01, '#5a5f7d', 5)
      .add(rb(0.6, 0.12, 0.3, 0.03), '#c0564f', [-2.2, -1.15, 0])
      .rod([0, 0.4, 0], [0, 0.95, 0], 0.03, Y)
      .rod([0, 0.95, 0], [-2.4, 0.4, 0], 0.01, '#5a5f7d', 5)
      .rod([0, 0.95, 0], [0.9, 0.4, 0], 0.01, '#5a5f7d', 5);
    const am = arm.mesh(),
      cg = cr.mesh();
    am.position.y = 5;
    cg.add(am);
    stage.ticks.push((_, t) => (am.rotation.y = 0.25 + (stage.calm ? 0 : Math.sin(t * 0.13) * 0.5)));
    spot.put(cg, 2.9, -4);
    const m = new Kit()
      .rod([0, 0, 0], [0, 0.85, 0], 0.05, '#8a5636')
      .add(rb(0.62, 0.36, 0.36, 0.16), '#2f62ff', [0, 1, 0])
      .rod([0.1, 1.1, 0.2], [0.1, 1.42, 0.2], 0.015, '#e8372c')
      .add(rb(0.18, 0.12, 0.02, 0.01), '#e8372c', [0.18, 1.38, 0.2])
      .add(plane(0.26, 0.18), WHITE, [-0.36, 1.06, 0.1], [0, -Math.PI / 2, 0]);
    spot.put(m.mesh(), 4, -1.65);
    const s = new THREE.Group();
    s.add(
      new Kit()
        .rod([-1.05, 0, 0], [-1.05, 1.7, 0], 0.05, '#8a5636')
        .rod([1.05, 0, 0], [1.05, 1.7, 0], 0.05, '#8a5636')
        .add(rb(2.4, 0.72, 0.1, 0.05), '#c98d5a', [0, 1.45, 0])
        .mesh(),
    );
    const n = stage.label(2.24, 0.58, 'whatsNext', board('#fff6e0', '#8a2340', 0.5));
    n.position.set(0, 1.45, 0.06);
    s.add(n);
    spot.put(s, 0.1, -1.75);
  }
}
