import * as THREE from 'three';
import { Kit, WHITE, cyl, dome, lit, pane, rb, sph, tor } from '../kit';
import { board, fitFont } from '../signs';
import { jet } from './jet';
import type { Spot } from '../stage';

/** The airport. */
export function buildAirport(spot: Spot) {
  const { stage } = spot;
  spot.keep(-5, 5, -6, -1);
  spot.keep(-3, 3, 1.2, 4);
  {
    const t = new Kit();
    t.add(cyl(0.34, 0.5, 2.7, 24), '#f7f1e4', [0, 1.35, 0])
      .add(cyl(0.82, 0.58, 0.3, 28), '#e8372c', [0, 2.8, 0])
      .add(cyl(0.86, 0.78, 0.5, 28), lit('#8fd8ee', '#ffdf98'), [0, 3.18, 0])
      .add(cyl(0.92, 0.92, 0.12, 28), WHITE, [0, 3.48, 0])
      .add(dome(0.5), '#e8372c', [0, 3.52, 0])
      .rod([0, 3.9, 0], [0, 4.6, 0], 0.025, '#5a5f7d')
      .add(sph(0.06), lit('#ff5a4a'), [0, 4.62, 0]);
    for (let i = 0; i < 10; i++)
      t.rod(
        [Math.cos(i * 0.628) * 0.8, 2.94, Math.sin(i * 0.628) * 0.8],
        [Math.cos(i * 0.628) * 0.86, 3.42, Math.sin(i * 0.628) * 0.86],
        0.02,
        WHITE,
        5,
      );
    spot.put(t.mesh(), 3.8, -3.6);
    const h = new Kit();
    h.add(rb(3.3, 1, 1.4, 0.08), '#fdf1dc', [0, 0.5, 0]).add(
      cyl(0.8, 0.8, 3.5, 32),
      '#2fb0a0',
      [0, 1, 0],
      [0, 0, Math.PI / 2],
      [0.55, 1, 1],
    );
    for (let i = 0; i < 5; i++) pane(h, -1.2 + i * 0.6, 0.52, 0.7, 0.4, 0.56);
    const hg = h.mesh(),
      s = stage.label(1.5, 0.34, 'departures', board('#0f4f7a', WHITE, 0.66));
    s.position.set(0, 1.18, 0.82);
    hg.add(new Kit().add(rb(1.6, 0.42, 0.06, 0.04), '#0f4f7a', [0, 1.18, 0.77]).mesh(), s);
    spot.put(hg, 0.6, -4.2);
    const p = jet();
    p.position.y = 0.72;
    const pg = new THREE.Group();
    pg.add(
      p,
      new Kit()
        .rod([0.6, 0.4, 0], [0.6, 0.12, 0], 0.03, '#5a5f7d')
        .rod([-0.2, 0.4, 0.3], [-0.2, 0.12, 0.3], 0.03, '#5a5f7d')
        .add(cyl(0.11, 0.11, 0.08, 16), '#23283d', [0.6, 0.11, 0], [Math.PI / 2, 0, 0])
        .add(cyl(0.11, 0.11, 0.08, 16), '#23283d', [-0.2, 0.11, 0.3], [Math.PI / 2, 0, 0])
        .mesh(),
    );
    pg.rotation.y = -0.35;
    spot.put(pg, -2.9, -3, 0, () => (stage.looping = true));
    const q = new Kit(),
      g = new THREE.Group();
    q.rod([0, 0, 0], [0, 2.7, 0], 0.06, '#8a5636').add(sph(0.09), '#ffd23f', [0, 2.75, 0]);
    g.add(q.mesh());
    const arrows = [
      ['signpostTop', '#c4362b', true],
      ['signpostMiddle', '#2456c9', false],
      ['signpostBottom', '#0f7a55', false],
    ] as const;
    arrows.forEach(([key, color, west], i) => {
      const b = stage.label(1.35, 0.33, key, ({ x, w, h, fonts }, [words]) => {
        // An arrow pointing right, flipped for the ones that point west.
        const flip = (px: number) => (west ? w - px : px);
        x.fillStyle = color;
        x.beginPath();
        x.moveTo(flip(0.02), 0.02);
        x.lineTo(flip(w - 0.18), 0.02);
        x.lineTo(flip(w - 0.02), h / 2);
        x.lineTo(flip(w - 0.18), h - 0.02);
        x.lineTo(flip(0.02), h - 0.02);
        x.closePath();
        x.fill();
        x.fillStyle = '#fff';
        x.textAlign = 'center';
        x.textBaseline = 'middle';
        fitFont(x, words, 800, 0.165, fonts.display, w - 0.3);
        x.fillText(words, w / 2 + (west ? 0.06 : -0.06), h * 0.54);
      });
      b.position.set(west ? -0.32 : 0.32, 2.36 - i * 0.44, 0.2);
      b.rotation.set(0, west ? 0.14 : -0.14, (i - 1) * 0.04);
      g.add(b);
    });
    spot.put(g, -0.6, -1.75);
    const b = new Kit()
      .add(rb(0.6, 0.44, 0.24, 0.07), '#e8372c', [0, 0.24, 0])
      .add(rb(0.44, 0.34, 0.22, 0.06), '#ffb52e', [0.06, 0.63, 0])
      .add(rb(0.34, 0.24, 0.2, 0.05), '#2fb0a0', [-0.02, 0.92, 0])
      .add(tor(0.07, 0.015, Math.PI, 12), '#5a3a42', [-0.02, 1.04, 0]);
    for (const x of [-0.18, 0.18]) b.add(rb(0.04, 0.45, 0.25, 0.01), '#5a3a42', [x, 0.24, 0]);
    spot.put(b.mesh(), 0.85, -1.6);
  }
}
