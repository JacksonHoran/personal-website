import * as THREE from 'three';
import { Kit, WHITE, cap, cyl, disc, lathe, lit, person, plane, rb, sph, tor } from '../kit';
import { TAU, clamp } from '../math';
import { FAR } from '../planet';
import type { Stage } from '../stage';
import { Plot } from './plot';

const STEEL = '#dfe5ee';
const IRON = '#353b56';

/** Cooking. Dinner for a giant. A click flips the egg. */
export function* buildKitchen(stage: Stage) {
  const plot = new Plot(stage, FAR.kitchen, 4);
  // A tablecloth, with a stripe round the edge.
  plot
    .patch('#e8372c', 0, 0, 5.3, 4.3, { h: 0.04 })
    .patch('#fff6e6', 0, 0, 5, 4, { h: 0.07 })
    .patch('#f6a08f', 0, 0, 4.6, 3.6, { h: 0.1 })
    .patch('#fff6e6', 0, 0, 4.4, 3.4, { h: 0.13 });

  const stove = new Kit()
    .add(rb(5.4, 1.3, 2.7, 0.14), '#2fb0a0', [0, 0.65, 0])
    .add(rb(5.5, 0.14, 2.8, 0.05), '#f7f1e4', [0, 1.34, 0])
    .add(rb(5.5, 0.85, 0.2, 0.08), '#f7f1e4', [0, 1.7, -1.3])
    .add(rb(2, 0.75, 0.1, 0.06), IRON, [-1.3, 0.62, 1.34])
    .add(plane(1.6, 0.45), lit('#ffb866', '#ffcf6a'), [-1.3, 0.6, 1.4])
    .rod([-2.1, 1.1, 1.45], [-0.5, 1.1, 1.45], 0.05, STEEL)
    .add(rb(1.7, 0.75, 0.1, 0.06), '#28968a', [1.5, 0.62, 1.34])
    .rod([0.9, 1.1, 1.45], [2.1, 1.1, 1.45], 0.05, STEEL);
  for (let i = 0; i < 5; i++)
    stove.add(
      cyl(0.12, 0.12, 0.12, 14),
      i % 2 ? '#e8372c' : IRON,
      [-1.6 + i * 0.8, 1.75, -1.17],
      [Math.PI / 2, 0, 0],
    );
  for (const x of [-1.35, 1.35])
    stove
      .add(cyl(1, 1, 0.06, 30), IRON, [x, 1.42, 0.05])
      .add(tor(0.72, 0.07, TAU, 28), lit('#4aa3ff', '#6fb6ff'), [x, 1.46, 0.05], [Math.PI / 2, 0, 0]);
  const range = stove.mesh();

  yield;
  // The pan, on the left.
  const pan = new THREE.Group();
  pan.add(
    new Kit()
      .add(
        lathe(
          [
            [0.001, 0],
            [1.02, 0.02],
            [1.24, 0.32],
            [1.32, 0.32],
            [1.1, -0.06],
            [0.001, -0.08],
          ],
          36,
        ),
        IRON,
      )
      .rod([-1.25, 0.24, 0.35], [-2.75, 0.5, 0.95], 0.11, '#8a5636')
      .mesh(),
  );
  const egg = new Kit()
    .add(sph(0.8, 26, 10), WHITE, [0, 0, 0], [0, 0.4, 0], [1.04, 0.09, 0.86])
    .add(sph(0.42, 16, 8), WHITE, [0.52, 0, 0.3], [0, 0, 0], [1, 0.14, 1])
    .add(sph(0.36, 18, 12), '#ffb52e', [-0.08, 0.06, -0.04], [0, 0, 0], [1, 0.62, 1])
    .mesh();
  egg.position.y = 0.13;
  pan.add(egg);
  pan.position.set(-1.35, 1.6, 0.05);
  range.add(pan);

  yield;
  // The pot, on the right, with a lid that rattles.
  const pot = new Kit()
    .add(cyl(0.98, 0.92, 1.15, 32), '#e8372c', [0, 0.58, 0])
    .add(tor(0.98, 0.05, TAU, 32), STEEL, [0, 1.15, 0], [Math.PI / 2, 0, 0]);
  for (const s of [-1, 1]) pot.add(rb(0.34, 0.14, 0.5, 0.06), IRON, [s * 1.1, 0.88, 0]);
  const lid = new Kit()
    .add(sph(0.98, 28, 12), '#f06a55', [0, 0, 0], [0, 0, 0], [1, 0.3, 1])
    .add(sph(0.16), IRON, [0, 0.38, 0])
    .mesh();
  lid.position.y = 1.17;
  const stew = pot.mesh().add(lid);
  stew.position.set(1.35, 1.52, 0.05);
  range.add(stew);

  let flip = 0;
  plot.put(range, -0.2, -1.5, 0, 0.08, () => (flip = flip || 1));

  const steam = [0, 1, 2].map(() => new Kit().add(sph(0.34, 14, 10), WHITE).mesh(false));
  for (const puff of steam) range.add(puff);
  stage.ticks.push((dt, now) => {
    const t = stage.calm ? 0.6 : now;
    lid.position.y = 1.17 + Math.max(0, Math.sin(t * 11)) * Math.max(0, Math.sin(t * 0.9)) * 0.08;
    steam.forEach((puff, i) => {
      const q = (t * 0.26 + i / 3) % 1;
      puff.position.set(1.35 + Math.sin(q * 5 + i) * 0.28, 3 + q * 2.1, 0.05);
      puff.scale.setScalar(0.02 + Math.sin(q * Math.PI) * (0.7 + q * 0.7));
    });
    if (!flip) return;
    flip = Math.max(0, flip - dt * 0.85);
    const lift = Math.sin(flip * Math.PI);
    egg.position.y = 0.13 + lift * 2.6;
    egg.rotation.x = (1 - flip) * TAU * 2;
    pan.rotation.z = Math.sin(clamp((1 - flip) * 5, 0, 1) * Math.PI) * 0.16;
  });

  yield;
  // The cutting board, with a knife that has just been put down.
  const board = new Kit()
    .add(rb(3, 0.18, 1.7, 0.08), '#c98d5a', [0, 0.1, 0])
    .add(cyl(0.12, 0.12, 0.2, 14), '#8a5636', [1.25, 0.11, -0.6])
    .add(sph(0.36), '#e8372c', [-1.05, 0.46, -0.25], [0, 0, 0], [1, 0.86, 1])
    .add(sph(0.1, 8, 6), '#3fae5a', [-1.05, 0.78, -0.25], [0, 0, 0], [1.6, 0.4, 1.6]);
  for (let i = 0; i < 4; i++) {
    board.add(cyl(0.2, 0.2, 0.08, 16), '#ff8a3d', [-0.55 + i * 0.22, 0.38, 0.5], [0, 0, 1.15]);
    board.add(cyl(0.3, 0.3, 0.07, 20), '#e8372c', [-0.25 + i * 0.2, 0.42, -0.35], [0, 0, 1]);
  }
  board
    .raw(new THREE.ConeGeometry(0.19, 0.9, 14).rotateZ(-Math.PI / 2).translate(0.85, 0.36, 0.48), '#ff8a3d')
    .add(rb(1.05, 0.06, 0.34, 0.03), STEEL, [0.75, 0.23, -0.1], [0, 0.12, 0])
    .add(rb(0.62, 0.13, 0.17, 0.05), IRON, [1.55, 0.25, -0.2], [0, 0.12, 0]);
  plot.put(board.mesh(), 1.7, 1.6, -0.16, 0.1);

  const shakers = new Kit();
  for (const [x, color] of [
    [0, WHITE],
    [0.62, IRON],
  ] as const) {
    shakers
      .add(cyl(0.2, 0.27, 0.75, 18), color, [x, 0.38, 0])
      .add(sph(0.21), STEEL, [x, 0.78, 0], [0, 0, 0], [1, 0.7, 1]);
    for (const a of [0, 2.1, 4.2])
      shakers.add(
        disc(0.03, 8),
        IRON,
        [x + Math.cos(a) * 0.08, 0.93, Math.sin(a) * 0.08],
        [-Math.PI / 2, 0, 0],
      );
  }
  plot.put(shakers.mesh(), 3.45, -0.35, 0, 0.1);

  yield;
  const chef = new Kit();
  person(chef, 0, 0, 0, WHITE, { s: 1.75, up: true, legs: '#5a6b9a' });
  chef
    .add(cyl(0.27, 0.25, 0.3, 18), WHITE, [0, 1.88, -0.02])
    .add(rb(0.42, 0.1, 0.05, 0.02), '#e8372c', [0, 1.28, 0.2]);
  for (let i = 0; i < 6; i++)
    chef.add(sph(0.17, 12, 8), WHITE, [Math.cos(i * 1.05) * 0.17, 2.1, Math.sin(i * 1.05) * 0.17 - 0.02]);
  // A ladle, held high.
  chef
    .rod([0.42, 1.45, 0.02], [0.75, 2.15, 0.08], 0.035, '#8a5636')
    .add(sph(0.16), '#8a5636', [0.79, 2.24, 0.09]);
  plot.put(chef.mesh(), -2.3, 1.7, 0.2, 0.1);

  const salad = new Kit().add(
    lathe(
      [
        [0.001, 0],
        [0.4, 0.02],
        [0.82, 0.5],
        [0.74, 0.5],
        [0.4, 0.14],
        [0.001, 0.12],
      ],
      26,
    ),
    '#ffd23f',
  );
  for (let i = 0; i < 7; i++)
    salad.add(
      i % 3 ? sph(0.24, 10, 8) : cap(0.13, 0.12),
      ['#e8372c', '#6fce62', '#4cae55'][i % 3]!,
      [Math.cos(i * 0.95) * 0.4, 0.48, Math.sin(i * 0.95) * 0.4],
      [0, i, 0.5],
    );
  plot.put(salad.mesh(), -0.75, 2.4, 0, 0.1);
  plot.finish();
}
