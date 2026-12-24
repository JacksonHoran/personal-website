import * as THREE from 'three';
import { Kit, WHITE, box, cone, cyl, lathe, lit, pane, person, rb, sph, tor, type Triple } from '../kit';
import { ground } from '../land';
import { TAU, seeded } from '../math';
import { ARC, R, WATER_LEVEL, anglesOf, direction } from '../planet';
import { SHAPES } from '../plants';
import type { Stage } from '../stage';
import { Plot } from './plot';

/** Travel. Small islands ring the ocean, just outside the title on the opening screen. */
export function* buildIslands(stage: Stage) {
  paris(stage);
  yield;
  giza(stage);
  yield;
  fuji(stage);
  yield;
  easter(stage);
  yield;
  sandbank(stage);
  yield;
  whales(stage);
  liner(stage);
}

/** They stand clear of the coast, and of the words on the opening screen. */
export const ISLANDS = {
  paris: { u: 0.03 * ARC, v: 16, size: 3.3 },
  giza: { u: 0.717 * ARC, v: 13.6, size: 4 },
  fuji: { u: 0.48 * ARC, v: 12.6, size: 4.1 },
  easter: { u: 0.28 * ARC, v: 16.8, size: 3.3 },
  sandbank: { u: 0.885 * ARC, v: 17, size: 2.5 },
};

/** Whether there is land in a direction from the center of the planet. */
export function isDry(way: THREE.Vector3) {
  const [, shore] = ground(...anglesOf(way));
  const onIsland = Object.values(ISLANDS).some(
    ({ u, v, size }) => direction(u / R, v / R).angleTo(way) * R < size,
  );
  return shore < 0 || onIsland;
}

/** The top of every island is flat, and this far above the sea. */
const TOP = 0.42;

function island(
  stage: Stage,
  site: (typeof ISLANDS)['paris'],
  tallest: number,
  seed: number,
  grass?: string,
) {
  const { size } = site;
  const plot = new Plot(stage, { ...site, size: size + 0.6 }, tallest, WATER_LEVEL);
  const shape = { wobble: 0.1, seed };
  plot
    .patch('#56c5ea', 0, 0, size + 0.55, size * 0.88 + 0.55, { ...shape, h: 0.04 })
    .patch('#e9fbff', 0, 0, size + 0.12, size * 0.88 + 0.12, { ...shape, h: 0.07 })
    .patch('#f6dc9e', 0, 0, size, size * 0.88, { ...shape, h: 0.08, rise: TOP - 0.08 });
  if (grass) plot.patch(grass, 0, -0.1, size * 0.8, size * 0.68, { ...shape, h: 0.32, rise: TOP - 0.3 });
  return plot;
}

let palmTree: Kit | undefined;

function palm(plot: Plot, x: number, z: number, turn: number, size = 1.1) {
  const tree = (palmTree ??= SHAPES.palm()).mesh();
  tree.scale.setScalar(size);
  plot.put(tree, x, z, turn, TOP - 0.06);
}

/** The Eiffel Tower, which lights up at night. A click makes it sparkle. */
function paris(stage: Stage) {
  const plot = island(stage, ISLANDS.paris, 6.5, 1, '#7ccf66');
  const IRON = lit('#b5835a', '#ffc76a');
  const k = new Kit();
  /** Half the width of the tower at a height. */
  const half = (y: number) => 0.09 + 1.16 * (1 - y / 5.4) ** 2.5;
  const levels = [0, 0.55, 1.15, 1.8, 2.5, 3.3, 4.2, 5.2];
  for (let i = 0; i < levels.length - 1; i++) {
    const [low, high] = [levels[i]!, levels[i + 1]!];
    const [a, b] = [half(low), half(high)];
    const thick = 0.11 - i * 0.009;
    for (const [sx, sz] of [
      [1, 1],
      [1, -1],
      [-1, -1],
      [-1, 1],
    ] as const) {
      k.rod([sx * a, low, sz * a], [sx * b, high, sz * b], thick, IRON, 6);
      if (i < 1 || i > 4) continue;
      // Crossed bars on each face, turning the corner from one leg to the next.
      const [nx, nz] = [sz, -sx];
      k.rod([sx * a, low, sz * a], [nx * b, high, nz * b], 0.04, IRON, 5);
      k.rod([nx * a, low, nz * a], [sx * b, high, sz * b], 0.04, IRON, 5);
    }
  }
  for (const [y, w] of [
    [1.15, 1.75],
    [2.5, 0.95],
  ] as const)
    k.add(rb(w, 0.16, w, 0.04), '#9a6b45', [0, y, 0]);
  for (let i = 0; i < 4; i++)
    k.add(
      tor(0.82, 0.07, Math.PI, 18),
      IRON,
      [Math.sin((i * TAU) / 4) * 0.9, 0.28, Math.cos((i * TAU) / 4) * 0.9],
      [0, (i * TAU) / 4, 0],
    );
  k.add(rb(0.36, 0.2, 0.36, 0.05), '#9a6b45', [0, 5.2, 0]).rod([0, 5.2, 0], [0, 6, 0], 0.04, IRON, 6);
  const tower = k.mesh();
  const random = seeded(9);
  const sparks = Array.from({ length: 14 }, () => {
    const spark = new Kit().add(sph(0.13, 8, 6), lit('#fff3b0', '#fffbe0')).mesh(false);
    const y = 0.4 + random() * 4.6;
    const side = random() < 0.5 ? -1 : 1;
    spark.position.set((random() * 2 - 1) * half(y), y, side * (half(y) + 0.1));
    tower.add(spark);
    return spark;
  });
  let show = 0;
  stage.ticks.push((dt, t) => {
    show = Math.max(0, show - dt);
    sparks.forEach((s, i) => {
      s.visible = show > 0;
      s.scale.setScalar(Math.max(0.01, Math.sin(t * 11 + i * 2.4)) * 1.3);
    });
  });
  plot.put(tower, 0, -0.6, Math.PI / 4 - 0.5, TOP, () => (show = 3.5));

  const cafe = new Kit().rod([0, 0, 0], [0, 1.15, 0], 0.035, WHITE);
  for (let i = 0; i < 8; i++)
    cafe.add(
      new THREE.ConeGeometry(0.72, 0.36, 3, 1, false, (i / 8) * TAU, TAU / 8),
      i % 2 ? '#e8372c' : WHITE,
      [0, 1.25, 0],
    );
  cafe.add(cyl(0.34, 0.34, 0.05, 18), WHITE, [0, 0.56, 0]);
  person(cafe, -0.6, 0, 0.1, '#2f62ff', { s: 1 });
  person(cafe, 0.62, 0, 0.15, '#e8527a', { s: 1, hair: '#c98a3d', up: true });
  plot.put(cafe.mesh(), 1.3, 1.35, 0, TOP - 0.05);
  for (const [x, z] of [
    [-1.9, 0.4],
    [-1.35, 1.3],
    [2.1, -0.1],
  ] as const)
    plot.put(
      new Kit()
        .add(cyl(0.05, 0.07, 0.5, 8), '#8a5636', [0, 0.25, 0])
        .add(sph(0.42, 14, 10), '#4fb35c', [0, 0.85, 0])
        .mesh(),
      x,
      z,
      0,
      TOP - 0.05,
    );
  plot.finish();
}

/** The pyramids, and a camel on its rounds. */
function giza(stage: Stage) {
  const plot = island(stage, ISLANDS.giza, 3.4, 3);
  const pyramid = (w: number, h: number) => {
    const k = new Kit();
    const steps = Math.round(h / 0.3);
    for (let i = 0; i < steps; i++) {
      const side = w * (1 - i / steps);
      k.add(box(side, h / steps, side), i >= steps - 2 ? '#fff1c9' : i % 2 ? '#e0b25f' : '#eac274', [
        0,
        ((i + 0.5) * h) / steps,
        0,
      ]);
    }
    return k.mesh();
  };
  plot.put(pyramid(2.9, 2.5), -0.5, -0.9, 0.5, TOP - 0.05);
  plot.put(pyramid(1.9, 1.6), 1.9, -0.3, 0.5, TOP - 0.05);
  plot.put(pyramid(1.1, 0.95), 1.55, 1.35, 0.5, TOP - 0.05);

  const FUR = '#c98a4b';
  const camel = new Kit()
    .add(sph(0.42, 16, 12), FUR, [0, 0.95, 0], [0, 0, 0], [1.4, 0.85, 0.75])
    .add(sph(0.2, 12, 8), FUR, [-0.18, 1.32, 0])
    .add(sph(0.2, 12, 8), FUR, [0.2, 1.32, 0])
    .add(rb(0.26, 0.2, 0.7, 0.05), '#e8372c', [0, 1.24, 0])
    .rod([0.45, 1, 0], [0.78, 1.55, 0], 0.1, FUR)
    .add(sph(0.17, 12, 8), FUR, [0.88, 1.62, 0], [0, 0, 0], [1.5, 1, 0.9]);
  for (const x of [-0.34, 0.34])
    for (const z of [-0.18, 0.18]) camel.rod([x, 0, z], [x, 0.8, z], 0.07, FUR, 8);
  const walker = new THREE.Group().add(stage.springy(camel.mesh()));
  plot.object.add(walker);
  stage.ticks.push((_, now) => {
    const t = stage.calm ? 2 : now * 0.16;
    const x = -1.2 + Math.sin(t) * 1.3;
    plot.pose(
      walker,
      x,
      1.75,
      Math.cos(t) > 0 ? 0 : Math.PI,
      TOP - 0.05 + (stage.calm ? 0 : Math.abs(Math.sin(now * 3)) * 0.05),
    );
  });
  palm(plot, -2.75, 0.5, 1);
  palm(plot, -2.5, -1.5, 3, 0.95);
  plot.finish();
}

/** Mount Fuji, with cherry trees and a gate that stands in the sea. */
function fuji(stage: Stage) {
  const plot = island(stage, ISLANDS.fuji, 3.8, 6, '#8bd36c');
  const mountain = new Kit();
  const profile = [
    [2.35, 0],
    [1.75, 0.45],
    [1.2, 1.1],
    [0.78, 1.9],
    [0.62, 2.25],
    [0.42, 2.85],
    [0.34, 2.8],
    [0.001, 2.62],
  ] as const;
  const SNOW = new THREE.Color(WHITE);
  const ROCK = new THREE.Color('#6d7fc0');
  const FOOT = new THREE.Color('#5f9f86');
  // The snow runs down the slopes in tongues.
  mountain.raw(lathe(profile, 48).toNonIndexed(), (x, y, z) =>
    y > 1.75 + Math.sin(Math.atan2(z, x) * 7) * 0.32 ? SNOW : y > 0.4 ? ROCK : FOOT,
  );
  plot.put(mountain.mesh(), 0.1, -1.05, 0, TOP - 0.1);

  const RED = '#e8452c';
  const gate = new Kit();
  for (const x of [-0.75, 0.75])
    gate
      .rod([x, -0.3, 0], [x * 0.92, 1.75, 0], 0.11, RED, 12)
      .add(cyl(0.16, 0.18, 0.3, 12), '#2c3a55', [x, 0, 0]);
  gate
    .add(rb(2.4, 0.18, 0.28, 0.05), RED, [0, 1.85, 0])
    .add(rb(2.6, 0.12, 0.34, 0.04), '#2c3a55', [0, 1.99, 0])
    .add(rb(1.85, 0.13, 0.2, 0.04), RED, [0, 1.38, 0])
    .add(rb(0.2, 0.36, 0.12, 0.03), '#2c3a55', [0, 1.62, 0]);
  plot.put(gate.mesh(), 0.2, 4, 0, 0.1);

  for (const [x, z, s] of [
    [-2.3, 0.7, 1],
    [2.35, 0.75, 1.1],
    [1.45, 1.75, 0.85],
    [-2.6, -0.9, 0.85],
  ] as const) {
    const tree = new Kit()
      .add(cyl(0.07, 0.11, 0.7, 8), '#7a4a3a', [0, 0.35, 0])
      .add(sph(0.46, 14, 9), '#ffb3cf', [0, 1.05, 0])
      .add(sph(0.33, 14, 9), '#ff9cc0', [0.36, 0.95, 0.1])
      .add(sph(0.33, 14, 9), '#ffc6db', [-0.33, 0.95, 0.08])
      .add(sph(0.3, 14, 9), '#ffc6db', [0.06, 1.38, 0])
      .mesh();
    tree.scale.setScalar(s * 1.1);
    plot.put(tree, x, z, x, TOP - 0.08);
  }

  const pagoda = new Kit();
  for (let i = 0; i < 3; i++) {
    const w = 1.05 - i * 0.2;
    const y = i * 0.72;
    pagoda
      .add(rb(w * 0.8, 0.56, w * 0.8, 0.03), '#fff6e6', [0, y + 0.28, 0])
      .add(cone(w * 0.8, 0.26, 4), '#c4362b', [0, y + 0.66, 0], [0, Math.PI / 4, 0]);
    pane(pagoda, 0, y + 0.27, w * 0.4, 0.2, 0.26);
  }
  pagoda.rod([0, 2.1, 0], [0, 2.65, 0], 0.03, '#ffd23f', 6);
  plot.put(pagoda.mesh(), -1.1, 1.75, 0.2, TOP - 0.05);
  plot.finish();
}

/** The stone heads of Easter Island. A click makes one of them look round. */
function easter(stage: Stage) {
  const plot = island(stage, ISLANDS.easter, 2.8, 4, '#a5d86a');
  const STONE = '#a59f98';
  [-1.55, 0, 1.55].forEach((x, i) => {
    const head = new Kit()
      .add(rb(0.95, 0.9, 0.75, 0.2), '#97918b', [0, 0.35, -0.05])
      .add(rb(0.74, 1.3, 0.66, 0.2), STONE, [0, 1.25, 0])
      .add(rb(0.86, 0.24, 0.32, 0.09), STONE, [0, 1.62, 0.3])
      .add(rb(0.2, 0.66, 0.36, 0.09), '#b1aba3', [0, 1.25, 0.38])
      .add(rb(0.46, 0.1, 0.16, 0.04), '#857f7a', [0, 0.83, 0.33])
      .add(rb(0.5, 0.26, 0.3, 0.1), STONE, [0, 0.66, 0.26]);
    for (const s of [-1, 1])
      head
        .add(rb(0.12, 0.62, 0.24, 0.05), '#97918b', [s * 0.4, 1.22, -0.02])
        .add(sph(0.075, 10, 8), '#5f5a57', [s * 0.2, 1.42, 0.3]);
    if (i === 1) head.add(cyl(0.36, 0.4, 0.38, 18), '#b8604a', [0, 2.06, -0.02]);
    const stone = head.mesh();
    stone.scale.setScalar(i === 1 ? 1.15 : 1);
    const turner = new THREE.Group().add(stone);
    let look = 0;
    stage.ticks.push((dt) => {
      if (!look) return;
      look = Math.max(0, look - dt * 0.4);
      turner.rotation.y = Math.sin(look * Math.PI) ** 0.5 * (i === 2 ? -1 : 1) * 1.1;
    });
    plot.put(turner, x, -0.55 - (i === 1 ? 0.25 : 0), -x * 0.12, TOP - 0.05, () => (look = look || 1));
  });
  palm(plot, -2.35, 0.75, 2, 1);
  palm(plot, 2.4, 0.95, 5, 0.9);
  const visitor = new Kit();
  person(visitor, 0, 0, 0, '#ff8a3d', { s: 0.95 });
  visitor.add(rb(0.3, 0.36, 0.2, 0.07), '#2f62ff', [0, 0.56, -0.17]);
  plot.put(visitor.mesh(), 0.5, 1.45, Math.PI - 0.3, TOP - 0.06);
  plot.finish();
}

/** A sandbank with one palm tree and nothing to do. */
function sandbank(stage: Stage) {
  const plot = island(stage, ISLANDS.sandbank, 3, 7);
  palm(plot, -0.5, -0.5, 0.4, 1.45);
  palm(plot, 0.95, -0.9, 3.6, 1.1);
  const k = new Kit()
    .add(rb(1.1, 0.04, 0.6, 0.02), '#2fb0a0', [0, 0.03, 0])
    .add(rb(0.24, 0.045, 0.61, 0.02), WHITE, [0.15, 0.03, 0])
    .rod([-0.75, 0, -0.35], [-0.6, 1.25, -0.35], 0.03, WHITE);
  for (let i = 0; i < 8; i++)
    k.add(
      new THREE.SphereGeometry(0.75, 4, 5, (i / 8) * TAU, TAU / 8, 0, 1.05),
      i % 2 ? '#e8527a' : WHITE,
      [-0.62, 0.65, -0.35],
      [0, 0, -0.1],
    );
  k.add(sph(0.2, 16, 12), '#ffd23f', [0.95, 0.2, 0.25]);
  plot.put(k.mesh(), 0.45, 1, 0.15, TOP - 0.05);
  plot.finish();
}

/** Whales swim under the title. They are as dark as the deep water, so the words stay easy to read. */
function whales(stage: Stage) {
  const BACK = '#1c5f97';
  const spots = [
    { r: 7.6, a: 0.4, size: 1.35, speed: 0.045 },
    { r: 9, a: 3.3, size: 1, speed: 0.04 },
    { r: 4.2, a: 4.6, size: 0.8, speed: 0.06 },
  ];
  const plot = new Plot(stage, { u: 0, v: (Math.PI / 2) * R, size: 11 }, 2, WATER_LEVEL);
  for (const { r, a, size, speed } of spots) {
    const body = new Kit()
      .add(sph(1, 26, 14), BACK, [0, 0, 0], [0, 0, 0], [1.6, 0.62, 0.72])
      .add(sph(0.94, 24, 12), '#3a83ba', [0.08, -0.08, 0], [0, 0, 0], [1.62, 0.6, 0.74])
      .add(cone(0.16, 0.34, 10), BACK, [-0.5, 0.62, 0], [0, 0, 0.5]);
    for (const s of [-1, 1]) body.add(sph(0.05, 8, 6), '#0f2f4f', [1.24, 0.12, s * 0.42]);
    const whale = body.mesh();
    const tail = new Kit().add(sph(0.36, 14, 10), BACK, [-0.35, 0, 0], [0, 0, 0], [1.6, 0.55, 0.6]);
    for (const s of [-1, 1])
      tail.add(sph(0.36, 14, 8), BACK, [-0.92, 0.1, s * 0.34], [0, s * 0.7, 0], [0.75, 0.2, 1.25]);
    const fluke = tail.mesh();
    fluke.position.set(-1.35, 0.05, 0);
    whale.add(fluke);
    whale.scale.setScalar(size);
    const spout = [0, 1, 2].map((i) => {
      const drop = new Kit().add(sph(0.16 - i * 0.02, 10, 8), '#bfeaf8').mesh(false);
      drop.visible = false;
      whale.add(drop);
      return drop;
    });
    let blow = 0;
    const swimmer = new THREE.Group().add(stage.springy(whale, () => (blow = 1)));
    plot.object.add(swimmer);
    stage.ticks.push((dt, now) => {
      const t = stage.calm ? 0 : now;
      const q = a + t * speed;
      plot.pose(
        swimmer,
        Math.cos(q) * r,
        Math.sin(q) * r,
        -q - Math.PI / 2,
        -0.12 + Math.sin(t * 0.7 + a) * 0.16,
      );
      fluke.rotation.z = Math.sin(t * 1.6 + a) * 0.28;
      blow = Math.max(0, blow - dt * 0.8);
      spout.forEach((drop, i) => {
        drop.visible = blow > 0;
        const k = 1 - blow;
        const up = Math.sin(k * Math.PI);
        const at: Triple = [
          0.7 + (i - 1) * k * 0.7,
          0.6 + up * (1.5 - Math.abs(i - 1) * 0.35),
          (i % 2) * k * 0.3,
        ];
        drop.position.set(...at);
      });
    });
  }
  plot.finish();
}

/** An ocean liner that goes from island to island. */
function liner(stage: Stage) {
  const route = 12.4;
  const plot = new Plot(stage, { u: 0, v: (Math.PI / 2) * R, size: route + 2 }, 2.4, WATER_LEVEL);
  const HULL = '#1d3a63';
  const k = new Kit()
    .add(sph(1, 28, 12), HULL, [0, 0.18, 0], [0, 0, 0], [2, 0.42, 0.5])
    .add(rb(3, 0.12, 0.72, 0.05), '#e8372c', [0, 0.5, 0])
    .add(rb(2.3, 0.3, 0.62, 0.06), '#f3e8d6', [-0.05, 0.7, 0])
    .add(rb(1.6, 0.26, 0.5, 0.06), WHITE, [-0.05, 0.96, 0]);
  for (let i = 0; i < 3; i++)
    k.add(cyl(0.14, 0.16, 0.42, 14), '#e8372c', [-0.6 + i * 0.5, 1.28, 0], [0, 0, 0.12]).add(
      cyl(0.145, 0.145, 0.1, 14),
      '#23283d',
      [-0.63 + i * 0.5, 1.49, 0],
      [0, 0, 0.12],
    );
  for (const s of [-1, 1])
    for (let i = 0; i < 8; i++)
      k.add(box(0.13, 0.12, 0.02), lit('#4a8fc0', '#ffdf98'), [-0.95 + i * 0.27, 0.72, s * 0.315]);
  const ship = new THREE.Group().add(stage.springy(k.mesh()));
  plot.object.add(ship);
  stage.ticks.push((_, now) => {
    const t = stage.calm ? 0 : now;
    const a = 2.3 - t * 0.022;
    plot.pose(ship, Math.cos(a) * route, Math.sin(a) * route, Math.PI / 2 - a, 0.02);
    ship.rotateX(Math.sin(t * 0.8) * 0.05);
  });
  plot.finish();
}
