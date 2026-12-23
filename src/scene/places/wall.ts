import { Kit, WHITE, cap, dome, pane, person, rb, sph, tor } from '../kit';
import { TAU, seeded } from '../math';
import { board } from '../signs';
import type { Spot } from '../stage';

/** The climbing wall. */
export function buildWall(spot: Spot) {
  const { stage } = spot;
  spot.keep(-4.6, 4.8, -6, -1);
  {
    const k = new Kit();
    k.add(rb(6.6, 2.7, 1.5, 0.05), '#b9573f', [0, 1.35, -1]).add(
      rb(6.8, 0.16, 1.7, 0.04),
      '#f3e6cd',
      [0, 2.72, -1],
    );
    for (const x of [-2.9, 2.9]) for (const y of [0.8, 1.8]) pane(k, x, y, -0.22, 0.4, 0.6);
    const P = [
        [-1.75, 1.15, 4.1, '#e9d3b4', 0.1],
        [-0.6, 1.2, 4.9, '#d8bd97', -0.07],
        [0.6, 1.2, 4.5, '#efdcc0', 0.12],
        [1.75, 1.15, 3.8, '#dcc3a0', -0.04],
      ] as const,
      r = seeded(12),
      HC = ['#e8372c', '#2f62ff', '#ffb52e', '#2fb07a', '#e8527a', '#7b5cd6'];
    for (const [x, w, h, c, t] of P) {
      k.add(rb(w + 0.06, h, 0.5, 0.05), c, [x, h / 2, -0.05], [t, 0, 0]);
      for (let i = 0; i < 30; i++) {
        const hx = x + (r() - 0.5) * w * 0.8,
          hy = 0.4 + r() * (h - 0.7),
          z = 0.22 + (hy - h / 2) * Math.sin(t) + 0.02;
        k.add(
          sph(0.07 + r() * 0.035, 9, 7),
          HC[(Math.floor((hx + 3) * 1.6) + (i % 3 ? 0 : 2)) % 6],
          [hx, hy, z],
          [0, 0, r() * 3],
          [1.3, 0.8, 0.7],
        );
      }
      k.add(rb(w * 0.8, 0.1, 0.3, 0.03), '#5a5f7d', [x, h + 0.04, 0]).rod(
        [x, h, 0.32],
        [x + 0.1, 0.35, 0.62],
        0.014,
        '#2c3a55',
        6,
      );
    }
    for (let i = 0; i < 4; i++)
      k.add(rb(1.2, 0.2, 0.95, 0.08), i % 2 ? '#2456c9' : '#1d469f', [-1.8 + i * 1.2, 0.1, 0.8]);
    const climber = (x: number, y: number, c: string, o: { skin: string; hat: string }) => {
      k.add(cap(0.12, 0.2), c, [x, y, 0.5])
        .add(sph(0.14), o.skin, [x + 0.02, y + 0.34, 0.48])
        .add(dome(0.15), o.hat, [x + 0.02, y + 0.37, 0.48]);
      const l = (a: readonly number[], b: readonly number[], q: number, h: string) =>
        k.rod([x + a[0]!, y + a[1]!, 0.5], [x + b[0]!, y + b[1]!, 0.42], q, h);
      l([0.08, 0.14], [0.32, 0.5], 0.035, o.skin);
      l([-0.08, 0.14], [-0.28, 0.36], 0.035, o.skin);
      l([0.06, -0.16], [0.26, -0.3], 0.05, '#2c3a66');
      l([0.26, -0.3], [0.2, -0.56], 0.045, '#2c3a66');
      l([-0.06, -0.16], [-0.12, -0.6], 0.05, '#2c3a66');
      k.add(sph(0.05, 10, 8), '#ffd23f', [x + 0.2, y - 0.6, 0.42])
        .add(sph(0.05, 10, 8), '#ffd23f', [x - 0.12, y - 0.63, 0.42])
        .add(tor(0.13, 0.02, TAU, 18), '#ffb52e', [x, y - 0.1, 0.5], [Math.PI / 2, 0, 0]);
    };
    climber(-0.55, 3.35, '#e8372c', { skin: '#efb68d', hat: WHITE });
    climber(1.6, 1.9, '#2fb0a0', { skin: '#8a5a3c', hat: '#ffb52e' });
    person(k, 0.25, 0.2, 1.05, '#2456c9', { s: 1.05, up: true });
    person(k, -2.3, 0.2, 1, '#7b5cd6', { s: 1.05, hair: '#c98a3d' });
    for (const z of [0.42, 0.8]) k.rod([2.62, 0, z], [2.35, 2.5, z - 0.1], 0.028, '#ffb52e');
    for (let i = 1; i < 8; i++)
      k.rod([2.62 - i * 0.034, i * 0.31, 0.42], [2.62 - i * 0.034, i * 0.31, 0.8], 0.018, '#ffb52e', 6);
    const g = k.mesh(),
      s = stage.label(1.7, 0.34, 'rockWall', board('#14525a', WHITE, 0.68));
    s.position.set(-2.55, 3.22, -0.2);
    g.add(
      new Kit()
        .add(rb(1.8, 0.42, 0.07, 0.04), '#14525a', [-2.55, 3.22, -0.25])
        .rod([-3.1, 2.7, -0.3], [-3.1, 3.1, -0.3], 0.03, '#5a5f7d')
        .rod([-2, 2.7, -0.3], [-2, 3.1, -0.3], 0.03, '#5a5f7d')
        .mesh(),
      s,
    );
    spot.put(g, 0.5, -2.9);
  }
}
