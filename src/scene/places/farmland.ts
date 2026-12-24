import * as THREE from 'three';
import { Kit, WHITE, cap, cyl, dome, extrude, lit, rb, sph, tor } from '../kit';
import { TAU } from '../math';
import { fitFont } from '../signs';
import type { Spot } from '../stage';

/** Farmland, wind turbines and the highway sign. */
export function buildFarmland(spot: Spot) {
  const { stage } = spot;
  spot.keep(-4.8, -1.4, -3.6, -1);
  spot.keep(1, 4.6, -6.8, -1);
  {
    const k = new Kit();
    k.add(rb(2, 1.3, 1.6, 0.05), '#d9432f', [0, 0.65, 0])
      .add(
        extrude(
          [
            [-1.02, 0],
            [1.02, 0],
            [0.72, 0.62],
            [0, 1.02],
            [-0.72, 0.62],
          ],
          1.6,
        ),
        '#d9432f',
        [0, 1.28, 0],
      )
      .add(rb(0.86, 0.92, 0.06, 0.02), WHITE, [0, 0.5, 0.8])
      .add(rb(0.7, 0.8, 0.06, 0.02), '#b8331f', [0, 0.48, 0.83])
      .rod([-0.33, 0.1, 0.88], [0.33, 0.86, 0.88], 0.025, WHITE)
      .rod([0.33, 0.1, 0.88], [-0.33, 0.86, 0.88], 0.025, WHITE)
      .add(cyl(0.17, 0.17, 0.06, 20), WHITE, [0, 1.65, 0.8], [Math.PI / 2, 0, 0])
      .add(cyl(0.12, 0.12, 0.07, 20), lit('#5a2a22', '#ffd27a'), [0, 1.65, 0.81], [Math.PI / 2, 0, 0]);
    for (const s of [-1, 1])
      k.add(rb(0.92, 0.08, 1.85, 0.03), '#6d7590', [s * 0.92, 1.68, 0], [0, 0, -s * 1.12]).add(
        rb(0.98, 0.08, 1.85, 0.03),
        '#6d7590',
        [s * 0.38, 2.17, 0],
        [0, 0, -s * 0.52],
      );
    k.add(cyl(0.46, 0.46, 2.6, 28), '#dfe5ee', [1.75, 1.3, -0.3]).add(
      dome(0.47),
      '#aeb8cc',
      [1.75, 2.6, -0.3],
    );
    for (const y of [0.6, 1.2, 1.8, 2.4])
      k.add(tor(0.465, 0.02), '#aeb8cc', [1.75, y, -0.3], [Math.PI / 2, 0, 0]);
    spot.put(k.mesh(), 2.4, -3.2);
    const cow = (du: number, v: number, f: number) => {
      const c = new Kit()
        .add(rb(0.8, 0.42, 0.4, 0.17), WHITE, [0, 0.5, 0])
        .add(sph(0.14), '#3a3340', [0.12, 0.56, 0.14], [0, 0, 0], [1.2, 0.9, 0.6])
        .add(sph(0.12), '#3a3340', [-0.22, 0.5, 0.15], [0, 0, 0], [1, 1, 0.5])
        .add(rb(0.26, 0.26, 0.26, 0.1), WHITE, [0.5, 0.72, 0])
        .add(rb(0.15, 0.15, 0.24, 0.06), '#f5b0a5', [0.64, 0.66, 0]);
      for (const x of [-0.27, 0.27])
        for (const z of [-0.12, 0.12]) c.add(cap(0.045, 0.22), WHITE, [x, 0.17, z]);
      for (const z of [-0.17, 0.17])
        c.add(sph(0.06, 10, 8), '#3a3340', [0.44, 0.82, z], [0, 0, 0], [0.7, 0.6, 1.3]);
      for (const z of [-0.08, 0.08]) c.add(sph(0.02, 8, 6), '#2a1a18', [0.63, 0.76, z]);
      const g = c.mesh();
      g.rotation.y = f;
      spot.put(g, du, v);
    };
    cow(-2.7, -2.2, 0.3);
    cow(-3.9, -2.8, 2.7);
    const sg = new THREE.Group(),
      p = new Kit()
        .rod([-1.35, 0, 0], [-1.35, 2.9, 0], 0.06, '#aeb8cc')
        .rod([1.35, 0, 0], [1.35, 2.9, 0], 0.06, '#aeb8cc')
        .add(rb(3.1, 1.3, 0.1, 0.06), '#0f7a4f', [0, 2.35, 0]);
    sg.add(p.mesh());
    const s = stage.sign(
      2.96,
      1.16,
      'signs.roadSignFar',
      ({ signs: s }) => [s.roadSignFar, s.roadSignFarMiles, s.roadSignNear, s.roadSignNearMiles],
      ({ x, w, h, fonts }, [far, farMiles, near, nearMiles]) => {
        x.fillStyle = '#0f7a4f';
        x.fillRect(0, 0, w, h);
        x.strokeStyle = '#fff';
        x.lineWidth = 0.035;
        x.beginPath();
        x.roundRect(0.05, 0.05, w - 0.1, h - 0.1, 0.1);
        x.stroke();
        x.fillStyle = '#fff';
        x.textBaseline = 'middle';
        const inside = w - 0.44;
        const row = (name: string, miles: string, y: number) => {
          x.textAlign = 'right';
          fitFont(x, miles, 700, 0.36, fonts.body, inside * 0.5);
          x.fillText(miles, w - 0.22, y);
          const left = inside - x.measureText(miles).width - 0.16;
          x.textAlign = 'left';
          fitFont(x, name, 700, 0.36, fonts.body, left);
          x.fillText(name, 0.22, y);
        };
        row(far, farMiles, 0.37);
        row(near, nearMiles, 0.8);
      },
    );
    s.position.set(0, 2.35, 0.06);
    sg.add(s);
    spot.put(sg, -1.1, -1.75);
    for (const [du, v, h] of [
      [-4.6, -7.6, 4.4],
      [0.4, -8.6, 4.9],
      [4.9, -8, 4.2],
    ]) {
      const g = new THREE.Group();
      g.add(
        new Kit()
          .add(cyl(0.07, 0.13, h, 16), WHITE, [0, h / 2, 0])
          .add(rb(0.24, 0.2, 0.46, 0.08), WHITE, [0, h, 0.1])
          .mesh(),
      );
      const b = new Kit().add(sph(0.1), '#dfe5ee');
      for (let i = 0; i < 3; i++) {
        const a = (i * TAU) / 3;
        b.add(
          sph(0.5, 12, 8),
          WHITE,
          [Math.sin(a) * 0.85, Math.cos(a) * 0.85, 0],
          [0, 0, -a],
          [0.17, 1.6, 0.07],
        );
      }
      const bl = b.mesh();
      bl.position.set(0, h, 0.36);
      g.add(bl);
      stage.ticks.push((dt) => {
        if (!stage.calm) bl.rotation.z -= dt * 0.7;
      });
      spot.put(g, du, v);
    }
  }
}
