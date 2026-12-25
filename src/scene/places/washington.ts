import * as THREE from 'three';
import { Kit, WHITE, box, cyl, disc, dome, extrude, lathe, lit, rb, sph, type Point } from '../kit';
import { TAU, clamp, lerp, smooth, vec } from '../math';
import type { Spot } from '../stage';

/** Mount Washington, with the cog railway and a campsite. */
export function* buildWashington(spot: Spot) {
  const { stage } = spot;
  spot.keep(-4.6, 4.6, -11.5, -4.4);
  spot.keep(-3.6, -1, -3.8, -1);
  spot.keep(1.8, 3.9, -3.6, -1);
  {
    const peak = (H: number, Rr: number, seed: number, snow: number) => {
      const g = new THREE.BufferGeometry(),
        p: number[] = [],
        x: number[] = [],
        nr = 44,
        ns = 96;
      for (let j = 0; j <= nr; j++)
        for (let i = 0; i <= ns; i++) {
          const a = (i / ns) * TAU,
            r = j / nr,
            rd =
              Math.sin(a * 3 + seed) * 0.5 +
              Math.sin(a * 5 + seed * 2.1) * 0.32 +
              Math.sin(a * 11 + seed) * 0.12,
            e = 1 + rd * 0.2 * smooth(0.05, 0.5, r),
            y =
              H * Math.max(0, 1 - (Math.max(0, r - 0.075) / 0.925 / e) * 0.94) ** 1.32 +
              rd * 0.3 * Math.sin(r * Math.PI) * H * 0.22;
          p.push(Math.cos(a) * r * Rr * e, y - 0.25, Math.sin(a) * r * Rr * e * 0.86);
        }
      for (let j = 0; j < nr; j++)
        for (let i = 0; i < ns; i++) {
          const a = j * (ns + 1) + i,
            b = a + ns + 1;
          x.push(a, a + 1, b, b, a + 1, b + 1);
        }
      g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
      g.setIndex(x);
      g.computeVertexNormals();
      const C = ['#4c9c6b', '#7f93ad', '#9db0c9', WHITE].map((c) => new THREE.Color(c)),
        o = new THREE.Color();
      return [
        g,
        (x: number, y: number, z: number) => {
          const w = y / H + Math.sin(x * 4.2 + z * 3) * 0.035 + Math.sin(Math.atan2(z, x) * 9) * 0.045;
          return o.copy(C[w > snow ? 3 : w > 0.52 ? 2 : w > 0.27 ? 1 : 0]!);
        },
      ] as const;
    };
    const k = new Kit(),
      add = (H: number, r: number, s: number, sn: number, x: number, z: number) => {
        const [g, c] = peak(H, r, s, sn);
        k.raw(g, c).move((p) => p.set(p.x + x, p.y, p.z + z), 'last');
        return g;
      };
    const mountain = add(6.3, 4.6, 1.4, 0.66, 0, 0);
    yield;
    add(3.7, 3, 4.2, 0.8, -3.5, -0.8);
    add(4.1, 3.1, 2.3, 0.78, 3.6, -1);
    k.add(rb(0.75, 0.26, 0.42, 0.06), '#e8e0d2', [0.1, 6.05, 0.05])
      .add(cyl(0.17, 0.19, 0.55, 16), '#f7efe0', [0.42, 6.2, 0.05])
      .add(dome(0.18), '#e8372c', [0.42, 6.47, 0.05])
      .rod([-0.3, 6.1, 0], [-0.3, 7.05, 0], 0.025, '#5a5f7d')
      .add(sph(0.05, 8, 6), '#e8372c', [-0.3, 7.06, 0]);
    const g = spot.put(k.mesh(), 0.3, -7.6, 0.1);
    yield;
    // the cog railway climbs the front
    const slope = new THREE.Mesh(under(mountain, [-2.7, -0.62], [0.62, 3])),
      dn = new THREE.Raycaster(),
      hAt = (x: number, z: number) => {
        dn.set(vec(x, 20, z), vec(0, -1, 0));
        return dn.intersectObject(slope)[0]?.point.y ?? 0;
      },
      line: THREE.Vector3[] = [];
    slope.updateMatrixWorld();
    for (let i = 0; i <= 40; i++) {
      const x = lerp(-2.7, -0.62, i / 40),
        z = lerp(3, 0.62, i / 40);
      line.push(vec(x, hAt(x, z), z));
      yield;
    }
    for (let n = 0; n < 6; n++)
      for (let i = 1; i < 40; i++) line[i]!.y = Math.max(line[i]!.y, (line[i - 1]!.y + line[i + 1]!.y) / 2);
    line.forEach((p) => (p.y += 0.16));
    const rail = (q: number) => {
        const f = clamp(q, 0, 0.9999) * 40,
          i = f | 0;
        return line[i]!.clone().lerp(line[i + 1]!, f - i);
      },
      tr = new Kit();
    for (let i = 0; i < 40; i++) {
      const a = line[i]!,
        b = line[i + 1]!;
      for (const s of [-0.11, 0.11])
        tr.rod([a.x + s, a.y, a.z + s * 0.8], [b.x + s, b.y, b.z + s * 0.8], 0.026, '#5b3a2a', 6);
      if (i % 2) tr.add(rb(0.4, 0.04, 0.07, 0.01), '#a86c40', [a.x, a.y - 0.03, a.z], [0, -0.7, 0]);
    }
    g.add(tr.mesh());
    yield;
    const t = new Kit()
      .add(rb(0.42, 0.4, 0.74, 0.07), '#e8372c', [0, 0.26, -0.06])
      .add(rb(0.47, 0.08, 0.8, 0.03), WHITE, [0, 0.49, -0.06])
      .add(cyl(0.12, 0.12, 0.4, 14), '#2c3a55', [0, 0.2, 0.5], [Math.PI / 2, 0, 0])
      .add(cyl(0.05, 0.07, 0.22, 10), '#2c3a55', [0, 0.38, 0.58]);
    for (const z of [-0.2, 0.08]) t.add(box(0.44, 0.15, 0.17), lit('#bfe9f5', '#ffdf98'), [0, 0.3, z]);
    const train = t.mesh(),
      look = new THREE.Object3D();
    g.add(train);
    stage.ticks.push((_, s) => {
      const q = 0.5 - 0.5 * Math.cos((stage.calm ? 2 : s) * 0.16);
      const u = 0.05 + q * 0.85;
      train.position.copy(rail(u));
      look.position.copy(train.position);
      look.lookAt(rail(u - 0.04).lerp(train.position, -3));
      train.quaternion.copy(look.quaternion);
    });
    // campsite with a guitar and dinner on the fire
    const c = new Kit();
    c.add(
      extrude(
        [
          [-0.85, 0],
          [0.85, 0],
          [0, 1.15],
        ],
        1.5,
      ),
      lit('#ffb52e', '#e0962f'),
      [0, 0, 0],
      [0, 0.5, 0],
    ).add(
      extrude(
        [
          [-0.34, 0],
          [0.34, 0],
          [0, 0.78],
        ],
        0.04,
      ),
      '#7a2f3f',
      [0.37, 0, 0.67],
      [0, 0.5, 0],
    );
    spot.put(c.mesh(), -2.7, -2.7);
    const f = new Kit();
    for (let i = 0; i < 9; i++)
      f.add(
        sph(0.1, 10, 8),
        '#a7afc2',
        [Math.cos(i * 0.7) * 0.36, 0.05, Math.sin(i * 0.7) * 0.36],
        [0, i, 0],
        [1, 0.8, 1],
      );
    for (let i = 0; i < 3; i++) {
      const a = i * 2.09 + 0.5;
      f.rod([Math.cos(a) * 0.42, 0, Math.sin(a) * 0.42], [0, 1.15, 0], 0.02, '#5b3a2a').rod(
        [Math.cos(a) * 0.2, 0.06, Math.sin(a) * 0.2],
        [-Math.cos(a) * 0.2, 0.1, -Math.sin(a) * 0.2],
        0.045,
        '#8a5636',
      );
    }
    f.add(
      lathe(
        [
          [0.001, 0],
          [0.17, 0.02],
          [0.21, 0.12],
          [0.2, 0.24],
          [0.22, 0.26],
        ],
        20,
      ),
      '#3a4157',
      [0, 0.5, 0],
    )
      .add(disc(0.19), lit('#ff9a3d'), [0, 0.72, 0], [-Math.PI / 2, 0, 0])
      .rod([0, 0.76, 0], [0, 1.1, 0], 0.01, '#3a4157');
    const fg = f.mesh(),
      fl = [0, 1, 2].map((i) => {
        const m = new Kit()
          .add(
            lathe(
              [
                [0.001, 0],
                [0.13 - i * 0.03, 0.06],
                [0.11 - i * 0.025, 0.18],
                [0.001, 0.42 - i * 0.08],
              ],
              14,
            ),
            lit(['#ff7a2a', '#ffa62e', '#ffe15a'][i]!),
            [(i - 1) * 0.07, 0.06, i * 0.05],
          )
          .mesh(false);
        fg.add(m);
        return m;
      });
    stage.ticks.push((_, s) => fl.forEach((m, i) => (m.scale.y = 1 + Math.sin(s * 9 + i * 2) * 0.18)));
    spot.put(fg, -1.25, -1.95);
    const gt = new Kit()
      .add(rb(1.3, 0.24, 0.3, 0.12), '#8a5636', [0, 0.14, 0])
      .add(sph(0.22), '#d9793a', [0.15, 0.52, 0.2], [-0.25, 0, 0.5], [1, 1, 0.36])
      .add(sph(0.165), '#d9793a', [0.0, 0.76, 0.13], [-0.25, 0, 0.5], [1, 1, 0.4])
      .add(disc(0.075), '#4a2418', [0.1, 0.62, 0.27], [-0.25, 0, 0])
      .rod([-0.05, 0.84, 0.16], [-0.36, 1.38, 0.02], 0.032, '#4a2418')
      .add(rb(0.1, 0.18, 0.05, 0.02), '#4a2418', [-0.4, 1.46, 0], [-0.2, 0, 0.5]);
    spot.put(gt.mesh(), 2.7, -2.1);
  }
}

/** Only the triangles below a rectangle. Looking for the ground is much quicker without all the others. */
function under(g: THREE.BufferGeometry, [left, right]: Point, [back, front]: Point) {
  const { position } = g.attributes as { position: THREE.BufferAttribute };
  const index = g.index!.array;
  const near: number[] = [];
  for (let i = 0; i < index.length; i += 3) {
    const corners = [index[i]!, index[i + 1]!, index[i + 2]!];
    const x = corners.map((c) => position.getX(c));
    const z = corners.map((c) => position.getZ(c));
    if (Math.max(...x) < left || Math.min(...x) > right) continue;
    if (Math.max(...z) < back || Math.min(...z) > front) continue;
    near.push(...corners);
  }
  return new THREE.BufferGeometry().setAttribute('position', position).setIndex(near);
}
