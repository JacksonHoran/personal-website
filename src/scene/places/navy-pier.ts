import * as THREE from 'three';
import {
  Kit,
  type Triple,
  WHITE,
  along,
  box,
  cone,
  cyl,
  disc,
  dome,
  extrude,
  lathe,
  lit,
  outline,
  plane,
  rb,
  sph,
} from '../kit';
import { INK, PAINT } from '../materials';
import { TAU } from '../math';
import { R } from '../planet';
import type { Spot } from '../stage';

/**
 * Navy Pier. It leaves the shore at the entrance hall and ends in the lake at the ballroom, with everything
 * in between in its real order. Here x runs from the lake to the shore, and y = 0 is the deck.
 */

const BRICK = '#b9684b';
const TRIM = '#f4e6cb';
const TILE = '#8f4636';
const STEEL = '#fbfcff';
const LAMP = lit('#fff6dc', '#ffe6a3');
const PANE = lit('#4c6a86', '#ffd98a');

const LENGTH = 6.7;
const WIDTH = 1.7;

/** The Centennial Wheel has 42 cabins on 21 spokes, and its hub is a little over halfway up. */
const CABINS = 42;
const SPOKES = 21;
const HUB = [0.3, 1.5, -0.1] as const;
const RIM = 1.1;
const CABIN_REACH = 1.17;

/** Thin parts, seen from far away, make do with a few sides. */
const hoop = (r: number, tube: number, pieces: number, arc = TAU) =>
  new THREE.TorusGeometry(r, tube, 4, pieces, arc);
const bulb = (r: number) => new THREE.OctahedronGeometry(r);
function bar(k: Kit, a: Triple, b: Triple, r: number, color = STEEL) {
  const { length, matrix } = along(a, b);
  k.raw(new THREE.CylinderGeometry(r, r, length, 4, 1, true), color, matrix);
}

/** A window or a door with a round top. */
function arch(k: Kit, x: number, y: number, z: number, w: number, h: number, turn = 0) {
  const top = new THREE.CircleGeometry(w / 2, 8, 0, Math.PI);
  k.add(plane(w, h), PANE, [x, y + h / 2, z], [0, turn, 0]).add(top, PANE, [x, y + h, z], [0, turn, 0]);
}

function flag(k: Kit, x: number, y: number, z: number, pole: number) {
  const top = y + pole;
  k.rod([x, y, z], [x, top, z], 0.011, '#dfe5ee', 6)
    .add(box(0.17, 0.11, 0.012), '#e8372c', [x - 0.09, top - 0.06, z])
    .add(box(0.171, 0.02, 0.016), WHITE, [x - 0.09, top - 0.045, z])
    .add(box(0.171, 0.02, 0.016), WHITE, [x - 0.09, top - 0.088, z])
    .add(box(0.075, 0.06, 0.02), '#2b4a9b', [x - 0.042, top - 0.036, z]);
}

/** One of the four brick towers. The entrance hall has two, and so has the ballroom. */
function brickTower(k: Kit, x: number, z: number, h: number) {
  const w = 0.3;
  k.add(rb(w, h, w, 0.02), BRICK, [x, h / 2, z])
    .add(rb(w + 0.05, 0.05, w + 0.05, 0.015), TRIM, [x, h * 0.6, z])
    .add(rb(w + 0.07, 0.06, w + 0.07, 0.015), TRIM, [x, h, z])
    .add(cone(0.24, 0.17, 4), TILE, [x, h + 0.11, z], [0, Math.PI / 4, 0]);
  const out = w / 2 + 0.008;
  for (const [dx, dz, turn] of [
    [0, out, 0],
    [out, 0, Math.PI / 2],
    [-out, 0, -Math.PI / 2],
    [0, -out, Math.PI],
  ] as const)
    arch(k, x + dx, h * 0.68, z + dz, 0.14, 0.12, turn);
  flag(k, x, h + 0.16, z, 0.34);
}

function deck(k: Kit) {
  // The long parts are cut into pieces, so they can follow the curve of the planet.
  const slab = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d, 14, 1, 2);
  k.add(slab(LENGTH, 0.1, WIDTH), '#e9dcc4', [0, -0.05, 0])
    .add(slab(LENGTH + 0.05, 0.1, WIDTH + 0.05), '#a98a68', [0, -0.14, 0])
    .add(slab(LENGTH - 0.1, 0.016, 0.34), '#cdb692', [0, 0.004, 0.62])
    // The way in slopes down over the beach until the ground covers it.
    .add(slab(1.5, 0.08, 0.7), '#eddfc7', [LENGTH / 2 + 0.7, -0.085, -0.2], [0, 0, -0.07]);
  for (let i = 0; i < 13; i++)
    for (const z of [-0.74, 0.74]) {
      const x = -3.2 + i * 0.5;
      k.rod([x, -0.15, z], [x, -0.9, z], 0.045, '#7d6048', 7);
    }
  for (let i = 0; i < 6; i++) {
    const x = -2.9 + i * 1.06;
    k.rod([x, 0, 0.77], [x, 0.3, 0.77], 0.012, '#3d4668', 6).add(sph(0.036, 8, 6), LAMP, [x, 0.32, 0.77]);
  }
}

function entranceHall(k: Kit) {
  const [x, z] = [2.62, -0.12];
  k.add(rb(1, 0.52, 1.2, 0.03), BRICK, [x, 0.26, z])
    .add(rb(1.05, 0.06, 1.25, 0.02), TRIM, [x, 0.53, z])
    .add(rb(0.62, 0.16, 0.8, 0.03), '#d8c6a6', [x - 0.1, 0.62, z]);
  for (let i = 0; i < 4; i++) arch(k, x - 0.36 + i * 0.2, 0.1, z + 0.608, 0.12, 0.2);
  for (let i = 0; i < 3; i++) arch(k, x + 0.508, 0.02, z - 0.2 + i * 0.2, 0.15, 0.24, Math.PI / 2);
  for (const side of [-1, 1]) brickTower(k, x + 0.37, z + side * 0.47, 1.06);
}

/** An indoor garden under a round glass roof. */
function crystalGardens(k: Kit) {
  const [x, z, r, length] = [1.68, -0.24, 0.36, 0.72];
  k.add(cyl(r, r, length, 24), lit('#a6e0e4', '#c9f5d8'), [x, 0.2, z], [0, 0, Math.PI / 2]).add(
    box(length, 0.2, r * 2),
    lit('#8fd0d8', '#b5ecc6'),
    [x, 0.1, z],
  );
  for (let i = 0; i < 5; i++)
    k.add(hoop(r + 0.004, 0.013, 14, Math.PI), STEEL, [x - 0.34 + i * 0.17, 0.2, z], [0, Math.PI / 2, 0]);
  for (const a of [0.5, 1.05, Math.PI / 2, 2.1, 2.65]) {
    const [y, w] = [0.2 + Math.sin(a) * (r + 0.004), z + Math.cos(a) * (r + 0.004)];
    k.rod([x - 0.36, y, w], [x + 0.36, y, w], 0.009, STEEL, 5);
  }
}

/** The platform the wheel stands on, with the wide steps that lead up to it, and its six legs. */
function wheelStand(k: Kit) {
  const [x, y, z] = HUB;
  const top = 0.18;
  k.add(rb(1.62, top, 1.02, 0.03), '#d9cbb0', [x, top / 2, z]);
  for (let i = 0; i < 3; i++)
    k.add(box(0.8, 0.045 * (3 - i), 0.05), i % 2 ? '#f3ead8' : '#e4d7bf', [
      x,
      0.0225 * (3 - i),
      z + 0.535 + i * 0.05,
    ]);
  for (const side of [-1, 1]) {
    const axle = [x, y, z + side * 0.2] as const;
    for (const dx of [-0.62, 0.62]) k.rod([x + dx, top, z + side * 0.32], axle, 0.036, STEEL, 10);
    k.rod([x, top, z + side * 0.47], axle, 0.03, STEEL, 10);
  }
  k.rod([x, y, z - 0.24], [x, y, z + 0.24], 0.06, '#dfe5ee', 14)
    .add(rb(0.74, 0.05, 0.5, 0.02), '#2456b8', [x, top + 0.025, z])
    .add(rb(0.16, 0.13, 0.12, 0.02), STEEL, [x + 0.6, top + 0.065, z + 0.34])
    .add(rb(0.2, 0.03, 0.16, 0.01), '#2456b8', [x + 0.6, top + 0.145, z + 0.34]);
}

/** The carousel, and the stage under its white tent. */
function park(k: Kit) {
  const [x, z] = [-0.86, 0.12];
  k.add(cyl(0.25, 0.27, 0.05, 20), '#d8a24a', [x, 0.025, z]).add(cyl(0.07, 0.07, 0.3, 12), '#f4e4cc', [
    x,
    0.18,
    z,
  ]);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    const [px, pz] = [x + Math.cos(a) * 0.2, z + Math.sin(a) * 0.2];
    k.rod([px, 0.05, pz], [px, 0.32, pz], 0.008, '#ffd23f', 5).add(
      rb(0.07, 0.05, 0.035, 0.015),
      i % 2 ? '#ffffff' : '#c98a6a',
      [px, 0.15 + (i % 3) * 0.03, pz],
      [0, -a - Math.PI / 2, 0],
    );
  }
  // Each stripe of the roof is a slice of its own, so the colors do not run into each other.
  for (let i = 0; i < 12; i++)
    k.add(
      lathe(
        [
          [0.29, 0],
          [0.29, 0.05],
          [0.12, 0.13],
          [0.001, 0.22],
        ],
        2,
        (i / 12) * TAU,
        TAU / 12,
      ),
      i % 2 ? '#e8372c' : '#fff8ea',
      [x, 0.3, z],
    );
  k.add(sph(0.035, 10, 8), LAMP, [x, 0.54, z]);

  for (const [dx, h] of [
    [-0.72, 0.5],
    [-1.06, 0.42],
  ] as const)
    k.add(
      lathe(
        [
          [0.27, 0.16],
          [0.13, 0.25],
          [0.05, 0.36],
          [0.012, h],
        ],
        8,
      ),
      lit('#ffffff', '#cfd8ff'),
      [dx, 0, -0.52],
    ).rod([dx, 0, -0.52], [dx, h + 0.08, -0.52], 0.012, '#8c93b8', 6);
}

function festivalHall(k: Kit) {
  const [x, z, length] = [-1.83, -0.18, 1];
  k.add(rb(length, 0.34, 1, 0.02), '#efe2ca', [x, 0.17, z]).add(
    rb(length + 0.02, 0.05, 1.02, 0.01),
    '#4f86b8',
    [x, 0.32, z],
  );
  for (let i = 0; i < 3; i++)
    k.add(
      cyl(0.165, 0.165, 1, 18),
      '#dfe9ef',
      [x - 0.333 + i * 0.333, 0.34, z],
      [Math.PI / 2, 0, 0],
      [1, 1, 0.8],
    );
  for (let i = 0; i < 6; i++) k.add(plane(0.11, 0.15), PANE, [x - 0.41 + i * 0.164, 0.15, z + 0.508]);
}

/** The round ballroom at the end of the pier, with a tower on either side. */
function ballroom(k: Kit) {
  const [x, z, r] = [-2.76, -0.1, 0.46];
  k.add(rb(0.44, 0.48, 1, 0.02), BRICK, [x + 0.24, 0.24, z])
    .add(cyl(r, r, 0.44, 28), BRICK, [x, 0.22, z])
    .add(cyl(r + 0.03, r + 0.03, 0.05, 28), TRIM, [x, 0.45, z])
    .add(dome(r - 0.01), '#a9bdb9', [x, 0.47, z], [0, 0, 0], [1, 0.82, 1])
    .add(cyl(0.07, 0.08, 0.1, 12), TRIM, [x, 0.87, z])
    .add(cone(0.1, 0.09, 12), TILE, [x, 0.96, z]);
  // Ribs run up the dome.
  for (let i = 0; i < 6; i++)
    k.add(
      hoop(r - 0.006, 0.01, 12, Math.PI),
      '#8ea5a1',
      [x, 0.47, z],
      [0, (i / 6) * Math.PI, 0],
      [1, 0.82, 1],
    );
  for (let i = 0; i < 9; i++) {
    // From the side facing the viewer round the end of the pier to the far side
    const a = (i / 8) * Math.PI;
    arch(k, x - Math.sin(a) * (r + 0.008), 0.09, z + Math.cos(a) * (r + 0.008), 0.12, 0.17, -a);
  }
  for (const side of [-1, 1]) brickTower(k, x + 0.36, z + side * 0.48, 0.92);
  for (let i = 0; i < 5; i++) flag(k, -3.27, 0, -0.62 + i * 0.32, 0.46);
}

function visitors(k: Kit) {
  const colors = ['#e8372c', '#ffd23f', '#2fb0a0', '#2f62ff', '#ff8a3c', '#7a4fc0'];
  const skins = ['#e8b48c', '#8d5a3a', '#f2c9a4'];
  // Where they are along the pier, and how far from the water. Some walk together.
  const spots = [2.4, 2.31, 1.76, 1.3, 1.2, 0.62, -0.1, -0.5, -0.59, -1.5, -2.05, -2.6, -2.69];
  spots.forEach((x, i) => {
    const z = 0.6 + ((i * 7) % 4) * 0.03;
    k.add(box(0.05, 0.08, 0.035), '#2c3a66', [x, 0.05, z])
      .add(cyl(0.026, 0.038, 0.11, 8), colors[i % colors.length]!, [x, 0.14, z])
      .add(sph(0.036, 8, 6), skins[i % skins.length]!, [x, 0.225, z])
      .add(sph(0.038, 8, 4), i % 3 ? '#4a2c20' : '#e0b04a', [x, 0.236, z - 0.007]);
  });
  for (const x of [1.95, 1.62, -1.35, -1.7])
    k.add(cyl(0.06, 0.05, 0.06, 10), '#f4e6cb', [x, 0.03, 0.48])
      .rod([x, 0.05, 0.48], [x, 0.16, 0.48], 0.014, '#8a5636', 6)
      .add(sph(0.1, 10, 7), '#5cbf62', [x, 0.24, 0.48]);
}

function* wheel(): Generator<void, THREE.Group> {
  const rims = new Kit().add(cyl(0.13, 0.13, 0.3, 20), '#2456b8', [0, 0, 0], [Math.PI / 2, 0, 0]);
  // Ink around bars this thin would turn the white steel gray.
  const lattice = new Kit();
  const at = (i: number, of: number, r: number, z: number): Triple => [
    Math.cos((i / of) * TAU) * r,
    Math.sin((i / of) * TAU) * r,
    z,
  ];
  const inner = RIM - 0.13;
  for (const z of [-0.1, 0.1]) {
    rims
      .add(hoop(RIM, 0.022, 63), lit(STEEL, '#9ad8ff'), [0, 0, z])
      .add(hoop(inner, 0.013, 63), STEEL, [0, 0, z])
      .add(disc(0.09, 20), lit(WHITE, '#a8e2ff'), [0, 0, z * 1.52], [0, z > 0 ? 0 : Math.PI, 0]);
    for (let i = 0; i < SPOKES; i++) {
      if (i % 7 === 0) yield;
      bar(lattice, at(i, SPOKES, 0.11, z), at(i, SPOKES, RIM, z), 0.013);
      // Between the spokes the two rings hold each other up.
      bar(lattice, at(i, SPOKES, inner, z), at(i + 0.5, SPOKES, RIM, z), 0.009);
      bar(lattice, at(i + 0.5, SPOKES, RIM, z), at(i + 1, SPOKES, inner, z), 0.009);
      // At night the wheel is a star of cool light.
      for (const [r, night] of [
        [0.3, '#5ab4ff'],
        [0.5, '#7fcbff'],
        [0.7, '#a8e2ff'],
        [0.9, '#ffffff'],
      ] as const)
        lattice.add(bulb(0.022), lit(WHITE, night), at(i, SPOKES, r, z * 1.12));
    }
  }
  for (let i = 0; i < CABINS; i++) bar(lattice, at(i, CABINS, RIM, -0.1), at(i, CABINS, RIM, 0.1), 0.01);
  return new THREE.Group().add(rims.mesh(), lattice.mesh(false));
}

/** All the cabins at once. They stay upright while the wheel turns. */
function cabins() {
  const shape = new Kit()
    .add(rb(0.12, 0.13, 0.17, 0.035), '#2456b8')
    .add(box(0.123, 0.05, 0.173), lit('#a5daf2', '#ffe7a8'), [0, 0.015, 0])
    .add(box(0.09, 0.02, 0.13), STEEL, [0, 0.07, 0])
    .geometry();
  const painted = new THREE.InstancedMesh(shape, PAINT, CABINS);
  painted.castShadow = painted.receiveShadow = true;
  const ink = outline(new THREE.InstancedMesh(shape, INK, CABINS));
  ink.instanceMatrix = painted.instanceMatrix;
  const spot = new THREE.Matrix4();
  const turn = (angle: number) => {
    for (let i = 0; i < CABINS; i++) {
      const a = angle + (i / CABINS) * TAU;
      painted.setMatrixAt(i, spot.makeTranslation(Math.cos(a) * CABIN_REACH, Math.sin(a) * CABIN_REACH, 0));
    }
    painted.instanceMatrix.needsUpdate = true;
  };
  turn(0);
  return { object: new THREE.Group().add(painted, ink), turn };
}

/** One of the sightseeing boats that wait along the pier. */
function tourBoat() {
  const k = new Kit()
    .add(
      extrude(
        [
          [-0.62, 0],
          [0.5, 0],
          [0.74, 0.17],
          [-0.66, 0.17],
        ],
        0.34,
      ),
      WHITE,
    )
    .add(box(1.24, 0.035, 0.35), '#2456b8', [-0.03, 0.1, 0])
    .add(rb(0.92, 0.14, 0.28, 0.02), STEEL, [-0.1, 0.24, 0])
    .add(rb(0.98, 0.025, 0.33, 0.01), '#e9eef6', [-0.1, 0.32, 0])
    .add(rb(0.56, 0.02, 0.3, 0.008), '#2456b8', [-0.22, 0.47, 0])
    .add(rb(0.18, 0.11, 0.2, 0.02), STEEL, [0.24, 0.38, 0]);
  for (const x of [-0.46, 0.02])
    for (const z of [-0.13, 0.13]) k.rod([x, 0.32, z], [x, 0.47, z], 0.008, STEEL, 5);
  for (const side of [-1, 1])
    for (let i = 0; i < 7; i++)
      k.add(
        plane(0.085, 0.07),
        PANE,
        [-0.47 + i * 0.123, 0.245, side * 0.146],
        [0, side > 0 ? 0 : Math.PI, 0],
      );
  return k.mesh();
}

export function* buildNavyPier(spot: Spot) {
  const { stage } = spot;
  const k = new Kit();
  for (const part of [
    deck,
    entranceHall,
    crystalGardens,
    wheelStand,
    park,
    festivalHall,
    ballroom,
    visitors,
  ]) {
    part(k);
    yield;
  }
  // The pier is long enough to feel the curve of the planet, so its ends come down to the water.
  const { position } = k;
  for (let i = 0; i < position.length; i += 3)
    position[i + 1]! -= (position[i]! ** 2 + position[i + 2]! ** 2) / (2 * R);
  const pier = k.mesh();
  yield;

  const turning = yield* wheel();
  yield;
  const cars = cabins();
  const boat = tourBoat();
  yield;
  turning.position.set(...HUB);
  cars.object.position.set(HUB[0], HUB[1] - 0.03, HUB[2]);
  boat.position.set(-1.1, -0.42, 1.3);
  pier.add(turning, cars.object, boat);
  // The entrance touches the beach, and the ballroom is furthest out.
  pier.rotation.y = 0.3;
  stage.ticks.push((_, t) => {
    if (stage.calm) return;
    turning.rotation.z = t * 0.15;
    cars.turn(t * 0.15);
    boat.rotation.x = Math.sin(t * 0.8) * 0.03;
    boat.position.y = -0.42 + Math.sin(t * 0.7) * 0.015;
  });
  spot.put(pier, 5.4, 4.95, 0.06);
}
