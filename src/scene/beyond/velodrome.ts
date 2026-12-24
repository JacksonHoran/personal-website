import * as THREE from 'three';
import { Kit, WHITE, extrude, person, rb } from '../kit';
import { TAU, lerp } from '../math';
import { FAR, R } from '../planet';
import type { Stage } from '../stage';
import { cyclist } from './cyclist';
import { Plot, ring } from './plot';

/** The inside edge of the track. */
const [LONG, SHORT] = [3.5, 1.5];
const WIDTH = 1.9;
const BANK = 1.25;
const JERSEYS = [
  ['#e8372c', '#ffd23f'],
  ['#2f62ff', '#ffffff'],
  ['#ffb52e', '#2fb0a0'],
  ['#7b5cd6', '#ff8a3d'],
] as const;

/** Cycling. A track with steep corners. A click rings the bell, and everyone sprints. */
export function* buildVelodrome(stage: Stage) {
  const plot = new Plot(stage, FAR.velodrome, 3);
  /** A spot on the track. Across runs from 0 at the inside edge to 1 at the rail. */
  const track = (a: number, across: number): [x: number, z: number, h: number] => {
    // The outside edge keeps the same distance from the inside one all the way round.
    const nx = Math.cos(a) / LONG;
    const nz = Math.sin(a) / SHORT;
    const n = Math.hypot(nx, nz);
    const corner = 0.55 + 0.45 * Math.cos(a) ** 2;
    return [
      Math.cos(a) * LONG + (nx / n) * across * WIDTH,
      Math.sin(a) * SHORT + (nz / n) * across * WIDTH,
      0.12 + Math.max(0, across) ** 1.5 * BANK * corner,
    ];
  };

  const wood = new Kit();
  const band = (color: string, from: number, to: number, lift: number, rows: number) =>
    plot.sheet(
      color,
      72,
      rows,
      (i, j) => {
        const [x, z, h] = track((i / 72) * TAU, lerp(from, to, j / rows));
        return plot.at(x, z, h + lift);
      },
      wood,
    );
  band('#5fc3e8', -0.12, 0.05, 0.03, 1);
  band('#e2aa6c', 0.05, 1, 0, 5);
  yield;
  band(WHITE, 0.16, 0.19, 0.025, 1);
  band('#e8372c', 0.3, 0.335, 0.025, 1);
  band('#2f62ff', 0.62, 0.655, 0.03, 1);
  yield;
  // The wall behind the track, with the rail on top.
  const wall = (color: string, out: number, low: number, high: number) =>
    wood.raw(
      surface(72, (i, j) => {
        const [x, z, h] = track((i / 72) * TAU, out);
        return plot.at(x, z, j ? h + high : low * h);
      }),
      color,
    );
  wall('#f7f1e4', 1.03, 0, 0.16);
  wall('#c98d5a', 1, 1, 0.16);
  const bowl = new THREE.Group().add(wood.mesh(false));

  let sprint = 0;
  const ringBell = () => (sprint = 5);
  const spring = stage.springy(bowl, ringBell);
  // The bowl is shaped around the middle of the planet, but it bounces on the ground.
  spring.position.y = R;
  bowl.position.y = -R;
  plot.object.add(spring);

  plot
    .patch('#cdbb96', 0, 0, LONG + WIDTH + 0.55, SHORT + WIDTH + 0.55, { h: 0.04 })
    .patch('#8fdc6a', 0, 0, LONG - 0.12, SHORT - 0.12, { h: 0.1 });

  yield;
  const finish = new Kit();
  for (let i = 0; i < 6; i++)
    for (let j = 0; j < 2; j++) {
      const [x, z, h] = track(TAU / 4 + (j - 0.5) * 0.045, 0.12 + (i / 6) * 0.84);
      const tile = new THREE.Object3D();
      plot.pose(tile, x, z, 0, h + 0.05).rotateX(-0.42);
      tile.updateMatrix();
      finish.raw(rb(0.17, 0.02, 0.28, 0.005), (i + j) % 2 ? WHITE : '#2a2f47', tile.matrix);
    }
  plot.object.add(finish.mesh(false));

  yield;
  const infield = new Kit();
  // The podium, and three people on it.
  for (const [x, h, color] of [
    [0, 0.7, '#ffd23f'],
    [-0.72, 0.5, '#dfe5ee'],
    [0.72, 0.35, '#c98d5a'],
  ] as const)
    infield.add(rb(0.7, h, 0.6, 0.04), color, [x, h / 2, 0]);
  person(infield, 0, 0.7, 0, '#e8372c', { s: 0.95, up: true });
  person(infield, -0.72, 0.5, 0, '#2f62ff', { s: 0.95, skin: '#8a5a3c', hair: '#1f1512' });
  person(infield, 0.72, 0.35, 0, '#2fb0a0', { s: 0.95, hair: '#c98a3d', up: true });
  plot.put(infield.mesh(), -1.1, -0.1, 0, 0.1, ringBell);

  yield;
  const banner = new Kit();
  for (const x of [-1, 1]) banner.rod([x, 0, 0], [x, 2.2, 0], 0.06, WHITE);
  banner.add(rb(2.3, 0.5, 0.12, 0.04), '#e8372c', [0, 2.1, 0]);
  for (let i = 0; i < 7; i++)
    banner.add(rb(0.16, 0.16, 0.14, 0.01), i % 2 ? '#2a2f47' : WHITE, [
      -0.48 + i * 0.16,
      2.1 + (i % 2 ? 0.08 : -0.08),
      0,
    ]);
  plot.put(banner.mesh(), 1.6, -0.2, 0.2, 0.1, ringBell);

  for (let i = 0; i < 8; i++) {
    const [x, z, h] = track((i / 8) * TAU + 0.2, 1.05);
    const color = ['#e8372c', '#ffd23f', '#2f62ff', '#2fb0a0'][i % 4]!;
    const flag = new Kit().rod([0, 0, 0], [0, 1.1, 0], 0.035, WHITE, 6).add(
      extrude(
        [
          [0.02, 1.1],
          [0.6, 0.9],
          [0.02, 0.68],
        ],
        0.03,
      ),
      color,
    );
    plot.object.add(plot.pose(flag.mesh(), x, z, 0, h));
  }

  yield;
  const riders = JERSEYS.map(([jersey, helmet], i) => {
    const rider = cyclist(jersey, helmet, i % 2 ? '#a86f4a' : undefined);
    plot.object.add(rider.object);
    return rider;
  });
  let lap = 0;
  let effort = 0;
  stage.ticks.push((dt, t) => {
    sprint = Math.max(0, sprint - dt);
    effort += ((sprint ? 1 : 0) - effort) * Math.min(1, dt * 1.6);
    lap += (stage.calm && !sprint ? 0 : dt) * (0.42 + effort * 0.75);
    riders.forEach(({ object, pedal }, i) => {
      // In a sprint they fan out across the track.
      const a = -lap + i * lerp(0.36, 0.27, effort) + Math.sin(t * 0.4 + i * 2) * 0.05 * (stage.calm ? 0 : 1);
      const across = lerp(0.24, 0.2 + i * 0.17, effort) + (i % 2) * 0.09;
      const [x, z, h] = track(a, across);
      const [x2, z2] = track(a - 0.05, across);
      plot.pose(object, x, z, Math.atan2(z - z2, x2 - x), h);
      object.rotateX(0.3 + 0.18 * effort);
      pedal(-lap * 14);
    });
  });
  plot.finish();
}

/** The path that joins everything on this side, with people out for a ride. */
export function buildBikePath(stage: Stage) {
  const plot = new Plot(stage, FAR.records, 3);
  const loop = 7.75;
  plot
    .path('#dcc79c', ring(24, loop), 1.25, { h: 0.05, closed: true })
    .path('#f1e2bf', ring(24, loop), 1.02, { h: 0.08, closed: true });
  const riders = [
    cyclist('#2fb0a0', '#ffffff'),
    cyclist('#ff8a3d', '#2f62ff', '#8a5a3c'),
    cyclist('#e8527a', '#ffd23f', '#a86f4a'),
  ];
  for (const { object } of riders) plot.object.add(stage.springy(object));
  stage.ticks.push((_, now) => {
    const t = stage.calm ? 0 : now;
    riders.forEach(({ object, pedal }, i) => {
      const a = t * (0.1 + i * 0.012) + i * 2.1;
      plot.pose(object, Math.cos(a) * loop, Math.sin(a) * loop, -a - Math.PI / 2, 0.08);
      pedal(-t * 5 - i);
    });
  });
  plot.finish();
}

/** A strip between two edges, for walls. Each side has its own corners, so both catch the light. */
function surface(columns: number, point: (i: number, j: number) => THREE.Vector3) {
  const position: number[] = [];
  const index: number[] = [];
  for (const back of [false, true]) {
    const first = position.length / 3;
    for (let i = 0; i <= columns; i++) for (const j of [0, 1]) position.push(...point(i, j).toArray());
    for (let i = 0; i < columns; i++) {
      const a = first + i * 2;
      if (back) index.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
      else index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}
