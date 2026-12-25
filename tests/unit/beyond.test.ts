import * as THREE from 'three';
import { beforeAll, describe, expect, test } from 'vitest';
import type { SceneText } from '@/content/schema';
import { buildFarSide, buildOcean } from '@/scene/beyond';
import { ISLANDS, isDry } from '@/scene/beyond/islands';
import { ground } from '@/scene/land';
import { FAR, FAR_LEVEL, R, anglesOf, direction } from '@/scene/planet';
import { Stage } from '@/scene/stage';

const finish = (job: Generator<void>) => {
  while (!job.next().done);
};
const newStage = (calm = false) => new Stage({} as SceneText, { display: 'x', body: 'x' }, calm);
const spot = ({ u, v }: { u: number; v: number }) => direction(u / R, v / R);
/** Points on the ground in a ring round a place. */
const ring = (site: { u: number; v: number }, distance: number) => {
  const up = spot(site);
  const right = new THREE.Vector3(up.y, -up.x, up.z + 1).cross(up).normalize();
  const angle = distance / R;
  return Array.from({ length: 48 }, (_, i) => {
    const way = right.clone().applyAxisAngle(up, (i / 48) * Math.PI * 2);
    return up.clone().multiplyScalar(Math.cos(angle)).addScaledVector(way, Math.sin(angle));
  });
};

describe('the places away from the road', () => {
  test('a direction gives back the angles it was made from', () => {
    for (const [a, t] of [
      [0.4, 0.2],
      [-2.9, -1.3],
      [3, 1.5],
    ] as const) {
      const [a2, t2] = anglesOf(direction(a, t));
      expect(a2).toBeCloseTo(a);
      expect(t2).toBeCloseTo(t);
    }
  });

  test.each(Object.entries(ISLANDS))('%s has water all round it', (_, site) => {
    for (const p of ring(site, site.size + 0.6)) expect(ground(...anglesOf(p))[1]).toBeGreaterThan(0.6);
    for (const p of ring(site, site.size + 0.6)) expect(isDry(p)).toBe(false);
    for (const p of ring(site, site.size * 0.8)) expect(isDry(p)).toBe(true);
  });

  test.each(Object.entries(FAR))('%s stands on level, dry ground', (_, site) => {
    for (const share of [0, 0.5, 0.95])
      for (const p of ring(site, site.size * share)) {
        const [height, shore] = ground(...anglesOf(p));
        expect(height).toBeCloseTo(FAR_LEVEL);
        expect(shore).toBeLessThan(-0.6);
      }
  });

  test('no two islands touch', () => {
    const all = Object.values(ISLANDS);
    for (const [i, a] of all.entries())
      for (const b of all.slice(i + 1))
        expect(spot(a).angleTo(spot(b)) * R).toBeGreaterThan(a.size + b.size + 1.2);
  });
});

describe.each([false, true])('with less motion %s', (calm) => {
  const stage = newStage(calm);
  beforeAll(() => {
    finish(buildOcean(stage));
    finish(buildFarSide(stage));
  });
  /** The big parts, one for each place. */
  const shown = () => stage.world.children.filter((o) => o.visible).length;

  test('every shape stays in one piece while it moves and is clicked', () => {
    for (const { hit } of stage.picks) hit();
    for (let i = 0; i < 120; i++) for (const tick of stage.ticks) tick(0.05, i * 0.05);
    stage.world.updateMatrixWorld(true);
    stage.world.traverse((o) => {
      expect(o.matrixWorld.elements.every(Number.isFinite)).toBe(true);
      if (!(o instanceof THREE.Mesh)) return;
      for (const { array } of Object.values(
        (o.geometry as THREE.BufferGeometry).attributes,
      ) as THREE.BufferAttribute[])
        expect(array.every(Number.isFinite)).toBe(true);
    });
  });

  test('none of it belongs to a stop, so a click there never starts the ride', () => {
    expect(stage.picks.length).toBeGreaterThan(50);
    expect(stage.picks.filter((p) => p.stretch !== undefined)).toEqual([]);
  });

  test('everything that shows itself off stands on the ground, so it bounces there', () => {
    expect(stage.tricks.length).toBeGreaterThan(8);
    stage.world.updateMatrixWorld(true);
    for (const { object } of stage.tricks) {
      const height = object.getWorldPosition(new THREE.Vector3()).length() - R;
      expect(Math.abs(height)).toBeLessThan(1.5);
    }
  });

  test('the ride never draws it', () => {
    const front = new THREE.Vector3(0, 0, 1);
    stage.showNearSide(0, front);
    stage.showNearSide(0, null);
    expect(shown()).toBe(0);
  });

  test('from space only the side that faces the viewer is drawn, after everything was drawn once', () => {
    const fresh = newStage(calm);
    finish(buildOcean(fresh));
    finish(buildFarSide(fresh));
    const count = () => fresh.world.children.filter((o) => o.visible).length;
    const all = fresh.world.children.length;
    const front = new THREE.Vector3(0, 0, 1);
    fresh.showNearSide(0, front);
    expect(count()).toBe(all);
    fresh.showNearSide(0, front);
    const near = count();
    fresh.showNearSide(0, front.negate());
    const far = count();
    expect(near).toBeGreaterThan(0);
    expect(far).toBeGreaterThan(0);
    // Tall things close to the edge count for both sides, but neither side needs everything.
    expect(near).toBeLessThan(all);
    expect(far).toBeLessThan(all);
  });
});
