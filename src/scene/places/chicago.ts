import * as THREE from 'three';
import { Kit, WHITE, box, cone, cyl, extrude, lit, plane, rb, sph, tor, tower, windowPaint } from '../kit';
import { TAU, lerp } from '../math';
import { R, place } from '../planet';
import type { Spot } from '../stage';

/** The Chicago skyline, the elevated train and the pier. */
export function* buildChicago(spot: Spot) {
  const { stage } = spot;
  spot.keep(-5.2, 5.4, -9, -1);
  spot.keep(-5, 5, 1, 9);
  {
    const add = (du: number, v: number, f: (k: Kit) => void) => {
      const k = new Kit();
      f(k);
      return spot.put(k.mesh(), du, v);
    };
    add(-0.6, -5, (k) => {
      const c = '#3d4668',
        g = '#8fb4e8';
      tower(k, 0, 0, 1.75, 1.6, 3.7, c, g, 6, 13);
      tower(k, -0.12, 0, 1.2, 1.45, 5.3, c, g, 4, 18);
      tower(k, -0.2, -0.05, 0.66, 1.3, 6.5, c, g, 3, 22);
      for (const x of [-0.36, -0.04])
        k.rod([x, 6.5, 0], [x, 7.6, 0], 0.035, WHITE).add(sph(0.045), lit('#ff5a4a'), [x, 7.62, 0]);
      for (const y of [3.55, 5.15, 6.35])
        k.add(rb(y > 6 ? 0.7 : y > 4 ? 1.24 : 1.8, 0.1, 1.64, 0.02), '#2b3250', [
          y > 6 ? -0.2 : y > 4 ? -0.12 : 0,
          y,
          0,
        ]);
    });
    yield;
    add(3.7, -5.2, (k) => {
      const g = new THREE.CylinderGeometry(0.58, 0.98, 5.4, 4, 1);
      g.rotateY(Math.PI / 4);
      k.add(g, '#4a4157', [0, 2.7, 0], [0, 0, 0], [1, 1, 0.85]);
      const X = (y: number) => lerp(0.69, 0.41, y / 5.4),
        Z = (y: number) => lerp(0.69, 0.41, y / 5.4) * 0.85 + 0.02;
      for (let i = 0; i < 5; i++) {
        const a = i * 1.02 + 0.15,
          b = a + 1.02;
        k.rod([-X(a), a, Z(a)], [X(b), b, Z(b)], 0.028, '#8c83a3')
          .rod([X(a), a, Z(a)], [-X(b), b, Z(b)], 0.028, '#8c83a3')
          .rod([-X(b), b, Z(b)], [X(b), b, Z(b)], 0.022, '#8c83a3');
      }
      for (let j = 0; j < 20; j++) {
        const y = 0.3 + j * 0.25;
        for (let i = 0; i < 5; i++)
          k.add(
            plane(X(y) * 0.22, 0.1),
            windowPaint('#a9c3e8', i, j, 0.5),
            [(i - 2) * X(y) * 0.37, y, Z(y) + 0.012],
            [-0.052, 0, 0],
          );
      }
      k.add(rb(0.84, 0.12, 0.7, 0.03), lit('#fff3d6'), [0, 5.42, 0]);
      for (const x of [-0.2, 0.2])
        k.rod([x, 5.4, 0], [x, 6.7, 0], 0.03, WHITE).add(sph(0.045), lit('#ff5a4a'), [x, 6.72, 0]);
    });
    yield;
    for (const [du, v, h] of [
      [1.35, -3.5, 2.7],
      [2.2, -4, 2.95],
    ]) {
      yield;
      add(du, v, (k) => {
        k.add(cyl(0.3, 0.3, h + 0.1, 24), '#d9cdb8', [0, h / 2, 0]);
        for (let j = 0; j < 13; j++)
          for (let i = 0; i < 12; i++) {
            const a = (i / 12) * TAU,
              y = 0.55 + (j * (h - 0.7)) / 12;
            k.add(
              sph(0.12, 8, 6),
              '#efe4d0',
              [Math.cos(a) * 0.37, y, Math.sin(a) * 0.37],
              [0, 0, 0],
              [1, 0.42, 1],
            );
            if (Math.sin(a) > -0.2)
              k.add(sph(0.05, 6, 5), lit('#ffe7a8', '#ffd98a'), [
                Math.cos(a) * 0.44,
                y + 0.07,
                Math.sin(a) * 0.44,
              ]);
          }
      });
    }
    add(-2.7, -4, (k) => {
      tower(k, 0, 0, 1.1, 1, 3.5, '#e9e2f2', '#86a5d9', 4, 13);
      k.add(cone(0.62, 0.9, 4), '#5fb0a5', [0, 3.95, 0], [0, Math.PI / 4, 0], [1, 1, 0.9]);
    });
    yield;
    add(-4.1, -4.4, (k) => {
      tower(k, 0, 0, 1.15, 1.1, 2.6, '#c98a6a', '#ffe0b0', 4, 9);
      k.add(rb(0.8, 0.4, 0.8, 0.04), '#c98a6a', [0, 2.8, 0])
        .add(cyl(0.2, 0.2, 0.3, 14), '#8a5636', [0.2, 3.1, 0])
        .add(cone(0.23, 0.2), '#5a5f7d', [0.2, 3.33, 0]);
    });
    yield;
    add(5, -3.9, (k) => tower(k, 0, 0, 1, 0.9, 3.1, '#8fb0d9', '#dff2ff', 4, 11));
    yield;
    add(-1.75, -6.6, (k) => tower(k, 0, 0, 1, 0.9, 4.7, '#c7d3ea', '#7f9fd6', 4, 17));
    yield;
    add(2.4, -6.8, (k) => tower(k, 0, 0, 1.1, 0.9, 4.9, '#e3d3d9', '#9c88b8', 4, 17));
    yield;
    add(5.6, -6.3, (k) => tower(k, 0, 0, 0.9, 0.9, 3.9, '#6d6596', '#c7b8ff', 3, 14));
    yield;
    add(-5.2, -6.2, (k) => tower(k, 0, 0, 1, 0.9, 3.6, '#6c82b8', '#cfe0ff', 4, 13));
    yield;
    // the L
    const k = new Kit(),
      A = (i: number) => (i * 0.88) / R,
      P = (a: number, y: number) => [Math.sin(a) * (R + y), Math.cos(a) * (R + y) - R] as const;
    for (let i = -6; i < 6; i++) {
      const a = A(i + 0.5),
        [x, y] = P(a, 1.35);
      k.add(box(0.93, 0.1, 0.72), '#6f86b0', [x, y, 0], [0, 0, -a])
        .add(box(0.93, 0.05, 0.06), '#c9d2de', [x, y + 0.08, 0.2], [0, 0, -a])
        .add(box(0.93, 0.05, 0.06), '#c9d2de', [x, y + 0.08, -0.2], [0, 0, -a]);
      if (i % 2 === 0)
        for (const z of [-0.28, 0.28]) {
          const [x0, y0] = P(A(i), -0.05),
            [x1, y1] = P(A(i), 1.32);
          k.rod([x0, y0, z], [x1, y1, z], 0.05, '#587099');
        }
    }
    spot.put(k.mesh(), 0.2, -1.95);
    yield;
    const cars = [0, 1, 2].map(() => {
      const c = new Kit()
        .add(rb(1, 0.5, 0.52, 0.1), '#e9eef6', [0, 0.3, 0])
        .add(rb(1.01, 0.1, 0.53, 0.03), '#2f62ff', [0, 0.16, 0]);
      for (let j = 0; j < 4; j++)
        c.add(plane(0.17, 0.2), lit('#8fc8ea', '#ffe3a1'), [-0.36 + j * 0.24, 0.37, 0.268]);
      const g = c.mesh();
      stage.world.add(g);
      return g;
    });
    stage.ticks.push((_, t) => {
      const q = spot.at + 0.2 + Math.sin((stage.calm ? 0 : t) * 0.22) * 3.6;
      cars.forEach((c, i) => place(c, q + (i - 1) * 1.07, -1.95, 1.44));
    });
    // wheel on the pier
    const pr = new Kit()
      .add(rb(4.4, 0.14, 1.4, 0.04), '#c98d5a', [0, 0.1, 0])
      .add(rb(1.2, 0.6, 0.8, 0.05), '#f4e4cc', [-1.4, 0.45, 0])
      .add(
        extrude(
          [
            [-0.7, 0],
            [0.7, 0],
            [0, 0.4],
          ],
          0.9,
        ),
        '#e8372c',
        [-1.4, 0.74, 0],
      );
    for (let i = 0; i < 7; i++)
      for (const z of [-0.6, 0.6]) pr.rod([-2 + i * 0.66, 0.1, z], [-2 + i * 0.66, -0.9, z], 0.05, '#8a5636');
    for (const z of [-0.24, 0.24])
      pr.rod([0.35, 0.15, z], [0.95, 1.55, z], 0.045, WHITE).rod(
        [1.55, 0.15, z],
        [0.95, 1.55, z],
        0.045,
        WHITE,
      );
    const pg = pr.mesh(),
      w = new Kit().add(cyl(0.09, 0.09, 0.6, 14), '#e8372c', [0, 0, 0], [Math.PI / 2, 0, 0]);
    for (const z of [-0.15, 0.15]) {
      w.add(tor(1.15, 0.03), WHITE, [0, 0, z]);
      for (let i = 0; i < 6; i++)
        w.rod(
          [-Math.cos(i * 0.5236) * 1.15, -Math.sin(i * 0.5236) * 1.15, z],
          [Math.cos(i * 0.5236) * 1.15, Math.sin(i * 0.5236) * 1.15, z],
          0.012,
          '#dfe5ee',
          5,
        );
    }
    for (let i = 0; i < 24; i++)
      w.add(sph(0.035, 8, 6), lit('#fff3cf', '#ffefb0'), [
        Math.cos(i * 0.2618) * 1.19,
        Math.sin(i * 0.2618) * 1.19,
        0.19,
      ]);
    const wh = w.mesh();
    wh.position.set(0.95, 1.55, 0);
    pg.add(wh);
    const gd = Array.from({ length: 12 }, (_, i) => {
      const c = new Kit()
        .add(rb(0.22, 0.22, 0.24, 0.07), ['#e8372c', '#ffd23f', '#2f62ff', '#2fb0a0'][i % 4]!)
        .mesh();
      pg.add(c);
      return c;
    });
    stage.ticks.push((_, t) => {
      const a = (stage.calm ? 0 : t) * 0.18;
      wh.rotation.z = a;
      gd.forEach((c, i) => {
        const q = a + i * 0.5236;
        c.position.set(0.95 + Math.cos(q) * 1.15, 1.55 + Math.sin(q) * 1.15 - 0.12, 0);
      });
    });
    spot.put(pg, 5.4, 5.2, -0.2);
  }
}
