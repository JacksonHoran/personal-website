import type { Stage } from '../stage';
import { buildCamp } from './camp';
import { buildGolf } from './golf';
import { buildIslands } from './islands';
import { buildKitchen } from './kitchen';
import { buildRecords } from './records';
import { buildBikePath, buildVelodrome } from './velodrome';
import { buildWoods } from './woods';

/**
 * The sides of the planet that the road never reaches. They are for whoever turns it by hand, and each place
 * is one of the interests on the résumé.
 */

/** Islands to travel to, in front of the planet. The opening screen shows them. */
export function* buildOcean(stage: Stage) {
  yield* buildIslands(stage);
}

/** Records, golf, cycling, cooking and a camper van, behind the planet. */
const FAR_SIDE = [
  buildRecords,
  buildGolf,
  buildVelodrome,
  buildBikePath,
  buildKitchen,
  buildCamp,
  buildWoods,
];

/** Every step is short enough to fit between two frames. */
export function* buildFarSide(stage: Stage) {
  for (const build of FAR_SIDE) {
    yield* build(stage) ?? [];
    yield;
  }
}
