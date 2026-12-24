import { GLASS, Kit, WHITE, box, cone, cyl, dome, extrude, pane, rb, sph, windowPaint } from '../kit';
import { R, RIVER } from '../planet';
import type { Spot } from '../stage';

/** Boston: brownstones, the State House and the cable bridge. */
export function buildBoston(spot: Spot) {
  spot.keep(-6, 4.8, -6.4, -1);
  spot.keep(3.2, 6.4, -6, 6);
  const bricks = ['#c65a44', '#d97a57', '#b34d45', '#d06a4a', '#c0564f'];
  bricks.forEach((c, i) => {
    const k = new Kit(),
      h = 2.5 + (i % 3) * 0.22;
    k.add(rb(1.2, h, 1.3, 0.05), c, [0, h / 2, 0])
      .add(cyl(0.42, 0.42, h - 0.25, 24), c, [-0.2, (h - 0.25) / 2, 0.62], [0, 0, 0], [1, 1, 0.62])
      .add(rb(1.3, 0.16, 1.42, 0.05), '#f4e4cc', [0, h, 0])
      .add(rb(1, 0.3, 1, 0.08), '#5a5f7d', [0, h + 0.2, -0.05])
      .add(rb(0.2, 0.5, 0.2, 0.03), c, [0.38, h + 0.4, -0.3]);
    for (let j = 0; j < 3; j++) {
      pane(k, -0.2, 0.62 + j * 0.72, 0.885, 0.3, 0.4, 0, windowPaint(GLASS, i, j, 0.7));
      if (j) pane(k, 0.37, 0.62 + j * 0.72, 0.66, 0.24, 0.4, 0, windowPaint(GLASS, i + 9, j, 0.7));
    }
    k.add(
      rb(0.34, 0.66, 0.06, 0.03),
      ['#2c5b52', '#29406e', '#7a2338', '#2f3340', '#d9a53a'][i]!,
      [0.37, 0.55, 0.66],
    )
      .add(sph(0.02, 8, 6), '#ffd76a', [0.46, 0.55, 0.7])
      .add(rb(0.42, 0.12, 0.42, 0.03), '#cbbba5', [0.37, 0.06, 0.92])
      .add(rb(0.42, 0.12, 0.24, 0.03), '#cbbba5', [0.37, 0.17, 0.82]);
    if (i % 2)
      for (const x of [-0.4, -0.2, 0])
        k.add(sph(0.09, 10, 8), '#5cc05a', [x, 0.92, 0.95 - Math.abs(x + 0.2) * 0.2]);
    spot.put(k.mesh(), -5.4 + i * 1.26, -2.75);
  });
  {
    // the State House with its gold dome
    const k = new Kit();
    k.add(rb(2.7, 1.5, 1.5, 0.05), '#c65a44', [0, 0.85, 0])
      .add(rb(3, 0.2, 1.8, 0.04), '#f4e4cc', [0, 0.1, 0.1])
      .add(rb(2.8, 0.15, 1.6, 0.04), WHITE, [0, 1.63, 0])
      .add(rb(1.5, 0.7, 1.1, 0.04), '#f7efe0', [0, 2, 0])
      .add(rb(1.65, 0.1, 1.25, 0.03), WHITE, [0, 2.37, 0])
      .add(cyl(0.62, 0.66, 0.3, 28), '#f7efe0', [0, 2.55, 0])
      .add(dome(0.68), '#ffc62b', [0, 2.68, 0], [0, 0, 0], [1, 1.12, 1])
      .add(cyl(0.13, 0.16, 0.26, 14), WHITE, [0, 3.52, 0])
      .add(cone(0.14, 0.28), '#ffc62b', [0, 3.78, 0]);
    for (let i = 0; i < 6; i++) k.add(cyl(0.065, 0.075, 1.3, 12), WHITE, [-0.75 + i * 0.3, 0.9, 0.92]);
    k.add(rb(1.85, 0.14, 0.34, 0.03), WHITE, [0, 1.6, 0.86]).add(
      extrude(
        [
          [-0.95, 0],
          [0.95, 0],
          [0, 0.42],
        ],
        0.24,
      ),
      '#f7efe0',
      [0, 1.68, 0.86],
    );
    for (const x of [-1.12, 1.12]) for (const y of [0.6, 1.2]) pane(k, x, y, 0.77, 0.24, 0.36);
    for (let i = 0; i < 3; i++) pane(k, -0.45 + i * 0.45, 2, 0.56, 0.2, 0.36);
    spot.put(k.mesh(), 1.95, -3.4);
  }
  {
    // a cable-stayed bridge over the river
    const k = new Kit(),
      u = RIVER - spot.at;
    for (let i = -6; i < 6; i++) {
      const a = ((i + 0.5) * 0.544) / R;
      k.add(box(0.56, 0.22, 2.5), '#e9edf4', [Math.sin(a) * R, (Math.cos(a) - 1) * R - 0.12, 0], [0, 0, -a]);
      for (const z of [-1.22, 1.22])
        k.add(
          box(0.56, 0.16, 0.05),
          '#f7f9fc',
          [Math.sin(a) * R, (Math.cos(a) - 1) * R + 0.12, z],
          [0, 0, -a],
        );
    }
    for (const z of [-1.3, 1.3])
      k.rod([0, -1.2, z * 1.15], [0, 2.1, z * 0.72], 0.13, '#f7f9fc', 14).rod(
        [0, 2.1, z * 0.72],
        [0, 3.2, 0],
        0.11,
        '#f7f9fc',
        14,
      );
    k.rod([0, 3.05, 0], [0, 4.5, 0], 0.15, '#f7f9fc', 14)
      .add(cone(0.17, 0.4), '#f7f9fc', [0, 4.68, 0])
      .rod([0, 1.35, -1], [0, 1.35, 1], 0.08, '#f7f9fc');
    for (let i = 1; i <= 7; i++)
      for (const s of [-1, 1])
        for (const z of [-1.22, 1.22]) {
          if (z > 0 && i % 2) continue;
          const a = (s * i * 0.43) / R;
          k.rod([0, 3.1 + i * 0.18, 0], [Math.sin(a) * R, (Math.cos(a) - 1) * R + 0.15, z], 0.014, WHITE, 5);
        }
    spot.put(k.mesh(), u, 0);
  }
}
