import { Kit, WHITE, lit, person, plane, rb, tower } from '../kit';
import { fitFont } from '../signs';
import type { Spot } from '../stage';

/** A large product screen with a team at desks. */
export function buildPennygate(spot: Spot) {
  const { stage } = spot;
  spot.keep(-5, 5, -7, -1);
  {
    const k = new Kit(),
      B = '#f7f9fc';
    k.add(rb(5.4, 3.3, 0.3, 0.08), B, [0, 2.15, 0])
      .add(rb(5.6, 0.5, 1, 0.08), '#1f8a6d', [0, 0.25, 0.1])
      .add(rb(5.5, 0.12, 0.5, 0.04), '#1f8a6d', [0, 3.86, 0]);
    for (const x of [-2.4, 2.4]) k.add(rb(0.24, 3.6, 0.5, 0.06), '#176b55', [x * 1.12, 1.9, 0]);
    const g = k.mesh();
    const s = stage.label(5.1, 2.94, 'pennygateScreen', ({ x, w, h, fonts }, [title]) => {
      // a product screen drawn in plain shapes, with only its title in words
      const bar = (c: string, a: number, b: number, d: number, e: number, r = 0.05) => {
        x.fillStyle = c;
        x.beginPath();
        x.roundRect(a, b, d, e, r);
        x.fill();
      };
      x.fillStyle = WHITE;
      x.fillRect(0, 0, w, h);
      x.fillStyle = '#e4eaf2';
      x.fillRect(0, 0, w, 0.36);
      ['#e8604f', '#ffc23f', '#4fc07f'].forEach((c, i) => {
        x.fillStyle = c;
        x.beginPath();
        x.arc(0.24 + i * 0.2, 0.18, 0.065, 0, 7);
        x.fill();
      });
      bar(WHITE, 1, 0.08, 2.6, 0.2, 0.1);
      x.fillStyle = '#eef6f2';
      x.fillRect(0, 0.36, 1.15, h);
      for (let i = 0; i < 5; i++) bar(i ? '#c5dbd1' : '#1f8a6d', 0.18, 0.62 + i * 0.34, 0.78, 0.16);
      x.fillStyle = '#14564a';
      x.textBaseline = 'middle';
      fitFont(x, title, 800, 0.5, fonts.display, 2.5);
      x.fillText(title, 1.42, 0.84);
      bar('#d5dde8', 1.42, 1.2, 2.6, 0.12);
      bar('#d5dde8', 1.42, 1.4, 1.9, 0.12);
      bar('#1f8a6d', 4.05, 0.7, 0.8, 0.28, 0.08);
      const tiles = [
        ['#ffd76a', 0.7],
        ['#8fd8c0', 0.9],
        ['#9cc4f5', 0.55],
      ] as const;
      tiles.forEach(([c, k], i) => {
        bar('#f3f6fa', 1.42 + i * 1.17, 1.74, 1.05, 0.98, 0.08);
        bar(c, 1.54 + i * 1.17, 1.88, 0.81, 0.44);
        bar('#c9d3e0', 1.54 + i * 1.17, 2.44, 0.81 * k, 0.1);
      });
    });
    s.position.set(0, 2.25, 0.165);
    g.add(s);
    spot.put(g, 0.5, -4.2);
    const d = new Kit(),
      desk = (x: number, c: string) => {
        d.add(rb(1.5, 0.07, 0.6, 0.03), '#f7f1e4', [x, 0.56, 0])
          .add(rb(0.07, 0.54, 0.5, 0.02), '#8a93a5', [x - 0.66, 0.28, 0])
          .add(rb(0.07, 0.54, 0.5, 0.02), '#8a93a5', [x + 0.66, 0.28, 0]);
        for (const o of [-0.33, 0.33])
          d.add(rb(0.58, 0.38, 0.04, 0.02), '#22252e', [x + o, 0.88, 0.12], [0, -o * 0.5, 0])
            .rod([x + o, 0.6, 0.12], [x + o, 0.72, 0.12], 0.03, '#22252e')
            .add(plane(0.5, 0.3), lit(c), [x + o - (o > 0 ? 0.01 : -0.01), 0.88, 0.146], [0, -o * 0.5, 0]);
      };
    desk(-1.2, '#7fe0c9');
    desk(1.5, '#8fb4ff');
    person(d, -1.2, 0.12, -0.38, '#c4362b', { s: 1.12, skin: '#efb68d' });
    person(d, 1.5, 0.12, -0.38, '#ffb52e', { s: 1.12, skin: '#8a5a3c', hair: '#1f1512' });
    person(d, 0.15, 0, 0.05, '#2fb0a0', { s: 1.1, hair: '#c98a3d', up: true });
    spot.put(d.mesh(), 0.5, -1.95);
    const t = (du: number, v: number, w: number, h: number, c: string, gl: string) => {
      const q = new Kit();
      tower(q, 0, 0, w, w * 0.9, h, c, gl, 4, Math.round(h * 3.4));
      spot.put(q.mesh(), du, v);
    };
    t(-3.6, -4.6, 1.2, 4.3, '#7fc4b4', '#e6fbf4');
    t(4.6, -4.8, 1.3, 4.9, '#8fb0d9', '#eaf4ff');
    t(-4.5, -3.3, 1, 2.7, '#e9b08c', '#fff0dc');
    t(3.6, -6.2, 1.1, 5.6, '#a3d0dc', '#f2fbff');
    t(-2.2, -6.4, 1.1, 5.1, '#c7d3ea', '#7f9fd6');
  }
}
