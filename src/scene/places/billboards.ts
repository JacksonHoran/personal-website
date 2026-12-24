import * as THREE from 'three';
import { Kit, WHITE, cone, lit, rb } from '../kit';
import { fitFont } from '../signs';
import type { Spot } from '../stage';

const COLORS = ['#2456c9', '#c4362b', '#0f7a55'];

/** Three billboards. */
export function buildBillboards(spot: Spot) {
  const { stage } = spot;
  spot.keep(-5, 5, -3.6, -1);
  COLORS.forEach((color, i) => {
    const g = new THREE.Group(),
      k = new Kit(),
      y = 1.75;
    for (const x of [-0.8, 0.8]) k.rod([x, 0, -0.1], [x, y, -0.1], 0.06, '#5a5f7d');
    k.add(rb(2.7, 1.8, 0.16, 0.06), WHITE, [0, y + 0.6, 0]).add(rb(2.8, 0.1, 0.5, 0.03), '#8a93a5', [
      0,
      y - 0.35,
      0.2,
    ]);
    for (const x of [-0.8, 0, 0.8])
      k.rod([x, y - 0.33, 0.4], [x, y - 0.15, 0.55], 0.02, '#5a5f7d').add(
        cone(0.08, 0.12),
        lit('#fff3cf', '#ffefb0'),
        [x, y - 0.11, 0.53],
        [0.7, 0, 0],
      );
    g.add(k.mesh());
    const s = stage.sign(
      2.52,
      1.62,
      `billboards.${i}`,
      ({ billboards }) => [billboards[i]!.heading, ...billboards[i]!.lines],
      ({ x, w, h, fonts }, [heading = '', ...lines]) => {
        x.fillStyle = color;
        x.fillRect(0, 0, w, h);
        x.fillStyle = '#fff';
        x.textBaseline = 'middle';
        fitFont(x, heading, 800, 0.34, fonts.display, w - 0.34);
        x.fillText(heading, 0.17, 0.3);
        x.globalAlpha = 0.5;
        x.fillRect(0.17, 0.53, w - 0.34, 0.02);
        x.globalAlpha = 1;
        // Three lines sit at full size. More lines share the same space.
        const step = Math.min(0.31, 0.94 / lines.length);
        lines.forEach((line, j) => {
          fitFont(x, line, 600, Math.min(0.25, step * 0.81), fonts.body, w - 0.34);
          x.fillText(line, 0.17, 0.605 + (j + 0.5) * step);
        });
      },
    );
    s.position.set(0, y + 0.6, 0.09);
    g.add(s);
    spot.put(g, -3.2 + i * 3.1, -2.3);
  });
}
