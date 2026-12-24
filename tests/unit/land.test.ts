import * as THREE from 'three';
import { describe, expect, test } from 'vitest';
import type { SceneText } from '@/content/schema';
import { buildLand, joinGrid } from '@/scene/land';
import { Stage } from '@/scene/stage';

describe('the surface of the planet', () => {
  const stage = new Stage({} as SceneText, { display: 'x', body: 'x' }, false);
  const job = buildLand(stage);
  while (!job.next().done);
  const corners = joinGrid();
  const sheets: THREE.BufferGeometry[] = [];
  stage.world.traverse((o) => {
    if (o instanceof THREE.Mesh && (o.geometry as THREE.BufferGeometry).index?.count === corners.length)
      sheets.push(o.geometry as THREE.BufferGeometry);
  });

  test('is made of land and water, with fewer points toward the poles', () => {
    expect(sheets).toHaveLength(2);
    expect(corners.length / 3).toBeLessThan(110_000);
    expect(new Set(corners).size).toBeLessThan(105 * 601);
  });

  test('has no gaps, and every triangle faces out', () => {
    const { array } = sheets[1]!.attributes.position as THREE.BufferAttribute;
    const at = (i: number) => new THREE.Vector3().fromArray(array, i * 3);
    // The two ends of a row are the same spot, so they count as one point.
    const name = (i: number) => (i % 601 === 600 ? i - 600 : i);
    const edges = new Set<number>();
    let inward = 0;
    for (let i = 0; i < corners.length; i += 3) {
      const [a, b, c] = corners.slice(i, i + 3) as [number, number, number];
      const out = at(b)
        .sub(at(a))
        .cross(at(c).sub(at(a)));
      // At the poles themselves some triangles have no width, and nobody sees those.
      if (out.length() > 1e-6 && out.dot(at(a)) <= 0) inward++;
      for (const [from, to] of [
        [a, b],
        [b, c],
        [c, a],
      ] as const)
        edges.add(name(from) * 1e6 + name(to));
    }
    const lonely = [...edges].filter((e) => !edges.has((e % 1e6) * 1e6 + Math.floor(e / 1e6)));
    // Only the tiny rings at the two poles are open.
    const rows = new Set(lonely.map((e) => Math.floor(Math.floor(e / 1e6) / 601)));
    expect(inward).toBe(0);
    expect([...rows].sort((p, q) => p - q)).toEqual([0, 104]);
    expect(lonely.length).toBe(10);
  });
});
