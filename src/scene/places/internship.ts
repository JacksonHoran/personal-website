import { Kit, WHITE, box, cone, cyl, lampPost, lit, person, plane, rb, sph, tower } from '../kit';
import { board } from '../signs';
import type { Spot } from '../stage';

/** An office with the front cut away. */
export function buildInternship(spot: Spot) {
  const { stage } = spot;
  spot.keep(-4.8, 5, -6, -1);
  {
    const k = new Kit(),
      FL = 1.28,
      Wd = 4.1,
      Dp = 1.7,
      GL = '#bfe6f2';
    k.add(rb(Wd + 0.1, FL * 3 + 0.1, 0.12, 0.03), '#fdf1dc', [0, FL * 1.5 + 0.1, -Dp / 2]);
    const wallC = ['#ffe3c2', '#cfeee6', '#d9defa'];
    for (let f = 0; f < 3; f++) {
      const y = f * FL + 0.1;
      k.add(box(Wd, FL - 0.1, 0.02), lit(wallC[f]!, ['#e9bd84', '#b9c9a6', '#c3b9c4'][f]), [
        0,
        y + FL / 2,
        -Dp / 2 + 0.08,
      ])
        .add(rb(Wd + 0.2, 0.12, Dp + 0.1, 0.04), '#f7f9fc', [0, y, 0])
        .add(plane(Wd, Dp), ['#d9a56c', '#b8c4d9', '#d9a56c'][f]!, [0, y + 0.064, 0], [-Math.PI / 2, 0, 0]);
    }
    k.add(rb(Wd + 0.3, 0.16, Dp + 0.2, 0.05), '#2c8fa3', [0, FL * 3 + 0.1, 0]);
    for (const x of [-Wd / 2, Wd / 2]) k.add(rb(0.1, FL * 3, Dp, 0.03), GL, [x, FL * 1.5 + 0.1, 0]);
    const desk = (x: number, f: number, s = 1) => {
      const y = f * FL + 0.16;
      k.add(rb(0.8, 0.05, 0.4, 0.02), '#fff6e6', [x, y + 0.4, 0.12])
        .add(rb(0.05, 0.4, 0.34, 0.02), '#8a93a5', [x - 0.33, y + 0.2, 0.12])
        .add(rb(0.05, 0.4, 0.34, 0.02), '#8a93a5', [x + 0.33, y + 0.2, 0.12])
        .add(rb(0.42, 0.28, 0.03, 0.02), '#2c3a55', [x, y + 0.62, 0.02])
        .add(plane(0.36, 0.22), lit(s ? '#7fe0c9' : '#ffd23f'), [x, y + 0.62, 0.04])
        .add(cyl(0.03, 0.03, 0.1, 8), '#8a93a5', [x, y + 0.46, 0.02]);
    };
    const Y = (f: number) => f * FL + 0.16;
    desk(-1.2, 1);
    desk(0.9, 1, 0);
    person(k, -0.55, Y(1), 0.1, '#ff8a3d', { s: 0.92 });
    person(k, 1.55, Y(1), 0.15, '#2f62ff', { s: 0.92, skin: '#8a5a3c', hair: '#1f1512' });
    k.add(rb(1.5, 0.8, 0.04, 0.03), WHITE, [-0.8, Y(2) + 0.62, -0.7])
      .rod([-1.3, Y(2) + 0.45, -0.67], [-0.9, Y(2) + 0.72, -0.67], 0.012, '#e8372c')
      .rod([-0.9, Y(2) + 0.72, -0.67], [-0.6, Y(2) + 0.56, -0.67], 0.012, '#e8372c')
      .rod([-0.6, Y(2) + 0.56, -0.67], [-0.25, Y(2) + 0.9, -0.67], 0.012, '#e8372c');
    person(k, -1.65, Y(2), -0.25, '#7b5cd6', { s: 0.92, hair: '#d9a53a', up: true });
    k.add(rb(1.2, 0.06, 0.5, 0.03), '#c98d5a', [1, Y(2) + 0.4, 0]).add(cyl(0.05, 0.09, 0.4, 12), '#8a93a5', [
      1,
      Y(2) + 0.2,
      0,
    ]);
    person(k, 0.4, Y(2), -0.1, '#e8527a', { s: 0.9, hair: '#2b1a16' });
    person(k, 1.65, Y(2), 0, '#0f8a5f', { s: 0.9, skin: '#c98a63' });
    k.add(rb(0.24, 0.02, 0.17, 0.01), '#2c3a55', [1.05, Y(2) + 0.45, 0.05]).add(
      rb(0.24, 0.17, 0.02, 0.01),
      '#2c3a55',
      [1.05, Y(2) + 0.54, -0.03],
    );
    k.add(rb(1.4, 0.5, 0.45, 0.08), '#2c8fa3', [0.9, Y(0) + 0.25, 0.1]).add(
      rb(1.5, 0.06, 0.55, 0.03),
      WHITE,
      [0.9, Y(0) + 0.52, 0.1],
    );
    person(k, 0.9, Y(0), -0.3, '#ffd23f', { s: 0.95 });
    k.add(rb(0.75, 0.34, 0.4, 0.12), '#e8372c', [-1.35, Y(0) + 0.2, -0.2]).add(
      rb(0.75, 0.4, 0.14, 0.07),
      '#e8372c',
      [-1.35, Y(0) + 0.42, -0.4],
    );
    for (const [x, f] of [
      [1.85, 0],
      [-1.85, 1],
      [-0.35, 0],
    ]) {
      k.add(cyl(0.1, 0.08, 0.18, 14), WHITE, [x, Y(f) + 0.09, 0.3]);
      for (let i = 0; i < 4; i++)
        k.add(
          sph(0.1, 10, 8),
          i % 2 ? '#46bd78' : '#2f9e63',
          [x + Math.cos(i * 1.6) * 0.09, Y(f) + 0.32 + i * 0.07, 0.3 + Math.sin(i * 1.6) * 0.07],
          [0, 0, 0],
          [0.8, 1.3, 0.8],
        );
    }
    for (let f = 0; f < 3; f++)
      for (const x of [-1, 1])
        k.rod([x, f * FL + FL + 0.04, 0.1], [x, f * FL + 1.12, 0.1], 0.01, '#5a5f7d', 5).add(
          cone(0.13, 0.11),
          lit('#ffd23f', '#ffe79a'),
          [x, f * FL + 1.1, 0.1],
        );
    for (const x of [-1.5, -0.9]) k.add(sph(0.28), '#5cc05a', [x, FL * 3 + 0.4, -0.2]);
    k.add(rb(0.5, 0.4, 0.5, 0.05), '#aeb8cc', [1.4, FL * 3 + 0.36, -0.2]);
    const g = k.mesh();
    g.children[0].castShadow = false;
    const s = stage.label(2.5, 0.44, 'internship', board('#0f5560', WHITE, 0.62));
    s.position.set(0, FL * 3 + 0.42, 0.72);
    g.add(
      new Kit()
        .add(rb(2.6, 0.52, 0.08, 0.05), '#0f5560', [0, FL * 3 + 0.42, 0.66])
        .rod([-0.9, FL * 3, 0.6], [-0.9, FL * 3 + 0.3, 0.6], 0.03, '#5a5f7d')
        .rod([0.9, FL * 3, 0.6], [0.9, FL * 3 + 0.3, 0.6], 0.03, '#5a5f7d')
        .mesh(),
      s,
    );
    spot.put(g, 0.5, -2.7);
    const t = (du: number, v: number, w: number, h: number, c: string, gl: string) => {
      const q = new Kit();
      tower(q, 0, 0, w, w * 0.9, h, c, gl, 4, Math.round(h * 3.4));
      spot.put(q.mesh(), du, v);
    };
    t(-3.6, -4, 1.3, 4.1, '#6fb7cf', '#dff6fb');
    t(4, -4.4, 1.3, 5, '#5a9fc0', '#d3f0fa');
    t(-2, -5.6, 1.2, 5.4, '#a3d0dc', '#f2fbff');
    t(5.3, -3.2, 1.1, 2.9, '#e9b08c', '#fff0dc');
    const l = new Kit();
    lampPost(l, 0, 0);
    spot.put(l.mesh(), -2.2, -1.5);
    const c = new Kit()
      .add(rb(0.95, 0.34, 0.5, 0.12), '#ffd23f', [0, 0.3, 0])
      .add(rb(0.55, 0.3, 0.44, 0.12), '#ffd23f', [-0.04, 0.56, 0])
      .add(rb(0.48, 0.2, 0.46, 0.05), '#2c3a55', [-0.04, 0.57, 0])
      .add(rb(0.2, 0.1, 0.12, 0.03), WHITE, [-0.04, 0.75, 0]);
    for (const x of [-0.28, 0.28])
      for (const z of [-0.24, 0.24])
        c.add(cyl(0.11, 0.11, 0.08, 18), '#23283d', [x, 0.12, z], [Math.PI / 2, 0, 0]);
    spot.put(c.mesh(), -3.4, -1.65);
  }
}
