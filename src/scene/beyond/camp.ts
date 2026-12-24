import * as THREE from 'three';
import { Kit, WHITE, box, cyl, extrude, lathe, light, lit, person, plane, rb, sph, tor } from '../kit';
import { TAU } from '../math';
import { FAR } from '../planet';
import type { Stage } from '../stage';
import { Plot } from './plot';

/** Travel, the slow way. A camper van by a lake. A click sends it for a drive round the lake. */
export function* buildCamp(stage: Stage) {
  const plot = new Plot(stage, FAR.camp, 3.4);
  const [LX, LZ] = [1.2, -0.9];
  /** Where the van drives, as an angle round the lake. */
  const drive = (a: number) => [LX + Math.cos(a) * 3.3, LZ + Math.sin(a) * 2.45] as const;
  plot
    .path(
      '#dcc79c',
      Array.from({ length: 20 }, (_, i) => drive((i / 20) * TAU)),
      1.3,
      { h: 0.06, closed: true },
    )
    .patch('#efdcab', LX, LZ, 2.55, 1.7, { h: 0.06, wobble: 0.07, seed: 2 })
    .patch('#7fdcee', LX, LZ, 2.3, 1.48, { h: 0.09, wobble: 0.07, seed: 2 })
    .patch('#35aedd', LX, LZ, 2.05, 1.25, { h: 0.12, wobble: 0.07, seed: 2 });

  yield;
  const van = new Kit()
    .add(rb(2.5, 0.62, 1.2, 0.16), '#ff8a3d', [0, 0.62, 0])
    .add(rb(2.46, 0.72, 1.16, 0.2), '#fff6e6', [0, 1.15, 0])
    .add(rb(2.52, 0.08, 1.22, 0.03), WHITE, [0, 0.93, 0])
    .add(rb(1.9, 0.06, 1, 0.02), '#8a5636', [0, 1.58, 0])
    .add(rb(0.75, 0.4, 0.55, 0.08), '#c4362b', [-0.45, 1.8, 0.05])
    .add(rb(0.55, 0.3, 0.5, 0.06), '#2fb0a0', [0.28, 1.75, 0.1])
    .add(sph(0.2, 16, 12), '#ffd23f', [0.1, 1.68, -0.42], [0, 0, 0], [5.4, 0.3, 1]);
  for (const s of [-1, 1]) {
    for (const x of [-0.72, -0.1, 0.52])
      van.add(rb(0.5, 0.36, 0.04, 0.05), lit('#8fd8ee', '#ffdf98'), [x, 1.2, s * 0.585]);
    for (const x of [-0.78, 0.78])
      van
        .add(cyl(0.28, 0.28, 0.18, 18), '#23283d', [x, 0.29, s * 0.54], [Math.PI / 2, 0, 0])
        .add(cyl(0.14, 0.14, 0.2, 14), WHITE, [x, 0.29, s * 0.54], [Math.PI / 2, 0, 0]);
    van.add(sph(0.12), lit('#fff3cf', '#ffefb0'), [1.24, 0.72, s * 0.36], [0, 0, 0], [0.5, 1, 1]);
  }
  van
    .add(rb(0.06, 0.42, 0.95, 0.03), lit('#8fd8ee', '#cfe7ff'), [1.215, 1.2, 0])
    .add(rb(0.12, 0.12, 1.1, 0.04), '#dfe5ee', [1.26, 0.42, 0]);
  const camper = van.mesh();
  const lamps = light(
    new THREE.ConeGeometry(0.75, 2.6, 20, 1, true).rotateZ(Math.PI / 2).translate(2.55, 0.6, 0),
    '#ffe9a8',
    0.3,
    ([, y]) => y,
  );
  camper.add(lamps);
  const anchor = new THREE.Group().add(stage.springy(camper, () => (trip = trip || TAU)));
  plot.object.add(anchor);
  const HOME = 2.35;
  let trip = 0;
  let speed = 0;
  const park = () => {
    const a = HOME - trip;
    const [x, z] = drive(a);
    const [x2, z2] = drive(a + 0.05);
    plot.pose(anchor, x, z, Math.atan2(z - z2, x2 - x), 0.07);
  };
  park();
  stage.ticks.push((dt) => {
    if (!trip) return;
    // It sets off gently, and slows down on the way home.
    speed += (Math.min(1.5, 0.12 + trip * 0.9) - speed) * Math.min(1, dt * 2);
    trip = Math.max(0, trip - dt * speed);
    if (!trip) speed = 0;
    park();
  });

  yield;
  const tent = new Kit()
    .add(
      extrude(
        [
          [-1.05, 0],
          [1.05, 0],
          [0, 1.4],
        ],
        1.9,
      ),
      lit('#2fb0a0', '#59c9b0'),
    )
    .add(
      extrude(
        [
          [-0.45, 0],
          [0.45, 0],
          [0, 0.98],
        ],
        0.05,
      ),
      lit('#1f5f66', '#ffdf98'),
      [0, 0, 0.95],
    );
  plot.put(tent.mesh(), -3.9, -1.9, 0.5, 0.02);

  const fire = new Kit();
  for (let i = 0; i < 8; i++)
    fire.add(sph(0.14, 10, 8), '#a7afc2', [Math.cos(i * 0.785) * 0.46, 0.07, Math.sin(i * 0.785) * 0.46]);
  for (const a of [0.3, 1.4, 2.5])
    fire.rod(
      [Math.cos(a) * 0.36, 0.08, Math.sin(a) * 0.36],
      [-Math.cos(a) * 0.36, 0.14, -Math.sin(a) * 0.36],
      0.07,
      '#8a5636',
    );
  const hearth = fire.mesh();
  const flames = ['#ff7a2a', '#ffa62e', '#ffe15a'].map((color, i) => {
    const flame = new Kit()
      .add(
        lathe(
          [
            [0.001, 0],
            [0.22 - i * 0.05, 0.1],
            [0.18 - i * 0.04, 0.32],
            [0.001, 0.78 - i * 0.16],
          ],
          14,
        ),
        lit(color),
        [(i - 1) * 0.1, 0.1, i * 0.07],
      )
      .mesh(false);
    hearth.add(flame);
    return flame;
  });
  stage.ticks.push((_, t) =>
    flames.forEach((f, i) => (f.scale.y = stage.calm ? 1 : 1 + Math.sin(t * 9 + i * 2) * 0.18)),
  );
  plot.put(hearth, -2.7, 2.1, 0, 0.02);

  yield;
  const friends = new Kit();
  person(friends, 0, 0, 0, '#e8372c', { s: 1.4 });
  person(friends, 0.85, 0, 0.35, '#7b5cd6', { s: 1.4, skin: '#8a5a3c', hair: '#1f1512', up: true });
  plot.put(friends.mesh(), -4.15, 2.2, 0.9, 0.02);
  const log = new Kit().add(cyl(0.24, 0.24, 1.7, 14), '#8a5636', [0, 0.24, 0], [0, 0, Math.PI / 2]);
  for (const s of [-1, 1])
    log.add(cyl(0.18, 0.18, 0.04, 14), '#e2b98a', [s * 0.86, 0.24, 0], [0, 0, Math.PI / 2]);
  plot.put(log.mesh(), -1.4, 2.75, 0.5, 0.02);

  yield;
  // A canoe that drifts on the lake.
  const canoe = new Kit()
    .add(sph(0.7, 24, 12), '#c4362b', [0, 0.12, 0], [0, 0, 0], [1.25, 0.32, 0.36])
    .add(sph(0.6, 20, 8), '#f0d9b0', [0, 0.24, 0], [0, 0, 0], [1.15, 0.12, 0.28])
    .rod([-0.5, 0.42, -0.4], [0.25, 0.3, 0.42], 0.03, '#8a5636')
    .mesh();
  const drift = new THREE.Group().add(stage.springy(canoe));
  plot.object.add(drift);
  stage.ticks.push((_, now) => {
    const t = stage.calm ? 0 : now;
    plot.pose(
      drift,
      LX + Math.sin(t * 0.13) * 0.75,
      LZ + Math.sin(t * 0.19 + 1) * 0.3,
      0.4 + Math.sin(t * 0.11) * 0.5,
      0.12,
    );
  });

  // A signpost with a pin on it, for wherever is next.
  const map = new Kit()
    .rod([-0.55, 0, 0], [-0.55, 1.5, 0], 0.06, '#8a5636')
    .rod([0.55, 0, 0], [0.55, 1.5, 0], 0.06, '#8a5636')
    .add(rb(1.4, 0.9, 0.1, 0.04), '#c98d5a', [0, 1.25, 0])
    .add(plane(1.2, 0.72), '#bfe6f2', [0, 1.25, 0.055])
    .add(sph(0.24, 14, 8), '#6fce62', [-0.28, 1.3, 0.055], [0, 0, 0.4], [1.2, 0.8, 0.05])
    .add(sph(0.2, 14, 8), '#6fce62', [0.3, 1.18, 0.055], [0, 0, 0], [1, 1, 0.05])
    .add(sph(0.08), '#e8372c', [0.3, 1.38, 0.12])
    .add(tor(0.12, 0.015, TAU, 16), '#e8372c', [-0.3, 1.3, 0.075]);
  for (let i = 0; i < 4; i++)
    map.add(box(0.06, 0.025, 0.02), '#e8372c', [-0.12 + i * 0.1, 1.33 + i * 0.012, 0.075]);
  plot.put(map.mesh(), 4.1, 2.3, -0.3, 0.02);
  plot.finish();
}
