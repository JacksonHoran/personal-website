import * as THREE from 'three';
import { Kit, WHITE, box, cone, cyl, lampPost, lit, pane, person, rb } from '../kit';
import { R } from '../planet';
import { fitFont } from '../signs';
import type { Spot } from '../stage';

/** The Loyola campus on the lake. */
export function buildLoyola(spot: Spot) {
  const { stage } = spot;
  spot.keep(-4.6, 5, -5.4, -1);
  spot.keep(-5, 5, 1, 4);
  {
    const k = new Kit(),
      ST = '#f3e6cd',
      SH = '#e2d0b0';
    k.add(rb(1.7, 2.3, 3, 0.06), ST, [0, 1.15, -0.8])
      .add(rb(2.6, 1.25, 2.6, 0.06), SH, [0, 0.62, -0.9])
      .add(cyl(0.86, 0.86, 3, 28), '#8fb3a5', [0, 2.28, -0.8], [Math.PI / 2, 0, 0], [1, 1, 0.36]);
    k.add(rb(1.5, 3.1, 0.7, 0.06), ST, [0, 1.55, 0.72])
      .add(rb(1.05, 3.6, 0.62, 0.05), ST, [0, 1.8, 0.82])
      .add(rb(0.62, 4.05, 0.5, 0.05), ST, [0, 2.02, 0.9]);
    for (const x of [-0.34, 0.34]) k.add(rb(0.09, 3.3, 0.12, 0.02), SH, [x, 1.75, 1.14]);
    pane(k, 0, 2.35, 1.14, 0.3, 1.7, 0, lit('#6fb3e0', '#ffd27a'));
    for (const y of [1.8, 2.3, 2.8]) k.add(box(0.32, 0.03, 0.02), WHITE, [0, y, 1.185]);
    k.add(rb(0.5, 0.8, 0.06, 0.03), '#7a1232', [0, 0.42, 1.16])
      .add(rb(1.9, 0.1, 0.5, 0.03), '#dccbae', [0, 0.05, 1.3])
      .rod([0, 4.05, 0.9], [0, 4.62, 0.9], 0.03, '#ffc62b')
      .rod([-0.15, 4.42, 0.9], [0.15, 4.42, 0.9], 0.03, '#ffc62b');
    for (const z of [-1.7, -0.9, -0.1])
      pane(k, 0.865, 1.6, z, 0.24, 0.8, Math.PI / 2, lit('#6fb3e0', '#ffd27a'));
    spot.put(k.mesh(), 0.4, -3.2);
    const b = new Kit();
    b.add(rb(2.6, 1.7, 1.4, 0.05), '#b9573f', [0, 0.85, 0])
      .add(rb(2.74, 0.14, 1.54, 0.04), ST, [0, 1.72, 0])
      .add(rb(0.8, 2.35, 1.5, 0.05), '#b9573f', [0, 1.17, 0.08])
      .add(cone(0.68, 0.8, 4), '#5f8f84', [0, 2.75, 0.08], [0, Math.PI / 4, 0])
      .add(cyl(0.24, 0.24, 0.06, 24), lit(WHITE, '#fff3cf'), [0, 1.98, 0.85], [Math.PI / 2, 0, 0])
      .rod([0, 1.98, 0.9], [0, 2.13, 0.9], 0.014, '#2a1a18')
      .rod([0, 1.98, 0.9], [0.1, 1.94, 0.9], 0.014, '#2a1a18')
      .add(rb(0.36, 0.62, 0.06, 0.03), '#7a1232', [0, 0.33, 0.84]);
    for (const x of [-0.95, -0.6, 0.6, 0.95]) for (const y of [0.5, 1.2]) pane(b, x, y, 0.7, 0.2, 0.34);
    spot.put(b.mesh(), 3.2, -3.1);
    for (const [du, v] of [
      [-1.6, -1.5],
      [1.75, -1.5],
      [4.5, -1.5],
    ]) {
      const g = new THREE.Group(),
        q = new Kit();
      lampPost(q, 0, 0, '#5a3a42');
      q.rod([0, 1.18, 0], [0.42, 1.18, 0], 0.015, '#5a3a42');
      g.add(q.mesh());
      const s = stage.label(0.36, 0.72, 'loyolaBanner', ({ x, w, h, fonts }, [words]) => {
        x.fillStyle = '#7a1232';
        x.beginPath();
        x.moveTo(0, 0);
        x.lineTo(w, 0);
        x.lineTo(w, h * 0.82);
        x.lineTo(w / 2, h);
        x.lineTo(0, h * 0.82);
        x.fill();
        x.fillStyle = '#ffc62b';
        x.translate(w * 0.5, h * 0.42);
        x.rotate(-Math.PI / 2);
        x.textAlign = 'center';
        x.textBaseline = 'middle';
        fitFont(x, words, 800, 0.19, fonts.display, 0.56);
        x.fillText(words, 0, 0.01);
      });
      s.material.side = THREE.DoubleSide;
      s.position.set(0.24, 0.8, 0);
      g.add(s);
      spot.put(g, du, v);
    }
    const s = new Kit();
    person(s, 0, 0, 0, '#7a1232', { s: 1.05, hair: '#2b1a16', skin: '#a86f4a' });
    person(s, 0.48, 0, 0.12, '#ffc62b', { s: 1, hair: '#c98a3d', legs: '#5a6a8f' });
    s.add(rb(0.2, 0.28, 0.12, 0.05), '#2f62ff', [0, 0.55, -0.14]);
    spot.put(s.mesh(), -2.7, -1.7);
    const bn = new Kit()
      .add(rb(1.2, 0.07, 0.36, 0.03), '#c98d5a', [0, 0.38, 0])
      .add(rb(1.2, 0.3, 0.06, 0.03), '#c98d5a', [0, 0.62, -0.17]);
    for (const x of [-0.45, 0.45]) bn.add(rb(0.07, 0.38, 0.32, 0.02), '#5a3a42', [x, 0.19, 0]);
    spot.put(bn.mesh(), -3.9, -1.75);
    const q = new Kit();
    for (let i = 0; i < 24; i++)
      for (let j = 0; j < 2; j++) {
        const a = ((i - 11.5) * 0.384) / R;
        q.add(
          rb(0.36, 0.26, 0.4, 0.05),
          (i + j) % 3 ? '#d8cfc2' : '#c6bcae',
          [Math.sin(a) * R, (Math.cos(a) - 1) * R - 0.02 - j * 0.2, j * 0.38],
          [0, 0, -a],
        );
      }
    spot.put(q.mesh(), 0, 1.75);
  }
}
