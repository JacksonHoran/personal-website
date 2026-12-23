import { Kit, WHITE, cap, cyl, extrude, person, rb, sph } from '../kit';
import { fitFont } from '../signs';
import type { Spot } from '../stage';

/** A championship green and a podium. */
export function buildLeadership(spot: Spot) {
  const { stage } = spot;
  spot.keep(-5, 5.2, -6.6, -1);
  {
    const k = new Kit();
    k.add(cyl(3, 3.2, 0.5, 60), '#58b548', [0, 0, 0], [0, 0, 0], [1, 1, 0.62])
      .add(cyl(2.35, 2.4, 0.5, 60), '#8fdf69', [0.2, 0.04, 0], [0, 0, 0], [1, 1, 0.6])
      .add(cyl(0.62, 0.66, 0.5, 28), '#f7e2a8', [-2.05, 0.045, 0.5], [0, 0, 0], [1.1, 1, 0.62])
      .add(cyl(0.5, 0.54, 0.5, 28), '#f7e2a8', [2.1, 0.045, -0.75], [0, 0, 0], [1.2, 1, 0.55])
      .add(cyl(0.11, 0.11, 0.01, 20), '#17462c', [0.7, 0.297, -0.1])
      .rod([0.7, 0.28, -0.1], [0.7, 2.7, -0.1], 0.026, WHITE)
      .add(
        extrude(
          [
            [0, 0],
            [0.95, -0.3],
            [0, -0.6],
          ],
          0.025,
        ),
        '#c4362b',
        [0.72, 2.68, -0.1],
      )
      .add(sph(0.07, 12, 10), WHITE, [-0.25, 0.35, 0.4]);
    person(k, -0.6, 0.29, 0.3, '#7a1232', { s: 1.15, legs: '#f4ead8', skin: '#efb68d' });
    k.rod([-0.38, 0.95, 0.42], [-0.2, 0.33, 0.5], 0.015, '#5a5f7d');
    person(k, 1.55, 0.29, 0.2, '#7a1232', { s: 1.1, legs: '#f4ead8', hair: '#1f1512', skin: '#8a5a3c' });
    person(k, -1.3, 0.29, -0.7, '#7a1232', { s: 1.1, legs: '#f4ead8', hair: '#c98a3d', up: true });
    const g = k.mesh();
    g.rotation.x = 0.24;
    spot.put(g, 1.4, -3.9, 0.1);
    const c = new Kit();
    c.add(rb(1.15, 0.3, 0.7, 0.1), WHITE, [0, 0.42, 0])
      .add(rb(0.5, 0.12, 0.62, 0.05), '#2c3a55', [0.12, 0.64, 0])
      .add(rb(0.12, 0.42, 0.62, 0.05), '#2c3a55', [0.36, 0.82, 0])
      .add(rb(1.05, 0.07, 0.8, 0.03), '#1d5a3c', [0.05, 1.42, 0]);
    for (const x of [-0.36, 0.46])
      for (const z of [-0.32, 0.32]) c.rod([x, 0.5, z], [x, 1.4, z], 0.02, '#aeb8cc');
    for (const x of [-0.36, 0.38])
      for (const z of [-0.3, 0.3])
        c.add(cyl(0.15, 0.15, 0.1, 18), '#23283d', [x, 0.16, z], [Math.PI / 2, 0, 0]);
    for (let i = 0; i < 3; i++)
      c.add(
        cap(0.07, 0.4),
        ['#c4362b', '#2456c9', '#ffb52e'][i]!,
        [0.62, 0.76, -0.2 + i * 0.2],
        [0, 0, -0.15],
      );
    spot.put(c.mesh(), 4.6, -1.8);
    const s = new Kit();
    s.add(rb(3, 0.24, 1.5, 0.05), '#c98d5a', [0, 0.12, 0])
      .add(rb(2.5, 1.6, 0.1, 0.04), '#2c3a55', [0, 1.36, -0.6])
      .rod([-1.1, 0.2, -0.6], [-1.1, 0.7, -0.6], 0.05, '#5a5f7d')
      .rod([1.1, 0.2, -0.6], [1.1, 0.7, -0.6], 0.05, '#5a5f7d')
      .add(rb(0.5, 0.7, 0.34, 0.05), '#8a5636', [-0.75, 0.58, 0.2])
      .add(rb(0.58, 0.06, 0.42, 0.02), '#a86c40', [-0.75, 0.95, 0.2], [0.2, 0, 0])
      .rod([-0.75, 0.96, 0.15], [-0.75, 1.16, 0.24], 0.012, '#2c3a55');
    person(s, -0.75, 0.24, -0.12, '#17365c', { s: 1.15, up: true, skin: '#efb68d' });
    const sg = s.mesh(),
      v = stage.label(2.36, 1.46, 'seasonBudget', ({ x, w, h, fonts }, [title]) => {
        x.fillStyle = '#f7fafc';
        x.fillRect(0, 0, w, h);
        x.fillStyle = '#17365c';
        x.textBaseline = 'middle';
        fitFont(x, title, 800, 0.23, fonts.display, w - 0.32);
        x.fillText(title, 0.16, 0.24);
        ['#2456c9', '#0f7a55', '#ffb52e', '#c4362b'].forEach((c, i) => {
          x.fillStyle = c;
          x.beginPath();
          x.roundRect(0.2 + i * 0.52, h - 0.18 - (0.3 + i * 0.17), 0.36, 0.3 + i * 0.17, 0.04);
          x.fill();
        });
      });
    v.position.set(0, 1.36, -0.54);
    sg.add(v);
    spot.put(sg, -3.1, -3.1);
    const a = new Kit();
    [
      ['#2fb0a0', '#c98a3d', '#efb68d'],
      ['#e8527a', '#2b1a16', '#c98a63'],
      ['#ffb52e', '#1f1512', '#8a5a3c'],
    ].forEach(([c, h, sk], i) => person(a, i * 0.55 - 0.55, 0, 0, c, { s: 1, hair: h, skin: sk }));
    const ag = a.mesh();
    ag.rotation.y = Math.PI * 0.86;
    spot.put(ag, -2.9, -1.6);
  }
}
