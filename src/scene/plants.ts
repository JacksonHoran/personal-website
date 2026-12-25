import * as THREE from 'three';
import { Kit, WHITE, cap, cyl, lathe, outline, sph } from './kit';
import { CORN_START, ground, isCornRow, nearestZone } from './land';
import { INK, PAINT } from './materials';
import { TAU, seeded } from './math';
import { ARC, GAP, N, R, place, wrapU } from './planet';
import type { Stage } from './stage';

type Species = 'pine' | 'oak' | 'bush' | 'corn' | 'palm';
interface Plant {
  u: number;
  v: number;
  h: number;
  size: number;
  turn: number;
}

/** What grows on each stretch. Mixed woods have pines and oaks. */
// prettier-ignore
const WOODS: ReadonlyArray<'oak' | 'pine' | 'palm' | 'mix' | null> = [
  'oak', 'oak', 'oak', 'pine', null, null, null, 'oak', 'oak', 'mix', 'oak', 'oak', 'mix', 'palm', 'mix',
];
/** New England and the campus have a few trees in fall colors. */
const FALL_ZONES = new Set([0, 1, 2, 7]);
const GREENS = ['#5cc05a', '#6fce62', '#4fb35c', '#8ad465'];
const FALL = ['#f59a3c', '#f0703a', '#ffc23f'];
const BARK = '#8a5636';

const leaf = (k: Kit, x: number, y: number, z: number, r: number) => k.add(sph(r, 14, 9), WHITE, [x, y, z]);

export const SHAPES: Record<Species, () => Kit> = {
  pine() {
    const k = new Kit().add(cyl(0.07, 0.1, 0.4, 10), BARK, [0, 0.2, 0]);
    const tiers = [
      [0.52, 0.28, 0.95, '#2a8f68'],
      [0.42, 0.72, 0.85, '#33a173'],
      [0.29, 1.14, 0.75, '#41b380'],
    ] as const;
    for (const [r, y, h, color] of tiers)
      k.add(
        lathe(
          [
            [0.001, 0.04],
            [r * 0.55, 0],
            [r * 0.94, 0.02],
            [r, 0.07],
            [r * 0.72, h * 0.36],
            [r * 0.4, h * 0.7],
            [0.04, h],
            [0.001, h + 0.01],
          ],
          16,
        ),
        color,
        [0, y, 0],
      );
    return k;
  },
  oak() {
    const k = new Kit()
      .add(cyl(0.07, 0.11, 0.7, 10), BARK, [0, 0.35, 0])
      .rod([0, 0.5, 0], [0.22, 0.85, 0.05], 0.04, BARK);
    leaf(k, 0, 1.12, 0, 0.47);
    leaf(k, 0.36, 0.98, 0.1, 0.32);
    leaf(k, -0.35, 0.95, 0.06, 0.33);
    leaf(k, 0.1, 1.46, 0.02, 0.3);
    leaf(k, -0.06, 0.92, 0.3, 0.28);
    return k;
  },
  bush() {
    const k = new Kit();
    leaf(k, 0, 0.14, 0, 0.25);
    leaf(k, 0.24, 0.1, 0.05, 0.18);
    leaf(k, -0.22, 0.1, 0.03, 0.19);
    return k;
  },
  corn: () =>
    new Kit()
      .add(cap(0.05, 0.5), '#6fae3f', [0, 0.3, 0])
      .add(cap(0.055, 0.12), '#ffd23f', [0.03, 0.5, 0.03])
      .add(sph(0.1, 8, 6), '#5d9c36', [0.1, 0.3, 0], [0, 0, 0.7], [1.4, 0.25, 0.5])
      .add(sph(0.1, 8, 6), '#5d9c36', [-0.1, 0.24, 0], [0, 0, -0.7], [1.4, 0.25, 0.5]),
  palm() {
    const k = new Kit();
    for (let i = 0; i < 6; i++)
      k.add(
        cyl(0.065, 0.085, 0.3, 12),
        i % 2 ? '#b98352' : '#a87445',
        [Math.sin(i * 0.24) * 0.22, 0.14 + i * 0.27, 0],
        [0, 0, -0.14 - i * 0.03],
      );
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * TAU;
      for (let j = 0; j < 4; j++) {
        const reach = 0.16 + j * 0.19;
        k.add(
          sph(0.15, 10, 8),
          j % 2 ? '#37ab6a' : '#46bd78',
          [0.27 + Math.cos(a) * reach, 1.78 - (j - 0.6) ** 2 * 0.055, Math.sin(a) * reach],
          [0, -a, -0.12 - j * 0.24],
          [1.25, 0.28, 0.72 - j * 0.12],
        );
      }
    }
    for (const a of [0, 2, 4])
      k.add(sph(0.07, 10, 8), BARK, [0.27 + Math.cos(a) * 0.09, 1.68, Math.sin(a) * 0.09]);
    return k;
  },
};

/** Grows the woods and fields around the landmarks. Run it last, once every clearing is known. */
export function* buildPlants(stage: Stage) {
  const random = seeded(77);
  const beds: Record<Species, Plant[]> = { pine: [], oak: [], bush: [], corn: [], palm: [] };
  const taken: [u: number, v: number][] = [];

  /** The height of the ground if something can grow here. */
  const soil = (u: number, v: number, gap: number) => {
    const [h, shore] = ground(u / R, v / R);
    if (shore > -0.55 || Math.abs(v) < 1.55) return null;
    for (const [a, b, c, d] of stage.clearings)
      if (Math.abs(wrapU(u - (a + b) / 2)) < (b - a) / 2 && v > c && v < d) return null;
    if (taken.some((q) => Math.hypot(wrapU(q[0] - u), q[1] - v) < gap)) return null;
    return h;
  };

  // The order of random() calls decides where every tree stands. Keep it.
  for (let i = 0; i < 3800 && taken.length <= 430; i++) {
    const u = random() * ARC;
    const v = random() < 0.66 ? -1.6 - random() * 12 : 1.6 + random() * 9;
    const wood = WOODS[nearestZone(u)];
    if (!wood) continue;
    let species: Species = wood === 'mix' ? (random() < 0.5 ? 'pine' : 'oak') : wood;
    if (wood === 'oak' && random() < 0.12) species = 'pine';
    // In front of the road only low bushes grow, so nothing hides the rider.
    const low = (v > 0 && v < 6) || random() < 0.2;
    if (v > 0 && (random() < 0.5 || v < 2.3)) continue;
    const h = soil(u, v, wood === 'pine' ? 0.85 : 1.35);
    if (h === null) continue;
    taken.push([u, v]);
    beds[low ? 'bush' : species].push({
      u,
      v,
      h,
      size: (low ? 0.9 : 0.82) + random() * 0.65,
      turn: random() * 6,
    });
    if (i % 200 === 0) yield;
  }
  for (let i = 0; i < 26; i++)
    for (let j = 0; j < 6; j++) {
      const u = CORN_START + i * 0.34;
      const v = -3.95 - j * 0.42;
      if (!isCornRow(u)) continue;
      const h = soil(u, v, 0.1);
      if (h !== null)
        beds.corn.push({
          u: u + (random() - 0.5) * 0.08,
          v,
          h,
          size: 0.95 + random() * 0.3,
          turn: random() * 6,
        });
    }

  const leafColor = (species: Species, u: number, i: number) => {
    if (species !== 'oak' && species !== 'bush') return WHITE;
    const fall = FALL_ZONES.has(nearestZone(u)) && random() < 0.38 && species === 'oak';
    return fall ? FALL[i % 3]! : GREENS[i % 4]!;
  };
  const pose = new THREE.Object3D();
  for (const species of ['pine', 'oak', 'bush', 'corn', 'palm'] as const) {
    const g = SHAPES[species]().geometry();
    // One batch per stretch, so the far side of the planet can be skipped.
    for (let part = 0; part < N; part++) {
      const plants = beds[species].filter((q) => Math.floor((((q.u % ARC) + ARC) % ARC) / GAP) % N === part);
      if (!plants.length) continue;
      const trees = new THREE.InstancedMesh(g, PAINT, plants.length);
      const ink = outline(new THREE.InstancedMesh(g, INK, plants.length));
      trees.castShadow = trees.receiveShadow = true;
      plants.forEach(({ u, v, h, size, turn }, i) => {
        place(pose, u, v, h - 0.03).rotateY(turn);
        pose.scale.setScalar(size);
        pose.updateMatrix();
        trees.setMatrixAt(i, pose.matrix);
        trees.setColorAt(i, new THREE.Color(leafColor(species, u, i)));
      });
      ink.instanceMatrix = trees.instanceMatrix;
      trees.frustumCulled = ink.frustumCulled = false;
      stage.world.add(trees, ink);
      stage.addOutline(ink);
      for (const o of [trees, ink]) stage.grow(o, 0.9);
      stage.addChunk(((part + 0.5) * GAP) / R, 0.62, trees, ink);
    }
    yield;
  }
}
