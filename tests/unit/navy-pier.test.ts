import * as THREE from 'three';
import { beforeAll, describe, expect, test } from 'vitest';
import type { SceneText } from '@/content/schema';
import { ground } from '@/scene/land';
import { buildNavyPier } from '@/scene/places/navy-pier';
import { anglesOf } from '@/scene/planet';
import { Stage } from '@/scene/stage';

const stage = new Stage({} as SceneText, { display: 'x', body: 'x' }, false);
let cabins: THREE.InstancedMesh;
let pier: THREE.Object3D;

beforeAll(() => {
  const job = buildNavyPier(stage.spot(6));
  while (!job.next().done);
  stage.world.traverse((o) => {
    if (o instanceof THREE.InstancedMesh) cabins ??= o;
  });
  pier = cabins.parent!.parent!;
  stage.world.updateMatrixWorld(true);
});

/** How far past the waterline a point on the deck is. Negative is dry land. */
const pastShore = (x: number) => {
  const [a, t] = anglesOf(pier.localToWorld(new THREE.Vector3(x, 0, 0)).normalize());
  return ground(a, t)[1];
};

describe('Navy Pier', () => {
  test('starts on the shore and ends out in the lake', () => {
    expect(pastShore(4.3)).toBeLessThan(0);
    expect(pastShore(0)).toBeGreaterThan(0.9);
    expect(pastShore(-3.3)).toBeGreaterThan(1.5);
  });

  test('has a wheel with 42 cabins that stay upright and in place on the rim while it turns', () => {
    const at = (i: number) => {
      const m = new THREE.Matrix4();
      cabins.getMatrixAt(i, m);
      const turn = new THREE.Quaternion();
      const position = new THREE.Vector3();
      m.decompose(position, turn, new THREE.Vector3());
      return { position, turn };
    };
    expect(cabins.count).toBe(42);
    const before = at(0).position;
    for (const tick of stage.ticks) tick(0.016, 7);
    expect(at(0).position.distanceTo(before)).toBeGreaterThan(0.5);
    for (let i = 0; i < 42; i++) {
      const { position, turn } = at(i);
      expect(position.length()).toBeCloseTo(before.length(), 5);
      expect(turn.angleTo(new THREE.Quaternion())).toBeCloseTo(0, 5);
      // Neighbors never touch. A cabin is 0.12 wide.
      expect(position.distanceTo(at((i + 1) % 42).position)).toBeGreaterThan(0.15);
    }
  });

  test('has no broken shapes, and nothing sinks to the bottom of the lake but the piles', () => {
    pier.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      const { array } = o.geometry.attributes.position as THREE.BufferAttribute;
      expect(array.every(Number.isFinite)).toBe(true);
      o.geometry.computeBoundingBox();
      expect(o.geometry.boundingBox!.min.y).toBeGreaterThan(-1.4);
    });
  });
});
