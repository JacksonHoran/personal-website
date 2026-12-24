import * as THREE from 'three';
import { Kit, WHITE, box, cyl, disc, lathe, lit, person, plane, rb, sph } from '../kit';
import { lerp } from '../math';
import { board, fitFont } from '../signs';
import type { Spot } from '../stage';

/** Fenway Park. A click hits a home run. */
export function buildFenway(spot: Spot) {
  const { stage } = spot;
  spot.keep(-3.6, 5, -7.6, -1);
  {
    const k = new Kit(),
      GR = '#2f8f62',
      DG = '#1f6f4e';
    k.add(cyl(3.5, 3.7, 0.3, 60), '#c65a44', [0, 0.1, 0], [0, 0, 0], [1, 1, 0.74]).add(
      cyl(3.25, 3.25, 0.1, 60),
      lit('#6bcb58', '#4c9c58'),
      [0, 0.26, 0],
      [0, 0, 0],
      [1, 1, 0.74],
    );
    for (const r of [2.6, 1.6])
      k.add(
        new THREE.RingGeometry(r - 0.24, r + 0.24, 60),
        lit('#7cd968', '#57ab60'),
        [0, 0.318, 0],
        [-Math.PI / 2, 0, 0],
        [1, 0.74, 1],
      );
    const F = 0.325;
    k.add(disc(1.18, 48), lit('#d9935a', '#a97350'), [0, F, 1.05], [-Math.PI / 2, 0, 0], [1, 0.74, 1])
      .add(
        plane(1.02, 1.02),
        lit('#6bcb58', '#4c9c58'),
        [0, F + 0.008, 1.02],
        [-Math.PI / 2, 0, Math.PI / 4],
        [1, 1, 1],
      )
      .add(cyl(0.16, 0.18, 0.05), '#d9935a', [0, F + 0.03, 1.02])
      .add(box(0.12, 0.01, 0.03), WHITE, [0, F + 0.06, 1.02]);
    for (const [x, z] of [
      [0, 1.78],
      [0.74, 1.02],
      [0, 0.28],
      [-0.74, 1.02],
    ])
      k.add(box(0.13, 0.03, 0.13), WHITE, [x, F + 0.03, z], [0, Math.PI / 4, 0]);
    for (const s of [-1, 1]) k.rod([0, F + 0.012, 1.78], [s * 2.45, F + 0.012, -0.65], 0.014, WHITE, 5);
    // stands, stepped rings with seats
    for (let j = 0; j < 5; j++) {
      const r = 2.78 + j * 0.24,
        y = 0.42 + j * 0.22;
      k.add(
        lathe(
          [
            [r, y - 0.5],
            [r + 0.26, y - 0.5],
            [r + 0.26, y],
            [r, y],
            [r, y - 0.5],
          ],
          44,
          Math.PI * 0.62,
          Math.PI * 0.86,
        ),
        j % 2 ? '#35a06f' : GR,
        [0, 0, 0],
        [0, 0, 0],
        [1, 1, 0.8],
      );
      const n = 34;
      for (let i = 1; i < n; i++) {
        const a = Math.PI * 0.62 + (i / n) * Math.PI * 0.86,
          red = j === 3 && i === 9;
        k.add(
          sph(red ? 0.085 : 0.06, 8, 6),
          red
            ? '#ff2b1f'
            : ['#ffd9b3', '#2f4c8f', WHITE, '#e8372c', '#f2c48f', '#23306b'][(i * 7 + j * 3) % 6],
          [Math.sin(a) * (r + 0.12), y + 0.06, Math.cos(a) * (r + 0.12) * 0.8],
        );
      }
    }
    // the big green wall
    k.add(rb(2.9, 1.75, 0.2, 0.04), DG, [-2.35, 1.1, -0.95], [0, 0.92, 0]);
    const wall = stage.sign(
      2.7,
      1.5,
      'signs.fenwayVisitors',
      ({ signs: s }) => [s.fenwayVisitors, s.fenwayVisitorsScore, s.fenwayHome, s.fenwayHomeScore],
      ({ x, w, h, fonts }, [visitors, visitorsScore, home, homeScore]) => {
        x.fillStyle = '#2a7d59';
        x.fillRect(0, 0, w, h);
        x.strokeStyle = '#4fa57f';
        x.lineWidth = 0.015;
        for (let i = 1; i < 6; i++) {
          x.beginPath();
          x.moveTo((i * w) / 6, 0);
          x.lineTo((i * w) / 6, h);
          x.stroke();
        }
        x.fillStyle = '#1b5c40';
        x.fillRect(0.22, 0.72, 2.26, 0.56);
        x.fillStyle = '#fff';
        const row = (team: string, score: string, y: number) => {
          fitFont(x, team, 400, 0.15, fonts.body, 0.68);
          x.fillText(team, 0.3, y);
          x.font = `400 0.15px ${fonts.body}`;
          const innings = [...score];
          const gap = 1.32 / Math.max(6, innings.length);
          innings.forEach((runs, i) => x.fillText(runs, 1.05 + i * gap, y));
        };
        row(visitors, visitorsScore, 0.93);
        row(home, homeScore, 1.17);
      },
    );
    wall.position.set(-2.35 + Math.sin(0.92) * 0.115, 1.1, -0.95 + Math.cos(0.92) * 0.115);
    wall.rotation.y = 0.92;
    // brick front with arches and the name
    k.add(rb(2.3, 1.05, 0.5, 0.05), '#c65a44', [1.95, 0.55, 2.05], [0, 0.35, 0]).add(
      rb(2.4, 0.12, 0.6, 0.03),
      '#f4e4cc',
      [1.95, 1.1, 2.05],
      [0, 0.35, 0],
    );
    for (let i = -1; i < 2; i++) {
      const x = 1.95 + i * 0.68 * Math.cos(0.35) + 0.26 * Math.sin(0.35),
        z = 2.05 - i * 0.68 * Math.sin(0.35) + 0.26 * Math.cos(0.35);
      k.add(plane(0.36, 0.42), '#3a2733', [x, 0.32, z], [0, 0.35, 0]).add(
        disc(0.18, 20),
        '#3a2733',
        [x, 0.53, z],
        [0, 0.35, 0],
      );
    }
    const nm = stage.label(2, 0.3, 'fenwayPark', board('#1f6f4e', WHITE, 0.72));
    nm.position.set(1.95 + 0.3 * Math.sin(0.35), 0.92, 2.05 + 0.3 * Math.cos(0.35));
    nm.rotation.y = 0.35;
    for (const [x, z] of [
      [-3.3, -1.9],
      [-1.1, -2.75],
      [1.3, -2.75],
      [3.4, -1.7],
    ]) {
      k.rod([x, 0, z], [x, 3.5, z], 0.055, '#dfe5ee').add(
        rb(0.95, 0.5, 0.1, 0.04),
        '#c9d2de',
        [x, 3.6, z],
        [0.12, 0, 0],
      );
      for (let i = 0; i < 8; i++)
        k.add(
          sph(0.075, 10, 8),
          lit('#fff7d6', '#fffbe8'),
          [x - 0.33 + (i % 4) * 0.22, 3.72 - (i >> 2) * 0.22, z + 0.07],
          [0, 0, 0],
          [1, 1, 0.5],
        );
    }
    person(k, 0, F, 0.95, WHITE, { s: 0.62, legs: '#dfe5ee', hair: '#e8372c' });
    person(k, -0.1, F, 1.95, '#8fa3c7', { s: 0.62, legs: '#dfe5ee', hair: '#23306b', up: true });
    person(k, 1.5, F, -0.3, WHITE, { s: 0.55, legs: '#dfe5ee', hair: '#e8372c' });
    person(k, -1.2, F, -0.4, WHITE, { s: 0.55, legs: '#dfe5ee', hair: '#e8372c' });
    const g = k.mesh();
    g.add(wall, nm);
    const ball = new Kit().add(sph(0.09, 12, 10), WHITE).mesh();
    g.add(ball);
    let bt = 9;
    ball.visible = false;
    stage.ticks.push((dt) => {
      bt += dt;
      ball.visible = bt < 1.7;
      const q = bt / 1.7;
      ball.position.set(lerp(0, -4.6, q), 0.7 + Math.sin(q * Math.PI * 0.86) * 3.6, lerp(1.6, -3.6, q));
    });
    g.rotation.x = 0.2;
    spot.put(g, 0.7, -4.35, 0.3, () => (bt = 0));
  }
}
