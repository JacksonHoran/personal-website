import * as THREE from 'three';
import { describe, expect, test } from 'vitest';
import { Globe, gripAt } from '@/scene/globe';
import { Swipe, Trail } from '@/scene/hands';
import { R } from '@/scene/planet';

const swipe = (...steps: [dx: number, dy: number][]) => {
  const s = new Swipe();
  return steps.reduce((sum, [dx, dy]) => sum + s.read(dx, dy), 0);
};
const times = <T>(n: number, step: T) => Array.from({ length: n }, () => step);

describe('a swipe', () => {
  test('goes forward to the right and up, and back to the left and down', () => {
    expect(swipe(...times(10, [5, 0] as [number, number]))).toBe(50);
    expect(swipe(...times(10, [0, -5] as [number, number]))).toBe(50);
    expect(swipe(...times(10, [-5, 0] as [number, number]))).toBe(-50);
    expect(swipe(...times(10, [0, 5] as [number, number]))).toBe(-50);
  });
  test('is not slowed down by a finger that drifts sideways', () => {
    expect(swipe(...times(10, [-3, -8] as [number, number]))).toBe(80);
    expect(swipe([0, -8], [-6, -5], [0, -8])).toBe(21);
  });
  test('may turn a corner', () => {
    const corner = swipe(...times(10, [0, -8] as [number, number]), ...times(20, [8, 0] as [number, number]));
    expect(corner).toBeGreaterThan(200);
  });
});

describe('letting go', () => {
  const push = (rest: number) => {
    const trail = new Trail(0);
    for (let t = 16; t <= 320; t += 16) trail.add(new THREE.Vector3(8, 0, 0), t);
    return trail.speed(320 + rest).x;
  };
  test('rolls on at the speed of the hand', () => expect(push(0)).toBeCloseTo(500, 0));
  test('does nothing after the hand has rested', () => expect(push(150)).toBe(0));
  test('does nothing if the hand never moved', () => expect(new Trail(0).speed(10).length()).toBe(0));
});

describe('the planet in the hand', () => {
  const camera = new THREE.PerspectiveCamera(30, 1, 3, 260);
  camera.position.set(0, 0, 110);
  camera.updateMatrixWorld();
  /** x and y run from -1 to 1 across the picture. The planet reaches to about 0.74. */
  const ray = (x: number, y: number) => {
    const caster = new THREE.Raycaster();
    caster.setFromCamera(new THREE.Vector2(x, y), camera);
    return caster.ray;
  };
  const drag = (path: (k: number) => [number, number], calm = false) => {
    const globe = new Globe(calm);
    globe.grab(ray(...path(0)), 0);
    for (let i = 1; i <= 60; i++) globe.pull(ray(...path(i / 60)), i * 16);
    return globe;
  };

  test.each([
    ['right', 0.5, 0],
    ['left', -0.5, 0],
    ['up', 0, 0.5],
    ['down', 0, -0.5],
    ['at a slant', 0.35, 0.35],
  ])('the spot under the finger stays there, dragging %s', (_, x, y) => {
    const spot = gripAt(ray(-x / 2, -y / 2)).multiplyScalar(R);
    const { quaternion } = drag((k) => [x * (k - 0.5), y * (k - 0.5)]).object;
    const now = spot.applyQuaternion(quaternion).project(camera);
    expect(now.x).toBeCloseTo(x / 2, 2);
    expect(now.y).toBeCloseTo(y / 2, 2);
  });

  test('a circle around it turns it like a dial, the way the finger goes', () => {
    const quarter = (way: number) =>
      drag((k) => [0.95 * Math.cos((way * k * Math.PI) / 2), 0.95 * Math.sin((way * k * Math.PI) / 2)]);
    for (const way of [1, -1]) {
      const { z, w } = quarter(way).object.quaternion;
      expect(2 * Math.atan2(z, w)).toBeCloseTo((way * Math.PI) / 2, 3);
    }
  });

  test('two fingers twist it around the spot between them', () => {
    const globe = new Globe(false);
    const spot = gripAt(ray(0.3, 0.2));
    globe.grab(ray(0.3, 0.2), 0);
    for (let i = 1; i <= 10; i++) globe.pull(ray(0.3, 0.2), i * 16, 0.1);
    const { quaternion } = globe.object;
    expect(spot.clone().applyQuaternion(quaternion).angleTo(spot)).toBeLessThan(0.001);
    // Clockwise for the viewer, so what was above the middle is on the right now.
    expect(new THREE.Vector3(0, 1, 0).applyQuaternion(quaternion).x).toBeGreaterThan(0.5);
    expect(quaternion.angleTo(new THREE.Quaternion())).toBeGreaterThan(0.7);
  });

  test('taking hold again somewhere else does not make it jump', () => {
    const globe = drag((k) => [k * 0.3, 0]);
    const before = globe.object.quaternion.clone();
    globe.grab(ray(-0.4, 0.3), 1000);
    globe.pull(ray(-0.4, 0.3), 1016);
    expect(globe.object.quaternion.angleTo(before)).toBeLessThan(0.001);
  });

  test('a finger that crosses the rim does not make it jump', () => {
    let before = gripAt(ray(0.4, 0));
    for (let x = 0.402; x < 1; x += 0.002) {
      const now = gripAt(ray(x, 0));
      expect(now.angleTo(before)).toBeLessThan(0.02);
      before = now;
    }
  });

  test('rolls on after a push, comes to rest, and stands up for the ride', () => {
    const globe = drag((k) => [k * 0.5 - 0.25, 0]);
    const atRelease = globe.object.quaternion.clone();
    globe.letGo(60 * 16);
    globe.update(0.1, false);
    expect(globe.turning).toBe(true);
    expect(globe.object.quaternion.angleTo(atRelease)).toBeGreaterThan(0.01);
    for (let i = 0; i < 300; i++) globe.update(0.016, false);
    expect(globe.turning).toBe(false);
    for (let i = 0; i < 300; i++) globe.update(0.016, true);
    expect(globe.object.quaternion.angleTo(new THREE.Quaternion())).toBeLessThan(0.001);
  });

  test('stops with the finger for visitors who asked for less motion', () => {
    const globe = drag((k) => [k * 0.5 - 0.25, 0], true);
    globe.letGo(60 * 16);
    expect(globe.turning).toBe(false);
  });

  test('sways as an invitation, and comes back to exactly where it was', () => {
    const globe = new Globe(false);
    const upright = new THREE.Quaternion();
    globe.beckon();
    let furthest = 0;
    for (let i = 0; i < 300; i++) {
      globe.update(0.016, false);
      furthest = Math.max(furthest, globe.object.quaternion.angleTo(upright));
      // The visitor did nothing, so nothing may count as their doing.
      expect(globe.turning).toBe(false);
    }
    expect(furthest).toBeGreaterThan(0.3);
    expect(globe.object.quaternion.angleTo(upright)).toBeLessThan(0.001);
  });

  test('a hand stops the sway, and visitors who asked for less motion never see it', () => {
    const globe = new Globe(false);
    globe.beckon();
    for (let i = 0; i < 40; i++) globe.update(0.016, false);
    globe.grab(ray(0, 0), 0);
    const held = globe.object.quaternion.clone();
    for (let i = 0; i < 40; i++) globe.update(0.016, false);
    expect(globe.object.quaternion.angleTo(held)).toBeLessThan(0.001);
    const calm = new Globe(true);
    calm.beckon();
    for (let i = 0; i < 40; i++) calm.update(0.016, false);
    expect(calm.object.quaternion.angleTo(new THREE.Quaternion())).toBe(0);
  });

  test('the wheel turns it by the same distance, however many steps that takes', () => {
    const globe = new Globe(false);
    for (let i = 0; i < 5; i++) globe.roll(0, 0.1);
    for (let i = 0; i < 200; i++) globe.update(0.016, false);
    expect(globe.object.quaternion.angleTo(new THREE.Quaternion())).toBeCloseTo(0.5, 2);
    expect(globe.turning).toBe(false);
  });
});
