import * as THREE from 'three';
import { expect, test } from 'vitest';
import type { SceneText } from '@/content/schema';
import { Kit, WHITE, box } from '@/scene/kit';
import { Stage } from '@/scene/stage';

const newStage = (calm = false) => new Stage({} as SceneText, { display: 'x', body: 'x' }, calm);
const house = () => new Kit().add(box(1, 1, 1), WHITE).mesh();

test('landmarks grow while the planet is being built, and end up at their own size', () => {
  const stage = newStage();
  stage.opening = true;
  const anchor = stage.spot(2).put(house(), 0, -3);
  const cloud = new THREE.Group();
  cloud.scale.setScalar(1.4);
  stage.grow(cloud);
  expect(anchor.scale.x).toBeLessThan(0.05);
  const sizes: number[] = [];
  for (let i = 0; i < 60; i++) {
    stage.growUp(1 / 60);
    sizes.push(anchor.scale.x);
  }
  expect(sizes[10]).toBeGreaterThan(sizes[2]!);
  // It goes a little past the end, and then stays put.
  expect(Math.max(...sizes)).toBeGreaterThan(1);
  expect(Math.max(...sizes)).toBeLessThan(1.15);
  expect(anchor.scale.x).toBeCloseTo(1, 10);
  expect(cloud.scale.x).toBeCloseTo(1.4, 10);
});

test('nothing grows once the planet is done, or for visitors who asked for less motion', () => {
  expect(newStage().spot(2).put(house(), 0, -3).scale.x).toBe(1);
  const calm = newStage(true);
  calm.opening = true;
  expect(calm.spot(2).put(house(), 0, -3).scale.x).toBe(1);
});
