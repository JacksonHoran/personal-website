import * as THREE from 'three';
import { describe, expect, test } from 'vitest';
import { Kit, WHITE, box, lit, plane, sph } from '@/scene/kit';

const numbers = (g: THREE.BufferGeometry, name: string) => [...(g.attributes[name]?.array ?? [])];

describe('the kit that glues shapes together', () => {
  test('places a shape the way Three.js does', () => {
    const at = new THREE.Object3D();
    at.position.set(1, -2, 3);
    at.rotation.set(0.3, 0.9, -1.2);
    at.scale.set(2, 0.5, 1.5);
    at.updateMatrix();
    const expected = new THREE.SphereGeometry(0.4, 9, 7).applyMatrix4(at.matrix);
    // Something in front of it shows that later shapes land in the right place of the list.
    const g = new Kit()
      .add(box(1, 1, 1), WHITE)
      .add(sph(0.4, 9, 7), WHITE, [1, -2, 3], [0.3, 0.9, -1.2], [2, 0.5, 1.5])
      .geometry();
    const before = box(1, 1, 1).attributes.position!.count;
    expect(numbers(g, 'position').slice(before * 3)).toEqual(numbers(expected, 'position'));
    expect(numbers(g, 'normal').slice(before * 3)).toEqual(numbers(expected, 'normal'));
    const index = [...g.index!.array].slice(box(1, 1, 1).index!.count);
    expect(index).toEqual([...expected.index!.array].map((i) => i + before));
  });

  test('pushes the outline of a box out along its diagonals, so the edges stay closed', () => {
    const g = new Kit().add(box(2, 2, 2), WHITE).geometry();
    const position = numbers(g, 'position');
    const directions = new Map<string, string>();
    for (let i = 0; i < position.length; i += 3) {
      const corner = position.slice(i, i + 3);
      const push = numbers(g, 'smoothNormal').slice(i, i + 3);
      expect(push.every((n, k) => Math.sign(n) === Math.sign(corner[k]!))).toBe(true);
      const known = directions.get(corner.join());
      if (known) expect(push.join()).toBe(known);
      directions.set(corner.join(), push.join());
    }
    expect(directions.size).toBe(8);
  });

  test('shapes that shine at night keep their light to themselves', () => {
    const dark = new Kit().add(plane(1, 1), WHITE).geometry();
    expect(dark.attributes.glow).toBeUndefined();
    const g = new Kit()
      .add(plane(1, 1), WHITE)
      .add(plane(1, 1), lit(WHITE, '#ff8000'))
      .add(plane(1, 1), WHITE)
      .geometry();
    const none = Array<number>(16).fill(0);
    const orange = [0, 1, 2, 3].flatMap(() => [255, 128, 0, 0]);
    expect(numbers(g, 'glow')).toEqual([...none, ...orange, ...none]);
  });

  test('moves the last shape and leaves the others, and the shared shape, alone', () => {
    const start = numbers(plane(1, 1), 'position');
    const g = new Kit()
      .add(plane(1, 1), WHITE)
      .add(plane(1, 1), WHITE)
      .move((p) => p.setX(p.x + 5), 'last')
      .geometry();
    const moved = start.map((n, i) => (i % 3 ? n : n + 5));
    expect(numbers(g, 'position')).toEqual([...start, ...moved]);
    expect(numbers(plane(1, 1), 'position')).toEqual(start);
    expect(plane(1, 1)).toBe(plane(1, 1));
  });
});
