import * as THREE from 'three';
import { Kit, WHITE, cone, cyl, dome, extrude, light, lit, pane, person, plane, rb, sph, tor } from '../kit';
import { TAU, seeded } from '../math';
import type { Spot } from '../stage';

/** The Atlantic beach and its lighthouse. */
export function buildAtlantic(spot: Spot) {
  spot.keep(-5, 5, -7, 3);
  {
    const k = new Kit();
    for (let i = 0; i < 6; i++)
      k.add(cyl(0.62 - (i + 1) * 0.045, 0.62 - i * 0.045, 0.62, 32), i % 2 ? '#e8372c' : WHITE, [
        0,
        0.3 + i * 0.62,
        0,
      ]);
    k.add(cyl(0.52, 0.52, 0.09, 32), '#2c3a55', [0, 3.75, 0])
      .add(cyl(0.27, 0.27, 0.48, 20), lit('#fff0b0', '#fff3bd'), [0, 4.02, 0])
      .add(dome(0.36), '#e8372c', [0, 4.26, 0])
      .add(sph(0.06), '#2c3a55', [0, 4.65, 0]);
    for (let i = 0; i < 10; i++)
      k.rod(
        [Math.cos(i * 0.628) * 0.5, 3.79, Math.sin(i * 0.628) * 0.5],
        [Math.cos(i * 0.628) * 0.5, 4, Math.sin(i * 0.628) * 0.5],
        0.012,
        '#2c3a55',
        5,
      );
    k.add(tor(0.5, 0.014), '#2c3a55', [0, 4, 0], [Math.PI / 2, 0, 0]).add(
      rb(0.3, 0.5, 0.1, 0.04),
      '#2c3a55',
      [0, 0.28, 0.6],
    );
    pane(k, 0, 1.55, 0.54, 0.16, 0.26);
    pane(k, 0, 2.6, 0.46, 0.14, 0.24);
    const lighthouse = k.mesh();
    const lamp = new THREE.Group();
    lamp.position.y = 4.02;
    for (const side of [-1, 1]) {
      const ray = light(
        new THREE.ConeGeometry(0.85, 7, 24, 1, true),
        '#fff0b8',
        0.22,
        ([, toLamp]) => toLamp,
      );
      ray.rotation.z = (side * Math.PI) / 2;
      ray.position.x = side * 3.6;
      lamp.add(ray);
    }
    lighthouse.add(lamp);
    spot.stage.ticks.push((_, t) => (lamp.rotation.y = 0.5 + (spot.stage.calm ? 0 : t * 0.5)));
    spot.put(lighthouse, 3, -3.2);
    const c = new Kit();
    c.add(rb(1.7, 1.05, 1.2, 0.04), '#c9b79c', [0, 0.55, 0])
      .add(
        extrude(
          [
            [-1, 0],
            [1, 0],
            [0, 0.8],
          ],
          1.36,
        ),
        '#7e8aa3',
        [0, 1.05, 0],
      )
      .add(rb(0.22, 0.6, 0.22, 0.03), '#c65a44', [0.55, 1.65, -0.2])
      .add(rb(0.32, 0.62, 0.06, 0.03), '#2f62ff', [0, 0.36, 0.62])
      .add(rb(1.9, 0.1, 0.5, 0.03), '#efe3cf', [0, 0.06, 0.8]);
    for (const x of [-0.5, 0.5]) pane(c, x, 0.62, 0.6, 0.28, 0.32);
    spot.put(c.mesh(), 0.2, -3.6);
    const umbrella = (x: number, v: number, a: string, b: string, r: number) => {
      const q = new Kit().rod([0, 0, 0], [0.18, 1.5, 0], 0.025, '#f7f9fc');
      for (let i = 0; i < 8; i++)
        q.add(
          new THREE.SphereGeometry(0.85, 6, 6, (i / 8) * TAU, TAU / 8, 0, 1.02),
          i % 2 ? a : b,
          [0.1, 0.82, 0],
          [0, 0, -0.12],
          [1, 0.86, 1],
        );
      q.add(sph(0.04), a, [0.27, 1.56, 0]).add(rb(1.1, 0.04, 0.55, 0.02), a, [0.2, 0.04, 0.5], [0, r, 0]);
      spot.put(q.mesh(), x, v);
    };
    umbrella(-2.6, -1.95, '#2f9fe0', WHITE, 0.2);
    umbrella(-4.3, -2.7, '#ff8a3d', '#fff3cf', -0.3);
    umbrella(1.3, 1.62, '#e8527a', WHITE, 0.1);
    const s = new Kit(),
      D = '#f0cd8a';
    s.add(rb(0.7, 0.24, 0.5, 0.05), D, [0, 0.1, 0]);
    for (const [x, z, h] of [
      [-0.3, 0.2, 0.45],
      [0.3, 0.2, 0.45],
      [0, -0.12, 0.7],
    ])
      s.add(cyl(0.1, 0.12, h, 14), D, [x, h / 2, z]).add(cone(0.13, 0.2), '#e6bd74', [x, h + 0.1, z]);
    s.rod([0, 0.85, -0.12], [0, 1.12, -0.12], 0.01, '#8a5636')
      .add(plane(0.18, 0.11), '#e8372c', [0.09, 1.06, -0.12])
      .add(cyl(0.09, 0.07, 0.14, 14), '#2f62ff', [0.62, 0.07, 0.2]);
    spot.put(s.mesh(), -0.9, 1.55);
    const b = new Kit()
      .add(sph(0.16, 20, 14), '#ffd23f', [0, 0.75, 0], [0, 0, 0.1], [1.3, 5, 0.34])
      .add(sph(0.05, 12, 10), '#e8527a', [0.02, 0.75, 0.055], [0, 0, 0.1], [1, 14, 0.3]);
    spot.put(b.mesh(), -1.5, -2.6);
    const pp = new Kit();
    person(pp, 0, 0, 0, '#ff8a3d', { legs: '#e8b48c', up: true });
    person(pp, 0.5, 0, 0.1, '#2fb0a0', { legs: '#c98a63', skin: '#c98a63' });
    spot.put(pp.mesh(), -3.3, 1.45);
    for (let i = 0; i < 26; i++) {
      const r = seeded(i + 5),
        q = new Kit();
      for (let j = 0; j < 5; j++)
        q.rod(
          [0, 0, 0],
          [(j - 2) * 0.08, 0.32 + (j % 2) * 0.09, ((j % 3) - 1) * 0.06],
          0.013,
          j % 2 ? '#a9b95a' : '#8fa64c',
          5,
        );
      r();
      spot.put(q.mesh(false), -4.6 + r() * 9.2, -4.6 - r() * 1.7, 0.1);
    }
  }
}
