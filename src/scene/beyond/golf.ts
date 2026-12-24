import { Kit, WHITE, cap, cyl, extrude, person, rb, sph } from '../kit';
import { clamp, lerp } from '../math';
import { FAR } from '../planet';
import type { Stage } from '../stage';
import { Plot } from './plot';

const FAIRWAY = '#8fdc6a';
const GREEN = '#b4ee85';
const TEE = [-5.4, 2.3] as const;
const CUP = [4.6, -1.7] as const;
const SWING_SECONDS = 0.55;
const FLIGHT_SECONDS = 2.1;

/** Golf. A click on anything here swings the club, and it is a hole in one every time. */
export function* buildGolf(stage: Stage) {
  const plot = new Plot(stage, FAR.golf, 4);
  plot
    .patch('#5fb94f', 0, 0, 7.6, 5, { h: 0.05, wobble: 0.1, seed: 2 })
    .path(FAIRWAY, [TEE, [-2.6, 2.6], [-0.4, 1.2], [1.4, -0.9], CUP], 2.7, { h: 0.09 })
    .patch(FAIRWAY, TEE[0], TEE[1], 1.35, 1.35, { h: 0.09 })
    .patch('#a4e678', CUP[0], CUP[1], 2.25, 1.95, { h: 0.12, wobble: 0.08, seed: 1 })
    .patch(GREEN, CUP[0], CUP[1], 1.9, 1.6, { h: 0.15, wobble: 0.08, seed: 1 })
    .patch('#e3c98f', 1.9, -3, 1.25, 0.8, { h: 0.1, wobble: 0.16, seed: 5 })
    .patch('#fbeabb', 1.9, -3, 1.05, 0.62, { h: 0.13, wobble: 0.16, seed: 5 })
    .patch('#e3c98f', 5.4, 1.1, 1, 0.7, { h: 0.1, wobble: 0.14, seed: 3, turn: 0.5 })
    .patch('#fbeabb', 5.4, 1.1, 0.82, 0.54, { h: 0.13, wobble: 0.14, seed: 3, turn: 0.5 })
    .patch('#e8dcb4', -1.6, -1.6, 2.2, 1.4, { h: 0.08, wobble: 0.14, seed: 8 })
    .patch('#35aedd', -1.6, -1.6, 2, 1.2, { h: 0.11, wobble: 0.14, seed: 8 })
    .patch('#6fd3ea', -1.9, -1.8, 0.9, 0.42, { h: 0.14, wobble: 0.2, seed: 4 })
    .patch('#cfeac0', TEE[0], TEE[1], 0.8, 0.6, { h: 0.13 });

  yield;
  let time = 99;
  const swing = () => {
    if (time > SWING_SECONDS + FLIGHT_SECONDS + 0.6) time = 0;
  };

  const flag = new Kit()
    .rod([0, 0, 0], [0, 3.6, 0], 0.07, WHITE)
    .add(
      extrude(
        [
          [0.05, 3.55],
          [1.5, 3.05],
          [0.05, 2.5],
        ],
        0.06,
      ),
      '#e8372c',
    )
    .add(cyl(0.22, 0.22, 0.03, 18), '#23283d', [0, 0.02, 0]);
  plot.put(flag.mesh(), CUP[0], CUP[1], 0, 0.15, swing);

  const golfer = new Kit();
  person(golfer, 0, 0, 0, '#2f62ff', { s: 1.9, legs: '#f7f1e4', hair: WHITE });
  const figure = golfer.mesh();
  const club = new Kit()
    .rod([0, 0, 0], [0, -1.25, 0.2], 0.035, '#aeb8cc')
    .add(rb(0.14, 0.14, 0.34, 0.04), '#2c3a55', [0, -1.28, 0.3])
    .add(cap(0.055, 0.3), '#2c3a55', [0, -0.08, 0.02])
    .mesh();
  club.position.set(0.1, 1.35, 0.3);
  figure.add(club);
  plot.put(figure, TEE[0] - 0.5, TEE[1] - 0.45, 0.3, 0.13, swing);

  const ball = new Kit().add(sph(0.17), WHITE).mesh();
  plot.object.add(ball);
  stage.ticks.push((dt) => {
    time += dt;
    // Back slowly, through quickly.
    const k = time / SWING_SECONDS;
    club.rotation.z =
      k < 0.6
        ? lerp(0, -2.1, k / 0.6)
        : k < 1
          ? lerp(-2.1, 1.9, (k - 0.6) / 0.4)
          : lerp(1.9, 0, clamp((time - 1.4) * 1.6, 0, 1));
    const fly = clamp((time - SWING_SECONDS) / FLIGHT_SECONDS, 0, 1);
    ball.visible = fly < 1 || time > SWING_SECONDS + FLIGHT_SECONDS + 0.9;
    const q = fly < 1 ? fly : 0;
    // One long arc, one small bounce, then into the cup.
    const height = q < 0.8 ? Math.sin((q / 0.8) * Math.PI) * 5 : Math.sin(((q - 0.8) / 0.2) * Math.PI) * 0.6;
    const [from, to] = [TEE, CUP];
    const along = q < 0.8 ? (q / 0.8) * 0.93 : lerp(0.93, 1, (q - 0.8) / 0.2);
    plot.pose(ball, lerp(from[0], to[0], along), lerp(from[1], to[1], along), 0, 0.3 + height);
  });

  yield;
  const cart = new Kit()
    .add(rb(1.9, 0.4, 1, 0.12), '#f7f1e4', [0, 0.55, 0])
    .add(rb(0.6, 0.5, 0.95, 0.1), '#2fb07a', [-0.35, 0.95, 0])
    .add(rb(1.9, 0.12, 1.15, 0.05), '#2fb07a', [0, 1.95, 0])
    .add(rb(0.3, 0.8, 0.7, 0.1), '#c98d5a', [-1, 0.95, 0]);
  for (const x of [-0.75, 0.75])
    for (const z of [-0.48, 0.48])
      cart
        .rod([x, 0.7, z], [x, 1.92, z], 0.04, '#aeb8cc')
        .add(cyl(0.27, 0.27, 0.2, 16), '#23283d', [x, 0.27, z], [Math.PI / 2, 0, 0]);
  plot.put(cart.mesh(), -3.3, 4.1, 0.5, 0.05);
  plot.finish();
}
