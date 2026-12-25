import * as THREE from 'three';
import { Kit, WHITE, cone, extrude, isPainted, rb, sph } from '../kit';
import { TAU, seeded } from '../math';
import { ARC, place } from '../planet';
import type { Stage } from '../stage';
import { jet } from './jet';

/** Everything that drifts on its own: sailboats, gulls, clouds and the plane that circles the world. */
export function* buildDrifters(stage: Stage) {
  sailboat(stage, 4, 2.8, 5.2, '#e8372c', 1.1, 1.2);
  sailboat(stage, 4, -2.6, 7.4, '#2f62ff', 1, 1);
  sailboat(stage, 0, 1, 7.6, '#0f8a5f', 1, 0.8);
  sailboat(stage, 6, -2.2, 6.4, '#ffb52e', 1, 1);
  sailboat(stage, 7, 2.4, 5.6, '#7a1232', 1.1, 1.2);
  sailboat(stage, 13, 0.5, 9, '#2fb0a0', 1, 1);
  yield;
  gull(stage, 4, -1, 3, 4.6);
  gull(stage, 4, 0.5, 4, 5.2);
  gull(stage, 4, 2.2, 1, 5.6);
  gull(stage, 7, -2, 3, 4.6);
  gull(stage, 0, 5, 4, 5);
  yield;
  clouds(stage);
  yield;
  circlingPlane(stage);
}

function sailboat(
  stage: Stage,
  stretch: number,
  du: number,
  v: number,
  color: string,
  size: number,
  roam: number,
) {
  const spot = stage.spot(stretch);
  const boat = new Kit()
    .add(sph(0.5, 24, 12), color, [0, 0.08, 0], [0, 0, 0], [1.4, 0.42, 0.5])
    .add(rb(1.15, 0.07, 0.42, 0.03), '#f0d9b0', [0, 0.22, 0])
    .rod([0.05, 0.2, 0], [0.05, 1.75, 0], 0.025, '#8a5636')
    .add(
      extrude(
        [
          [0.1, 0.4],
          [0.85, 0.42],
          [0.1, 1.7],
        ],
        0.025,
      ),
      WHITE,
    )
    .add(
      extrude(
        [
          [0, 0.42],
          [-0.55, 0.42],
          [0, 1.45],
        ],
        0.025,
      ),
      color,
    )
    .mesh();
  boat.scale.setScalar(size);
  const anchor = spot.put(boat, du, v, -0.3);
  if (stage.calm) return;
  stage.ticks.push((_, t) => {
    boat.rotation.z = Math.sin(t * 0.9 + du) * 0.07;
    place(anchor, spot.at + du + Math.sin(t * 0.1 + du) * roam, v, -0.3);
  });
}

function gull(stage: Stage, stretch: number, du: number, v: number, h: number) {
  const { at } = stage.spot(stretch);
  const bird = new THREE.Group();
  const wings = [-1, 1].map((s) =>
    new Kit().add(sph(0.2, 12, 8), WHITE, [s * 0.19, 0, 0], [0, 0, 0], [1.15, 0.16, 0.46]).mesh(),
  );
  const body = new Kit()
    .add(sph(0.09, 12, 8), WHITE, [0, 0, 0], [0, 0, 0], [1, 0.8, 2])
    .add(cone(0.025, 0.09, 8), '#ff9a3d', [0, 0, 0.2], [Math.PI / 2, 0, 0])
    .mesh();
  bird.add(...wings, body);
  stage.world.add(bird);
  stage.ticks.push((_, now) => {
    const t = stage.calm ? 0 : now;
    const circle = t * 0.24 + du;
    place(bird, at + du + Math.sin(circle) * 2.4, v + Math.cos(circle), h + Math.sin(t * 0.6 + du) * 0.25);
    bird.rotateY(-Math.PI / 2 + Math.cos(circle) * 0.8);
    wings.forEach((w, i) => (w.rotation.z = (i ? 1 : -1) * Math.sin(t * 4.2 + du * 3) * 0.42));
  });
}

function clouds(stage: Stage) {
  const random = seeded(21);
  for (let i = 0; i < 11; i++) {
    const k = new Kit();
    const puffs = 4 + (i % 3);
    for (let j = 0; j < puffs; j++) {
      const swell = Math.sin(((j + 0.5) / puffs) * Math.PI);
      const at = [(j - (puffs - 1) / 2) * 0.52, swell * 0.32, (j % 2) * 0.16] as const;
      k.add(sph(0.5, 22, 14), WHITE, at, [0, 0, 0], 0.62 + swell * 0.55);
    }
    const cloud = k.mesh(false);
    const size = 0.75 + random() * 0.7;
    const body = cloud.children[0]!;
    body.castShadow = false;
    place(cloud, (i / 11) * ARC + random() * 3, -4 - random() * 6, 5.6 + random() * 2.6);
    cloud.scale.setScalar(size);
    stage.clouds.add(cloud);
    stage.grow(cloud);
    let bounce = 0;
    stage.picks.push({ object: body, hit: () => (bounce = 1) });
    stage.ticks.push((dt) => {
      if (bounce <= 0) return;
      bounce = Math.max(0, bounce - dt * 1.5);
      const q = Math.sin(bounce * 11) * bounce * 0.16;
      cloud.scale.set(size * (1 + q), size * (1 - q), size);
    });
  }
}

function circlingPlane(stage: Stage) {
  const plane = jet();
  plane.scale.setScalar(0.9);
  plane.rotation.y = Math.PI;
  const course = new THREE.Group().add(plane);
  const trail = Array.from({ length: 12 }, () => new Kit().add(sph(0.12, 10, 8), WHITE).mesh(false));
  stage.world.add(course, ...trail);
  plane.traverse((o) => {
    if (isPainted(o)) stage.picks.push({ object: o, hit: () => (stage.looping = true) });
  });
  let u = 30;
  let roll = 0;
  stage.ticks.push((dt) => {
    if (!stage.calm) u += dt * 3.1;
    if (stage.looping) {
      roll += dt * 3;
      if (roll > TAU) {
        roll = 0;
        stage.looping = false;
      }
    }
    const drift = Math.sin(u * 0.12) * 0.5;
    place(course, u, -5.5, 7.4 + drift + Math.sin(roll / 2) * 0.8);
    plane.rotation.x = roll;
    trail.forEach((puff, i) => {
      place(puff, u - 1.7 - i * 0.42, -5.5, 7.35 + drift);
      puff.scale.setScalar((1 - i / 12) * 1.1);
    });
  });
}
