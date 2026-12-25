import * as THREE from 'three';
import { Kit, WHITE, cap, cyl, disc, lit, person, plane, rb, sph, tor } from '../kit';
import { TAU } from '../math';
import { FAR } from '../planet';
import type { Stage } from '../stage';
import { Plot } from './plot';

const WALNUT = '#9a5b35';
const STEEL = '#dfe5ee';
const DARK = '#2a2f47';

/** Vinyl records. A turntable as big as a town square, right behind the planet. A click changes the record. */
export function* buildRecords(stage: Stage) {
  const plot = new Plot(stage, FAR.records, 5);
  plot
    .patch('#e9dcc3', 0, 0, 6.6, 6.6, { h: 0.04 })
    .patch('#dccaa8', 0, 0, 6.2, 6.2, { h: 0.07 })
    .patch('#efe4cf', 0, 0, 5.9, 5.9, { h: 0.1 });

  yield;
  const deck = new Kit()
    .add(rb(9, 1.1, 6.8, 0.25), WALNUT, [0, 0.55, 0])
    .add(rb(8.7, 0.16, 6.5, 0.08), '#f3e8d6', [0, 1.14, 0])
    .add(cyl(2.95, 3, 0.22, 56), STEEL, [-1.05, 1.32, 0])
    .add(cyl(0.72, 0.78, 0.34, 28), STEEL, [3.35, 1.36, -2.05])
    .add(cyl(0.36, 0.36, 0.8, 20), DARK, [3.35, 1.7, -2.05])
    .add(cyl(0.44, 0.44, 0.16, 28), '#e8372c', [3.4, 1.3, 2.45])
    .add(rb(0.34, 0.08, 1.9, 0.04), DARK, [3.9, 1.25, 1.1])
    .add(rb(0.52, 0.2, 0.26, 0.05), WHITE, [3.9, 1.32, 0.7])
    .add(sph(0.12), lit('#ff5a4a', '#ff7a5c'), [2.55, 1.28, 2.75]);
  const table = deck.mesh();

  yield;
  const record = new THREE.Group();
  const sleeves = ['#e8372c', '#ffb52e', '#2fb0a0', '#7b5cd6'];
  const labels = sleeves.map((color, i) =>
    new Kit()
      .add(cyl(0.95, 0.95, 0.05, 40), color, [0, 0.05, 0])
      .add(disc(0.62, 32), i % 2 ? '#fff3cf' : WHITE, [0, 0.08, 0], [-Math.PI / 2, 0, 0], [1, 0.42, 1])
      .add(cyl(0.09, 0.09, 0.3, 12), STEEL, [0, 0.12, 0])
      .mesh(false),
  );
  const vinyl = new Kit().add(cyl(2.75, 2.75, 0.1, 64), '#23263a');
  for (const r of [1.25, 1.6, 1.95, 2.3, 2.6])
    vinyl.add(
      new THREE.RingGeometry(r - 0.035, r + 0.035, 56),
      '#474c6b',
      [0, 0.056, 0],
      [-Math.PI / 2, 0, 0],
    );
  // Two bands of light, which make the turning easy to see.
  for (const a of [0.5, 0.5 + Math.PI])
    vinyl.add(
      new THREE.RingGeometry(1.05, 2.68, 10, 1, a, 0.34),
      '#5d6388',
      [0, 0.06, 0],
      [-Math.PI / 2, 0, 0],
    );
  record.add(vinyl.mesh(), ...labels);
  record.position.set(-1.05, 1.5, 0);
  table.add(record);

  yield;
  const arm = new Kit()
    .rod([0, 0, -0.75], [0, 0, 3.05], 0.09, STEEL)
    .add(cyl(0.26, 0.26, 0.6, 18), DARK, [0, 0, -0.85], [Math.PI / 2, 0, 0])
    .add(rb(0.36, 0.2, 0.75, 0.06), DARK, [0, -0.05, 3.3])
    .mesh();
  arm.position.set(3.35, 2.02, -2.05);
  arm.rotation.y = -0.5;
  table.add(arm);

  let playing = 0;
  let change = 0;
  const show = () => labels.forEach((l, i) => (l.visible = i === playing));
  show();
  plot.put(table, 0, 0, 0, 0, () => (change = change || 1));
  stage.ticks.push((dt) => {
    if (!stage.calm) record.rotation.y -= dt * 1.5;
    if (!change) return;
    // The record hops up, comes down as another one, and the arm steps aside for it.
    const before = change;
    change = Math.max(0, change - dt * 0.9);
    if (before > 0.5 && change <= 0.5) {
      playing = (playing + 1) % labels.length;
      show();
    }
    const lift = Math.sin(change * Math.PI);
    record.position.y = 1.5 + lift * 1.9;
    record.rotation.z = Math.sin(change * TAU) * 0.35;
    arm.rotation.y = -0.5 + lift * 0.75;
  });

  yield;
  for (const side of [-1, 1]) {
    const box = new Kit()
      .add(rb(1.7, 3.5, 1.5, 0.14), DARK, [0, 1.75, 0])
      .add(rb(1.5, 3.3, 0.08, 0.05), WALNUT, [0, 1.75, 0.74]);
    const cones = new Kit();
    for (const [y, r] of [
      [1.1, 0.62],
      [2.55, 0.38],
    ] as const) {
      box.add(tor(r, 0.07, TAU, 30), STEEL, [0, y, 0.8]);
      cones
        .add(cyl(r * 0.95, r * 0.5, 0.16, 28), '#3c425f', [0, y, 0.8], [Math.PI / 2, 0, 0])
        .add(sph(r * 0.32), lit('#e8372c', '#ff8d6a'), [0, y, 0.88]);
    }
    const speaker = box.mesh();
    const beat = cones.mesh(false);
    speaker.add(beat);
    plot.put(speaker, side * 5.6, -1.6, side * -0.35);
    stage.ticks.push(
      (_, t) => (beat.position.z = stage.calm ? 0 : Math.max(0, Math.sin(t * 7 + side)) ** 3 * 0.1),
    );
  }

  // A crate of records, and people who came to listen.
  const crate = new Kit().add(rb(2, 0.8, 1.2, 0.05), '#c98d5a', [0, 0.45, 0]);
  const covers = [...sleeves, '#2f62ff', '#f7f1e4', '#e8527a', '#5cc05a'];
  covers.forEach((color, i) => {
    const x = -0.8 + i * 0.23;
    crate
      .add(rb(0.12, 1.15, 1.05, 0.02), color, [x, 0.95, 0], [0, 0, -0.16])
      .add(plane(0.5, 0.5), i % 2 ? WHITE : '#2a2f47', [x + 0.075, 1.12, 0], [0, Math.PI / 2, 0]);
  });
  plot.put(crate.mesh(), -3.6, 4.7, 0.3);
  yield;
  const crowd = new Kit();
  person(crowd, 0, 0, 0, '#7b5cd6', { s: 1.5, up: true });
  person(crowd, 1.1, 0, 0.3, '#ff8a3d', { s: 1.5, skin: '#8a5a3c', hair: '#1f1512', up: true });
  person(crowd, 2.1, 0, -0.1, '#2fb0a0', { s: 1.5, hair: '#c98a3d' });
  const dancers = crowd.mesh();
  plot.put(dancers, 1.6, 4.9, Math.PI);
  stage.ticks.push((_, t) => (dancers.position.y = stage.calm ? 0 : Math.abs(Math.sin(t * 3.5)) * 0.18));

  yield;
  // Notes drift up from the speakers.
  const notes = [0, 1, 2, 3].map((i) => {
    const color = sleeves[i]!;
    const note = new Kit()
      .add(sph(0.26), color, [0, 0, 0], [0, 0, 0.5], [1.25, 0.9, 0.7])
      .add(cap(0.05, 1), color, [0.27, 0.55, 0])
      .add(rb(0.5, 0.16, 0.12, 0.05), color, [0.48, 1.02, 0], [0, 0, -0.4])
      .mesh();
    plot.object.add(note);
    return note;
  });
  stage.ticks.push((_, now) =>
    notes.forEach((note, i) => {
      const t = ((stage.calm ? 1.2 : now) * 0.22 + i / 4) % 1;
      const side = i % 2 ? 1 : -1;
      plot.pose(note, side * (5.4 - t * 1.4), -0.6 + Math.sin(t * 9 + i) * 0.5, 0, 3.2 + t * 3.6);
      note.scale.setScalar(Math.sin(Math.min(1, t * 1.05) * Math.PI) * 1.25 + 0.001);
    }),
  );
  plot.finish();
}
