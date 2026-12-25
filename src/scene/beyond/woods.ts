import * as THREE from 'three';
import { outline } from '../kit';
import { ground } from '../land';
import { INK, PAINT } from '../materials';
import { seeded } from '../math';
import { ARC, FAR, R, direction, place } from '../planet';
import { SHAPES } from '../plants';
import type { Stage } from '../stage';

/** Middles of the gaps between the far places, as a part of the way round. */
const GROVES = [0.24, 0.5, 0.745, 0.985];
const COLORS = {
  oak: ['#5cc05a', '#6fce62', '#4fb35c', '#8ad465', '#ffc23f'],
  pine: ['#ffffff'],
  bush: ['#6fce62', '#58ba5e', '#8ad465'],
};

/** The woods on the far side fill the gaps between the places there. */
export function* buildWoods(stage: Stage) {
  const places = Object.values(FAR).map((p) => ({ at: direction(p.u / R, p.v / R), size: p.size }));
  const random = seeded(31);
  const shapes = {
    oak: SHAPES.oak().geometry(),
    pine: SHAPES.pine().geometry(),
    bush: SHAPES.bush().geometry(),
  };
  const taken: THREE.Vector3[] = [];
  const pose = new THREE.Object3D();
  for (const [g, part] of GROVES.entries()) {
    const beds: Record<keyof typeof shapes, THREE.Matrix4[]> = { oak: [], pine: [], bush: [] };
    for (let i = 0; i < 260; i++) {
      const u = (part + (random() - 0.5) * 0.24) * ARC;
      const v = -13.4 - random() * 11.5;
      const kind = random();
      const size = 0.85 + random() * 0.75;
      const turn = random() * 6;
      const d = direction(u / R, v / R);
      if (places.some((p) => d.angleTo(p.at) * R < p.size + 0.9)) continue;
      if (taken.some((q) => d.angleTo(q) * R < 1.45)) continue;
      const [h, shore] = ground(u / R, v / R);
      if (shore > -0.8) continue;
      taken.push(d);
      place(pose, u, v, h - 0.04).rotateY(turn);
      pose.scale.setScalar(size);
      pose.updateMatrix();
      // Pines keep together, and so do the leafy trees.
      const pines = Math.sin(d.x * 9 + 1) * Math.cos(d.y * 8) > 0;
      beds[kind < 0.22 ? 'bush' : pines ? 'pine' : 'oak'].push(pose.matrix.clone());
    }
    const grove = new THREE.Group();
    for (const kind of ['oak', 'pine', 'bush'] as const) {
      const spots = beds[kind];
      if (!spots.length) continue;
      const trees = new THREE.InstancedMesh(shapes[kind], PAINT, spots.length);
      const ink = outline(new THREE.InstancedMesh(shapes[kind], INK, spots.length));
      trees.castShadow = trees.receiveShadow = true;
      spots.forEach((m, i) => {
        trees.setMatrixAt(i, m);
        trees.setColorAt(i, new THREE.Color(COLORS[kind][(i * 7 + g) % COLORS[kind].length]!));
      });
      ink.instanceMatrix = trees.instanceMatrix;
      trees.frustumCulled = ink.frustumCulled = false;
      grove.add(trees, ink);
      stage.addOutline(ink);
    }
    stage.world.add(grove);
    stage.addRegion(grove, direction(part * Math.PI * 2, -19.5 / R), 9, 2.5);
    yield;
  }
}
